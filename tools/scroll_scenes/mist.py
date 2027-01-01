"""Use Laya's master camera matrices, linear depth layers and original splat compositor.
Only the flying material is re-simulated. The cabinet, stone and sky are unchanged.
"""

from pathlib import Path
import sys
import cv2 as cv
import numpy as np

from finish import KIT


def layers(env, chapter, clock, camera, original, source):
    gate = env["seg"]
    ribbon, unproject = env["ribbon"], env["unproj"]
    sheet, burst = env["sheet"], env["burst"]
    gold, blue = env["GOLD"], env["BLUE"]
    lid = env["LID"]
    back, front, edges = [], [], []

    def retain(strength, frame):
        if strength < 0.001:
            return
        b, p, e = original(chapter, frame, camera)
        for dst, src in ((back, b), (front, p)):
            dst.extend((q, v * strength, col) for q, v, col in src)
        edges.extend(edge * strength for edge in e)

    if chapter == "colour":
        lift = gate(clock, 8, 25)
        gain = gate(clock, 0, 8) * (1 - gate(clock, 32, 42))
        retain(1 - gain, source)
        if gain > 0.001:
            # The body continues to rise in gold after leaving the old
            # threshold. The moving edge has a narrow, unlit wake.
            old = lid + 4.07
            top = old + 2.35 * lift
            mark = sheet(
                camera,
                clock,
                top,
                gain * (1 - 0.18 * lift),
                x0=-8.7,
                x1=9.0,
                y0=2.6,
                y1=5.3,
                col=(1.0, 0.83, 0.52),
                bare=True,
            )
            if mark is not None:
                edges.append(mark)
            for left, right in ((-8.7, -4.5), (4.5, 9.0)):
                edge = sheet(
                    camera,
                    clock,
                    old,
                    0.62 * gain * lift,
                    x0=left,
                    x1=right,
                    y0=2.6,
                    col=(1.0, 0.69, 0.41),
                    bare=True,
                )
                if edge is not None:
                    edges.append(edge)
            for i, (x, h) in enumerate(((-4.0, 7.9), (0.28, 9.85), (4.35, 7.6))):
                particles = burst(
                    clock,
                    42 + i,
                    (x, 4.5, lid + 0.1),
                    h,
                    old + lift * 7.1,
                    gold,
                    (3.3 - 0.23 * lift) * gain,
                    spread=1.05,
                    n=704,
                )
                for q, v, color in particles:
                    separation = q[:, 2] - top + 0.21
                    v = v * (1 - 0.95 * np.exp(-np.square(separation / 0.44)))
                    front.append((q, v, color))
            for sign in (-1, 1):
                path = [
                    (sign * x, y, lid + z * (0.64 + 0.36 * lift))
                    for x, y, z in (
                        (0.01, 4.6, 0.1),
                        (1.4, 4.8, 1.33),
                        (4.8, 5.3, 3.3),
                        (5.26, 5.5, 5.2),
                        (3.5, 5.5, 6.1),
                        (2.19, 5.8, 5.2),
                    )
                ]
                front += ribbon(
                    clock,
                    138 + sign,
                    path,
                    [0.34, 0.8, 0.88, 1.12, 0.94, 0.36],
                    n=410,
                    pal=gold,
                    strength=gain * 0.97,
                    twist=0.88,
                    flat=0.64,
                )
    else:
        gain = gate(clock, 35, 46) * (1 - gate(clock, 69, 82))
        retain(1 - gain, source if clock < 46 else max(63, source))
        if gain > 0.001:
            # Both sides use the same clock, colour range and height. The
            # centre holds until the pair have reached the upper limit.
            pair = gate(clock, 46, 57)
            middle = gate(clock, 58, 68)
            for j in (-1, 0, 1):
                x = 1415 + 226 * j
                y = (488 - 160 * pair) if j else (525 - 113 * middle)
                floor = 654
                envelope = blue if j else np.array([(0.18, 0.42, 0.65), (0.43, 0.71, 0.93), (0.94, 0.95, 1)], "f")
                direction = j or 1
                path = [
                    (x + direction * off, y + (floor - y) * u)
                    for off, u in (
                        (-23, 1.0),
                        (4, 0.85),
                        (61, 0.64),
                        (42, 0.51),
                        (-43, 0.37),
                        (-72, 0.22),
                        (-20, 0.126),
                        (56, 0.145),
                        (76, 0.244),
                        (34, 0.31),
                    )
                ]
                p = unproject(camera, path, 1.042)
                front += ribbon(
                    clock,
                    298 + (0 if j else 2),
                    p,
                    [0.17, 0.54, 0.93, 1.21, 0.97, 0.83, 0.73, 0.62, 0.38, 0.13],
                    n=560,
                    pal=envelope,
                    strength=(0.56 if j else 0.4) * gain,
                    twist=1.12,
                    flat=0.65,
                )
                veil = unproject(
                    camera,
                    [
                        (x + direction * off, y + (floor - y) * u)
                        for off, u in (
                            (56, 0.86),
                            (70, 0.65),
                            (5, 0.47),
                            (-56, 0.44),
                            (-82, 0.24),
                            (-53, 0.145),
                            (53, 0.17),
                        )
                    ],
                    1.07,
                )
                back += ribbon(
                    clock,
                    275,
                    veil,
                    [0.25, 0.84, 0.99, 1.11, 0.64, 0.34, 0.16],
                    n=310,
                    pal=envelope,
                    strength=0.36 * gain,
                    twist=0.55,
                    flat=0.86,
                )
                # A short pair of equal height indicators brackets the moving tips.
                pts = unproject(camera, [(x - 105, y + 4), (x - 40, y), (x + 41, y), (x + 105, y - 4)], 1.036)
                front += ribbon(
                    clock,
                    599,
                    pts,
                    [0.039, 0.063, 0.063, 0.037],
                    n=136,
                    m=156,
                    pal=envelope,
                    strength=gain * 0.92,
                    twist=0.18,
                    flow=0.012,
                    flat=0.52,
                )
    return back, front, edges


def render(chapter, target, frames):
    import finish_lib

    folder = KIT / "laya"
    path = folder / "finish.py"
    raw = folder / "full/raw" / chapter
    target = Path(target)
    target.mkdir(parents=True, exist_ok=True)
    env = {"__file__": str(path)}
    saved = finish_lib.run
    args = sys.argv
    settings = {}
    try:
        finish_lib.run = lambda **opts: settings.update(opts)
        sys.argv = [str(path), chapter, str(raw), str(target)]
        exec(compile(path.read_bytes(), str(path), "exec"), env)
        original = env["mist"]
        for f in frames:
            out = target / f"{f:04}.png"
            if out.is_file():
                continue
            if chapter == "colour":
                source = f if f < 4 else 4 + max(0, f - 32)
            else:
                source = f if f < 50 else 50 + max(0, f - 69)
            env["mist"] = lambda ch, time, cam: layers(env, ch, f, cam, original, time)
            plate = cv.imread(str(raw / f"r{source:05}.png"), -1)
            result = finish_lib.finish(plate, source, ch=chapter, **settings)
            partial = out.with_suffix(".part.png")
            if not cv.imwrite(str(partial), result):
                raise OSError(str(out))
            partial.replace(out)
            print(chapter, f, flush=True)
    finally:
        finish_lib.run = saved
        sys.argv = args


if __name__ == "__main__":
    sys.path.insert(0, str(KIT / "kit"))
    render(sys.argv[1], sys.argv[2], [int(f) for f in sys.argv[3].split(",")])
