"""Spanda. Shared machined hardware in the original instrument's Art Deco city."""

import numpy as np
from math import sin, cos, pi
from mathutils import Vector
import scene_lib as lib
from geometry import block, collar, pin, rail, group, lights, obj, power


def prepare(src, chapter):
    S = src["S"]
    initial = set(S.objects)

    def new_objects():
        return set(S.objects) - initial

    for o in S.objects:
        if o.type == "MESH" and o.active_material and o.active_material.name == "room":
            o.visible_glossy = False
    floor = src["FZ"]
    metal = lib.matte((0.48, 0.265, 0.086), 0.26, 1)
    edge = lib.matte((0.78, 0.53, 0.20), 0.205, 1)
    brown = lib.matte((0.22, 0.095, 0.027), 0.315, 0.96)
    lacquer = lib.matte((0.013, 0.009, 0.008), 0.215, 0.46, 0.38)
    slate = lib.matte((0.034, 0.023, 0.016), 0.32, 0.32, 0.22)
    ebony = lib.matte((0.005, 0.003, 0.002), 0.46, 0.12)
    steel = lib.matte((0.31, 0.26, 0.21), 0.25, 0.96)
    inlay = src["emit"]((1, 0.47, 0.09), 0.48)

    def hide_groups(*keys):
        for key in keys:
            for o, _, _ in src["G"][key]:
                o.hide_render = True

    def feeds(strength):
        # The original five long tracks are written afresh by fn() every frame.
        # Retract them before a new deck breaks the plane of the paving.
        line = src["CL"]
        line.o.hide_render = strength <= 0.001
        if strength > 0.001:
            g = np.empty(line.n * line.m, "f")
            line.d.attributes["glow"].data.foreach_get("value", g)
            line.move(glow=g.reshape(line.n, line.m) * strength, radius=0.022 * strength**0.5)

    def board(kind):
        inlay = src["emit"]((1, 0.47, 0.09), 0.48)
        trace = src["emit"]((1.0, 0.36, 0.065), 1.8)
        accent = src["emit"]((0.25, 0.84, 1.0), 3.8)
        before = new_objects()
        cards = []
        pilots = []
        banks = []
        locs = []
        rows = ((3, 1.85, -24.6, 1.10), (4, 3.15, -37.0, 0.86))
        if kind == "eq":
            rows = ((4, 1.85, -28.0, 1.16),)

        for row, (count, cx, cy, h) in enumerate(rows):
            pitch = 4.04
            body = group("Switchboard", (cx, cy, floor), (0, 0, 0.103))
            banks.append(body)
            body.scale = (0.895, 0.94, 1) if row else (1, 1, 1)
            width = pitch * count + 0.34
            for z, d, mat, r in [
                (0.06, 0.12, ebony, 0.045),
                (0.16, 0.09, brown, 0.035),
                (0.22, 0.043, edge, 0.016),
                (h * 0.5 + 0.1, h - 0.22, lacquer, 0.08),
                (h - 0.025, 0.065, metal, 0.03),
                (h + 0.03, 0.06, slate, 0.02),
            ]:
                block(body, (0, 0, z), (width, 3.18, d), mat, r)
            for sign in (-1, 1):
                block(body, (sign * (width * 0.5 - 0.11), 0, h + 0.095), (0.20, 3.15, 0.12), brown, 0.04)
                for j in range(3):
                    block(
                        body,
                        (sign * (width * 0.5 - 0.11) + 0.05 * (j - 1), 0, h + 0.16),
                        (0.015, 2.94, 0.012),
                        edge,
                        0.005,
                    )
            for i in range(count):
                x = (i - (count - 1) * 0.5) * pitch
                # The rear of each socket rises above the main case. Full side walls close off the well.
                block(body, (x, 0, h + 0.36), (3.90, 2.75, 0.70), lacquer, 0.08)
                base = group("Connector", (x, 0, h + 0.70), (0.40, 0, 0), body)
                block(base, (0, 0, -0.20), (3.97, 2.85, 0.37), slate, 0.09)
                collar(base, (0, 0, 0.024), (3.92, 2.76, 0.16), (0.16, 0.22), brown, 0.04)
                collar(base, (0, 0, 0.093), (3.85, 2.69, 0.058), 0.057, edge, 0.022)
                collar(base, (0, 0, 0.05), (3.56, 2.29, 0.155), 0.12, metal, 0.03)
                block(base, (0, 0, 0.041), (3.36, 2.09, 0.09), ebony, 0.03)
                # Bakelite guide, two combs of gold contacts and a deep central keyway.
                block(base, (0, 0.11, 0.12), (3.08, 1.22, 0.105), lacquer, 0.046)
                collar(base, (0, 0.11, 0.193), (2.81, 0.83, 0.12), (0.11, 0.10), brown, 0.03)
                block(base, (0, 0.11, 0.182), (2.65, 0.54, 0.086), ebony, 0.016)
                for ix in range(17):
                    xx = (ix - 8) * 0.145
                    for side in (-1, 1):
                        block(
                            base,
                            (xx, 0.11 + side * 0.31, 0.254),
                            (0.075, 0.275, 0.071),
                            edge,
                            0.019,
                            (side * 0.24, 0, 0),
                        )
                for side in (-1, 1):
                    for v in (-0.78, 0.76):
                        pin(base, (side * 1.492, v, 0.123), 0.084, 0.074, metal)
                        block(base, (side * 1.492, v, 0.162), (0.11, 0.026, 0.006), ebony, 0, (0, 0, 0.52 * side))
                    block(base, (side * 1.62, 0.05, 0.232), (0.095, 0.94, 0.25), metal, 0.031)
                    block(base, (side * 1.62, 0.05, 0.369), (0.092, 0.38, 0.035), edge, 0.015)
                    block(base, (side * 0.98, -0.76, 0.10), (0.57, 0.036, 0.015), brown, 0.005)
                block(base, (0, -0.76, 0.117), (0.63, 0.145, 0.036), metal, 0.016)
                lamp = src["emit"]((1, 0.46, 0.147), 0.04)
                pilots.append(lamp)
                block(base, (0, -0.76, 0.14), (0.45, 0.053, 0.02), lamp, 0.009)
                for sign in (-1, 1):
                    pin(body, (x + sign * 1.68, -1.59, h * 0.54), 0.09, 0.062, metal, True)
                    for j in range(7):
                        block(
                            body,
                            (x + sign * (0.45 + 0.14 * j), -1.60, h * 0.54),
                            (0.052, 0.032, h * 0.33),
                            brown,
                            0.012,
                        )
                for r, dep, mat in [
                    (0.218, 0, brown),
                    (0.167, 0.037, edge),
                    (0.115, 0.07, ebony),
                    (0.087, 0.08, lamp),
                ]:
                    pin(body, (x, -1.60 - dep, h * 0.54), r, 0.08, mat, True)
                locs.append(base)
        for i, p in enumerate(locs):
            # Original photographed component art sits inside a machined cartridge.
            pt = group("Cased part", (0, 0.15, 0.21), (-0.70, 0, 0), p)
            block(pt, (0, 0.05, 0.742), (3.61, 0.295, 1.58), lacquer, 0.099)
            block(pt, (0, -0.07, 0.765), (3.52, 0.12, 1.54), metal, 0.052)
            if kind == "eq":
                img = "eq_" + src["eqn"][i] + ("_1.jpg" if i == 1 else "_0.jpg")
            else:
                suffix = "3" if kind == "recall" and i != 4 else "0"
                img = "comp_" + src["kinds"][i] + "_" + suffix + ".jpg"
            mat, ratio = src["picmat"](src["SRC"] + img, 1.23)
            next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs[
                "Specular IOR Level"
            ].default_value = 0
            x = min(1.65, 0.65 * ratio)
            z = x / ratio
            face = src["mesh"](
                "Original part",
                [(-x, -0.137, -z), (x, -0.137, -z), (x, -0.137, z), (-x, -0.137, z)],
                [(0, 1, 2, 3)],
                mat,
                uv=[(0, 0), (1, 0), (1, 1), (0, 1)],
            )
            cards.append(pt)
            if kind == "recall" and i == 4:
                block(pt, (0, -0.118, 1.496), (3.08, 0.045, 0.042), accent, 0.015)
            if kind == "neural" and i == 6:
                face.hide_render = True
                # Put the capture in the last cartridge's recessed glass window.
                block(pt, (0, -0.14, 0.747), (3.31, 0.038, 1.23), ebony, 0.032)
                ax = np.linspace(-1, 1, 107)
                for j in range(-4, 5):
                    v = 0.34 * np.cos(1.5 * ax) * np.sin(10 * ax + j * 0.16) + 0.115 * np.sin(24 * ax)
                    rail(
                        "Capture",
                        np.c_[ax * 1.45, -0.175 - 0.008 * j + ax * 0, 0.75 + v + 0.04 * j],
                        0.013,
                        accent if j == 0 else trace,
                        pt,
                    )

            face.parent = pt
            face.location = (0, 0, 0.767)
        # Terminate the five existing lamp feeds behind the raised rear deck.
        src["CL"].o.hide_render = True
        for i, (x, y, z) in enumerate(src["lamps"]):
            for sign in (-1, 1):
                xx = x + 0.072 * sign
                path = [(xx, -0.45, 0.12), (xx, -0.46, -0.72), (xx, -1.46, -0.72), (xx, -1.47, floor + 0.035)]
                for a in np.linspace(0, 1, 140)[1:]:
                    path.append(
                        (
                            xx + (1.85 - x * 0.12) * a * a * (3 - 2 * a),
                            -1.47 - (26.46 if kind == "eq" else 22.88) * a,
                            floor + 0.036,
                        )
                    )
                rail("Feed", path, 0.033, brown)
                rail("Signal", np.array(path) + (0, 0, 0.022), 0.016, inlay)
        jumpers = set()
        if kind != "eq":
            for side in (-1, 1):
                for dx in (-0.072, 0.072):
                    jumper = rail(
                        "Signal",
                        [
                            (1.87 + side * 5.1 + dx, -24, floor + 0.032),
                            (3.17 + side * 5.1 + dx, -37, floor + 0.032),
                        ],
                        0.024,
                        inlay,
                    )
                    jumpers.add(jumper)
        lights(
            (3, -33, 0),
            [
                ((-6, -21, 9), 16, 1.9, 2450, (1, 0.72, 0.41)),
                ((11, -33, 8), 9, 0.95, 1850, (1, 0.85, 0.62)),
                ((-8, -44, 4), 8, 2, 900, (1, 0.69, 0.42)),
                ((5, -47, 9), 12, 4, 750, (0.72, 0.80, 1)),
                ((7, -56, 1), 15, 2.5, 1000, (1, 0.79, 0.55)),
            ],
            new_objects(),
        )

        # A pair of short cranks lifts each cartridge over the back of its socket.
        # The two arms have constant length. The joint at the opposite end also
        # pivots so the card can turn face-on just before the contacts meet.
        arms = []

        def axle(p, loc, r, h, m):
            obj = pin(p, loc, r, h, m)
            obj.rotation_euler.y = pi * 0.5
            return obj

        for box in cards:
            terminal = group("Terminal", (0, -0.020, -0.09), (0.70, 0, 0), box)
            block(terminal, (0, 0, 0), (2.43, 0.108, 0.219), ebony, 0.014)
            for j in range(17):
                block(terminal, ((j - 8) * 0.141, -0.059, -0.012), (0.072, 0.009, 0.156), edge, 0.004)
            arm = group("Short links", (0, 1.12, 0.21), parent=box.parent)
            arms.append(arm)
            # The tray behind the hinge also hides the harness when the arm opens.
            block(box.parent, (0, 2.38, -0.47), (3.79, 2.41, 0.144), lacquer, 0.066, (-0.4, 0, 0))
            block(box.parent, (0, 1.36, -0.020), (3.77, 0.22, 0.29), brown, 0.031)
            for x_ in (-1.67, 1.67):
                block(box.parent, (x_, 1.31, 0.154), (0.21, 0.48, 0.124), edge, 0.028)
            block(box, (0, 0.112, 1.54), (3.37, 0.156, 0.038), metal, 0.016)
            for side in (-1, 1):
                xx = 1.843 * side
                block(box, (side * 1.75, 0.058, 0.77), (0.154, 0.312, 1.48), brown, 0.038)
                for k in range(3):
                    block(box, (side * 1.754, -0.105, 0.55 + k * 0.14), (0.086, 0.019, 0.058), edge, 0.008)
                block(box.parent, (xx, 1.12, 0.14), (0.15, 0.38, 0.235), lacquer, 0.046)
                axle(box.parent, (xx, 1.12, 0.21), 0.157, 0.169, brown)
                block(arm, (xx, 0.485, 0), (0.151, 0.98, 0.185), metal, 0.041)
                block(arm, (xx, 0.485, 0.093), (0.081, 0.658, 0.019), edge, 0.006)
                block(arm, (xx, 0.485, -0.093), (0.053, 0.722, 0.018), edge, 0.005)
                block(arm, (xx - side * 0.054, 0.485, 0.006), (0.105, 0.721, 0.201), brown, 0.021)
                for y in (0, 0.97):
                    axle(arm, (xx, y, 0), 0.139, 0.187, metal)
                    axle(arm, (xx + 0.10 * side, y, 0), 0.094, 0.037, edge)
                    axle(arm, (xx + 0.118 * side, y, 0), 0.051, 0.034, ebony)
                axle(arm, (xx - 0.17 * side, 0.97, 0), 0.098, 0.231, steel)
        scenery = new_objects() - before
        tracks = [o for o in scenery if o.type == "CURVE" and o.parent is None]

        # Front and back are distinct risers. Only their own local children
        # move with them. Paving remains in place below the contacts.
        def pose(t, amount=1.0, surge=0.0):
            for i, (pt, m, arm) in enumerate(zip(cards, pilots, arms)):
                rear = i < 3
                step = t / 2 - (2 * i if rear else 18 + 2 * (6 - i))
                if kind == "recall":
                    step = t * 0.5 - i * 3.55
                if kind == "eq":
                    step = t * 0.5 - (12 if i == 1 else (i % 3) * 2)
                if kind == "neural":
                    step = t * 0.5 - (16 if i == 6 else i)
                angle = pi * lib.seg(step, 0, 13)
                arm.rotation_euler.x = angle
                pt.location = Vector((0, 1.12 + 0.97 * cos(angle), 0.21 + 0.97 * sin(angle)))
                pt.rotation_euler.x = lib.mix(-pi / 2 - 0.395, -0.70, lib.seg(step, 1, 10.5))
                touch = lib.seg(step, 12.85, 14.0)
                blink = 5 * np.exp(-(((surge - i) / 0.9) ** 2)) if surge > 0.0 else 0.0
                power(m, 0.04 + touch * (4.4 + 6.2 * (1 - lib.seg(step, 14, 16)) + blink))
            for bank in banks:
                bank.location.z = floor - 4.4 * (1 - amount)
            # Draw the feeds from their lamps after the old floor traces
            # withdraw. The short jumpers have no anchor until the back
            # row clears the floor. Reverse the same sequence on exit.
            for o in tracks:
                start, end = (0.48, 0.74) if o in jumpers else (0.14, 0.46)
                o.hide_render = amount <= start
                o.data.bevel_factor_end = float(lib.seg(amount, start, end))
            power(inlay, 0.048 + 0.43 * amount + 1.5 * max(0.0, 1 - abs(surge - 8.3) / 2.4))

        return pose, banks

    def talk():
        windows = []
        ports = []
        emitters = []
        towers = []
        for mid in src["MID"]:
            mid.hide_render = True
        src["CL"].o.hide_render = True
        # Two addresses in the existing city. The footprints sit on the same pavement.
        masonry = lib.matte((0.056, 0.032, 0.020), 0.37, 0.35)
        glass = lib.matte((0.019, 0.012, 0.009), 0.225, 0.6, 0.12)
        panes = [src["emit"]((1, 0.37, 0.07), g) for g in (0.0004, 0.003, 0.025, 0.18, 1.25, 3.8)]
        rng = np.random.default_rng(12)

        def tower_at(cx, cy, h, side):
            azimuth = 0.16 * side
            base = group("Exchange", (cx, cy, floor), (0, 0, azimuth))
            for z, w, d, mt in (
                (0.09, 5.08, 0.18, lacquer),
                (0.205, 4.97, 0.05, edge),
                (0.33, 4.85, 0.21, slate),
                (0.465, 4.74, 0.06, brown),
            ):
                block(base, (0, 0, z), (w, w, d), mt, 0.035)
            towers.append(base)
            # Setback facades, mullions, shadow gaps and alternating warm windows.
            for k, (z0, z1, w, n) in enumerate(
                ((0, 0.54, 4.38, 7), (0.54, 0.76, 3.59, 5), (0.76, 0.90, 2.67, 5), (0.90, 0.977, 1.55, 3))
            ):
                bottom = z0 * h + 0.48
                height = (z1 - z0) * h
                block(base, (0, 0, bottom + height / 2), (w, w, height), masonry, 0.062)
                for z, d, off, mt in (
                    (-0.16, 0.09, 0.14, brown),
                    (-0.058, 0.07, 0.23, metal),
                    (0.004, 0.047, 0.25, inlay if k in (1, 3) else brown),
                ):
                    block(base, (0, 0, bottom + height + z), (w + off, w + off, d), mt, 0.018)
                bays = group("Window bays", (0, -w * 0.5, bottom), parent=base)
                bw = (w - 0.28) / n
                stories = round((height - 0.24) / 0.70)
                for i in range(n):
                    xx = (i - (n - 1) / 2) * bw
                    block(bays, (xx, -0.025, height * 0.50), (bw * 0.77, 0.065, height - 0.29), glass, 0.015)
                    for j in range(stories):
                        hh = (height - 0.38) / stories
                        z = 0.15 + hh * (0.5 + j)
                        if k == 0 and abs(i - n // 2) <= 1 and j < stories * 0.70:
                            continue
                        level = int(rng.choice([0, 1, 2, 3, 4, 5], p=(0.29, 0.24, 0.23, 0.11, 0.09, 0.04)))
                        if k == 3:
                            level = 4
                        elif k == 2 and i % 2 == 0:
                            level = 3
                        block(bays, (xx, -0.064, z), (bw * 0.36, 0.026, hh * 0.76), panes[level])
                        if i % 2 == 0:
                            block(bays, (xx, -0.082, z), (bw * 0.044, 0.03, hh * 0.83), brown)
                flank = group("Side bays", (-side * w * 0.50, 0, bottom), (0, 0, -side * pi / 2), base)
                for i in range(n):
                    xx = (i - (n - 1) / 2) * bw
                    block(flank, (xx, -0.03, height * 0.495), (bw * 0.69, 0.08, height - 0.28), glass, 0.016)
                    block(flank, (xx + bw * 0.4, -0.074, height * 0.5), (0.035, 0.068, height - 0.14), metal, 0.01)
                    for j in range(stories):
                        hh = (height - 0.38) / stories
                        level = 4 if k == 3 else (3 if (i * 43 + j * 7 + 3 * k) % 9 in (0, 3, 5) else 1)
                        block(
                            flank, (xx, -0.084, 0.15 + hh * (0.5 + j)), (bw * 0.28, 0.025, hh * 0.65), panes[level]
                        )
                for i in range(n + 1):
                    xx = (i - n / 2) * bw
                    block(bays, (xx, -0.085, height * 0.52), (bw * 0.24, 0.18, height * 0.982), masonry, 0.018)
                    block(bays, (xx, -0.181, height * 0.52), (0.033, 0.025, height * 0.965), metal, 0.006)
                for sign in (-1, 1):
                    block(
                        bays,
                        (sign * (w / 2 - 0.055), -0.08, height * 0.48),
                        (0.13, 0.22, height * 0.97),
                        metal,
                        0.021,
                    )
                    block(
                        bays,
                        (sign * (w / 2 - 0.055), -0.197, height * 0.48),
                        (0.035, 0.022, height * 0.942),
                        panes[2],
                    )
            # Set the talking lights into a fluted central lantern, above the physical port.
            for i in range(-2, 3):
                height = h * (0.42 - 0.022 * abs(i))
                x = i * 0.295
                block(base, (x, -2.396, 0.55 + height / 2), (0.285, 0.43, height), brown, 0.025)
                pane = src["emit"]((1.0, 0.47, 0.14), 0.07)
                windows.append((side, abs(i), pane))
                block(base, (x, -2.63, 0.58 + height / 2), (0.158, 0.045, height - 0.32), pane, 0.019)
                if side > 0 and abs(i) < 2:
                    # The same lantern receives a signal and later becomes a level meter.
                    for j in range(10):
                        block(
                            base,
                            (x, -2.662, 0.62 + height * (j + 0.5) / 10),
                            (0.159, 0.032, 0.80 * height / 10),
                            receiver[j],
                            0.009,
                        )
                for j in range(1, 10):
                    block(base, (x, -2.666, 0.62 + height * j / 10), (0.19, 0.03, 0.044), metal, 0.006)
                block(base, (x, -2.65, 0.55 + height), (0.24, 0.075, 0.08), edge, 0.014)
            for i in (-1, 0, 1):
                block(base, (i * 0.29, 0, h + 0.13), (0.17, 0.19, 1.48 - 0.55 * abs(i)), metal, 0.038)
            for j in range(4):
                block(
                    base,
                    (0, -2.69, 0.36 + j * 0.142),
                    (1.32 - j * 0.19, 0.39, 0.153),
                    metal if j % 2 == 0 else lacquer,
                    0.034,
                )
            optic = src["emit"]((1.0, 0.49, 0.12), 0.21)
            ports.append((side, optic))
            block(base, (0, -2.89, 0.235), (0.59, 0.19, 0.36), optic, 0.045)
            return np.array([cx + 2.88 * sin(azimuth), cy - 2.88 * cos(azimuth), floor + 0.028])

        receiver = [src["emit"]((1.0, 0.58, 0.15), 0.02) for _ in range(10)]
        a = tower_at(-11.99, -3.82, 19.65, -1)
        b = tower_at(11.28, -3.82, 18.28, 1)
        # A single smooth channel is embedded in the paving. Both edges are true world-space offsets.
        t = np.linspace(0, 1, 460)
        t3 = t[:, None]
        p = (
            (1 - t3) ** 3 * a
            + 3 * ((1 - t3) ** 2) * t3 * (a + [0, -34, 0])
            + 3 * (1 - t3) * t3**2 * (b + [0, -34, 0])
            + t3**3 * b
        )
        d = np.gradient(p, axis=0)
        norm = np.cross(d, (0, 0, 1))
        norm /= np.linalg.norm(norm, axis=1)[:, None]

        def ribbon(lo, hi, z, mat):
            pp = p + [0, 0, z]
            n = len(p)
            obj(
                "Recess",
                np.vstack((pp + norm * lo, pp + norm * hi)),
                [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)],
                mat,
                (0, 0, 0),
            )

        ribbon(-0.32, 0.32, -0.012, lacquer)
        ribbon(-0.22, 0.22, -0.006, brown)
        for sign in (-1, 1):
            rail("Inlaid edge", p + norm * 0.29 * sign, 0.024, edge)
            rail("Fine edging", p + norm * 0.19 * sign, 0.012, metal)
        # One message from left to right. The head is warm white. The wake decays along the channel.
        start = np.cumsum(np.linalg.norm(np.gradient(p, axis=0), axis=1))
        s = start / start[-1]
        head = 0.57
        val = (
            0.50
            + 5.1 * np.exp(-(((s - head) / 0.016) ** 2))
            + 1.75 * np.exp(-(((s - (head - 0.035)) / 0.065) ** 2))
        )
        val += 1.25 * np.exp(-((s / 0.08) ** 2)) + 0.75 * np.exp(-(((s - 1) / 0.08) ** 2))
        signal = lib.strands(
            "Message", p[None, :, :] + (0, 0, 0.032), 0.053, val[None, :], lib.glowmat((1, 0.43, 0.074), 1.85)
        )
        for i in range(5):
            # Pilot tracks now end cleanly at the front of the unit's steps.
            x = src["lamps"][i][0]
            for dx in (-0.08, 0.08):
                rail(
                    "Tally",
                    [
                        (x + dx, -0.44, 0.12),
                        (x + dx, -0.45, -0.72),
                        (x + dx, -1.45, -0.72),
                        (x + dx, -1.46, -1.31),
                    ],
                    0.021,
                    metal,
                )
            block(None, (x, -1.485, -1.28), (0.25, 0.056, 0.049), inlay, 0.012)
        lights(
            (0, -5, 7),
            [
                ((-17, -11, 14), 6, 1.5, 960, (1, 0.62, 0.28)),
                ((0, -18, 9), 18, 3.1, 520, (1, 0.75, 0.52)),
                ((21, -8, 6), 7, 2.25, 1450, (1, 0.59, 0.22)),
                ((-7, -36, 5), 14, 2.5, 60, (1, 0.71, 0.5)),
            ],
            new_objects(),
        )
        # Reflected light gives the milky conductor a visible place on the stone.
        for j in range(5, 459, 15):
            x, y, z = p[j]
            spill = lib.light(
                "Spill", (x, y, z + 0.35), (x, y, z - 0.1), 1.5, 1.1 + float(val[j]) * 2.6, (1, 0.43, 0.12)
            )
            spill.data.shape = "DISK"
            spill.visible_glossy = False
            emitters.append((j, spill))

        def gate(f, t0, t1, u0, u1):
            return lib.seg(f, t0, t1) * (1 - lib.seg(f, u0, u1))

        def pulse_at(f, amount):
            source = gate(f, 1, 7, 16, 26) + gate(f, 54, 60, 65, 71)
            target = gate(f, 19, 26, 47, 58)
            forward = gate(f, 5, 9, 27, 32)
            back = gate(f, 34, 38, 56, 61)
            d0 = (f - 8) / 19
            d1 = 1 - (f - 37) / 19

            def pulse(delta):
                return 13 * np.exp(-((delta / 0.033) ** 2)) + 3.4 * np.exp(-(((delta + 0.055) / 0.090) ** 2))

            level = 0.32 + 0.085 * (source + target) + pulse(s - d0) * forward + pulse(d1 - s) * back
            level += source * 1.8 * np.exp(-((s / 0.075) ** 2)) + target * 1.8 * np.exp(-(((1 - s) / 0.075) ** 2))
            radius = 0.037 + 0.056 * (
                np.exp(-(((s - d0) / 0.043) ** 2)) * forward + np.exp(-(((s - d1) / 0.043) ** 2)) * back
            )
            signal.move(glow=level[None, :], radius=radius[None, :])
            for j, lamp in emitters:
                lamp.data.energy = 0.14 + float(level[j]) * 3.1
            for side, row, mat in windows:
                a = source if side < 0 else target
                power(mat, 0.035 + a * (4.6 if row < 2 else 1.65))
            for m in receiver:
                power(m, 0.02 + 3.56 * target)
            for side, mat in ports:
                power(mat, 0.23 + 5.2 * (source if side < 0 else target))
            for tower in towers:
                tower.location.z = floor - 22 * (1 - amount)

        return pulse_at, receiver, p

    cam = src["CAM"]
    bd = src["BD"]
    original = src["fn"]

    def camera(n, pose, stamp):
        cam[n] = pose
        bd[n] = src["backdrop"](pose, *stamp)

    def clear_stage():
        hide_groups(
            "sock",
            "neu",
            "cap",
            "run",
            "eq",
            "eqnew",
            "card",
            "talk",
            "fader",
            "rows",
            *(f"p{v}{i}" for i in range(7) for v in ("a", "b")),
        )
        for o in (src["knob"], src["kl"], src["col"], src["colt"], src["CL"].o, src["fly"].o):
            o.hide_render = True

    def city():
        # One connected circuit. The near camera reads the reply first. With a
        # higher eye, six additional addresses and their junctions come into view.
        c = cam[7]
        camera(7, (c[0], c[1], c[2] * 0.947, (c[3][0] + 0.006, c[3][1])), (1410, 335, 0.87))
        camera(8, src["cam_unit"](0, 21, 50, 308, (1410, 561)), (1410, 465, 0.64))
        camera(9, src["cam_unit"](2.25, 15.5, 56, 365, (1422, 574)), (1420, 420, 0.72))
        pulse, meter, path = talk()
        before = new_objects()
        windows = [src["emit"]((1.0, 0.44, 0.13), v) for v in (0.06, 0.19, 0.008, 1.35, 2.86)]
        branches = []
        mint = src["emit"]((1.0, 0.64, 0.23), 1.48)
        rng = np.random.default_rng(43)
        for side in (-1, 1):
            for k, (xx, yy, h, w) in enumerate(
                ((15.4, -12.6, 9.4, 3.22), (14.75, -20.6, 6.65, 3.13), (11.95, -27.7, 4.6, 2.84))
            ):
                x = side * xx
                b = group("Channel strip", (x, yy, floor))
                lamp = src["emit"]((1.0, 0.40, 0.085), 0.25)
                # Solid setbacks with side piers and inset windows.
                for z, ww, hh in (
                    (0, w, h * 0.60),
                    (0.60 * h, w * 0.74, h * 0.26),
                    (0.86 * h, w * 0.46, h * 0.14),
                ):
                    block(b, (0, 0, z + hh / 2), (ww, ww, hh), slate, 0.06)
                    block(b, (0, 0, z + hh - 0.06), (ww + 0.12, ww + 0.12, 0.12), metal, 0.024)
                    for strip in range(-2, 3):
                        rx = ww * 0.188 * strip
                        block(b, (rx, -ww * 0.5, z + hh * 0.5), (ww * 0.07, 0.125, hh * 0.96), brown, 0.012)
                        for j in range(max(1, round(hh / 0.77))):
                            step = hh / max(1, round(hh / 0.77))
                            m = lamp if strip == 0 else windows[int(rng.choice(5, p=(0.2, 0.2, 0.48, 0.09, 0.03)))]
                            block(
                                b,
                                (rx, -ww * 0.5 - 0.08, z + (j + 0.5) * step),
                                (ww * 0.041, 0.044, step * 0.62),
                                m,
                                0.009,
                            )
                    for strip in range(-1, 2):
                        block(
                            b,
                            (-side * ww * 0.5, ww * strip * 0.25, z + hh * 0.47),
                            (0.08, 0.11, hh * 0.77),
                            metal,
                            0.015,
                        )
                for width, z, depth, mat in [
                    (w + 0.52, 0.12, 0.24, lacquer),
                    (w + 0.4, 0.28, 0.08, edge),
                    (w + 0.28, 0.38, 0.16, metal),
                ]:
                    block(b, (0, 0, z), (width, width, depth), mat, 0.027)
                end = np.array((x - side * (w / 2 + 0.12), yy, floor + 0.06))
                block(b, (end[0] - x, 0, 0.25), (0.31, 0.56, 0.36), lamp, 0.045)
                subset = path[:229] if side < 0 else path[231:]
                at = int(np.argmin(np.abs(subset[:, 1] - yy)))
                join = subset[at]
                direction = join - end
                t = np.linspace(0, 1, 121)[:, None]
                p = end + t * direction
                p[:, 1] -= 0.23 * np.sin(pi * t[:, 0]) ** 2
                rail("Branch bed", p, 0.125, ebony)
                for v in (-0.11, 0.11):
                    rail("Branch lip", p + (0, v, 0.016), 0.026, edge)
                q = lib.strands(
                    "Branch light", [p + [0, 0, 0.094]], 0.044, 0.0, lib.glowmat((1.0, 0.42, 0.07), 2.4)
                )
                collar_pos = (join[0], join[1], floor + 0.077)
                pin(None, collar_pos, 0.318, 0.128, metal)
                pin(None, (join[0], join[1], floor + 0.151), 0.169, 0.06, lamp)
                branches.append((b, q, lamp, k, side))
        onbus = new_objects() - before
        fader = group("Remote fader", (1.2, -22.85, floor))
        board_w, depth, slope = 8.2, 10.6, 0.266
        # Closed trapezoidal housing and an inclined, engraved scale.
        verts = [(x, y, z) for z in (0, 0.72) for x, y in ((-4.0, -5.05), (4.0, -5.05), (4.0, 5.05), (-4.0, 5.05))]
        for k in (6, 7):
            x, y, z = verts[k]
            verts[k] = (x, y, z + 10.1 * np.tan(slope))
        obj(
            "Wedge",
            verts,
            [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)],
            lacquer,
            (0, 0, 0),
            fader,
            0.17,
        )
        plate = group("Scale", (0, 0, 0.91 + 5.05 * np.tan(slope)), (slope, 0, 0), fader)
        block(plate, (0, 0, 0), (board_w, depth, 0.32), metal, 0.095)
        block(plate, (0, 0, 0.17), (7.89, 10.27, 0.18), slate, 0.063)
        collar(plate, (0, 0, 0.287), (7.21, 9.65, 0.05), 0.052, edge, 0.018)
        block(plate, (0, 0, 0.282), (0.66, 8.55, 0.15), ebony, 0.064)
        for side in (-1, 1):
            block(plate, (side * 0.39, 0, 0.348), (0.075, 8.50, 0.087), metal, 0.016)
            for y in (-4.17, 4.17):
                pin(plate, (side * 2.97, y, 0.27), 0.195, 0.094, edge)
                block(plate, (side * 2.97, y, 0.327), (0.22, 0.047, 0.021), ebony, 0.018, (0, 0, 0.71 * side))
            for k in range(21):
                major = k % 5 == 0
                block(
                    plate,
                    (side * (1.86 if major else 1.65), (k - 10) * 0.386, 0.293),
                    (1.34 if major else 0.90, 0.076 if major else 0.046, 0.029),
                    mint if major else brown,
                    0.012,
                )
        knob = group("Travel", (0, 0, 0.55), parent=plate)
        for w, l, z, d, m in [
            (3.6, 1.71, 0.0, 0.48, ebony),
            (3.49, 1.69, 0.30, 0.41, edge),
            (3.31, 1.57, 0.55, 0.19, brown),
        ]:
            block(knob, (0, 0, z), (w, l, d), m, 0.09)
        for i in range(-7, 8):
            block(knob, (i * 0.201, 0, 0.66), (0.068, 1.38, 0.089), metal, 0.027)
        block(knob, (0, 0, 0.73), (3.18, 0.14, 0.04), mint, 0.012)
        # Flexible lead seats in the ferrule and runs to the channel's central tap.
        for y, r, dep, mt in [(-5.04, 0.47, 0.41, metal), (-5.37, 0.38, 0.35, edge), (-5.61, 0.28, 0.32, ebony)]:
            pin(fader, (0, y, 0.45), r, dep, mt, True)
        t = np.linspace(0, 1, 156)[:, None]
        tap = path[len(path) // 2].copy()
        begin = np.array((1.2, -28.49, floor + 0.45))
        cable = (
            (1 - t) ** 3 * begin
            + 3 * t * (1 - t) ** 2 * (begin + [0, -2, 0])
            + 3 * (1 - t) * t * t * (tap + [0, 2, 0.22])
            + t**3 * (tap + [0, 0, 0.12])
        )
        rail("Fader lead", cable, 0.178, ebony)
        live = src["emit"]((1.0, 0.37, 0.082), 0.4)
        rail("Tracer", cable + [0, 0, 0.162], 0.041, live)
        for z, r, d, m in [(0.126, 0.66, 0.205, brown), (0.254, 0.52, 0.132, edge), (0.34, 0.36, 0.088, live)]:
            pin(None, (tap[0], tap[1], floor + z), r, d, m)
        lights(
            (0, -21, 1),
            [
                ((-8, -13, 12), 9, 3, 1040, (1, 0.68, 0.39)),
                ((5, -33, 6), 10, 2, 810, (1, 0.85, 0.69)),
                ((16, -22, 14), 13, 3.6, 1440, (1, 0.59, 0.24)),
            ],
            new_objects() - before,
        )
        pieces = new_objects()
        junction = [o for o in onbus if not o.parent and o.type != "EMPTY"]
        near = [o for o in pieces - before - onbus if not o.parent and o.type not in ("EMPTY", "LIGHT")]

        def pose(f):
            if chapter == "talk":
                g = np.interp(f, [0, 17, 59, 84, 108, 121], [0, 16, 16, 32, 48, 48])
                clock = np.interp(f, [0, 17, 41, 59, 84, 121], [0, 2, 24.35, 57, 68, 71])
                build = lib.seg(f, 3, 17)
                buses = lib.seg(f, 60, 83)
                follow = lib.seg(f, 85, 105)
                rise = lib.seg(f, 99, 120)
            else:
                g = f
                build = 1 - lib.seg(f, 0, 12)
                clock = 71
                buses = 1 - lib.seg(f, 0, 7)
                follow = 1 - lib.seg(f, 0, 10)
                rise = 1
            original(float(g))
            clear_stage()
            for mid in src["MID"]:
                mid.hide_render = True
            pulse(clock, build)
            feeds(1 - lib.seg(build, 0.01, 0.6))
            for o in pieces:
                if o.type != "LIGHT":
                    o.hide_render = build < 0.005
            for o in junction:
                o.hide_render = buses < 0.52
            for o in near:
                o.hide_render = follow < 0.45
            for b, q, lamp, k, side in branches:
                b.location.z = floor - 11.2 * (1 - lib.seg(buses, 0.0, 0.76))
                phase = buses * 1.9 - 0.355 * k - 0.08 * side
                a = np.linspace(0, 1, 121)
                q.move(glow=(buses * (0.42 + 4.4 * np.exp(-(((a - phase) / 0.16) ** 2))))[None, :])
                power(lamp, 0.05 + lib.seg(phase, 0, 0.43) * 2.65)
            # Raise the complete wedge from a shallow, flush base. A tall
            # cap must never be left above the paving on its own.
            fader.scale.z = max(0.006, follow)
            fader.location.z = floor - 0.08 * (1 - follow)
            knob.location.y = -2.94 + 5.5 * rise
            power(live, 0.08 + follow * 2.6)
            if follow > 0:
                for i, m in enumerate(meter):
                    power(m, 0.025 + follow * 5 * lib.seg(2 + 8 * rise - i, -0.1, 1))

        return pose

    if chapter in ("talk", "handoff"):
        return city()

    # The same socket bank returns for the capture, the EQ and a recipe.
    hero = cam[2]
    for n in (2, 3, 4, 12, 15):
        camera(n, hero, (1435, 252, 0.62))
    camera(13, src["cam_unit"](6, 11, 63, 548, (1458, 414)), (1435, 298, 0.65))
    recall = chapter == "end"
    details = chapter == "more"
    assemble, banks = board("recall" if recall else "neural" if details else "build")
    if details:
        switch, _ = board("eq")
    if recall:
        # Cast recipe card, with a single wire that taps the rear of the block.
        cast = src["card"]
        cast.parent = None
        card = group("Recipe stand", (-5.96, -17.0, floor), (0, 0, 0.265))
        cast.parent = card
        cast.location = (0, 0, 0.21)
        cast.rotation_euler = (-0.29, 0, 0)
        ratio = 2.63 / max(0.1, cast.dimensions.x)
        cast.scale = (ratio,) * 3
        block(card, (0, 0, 0.13), (3.16, 1.35, 0.26), metal, 0.085)
        block(card, (0, -0.517, 0.249), (2.82, 0.157, 0.16), edge, 0.036)
        t = np.linspace(0, 1, 160)[:, None]
        line = np.array([-5.96, -17.55, floor + 0.12]) + t * np.array([4.2, -7.03, 0])
        line[:, 0] += 0.62 * np.sin(2 * pi * t[:, 0])
        lead = rail("Recall line", line, 0.103, ebony)
        messenger = lib.strands(
            "Recall", np.array([line + [0, 0, 0.082]]), 0.047, 0.0, lib.glowmat((1.0, 0.6, 0.17), 3.1)
        )
        lights((-5.96, -17, 2), [((-10, -25, 7), 4, 2, 1170, (1, 0.68, 0.35))], {cast, *cast.children})

    def pose(f):
        if chapter == "build":
            source = np.interp(f, [14, 30, 74, 92], [14, 30, 46, 62])
            lift = lib.seg(f, 15, 30)
            time = np.interp(f, [30, 74], [0, 80])
            chase = lib.seg(f, 74, 92) * 10
        elif chapter == "seven":
            source = f
            lift = 1 - lib.seg(f, 0, 10)
            time = 80
            chase = 10
        elif details:
            source = np.interp(f, [32, 68, 106], [32, 48, 64])
            lift = lib.seg(f, 33, 47) * (1 - lib.seg(f, 68, 81))
            time = np.interp(f, [43, 68], [0, 68])
            chase = 0.0
        else:
            source = np.interp(f, [0, 44, 65], [0, 16, 32])
            lift = lib.seg(f, 2, 19) * (1 - lib.seg(f, 44, 58))
            time = np.interp(f, [13, 44], [0, 79])
            chase = lib.seg(f, 14, 44) * 7
        original(float(source))
        clear_stage()
        assemble(time, lift, chase)
        if details:
            amount = lib.seg(f, 79, 92)
            switch(np.interp(f, [85, 106], [0, 58]), amount, 0)
        if recall:
            card.location.z = floor - 6 * (1 - lift)
            cast.hide_render = False
            for child in cast.children:
                child.hide_render = False
            cast.location = (0, 0, 0.21)
            src["cl_"].hide_render = True
            # Lower the sheath and illuminated core with the stand. Both
            # sets of points are already in world space on the paving.
            lead.location.z = messenger.o.location.z = card.location.z - floor
            lead.hide_render = messenger.o.hide_render = lift < 0.95
            head = lib.seg(f, 17, 27)
            messenger.move(glow=(lift * (0.25 + 3.8 * np.exp(-(((t[:, 0] - head) / 0.07) ** 2))))[None, :])
        coverage = max(lift, amount if details else 0.0)
        # Keep the wall dark between the capture and the custom equalizer.
        feeds(0 if details and f >= 45 else 1 - lib.seg(coverage, 0.008, 0.14))

    return pose
