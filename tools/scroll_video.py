"""Packs a scroll story for the player: a sharp still for every stop, H.264 for the moves between them.

  python tools/scroll_video.py 3d/scroll/tula-story sources.json [--crf 23]

sources.json: {"<chapter>": "<folder of pngs>" or ["<wide pngs>", "<upright phone pngs>"], ...}, as many pngs as story.json's
"frames". Writes <story>/d/ (1600x900) and <story>/m/ (644x862, the phone crop: x 980-1840 of 2048): sNN.webp for stop NN,
mNN.bin for the pictures strictly between stops NN and NN+1 (raw H.264 packets, a key picture every 12), and index.json:
codec, size, the decoder's description, and per move [bytes, place in the move, key] for every packet in file order.
Also each chapter's still.webp. "secs" in story.json is how long each move takes, however many pictures it has.
"""
import base64, json, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

GOP = 12
COLOUR = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]

def picture(src, i, phone):
    wide, tall = src
    if phone and tall:
        im = Image.open(tall[i]).convert("RGB"); box = None
    else:
        im = Image.open(wide[i]).convert("RGB"); k = im.width / 2048
        box = (980 * k, 0, 1840 * k, im.height) if phone else None
    size = (644, 862) if phone else (1600, 900)   # one size throughout: the player has one decoder
    return im.resize(size, Image.LANCZOS, box=box) if box or size != im.size else im

def packets(mp4):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "packet=pts,pos,size,flags", "-of", "json", str(mp4)], capture_output=True, check=True)
    p = json.loads(r.stdout)["packets"]
    order = {v: i for i, v in enumerate(sorted(int(q["pts"]) for q in p))}
    raw = mp4.read_bytes()
    at = raw.index(b"avcC")
    desc = raw[at + 4:at - 4 + int.from_bytes(raw[at - 4:at], "big")]
    return b"".join(raw[int(q["pos"]):int(q["pos"]) + int(q["size"])] for q in p), [[int(q["size"]), order[int(q["pts"])], int("K" in q["flags"])] for q in p], desc

def move(job):
    out, i, pics, crf, tmp = job
    if not pics:
        return i, [], None, None
    ims = [picture(*p) for p in pics]
    w, h = ims[0].size
    mp4 = Path(tmp) / f"{out.name}{i:02}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", "25", "-i", "-",
        "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p",
        "-c:v", "libx264", "-threads", "2", "-profile:v", "high", "-level", "4.0", "-preset", "veryslow", "-crf", str(crf), "-g", str(GOP), "-keyint_min", str(GOP), "-sc_threshold", "0",
        "-bf", "2", "-refs", "3", "-x264-params", "aq-mode=3:open-gop=0", *COLOUR, "-color_range", "tv", str(mp4)], input=b"".join(im.tobytes() for im in ims), check=True)
    data, table, desc = packets(mp4)
    (out / f"m{i:02}.bin").write_bytes(data)
    return i, table, desc, (w, h)

def main():
    a = sys.argv[1:]
    crf = 23
    if "--crf" in a:
        k = a.index("--crf"); crf = int(a[k + 1]); del a[k:k + 2]
    base = Path(a[0]).resolve()
    srcs = json.loads(Path(a[1]).read_text(encoding="utf-8"))
    story = json.loads((base / "story.json").read_text(encoding="utf-8"))
    every, stops = [], []
    for c in story["chapters"]:
        s = srcs[c["id"]]; s = [s] if isinstance(s, str) else s
        pngs = [sorted(Path(p).glob("*.png")) for p in s] + [None]
        for p in pngs[:-1]:
            if len(p) != c["frames"]:
                sys.exit(f"{c['id']}: {len(p)} pngs, story.json says {c['frames']}")
        stops += [len(every) + f for _, f in c["stops"]]
        every += [((pngs[0], pngs[1]), i) for i in range(c["frames"])]
    for name, phone in (("d", False), ("m", True)):
        out = base / name
        out.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=Path(a[1]).resolve().parent) as tmp, ThreadPoolExecutor(3) as pool:
            jobs = [(out, i, [(s, k, phone) for s, k in every[x + 1:y]], crf, tmp) for i, (x, y) in enumerate(zip(stops, stops[1:]))]
            done = sorted(pool.map(move, jobs), key=lambda r: r[0])
            list(pool.map(lambda t: picture(*every[t[1]], phone).save(out / f"s{t[0]:02}.webp", quality=80, method=6), enumerate(stops)))
        desc = {r[2] for r in done if r[2]}; size = {r[3] for r in done if r[3]}
        if len(desc) != 1 or len(size) != 1:
            sys.exit(f"{name}: the moves do not share one set-up: {len(desc)} descriptions, sizes {size}")
        d, (w, h) = desc.pop(), size.pop()
        (out / "index.json").write_text(json.dumps({"codec": "avc1." + d[1:4].hex(), "w": w, "h": h, "desc": base64.b64encode(d).decode(), "moves": [r[1] for r in done]}, separators=(",", ":")), encoding="utf-8")
        m = sum(f.stat().st_size for f in out.glob("m*.bin")); s = sum(f.stat().st_size for f in out.glob("s*.webp"))
        n = sum(len(r[1]) for r in done)
        print(f"{name}/: {len(stops)} stills {s / 1e6:.1f} MB, {n} moving pictures {m / 1e6:.1f} MB ({m / n / 1e3:.0f} kB each), {w}x{h}")
    at = 0
    for c in story["chapters"]:   # the one picture a chapter shows without the player
        picture(every[at + c["still"]][0], every[at + c["still"]][1], False).save(base / c["folder"] / "still.webp", quality=80, method=6)
        at += c["frames"]
    story["v"] = story.get("v", 0) + 1
    text = json.dumps(story, separators=(",", ":"))
    for c in story["chapters"]:
        text = text.replace('{"id":"%s","name"' % c["id"], '\n {"id":"%s","name"' % c["id"])
    (base / "story.json").write_text(text + "\n", encoding="utf-8")

if __name__ == "__main__":
    main()
