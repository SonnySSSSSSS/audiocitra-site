from math import sin, pi, radians
import numpy as np
import scene_lib as lib
from geometry import group, block, lights, patch, noise

tween = lib.seg


def draw(src, ch, f):
    S = src["S"]
    initial = set(S.objects)
    keys = ch in ("grit", "beta")
    assert keys or ch in ("filters", "drummer")
    if ch == "filters" and f <= 44:
        patterns(src, f)
        return
    # The camera and uncovered sand on either side of the insert are the
    # original authored poses, including the dome and its moving shutters.
    if ch == "grit":
        source = min(f, 31)
        strength = tween(f, 18, 31)
        time = max(0, f - 31)
    elif ch == "filters":
        source = min(31, 15 + (f - 44))
        strength = tween(f, 50, 62)
        time = f - 60
    else:
        source = f
        strength = 1 - tween(f, 0, 11)
        time = 31 if keys else 54
    rng = np.random.default_rng(4455)
    C = src["SPEC"]
    F = src["ground_state"]()
    src["bank"](F, None, 0.41)
    if not keys:
        src["dunes"](F, 0.28)
    # Shift up by a little, then build on the true sand plane by unprojecting
    # the intended resting points. Each formation has its own world scale.
    cam = src["camstate"](-5 if keys else -8, 27 if keys else 14, 53 if keys else 51, (1178, 150, 1642, 485))
    if not keys:
        field(src)
    focus = src["ray"](1410, 803 if not keys else 822, 0.13)
    k0 = src["pxs"](1, focus)
    print("FLOOR", focus, k0, "Unit", lib.screen(src["PANEL4"]), flush=True)
    xx, yy = src["X"], src["Y"]
    src["level"](
        F,
        src["smooth"](
            1.36, 0.77, np.hypot((xx - focus[0]) / (k0 * 615), (yy - focus[1]) / (k0 * (540 if keys else 395)))
        ),
        0.09,
    )
    # Darken loose sand just around the sculptures so the fine, lit edges separate.
    F[1] *= (
        1
        - (0.47 if not keys else 0.24)
        * np.exp(-(((xx - focus[0]) / (k0 * 513)) ** 2) - ((yy - focus[1]) / (k0 * 395)) ** 2)
    )[..., None]
    # The original frame() now interpolates to our relief and away from it.
    state = src["ST"][14 if keys else 6]
    state.cam = cam
    state.F = F
    state.air = lambda gf: []
    groups = []
    a0 = lib.colourmat(0.66, 0.078)

    def support(x, y, angle=0):
        home = src["ray"](x, y, 0.108)
        z = group("Sand", home, (0, 0, radians((-5 if keys else -8) + angle)))
        q = src["pxs"](1, home)
        z.scale = (q, q, q)
        groups.append(z)
        return z

    def crumbs(p, v, r, c, name="Sediment"):
        g = lib.grains(
            name,
            np.asarray(v),
            r,
            1,
            a0,
            col=np.clip(np.asarray(c) * rng.lognormal(-0.17, 0.51, (len(v), 1)), 0.0008, 0.96),
        )
        g.o.parent = p
        return g

    def colored(p, name, V, col, h=0, circ=False):
        m = noise(lib.colourmat(0.65, 0.021), 0.48, 1.12, 0.68, detail=3)
        z = patch(name, V, m, p, circ=circ)
        rgba = np.zeros(V.shape[:2] + (4,), "f")
        rgba[:, :, :3] = col
        rgba[:, :, 3] = 1.0
        lib._attr(z.data, "col", "FLOAT_COLOR", rgba)
        flat = V.reshape(-1, 3)
        if h:
            pts = rng.integers(0, len(flat), h)
            xyz = flat[pts] + rng.normal(0, 0.95, (h, 3))
            crumbs(p, xyz, rng.uniform(0.38, 0.94, h), rgba.reshape(-1, 4)[pts, :3])
        return z

    def dune(p, x, y, w, d, col, num=5200):
        ang = rng.uniform(0, pi * 2, num)
        r = np.clip(rng.gamma(1.4, 0.47, num), 0.02, 2)
        z = np.c_[
            x + r * w * np.cos(ang),
            y + r * d * np.sin(ang),
            np.maximum(0, (1.1 - r) * rng.gamma(2, 3.0, num)) + rng.random(num) * 2.2,
        ]
        crumbs(p, z, rng.uniform(0.49, 1.73, num), col)

    if not keys:
        # Two wind-cut profiles. Curved windward slopes and striations carry
        # across the front faces. A few grains spill over the sharp crests.
        for saw in [False, True]:
            g = support(1407 if saw else 1147, 829 if saw else 787, -1 if saw else 10)
            w, d, n = (258, 81, 4) if saw else (218, 84, 6)

            def height(x):
                u = np.clip((x / w + 0.5) * n, 0, n - 1e-4)
                i = np.floor(u)
                if saw:
                    t = u - i
                    return (
                        9
                        + (156 + 8 * np.sin(2 * i))
                        * (0.06 + np.minimum(t / 0.906, (1 - t) / 0.094) * 0.94) ** 1.16
                    )
                return 33 * (1 + i) + 5 + 33 * np.clip((u - i - 0.91) / 0.09, 0, 1) * (i < n - 1)

            W = np.linspace(-w / 2, w / 2, 337)
            j = np.linspace(0, 1, 126)
            u, t = np.meshgrid(W, j)
            H = height(u)
            edge = 0.23 if saw else 0.27
            zr = np.clip(np.minimum(t / edge, (1 - t) / edge), 0, 1)
            a = 0.5 - 0.5 * np.cos(3.14159 * zr)
            y = np.clip((t - edge) / (1 - 2 * edge), 0, 1)
            # Closely sample near-vertical slip faces as well as the treads.
            y += np.where(t < edge, (t - edge) * 0.23, np.where(t > 1 - edge, (t - 1 + edge) * 0.28, 0))
            z = H * (1 - (0.125 if saw else 0.041) * np.abs(2 * y - 1) ** 2) * a
            z += a * (1.6 * np.sin(u * 0.114 + y * 2) + 0.9 * np.sin(19 * y + u * 0.027)) - 0.65
            taper = 1 + (1 - a) * (0.019 + 0.03 * np.abs(u / w) ** 2)
            x = u * taper + 1.55 * np.sin(z * 0.078 + t * 3) + 0.64 * np.cos(z * 0.3 + u * 0.055)
            y = d * (y - 0.5) * (1 + (0.44 if saw else 0.35) * (1 - a)) + 0.86 * np.cos(z * 0.19 + u * 0.06)
            y += np.sign(y) * (1.4 * np.sin(z * 0.31 + u * 0.04) + 2 * np.cos(z * 0.117 + u * 0.03))
            c = src["spec"]((0.32 + 0.216 * z / 166) if saw else (0.187 + 0.224 * (u / w + 0.5) + 0.105 * z / 203))
            band = (
                0.88
                + 0.085 * np.sin(0.405 * z + 0.048 * u)
                + 0.21 * np.cos(0.17 * z + 0.029 * u)
                + 0.088 * np.sin(0.78 * z + u * 0.032)
            )
            c *= band[:, :, None]
            V = np.stack((x, y, z), -1) + rng.normal(0, 0.71, (*x.shape, 3))
            colored(g, "Serrate" if saw else "Terrace", V, c, 24600)
            # Carve each end as a sloping sand bank.
            for side in (0, -1):
                rim = V[:, side]
                b = np.linspace(0, 1, 42)[:, None, None]
                low = rim.copy()
                low[:, 0] += (-1 if side == 0 else 1) * (16 if saw else 13)
                low[:, 2] = -2
                Q = rim[None] + b * (low - rim)[None]
                Q[:, :, 0] += (0.4 + 1.65 * np.sin(Q[:, :, 2] * 0.18 + Q[:, :, 1] * 0.025)) * b[
                    :, :, 0
                ] + rng.normal(0, 0.63, Q.shape[:2])
                colored(
                    g,
                    "Slip face",
                    Q,
                    np.broadcast_to(c[:, side], Q.shape) * (0.66 + 0.18 * np.cos(Q[:, :, 2:3] * 0.34)),
                    2200,
                )
            dune(g, 0, -d * 0.51, w * 0.47, d * 0.34, C[2] if saw else C[1], 9000)
            dune(g, w * 0.47, 0, w * 0.19, d * 0.41, C[3] if saw else C[2])
        # A helical sand column, with the three colours winding over its curved
        # lip into the top. Disturb the silhouette without obscuring the spiral.
        g = support(1678, 791, angle=1.9 * (time - 54))
        th, a = np.meshgrid(np.linspace(0, 2 * pi, 233, endpoint=False), np.linspace(0, 1, 207))
        t = np.minimum(a / 0.89, 1.0)
        cap = np.maximum((a - 0.89) / 0.11, 0.0)
        h = 256
        phase = th + 2 * pi * 1.65 * t + cap * 2.27
        r = (1 - cap) * (
            72
            + 18 * np.exp(-t * 19)
            - 7 * np.sin(t * pi)
            + 2.5 * np.cos(phase * 3 + 0.62)
            + 2.5 * np.sin(th * 2 + t * 7)
            + 0.9 * np.cos(th * 9 - 2 * pi * t)
        )
        z = h * t + cap * 6 + 3 * np.sin(phase + 0.8) * (1 - cap) + 0.7 * np.sin(phase * 8) * (1 - cap)
        V = np.stack([r * np.cos(th), r * np.sin(th), z], -1)
        V += rng.normal(0, 0.8, V.shape)
        palette = np.array([(0.55, 0.039, 0.014), (0.044, 0.134, 0.48), (0.72, 0.6, 0.41)])
        idx = ((phase / (2 * pi) * 3 + 0.72 + rng.normal(0, 0.018, t.shape)) % 3).astype(int)
        color = palette[idx] * (0.89 + 0.05 * np.sin(z * 0.4) + 0.12 * np.cos(phase * 3))[..., None]
        colored(g, "Shepard", V, color, 37700, circ=True)
        dune(g, 0, 0, 96, 101, C[2], 11000)
        n = 4500
        i = rng.integers(0, t.size, n)
        spray = V.reshape(-1, 3)[i].copy()
        spray[:, :2] *= 1 + rng.gamma(1, 0.105, (n, 1))
        spray[:, 2] += rng.uniform(-4, 8, n)
        crumbs(g, spray, rng.uniform(0.39, 1.11, n), color.reshape(-1, 3)[i])
    else:
        g = support(1410, 745, 0)
        w = 65
        depth = 510
        white = (0.66, 0.53, 0.35)
        ebony = (0.018, 0.006, 0.006)
        bmat = noise(
            lib.matte(ebony, 0.43, 0.06),
            0.56,
            1.4,
            0.62,
            [(0.004, 0.001, 0.001), (0.018, 0.007, 0.005), (0.048, 0.029, 0.018)],
        )
        press = src["PRESS"]
        selected = [C[2], C[3], C[4]]
        for i in range(10):
            u = (i - 4.5) * w
            active = i in press
            q = press.index(i) if active else 0
            travel = tween(time, 1 + 5 * q, 6 + 5 * q) if active else 0
            color = np.array(white) * (1 - travel) + selected[q] * travel
            H = 56.0
            # A back pivot holds the tail in place while the key dips.
            pivot = group("Key axis", (0, depth * 0.5, H), (travel * 0.056, 0, 0), g)
            key = group("Ivory", (0, -depth * 0.5, -H), parent=pivot)
            m = noise(
                lib.matte(tuple(color), 0.61),
                0.51,
                1.87,
                0.73,
                [tuple(color * 0.27), tuple(color * 0.99), tuple(color * 1.16)],
            )
            block(key, (u, 0, H / 2 - 2), (w - 3.2, depth, H + 4), m, 4.0)
            p = rng.uniform(-1, 1, (4450, 3))
            p = p * [(w - 3) * 0.5, depth / 2, 1] + [u, 0, H]
            crumbs(key, p, rng.uniform(0.57, 1.29, len(p)), color)
            p = np.c_[
                rng.uniform(u - w * 0.5 + 1, u + w * 0.5 - 1, 1170),
                -depth / 2 + rng.normal(0, 1.3, 1170),
                rng.uniform(0, H, 1170),
            ]
            crumbs(key, p, rng.uniform(0.48, 1.23, len(p)), color * 0.75)
            dune(g, u, -depth / 2, 29, 31, color, 920)
            if active:
                # Ballistic sprays. Only the three lowered naturals throw grains.
                q = press.index(i)
                j = 4900
                a = rng.uniform(0, 2 * pi, j)
                emit = tween(time, 6 + 5 * q, 14 + 5 * q) * strength
                t = (rng.random(j) + (time - 31) * 0.058) % 1.0
                v = rng.beta(3.4, 1.72, j)
                r = (rng.gamma(1.0, 2.9, j) + t * rng.gamma(2.2, 12, j)) * v
                z = H - (depth * 0.5 + 141) * sin(travel * 0.056) + 4 * t * (1 - t) * v * [149, 184, 162][q] * emit
                spray = np.c_[u + r * np.cos(a), -141 + r * np.sin(a), z]
                graincolor = (
                    color * (0.82 + 0.29 * v[:, None])
                    + np.array([0.54, 0.312, 0.109]) * (np.maximum(z - H, 0) / 177)[:, None]
                )
                e = lib.grains(
                    "Key fountain",
                    spray,
                    rng.uniform(0.62, 1.88, j) * emit * (1.02 - 0.31 * t),
                    1,
                    lib.colourmat(0.49, 0.48),
                    col=graincolor,
                )
                e.o.parent = g
                e.o.hide_render = bool(emit < 0.0001)
        for i in (1, 2, 4, 5, 6, 8, 9):
            u = (i - 5) * w
            block(g, (u, 85, 73), (37, 286, 97), bmat, 5.3)
            p = np.c_[
                rng.uniform(u - 17.2, u + 17.2, 2410), rng.uniform(-55, 223, 2410), 121 + rng.normal(0, 0.8, 2410)
            ]
            crumbs(g, p, rng.uniform(0.51, 1.14, len(p)), [0.05, 0.024, 0.016])
            p = np.c_[
                rng.uniform(u - 16, u + 16, 940), -58 + rng.uniform(-1.1, 1.1, 940), rng.uniform(53, 119, 940)
            ]
            crumbs(g, p, rng.uniform(0.45, 1.2, len(p)), ebony)
    fills = [
        (tuple(focus + [-10.0, -11.0, 14.0]), 6, 9, 1720, (1.0, 0.81, 0.55)),
        (tuple(focus + [5.0, 14.0, 12.0]), 7, 3.5, 2130, (1.0, 0.58, 0.25)),
        (tuple(focus + [12.0, -12.0, 8.0]), 7, 4.6, 700, (0.63, 0.7, 1)),
    ]
    articles = set(S.objects) - initial
    if not keys:
        fills = [(p, w, d, energy * 2.65, col) for p, w, d, energy, col in fills]
    lights(tuple(focus), fills, articles)
    for i, root in enumerate(groups):
        rise = strength if keys or ch != "filters" else tween(f, 49 + 2.1 * i, 61 + 2.1 * i)
        root.scale.z *= 0.02 + 0.98 * rise
        root.delta_location.z = -0.55 * (1 - rise)
        if rise < 0.01:
            for child in root.children_recursive:
                child.hide_render = True
    src["frame"](ch, source)
    if ch == "filters" and 60 <= f <= 114:
        # Track the three summits in sequence, moving the physical eye in
        # over the bed before returning to the wide shot.
        c = cam.copy()
        p = cam["p"]
        visits = [(1147, 67), (1407, 83), (1678, 99)]
        for i, (x, when) in enumerate(visits):
            weight = tween(f, max(60, when - 12), when) * (1 - tween(f, when, when + 14))
            c["p"] = c["p"] + 0.265 * weight * (np.array(groups[i].location) - p)
            c["sx"] += weight * (x - 1410) * 0.65 / 2048
            c["sy"] -= weight * 0.064
        src["setcam"](c)


