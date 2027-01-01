from math import cos, sin, pi, radians, exp
from pathlib import Path
import sys
import bpy
import numpy as np
from mathutils import Vector, Matrix
import scene_lib as lib
from geometry import marker, group, block, pin, lights, noise

tween = lib.seg


def original_noir():
    S = bpy.context.scene
    # Use the product's actual hardware and artwork.
    # Execute only its material and fabrication steps in this existing scene.
    import types

    folder = Path("D:/AI/akasa-clean/tools/skins3d")
    resources = Path("E:/AudioCitraWork/SpandaHeroes/2026-12-22-akasa-room/unit/data")
    assert all(
        (resources / (s + ".png")).is_file() for s in ("no_hero", "no_shape", "no_unit", "no_preset", "ox_lotus")
    )
    had = set(S.objects)
    for name in ["hw_kit", "akasa_kit", "akasa_noir"]:
        path = folder / (name + ".py")
        code = path.read_text("utf-8-sig")
        module = types.ModuleType(name)
        module.__file__ = str(path)
        if name == "hw_kit":
            code = (
                code[: code.index("argv = sys.argv")]
                + f"OUT=None\nSAMPLES,RX,RY=96,2048,1152\nDATA={str(resources)!r}\n"
                + code[code.index("ENV = lambda") :]
            )
            code = code.replace("bpy.ops.wm.read_factory_settings(use_empty=True)", "")
            code = code.split("\ndef finish(")[0] + "\ndef finish(*args, **kwargs): pass\n"
        elif name == "akasa_kit":
            code = code.replace('PLUGIN = bool(os.environ.get("PLUGIN"))', "PLUGIN = False")
        else:
            assert "\nparts_ready()" in code
            code = code.split("\nparts_ready()")[0]
        sys.modules[name] = module
        exec(compile(code, str(path), "exec"), module.__dict__)
    made = set(S.objects) - had
    assert len(made) > 80
    root = group("Noir performance", (-14.35, 0.38, 4.18), (pi / 2, 0, 0))
    for o in made:
        if not o.parent:
            o.parent = root
    print("NOIR", len(made), "separate parts", flush=True)
    return root


