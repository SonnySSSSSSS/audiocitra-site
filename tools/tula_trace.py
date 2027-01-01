"""Bake the approved Tulā FX Auto trace from the published v5 camera plates.

Run python tools/tula_trace.py with the v6 manifest and v5 Git history.
Needs PyAV, OpenCV, numpy and the standard scroll_video dependencies.
Both tracks use the same 900px reference crop and the original stop stills.
"""

import base64
import json
import math
from pathlib import Path
import subprocess
import tempfile

import av
import cv2
import numpy as np
import scroll_video

ROOT = Path(__file__).resolve().parents[1]
STORY = Path("3d/scroll/tula-story")
V5 = "648966f2655235c230005921612bfceeabedda93"
STEPS = 84
DURATION = 2.02


def original(path):
    return subprocess.check_output(
        ["git", "show", f"{V5}:{(STORY / path).as_posix()}"], cwd=ROOT
    )


def plates(track):
    j = json.loads(original(track / "index.json"))

    def frame(i):
        return cv2.imdecode(
            np.frombuffer(original(track / f"s{i:02}.webp"), np.uint8), cv2.IMREAD_COLOR
        )

    def move(i):
        d = av.CodecContext.create("h264", "r")
        d.extradata = base64.b64decode(j["desc"])
        b = original(track / f"m{i:02}.bin")
        z = 0
        for size, t, _ in j["moves"][i]:
            pkt = av.Packet(b[z : z + size])
            pkt.pts = t
            z += size
            for f in d.decode(pkt):
                yield f.to_ndarray(format="bgr24")
        for f in d.decode(None):
            yield f.to_ndarray(format="bgr24")

    frames = [frame(16), *move(16), frame(17)]
    assert len(frames) == 38 and all(im.shape == (j["h"], j["w"], 3) for im in frames)
    return frames, j


def ease(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def flare(im, mask, a, color=(0.34, 0.72, 1.0)):
    if a <= 0:
        return
    field = mask.astype("float32") / 255.0
    light = field * 0.24
    for rad, mul in [(2, 1.1), (7, 1.28), (19, 2.35)]:
        light += cv2.GaussianBlur(mask, (0, 0), rad).astype("float32") * (mul / 255)
    im[:] = np.minimum(
        255, im + np.expand_dims(light * 200 * a, 2) * np.float32(color)
    ).astype(np.uint8)


def point(mask, p, r, amp):
    cv2.circle(
        mask,
        tuple(np.int32(np.round(p))),
        r,
        round(np.clip(amp * 255, 0, 255)),
        -1,
        cv2.LINE_AA,
    )


def cable(im, t):
    # Paths in the 900 px reference crop, measured from the shared control to each contact.
    m = np.zeros(im.shape[:2], np.uint8)
    if t < 0.76:
        return
    paths = [
        [(483, 454), (484, 483), (480, 505), (464, 550)],
        [
            (464, 550),
            (440, 560),
            (410, 563),
            (365, 562),
            (319, 567),
            (288, 577),
            (260, 594),
            (232, 619),
            (207, 642),
        ],
        [
            (464, 550),
            (473, 569),
            (470, 586),
            (458, 605),
            (435, 633),
            (426, 653),
            (426, 666),
            (436, 678),
        ],
        [
            (464, 550),
            (500, 544),
            (524, 545),
            (541, 552),
            (564, 572),
            (596, 604),
            (620, 617),
            (646, 620),
            (676, 613),
            (708, 596),
        ],
    ]

    def pulse(path, start, end):
        f = (t - start) / (end - start)
        pts = np.array(path)
        dist = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        for x in np.arange(f - 0.22, f + 0.009, 0.008):
            if 0 <= x <= 1:
                p = [np.interp(x * dist[-1], dist, v) for v in pts.T]
                point(m, p, 4, (1 - abs(x - f) / 0.23) ** 2)

    pulse(paths[0], 0.78, 0.97)
    for path, start, end in zip(paths[1:], [0.97, 1, 1.06], [1.23, 1.30, 1.43]):
        pulse(path, start, end)
        x, y = path[-1]
        e = t - end
        if 0 <= e < 0.48:
            fade = 1 - ease(e / 0.47)
            point(m, (x, y - 3), 8, fade)
            cv2.ellipse(
                m,
                (x, y + 4),
                (int(12 + 32 * ease(e / 0.5)), int(5 + 10 * ease(e / 0.5))),
                0,
                0,
                360,
                int(170 * fade),
                2,
                cv2.LINE_AA,
            )
            for off in (-1, 1):
                xx = np.arange(0, 95)
                for z in xx:
                    u = x + off * z
                    sub = im[y - 10 : y + 14, u, 1]
                    m[y - 10 : y + 14, u] = np.maximum(
                        m[y - 10 : y + 14, u],
                        np.uint8(
                            np.clip((sub.astype(float) - 45) * 2, 0, 170)
                            * np.exp(-(((z - 150 * e) / 22) ** 2))
                            * fade
                        ),
                    )
    flare(im, m, 0.84)


def render(frames, t, phone):
    # Keep the camera move at 1.68 seconds. The last contact fades on the held end pose.
    i = round(37 * ease(t / 1.68))
    im = frames[i].copy()
    if phone:
        # The portrait plate spans x=980..1840 of the 2048x1152 master.
        # Lift only the light delta back to the plate, preserving its detail.
        w, h = im.shape[1], im.shape[0]
        transform = np.float32([[860 / w / 1.28, 0, 980 / 1.28 - 650], [0, 900 / h, 0]])
        crop = cv2.warpAffine(im, transform, (900, 900))
        lit = crop.copy()
        cable(lit, t)
        delta = cv2.subtract(lit, crop)
        return cv2.add(
            im,
            cv2.warpAffine(
                delta, transform, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP
            ),
        )
    cable(im[:, 650:1550], t)
    return im


def bake(track):
    frames, index = plates(track)
    folder = ROOT / STORY / track
    move = 16
    with tempfile.TemporaryDirectory() as tmp:
        pics = []
        for n in range(1, STEPS):
            # Undo the player's smoothstep before sampling the timed animation.
            q = 0.5 - math.sin(math.asin(1 - 2 * n / STEPS) / 3)
            image = render(frames, DURATION * q, track.name == "m")
            file = Path(tmp) / f"{n}.png"
            if not cv2.imwrite(str(file), image, [cv2.IMWRITE_PNG_COMPRESSION, 1]):
                raise OSError(file)
            pics.append((([file], [file]), 0, track.name == "m"))
        _, table, desc, _ = scroll_video.move((Path(tmp), move, pics, 23, tmp))
        assert desc == base64.b64decode(index["desc"])
        index["moves"][move] = table
        (folder / f"m{move:02}.bin").write_bytes(
            (Path(tmp) / f"m{move:02}.bin").read_bytes()
        )
    (folder / "index.json").write_text(
        json.dumps(index, separators=(",", ":")), encoding="utf8"
    )


if __name__ == "__main__":
    story = json.loads((ROOT / STORY / "story.json").read_bytes())

    more = next(c for c in story["chapters"] if c["id"] == "more")
    if (
        story["v"] != 6
        or story["secs"][16] != DURATION
        or more["stops"][3:5] != [["m3", 83], ["m4", 83 + STEPS]]
    ):
        raise SystemExit("Expected the Tulā v6 FX Auto timeline")
    cv2.setNumThreads(3)
    for track in ["d", "m"]:
        bake(Path(track))
