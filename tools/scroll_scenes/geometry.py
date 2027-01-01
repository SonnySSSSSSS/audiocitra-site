"""Local metric geometry, projected anchors and light linking for the scroll shots."""

from math import cos, sin, pi
import bpy
import numpy as np
from mathutils import Vector
import scene_lib as lib


def power(m, value):
    m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = value


def glow(name, rgb, energy):
    m, b, t = lib._mat(name)
    b.inputs["Base Color"].default_value = tuple(rgb) + (1.0,)
    b.inputs["Roughness"].default_value = 0.25
    b.inputs["Emission Color"].default_value = tuple(rgb) + (1.0,)
    b.inputs["Emission Strength"].default_value = energy
    return m


def varrail(name, pts, rr, mat, p=None):
    a = rail(name, pts, 1.0, mat, p)
    a.data.splines[0].points.foreach_set("radius", np.asarray(rr, "f").ravel())
    return a


def silk(name, curves, rr, mat, p=None):
    z = lib.strands(name, curves, rr, 1.0, mat)
    if p:
        z.o.parent = p
    return z


def patch(name, xyz, mat, p=None, circ=False, smooth=True):
    xyz = np.asarray(xyz)
    n, k = xyz.shape[0:2]
    quad = [
        (a * k + b, a * k + (b + 1) % k, (a + 1) * k + (b + 1) % k, (a + 1) * k + b)
        for a in range(n - 1)
        for b in range(k - 1 + circ)
    ]
    z = obj(name, xyz.reshape(-1, 3).tolist(), quad, mat, (0, 0, 0), p)
    if smooth:
        z.data.polygons.foreach_set("use_smooth", np.ones(len(quad), bool))
    return z


def noise(mat, scale, depth, strength=0.4, colors=None, detail=5, world=False):
    t = mat.node_tree
    new = t.nodes.new
    link = t.links.new
    b = t.nodes["Principled BSDF"]
    tex = new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = scale
    tex.inputs["Detail"].default_value = detail
    link(
        new("ShaderNodeNewGeometry").outputs["Position"] if world else new("ShaderNodeTexCoord").outputs["Object"],
        tex.inputs["Vector"],
    )
    if colors:
        m = new("ShaderNodeValToRGB")
        e = m.color_ramp.elements
        for i, col in enumerate(colors):
            if i >= 2:
                e.new(0.9)
            e[i].position = 0.21 + i * 0.56 / (len(colors) - 1)
            e[i].color = (*col, 1)
        link(tex.outputs["Fac"], m.inputs["Fac"])
        link(m.outputs[0], b.inputs["Base Color"])
    if depth:
        n = new("ShaderNodeBump")
        n.inputs["Distance"].default_value = depth
        n.inputs["Strength"].default_value = strength
        link(tex.outputs["Fac"], n.inputs["Height"])
        link(n.outputs[0], b.inputs["Normal"])
    return mat


def marker(x, y, d):
    """World point at a 2048 x 1152 screen position."""
    c = bpy.context.scene.camera
    lens = c.data
    ray = Vector(
        (
            ((x - 1024) / 2048 + lens.shift_x) * 36 / lens.lens,
            ((576 - y) / 2048 + lens.shift_y) * 36 / lens.lens,
            -1,
        )
    )
    return c.matrix_world @ (ray * d)


def screen_shift(x, y):
    bpy.context.scene.camera.data.shift_x -= x / 2048
    bpy.context.scene.camera.data.shift_y += y / 2048
    bpy.context.view_layer.update()


def locate(q, tx, ty):
    x, y = lib.screen(np.asarray([q]))[0, :2]
    screen_shift(tx - x, ty - y)


def glints(count, depth, range_x, range_y, rad, color, k, rng):
    xyz = [marker(rng.uniform(*range_x), rng.uniform(*range_y), rng.uniform(*depth)) for j in range(count)]
    return lib.grains(
        "Distant light",
        xyz,
        rng.uniform(*rad, count),
        0.15 + 0.85 * rng.random(count) ** 2,
        lib.glowmat(color, k, rough=0.33),
    )


