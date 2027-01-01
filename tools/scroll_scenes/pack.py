"""Rebuild just the affected scroll assets using the production encoder.

Run from the checkout root. WORK/final holds the graded, numbered takes.
The default stages only complete stories. --partial lets long renders finish
in any order, caching finished moves outside Git. See README.md.
"""

import argparse
import base64
import copy
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from finish import KIT
from sequence import CUTS, frames, retime

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
import scroll_video

BASE = "2ada649609856af8bc43ab1fe903a40a2e6a8963"
# x264 includes the initial QP in the picture parameter set. Keep it
# identical to the unchanged moves that share this track's decoder.
CRF = 23
QUALITY = 88


def baseline(path):
    return json.loads(subprocess.check_output(["git", "show", f"{BASE}:{path.as_posix()}"], cwd=ROOT))


def masters(slug, chapter):
    cid = chapter["id"]
    if slug == "tula":
        source_file = KIT.parent / "2026-12-29-tula-scroll" / "sources_full.json"
        locations = json.loads(source_file.read_text(encoding="utf8"))[cid]
        if isinstance(locations, str):
            locations = [locations]
    else:
        locations = [KIT / slug / "full/play" / cid]
    tracks = [sorted(Path(directory).glob("*.png")) for directory in locations]
    for track, directory in zip(tracks, locations):
        if len(track) != chapter["frames"]:
            raise ValueError(f"{directory}: {len(track)} masters for {chapter['frames']} frames")
    return list(zip(tracks[0], tracks[1] if len(tracks) > 1 else [None] * len(tracks[0])))


def assemble(slug, story, work):
    """Return the original and recut timelines, including transitions across chapters."""
    before, after = [], []
    for chapter in story["chapters"]:
        cid = chapter["id"]
        reel = masters(slug, chapter)
        before.extend(reel)
        cut = CUTS[slug].get(cid)
        if cut:
            for take, frame in frames(cut):
                after.append((work / "final" / take / f"{frame:04}.png", None) if take else reel[frame])
        else:
            after.extend(reel)
    return before, after


def spans(story, reel):
    stops, posters = [], {}
    at = 0
    for chapter in story["chapters"]:
        stops.extend(at + f for _, f in chapter["stops"])
        posters[chapter["folder"]] = reel[at + chapter["still"]]
        at += chapter["frames"]
    if at != len(reel) or sorted(stops) != stops:
        raise ValueError("Timeline and manifest disagree")
    return ([reel[f] for f in stops], [reel[a + 1 : b] for a, b in zip(stops, stops[1:])], posters)


def stamp(pictures, phone):
    # The same files can move between scratch drives. Hash the actual inputs
    # in playback order, including how each portrait frame will be cropped.
    digest = hashlib.sha256(f"{CRF}/{QUALITY}/{phone}".encode())
    digest.update(Path(scroll_video.__file__).read_bytes())
    for wide, tall in pictures:
        upright = phone and tall is not None
        path = tall if upright else wide
        try:
            with path.open("rb") as src:
                checksum = hashlib.file_digest(src, "sha256").digest()
        except FileNotFoundError:
            return None
        digest.update(b"upright" if upright else b"wide")
        digest.update(checksum)
    return digest.hexdigest()


def source(pair, phone):
    wide, tall = pair
    return (([wide], [tall] if tall else None), 0, phone)


def dump(data, path, pretty=False):
    text = json.dumps(data, separators=(",", ":"))
    if pretty:
        for ch in data["chapters"]:
            prefix = '{"id":"%s","name"' % ch["id"]
            text = text.replace(prefix, "\n " + prefix)
        text += "\n"
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_suffix(".part.json")
    partial.write_text(text, encoding="utf8", newline="\n")
    partial.replace(path)


