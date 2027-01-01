"""Bake the approved Spanda Talk trace from the published v5 camera plates.

Run python tools/spanda_trace.py with the v6 manifest and v5 Git history.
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
STORY = Path("3d/scroll/spanda-story")
V5 = "33dd9f20d75ae883fc8bb21b8841a88bca7c87b3"
PAIR = 1.0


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

    frames = [frame(6), *move(6), frame(7), *move(7), frame(8)]
    assert len(frames) == 81 and all(im.shape == (j["h"], j["w"], 3) for im in frames)
    return frames, j


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def bump(t, a, b, k=0.18):
    return smooth((t - a) / k) * smooth((b - t) / k)


def curve(x, y, mask, width=2, closed=False):
    p = np.column_stack((x * 4 - 1300, y * 4)).round().astype(np.int32)
    cv2.polylines(mask, [p], closed, 255, width, cv2.LINE_AA, shift=1)


def after(img, t, i):
    base = img.copy()
    glow = np.zeros(base.shape[:2], np.uint8)
    hot = np.zeros_like(glow)
    # two ends of the same floor rail, measured at the original camera keys
    early = t < 2.2
    if early:
        cx, cy, rx, ry = 549.6, 330, 141.4, 46.45
        amp = bump(t, 0.26, 1.49, 0.24)
        center = 1.02 - 1.04 * smooth((t - 0.23) / 1.32)
    else:
        v = smooth((i - 43) / 18)
        cx = 548 - 1 * v
        cy = 285 + 6 * v
        rx = 88 + 18 * v
        ry = 73.55
        amp = bump(t, 2.81, 4.67, 0.22)
        center = 0.025 + 0.449 * smooth((t - 2.9) / 1.62)
    if amp > 0.001:
        for u in [center] if early else [center, 1 - center]:
            d = np.linspace(-0.16, 0.16, 480)
            pos = d + u
            valid = (pos > 0.015) & (pos < 0.985)
            d = d[valid]
            pos = pos[valid]
            phi = (pos - 0.5) * np.pi
            x = cx + rx * np.sin(phi)
            y = cy + ry * np.cos(phi)
            env = np.exp(-((d / 0.070) ** 2)) * amp
            # a tapered oscillation, advancing in the tangent plane of the arc
            wave = (np.sin(d * 101 + t * 5.5) + 0.31 * np.sin(d * 211 - t * 7.0)) * env
            xx = x + wave * np.sin(phi) * 6
            yy = y + wave * (13 if early else 11) * np.cos(phi)
            curve(xx, yy, glow, 2)
            curve(xx, yy, hot, 1)
            idx = len(d) // 2
            cv2.circle(
                glow,
                (int(x[idx] * 2 - 650), int(y[idx] * 2)),
                int(3 + 3 * amp),
                255,
                -1,
                cv2.LINE_AA,
            )
            if not early and 0.17 < amp:
                curve(x + wave * np.sin(phi) * 3, y - wave * 4 * np.cos(phi), glow, 1)
    if 4.38 < t < 6.25:
        amp = max(amp, bump(t, 4.38, 6.25, 0.20))
        q = smooth((t - 4.47) / 0.57)
        p = np.linspace(max(0, q - 0.55), q, 120)
        x = 538 + 18 * smooth(p)
        y = 362 - 20 * p
        if q < 0.999:
            curve(x, y, glow, 4)
        # warm light on the moving brass handle
        if t >= 4.98:
            sub = img[551:663, 1078 - 650 : 1156 - 650]
            z = cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY).mean(axis=1)
            fy = (np.convolve(z, np.ones(5) / 5, mode="same").argmax() + 551) / 2
            val = smooth((t - 4.98) / 0.22)
            if val > 0:
                cv2.ellipse(
                    glow,
                    (461, round(2 * fy)),
                    (int(31 * val), 3),
                    0,
                    0,
                    360,
                    220,
                    -1,
                    cv2.LINE_AA,
                )
        else:
            cv2.circle(
                glow, (int(x[-1] * 2 - 650), int(y[-1] * 2)), 6, 255, -1, cv2.LINE_AA
            )
    if not glow.any():
        return base

    def blur(s):
        return cv2.GaussianBlur(glow, (0, 0), s).astype(np.float32)

    a = (
        glow.astype(np.float32) * 0.67
        + hot * 0.55
        + blur(2) * 1.05
        + blur(6) * 1.65
        + blur(15) * 1.8
    )
    refl = cv2.GaussianBlur(glow, (11, 77), 2, sigmaY=18).astype(np.float32)
    a[23:] += refl[:-23] * 0.47
    a *= amp * 0.75
    rgb = np.stack((a * 0.38, a * 0.77, a * 1.20), axis=2)
    lit = np.clip(base.astype(np.float32) + rgb, 0, 255).astype(np.uint8)
    mix = PAIR if 2.7 <= t < 4.87 else 0.75
    return cv2.addWeighted(base, 1 - mix, lit, mix, 0)


def render(frames, t, phone):
    i = (
        round(43 * smooth((t - 0.72) / 1.96))
        if t < 3.69
        else 43 + round(37 * smooth((t - 3.69) / 1.69))
    )
    im = frames[i].copy()
    if phone:
        # The portrait plate spans x=980..1840 of the 2048x1152 master.
        # Lift only the light delta back to the plate, preserving its detail.
        w, h = im.shape[1], im.shape[0]
        transform = np.float32([[860 / w / 1.28, 0, 980 / 1.28 - 650], [0, 900 / h, 0]])
        crop = cv2.warpAffine(im, transform, (900, 900))
        delta = cv2.subtract(after(crop, t, i), crop)
        return cv2.add(
            im,
            cv2.warpAffine(
                delta, transform, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP
            ),
        )
    im[:, 650:1550] = after(im[:, 650:1550], t, i)
    return im


def bake(track):
    frames, index = plates(track)
    folder = ROOT / STORY / track
    for move, start, end, count in [(6, 0, 2.70, 83), (7, 2.70, 6.48, 107)]:
        with tempfile.TemporaryDirectory() as tmp:
            pics = []
            for n in range(1, count):
                # Undo the player's smoothstep before sampling the timed animation.
                q = 0.5 - math.sin(math.asin(1 - 2 * n / count) / 3)
                image = render(frames, start + (end - start) * q, track.name == "m")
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
    talk = next(c for c in story["chapters"] if c["id"] == "talk")
    if story["v"] != 6 or talk["stops"] != [["g", 41], ["h", 124], ["i", 231]]:
        raise SystemExit("Expected the Spanda v6 Talk timeline")
    cv2.setNumThreads(3)
    for track in ["d", "m"]:
        bake(Path(track))
