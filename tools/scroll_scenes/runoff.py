"""Uṣma. Rain impacts and a low-band current in the existing gate scene."""

from math import cos, sin, pi
import numpy as np


def impacts(src, lib):
    # A spout has a finite lifetime. Follow each drop from its own launch to
    # the surface; trail the large drops by a short, narrowing liquid thread.
    Z = src["WZ"]
    sky = lib.glowmat((0.48, 0.70, 1.0), 0.66, (0.056, 0.113, 0.172), 0.18)
    jets = lib.glowmat((0.47, 0.69, 0.89), 0.49, (0.072, 0.094, 0.115), 0.13)
    rng = np.random.default_rng(678)
    shots = []
    src["cam_fam"](0.6)
    for k, (x, y, hit, peak) in enumerate(((1124, 502, 26, 113), (1571, 492, 32, 82), (1732, 574, 39, 139))):
        at = src["ray"](x, y)
        unit = lib.screen(np.array([at]))[0, 2] * 36 / (40 * 2048)
        count = 378
        phi = rng.uniform(0, 2 * pi, count)
        dir = np.c_[np.cos(phi), np.sin(phi)]
        h = rng.uniform(0.3, 1.0, count) ** 1.6 * peak
        span = rng.uniform(5, 56, count)
        start = hit + rng.normal(0.22, 1.18, count)
        life = 2.1 + 6.6 * np.sqrt(h / peak)
        foot = at[:2] + unit * (dir * rng.uniform(3.0, 22.0, (count, 1)) + rng.normal(0, 13, (count, 2)))
        rr = rng.uniform(0.5, 1.96, count) * unit
        threads = lib.strands("Spritz", np.zeros((count, 8, 3)), 0.01, 1.0, jets)
        beads = lib.grains("Droplets", np.zeros((count, 3)), 0.01, 1.0, sky)
        shots.append((at, hit, unit, dir, h, span, start, life, foot, rr, threads, beads))

    def pose(f):
        src["family"](f)
        src["patches"](f, False)
        X, Y = src["X"], src["Y"]
        height = np.zeros(X.shape, "f")
        em = np.zeros(X.shape + (3,), "f")
        for at, hit, unit, dir, h, span, start, life, foot, rr, thread, dots in shots:
            age = (f - start) / life
            on = np.clip(np.minimum(age, 1 - age) * 8, 0, 1)
            glow = (0.42 + 1.09 * (h / 90) ** 0.7) * on
            t = np.linspace(0.0, 1.0, 8)
            paths = np.clip(age[:, None] - (0.45 - 0.27 * t[None, :]) * (0.82 + rr[:, None] / unit * 0.20), 0, 1)

            def projectile(a):
                xyz = np.empty(a.shape + (3,), "f")
                xyz[..., :2] = foot[:, None, :] + unit * (dir * span[:, None])[:, None, :] * a[..., None]
                xyz[..., 2] = Z + 4 * unit * h[:, None] * a * (1 - a)
                return xyz

            tail = np.clip(1.36 - 2.62 * age, 0, 1) * on * rr
            thread.move(projectile(paths), radius=tail[:, None] * np.linspace(1.78, 0.15, 8), glow=glow[:, None])
            dots.move(projectile(np.clip(age[:, None], 0, 1))[:, 0], radius=rr * on, glow=glow)
            thread.o.hide_render = bool(tail.max() == 0)
            dots.o.hide_render = bool(on.max() == 0)
            dt = f - hit
            dx, dy = (X - at[0]) / unit, (Y - at[1]) / unit
            r = np.hypot(dx, dy)
            a = np.arctan2(dy, dx)
            for j in range(3):
                distance = 8 + (dt - j * 2.47) * 6.77
                power = lib.seg(distance, -1, 20) * (1 - lib.seg(distance, 49, 138))
                wave = np.exp(
                    -(((r - distance - 2.1 * np.sin(a * 6.0 + j) + 1.08 * np.cos(a * 13)) / (4.44 + 0.8 * j)) ** 2)
                )
                height += unit * 7.5 * power * wave
                em += (power * wave * (0.036 + 0.121 * np.sin(a * 8.1 - dt * 0.31) ** 6))[..., None] * [
                    0.4,
                    0.81,
                    1.0,
                ]
        src["setsea"](f, extraZ=height, extraE=em)

    return pose


