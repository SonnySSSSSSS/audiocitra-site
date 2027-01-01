"""Tulā's five finishes on the master silk bed, with a single grazing reflection."""

import math

import bpy
from mathutils import Matrix, Vector
import numpy as np
import scene_lib as lib

from stage import TULA
from silk import load_silk, draw


def install(out):
    env = load_silk(out)
    draw(env, "more", 168)
    import plan4 as track

    # Load the archive's four product rigs into the existing Citra room.
    # Bypass its render loop and all of its cache writers.
    folder = TULA / "story/more"
    source = (folder / "film4.py").read_text(encoding="utf8")
    env.update(HERE=str(folder), unit=bpy.data.objects["Tulā"])
    begin = source.index("def bbox(")
    end = source.index("json.dump({k:", begin)
    exec(compile(source[begin:end], "Tulā finishes", "exec"), env)
    rigs = env["UNIT"]
    base = env["unit"]
    kids, hidden, u0 = env["kids"], env["hidden"], env["U0"]
    camera = env["S"].camera
    build = env["build"]
    rate = {"citra": 0.85, "studio": 1.10, "paper": 1.09, "rack": 1.55, "console": 0.79}
    track.SP = 1010 / track.PXW

    def travel(frame):
        v = np.clip((frame - 8) / 40, 0.0, 5.0)
        n = min(4, int(v))
        return n + lib.seg(float(v - n), 0.0, 1.0)

    def settled(frame):
        return 1 - lib.seg(frame, 0, 14)

    def units(frame):
        amount = travel(frame)
        result = []
        for i, name in enumerate(track.NAMES):
            x = i - amount
            if -1.25 < x < 1.34:
                yaw = 21.0 * lib.seg(x, 0, 1) - 9.0 * lib.seg(-x, 0, 1)
                result.append((name, i, x, yaw))
        return result

    track.progress = travel
    track.place = units
    track.w_orig = settled
    track.FIRST = 1
    track.LAST = 236
    # The key has a real source. It travels over the same vertical strip
    # on all five fascias, including the chrome trim on the meter.
    key = lib.light("Silk reflection", (-11, -13, 10), (0, 0, 5), 1.15, 430, (1.0, 0.865, 0.705))
    key.data.shape = "RECTANGLE"
    key.data.size_y = 13.0
    local = bpy.data.collections.new("Finish highlights")
    for o in list(kids) + [o for root, keep, fit in rigs.values() for o in keep]:
        if o.type in ("MESH", "CURVE", "FONT"):
            local.objects.link(o)
    key.light_linking.receiver_collection = local

    def pose(f):
        rest = settled(f)
        factors = rate.copy()
        factors["citra"] = lib.mix(rate["citra"], 1.0, rest)
        sizes = env["SIZE"].copy()
        for n, ratio in factors.items():
            sizes[n] = tuple(d * ratio for d in sizes[n])
            sizes[n + "_h"] *= ratio
        moving = units(f)
        seen = {n: (x, yaw) for n, i, x, yaw in moving}
        for obj, mask in zip(kids, hidden):
            obj.hide_render = mask or "citra" not in seen
        for name, (root, keep, fit) in rigs.items():
            for o in keep:
                o.hide_render = name not in seen
        for name, i, x, yaw in moving:
            middle = Vector((track.CEN + track.D * track.SP * x).tolist())
            place = (
                Matrix.Translation(middle)
                @ Matrix.Rotation(math.radians(yaw), 4, "Z")
                @ Matrix.Scale(factors[name], 4)
            )
            if name == "citra":
                base.matrix_world = place @ Matrix.Translation(-Vector(track.CEN)) @ u0
            else:
                root, keep, fit = rigs[name]
                root.matrix_world = place @ fit
        # Re-solve all 80 strand paths against the new cabinet footprints.
        C, G, R = track.state(f, sizes)
        # Nearest-case distance has a cusp at the midpoint. Round that
        # crest over a few world units so the moving sheet bends continuously.
        # Only lower the silk, preserving the clearance at each footprint.
        pitch = track.SP * track.D[0]
        radius = 3.4
        phase = travel(f)
        for curve in C:
            slot = curve[:, 0] / pitch + phase
            between = (slot > 0) & (slot < len(track.NAMES) - 1)
            near = np.abs(slot - np.rint(slot)) * pitch
            fall = np.maximum(near - pitch / 2 + radius, 0) ** 2 / (2 * radius)
            curve[between, 2] += (1 - rest) * (
                track.lift((near - fall)[between], 6.5) - track.lift(near[between], 6.5)
            )
        # state() has solved the oriented, moving footprints. The Listen
        # master also clips every filament against a fixed box in the middle.
        # Retire that initial collision as the first case settles, otherwise
        # the translating silk steps around an invisible sixth cabinet.
        static_clearance = build.out_box

        def clearance(points):
            if rest <= 0:
                return points
            return (1 - rest) * points + rest * static_clearance(points)

        try:
            build.out_box = clearance
            data = build.frame(119, move=(C, G, R))
        finally:
            build.out_box = static_clearance
        pos = data["pos"]
        field = env["hc"]
        glow = data["glow"].copy()
        for i in range(80):
            if build.kind[i] != 1:
                continue
            a, b = build.RANGE[i]
            pp = pos[a:b].astype(float)
            original = track.shade(env["fabric"]["pos"][a:b], 0.0)
            new = np.ones(len(pp))
            for name, index, x, yaw in moving:
                p = pp - track.D * track.SP * x - track.CEN
                ang = math.radians(yaw)
                co, si = math.cos(ang), math.sin(ang)
                hx, hy = sizes[name]
                dx = np.maximum(0, np.abs(co * p[:, 0] + si * p[:, 1]) - hx * 0.92)
                dy = np.maximum(0, np.abs(co * p[:, 1] - si * p[:, 0]) - hy * 0.86)
                new = np.minimum(new, 1 - 0.90 * np.exp(-(dx * dx + dy * dy) / 1.32))
            glow[a:b] *= rest + (1 - rest) * new / np.maximum(0.15, original)
        for name, kind, values in (
            ("position", "vector", pos),
            ("radius", "value", data["rad"]),
            ("glow", "value", glow),
        ):
            field.attributes[name].data.foreach_set(kind, np.ascontiguousarray(values, "f").ravel())
        field.update_tag()
        camera.data.dof.aperture_fstop = lib.mix(0.178, 0.07835, rest)
        camera.data.shift_y = lib.mix(0.019, 0.0454, rest)
        angle = 2 * math.pi * (f - 8) / 40
        env["aim"](key, (-7.0 - 13 * math.cos(angle), -16.0, 10.8 + 1.4 * math.sin(angle)), (0.0, 1.0, 4.82))
        key.data.energy = (1 - rest) * (342 + 124 * math.sin(angle))
        bpy.context.view_layer.update()
        for n, i, x, yaw in moving:
            if abs(x) < 0.01:
                b = lib.screen(track.box(n, x, yaw, sizes))
                print("Body", n, b[:, :2].min(0), b[:, :2].max(0), flush=True)

    return pose
