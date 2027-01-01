from math import cos, sin, pi
import numpy as np
import scene_lib as lib
from geometry import screen_shift, lights, silk, patch, noise

tween = lib.seg


def lens(src):
    # Install before the original chapter joins so the camera leaves and
    # reaches the same eye and lens used on all three harmonic settings.
    original = src["cam_rings"]

    def fixed(dx=0.0, push=0.0):
        original()
        src["S"].camera.data.lens = 50
        screen_shift(36, -10)

    src["cam_rings"] = fixed


def draw(src, ch, f):
    S = src["S"]
    initial = set(S.objects)
    if ch == "engine":
        # The comparison dissolves into the original wide shot of the gates.
        strength = 1 - tween(f, 14, 21)
        sea_time = lib.mix(14, 0, tween(f, 14, 29)) if f > 14 else f
    elif ch == "home":
        strength = tween(f, 41, 49)
        sea_time = lib.mix(34, 0, tween(f, 34, 49))
        f = f - 49
    elif f > 40:
        strength = 1 - tween(f, 40, 47)
        sea_time = lib.mix(40, 0, tween(f, 40, 55))
    else:
        strength = 1.0
        sea_time = f
    if strength <= 0.002:
        return
    a = tween(f, 3, 17)
    b = tween(f, 23, 37)
    RING = [
        (src["MAIN"], 0.62),
        (src["SEC"], lib.mix(lib.mix(0.36, 1.75, a), 0.55, b)),
        (src["THI"], lib.mix(lib.mix(0.30, 0.60, a), 1.75, b)),
    ]
    for q in src["crown"]:
        q.o.hide_render = True
    seaZ = src["WZ"]
    X, Y = src["X"], src["Y"]
    rise = np.zeros_like(X)
    glowfield = np.zeros(X.shape + (3,), dtype="f")
    if ch == "engine":
        # A regular circular wave and a broken amber crest compare the two
        # responses. The cool one is a travelling slope in the water itself.
        # Keep a strip of unbroken reflection between the two disturbances.
        a = 1.0  # No suspended drop in this shot.
        RING = [(src["EN1"], lib.mix(0.62, 1.16, tween(f, 0, 13)))]
        (x, y), radius = src["EN0"]
        r = np.hypot(X - x, Y - y) / radius
        theta = np.arctan2(Y - y, X - x)
        front = 0.72 + 0.09 * tween(f, 0, 15)
        facets = 0.62 + 0.28 * np.cos(11 * theta + 0.12 * f) + 0.10 * np.cos(27 * theta - 0.20 * f)
        waves = [
            (0, 0.142, 0.077),
            (-0.28, 0.068, 0.068),
            (-0.54, 0.029, 0.063),
            (0.237, 0.066, 0.074),
            (0.50, 0.035, 0.074),
            (0.724, 0.018, 0.068),
        ]
        for offset, height, width in waves:
            u = (r - front - offset) / width
            crest = np.exp(-(u**2))
            rise += height * (crest - 0.63 * np.exp(-(((u + 1.33) / 0.82) ** 2)))
            sheen = 0.18 + 0.82 * np.cos(theta - 2.51 + f * 0.014) ** 4
            # The radius stays precise even as reflected points break up its highlight.
            glint = crest**4 * sheen * facets + 0.1 * np.exp(-(((u - 0.75) / 0.35) ** 2))
            glowfield += (18.0 * height * glint)[..., None] * [0.38, 0.73, 1.0]
    # Thin amber rim on a blue, refractive sheet. The coloured light falls
    # off towards the foot, revealing reflections between separate impacts.
    m, b0, t = lib._mat("Backlit water")
    b0.inputs["Base Color"].default_value = (0.032, 0.084, 0.141, 1)
    b0.inputs["IOR"].default_value = 1.333
    b0.inputs["Roughness"].default_value = 0.066
    b0.inputs["Metallic"].default_value = 0.21
    b0.inputs["Transmission Weight"].default_value = 0.51
    b0.inputs["Coat Weight"].default_value = 0.34
    attr = t.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "rim"
    t.links.new(attr.outputs["Color"], b0.inputs["Emission Color"])
    b0.inputs["Emission Strength"].default_value = 1.0
    noise(m, 6.2, 0.035, 0.39)
    droplet = lib.glowmat((1, 0.57, 0.14), 2.6, (0.34, 0.26, 0.17), 0.12)
    hot = lib.glowmat((1.0, 0.52, 0.107), 1.72, (0.26, 0.17, 0.092), 0.11, False)
    amp = []
    for i, ((xy, R0), h) in enumerate(RING):
        rng = np.random.default_rng(30 + 17 * i)
        x0, y0 = xy
        R = R0 * (0.735 if not i else 0.722)
        if i == 1:
            x0 -= 0.1
        if i == 2:
            x0 += 0.087
        dx, dy = X - x0, Y - y0
        r = np.hypot(dx, dy)
        th = np.arctan2(dy, dx)
        q = r / R + 0.015 * np.sin(5 * th + 0.16 * f + i) + 0.021 * np.sin(3 * th + 0.7 * i)
        # A low surrounding wake carries the full ring, even where a jet breaks.
        for j, w in enumerate([0.71, 1.11, 1.42, 1.72, 2.12]):
            z = np.exp(-((q - w - 0.026 * sin(f * 0.25 + j)) ** 2 / (0.085 + 0.011 * j) ** 2))
            rise += h * z * (0.1 if j < 2 else 0.042 / (1 + 0.32 * j))
            albedo = 0.29 + 0.71 * np.sin(3.5 * th + j + 0.26 * i) ** 8
            glowfield += ((0.32 if j < 2 else 0.149) * albedo * h * z**2)[..., None] * [1, 0.37, 0.054]
        rise -= 0.086 * h * np.exp(-((q / 0.78) ** 2))
        n = 541
        k = 67
        angles = np.linspace(0, 2 * pi, n, endpoint=False)

        # Wave packets along the rim vary the separation of its fingers.
        def rim(x):
            u = x + 0.019 * np.sin(x * 8 + i * 0.8) + 0.027 * np.cos(6 * x - i * 1.7 + f * 0.08)
            wave = (
                0.34 * np.cos((12 if i == 0 else 9) * u + i * 1.64 + f * 0.043)
                + 0.21 * np.sin(5 * u + f * 0.1 + 2 * i)
                + 0.26 * np.cos(14 * u - 0.8 * i - f * 0.07)
                + 0.16 * np.sin(27 * u + 5 * i + f * 0.13)
                + 0.082 * np.sin(36 * u - 2 * i + f * 0.11)
            )
            crest = np.maximum(0.0, 0.48 + 0.72 * wave) ** 2
            v = 0.61 + 0.19 * np.sin(4 * x + 1.2 * i + 0.14 * f) + 0.2 * np.cos(7 * x + 0.8 * i - f * 0.16)
            r0 = (
                1
                + 0.072 * np.sin(3 * x + i + 0.08 * f)
                + 0.031 * np.cos(17 * x + i - 0.12 * f)
                + 0.062 * np.sin(9 * x + f * 0.07 - i)
            )
            ht = h * (
                0.29
                + 0.23 * v
                + (0.54 + 0.24 * v) * crest
                + 0.094 * np.sin(7 * x - i - f * 0.21)
                + 0.071 * np.sin(19 * x + f * 0.09)
                + 0.04 * np.cos(42 * x + f * 0.09 + i)
            )
            return r0, ht, crest

        T, U = np.meshgrid(angles, np.linspace(0, 1, k))
        r0, ht, crest = rim(T)
        # Profile from the outer waterline up to the crest and back into the
        # bowl. The sheet widens towards both the floor and the broken lip.
        v = (1 - np.abs(U * 2 - 1)) ** 1.45
        side = np.sign(0.5 - U)
        wid = 0.014 + 0.38 * (1 - v) ** 4 + 0.037 * (1 - v) + 0.008 * np.cos(13 * T + 4 * v + f * 0.17)
        bll = 0.062 * np.sin(2 * T + v * 3 + i + 0.17 * f) + 0.04 * np.sin(4 * T + 1)
        Rr = R * (
            r0 * (0.72 + 0.29 * v**2)
            + wid * side
            + 1.35 * bll * v
            + 0.125 * crest * v**2
            + 0.022 * np.sin(28 * T + 5 * U + i)
            + 0.021 * np.sin(19 * T + 11 * U + f * 0.09)
        )
        Z = seaZ - 0.055 + v * (ht + 0.055) + 0.014 * np.sin(35 * T + 4 * U + f * 0.28)
        T1 = T + 0.056 * v * np.sin(6 * T + 0.28 * i + 0.11 * f) + v * (i - 1) * 0.16
        qx = x0 + Rr * np.cos(T1)
        qy = y0 + Rr * np.sin(T1)
        pix = np.stack([qx, qy, Z], -1)
        sheet = patch("Impact sheet", pix, m, circ=True)
        J = np.power(v, 4) * (0.116 + 1.89 * v**12) + 0.028 * v**0.5
        J *= 0.44 + 0.51 * np.cos(T * 7 + 1.2 * i + 0.17 * f) ** 4 + 0.49 * crest
        tinted = J[..., None] * [1.0, 0.425, 0.06] + (0.1 * v * (1 - v))[..., None] * [0.16, 0.4, 1.0]
        lib._attr(sheet.data, "rim", "FLOAT_COLOR", np.concatenate([tinted, np.ones_like(J[..., None])], -1))
        # Spray uses fixed angular seeds. Crests raise the local birth rate
        # continuously, avoiding a wholesale shuffle as maxima split or merge.
        rr, hh, cc = rim(angles)
        maxima = np.arange(0, n, 11)
        pts = []
        radii = []
        values = []
        for j in maxima:
            v0 = angles[j]
            pt = pix[k // 2, j].copy()
            e = np.array([cos(v0), sin(v0), 0.0])
            d = np.array([-sin(v0), cos(v0), 0.0])
            density = np.clip((cc[j] - 0.108) * 1.8, 0.0, 1.0)
            pulse = rng.uniform(0.58, 1.0) * density
            pts.append(pt)
            radii.append((0.016 + 0.022 * h) * pulse)
            values.append(rng.uniform(0.56, 1.5))
            for z in range(8):
                t0 = (rng.uniform() + f * (0.031 + 0.009 * rng.uniform())) % 1.0
                wind = (0.097 + rng.uniform() * 0.24) * h
                u = pt + t0 * (e * wind + d * rng.normal(0, 0.063))
                u[2] += h * (t0 * rng.uniform(0.47, 1.37) - 1.14 * t0 * t0)
                pts.append(u)
                radii.append(rng.uniform(0.009, 0.033) * (0.61 + h * 0.25) * density * min(1.0, (1 - t0) * 5.0))
                values.append(rng.uniform(0.4, 2.4))
        for j in rng.integers(0, n, 173):
            v0 = angles[j]
            pt = pix[k // 2, j]
            s = (rng.uniform() + f * 0.06) % 1.0
            dt = R * s * rng.uniform(-0.098, 0.147)
            pts.append(pt + [cos(v0) * dt, sin(v0) * dt, s * (1 - s) * h * rng.uniform(0.18, 1.0)])
            radii.append(rng.uniform(0.005, 0.017))
            values.append(rng.uniform(0.24, 1.23))
        lib.grains("Spray", pts, radii, values, droplet)
        # Subtle rivulets running down part of the outer sheet.
        paths = []
        radius = []
        for j in maxima:
            sel = np.arange(6, k // 2 + 1)
            pp = pix[sel, j].copy()
            pp[:, :2] = (pp[:, :2] - [x0, y0]) * 1.003 + [x0, y0]
            paths.append(pp)
            radius.append(np.linspace(0.002, 0.018, len(pp)))
        if paths:
            silk("Shear", paths, np.array(radius) * 0.052, hot)
        box = lib.screen(np.vstack([pix.reshape(-1, 3), np.asarray(pts)]))[:, :2]
        print("CROWN", i, "height", round(h, 2), np.round(box.min(0), 1), np.round(box.max(0), 1), flush=True)
        amp.append([x0, y0, seaZ])
    src["setsea"](sea_time, extraZ=rise * strength, extraE=glowfield * strength)
    src["drop"].o.hide_render = True
    if a < 0.6:
        # One transparent, suspended drop and the slender return jet.
        alpha = 1 - tween(a, 0.0, 0.6)
        x0, y0 = src["MAIN"][0]
        glass = lib.matte((0.074, 0.125, 0.164), 0.054, 0.092, 0.43)
        bb = glass.node_tree.nodes["Principled BSDF"]
        bb.inputs["Transmission Weight"].default_value = 0.85
        bb.inputs["IOR"].default_value = 1.333
        bb.inputs["Emission Color"].default_value = (1.0, 0.51, 0.069, 1)
        bb.inputs["Emission Strength"].default_value = 0.071
        az, tz = np.meshgrid(np.linspace(0, 2 * pi, 64, endpoint=False), np.linspace(-1, 1, 65))
        r = 0.218 * alpha * (1 - 0.32 * tz) * np.sqrt(np.maximum(1 - tz**2, 0))
        z = seaZ + 2.54 + 0.29 * tz * alpha - 0.34 * (1 - alpha) + 4.2 * (1 - strength)
        patch("Intact drop", np.stack([x0 + r * np.cos(az), y0 + r * np.sin(az), z], -1), glass, circ=True)
        tj = (tz + 1) * 0.5
        r = (
            alpha
            * (0.044 + 0.33 * (1 - tj) ** 4 + 0.045 * np.exp(-(((tj - 0.85) / 0.15) ** 2)))
            * np.sqrt(1 - tj**6)
        )
        patch(
            "Rebound",
            np.stack([x0 + r * np.cos(az), y0 + r * np.sin(az), seaZ - 0.1 + 1.43 * alpha * tj], -1),
            glass,
            circ=True,
        )
    A = np.mean(amp, axis=0)
    receivers = set(S.objects) - initial
    if strength < 1.0:
        for o in receivers:
            if o.name.startswith("Intact drop"):
                o.delta_location.z = 2.9 * (1 - strength)
            else:
                o.scale.z = strength
                o.delta_location.z = seaZ * (1 - strength) - 0.09 * (1 - strength)
    lights(
        A,
        [
            (A + [-3.0, 1.5, 3.0], 4, 0.25, 66, (1.0, 0.56, 0.23)),
            (A + [3.6, 1.0, 3.0], 3.4, 0.21, 113, (0.83, 0.9, 1.0)),
            (A + [-3.0, -5.0, 3.0], 7, 1.0, 58, (0.5, 0.6, 1.0)),
        ],
        receivers,
    )