def artwork(path, base=0.55, emit=0.44, rough=0.61, matname="Print", bump=0.0, loaded=None):
    m, b, t = lib._mat(matname)
    b.inputs["Roughness"].default_value = rough
    im = loaded or bpy.data.images.load(str(path), check_existing=True)
    tex = t.nodes.new("ShaderNodeTexImage")
    tex.image = im
    tex.extension = "EXTEND"

    def rgbmul(amt):
        n = t.nodes.new("ShaderNodeVectorMath")
        n.operation = "SCALE"
        n.inputs["Scale"].default_value = amt
        t.links.new(tex.outputs["Color"], n.inputs[0])
        return n.outputs["Vector"]

    if base:
        t.links.new(rgbmul(base), b.inputs["Base Color"])
    else:
        b.inputs["Base Color"].default_value = (0, 0, 0, 1)
        b.inputs["Specular IOR Level"].default_value = 0.0
    if emit:
        t.links.new(tex.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = emit
    if bump:
        noise(m, 75, bump, 0.23, detail=3)
    return m


def texture(z, uv):
    d = z.data
    l = d.uv_layers.new(name="Artwork")
    idx = np.empty(len(d.loops), "i")
    d.loops.foreach_get("vertex_index", idx)
    l.data.foreach_set("uv", np.asarray(uv, "f").reshape(-1, 2)[idx].ravel())
    d.update()


def veneer(root, loc, w, h, m):
    x, y, z = loc
    a = obj(
        "Veneer",
        [
            (x - w * 0.5, y, z - h * 0.5),
            (x + w * 0.5, y, z - h * 0.5),
            (x + w * 0.5, y, z + h * 0.5),
            (x - w * 0.5, y, z + h * 0.5),
        ],
        [(0, 1, 2, 3)],
        m,
        (0, 0, 0),
        root,
    )
    texture(a, [(0, 0), (1, 0), (1, 1), (0, 1)])
    return a


def backplate(name, mat, u, v, pixels, depth):
    # Distant matte in the camera frustum, outside the practical set.
    bpy.context.scene.camera.data.clip_end = max(bpy.context.scene.camera.data.clip_end, depth * 2)
    xyz = [[tuple(marker(x, y, depth)) for x in (-3, 2051)] for y in pixels]
    z = patch(name, xyz, mat, smooth=False)
    texture(z, [[(u[0], y), (u[1], y)] for y in v])
    z.visible_shadow = False
    z.visible_diffuse = False
    z.visible_glossy = False
    return z


faces = ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (0, 3, 2, 1))


def group(name, loc, rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    o.location = loc
    o.rotation_euler = rot
    return o


def obj(name, verts, faces, mat, loc, parent=None, r=0, rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    mesh.materials.append(mat)
    if parent:
        o.parent = parent
    o.location = loc
    o.rotation_euler = rot
    if r:
        bevel = o.modifiers.new("Milled edges", "BEVEL")
        bevel.width = r
        bevel.segments = 4 if r > 0.018 else 2
        bevel.harden_normals = True
        o.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    return o


def block(p, loc, dims, mat, r=0, rot=(0, 0, 0)):
    x, y, z = (d * 0.5 for d in dims)
    v = [(i * x, j * y, k * z) for k in (-1, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return obj("Cabinet", v, faces, mat, loc, p, r, rot)


def collar(p, loc, dims, gauge, mat, r=0):
    x, y, z = (d * 0.5 for d in dims)
    gx, gy = (gauge, gauge) if type(gauge) != tuple else gauge
    v = [
        (i * X, j * Y, k * z)
        for X, Y in ((x, y), (x - gx, y - gy))
        for k in (-1, 1)
        for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))
    ]
    F = []
    for i in range(4):
        j = (i + 1) % 4
        F.extend(
            [
                (i, j, j + 4, i + 4),
                (i + 8, i + 12, j + 12, j + 8),
                (i + 4, j + 4, j + 12, i + 12),
                (i, i + 8, j + 8, j),
            ]
        )
    return obj("Bezel", v, F, mat, loc, p, r)


def pin(p, loc, r, h, mat, front=False):
    n = 24
    v = [(r * cos(i * 2 * pi / n), r * sin(i * 2 * pi / n), h * k) for k in (-0.5, 0.5) for i in range(n)]
    F = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    F.extend([tuple(reversed(range(n))), tuple(range(n, 2 * n))])
    return obj("Rivet", v, F, mat, loc, p, min(h * 0.25, r * 0.20), (pi / 2 if front else 0, 0, 0))


def rail(name, pts, radius, mat, parent=None):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = radius
    c.bevel_resolution = 3
    c.use_fill_caps = True
    spl = c.splines.new("POLY")
    spl.points.add(len(pts) - 1)
    spl.points.foreach_set("co", np.c_[pts, np.ones(len(pts))].astype("f").ravel())
    o = bpy.data.objects.new(name, c)
    if parent:
        o.parent = parent
    bpy.context.scene.collection.objects.link(o)
    c.materials.append(mat)
    return o


def lights(target, locations, objects):
    # The unit keeps the original portrait lighting. Only the new metalwork sees the long softboxes.
    c = bpy.data.collections.new("Local lights")
    for o in objects:
        if o.type in ("MESH", "CURVE"):
            c.objects.link(o)
    for pos, size, height, power, col in locations:
        l = lib.light("Strip softbox", pos, target, size, power, col)
        l.data.shape = "RECTANGLE"
        l.data.size_y = height
        l.light_linking.receiver_collection = c
