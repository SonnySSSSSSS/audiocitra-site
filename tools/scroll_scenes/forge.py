"""Agni. In the same foundry, re-use the native camera, sparks and metal shaders."""

from math import pi
import numpy as np
from geometry import group, pin, block, rail, lights, glow, power, collar
from pedals import pedals


def routing(src, lib):
    """One mould, two cells. A serial pour gives way to parallel branches."""
    initial = set(src["S"].objects)
    c = src["onz"](11, 1416, 794, src["FZ"] + 0.97)
    width = src["size"](11, c, 100)
    c[2] = src["FZ"] + 0.14
    die = group("Routing die", c, (0, 0, -0.035))
    die.scale = (width,) * 3
    iron, steel, soot = src["IRON"], src["STEEL"], src["SOOT"]
    lip = lib.matte((0.31, 0.237, 0.164), 0.292, 0.87)
    bronze = lib.matte((0.38, 0.137, 0.048), 0.27, 0.91)
    block(die, (0, 0, -0.08), (6.68, 3.74, 0.62), iron, 0.11)
    block(die, (0, 0, 0.183), (6.46, 3.54, 0.27), steel, 0.064)
    collar(die, (0, 0, 0.295), (6.47, 3.6, 0.153), 0.08, lip, 0.024)
    collar(die, (0, 0, 0.283), (6.18, 3.34, 0.099), 0.038, soot, 0.013)
    for side in (-1, 1):
        for edge in (-1, 1):
            x, y = 2.85 * side, 1.435 * edge
            pin(die, (x, y, 0.323), 0.116, 0.064, soot)
            pin(die, (x, y, 0.374), 0.085, 0.068, lip)
            block(die, (x, y, 0.409), (0.137, 0.021, 0.01), soot, 0.004, (0, 0, x * y))
        for k in range(6):
            x = side * (2.34 + 0.082 * k)
            block(die, (x, 0, 0.298), (0.047, 1.35 - 0.12 * k, 0.088), iron, 0.016)
        for k in range(28):
            x = (k - 13.5) * 0.195
            block(die, (x, -1.844, 0.105), (0.102, 0.16, 0.26), steel, 0.018)
    lamps = []
    for i in range(6):
        m = glow("Selector", (1, 0.165, 0.013), 0)
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.054, 0.009, 0.002, 1)
        x = (i - 2.5) * 0.33
        block(die, (x, -1.431, 0.347), (0.275, 0.27, 0.085), iron, 0.027)
        block(die, (x, -1.431, 0.398), (0.19, 0.141, 0.032), bronze, 0.013)
        block(die, (x, -1.431, 0.416), (0.147, 0.079, 0.017), m, 0.007)
        lamps.append(m)
    X = (-2.03, 0)
    Y = (2.03, 0)
    A = (-0.94, 0.74)
    B = (0.94, -0.74)
    # The transfer channel is only hot in series. In parallel both cells
    # take from the same inlet, then drain through their own return.
    troughs = [
        ("in", [(-2.98, 0), (-2.6, 0), X], 0, 0.17),
        ("lead", [X, (-1.80, 0.091), (-1.54, 0.492), (-1.26, 0.701), A], 0.17, 0.36),
        ("bridge", [A, (-0.49, 0.696), (-0.226, 0.42), (0, 0), (0.226, -0.42), (0.49, -0.696), B], 0.36, 0.64),
        ("return", [B, (1.26, -0.701), (1.54, -0.492), (1.80, -0.091), Y], 0.64, 0.83),
        ("top", [A, (-0.32, 0.74), (0.68, 0.74), (1.26, 0.701), (1.54, 0.492), (1.80, 0.091), Y], 0.36, 0.83),
        (
            "base",
            [X, (-1.80, -0.091), (-1.54, -0.492), (-1.26, -0.701), (-0.68, -0.74), (0.32, -0.74), B],
            0.17,
            0.64,
        ),
        ("out", [Y, (2.6, 0), (2.98, 0)], 0.83, 1),
    ]
    channels = []
    for name, path, begin, end in troughs:
        p = np.array([(x, y, 0.439) for x, y in path])
        line = src["resample"](p, 122)
        r = 0.137 if name in ("in", "out") else 0.114
        rail("Raised slag", line - [0, 0, 0.179], r + 0.13, iron, die)
        rail("Graphite", line - [0, 0, 0.132], r + 0.079, soot, die)
        o = src["stube"](p, r, src["HOT"], 0.76, m=122, side=16, parent=die, taper=False, ripple=0.072)
        o.name = "Channel " + name
        data = o.data
        v = np.empty(len(data.vertices) * 3, "f")
        data.vertices.foreach_get("co", v)
        flow = np.empty_like(v)
        data.attributes["flow"].data.foreach_get("vector", flow)
        channels.append((name, o, begin, end, v.reshape(122, 16, 3), flow.reshape(-1, 3)))
    wells = []
    for i, (x, y) in enumerate(((-2.92, 0), A, B, (2.92, 0))):
        r = 0.315 if i in (1, 2) else 0.214
        w = src["moltenmat"]("Bath", 1.18, True, -0.22, False)
        pin(die, (x, y, 0.355), r + 0.14, 0.15, iron)
        pin(die, (x, y, 0.410), r + 0.087, 0.088, lip)
        pin(die, (x, y, 0.442), r + 0.049, 0.053, soot)
        disc = pin(die, (x, y, 0.469), r, 0.05, w)
        wells.append((disc, (0.037, 0.358, 0.642, 0.969)[i]))
        if i in (1, 2):
            for n in range(5):
                a = pi * (0.18 + n * 0.156 + i - 1)
                xx, yy = x + (r + 0.117) * np.cos(a), y + (r + 0.117) * np.sin(a)
                pin(die, (xx, yy, 0.462), 0.029, 0.044, bronze)
    lights(
        c,
        [
            (c + [-9, -9, 9], 11, 1.5, 1600, (1, 0.54, 0.24)),
            (c + [9, 6, 7], 12, 1.9, 1140, (1, 0.47, 0.24)),
            (c + [-1, -18, 3], 12, 1.1, 880, (0.78, 0.8, 0.94)),
        ],
        set(src["S"].objects) - initial,
    )

    def pose(f, amount):
        die.location.z = c[2] - (1 - amount) * width * 1.27
        parallel = lib.seg(f, 98, 103)
        head = (f - 83) / 12 if f < 98 else (f - 100) / 15
        for i, m in enumerate(lamps):
            power(m, 0.01 + 4 * amount * ((1 - parallel) if i == 0 else parallel if i == 1 else 0))
        for name, o, a, b, xyz, flow in channels:
            k = np.linspace(a, b, len(xyz))
            hot = np.clip((head - k) * 11, 0, 1)
            if f >= 98:
                if name == "bridge":
                    hot = np.full_like(k, 1 - parallel)
                elif name in ("in", "lead", "return", "out"):
                    hot = np.maximum(hot, 0.882)
            elif name in ("top", "base"):
                hot[:] = 0
            o.hide_render = bool(hot.max() < 0.001 or amount < 0.01)
            if o.hide_render:
                continue
            z = xyz.copy()
            z[..., 2] += 0.024 * np.sin(k * 29 - f * 0.43)[:, None] - 0.266 * (1 - hot[:, None])
            o.data.vertices.foreach_set("co", z.ravel())
            heat = hot * (0.565 + 0.23 * np.exp(-(((k - head + 0.116) / 0.153) ** 2)))
            src["SL"]._attr(o.data, "glow", "FLOAT", np.repeat(heat, 16))
            adv = flow.copy()
            adv[:, 0] -= 0.212 * f
            src["SL"]._attr(o.data, "flow", "FLOAT_VECTOR", adv)
            o.data.update()
        for disc, t in wells:
            disc.location.z = (
                0.554 + 0.014 * np.sin(f * 0.32 + t * 33) - 0.25 * (1 - lib.seg(f, 82 + 12 * t, 84 + 12 * t))
            )

    return pose