def package(slug, work, apply, partial, plan):
    rel = Path("3d/scroll") / f"{slug}-story"
    staged = work / "packed" / rel
    original = baseline(rel / "story.json")
    story = copy.deepcopy(original)
    retime(slug, story)
    old_reel, new_reel = assemble(slug, original, work)
    old_stops, old_moves, old_posters = spans(original, old_reel)
    stops, moves, posters = spans(story, new_reel)
    if len(stops) != len(old_stops):
        raise ValueError("Changed number of stops")
    missing = {p for p, _ in new_reel if not p.exists()}
    changed = [i for i, span in enumerate(moves) if span != old_moves[i]]
    print(
        f"{slug}: {len(old_reel)} -> {len(new_reel)} frames, {len(stops)} stops, "
        f"{len(changed)} moves to encode, {len(missing)} missing masters",
        flush=True,
    )
    if plan:
        return
    if missing and not partial:
        raise FileNotFoundError(str(sorted(missing)[0]))
    cache = work / "encoded" / slug
    cache.mkdir(parents=True, exist_ok=True)
    deliver = []

    def entry(path, pictures, phone):
        signature = stamp(pictures, phone)
        if signature is None:
            return None
        dest = staged / path
        key = cache / path.with_suffix(".json")
        meta = json.loads(key.read_text()) if dest.exists() and key.exists() else {}
        if meta.get("signature") != signature:
            dest.parent.mkdir(parents=True, exist_ok=True)
            meta = {"signature": signature}
            if dest.suffix == ".webp":
                image = scroll_video.picture(*source(pictures[0], phone))
                tmp = dest.with_suffix(".part.webp")
                image.save(tmp, quality=QUALITY, method=6)
                tmp.replace(dest)
            else:
                if not pictures:
                    raise ValueError(f"{dest}: a changed motion span is empty")
                i = int(dest.stem[1:])
                with tempfile.TemporaryDirectory(dir=cache) as tmp:
                    folder = Path(tmp) / path.parent
                    folder.mkdir()
                    job = (folder, i, [source(p, phone) for p in pictures], CRF, tmp)
                    _, table, avcc, size = scroll_video.move(job)
                    meta.update(table=table, desc=base64.b64encode(avcc).decode(), size=list(size))
                    (folder / dest.name).replace(dest)
            dump(meta, key)
            print(f"  {slug} {path.as_posix()} {len(pictures)} frames", flush=True)
        deliver.append(path)
        return meta

    for name in ("d", "m"):
        phone = name == "m"
        index_path = Path(name) / "index.json"
        index = baseline(rel / index_path)
        if [len(m) for m in index["moves"]] != list(map(len, old_moves)):
            raise ValueError(f"{slug} {name}: baseline packet count mismatch")
        for i, frame in enumerate(stops):
            if frame != old_stops[i]:
                entry(Path(name) / f"s{i:02}.webp", [frame], phone)
        for i in changed:
            encoded = entry(Path(name) / f"m{i:02}.bin", moves[i], phone)
            if encoded is None:
                continue
            if encoded["desc"] != index["desc"] or encoded["size"] != [index["w"], index["h"]]:
                raise ValueError(f"{slug} {name}: incompatible H.264 configuration")
            index["moves"][i] = encoded["table"]
        if not missing:
            if list(map(len, index["moves"])) != list(map(len, moves)):
                raise ValueError("Missing motion packets")
            dump(index, staged / index_path)
            deliver.append(index_path)
    for name, frame in posters.items():
        if frame != old_posters[name]:
            entry(Path(name) / "still.webp", [frame], False)
    if missing:
        return
    dump(story, staged / "story.json", True)
    deliver.append(Path("story.json"))
    if apply:
        for path in deliver:
            dest = ROOT / rel / path
            if not dest.is_file():
                raise FileNotFoundError(f"Expected existing player asset: {dest}")
        for path in deliver:
            shutil.copyfile(staged / path, ROOT / rel / path)
    print(f"  {len(deliver)} assets {'copied' if apply else 'staged'} for {slug}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work", type=Path)
    parser.add_argument("products", nargs="*")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--partial", action="store_true")
    modes.add_argument("--apply", action="store_true")
    modes.add_argument("--plan", action="store_true")
    args = parser.parse_args()
    for slug in args.products or CUTS:
        if slug not in CUTS:
            parser.error(f"Unknown product: {slug}")
        package(slug, args.work.resolve(), args.apply, args.partial, args.plan)


if __name__ == "__main__":
    main()
