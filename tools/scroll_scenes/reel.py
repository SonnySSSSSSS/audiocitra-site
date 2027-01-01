"""Shunya. Moving carrier, fixed pickups and four displaced echoes."""

from math import atan2, pi, radians
import bpy
import numpy as np
from mathutils import Vector
import scene_lib as lib
from geometry import group, obj, block, pin, rail, lights, glow, power


def reel(src):
    from water import chamber

    chamber(src, lib)
    S = src["S"]
    initial = set(S.objects)

    def new_objects():
        return set(S.objects) - initial

    steel = lib.matte((0.36, 0.335, 0.31), 0.26, 0.93)
    bronze = lib.matte((0.37, 0.195, 0.074), 0.24, 0.91)
    gold = lib.matte((0.69, 0.43, 0.19), 0.22, 0.95)
    nickel = lib.matte((0.55, 0.55, 0.52), 0.19, 0.97)
    black = lib.matte((0.008, 0.007, 0.007), 0.28, 0.26, 0.12)
    iron = lib.matte((0.036, 0.034, 0.035), 0.34, 0.8)

    # Keep the four existing water disturbances but replace the wireframe and its
    # floating flares. All four heads sit on a common drum in front of the echo unit.
    for name in ("wheel", "spoke", "trail"):
        src[name].o.hide_render = True
    for core, flare in src["ORB"]:
        core.hide_render = flare.hide_render = True
    S.camera.data.shift_x += 0.036
    src["CAMP"][10][8] += 0.036
    c = Vector(src["WC"]) - 1.13 * (S.camera.rotation_quaternion @ Vector((1, 0, 0)))
    c.z = 3.62
    view = S.camera.location - c
    rotor = group("Chakra", c, (-0.124, 0, atan2(view.x, -view.y) + radians(28)))
    src["sing"].energy = 155
    tape = lib.matte((0.042, 0.013, 0.006), 0.39, 0.32, 0.13)
    steelblue = lib.matte((0.09, 0.113, 0.134), 0.26, 0.9)
    faint = glow("Copper edge", (0.85, 0.355, 0.105), 0.36)

    def ring(ri, ro, y, d, mat, b=0.012, segments=144):
        # A turned annulus in the local XZ plane. Four surfaces and a rounded edge.
        t = np.arange(segments) * (2 * pi / segments)
        P = np.vstack(
            [
                np.c_[r * np.cos(t), np.full(segments, yy), r * np.sin(t)]
                for r, yy in [(ri, y - d / 2), (ro, y - d / 2), (ro, y + d / 2), (ri, y + d / 2)]
            ]
        )
        quads = []
        for k in range(4):
            a = k * segments
            b_ = (k + 1) % 4 * segments
            for j in range(segments):
                h = (j + 1) % segments
                quads.append((a + j, b_ + j, b_ + h, a + h))
        return obj("Turned rim", P, quads, mat, (0, 0, 0), rotor, b)

    # Two flanges with the dark oxide tape running in between.
    ring(2.48, 2.94, 0.2, 0.15, steelblue, 0.019)
    ring(2.75, 3.05, 0.009, 0.32, tape, 0.01)
    ring(2.95, 3.055, 0.10, 0.022, gold, 0.006)
    ring(2.48, 2.91, -0.215, 0.122, steel, 0.022)
    ring(2.53, 2.825, -0.289, 0.032, steelblue, 0.007)
    ring(2.57, 2.60, -0.308, 0.014, bronze, 0.004)
    ring(2.87, 2.925, -0.291, 0.032, nickel, 0.007)
    ring(2.96, 3.049, -0.147, 0.023, bronze, 0.005)
    ring(3.048, 3.065, -0.145, 0.034, faint, 0.005)
    # Show the exposed tape through three swept windows, leaving the four
    # active heads visually distinct from the three rotating spokes.
    wind = lib.matte((0.092, 0.032, 0.013), 0.34, 0.5, 0.08)
    ring(0.72, 2.79, 0.054, 0.252, tape, 0.025)
    for j in range(29):
        r = 1.04 + 0.05 * j
        ring(r, r + 0.027, -0.082, 0.018, wind if j % 4 else bronze, 0.006, 112)
    ring(1.13, 1.16, -0.181, 0.103, bronze, 0.013)
    pin(rotor, (0, 0, 0), 1.185, 0.49, steelblue, True)
    ring(0.80, 1.145, -0.265, 0.105, steel, 0.022)
    ring(0.875, 0.974, -0.326, 0.028, bronze, 0.006)
    ring(0.42, 0.82, -0.311, 0.125, iron, 0.019)
    ring(0.48, 0.62, -0.392, 0.084, nickel, 0.012)
    pin(rotor, (0, -0.436, 0), 0.45, 0.285, bronze, True)
    pin(rotor, (0, -0.585, 0), 0.356, 0.073, black, True)
    pin(rotor, (0, -0.642, 0), 0.192, 0.072, steel, True)
    webs = []
    pickups = []
    leads = []
    rollers = []
    for k in range(3):
        a = pi * 2 / 3 * k + 0.56
        web = group("Web", (0, 0, 0), (0, -a, 0), rotor)
        webs.append((web, a))
        outline = [
            (0.62, -0.90),
            (0.96, -0.58),
            (1.26, -0.47),
            (2.01, -0.42),
            (2.25, -0.54),
            (2.51, -0.90),
            (2.618, 0.87),
            (2.41, 0.845),
            (2.08, 0.623),
            (1.42, 0.50),
            (1.06, 0.602),
            (0.63, 0.98),
        ]
        n = len(outline)
        verts = [(x, y, z) for y in (-0.274, -0.125) for x, z in outline]
        f = [tuple(range(n)), tuple(reversed(range(n, n * 2)))] + [
            (j, j + n, (j + 1) % n + n, (j + 1) % n) for j in range(n)
        ]
        obj("Brushed arm", verts, f, steel, (0, 0, 0), web, 0.058)
        for i in range(3):
            rail(
                "Engraved line",
                [(1.24, -0.276, -0.035 + i * 0.083), (2.22, -0.276, 0.059 + i * 0.083)],
                0.012,
                iron,
                web,
            )
        for x, z, r in ((1.45, 0.036, 0.111), (2.13, 0.102, 0.158), (0.718, 0.0, 0.061)):
            pin(web, (x, -0.287 if x > 1 else -0.387, z), r, 0.043, bronze if x > 1 else nickel, True)
            if x > 1:
                pin(web, (x, -0.312, z), r * 0.81, 0.035, black, True)
        pin(web, (0.347, -0.636, 0.017), 0.061, 0.078, gold, True)
    for j in range(12):
        arm = group("Index", (0, 0, 0), (0, -j * pi / 6, 0), rotor)
        rollers.append((arm, j * pi / 6))
        pin(arm, (2.714, -0.330, 0), 0.045, 0.041, gold, True)
    for k in range(4):
        alpha = (10 * 3.1 * 0.55) % (pi / 2) + k * pi / 2
        s = np.linspace(-1.26, -0.155, 90)
        r = np.full(len(s), 2.947)
        lead = glow("Leader", (0.94, 0.49, 0.16), 0.22)
        leads.append(lead)
        rail(
            "Exposed leader",
            np.c_[r * np.cos(s + alpha), np.full(len(s), -0.29), r * np.sin(s + alpha)],
            0.021,
            lead,
            rotor,
        )
    # Four head housings. The current pickup is brighter than its three neighbours.
    head_angle = (10 * 3.1 * 0.55) % (pi / 2)
    for k in range(4):
        a = k * pi / 2 + head_angle
        h = group("Head " + str(k + 1), (0, 0, 0), (0, -a, 0), rotor)
        block(h, (3.213, 0.084, 0), (0.36, 0.76, 0.95), iron, 0.072)
        block(h, (3.191, -0.273, 0), (0.471, 0.225, 0.873), bronze, 0.052)
        block(h, (3.09, -0.416, 0), (0.54, 0.23, 0.71), nickel, 0.052)
        block(h, (3.011, -0.542, 0), (0.366, 0.10, 0.597), black, 0.026)
        m = glow("Pickup", (1.0, 0.61, 0.215), 0.38)
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.093, 0.032, 0.01, 1)
        for z0 in (-0.457, 0.457):
            block(h, (3.123, -0.49, z0), (0.25, 0.071, 0.072), m, 0.014)
        for j in range(-2, 3):
            block(h, (3.355, -0.509, 0.135 * j), (0.047, 0.075, 0.063), m, 0.016)
        pickups.append(m)
        block(h, (2.985, -0.613, 0), (0.267, 0.058, 0.488), m, 0.022)
        block(h, (2.813, -0.575, 0), (0.082, 0.083, 0.462), gold, 0.017)
        for s in (-1, 1):
            pin(h, (3.132, -0.158, 0.609 * s), 0.157, 0.509, iron, True)
            pin(h, (3.132, -0.431, 0.609 * s), 0.132, 0.064, steel, True)
            pin(h, (3.132, -0.477, 0.609 * s), 0.058, 0.044, black, True)
        for j in range(3):
            block(h, (3.343, -0.424, (j - 1) * 0.171), (0.085, 0.105, 0.036), iron, 0.008)
    # A stem reaches the water behind the reel. The exposed edges catch the moon.
    block(rotor, (0, 0.51, -2.025), (0.44, 0.4, 4.10), iron, 0.081)
    for side in (-1, 1):
        block(rotor, (side * 0.203, 0.402, -2.08), (0.046, 0.13, 4.10), bronze, 0.018)
    lights(
        tuple(c),
        [
            ((-5, 5, 11), 5, 1.1, 640, (0.69, 0.83, 1.0)),
            ((7, 4, 6), 2.1, 5.4, 310, (1.0, 0.68, 0.32)),
            ((-3, 14, 4), 2, 7.0, 820, (1.0, 0.68, 0.34)),
            ((0, 1, 1.5), 6.0, 1.0, 118, (1.0, 0.81, 0.54)),
        ],
        set(S.objects) - initial,
    )
    bpy.context.view_layer.update()
    print(
        "Drum screen",
        lib.screen(
            np.array(
                [
                    tuple(rotor.matrix_world @ Vector((x, 0, z)))
                    for x, z in [(0, 0), (0, 3.4), (-3.4, 0), (3.4, 0), (0, -3.4)]
                ]
            )
        ),
        flush=True,
    )

    # Only the film carrier turns. The four heads, their leads and the stem
    # are stationary. The ripple is displaced geometry in the original sea.
    sea = src["sea"]
    gx = src["GX"]
    gy = src["GY"]
    water_vertices = np.empty((len(sea.d.vertices), 3), "f")
    base_col = np.empty(gx.shape + (4,), "f")
    sea.d.attributes["col"].data.foreach_get("color", base_col.ravel())
    events = [(1, -3.66, 9.05), (2, 0.55, 6.94), (3, 4.17, 9.47), (0, 1.76, 14.65)]
    sources = []
    for ix, (n, x, y) in enumerate(events):
        r = np.hypot(gx - x, gy - y) + 0.063 * src["N1"] + 0.015 * src["N2"]
        sources.append((n, ix * 22 + 4, r))
    for ob in new_objects():
        if ob.type == "LIGHT" and ob.name.startswith("Strip softbox"):
            ob.data.energy *= 0.78
    normal_field = src["field"]

    def field(i, ph):
        if i != 10:
            return normal_field(i, ph)
        F = src["Z0"]()
        src["base"](F, 0.2, 0.35, 0.004)
        return F

    src["field"] = field
    src["CACHE"].clear()
    src["set_wheel"] = lambda amount, phase: None
    original_z = rotor.location.z
    softboxes = [(o, o.data.energy) for o in new_objects() if o.type == "LIGHT"]

    def pose(frame):
        t = float(np.interp(frame, (0, 13, 56, 86, 107), (-24, 0, 78, 127, 154)))
        value = 9 + lib.seg(frame, -1, 16) + lib.seg(frame, 57, 86) + lib.seg(frame, 86, 107)
        src["state"](value)
        amount = lib.seg(frame, 2, 15) * (1 - lib.seg(frame, 58, 74))
        rotor.location.z = original_z - 7.61 * (1 - amount)
        for light, energy in softboxes:
            light.data.energy = energy * amount
        if value <= 10.48:
            for core, flare in src["ORB"]:
                core.hide_render = flare.hide_render = True
        src["sing"].energy = lib.mix(src["sing"].energy, 128, amount)
        sea.d.vertices.foreach_get("co", water_vertices.ravel())
        base_z = water_vertices[:, 2].reshape(gx.shape)
        sea.d.attributes["col"].data.foreach_get("color", base_col.ravel())
        # Only the carrier turns. Each head illuminates its own water disturbance.
        turn = pi * (t - 48) / 96
        for o, a in webs + rollers:
            o.rotation_euler.y = -(a + turn)
        color = base_col.copy()
        dz = 0.012 * np.sin(0.91 * gx + 1.33 * gy + 0.052 * t) * src["CALM"]
        for n, when, r in sources:
            age = t - when
            bright = lib.seg(age, -2, 1) * (1 - lib.seg(age, 7, 15))
            power(pickups[n], 0.035 + 18 * bright)
            power(leads[n], 0.07 + 8.4 * bright)
            since = max(0, age - 0.9)
            strength = lib.seg(age, 0, 2.4) * (1 - lib.seg(age, 14, 34))
            if strength == 0:
                continue
            for j in range(2):
                front = 0.12 + (0.154 if n == 0 else 0.105) * since - 0.6 * j
                if front < 0:
                    continue
                x = r - front
                density = strength * (1 - 0.6 * j) * np.clip(0.84 + 0.44 * src["N2"], 0.3, 1.2)
                wave = np.exp(-np.square(x / 0.153)) * density
                dz += (wave - 0.42 * np.exp(-np.square((x + 0.22) / 0.21)) * density) * 0.112
                color[..., :3] += (wave * 0.195 + 1.26 * density * np.exp(-np.square(x / 0.071)))[
                    ..., None
                ] * np.array((1.0, 0.565, 0.208), "f")
        sea.move(base_z + dz * amount)
        lib._attr(sea.d, "col", "FLOAT_COLOR", color)
        sea.d.update()

    return pose
