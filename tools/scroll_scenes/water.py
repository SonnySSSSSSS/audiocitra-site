"""Water and emissive material must move together on the same surface."""

from math import cos, sin, pi

import bpy
import numpy as np

from geometry import block, group, marker, obj, pin, rail


def unit_interval(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def programs(src, lib):
    """Six counts of submerged lights. Three crests replace them and soften before widening."""
    previous = src["sea"]
    previous.o.hide_render = True

    def dense(g, lo, hi):
        return np.r_[g[g < lo - 0.02], np.arange(lo, hi, 0.044), g[g > hi]].astype("f")

    x, y = np.meshgrid(dense(src["X"][0], -11, 11), dense(src["Y"][:, 0], -14, 0))
    sea = lib.surface("Program ripples", x, y, src["height"](x, y, 234, 0.34), src["wm"])
    src.update(sea=sea, X=x, Y=y)
    for coll in bpy.data.collections:
        if coll != src["S"].collection and previous.o.name in coll.objects:
            if any(o.type == "LIGHT" and o.light_linking.receiver_collection == coll for o in src["S"].objects):
                coll.objects.link(sea.o)
                coll.collection_objects[-1].light_linking.link_state = "EXCLUDE"
    src["CAM"][13] = (2, 34, 34, (1130, 112, 1690, 560), 1.0)
    src["CAM"][14] = (2, 34, 34, (1130, 112, 1690, 560), 1.0)
    lib.aim(*src["CAM"][13][:4], fstop=1.0)
    origin = np.array(src["S"].camera.location)

    def unproject(u, v):
        d = np.array(marker(u, v, 1.0)) - origin
        return (origin + d * ((src["WL"] - origin[2]) / d[2]))[:2]

    groups = []
    # Preserve the six real program counts in the original order. Place the
    # front three and rear three at distinct distances from the listener.
    for i, (count, _, _) in enumerate(src["GR"]):
        u = (1145, 1392, 1650)[i % 3]
        v = (865, 669)[i // 3]
        r = {3: 47, 4: 58, 8: 77}[count]
        points = []
        for j in range(count):
            a = 2 * pi * j / count + {3: pi / 2, 4: pi / 4, 8: pi / 8}[count]
            points.append(unproject(u + r * cos(a), v - 0.73 * r * sin(a)))
        groups.append((unproject(u, v), points))
    src["lights25"] = lambda: [p for _, points in groups for p in points]
    # Reuse the master currents, lens and glints. Replace only the sub-surface
    # emissions and displacements on the two beats. A shared material is used on
    # both sides of every cut.
    u, v, _ = lib.screen(np.stack((x, y, 0 * x + src["WL"]), axis=-1).reshape(-1, 3)).T
    u, v = (a.reshape(x.shape).astype("f") for a in (u, v))
    area = (u > 845) & (u < 1975) & (v > 447) & (v < 1126)
    sea_x, sea_y = x[area], y[area]
    teal = np.array((0.10, 0.80, 0.66), "f")
    white = np.array((0.64, 1.0, 0.97), "f")
    rng = np.random.default_rng(7832)
    indices = rng.integers(0, len(sea_x), 126000)
    sizes = 0.003 + 0.016 * rng.random(len(indices)) ** 2
    dust = lib.grains(
        "Spray",
        np.zeros((len(indices), 3)),
        0.01,
        1.0,
        lib.glowmat((0.60, 0.93, 0.93), 1.74, (0.2, 0.3, 0.3), 0.22),
    )

    def pose(t):
        # Local time 0..30 is 12 to 13; 30..66 is 13 to 14; 66..84 leaves for 15.
        g = float(np.interp(t, (0, 23, 30, 46, 66, 84), (12, 13, 13, 14, 14, 15)))
        clock = float(np.interp(t, (0, 30, 66, 84), (216, 234, 252, 270)))
        src["world"](g, clock)
        height = np.empty((*x.shape, 3), "f")
        sea.d.vertices.foreach_get("co", height.ravel())
        em = np.zeros_like(height)
        shine = np.zeros((area.sum(), 3), "f")
        dz = np.zeros(len(shine), "f")
        wash = 1 - lib.seg(t, 31, 44)
        grain = 0.53 * np.sin(7 * sea_x + 8.1 * sea_y + 0.17 * t) + 0.31 * np.sin(
            11 * sea_y - 14.6 * sea_x + t * 0.14
        )
        grain += 0.14 * np.sin(25 * sea_x - 19 * sea_y - 0.07 * t) + 0.19 * np.sin(17.5 * sea_x + 7 * sea_y)
        dapple = 0.35 + 0.63 * (0.52 + 0.51 * grain) ** 2
        for i, (centre, spots) in enumerate(groups):
            start = 6 + 3.2 * ((i + 3) % 6)
            gate = lib.seg(t, start, start + 6) * wash
            if gate <= 0:
                continue
            flash = 1 + 0.85 * np.exp(-(((t - start - 5) / 2.76) ** 2))
            radius = np.hypot(sea_x - centre[0], sea_y - centre[1])
            pulse = np.exp(-(((radius - 0.46 - 0.061 * (t - start) + 0.06 * grain) / 0.081) ** 2)) * max(
                0.07, 1 - (t - start) / 21
            )
            crown = np.exp(-(((radius + 0.083 * grain - (1.19 if len(spots) < 8 else 1.71)) / 0.10) ** 2))
            dz += gate * (0.095 * pulse + 0.077 * crown)
            shine += (gate * (0.13 * pulse + 0.09 * crown) * dapple)[:, None] * teal
            for px, py in spots:
                r = np.hypot(
                    sea_x - px + 0.048 * np.sin(2 * sea_y + 0.17 * t),
                    sea_y - py + 0.049 * np.cos(2 * sea_x - 0.18 * t),
                )
                glass = np.exp(-(((r + 0.026 * grain) / 0.189) ** 2))
                wake = np.exp(-(((r - 0.379 + 0.046 * grain) / 0.10) ** 2))
                dz += gate * (0.14 * glass - 0.049 * wake + 0.021 * grain * wake)
                shine += (gate * flash * (1.26 * glass + 0.11 * wake) * (0.82 + 0.27 * grain))[:, None] * white
                shine += (gate * 0.163 * np.exp(-((r / 0.48) ** 2)))[:, None] * teal
        # The tops round off in place. Only the second gesture expands the width.
        weight = lib.seg(t, 35, 45) * (1 - lib.seg(t, 66, 84))
        if weight:
            rounded = lib.seg(t, 44, 55)
            wide = lib.seg(t, 55, 65)
            at = (u[area] - 1410) / (1 + 0.19 * wide)
            # Distance to the actual trace, including its steep sections. A
            # local normal alone can illuminate an entire column past a peak.
            delta = v[area] + 3.67 * grain + 2.24 * np.sin(0.17 * t + 1.9 * sea_y)
            distance = np.full_like(at, 1.0e6)
            for step in range(-28, 29, 2):
                angle = 0.5 + 0.5 * np.cos(2 * pi * (at + step) / 196)
                peak = angle**2.92
                z = peak + (0.81 * angle - peak) * rounded
                signed = delta - 856 + 177 * z
                d = signed**2 + step**2
                distance = np.minimum(distance, d)
            fade = unit_interval((305 - np.abs(at)) / 38) * weight
            crest = fade * np.exp(-distance / 74)
            lip = fade * np.exp(-(((np.sqrt(distance) - 14) / 8.5) ** 2))
            dz += (0.16 + 0.048 * grain) * crest - 0.071 * lip
            shine += (crest * (0.39 + 0.4 * dapple))[:, None] * white
            shine += ((0.078 * lip + 0.23 * fade * np.exp(-distance / 441)) * dapple)[:, None] * teal
        em[area] = shine
        height[..., 2][area] += dz
        sea.move(height[..., 2])
        base = np.empty_like(em)
        sea.d.attributes["em"].data.foreach_get("vector", base.ravel())
        lib._attr(sea.d, "em", "FLOAT_VECTOR", base + 0.78 * em)
        lib._attr(sea.d, "em2", "FLOAT_VECTOR", 0.12 * em)
        sea.d.update()
        lift = np.maximum(0, grain[indices] * 0.062)
        wet = np.clip(3.9 * shine[indices, 1], 0, 1)
        q = np.c_[
            sea_x[indices] + 0.011 * np.sin(t * 0.39 + indices),
            sea_y[indices],
            height[..., 2][area][indices] + lift,
        ]
        dust.move(q, radius=sizes * wet, glow=wet * 0.84)

    return pose


def chamber(src, lib):
    """A solid, bowed sill follows the footprint of the timber diffusers."""
    wood = src["wood"][0][0].active_material
    for o, _ in src["wood"]:
        o.hide_render = True
    src["wood"] = []
    brass = lib.matte((0.39, 0.175, 0.049), 0.29, 0.86)
    bitumen = lib.matte((0.014, 0.0058, 0.003), 0.29, 0.32)
    walnut = lib.matte((0.08, 0.029, 0.008), 0.36, 0.28)
    center = src["BC"]
    root = group("Reflections", (center[0], center[1], src["WZ"]))
    angle = np.linspace(-0.30, pi + 0.30, 241)

    def curve(z, d=0):
        return np.c_[(6.08 + d) * np.cos(angle), (5.13 + d) * np.sin(angle), angle * 0 + z]

    def rim(z, rise, m):
        rings = [curve(z, -0.39), curve(z, 0.39), curve(z + rise, 0.39), curve(z + rise, -0.39)]
        n = len(angle)
        faces = []
        for i in range(4):
            a = i * n
            b = (i + 1) % 4 * n
            faces.extend((a + j, a + j + 1, b + j + 1, b + j) for j in range(n - 1))
        faces.extend([(0, n, 2 * n, 3 * n), (4 * n - 1, 3 * n - 1, 2 * n - 1, n - 1)])
        obj("Bentwood", np.concatenate(rings), faces, m, (0, 0, 0), root, 0.025)

    rim(-0.31, 0.76, walnut)
    rim(0.44, 0.10, bitumen)
    rail("Inlaid brass", curve(0.42, -0.39), 0.036, brass, root)
    rail("Waterline", curve(0.11, -0.40), 0.025, brass, root)
    for i, a in enumerate(np.linspace(-0.27, pi + 0.27, 31)):
        # Rotate the flat along the ellipse's tangent so both ends face in.
        tangent = np.arctan2(5.13 * cos(a), -6.08 * sin(a))
        height = 5.38 - 0.49 * cos(a) ** 2 + 0.19 * cos(a * 6)
        b = group("Slat", (6.08 * cos(a), 5.13 * sin(a), 0.50), (0, 0, tangent), root)
        block(b, (0, 0, height / 2), (0.47, 0.43, height), wood, 0.044)
        block(b, (0, 0.214, height * 0.48), (0.318, 0.055, height * 0.91), walnut, 0.012)
        block(b, (0, 0.247, height * 0.49), (0.092, 0.022, height * 0.87), wood, 0.009)
        for z in (0.14, height - 0.11):
            block(b, (0, 0, z), (0.49, 0.45, 0.125), brass, 0.018)
            pin(b, (0, 0.245, z), 0.052, 0.03, brass, True)
    rail("Sill shadow", curve(0.69, 0.245), 0.035, bitumen, root)
    old_field = src["field"]

    def field(i, ph):
        if i != 11:
            return old_field(i, ph)
        F = src["Z0"]()
        src["base"](F, 0.11, 0.44, 0.004)
        x, y = src["GX"], src["GY"]
        rr = np.hypot(x / 6.05, (y - 5.2) / 5.12)
        direct = src["rings"]
        direct(
            F,
            (0, 6.6),
            0.94,
            ph,
            0.032,
            0.53,
            (1, 0.54, 0.18),
            0.3,
            5.5,
            1.8,
            18,
            0.27,
            unit_interval((1 - rr) / 0.08),
        )
        # Returning arc comes from the inside face of the wood.
        front = 0.95 - 0.41 * lib.seg(ph, 32.4, 34.5)
        back = np.exp(-(((rr - front) / 0.027) ** 2)) * unit_interval((y - 4) / 2.1)
        src["add"](F, 0.082 * back, 0.55 * back, (1, 0.57, 0.23))
        return F

    src["field"] = field
    std = src["set_wood"]

    def set_wood(amount):
        std(amount)
        root.location.z = src["WZ"] - 6.67 * (1 - amount)
        for o in root.children_recursive:
            o.hide_render = amount < 0.005

    src["set_wood"] = set_wood
    src["CAMP"][11][8] += 0.026
    # Preserve the opening as the wall returns.
    src["CAMP"][11][7] *= 0.948


def freeze(src, lib):
    """An existing crest stops travelling. The small ripples beyond it continue."""
    x, y = src["GX"], src["GY"]
    salt = np.random.default_rng(7215)
    sea = src["sea"]
    for ob in ("shim", "heldring"):
        src[ob].o.hide_render = True
    src["set_held"] = lambda v: None
    old = src["field"]

    def field(i, ph):
        if i != 14:
            return old(i, ph)
        F = src["Z0"]()
        src["base"](F, 0.12, 0.31, 0.006)
        return F

    src["field"] = field
    # The plane is wider than the plate and its silhouette clears the corners.
    # Leave a small margin for portrait screens.
    src["CAMP"][14][7] *= 0.824
    src["CAMP"][14][8] += 0.021
    src["CAMP"][14][9] -= 0.035
    # Leave most of the foreground dark. The arrested wave is a broken,
    # oblique return from one side of the receiver, with two smaller echoes.
    dx, dy = x + 0.97, (y - 1.4) / 0.93
    theta = np.arctan2(dy, dx)

    def skew(a):
        return 0.14 * np.cos(a * 3 + 0.56) + 0.156 * np.sin(a * 5) + 0.046 * np.cos(14 * a - 0.8)

    def flashes(a):
        return (
            0.82 * np.maximum(0.0, np.cos(a * 3.0 - 0.86)) ** 6 + 0.32 * np.maximum(0.0, np.sin(7 * a - 1.43)) ** 4
        )

    radius = np.hypot(dx, dy) + 0.15 * src["N1"] + 0.069 * src["N2"] + skew(theta)
    glint = flashes(theta)
    rnd = np.clip(0.53 + 0.52 * src["N1"] + 0.67 * src["N2"], 0.035, 1.08)
    k = 937
    a = salt.random(k) * 2 * pi
    offset = salt.normal(0, 0.155, k)
    scatter = salt.exponential(0.048, k)
    weight = salt.power(0.77, k)
    opacity = 0.18 + salt.random(k) * 1.01
    flecks = lib.grains("Ice motes", np.zeros((k, 3)), 0.01, 0.01, lib.glowmat((1.0, 0.825, 0.52), 1.68))

    def pose(t):
        # gain 18..51 and the first eighteen frames of the following chapter
        # use the same surface clock at their common seam.
        wt = lib.seg(t, 18, 37) * (1 - lib.seg(t, 51, 68))
        src["state"](13 + lib.seg(t, 18, 40) + lib.seg(t, 51, 69))
        # First catch a travelling wave. Then only the surrounding water moves.
        r = 5.01 + 1.96 * lib.seg(t, 18, 36)
        q = radius - r
        crest = np.exp(-((q / 0.179) ** 2))
        wake = np.exp(-(((q + 0.315) / 0.235) ** 2))
        detail = np.exp(-(((q - 0.81 - 0.12 * src["N1"]) / 0.15) ** 2))
        ripple = np.sin(q * 6.18 - t * 0.264 + src["N1"]) * np.clip(q - 0.37, 0, 1) * np.exp(-np.abs(q) * 0.23)
        held = crest * (0.074 + glint) * rnd
        pts = np.empty((*x.shape, 3), "f")
        sea.d.vertices.foreach_get("co", pts.ravel())
        col = np.empty((*x.shape, 4), "f")
        sea.d.attributes["col"].data.foreach_get("color", col.ravel())
        z = pts[..., 2] + wt * (
            (0.046 + 0.105 * glint) * (crest - 0.62 * wake) + 0.09 * held + 0.041 * ripple + 0.036 * detail
        )
        col[..., :3] += (wt * (0.639 * held + 0.095 * glint * detail + 0.084 * np.maximum(0, ripple) ** 8))[
            ..., None
        ] * np.array((1, 0.68, 0.37))
        sea.move(z)
        lib._attr(sea.d, "col", "FLOAT_COLOR", col)
        sea.d.update()
        rr = r + offset - skew(a)
        lustre = flashes(a)
        flecks.move(
            np.c_[
                rr * np.cos(a) - 0.97, 1.4 + 0.93 * rr * np.sin(a), src["WZ"] + 0.092 + 0.143 * lustre + scatter
            ],
            (0.007 + 0.032 * weight) * wt * np.sqrt(lustre),
            opacity * wt * lustre,
        )
        flecks.o.hide_render = wt < 0.005

    return pose


def install(slug, ch, src, lib):
    if slug == "lahari":
        return programs(src, lib)
    if ch == "gain":
        return freeze(src, lib)
    chamber(src, lib)
    return lambda f: None
