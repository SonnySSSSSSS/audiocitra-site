from math import cos, sin, pi, radians
import sys
import bpy
import numpy as np
from mathutils import Vector, Matrix
import scene_lib as lib
from geometry import screen_shift, group, pin, rail, lights, glow
from stage import TULA

tween = lib.seg


def load_silk(out):
    import json, bmesh

    folder = TULA / "story/more"
    sys.path.insert(0, str(folder))
    import build

    bpy.ops.wm.open_mainfile(filepath=str(TULA / "work/unit.blend"))
    S = bpy.context.scene
    lib.S = S
    setup = json.loads((folder / "setup.json").read_text("utf8"))
    assert not setup.get("hook")
    art = build.frame(119)
    # Use the original shot's card lights and yarn shader. Feed the in-memory
    # result to it, skipping setup generation and all file/render operations.
    script = (folder / "shot.py").read_text("utf8")
    head = script[script.index("sc=bpy.context.scene") : script.index("# ---- glints")]
    assert "d=np.load(SP['npz'])" in head
    head = head.replace("d=np.load(SP['npz'])", "d=fabric")
    head += script[script.index("# ---- camera") : script.index("t=time.time(); bpy.ops.render")]
    env = {
        "bpy": bpy,
        "bmesh": bmesh,
        "Vector": Vector,
        "Matrix": Matrix,
        "math": __import__("math"),
        "np": np,
        "SP": setup,
        "fabric": art,
        "SM": lib.SPP,
        "SC": lib.PCT,
        "OUT": str(out / "silk.png"),
        "os": __import__("os"),
        "S": S,
    }
    exec(compile(head, "silk setup", "exec"), env)
    env["O"] = bpy.data.objects
    exec(compile((folder / "unit_part.py").read_bytes(), "unit artwork", "exec"), env)
    env["build"] = build
    S.render.use_compositing = False
    S.render.use_persistent_data = True
    S.cycles.film_transparent_glass = False
    return env