def current(src, lib):
    gate = src["CL"]
    Z = src["WZ"]
    centre = gate.pos.copy()
    centre[2] = Z
    along = np.array((-sin(gate.yaw), cos(gate.yaw), 0))
    across = np.array((cos(gate.yaw), sin(gate.yaw), 0))
    cur = src["cur"]
    u = src["CQ"] * 1.29
    s = src["CS"]

    # The low-frequency component runs underneath the gate. The main body
    # rises into the amber spillway. Texture travels with both currents.
    def pose(f):
        travel = lib.seg(f, 0, 36)
        src["world"](f, row=True, clean_on=True, rain_a=0.37, drive=66, bump=0.049, bright=0.81)
        theta = (18.2 + 1.3 * travel) * pi / 180
        forward = np.array([-sin(theta), cos(theta), 0])
        p = centre - forward * (109 - 9 * travel) + [0, 0, 22.8]
        target = centre + [0, 0, 4.76]
        src["look"](tuple(p), tuple(target), 46, 0.66, 106, shift=(-0.273, -0.002))
        # Diverge upstream, then bend gradually back beneath the fall.
        bend = 1.12 * np.sin(0.17 * s + 0.6) + 0.38 * np.sin(0.33 * s) + np.minimum(s, 0) * 0.22
        P = centre + along * s[..., None] + across * (u + bend)[..., None]
        cur.X, cur.Y = P[..., 0].astype("f"), P[..., 1].astype("f")
        run = f * 1.18
        flow = s - run
        wiggle = 0.16 * np.sin(0.41 * s + 0.72 * np.sin(0.26 * flow)) + 0.11 * np.sin(0.68 * s + 1.7)
        divide = lib.seg(f, 0, 15) * np.exp(-(((s + 4.5) / 14.0) ** 4))
        low = u + 2.02 * divide + wiggle
        high = u - 2.06 * divide + wiggle
        lane = 2.30 - 0.99 * divide
        blue = np.exp(-((low / lane) ** 2)) * np.clip((44 - s) / 33, 0, 1)
        warm = np.exp(-((high / (lane * 0.93)) ** 2)) * np.clip((-s + 1.6) / 3.6, 0, 1) * divide
        blue *= 1 - 0.59 * np.clip((-s - 21) / 13, 0, 1)

        # Irregular lens-like highlights have different lengths. Avoid an
        # intersection of constant-period lengthwise and transverse lines.
        def flecks(g, seed):
            rng = np.random.default_rng(seed)
            result = 0
            for _ in range(7):
                q = rng.uniform(-2.08, 2.0)
                a = rng.uniform(-pi, pi)
                v = (
                    g
                    - q
                    - 0.255 * np.sin(s * 0.68 + a + np.sin(0.23 * flow))
                    - 0.133 * np.cos(flow * 0.59 + 1.6 * q)
                )
                streak = np.exp(-((v / rng.uniform(0.084, 0.27)) ** 2))
                result += (
                    streak
                    * np.maximum(0, np.sin(flow * rng.uniform(0.55, 1.16) + a + 0.65 * np.sin(s * 0.2 + a))) ** 2
                )
            return result

        B = flecks(low, 228)
        H = flecks(high, 204)
        # Water surface and light share the same particle coordinates.
        packet = np.exp(-(((flow + 31.0) / 4.5) ** 2))
        # Break up the broad glow into short, wind-ruffled reflections.
        grain = (
            np.sin(4 * flow + 1.15 * np.sin(u * 4 + 0.4 * s)) * 0.38
            + np.cos(7.2 * flow + 1.4 * u + 0.5 * np.sin(1.9 * s)) * 0.28
        )
        grain += 0.31 * np.sin(6.2 * u + 1.7 * flow + np.sin(s * 0.3 + u))
        shimmer = 0.49 + 0.82 * np.maximum(0.0, grain + 0.27) ** 2
        L = (
            blue
            * (0.28 + 0.12 * np.sin(3 * low + 0.7 * s + 0.2 * flow) + 1.02 * B)
            * shimmer
            * (1.0 + 0.89 * packet)
        )
        R = warm * (0.22 + 0.11 * np.cos(high * 2.0 + 0.42 * flow) + 1.05 * H) * shimmer
        color = L[..., None] * [0.036, 0.31, 0.84] + R[..., None] * [1.07, 0.31, 0.044]
        glints = np.clip((grain + 0.22) * 0.99, 0, 1) ** 8
        color += (glints * (blue + warm) * 0.73)[..., None] * [0.86, 0.92, 1.0]
        wet = np.clip(1.76 * (blue + warm), 0, 1)
        water = Z + 0.031 + (0.186 + 0.083 * np.sin(0.92 * flow + u + np.sin(0.7 * s))) * blue
        water += 0.109 * B * blue + 0.058 * H * warm + 0.25 * warm + 0.75 * warm * np.exp(-(((s + 2) / 2.7) ** 2))
        water += (0.047 * grain + 0.014 * np.sin(4.4 * u + 1.9 * s)) * wet
        cur.move(water)
        lib._attr(cur.d, "al", "FLOAT", wet)
        lib._attr(cur.d, "em", "FLOAT_VECTOR", color)
        cur.d.update()
        if f in (0, 36):
            b = lib.screen(lib.P)
            print("Unit extents", b[:, :2].min(0), b[:, :2].max(0), flush=True)

    return pose


def install(src, lib, chapter):
    return current(src, lib) if chapter == "cleanlow" else impacts(src, lib)