def install(src, ch):
    # Replace only the selected production pose. Keep native materials, valley,
    # flowers and flight paths into and out of the shot.
    preset = {"eight": 4, "more": 12, "rest": 15}[ch]
    native = src["picture"]
    stages = src["C"]
    knots = {"eight": (0, 30, 48), "more": (34, 60, 80), "rest": (16, 40, 62)}
    first, stop, last = knots[ch]
    cells = []
    S = src["S"]
    initial = set(S.objects)
    rng = np.random.default_rng(600)
    c = S.camera
    case = ch == "rest"
    if case:
        for o in src["NOIR"]:
            o.hide_render = True
        noir = original_noir()
        noir.rotation_euler.z = radians(1.75)
        noir.location.y = -3.18
        # Match the case depth to the unmodified Oxblood, leaving a real
        # reveal behind the lacquered face and room for the window hardware.
        graphite = noise(lib.matte((0.029, 0.022, 0.021), 0.41, 0.72, 0.29), 44, 0.004, 0.29)
        edge = lib.matte((0.098, 0.055, 0.031), 0.3, 0.8, 0.2)
        dark = lib.matte((0.008, 0.004, 0.003), 0.48, 0.16)
        redcase = bpy.data.objects["case"]
        C0 = np.array([redcase.matrix_world @ Vector(p) for p in redcase.bound_box])
        depth = float(C0[:, 1].max())
        assert 7 < depth < 11, depth
        print("CABINET_DEPTH", depth, flush=True)
        block(noir, (0, 0, -depth / 2 - 0.095), (12.76, 8.18, depth - 0.19), graphite, 0.095)
        for z in (-0.25, -0.411, -depth + 0.2):
            block(noir, (0, 0, z), (12.78, 8.206, 0.049), edge, 0.018)
        for j in range(19):
            block(noir, (-5.4 + 0.6 * j, 4.092, -depth * 0.56), (0.116, 0.017, depth * 0.51), dark, 0.008)
        for x in [-6.387, 6.387]:
            for side in (-1, 1):
                for z in (-0.51, -depth + 0.61):
                    a = pin(noir, (x, side * 3.72, z), 0.081, 0.031, edge)
                    a.rotation_euler.y = pi / 2
        bpy.context.view_layer.update()
        Pnoir = np.array(
            [
                noir.matrix_world @ Vector((x, y, z))
                for x in (-6.4, 6.4)
                for y in (-4.12, 4.12)
                for z in (-depth, 0.48)
            ]
        )
        PP = lib.P.copy()
        lib.P = np.concatenate([Pnoir, PP, C0])
        stages[preset] = src["cam"](-8.5, 14, 62, (1020, 407, 1790, 840), 0.48)
        print("PAIR", np.round(lib.screen(lib.P).min(0), 1), np.round(lib.screen(lib.P).max(0), 1), flush=True)
        lib.P = PP
        # Trim the poppies at the new front edge. Preserve the original soil.
        for o in S.objects:
            if (
                o.name.startswith(("near", "front", "sides", "skinfoot", "feet", "mid"))
                and o.type == "MESH"
                and o.data.attributes.get("size")
            ):
                q = o.data
                a = np.array([v.co[:] for v in q.vertices])
                rr = np.zeros(len(a), "f")
                q.attributes["size"].data.foreach_get("value", rr)
                near = (a[:, 0] > -21.5) & (a[:, 0] < -7.1) & (a[:, 1] > -2.1) & (a[:, 1] < 8.3)
                rr[near] = 0.0
                fi = (a[:, 0] > -23.8) & (a[:, 0] < -6.8) & (a[:, 1] <= -2.1) & (a[:, 1] > -11.0)
                rr[fi] = np.minimum(rr[fi], 0.25 + 0.037 * (-a[fi, 1] - 2))
                lib._attr(q, "size", "FLOAT", rr)
        lights(
            (-14, -1.6, 4),
            [
                ((-20, -12, 12), 6, 1.1, 283, (1.0, 0.78, 0.56)),
                ((-11, -17, 12), 1.6, 6.5, 126, (0.7, 0.77, 1)),
                ((-22, 4, 13), 8, 2, 1128, (1.0, 0.33, 0.18)),
            ],
            set(S.objects) - initial,
        )
    else:
        src["sq"].o.hide_render = True
        P = []
        Q = []
        D = []
        G = []

        def petals(u, v, d, size, heat):
            dep = np.broadcast_to(d, np.shape(u))
            k = 36 / c.data.lens
            plane = np.stack(
                [
                    ((u - 1024) / 2048 + c.data.shift_x) * k * dep,
                    ((576 - v) / 2048 + c.data.shift_y) * k * dep,
                    -dep,
                ],
                axis=-1,
            )
            P.append(plane @ np.array(c.matrix_world)[:3, :3].T + np.array(c.location))
            Q.append(rng.uniform(-pi, pi, (len(u), 3)))
            D.append(np.broadcast_to(size, np.shape(u)) * dep * k / 2048)
            G.append(np.broadcast_to(heat, np.shape(u)))

        if ch == "eight":
            stages[preset] = src["cam"](-12, 9, 50, (1150, 620, 1670, 937), 0.55)
            divisions = []
            depth = c.data.dof.focus_distance
            for j in range(8):
                # Preserve each original profile. Use height and depth to
                # separate neighbouring silhouettes within the portrait crop.
                row, k = divmod(j, 4)
                cx = 1113 + 196 * k + 7 * row
                bottom = (336 if not row else 550) + [0, -5, 2, 4][k]
                n = (820, 1280, 932, 965, 840, 755, 904, 791)[j]
                x, y = src["col_"](j, n)
                wd = [123, 125, 129, 128, 121, 133, 133, 126][j]
                hh = [140, 153, 159, 139, 141, 147, 145, 151][j]
                u = cx + x * wd + rng.normal(0, 2.65, n)
                v = bottom - y * hh + rng.normal(0, 2.86, n)
                d = depth + 3.2 * row + 1.14 * k + 1.36 * np.cos(7 * x + y * 4 + j) + rng.normal(0, 0.61, n)
                size = 6.6 + rng.random(n) * 4.8
                heat = rng.uniform(0.62, 1.1, n)
                divisions.append(n)
                petals(u, v, d, size, heat)
            src["GLOW"][4] = 1.75
            n = 125
            petals(
                rng.uniform(860, 1900, n),
                rng.uniform(100, 591, n),
                depth + rng.uniform(-11, 20, n),
                rng.uniform(1, 6, n),
                rng.uniform(0.08, 0.31, n),
            )
        else:
            stages[preset] = src["cam"](22, 11, 56, (1143, 593, 1678, 938), 0.56)
            depth = c.data.dof.focus_distance
            # Petal clusters define the face of each step. Its offset in depth
            # and the deep, dark red side walls show a physical construction.
            crimson = noise(
                lib.matte((0.143, 0.004, 0.004), 0.49, 0.09),
                19,
                0.021,
                0.37,
                [(0.046, 0.001, 0.002), (0.22, 0.009, 0.004), (0.41, 0.019, 0.006)],
            )
            b1 = crimson.node_tree.nodes["Principled BSDF"]
            b1.inputs["Emission Color"].default_value = (0.51, 0.024, 0.004, 1)
            b1.inputs["Emission Strength"].default_value = 0.2
            for col in range(18):
                nrow = int(2.4 + 3.85 * exp(-col / 12) + 1.95 * abs(sin(col * 1.84)))
                for row in range(nrow):
                    u = 1068 + 40 * col
                    v = 193 + 35 * row + int(1.36 * col**0.67 + 0.94 * sin(col * 1.83)) * 28
                    if v > 533:
                        continue
                    d = depth + 2 + 1.6 * cos(col * 0.58) - 0.7 * row + 0.36 * sin(4 * col + row * 0.28)
                    m = d * 36 / c.data.lens / 2048
                    pos = marker(u, v, d)
                    p = group("Pressed petals", pos)
                    cells.append((p, col, row))
                    p.rotation_mode = "QUATERNION"
                    p.rotation_quaternion = (
                        c.rotation_quaternion
                        @ Matrix.Rotation(radians(-21 + 4 * cos(col + row)), 4, "Y").to_quaternion()
                        @ Matrix.Rotation(radians(16), 4, "X").to_quaternion()
                    )
                    block(p, (0, 0, -m * 7.1), (m * 32, m * 26, m * 21), crimson, m * 1.7)
                    # Sample the actual plane so that the petals stay on it.
                    bpy.context.view_layer.update()
                    M = np.array(p.matrix_world)
                    n = 39
                    off = np.c_[rng.uniform(-13.1, 13.1, n), rng.uniform(-10.6, 10.6, n), rng.uniform(2, 6, n)]
                    world = m * off @ M[:3, :3].T + M[:3, 3]
                    uvw = lib.screen(world)
                    petals(uvw[:, 0], uvw[:, 1], uvw[:, 2], rng.uniform(4.0, 7.7, n), rng.uniform(0.61, 1.16, n))
                n = 13
                size = rng.uniform(1.9, 5.3, n)
                petals(
                    rng.normal(u, 12, n),
                    rng.uniform(min(518, v), min(610, v + 86), n),
                    depth + rng.uniform(-1.0, 6, n),
                    size,
                    rng.uniform(0.36, 0.79, n),
                )
            src["GLOW"][12] = 1.69
        P, Q, D, G = map(np.concatenate, (P, Q, D, G))
        # Reuse a stable selection of petals from the preceding formation.
        # The original solver keeps their trajectories clear of the face.
        origin = src["FORM"][preset - 1]
        target = src["FORM"][preset]
        n = len(P)
        order = np.random.default_rng(1024).permutation(src["N"])
        indices = order[np.argsort(-origin.S[order], kind="stable")][:n]
        target.S[:] = 0.0
        target.P[:] = origin.P
        target.rot[:] = origin.rot
        target.H[:] = origin.H
        target.P[indices] = P
        target.rot[indices] = Q
        target.S[indices] = D
        target.H[indices] = G
    # Keep the distant field low so its brightness does not compete with the
    # silhouettes held above it. The nearer flower material is unchanged.
    field = src["fieldm"].node_tree
    be = field.nodes["Principled BSDF"]
    obj_pos = field.nodes.new("ShaderNodeNewGeometry")
    dist = field.nodes.new("ShaderNodeVectorMath")
    dist.operation = "LENGTH"
    field.links.new(obj_pos.outputs["Position"], dist.inputs[0])
    remap = field.nodes.new("ShaderNodeMapRange")
    remap.interpolation_type = "SMOOTHSTEP"
    for key, val in [("From Min", 10.0), ("From Max", 43.0), ("To Min", 0.98), ("To Max", 0.16)]:
        remap.inputs[key].default_value = val
    field.links.new(dist.outputs["Value"], remap.inputs["Value"])
    for name in ("Emission Color", "Base Color"):
        mul = field.nodes.new("ShaderNodeVectorMath")
        mul.operation = "SCALE"
        field.links.new(be.inputs[name].links[0].from_socket, mul.inputs[0])
        field.links.new(remap.outputs[0], mul.inputs["Scale"])
        field.links.new(mul.outputs[0], be.inputs[name])

    def state(frame):
        if frame <= stop:
            return preset - 1, preset, tween(frame, first, stop)
        return preset, preset + 1, tween(frame, stop, last)

    src["state"] = state
    # Re-time the existing stagger, so the upper four resolve before
    # the lower four. Restore the master distribution for the outgoing move.
    stagger = src["R"][:, 0].copy()

    def animate(frame):
        a, b, t = state(frame)
        amount = t if b == preset else 1 - t
        if preset == 4 and frame <= stop:
            spread = src["R"][:, 0]
            progress = np.clip((t - 0.11 * stagger) / 0.55, 0.0, 1.0)
            first_row = sum(divisions[:4])
            upper = indices[:first_row]
            lower = indices[first_row:]
            progress[upper] = np.clip((t - 0.09 * stagger[upper]) / 0.402, 0.0, 1.0)
            progress[lower] = np.clip((t - 0.401 - 0.114 * stagger[lower]) / 0.473, 0.0, 1.0)
            spread[:] = (t - 0.65 * progress) / 0.35
        native(frame)
        src["R"][:, 0] = stagger
        remap.inputs["To Max"].default_value = 1.0 - 0.84 * amount
        if case:
            # A little parallax separates the cabinets before the nearer
            # Noir reaches the same working height as Oxblood.
            for o in src["NOIR"]:
                o.hide_render = True
            front = tween(amount, 0.16, 0.962)
            seated = tween(amount, 0.095, 0.794)
            noir.location = (-14.35 - 4.3 * (1 - front), -3.18 + 8.75 * (1 - front), 4.18 - 8.73 * (1 - seated))
            noir.rotation_euler.z = radians(1.75 - 6 * (1 - front))
            for obj in noir.children_recursive:
                obj.hide_render = seated < 0.015
        elif preset == 12:
            src["sq"].o.hide_render = True
            for p, col, row in cells:
                on = tween(amount, 0.43 + 0.013 * col + 0.015 * row, 0.711 + 0.008 * col + 0.012 * row)
                p.scale = (max(0.001, on),) * 3
                for obj in p.children:
                    obj.hide_render = on < 0.003

    return animate