def draw(src, ch, f):
    S = src["S"]
    initial = set(S.objects)
    assert ch == "more" and 83 <= f <= 168
    auto = f < 130
    switch = tween(f, 122, 130)
    lift = tween(f, 83, 97) * (1 - tween(f, 154, 168))
    move = tween(f, 131, 151) * (1 - tween(f, 154, 165))
    lock = switch * (1 - tween(f, 154, 161))
    ctrl = src["O"]
    # Keep the archive's 80 linked instances and crystal meter. The trim and
    # the mark advance 2 dB during the lift, within the same +/-24 dB arc.
    trim = 19.4 + 2 * move
    src["trim_t"].data.body = src["fmt"](trim, True) + " dB"
    src["reading_t"].data.body = src["fmt"](-12.0 + 2 * move)
    src["setstones"](-12.0 + 2 * move)
    for name in ("mark", "markside"):
        ctrl[name].rotation_euler.z = -radians(-135 + 270 * (trim + 24) / 48)
    for i in (0, 1):
        src["allkey"].data.materials[i] = (src["off_m"] if lock < 0.45 else src["on_m"])[i]
    src["alltext"].data.materials[0] = src["ink_off" if lock < 0.45 else "ink_on"]
    okey = ctrl["silk key"]
    src["aim"](okey, Vector((-24, -3, 17)), (2, 6, 0))
    okey.data.size = okey.data.size_y = 2.5
    okey.data.energy = 1700
    c = S.camera
    c.data.lens = 31.34 - 3.79 * lift
    c.data.dof.aperture_fstop = lib.mix(0.07835, 0.18, lift)
    c.data.dof.focus_distance = lib.mix(src["SP"]["cam"]["focus"], 37.4, lift)
    screen_shift(0, -228 * lift)
    parts = np.array([[x, y, z] for x in (-5.65, 5.65) for y in (0, 6.38) for z in (0, 9.8)])
    corners = lib.screen(parts)
    print("CASE", np.round(corners.min(0), 2), np.round(corners.max(0), 2), flush=True)
    print("CENTRE", lib.screen(np.array([ctrl["mark"].matrix_world.translation])), flush=True)
    # Preserve the twisting construction and settle the quieter strands
    # around the unit. Clear the lower foreground for the comparison.
    silk = src["hc"]
    cloth = src["fabric"]
    co = cloth["pos"]
    cam = np.array(c.matrix_world.inverted())
    q = co @ cam[:3, :3].T + cam[:3, 3]
    sy = 576 - 2048 * (q[:, 1] / (-q[:, 2]) * c.data.lens / 36 - c.data.shift_y)
    fade = 1 - np.clip((sy - 606) / 110, 0, 1)
    silk.attributes["radius"].data.foreach_set(
        "value", np.ascontiguousarray(cloth["rad"] * (1 - lift + 0.72 * lift * fade), "f")
    )
    silk.attributes["glow"].data.foreach_set(
        "value", np.ascontiguousarray(cloth["glow"] * (1 - lift + 0.19 * lift * fade), "f")
    )
    silk.update_tag()

    # Plait real strands around the path's tangent; the crossing in the
    # overhand knot changes depth by more than the diameter of the cord.
    focus = 35.4
    px = focus * 36 / c.data.lens / 2048
    C = np.array(c.matrix_world)

    def world(U, V, Z=0.0):
        u, v, z = np.broadcast_arrays(U, V, Z)
        d = focus - z * px
        q = np.stack(
            [
                ((u - 1024) / 2048 + c.data.shift_x) * d * 36 / c.data.lens,
                ((576 - v) / 2048 + c.data.shift_y) * d * 36 / c.data.lens,
                -d,
            ],
            -1,
        )
        return q @ C[:3, :3].T + C[:3, 3]

    def metal(col, gloss, power):
        m = lib.matte(col, gloss, 0.79, 0.13)
        a = m.node_tree.nodes["Principled BSDF"]
        a.inputs["Emission Color"].default_value = (*col, 1)
        a.inputs["Emission Strength"].default_value = power
        return m

    honey = metal((0.74, 0.33, 0.054), 0.26, 0.43)
    amber = metal((0.79, 0.416, 0.117), 0.31, 0.64)
    umber = metal((0.29, 0.083, 0.013), 0.33, 0.16)
    flax = metal((0.92, 0.66, 0.316), 0.29, 0.33)
    frost = metal((0.931, 0.81, 0.58), 0.28, 0.492)
    obsidian = metal((0.041, 0.026, 0.017), 0.28, 0.06)
    gem = lib.glowmat((1.0, 0.42, 0.082), 2.5, (0.74, 0.25, 0.026), 0.17, False)

    def woven(U, V, Z, radius, mats, period=35.0, end=1.0):
        centers = world(U, V, Z)
        g = np.gradient(centers, axis=0)

        def norm(a):
            return a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)

        T = norm(g)
        ref = C[:3, 2]
        A = norm(np.cross(T, ref))
        B = norm(np.cross(A, T))
        length = np.r_[0.0, np.cumsum(np.linalg.norm(np.diff(centers, axis=0), axis=1))] / px
        rad = radius * px
        for j in range(5):
            a = length * 2 * pi / period + 2 * pi * j / 5
            xyz = centers + rad * 0.61 * (A * np.cos(a)[:, None] + B * np.sin(a)[:, None])
            ply = rail("Silk ply", xyz, rad * 0.425, mats[j % len(mats)])
            ply.data.bevel_factor_end = end
            v = xyz + rad * 0.38 * (A * np.cos(a + 0.12)[:, None] + B * np.sin(a + 0.12)[:, None])
            thread = rail("Filament", v, rad * 0.077, mats[(j + 1) % len(mats)])
            thread.data.bevel_factor_end = end

    def jewel(u, v, scale, z=0, terminal=False):
        if scale < 0.01:
            return
        p = group("Faceted eyelet", world(u, v, z))
        p.rotation_mode = "QUATERNION"
        p.rotation_quaternion = c.rotation_quaternion
        p.scale = (px * scale,) * 3
        for radius, height, a, m in [
            (1.0, 0.50, 0.0, umber),
            (0.925, 0.34, 0.27, flax),
            (0.83, 0.39, 0.5, obsidian),
            (0.67, 0.285, 0.7, amber),
            (0.54, 0.28, 0.88, umber),
            (0.38, 0.25, 1.06, gem),
        ]:
            pin(p, (0, 0, a), radius, height, m)
        if terminal:
            for j in range(12):
                q = j * pi / 6
                pin(p, (0.79 * cos(q), 0.79 * sin(q), 0.682), 0.042, 0.08, flax)
        return p

    # Fine warp supports the three eyelets. Gather it into shallow fans on
    # either side. Each bundle enters the collar at the depth of its socket.
    if auto and f >= 87:
        warp = tween(f, 86, 99) * (1 - switch)
        fine = metal((0.355, 0.147, 0.039), 0.39, 0.325)
        bronze = metal((0.212, 0.062, 0.017), 0.36, 0.247)
        for j, (cx, cy) in enumerate(((1096, 832), (1390, 877), (1737, 768))):
            for side in (-1, 1):
                u = np.linspace(cx, 235 if side < 0 else 2370, 332)
                t = 1.0 - np.exp(-np.abs(u - cx) / 168)
                for idx in range(-5, 6):
                    v = cy + (6.4 + 2.1 * j) * t * idx + np.sin((u - cx) * 0.0074) * (0.42 + idx * 0.035) * 49.0
                    d = -11.0 - t * (27.0 + idx * 0.6)
                    rail("Warp", world(u, v, d), (0.011 if idx % 2 else 0.019) * warp, fine if idx % 3 else bronze)
        # Source at the lower central encoder, running through the centre
        # guide, then three different curves, each seated in a brass eye.
        start = lib.screen(np.array([[0.0, -0.53, 1.91]]))[0]
        print("AUTOMATION SOURCE", start, flush=True)
        u, v = start[:2]

        def cubic(pts, n=401):
            t = np.linspace(0, 1, n)[:, None]
            return (
                (1 - t) ** 3 * np.array(pts[0])
                + 3 * t * (1 - t) ** 2 * np.array(pts[1])
                + 3 * t * t * (1 - t) * np.array(pts[2])
                + t**3 * np.array(pts[3])
            )

        root = np.array([1427.0, 706.0])
        branch = cubic([(u, v), (u + 4, v + 74), (1435, 659), root])
        cable = tween(f, 88, 99) * (1 - tween(f, 126, 130))
        if cable > 0.002:
            woven(*branch.T, np.linspace(80.0, 0.0, len(branch)), 5.6, [flax, honey, amber, flax], 43, cable)
            jewel(u, v, 8.25 * tween(cable, 0, 0.21), 80)
            end = branch[round(cable * (len(branch) - 1))]
            jewel(*end, 6 * tween(cable, 0, 0.1), 80 * (1 - cable))
        for j, path in enumerate(
            (
                [root, (1357, 751), (1215, 658), (1096, 832)],
                [root, (1477, 771), (1332, 801), (1390, 877)],
                [root, (1597, 650), (1543, 866), (1737, 768)],
            )
        ):
            arc = cubic(path)
            travel = tween(f, 97 + 2 * j, 112 + 2 * j) * (1 - tween(f, 120 + 0.48 * j, 126))
            jewel(*path[-1], 18.5 * warp, 0, True)
            if travel < 0.001:
                continue
            woven(
                *arc.T,
                0,
                4.25 if j != 1 else 3.95,
                [[flax, honey], [frost, amber], [honey, flax, umber, flax]][j],
                35.0 + j * 6,
                travel,
            )
            for k in [109, 245]:
                pos = arc[k]
                jewel(*pos, 5.0 * tween(travel, k / 400 - 0.06, k / 400 + 0.02), 5.0)
            jewel(*arc[round(400 * travel)], 6.0 * tween(travel, 0, 0.15), 4.0)
            if travel > 0.8:
                n = tween(travel, 0.8, 1.0)
                orb = glow("Contact", (1.0, 0.56, 0.22), 2.0 + 5.0 * sin(n * pi))
                p = group("Socket lamp", world(*path[-1], 23))
                p.rotation_mode = "QUATERNION"
                p.rotation_quaternion = c.rotation_quaternion
                pin(p, (0, 0, 0), px * 5.5 * n, px * 1.2, orb)
        jewel(*root, 12.5 * tween(cable, 0.83, 1.0), 0, True)
    if lock > 0.001:
        # All three linked strands rise by 76 projected pixels together.
        # One ivory strand is fixed in world space for the entire move.
        U = np.linspace(265, 2200, 1124)
        for i in range(3):
            y0 = 766.0 + 25 * i - 76.0 * move
            V = y0 + 4.8 * np.sin(0.0072 * U + 0.51 * i) + 1.4 * np.cos(0.012 * U + 0.4 * i)
            woven(
                U,
                V,
                -2.8 * i,
                3.82 * lock,
                [honey, amber, umber, flax] if i == 1 else [honey, amber, umber],
                38 + i * 3,
            )
            for x in [1104 + 100 * i, 1566 + 91 * i]:
                j = np.argmin(abs(U - x))
                jewel(U[j], V[j], 7.4 * lock, -2.8 * i, False)
        # A physical knot in the same continuous cord, with long level spans
        # to both sides. A soft shoulder carries it into the horizontal runs.
        x0, y0 = 1495.0, 852.0
        t = np.linspace(-2.0, 2.0, 317)
        X = x0 + 20 * (t**3 - 3 * t)
        Y = y0 - 13.8 * (t**4 - 4 * t * t)
        Z = (t**5 - 10 * t) * (1 - (t / 2.0) ** 10) * 2.05
        p = np.linspace(200, X[0], 777, endpoint=False)
        q = np.linspace(X[-1], 2250, 522)[1:]
        d1 = X[0] - p
        d2 = q - X[-1]
        yL = y0 - d1 * 1.24 * np.exp(-d1 / 14.0)
        yR = y0 - d2 * 1.24 * np.exp(-d2 / 14.0)
        woven(
            np.r_[p, X, q], np.r_[yL, Y, yR], np.r_[0 * p, Z, 0 * q], 6.55 * lock, [frost, flax, amber, frost], 37
        )
        for x in [1067, 1771]:
            jewel(x, y0, 8.5 * lock, 2)
        print("TRACK CENTRES", np.round(766 + np.arange(3) * 25 - 76 * move, 1), "LOCK", y0, flush=True)
    lights(
        world(1432, 758),
        [
            (world(1109, 547, 211), 4, 1.1, 74, (1.0, 0.74, 0.52)),
            (world(1550, 622, 129), 5, 1.5, 39, (1.0, 0.86, 0.68)),
            (world(1678, 893, 157), 4, 1.2, 61, (0.61, 0.7, 1.0)),
        ],
        set(S.objects) - initial,
    )
