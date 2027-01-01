from math import sin, pi, radians
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
import scene_lib as lib
from geometry import marker, artwork, texture, group, obj, block, pin, rail, patch, noise
from stage import BASE

tween = lib.seg


def draw(src, ch, f):
    S = src["S"]
    assert ch == "out" and 24 <= f <= 68
    srcdir = BASE / "laya/src"
    sheet = Path("D:/AI/AudioCitraFree/research/laya-outsiders/design/all-ten.jpg")
    skin = Path("E:/AudioCitraWork/SpandaHeroes/outsiders-wall/capture/skin/f_001.png")
    rng = np.random.default_rng(749)
    lib.look((0, -24, 0), (0, 0, 0), 54, shift=((1024 - 1410) / 2048, 0))
    S.view_settings.view_transform = "AgX"
    S.view_settings.exposure = 0.18
    S.world.use_nodes = True
    node = S.world.node_tree.nodes.get("Background")
    if node:
        node.inputs[0].default_value = (0.008, 0.011, 0.02, 1)
        node.inputs[1].default_value = 0.41
    px = 1.0 / 128

    def w(x, y, d=0):
        return Vector(((x - 1410) * px, d, (576 - y) * px))

    def rect_uv(x1, y1, x2, y2):
        return [(x1, y1), (x2, y1), (x2, y2), (x1, y2)]

    # Use the unprinted wall from the exact film frame at the end of the move.
    # Its brick joins carry shallow relief. The two whales and the water are
    # part of the supplied wall plate; nothing is painted over it.
    lit = artwork(srcdir / "film/128.png", 0.63, 0.82, 0.85, "Whale mural")
    bs = lit.node_tree.nodes["Principled BSDF"]
    bs.inputs["Specular IOR Level"].default_value = 0.085
    # Fade only the outermost texture margin at the edge of the set.
    tree = lit.node_tree
    new = tree.nodes.new
    link = tree.links.new
    coords = new("ShaderNodeTexCoord")
    split = new("ShaderNodeSeparateXYZ")
    link(coords.outputs["UV"], split.inputs[0])

    def op(n, u, v):
        a = new("ShaderNodeMath")
        a.operation = n
        for k, val in enumerate([u, v]):
            if isinstance(val, (int, float)):
                a.inputs[k].default_value = val
            else:
                link(val, a.inputs[k])
        return a.outputs[0]

    U, V = split.outputs[:2]
    a = op("MINIMUM", op("MINIMUM", V, op("SUBTRACT", 1, V)), op("MULTIPLY", 2, op("SUBTRACT", 1, U)))
    fade = new("ShaderNodeMapRange")
    fade.interpolation_type = "SMOOTHSTEP"
    fade.inputs[1].default_value = 0.001
    fade.inputs[2].default_value = 0.068
    link(a, fade.inputs[0])
    for slot in ("Base Color", "Emission Color"):
        z = new("ShaderNodeVectorMath")
        z.operation = "SCALE"
        link(bs.inputs[slot].links[0].from_socket, z.inputs[0])
        link(fade.outputs[0], z.inputs["Scale"])
        link(z.outputs[0], bs.inputs[slot])
    x0, y0, k = 68, 25, 0.958
    W, H = 1920 * k, 1080 * k

    def mural(x, y, a, b, mat, offset):
        v = [w(x, b, offset), w(a, b, offset), w(a, y, offset), w(x, y, offset)]
        wall = obj("Mural", v, [(0, 1, 2, 3)], mat, (0, 0, 0), None)
        texture(wall, rect_uv((x - x0) / W, 1 - (b - y0) / H, (a - x0) / W, 1 - (y - y0) / H))

    mural(-35, -10, 2100, 1165, lit, 0.013)
    # Each brick samples the same artwork, so its cut edges match the mortar.
    for j in range(8, 32):
        y = 31 + k * 22.5 * j
        for i in range(19):
            x = 927 + 54.3 * i + (j % 2) * 27.0
            if y + 20 >= 710:
                continue
            mural(x, y, x + 53.8, y + 20.8, lit, rng.uniform(0.0, 0.009))
    # Put the artwork on the face of the actual curved stock. The UV ranges
    # are the original sheet's measured gutters, in the studio's display order.
    atlas = artwork(sheet, 0.64, 0.43, 0.78, "Printed ink", 0.0017)
    drum = artwork(skin, 0.64, 0.43, 0.78, "Skin", 0.0016)
    for m in (atlas, drum):
        m.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.21
    white = noise(
        lib.matte((0.73, 0.582, 0.35), 0.72),
        53,
        0.0023,
        0.41,
        [(0.37, 0.254, 0.131), (0.75, 0.625, 0.431), (0.82, 0.749, 0.538)],
    )
    copper = lib.matte((0.37, 0.168, 0.066), 0.32, 0.86, 0.18)
    brass = lib.matte((0.71, 0.48, 0.19), 0.28, 0.78, 0.18)
    wax = lib.matte((0.038, 0.009, 0.006), 0.4, 0.4)
    cord = noise(lib.matte((0.21, 0.083, 0.023), 0.68), 36, 0.00098, 0.4)

    # The two slightly sagging lines fasten to the masonry at either end.
    def cordz(r, t):
        return 476 + 111 * r + 9 * (1 - t * t) + t * (3.5 if r else -5.2)

    for r in [0, 1]:
        x = 1410 + np.linspace(-405, 405, 117)
        path = [w(i, cordz(r, (i - 1410) / 405), -0.044) for i in x]
        rail("Hanging wire", path, 0.007, cord)
        for q in (path[0], path[-1]):
            pin(None, q, 0.041, 0.105, copper, True)
            pin(None, q + Vector((0, -0.056, 0)), 0.027, 0.024, brass, True)
    names = ["Tone Amp", "Lathe", "Console", "Glow", "Horn", "Skin", "Clamp", "Bounce", "Lift", "Lamp"]
    cell = [7, 8, 9, 0, 1, 2, 3, 4, 5, 6]
    xs = ((6, 1006), (1017, 2019))
    ys = ((5, 569), (579, 1144), (1155, 1719), (1730, 2294), (2306, 2869))
    bend = np.array([1.3, 2.0, 1.6, 0.4, 1.5, 3.4, 1.7, 2.4, 0.92, 2.8])

    def paper(j):
        r, c = divmod(j, 5)
        u = (c - 2) * 157 + (9 if r else -9)
        anchor = 1410 + u
        y = cordz(r, (anchor - 1410) / 405)
        flight = tween(f, 44, 55)
        # Skin starts close to the lens. It is the same piece of paper as it
        # travels back to the left-hand pin of the second row.
        if j == 5:
            approach = 1 - tween(f, 24, 41)
            t = flight
            d = 5.24 + 18.67 * t + 1.94 * approach
            q = marker(
                1418 + (anchor - 1418) * t + 52 * sin(t * pi) - 134 * approach,
                343 + (y - 343) * t - 66 * sin(t * pi) + 924 * approach,
                d,
            )
            twist = sin(t * pi) * -0.35 + 0.492 * approach
            pickup = 1 - t + 0.54 * approach
        else:
            t = tween(
                f, 45 + c * 1.35 if not r else 55 + (c - 1) * 1.77, 50 + c * 1.35 if not r else 61 + (c - 1) * 1.77
            )
            if t <= 0.0001:
                return
            q = w(anchor + (30 - 12 * c) * (1 - t), y - 85 * (1 - t) - 16 * sin(pi * t), -0.085 - 1.05 * (1 - t))
            twist = (-0.22 if c % 2 else 0.23) * sin(t * pi)
            pickup = 1 - t
        ang = [-1.1, 1.6, -2.0, 0.7, 1.45, 1.35, -0.7, 1.38, -1.41, 0.82][j]
        entry = approach if j == 5 else 0
        p = group(
            names[j],
            q,
            (
                -0.032 - (0.29 if j == 5 else 0.48) * sin(pi * t) - 0.42 * entry,
                radians(ang) + 0.013 * sin(4 * t * pi) - 0.11 * entry,
                twist,
            ),
        )
        p.scale = (px,) * 3
        # Fold the rest of the sheet around a moving, horizontal roll. For the
        # settled state leave a small lifted corner and lower-edge curl.
        xA, xB = xs[cell[j] % 2]
        yA, yB = ys[cell[j] // 2]
        w0, h0 = 148.0, 87.5

        def surface(width, height, offset):
            U, V = np.meshgrid(
                np.linspace(-width / 2, width / 2, 35), np.linspace((h0 - height) / 2, (h0 + height) / 2, 32)
            )
            a = U / (w0 * 0.5)
            b = V / h0
            free = (b**2.8) * (1 + 0.51 * a * (-1 if j % 2 else 1))
            lip = 2.2 * bend[j] * free + 1.03 * (a**2) * b + 0.55 * np.cos(a * 2.5 + 1.2 * j) * b
            rolled = np.maximum(V - h0 * t, 0) if j != 5 else 0 * V
            rad = 10.2
            c1 = rolled / rad
            spiral = rad - 0.16 * c1
            v = V - rolled + spiral * np.sin(c1)
            lift = rad - spiral * np.cos(c1)
            X = U - 0.87 * np.sin(1.21 * b + 0.27 * j) * a * free
            Y = -lip - lift - offset - 2.1 * a * a * b - 3 * pickup * np.sin(a * 3.1 + t * pi) * b
            Z = -v - 3.1 - 0.69 * np.sin(a * 2.72 + j) * b + lip * 0.21
            return np.stack([X, Y, Z], -1), U, V

        XYZ, _, _ = surface(w0, h0, 0)
        stock = patch("Rag paper", XYZ, white, p)
        thick = stock.modifiers.new("Cut edge", "SOLIDIFY")
        thick.thickness = 0.49
        thick.offset = 1.0
        art, U, V = surface(140, 78.75, 0.23)
        face = patch("Block print", art, drum if j == 5 else atlas, p)
        a = 0.5 + U / 140
        b = 0.5 + (V - h0 / 2) / 78.75
        uv = (
            np.stack([a, 1 - b], -1)
            if j == 5
            else np.stack([(xA + 2 + a * (xB - xA - 4)) / 2024, 1 - (yA + 2 + b * (yB - yA - 4)) / 2875], -1)
        )
        texture(face, uv)
        block(p, (0, -1.35, -3.5), (6.9, 2.4, 9.0), copper, 0.8)
        v = np.linspace(0, pi, 16)
        rail("Loop", np.c_[2.5 * np.cos(v), -1.45 + 0 * v, 3.38 * np.sin(v) + 0.56], 0.54, brass, p)
        block(p, (0, -2.63, -7.12), (6.2, 0.8, 1.65), brass, 0.38)
        pin(p, (0, -2.95, -2.3), 3.15, 1.35, brass, True)
        pin(p, (0, -3.75, -2.3), 1.53, 0.55, wax, True)
        bpy.context.view_layer.update()
        box = lib.screen(np.array([p.matrix_world @ Vector(a) for a in XYZ[::31, ::34].reshape(-1, 3)]))[:, :2]
        print("PRINT", j, names[j], np.round(box.min(0)), np.round(box.max(0)), flush=True)

    for j in range(10):
        paper(j)
    # Recess the wall illumination and give the prints their own falloff.
    A = w(1132, 312, -1.31)
    key = lib.light("Wall lamp", A, w(1345, 595), 1.1, 62, (1.0, 0.615, 0.282))
    key.data.shape = "DISK"
    lib.light("Water bounce", w(1637, 916, -2.4), w(1520, 513), 5.5, 43, (0.28, 0.6, 1))
    lib.light("Warm paper", w(1490, 270, -4.2), w(1481, 572), 6, 112, (1, 0.88, 0.76))
    if f < 55:
        a = tween(f, 44, 55)
        # A small fill follows the near print until it passes under the lamp.
        lib.light(
            "Near lamp",
            marker(1133, 265, 2.45 + 18.2 * a),
            marker(1418, 540, 5.24 + 18.67 * a),
            3.2,
            28 * (1 - a),
            (1.0, 0.83, 0.63),
        )

    if f < 33:
        # The preceding film fills the entire 16:9 gate. At the cut, match
        # its lens and principal point, then pull back to reveal both wires.
        close = 1 - tween(f, 24, 33)
        zoom = 2048 / W
        x = lib.mix(1410, (1410 - x0) * zoom, close)
        y = lib.mix(576, (576 - y0) * zoom, close)
        lib.look(
            (0, -24, 0), (0, 0, 0), 54 * lib.mix(1.0, zoom, close), shift=((1024 - x) / 2048, (y - 576) / 2048)
        )