def waves(src, lib):
    # These are the two modulation slots. Give the lower-frequency stream a
    # cooled crust on its far side so it is readable across the bright crests.
    K = src["K"]
    slow = src["moltenmat"]("Cooler front", 0.83, False, 0.072)
    rim = src["Stream"]("Oxide", src["SOOT"])

    def pose(f):
        show = lib.seg(f, 133, 149)
        bend = lib.seg(f, 140, 158)
        phase = 0.087 * (f - 148)
        x = np.linspace(1044, 1782, 186)
        u = np.linspace(0.0, 1.0, len(x))
        sway = np.sin(u * 4 * pi + 0.7 - 0.42 * phase)
        var = 0.47 + 0.53 * np.sin(u * 2 * pi + 0.4) ** 2
        y1 = 334 - 139 * var * np.sin(u * 10 * pi + phase * 0.58 + 0.73 * bend * sway) - bend * 37 * sway
        y2 = 369 - 87 * sway
        for i, (stream, _) in enumerate(src["STR"]):
            if i:
                stream.o.data.materials[0] = slow
            y = (y1, y2)[i]
            ydepth = (21, 13)[i]
            thick = (27 if not i else 20) * (1 - 0.15 * np.cos(19 * u + phase))
            b = src["sheet"](
                12,
                list(zip(x, y - thick)),
                list(zip(x, y + thick)),
                ydepth,
                glow=0.61 if not i else 0.445,
                depth=1.4,
                ripple=0.065,
                crest=0.25 if not i else 0.11,
            )
            mask = np.clip(np.minimum(K, 1 - K) * 17, 0.01, 1) ** 0.58
            if i:
                mask *= np.clip(10 * (show * 1.15 - K), 0, 1)
            if f <= 134:
                mask *= np.clip(10 * ((f - 126) * 0.143 - K), 0, 1)
            if f > 162:
                mask *= np.clip(10 * (K - (f - 163) * 0.111), 0, 1)
            stream.set(b["c"], b["h"], b["d"], b["g"], b["w"], phase * 3.0, 0.0, mask, b["cr"])
            if i:
                rim.set(
                    b["c"] + [0, 0.9, -0.05],
                    b["h"] * 1.34,
                    b["d"] * 0.8,
                    b["g"] * 0,
                    0.035,
                    phase * 3.0,
                    0.0,
                    mask,
                    0.0,
                )
        for item in src["FXO"][12]:
            item.o.hide_render = True

    return pose, rim


