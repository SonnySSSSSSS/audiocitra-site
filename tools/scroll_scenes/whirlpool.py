"""Lahari. Displaced crests and their foam share a water surface."""

from math import pi
import bpy
import numpy as np
import scene_lib as lib


def whirlpool(src):
    S = src["S"]
    # Keep the original moon, cabinet, reflection material and camera.
    # Concentrate the new mesh resolution at the swirl. All surface coordinates
    # and flecks use a common height field so a crest occludes what lies behind it.
    old = src["sea"]
    old.o.hide_render = True
    src["CAM"][11] = (-8, 30, 36, (1140, 122, 1700, 607), 0.9)
    f = 198
    clock = 48
    cx, cy = -0.80, -5.89
    rng = np.random.default_rng(908)

    def spindrift(x, y):
        dx, dy = x - cx, y - cy
        r = np.hypot(dx, dy) + 0.0001
        theta = np.arctan2(dy, dx)
        base = src["height"](x, y, f, 0.68)
        scuff = (
            0.52 * np.sin(2.6 * x - 1.9 * y)
            + 0.28 * np.sin(4.3 * y + 3.6 * x)
            + 0.18 * np.sin(8.1 * x - 5.7 * y)
            + 0.13 * np.sin(12.6 * y + 7.9 * x)
        )
        wav = (
            theta
            - 0.046 * f
            - 0.457 * r
            - 0.078 * np.sin(r * 0.85 + theta * 2)
            - 0.014 * scuff
            - 0.051 * np.sin(3 * theta + 0.45 * r)
            - 0.025 * np.cos(5 * theta + 0.3 * r)
        )
        q = 9 * wav + 0.22 * np.sin(3 * r + theta * 4) + 0.09 * scuff
        # Nine folding arms within a slower depression. Break their ends unevenly.
        fade = np.clip((5.66 + 0.62 * np.cos(theta * 4 + 0.1 * r) + 0.31 * scuff - r) / 2.25, 0.0, 1.0) ** 1.25
        core = np.exp(-((r / 1.15) ** 2))
        strength = (
            fade
            * (1 - np.exp(-((r / 0.94) ** 2)))
            * (0.79 + 0.20 * np.sin(3 * theta - r) + 0.14 * np.cos(4 * theta + 0.9 * r))
        )
        crest = (0.5 + 0.5 * np.cos(q)) ** 3
        shoulder = (0.5 + 0.5 * np.cos(q - 1.47)) ** 2
        eddy = np.sin((r - 0.4) * 10.2 - 3 * theta + 0.24 * scuff) * np.exp(-(((r - 1.65) / 1.45) ** 2))
        z = base + (0.198 * crest - 0.085 * shoulder + 0.028 * scuff) * strength - 0.47 * core + 0.035 * eddy
        edge = (0.5 + 0.5 * np.cos(q + 0.13 * scuff)) ** 10
        cap = np.clip(0.5 + 0.48 * scuff + 0.25 * np.cos(r * 1.83 + theta), 0.035, 1.1)
        foam = (0.38 + 0.75 * cap) * edge * strength
        # A pressure front moves from the fringe towards the centre.
        # Swell and the cabinet reflection remain visible through the trough.
        rise = np.clip((clock + 3.75 * r - 20.0 - 0.85 * scuff) / 15.0, 0.0, 1.0)
        gain = rise * rise * (3.0 - 2.0 * rise)

        def falloff(x):
            return x * gain

        z = base + (z - base) * gain
        return z, falloff(foam), falloff(strength), crest, falloff(core), scuff, shoulder, falloff(eddy)

    xx, yy = src["X"][0], src["Y"][:, 0]

    def merge(grid, low, high):
        return np.r_[grid[grid < low - 0.012], np.arange(low, high, 0.041), grid[grid >= high]].astype("f")

    X, Y = np.meshgrid(merge(xx, -8.0, 7.2), merge(yy, -15.3, 1.0))
    sea = lib.surface("Swirl", X, Y, src["height"](X, Y, 198, 0.68), src["wm"])
    tint = np.array((0.075, 0.80, 0.68), "f")
    pearl = np.array((0.54, 0.93, 0.95), "f")
    # Exclude the studio light rectangles from the mirrored sea just as the base scene does.
    for coll in bpy.data.collections:
        if any(x == old.o for x in coll.objects):
            if coll == S.collection:
                continue
            if any(o.type == "LIGHT" and o.light_linking.receiver_collection == coll for o in S.objects):
                coll.objects.link(sea.o)
                coll.collection_objects[-1].light_linking.link_state = "EXCLUDE"

    n = 95000
    az = rng.uniform(-pi, pi, n)
    radial = 5.74 * rng.random(n) ** 0.63
    velocity = rng.uniform(0.78, 1.12, n)
    salt = rng.uniform(0.48, 1.13, n)
    size = 0.003 + 0.013 * rng.power(2.0, n)
    floor = rng.exponential(0.017, n)
    col = lib.glowmat((0.56, 0.97, 0.88), 1.34, (0.02, 0.05, 0.04), 0.18)
    flecks = lib.grains("Lace", np.zeros((n, 3)), size, 0.0, col)
    src.update(X=X, Y=Y, sea=sea)

    def pose(frame):
        nonlocal clock, f
        # The camera arrives just before the crest; the spiral unwinds into
        # the existing feedback path as the camera starts moving away.
        t = frame - 18
        g = 10 + min(t / 24, 1) + max(0, (t - 52) / 26)
        clock = t
        f = 180 + 0.375 * t if t <= 48 else 198 + 0.60 * (t - 48)
        src["world"](g, f)
        gain = lib.seg(t, 0, 21) * (1 - lib.seg(t, 52, 76))
        flow = np.empty((*X.shape, 3), "f")
        sea.d.vertices.foreach_get("co", flow.ravel())
        lights = np.empty_like(flow)
        sea.d.attributes["em"].data.foreach_get("vector", lights.ravel())
        z, foam, wt, crest, core, grit, fall, eddy = spindrift(X, Y)
        e = (0.0018 + 0.184 * wt * crest + 0.009 * core + 0.035 * wt + 0.034 * eddy**2)[..., None] * tint
        e += 0.32 * foam[..., None] * pearl
        e2 = (0.0008 + 0.018 * wt * crest + 0.021 * wt * (1 - fall) + 0.065 * foam)[..., None] * tint
        sea.move(lib.mix(flow[..., 2], z, gain))
        e = lib.mix(lights, e, gain)
        e2 *= gain
        lib._attr(sea.d, "em", "FLOAT_VECTOR", e)
        lib._attr(sea.d, "em2", "FLOAT_VECTOR", e2)
        sea.d.update()
        r = radial * np.exp(-(t - 48) * 0.0021 * velocity)
        angle = az + 0.046 * (f - 198) * velocity + 0.457 * (r - radial)
        x = cx + r * np.cos(angle)
        y = cy + r * np.sin(angle)
        h, white, *_ = spindrift(x, y)
        a = gain * np.clip((white * salt - 0.122) * 7.2, 0.0, 1.0)
        flecks.move(np.c_[x, y, h + floor * a], size * a, white * (1.2 * salt + 0.17))

    return pose