def field(src):
    # Give all twenty-two patterns air around them, including the front row.
    s = src["ST"][5]
    s.cam = s.cam.copy()
    s.cam["sy"] -= 0.026
    s.cam["lens"] *= 0.935
    return s


def patterns(src, f):
    s = field(src)
    src["setcam"](s.cam)
    # Use rays from the unshifted production lens for cell centres.
    source = s.cam.copy()
    source["sy"] += 0.026
    source["lens"] /= 0.935
    src["setcam"](source)
    seq = ((6, 20), (13, 29), (20, 38))
    for k, when in seq:
        weight = tween(f, when - 6, when) * (1 - tween(f, when, when + 6))
        if weight < 0.002:
            continue
        x, y = src["CELLS"][k]
        a = src["ray"](x, y)
        radius = src["pxs"](62, a)
        u, v = (src["X"] - a[0]) / radius, (src["Y"] - a[1]) / radius
        r = np.hypot(u, v)
        w = weight * src["smooth"](1.18, 0.74, r)
        profile = src["pattern"](k, u, v)
        h = radius * w * (0.43 + 0.39 * (profile + 1) + 0.29 * np.maximum(0, 1 - r))
        s.F[0] += h
        s.F[1] *= 1 + 0.31 * w[..., None]
        src["light"](
            "Raking light", tuple(a + [-2.8, -0.83, 2.74]), tuple(a), 1.6, 285 * weight, (1.0, 0.71, 0.32)
        )
        # Grains tumble out of the lit ridges, landing locally as each peak
        # recedes. Sample the production bed so their feet and shadows agree.
        rng = np.random.default_rng(658 + k)
        n = 7200
        t = (rng.random(n) + (f - when) * 0.088) % 1
        th = rng.uniform(0, 2 * pi, n)
        rad = radius * (rng.uniform(0.36, 0.89, n) + 0.33 * t)
        p = a[:2] + np.c_[rad * np.cos(th), rad * np.sin(th)]
        xg = src["X"][0, :]
        yg = src["Y"][:, 0]
        iz = np.searchsorted(yg, p[:, 1])
        ix = np.searchsorted(xg, p[:, 0])
        z = s.F[0][iz, ix] + weight * (0.075 + 1.04 * rng.uniform(0.02, 1, n) * t * (1 - t))
        lib.grains(
            "Spindrift",
            np.c_[p, z],
            rng.uniform(0.014, 0.038, n) * weight,
            1.0,
            lib.colourmat(0.51, 0.29),
            col=s.F[1][iz, ix],
        )
    src["frame"]("filters", min(f, 15))
