from math import cos, sin, pi, radians
import bpy
import numpy as np
from mathutils import Vector
import scene_lib as lib
from geometry import glints, group, lights, varrail, silk, patch, noise
from timing import source_frame


def draw(src, ch, f):
    S = src["S"]
    initial = set(S.objects)
    close = ch in ("frost", "sides")
    state = src["state"](source_frame("samya", ch, f))
    assert close or ch == "more"
    rng = np.random.default_rng(238)
    # A folded, serrated lamina. Both the main veins and their finer branches
    # sample this same surface, including the uneven scalloping near the rim.
    blue = noise(
        lib.matte((0.12, 0.23, 0.41), 0.41, 0.44, 0.21),
        9,
        0.022,
        0.36,
        [(0.037, 0.076, 0.117), (0.138, 0.245, 0.36), (0.46, 0.64, 0.76)],
    )
    amber = noise(
        lib.matte((0.38, 0.20, 0.05), 0.46, 0.61, 0.065),
        7,
        0.024,
        0.27,
        [(0.072, 0.018, 0.002), (0.3, 0.109, 0.012), (0.64, 0.344, 0.04)],
    )
    rib = lib.matte((0.52, 0.7, 0.84), 0.34, 0.51, 0.16)
    thread = lib.matte((0.22, 0.37, 0.5), 0.44, 0.3)
    wheat = lib.matte((0.95, 0.62, 0.16), 0.37, 0.57)
    hoar = lib.matte((0.7, 0.84, 0.95), 0.25, 0.22, 0.25)
    ice = lib.glowmat((0.54, 0.74, 1), 0.44, (0.51, 0.76, 0.95), 0.16)
    branch = noise(
        lib.matte((0.063, 0.035, 0.014), 0.64),
        17,
        0.05,
        0.85,
        [(0.016, 0.009, 0.006), (0.109, 0.057, 0.012), (0.214, 0.139, 0.07)],
    )

    def leaf(home, scale, lean, turn, seed, winter, full=False):
        rv = np.random.default_rng(seed)
        m = group("Pendant", home, (radians(rv.uniform(-6, 10)), radians(lean), radians(turn)))
        m.scale = (scale * (1 if close else 0.86), scale, scale)
        phi = rv.uniform(0, 6)
        sweep = rv.uniform(-0.19, 0.19)
        taper = rv.uniform(0.84, 1.11)

        def L(t, u=0, h=0):
            a = np.asarray(t)
            b = np.asarray(u)
            side = np.sign(b)
            lobes = np.sin(
                2 * pi * (6.3 * a + 0.11 * side + 0.08 * np.sin(8 * a) + 0.04 * np.sin(18 * a) + phi / 30)
            )
            width = (0.01 + np.maximum(np.sin(a * pi), 0) ** 0.74) * (0.97 * (1.4 - 0.82 * a)) * taper
            width *= 1 + (
                0.085 * lobes
                + 0.074 * np.maximum(lobes, 0.0) ** 5
                + 0.020 * np.sin(a * 167 + 0.25 * side + phi)
                + 0.028 * np.cos(a * 43 + phi + side)
                + 0.08 * side * np.sin(7 * a + phi)
            )
            x = sweep * a + 0.15 * np.sin(4.1 * a + phi) * np.sin(pi * a) + b * width
            z = -3.16 * a + np.abs(b) ** 1.5 * 0.072 * np.sin(38 * a + 0.7 * side) * (1 - a)
            y = (
                -0.26 * np.sin(a * pi)
                + 0.15 * np.sin(a * 5 + phi) * a
                + 0.15 * np.abs(b)
                + 0.141 * b * np.sin(7 * a + phi)
                + 0.14 * b**2 * np.sin(6 * a + phi)
                + 0.047 * b * b * np.sin(34 * a + phi + side)
                + 0.031 * np.sin(64 * a + b * 7) * np.abs(b)
                - h
            )
            return np.stack(np.broadcast_arrays(x, y, z), -1)

        a, b = np.meshgrid(
            np.linspace(0.001, 0.999, 217 if full else 88), np.linspace(-1, 1, 65 if full else 23), indexing="ij"
        )
        obj0 = patch("Lamina", L(a, b), blue if winter else amber, m)
        th = obj0.modifiers.new("Waxy edge", "SOLIDIFY")
        th.thickness = 0.007
        u = np.linspace(0, 1, 55)
        varrail("Midrib", L(u, 0, 0.012), 0.037 * (1 - u) ** 0.66 + 0.003, rib if winter else wheat, m)
        limb = []
        fine = []
        for side in [-1, 1]:
            for j in range(12):
                st = 0.022 + 0.069 * j + (0.009 if side < 0 else 0.022)
                dt = 0.126 + 0.042 * sin(j * 0.9) - 0.026 * j / 12

                def branchpos(b):
                    return st + dt * (0.61 * b + 0.39 * b * b)

                b = np.linspace(0, 1, 24)
                limb.append(L(branchpos(b), side * b, 0.009))
                if full:
                    for k in range(5):
                        u = 0.19 + 0.14 * k
                        for s in [1, -1]:
                            v = np.linspace(0, 1, 11)
                            xx = u + v * 0.23
                            fine.append(
                                L(branchpos(xx) + s * (0.025 + 0.005 * sin(k + phi)) * (v**1.22), side * xx, 0.007)
                            )
        silk("Veins", limb, np.linspace(0.014, 0.003, 24), rib if winter else wheat, m)
        if fine:
            silk("Venules", fine, np.linspace(0.0048, 0.0015, 11), thread, m)
        if winter:
            for s in (-1, 1):
                v = np.linspace(0, 1, 196)
                varrail("Frozen margin", L(v, s, 0.004), 0.003 + 0.005 * (1 + np.sin(77 * v + s)), hoar, m)
            # Frost is denser at the shaded curl. Needle tips alternate with chips.
            n = 1640 if full else 270
            ts = rv.uniform(0.012, 0.993, n)
            side = np.where(rv.random(n) < 0.68, 1.0, -1.0)
            bs = side * (1 - np.clip(rv.gamma(0.64, 0.069, n), 0, 0.7))
            p = L(ts, bs, 0.011)
            sizes = np.minimum(rv.gamma(1.5, 0.0064, n), 0.025)
            snow = lib.grains("Hoarfrost", p, sizes, rv.uniform(0.02, 1.35, n), ice)
            snow.o.parent = m
            if full:
                n = 740
                ts = rv.uniform(0.03, 0.98, n)
                side = rv.choice([-1.0, 1.0], n)
                o = L(ts, side * (1 - rv.random(n) ** 3 * 0.09), 0.01)
                d = np.c_[
                    side * rv.uniform(0.008, 0.06, n), rv.uniform(-0.03, 0.01, n), rv.uniform(-0.041, 0.034, n)
                ]
                silk(
                    "Rime",
                    o[:, None, :] + np.linspace(0, 1, 4)[None, :, None] * d[:, None, :],
                    np.linspace(0.006, 0.001, 4),
                    hoar,
                    m,
                )
                w = rv.uniform(0.02, 0.98, 380)
                frost = lib.grains(
                    "Pinpricks",
                    L(w, rv.uniform(-0.86, 0.86, len(w)), 0.012),
                    rv.uniform(0.003, 0.013, len(w)),
                    rv.uniform(0.2, 2.1, len(w)),
                    ice,
                )
                frost.o.parent = m
        return m, L

    if close:
        # Keep the source camera and use exactly the source 0.3 world-unit drop.
        center = np.array(src["HERO"], float)
        for z in (src["hero"], src["heroD"], src["twig"], src["hstem"].o, src["stems"].o):
            z.hide_render = True
        for o, d in src["nbr"]:
            o.hide_render = d.hide_render = True
        focus = lib.seg(state, 6.44, 7.0) * (1 - lib.seg(state, 8.0, 8.58))
        lens = S.camera.data.dof
        lens.aperture_fstop = lib.mix(lens.aperture_fstop, 0.080, focus)
        lens.focus_distance = lib.mix(
            lens.focus_distance, (S.camera.location - Vector(center + [0, -0.14, 0])).length, focus
        )
        base = center + [0, 0, 1.42]
        drop = 0.30 * max(0.0, 1 - abs(state - 8))
        hs = min(state - 6, 9 - state, 1)
        up = 17 * (1 - min(max(hs * 2 - 1, 0), 1))
        front, L = leaf(base - [0, 0, drop], 1, 2, -3, 42, True, True)
        bpy.context.view_layer.update()
        tip0 = np.array(front.matrix_world @ Vector(L(1))) + [0, 0, drop]
        # A twig ends just short of the starting tip. Its resin bead is fixed.
        mark = tip0 + [0.40, 0, 0]
        paths1 = np.array(
            [
                mark,
                mark + [0.26, 0.05, -0.027],
                mark + [0.56, 0.045, -0.126],
                mark + [0.83, 0.085, -0.115],
                mark + [1.22, 0.103, -0.27],
                mark + [1.85, 0.24, -0.37],
                mark + [2.44, 0.32, -0.65],
                mark + [5.5, 0.41, -0.99],
            ]
        )
        varrail("Twig reference", paths1, [0.016, 0.026, 0.031, 0.046, 0.055, 0.076, 0.093, 0.119], branch)
        varrail(
            "Fork",
            np.array([paths1[3], paths1[3] + [0.17, 0, 0.25], paths1[3] + [0.36, -0.06, 0.33]]),
            [0.037, 0.023, 0.009],
            branch,
        )
        lib.grains(
            "Resin",
            [mark, paths1[3] + [0.36, -0.06, 0.33]],
            [0.044, 0.025],
            [1.0, 0.12],
            lib.glowmat((1.0, 0.36, 0.024), 1.7, (0.47, 0.13, 0.009), 0.13),
        )
        for j, v in enumerate([paths1[1], paths1[4], paths1[5]]):
            d = np.array([-0.11, -0.073, 0.075 if j != 1 else -0.108])
            varrail(
                "Winter bud",
                v[None, :] + d * np.linspace(0, 1, 9)[:, None],
                0.004 + 0.04 * np.sin(np.linspace(0, pi, 9)) ** 0.54,
                branch,
            )
        lib.grains(
            "Resin catchlight",
            [mark + [-0.012, -0.041, 0.012], mark + [0.033, -0.008, -0.031]],
            [0.012, 0.02],
            [1.0, 0.12],
            lib.glowmat((1, 0.71, 0.23), 4.0, (0.66, 0.29, 0.013), 0.14),
        )
        varrail(
            "Petiole",
            np.array(
                [
                    base + [0.038, 0.02, 1.03],
                    base + [-0.09, 0.01, 0.64],
                    base + [-0.035, 0, 0.3 - 0.29 * drop],
                    base - [0, 0, drop],
                ]
            ),
            [0.044, 0.037, 0.031, 0.024],
            branch,
        )
        u = np.linspace(0, 1, 46)
        varrail(
            "Birch",
            np.c_[u * 15 - 9, 0.041 * np.sin(9 * u) + 0.02, np.cos(9 * u) * 0.114 + 0.04 * np.sin(u * 24) + 2.24]
            + center,
            0.164 - 0.075 * u + 0.011 * np.sin(14 * u),
            branch,
        )
        for j, (x, y, tilt, scale) in enumerate(
            [(-5.3, 3.6, 12, 0.88), (-2.63, 3.45, -5, 0.78), (2.57, 3.55, -8, 0.83), (5.73, 4.1, 12, 0.82)]
        ):
            a = center + [x, y, 1.29 + 0.15 * cos(j)]
            leaf(a, scale, tilt, -22 + 12 * j, 52 + j, True)
            varrail(
                "Petiole",
                np.array([a, a + [0.06, 0.04, 0.55], a + [0.11, -0.13, 1.05], a + [0.52, -0.6, 2.42]]),
                [0.023, 0.023, 0.029, 0.042],
                branch,
            )
        print("TIP VS FIXED", lib.screen(np.array([tip0 - [0, 0, drop], mark])), flush=True)
        lights(
            center,
            [
                (tuple(center + [-2.75, -2.25, 4.1]), 2.4, 4.2, 158, (0.57, 0.78, 1)),
                (tuple(center + [3.45, 1, 1.2]), 3, 0.7, 165, (1.0, 0.66, 0.28)),
            ],
            set(S.objects) - initial,
        )
        for o in set(S.objects) - initial:
            if not o.parent and o.type != "LIGHT":
                o.delta_location.z = up
    else:
        rows = lib.seg(f, 14, 34) * (1 - lib.seg(f, 34, 49))
        range_amount = lib.seg(f, 41, 53) * (1 - lib.seg(f, 69, 80))
        motion = max(rows, range_amount)
        src["stretch"].hide_render = True
        for o in src["frame"]:
            o.hide_render = True
        for row in range(2):
            t = np.linspace(-14, 14, 88)
            z = 18.98 - 4.93 * row + 0.31 * np.sin(0.56 * t + row) + 0.136 * np.cos(1.16 * t)
            varrail(
                "Bough",
                np.c_[t, 0.42 + 0.175 * np.sin(0.65 * t), z],
                0.06 + 0.043 * ((t / 14) ** 2) + 0.009 * np.sin(t * 3.4),
                branch,
            )
            for k in (-7, -4, 3, 6, 8):
                a = np.array(
                    [
                        k,
                        0.42 + 0.175 * sin(0.65 * k),
                        18.98 - 4.93 * row + 0.31 * sin(0.56 * k + row) + 0.136 * cos(1.16 * k),
                    ]
                )
                varrail(
                    "Shoot",
                    np.array([a, a + [0.3, 0.07, 0.25], a + [0.46, 0.14, 0.55]]),
                    [0.049, 0.027, 0.012],
                    branch,
                )
        for j, (o, d, home, rot) in enumerate(src["fourteen"]):
            o.hide_render = True
            if d:
                d.hide_render = True
            row, k = divmod(j, 7)
            a = Vector(
                (
                    (k - 3) * 2.68,
                    0.2 + 0.32 * sin(k * 2.42 + row),
                    17.47 - 4.85 * row + 0.23 * cos(2.1 * k + row * 0.33),
                )
            )
            q = lib.seg(rows, 0.069 * k, 0.55 + 0.069 * k)
            a.z += 0.35 * (1 - q)
            leaf(
                a,
                (0.89 + 0.068 * cos(j * 2.6)) * max(0.001, q),
                -1.2 + 6.9 * sin(j * 2.23),
                21 * sin(5.7 * j + 1) + 56 * (1 - q),
                23 + j,
                row == 1,
            )
            t = a.x + 0.14 * sin(j * 1.4)
            tip = Vector(
                (
                    t,
                    0.42 + 0.175 * sin(0.65 * t),
                    18.98 - 4.93 * row + 0.31 * sin(0.56 * t + row) + 0.136 * cos(1.16 * t),
                )
            )
            varrail(
                "Petiole",
                [a, a.lerp(tip, 0.55) + Vector((0.06 * cos(j), -0.05, 0)), tip],
                [0.018, 0.023, 0.031],
                branch,
            )
        for o in set(S.objects) - initial:
            if not o.parent:
                o.delta_location.z = 11.5 * (1 - rows) ** 2
            if rows < 0.02:
                o.hide_render = True
        apart = 2.65 * rows + 1.05 * range_amount
        for o, side in src["trees"]:
            o.location.x += side * apart
        for fl in src["flocks"]:
            fl["obj"].o.location.x += fl["side"] * apart
        for side, lf, idx in src["core"]:
            lf.o.location.x += side * apart
        if range_amount > 0.001:
            b = set(S.objects)
            center = np.array(src["FC"])
            # Branches hold the original pair of limits. The central frond
            # extends only after they and the camera have come to rest.
            start = lib.seg(f, 44, 53)
            extend = lib.seg(f, 54, 68)
            half = (2.98 + 4.67 * extend) * start
            m, L = leaf(center + [-half, -0.08, 0], 1, 0, 0, 183, False, True)
            m.rotation_euler = (0, -pi / 2, 0)
            m.scale = (1.72 * max(0.001, start), 1.41, max(0.001, half * 2 / 3.16))
            for side in [-1, 1]:
                mark = center + [side * 3.1, -0.63, 2.02]
                points = np.array(
                    [
                        mark,
                        mark + [side * 0.29, 0, 0.23],
                        mark + [side * 0.89, 0.14, 0.46],
                        mark + [side * 2.15, 0.32, 0.51],
                        mark + [side * 3.38, 0.55, 1.05],
                        mark + [side * 5.4, 0.88, 1.35],
                        mark + [side * 9, 1.0, 0.37],
                    ]
                )
                varrail("Limit branch", points, [0.05, 0.08, 0.09, 0.14, 0.19, 0.23, 0.39], branch)
                for j in (1, 3, 4):
                    v = points[j]
                    twig = [v, v + [side * 0.075, -0.022, 0.34], v + [side * 0.36, 0, 0.69]]
                    varrail("Branch", twig, [0.078, 0.049, 0.022], branch)
                    bud = np.linspace(0.0, 1.0, 20)
                    varrail(
                        "Winter bud",
                        twig[-1] + bud[:, None] * [side * 0.22, -0.02, 0.16],
                        0.004 + 0.071 * np.sin(bud * pi) ** 0.6,
                        wheat,
                    )
                lib.grains(
                    "Amber drops",
                    [mark, points[2] + [0, -0.13, 0.034]],
                    [0.113, 0.046],
                    [1.0, 0.43],
                    lib.glowmat((1, 0.49, 0.043), 2.91, (0.68, 0.39, 0.06), 0.24),
                )
                # A pair of hanging seedlets brings each reference to the
                # same depth as the growing tips, keeping the space under it open.
                tip = mark + [0.0, -0.012, -1.7]
                varrail("Catkin", [mark, mark + [0.061 * side, 0, -0.65], tip], [0.02, 0.022, 0.017], branch)
                for j in range(4):
                    bud = np.linspace(0, 1, 24)
                    varrail(
                        "Seed",
                        tip + [0, 0, 0.33 * j] + bud[:, None] * [0.19 * side * (-1) ** j, 0, -0.31],
                        0.005 + 0.063 * np.sin(bud * pi) ** 0.62,
                        wheat,
                    )
            lights(
                center,
                [
                    (tuple(center + [-7, -9, 10]), 8, 3, 750, (1, 0.63, 0.22)),
                    (tuple(center + [4, 2, 4]), 6, 1.6, 170, (1, 0.71, 0.35)),
                ],
                set(S.objects) - b,
            )
            for o in set(S.objects) - b:
                if not o.parent and o.type != "LIGHT":
                    o.delta_location.z = 10 * (1 - range_amount) ** 2
    if close:
        glints(49, (33, 56), (550, 2090), (-40, 760), (0.045, 0.24), (0.5, 0.74, 1), 3.4 * focus, rng)
        glints(17, (34, 50), (830, 1930), (140, 890), (0.05, 0.19), (1, 0.44, 0.087), 3.9 * focus, rng)
    else:
        glints(117, (107, 134), (610, 2110), (-40, 780), (0.015, 0.076), (1, 0.55, 0.11), 2 * motion, rng)