def install(src, lib):
    original = src["pic"]
    original(36)
    before = set(src["S"].objects)
    stamp = pedals(src)
    cast = set(src["S"].objects) - before
    roots = [o for o in cast if o.type == "EMPTY" and o.name.startswith("Casting")]
    warm = [o for o in cast if o.type == "LIGHT"]
    boxes = {o: o.data.energy for o in warm if o.name.startswith("Strip softbox")}
    route = routing(src, lib)
    # The native lens moves all the way from the furnace to the sloping die.
    # Match its stop position to the closer pedal pass.
    src["CAM"][10] = (*src["CAM"][10][:-1], src["CAM"][10][-1] + 3)
    wave, rim = waves(src, lib)
    src["S"].camera.data.dof.aperture_fstop = 0.15

    def pose(f):
        source = float(np.interp(f, [18, 34, 74, 88, 120, 136, 162, 182], [18, 36, 36, 54, 54, 72, 72, 90]))
        original(source)
        for n in (10, 11):
            for o in src["PROPS"][n].children:
                o.hide_render = True
        amount = lib.seg(f, 21, 33) * (1 - lib.seg(f, 74, 83))
        for o in roots:
            o.delta_location.z = -5.5 * (1 - amount)
        for o, p in boxes.items():
            o.data.energy = p
        stamp(float(np.interp(f, [32, 74], [0, 47])))
        for o in warm:
            o.data.energy *= amount
        route(f, lib.seg(f, 80, 89) * (1 - lib.seg(f, 120, 128)))
        src["S"].camera.data.dof.aperture_fstop = 0.15 + 0.48 * lib.seg(f, 18, 34) * (1 - lib.seg(f, 120, 133))
        rim.o.hide_render = True
        if 124 <= f <= 173:
            wave(f)
        if f > 173:
            for item in src["FXO"][12]:
                item.o.hide_render = True
            for stream, _ in src["STR"]:
                stream.o.hide_render = True

    return pose
