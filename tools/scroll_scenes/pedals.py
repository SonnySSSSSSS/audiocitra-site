"""Agni. Eight separate castings with independent spring travel and lighting."""

from math import pi, radians
import bpy
import numpy as np
from mathutils import Vector
import scene_lib as lib
from geometry import group, block, collar, pin, rail, lights, glow, power


def pedals(src):
    S = src["S"]
    initial = set(S.objects)

    def new_objects():
        return set(S.objects) - initial

    steel = lib.matte((0.36, 0.335, 0.31), 0.26, 0.93)
    bronze = lib.matte((0.37, 0.195, 0.074), 0.24, 0.91)
    gold = lib.matte((0.69, 0.43, 0.19), 0.22, 0.95)
    nickel = lib.matte((0.55, 0.55, 0.52), 0.19, 0.97)
    black = lib.matte((0.008, 0.007, 0.007), 0.28, 0.26, 0.12)
    iron = lib.matte((0.036, 0.034, 0.035), 0.34, 0.8)

    # All eight models have the same Drive, Tone and Level controls. The silhouettes
    # and finishes are illustrative. They are not replicas of third-party pedals.
    for o in src["PROPS"][10].children:
        o.hide_render = True
    lib.aim(-6.5, 33, 55, (1164, 121, 1673, 500), fstop=0.63)
    cam = S.camera
    cam.data.dof.focus_distance -= 5.5
    src["CAM"][10] = (
        cam.location.copy(),
        cam.rotation_quaternion.copy(),
        55.0,
        cam.data.shift_x,
        cam.data.shift_y,
        cam.data.dof.focus_distance,
    )
    F = src["FZ"]
    glaze = [
        (0.136, 0.122, 0.106),
        (0.174, 0.055, 0.019),
        (0.191, 0.036, 0.017),
        (0.061, 0.055, 0.049),
        (0.19, 0.093, 0.032),
        (0.045, 0.04, 0.034),
        (0.095, 0.029, 0.021),
        (0.148, 0.103, 0.049),
    ]
    primer = [lib.matte(c, 0.32, 0.64, 0.3) for c in glaze]
    lit = [
        glow("Cooling iron", (1.0, 0.16 + 0.028 * i, 0.018), e)
        for i, e in enumerate((0.43, 0.85, 0.56, 0.36, 0.41, 2.3, 0.45, 0.23))
    ]
    porcelain = lib.matte((0.52, 0.435, 0.302), 0.31, 0.28, 0.21)
    nameplate = lib.matte((0.041, 0.031, 0.022), 0.41, 0.42)
    casters = []
    for i in range(8):
        row, j = divmod(i, 4)
        x = 1180 + 158 * j + (18 if not row else -19)
        y = (714 if not row else 892) - 10 * (j - 1.5)
        p = src["onz"](10, x, y, F + 0.09)
        w = src["size"](10, p, [118, 108, 115, 122, 119, 114, 113, 125][i])
        turn = radians((-10, -4, -7, -3, -5, -10, -3, -8)[i])
        h = (0.28, 0.33, 0.356, 0.31, 0.32, 0.36, 0.35, 0.30)[i]
        depth = (1.44, 1.54, 1.53, 1.37, 1.48, 1.48, 1.56, 1.39)[i]
        cut = (0.082, 0.035, 0.075, 0.143, 0.042, 0.07, 0.044, 0.111)[i]
        base = group("Casting " + str(i + 1), (p[0], p[1], F + 0.066), (0, 0, turn))
        base.scale = (w, w, w)
        mat = primer[i]
        accent = nickel if i in (0, 1, 4, 6) else gold
        # A shallow bed of cooled iron bridges the uneven floor. A thin, hot seam
        # peeks out below the casting and also casts a local pool of light.
        block(base, (0, 0, -0.036), (1.037, depth + 0.037, 0.239), src["IRON"], 0.078)
        block(base, (0, 0, 0.088), (1.017, depth + 0.017, 0.035), lit[i], 0.017)
        block(base, (0, 0, 0.121), (1.031, depth + 0.031, 0.059), iron, 0.027)
        block(base, (0, 0, 0.13 + h * 0.5), (1.0, depth, h), mat, cut)
        z = 0.13 + h
        block(base, (0, 0.017, z + 0.001), (0.895, depth - 0.144, 0.026), mat, 0.012)
        collar(base, (0, 0.016, z + 0.018), (0.842, depth - 0.19, 0.011), 0.011, accent, 0.0035)
        # Paired 1/4-inch jacks with metal collars and a dark socket.
        for sign in (-1, 1):
            jack = group("Jack", (sign * 0.499, 0.154, 0.143 + h * 0.49), (0, sign * pi / 2, 0), base)
            pin(jack, (0, 0, 0.016), 0.114, 0.048, iron)
            pin(jack, (0, 0, 0.047), 0.093, 0.046, nickel)
            pin(jack, (0, 0, 0.073), 0.064, 0.018, black)
            pin(jack, (0, 0, 0.082), 0.038, 0.009, iron)
        for sign in (-1, 1):
            for end in (-1, 1):
                pin(base, (sign * 0.388, end * (depth * 0.5 - 0.13), z + 0.027), 0.020, 0.022, steel)
        # Different castings have different distinguishing marks. Keep their
        # control count, order and clearance. No brand names or imaginary lettering.
        triangle = i in (1, 3, 5, 7)
        for k in range(3):
            xx = (k - 1) * (0.238 if triangle else 0.279)
            yy = depth * 0.5 - (0.202 if k == 1 and triangle else 0.447 if triangle else 0.309)
            r = (0.119 if triangle else 0.111) * (1.13 if k == 1 and i in (0, 4) else 1.0)
            angle = ((i * 47 + 19 * k) % 105 - 52) * pi / 180
            knob = group("Dial", (xx, yy, z + 0.028), (0, 0, angle), base)
            pin(knob, (0, 0, 0.014), r * 1.06, 0.028, accent)
            pin(knob, (0, 0, 0.082), r, 0.128, black if i not in (2, 6) else iron)
            pin(
                knob, (0, 0, 0.147), r * 0.87, 0.028, porcelain if i in (2, 4) else steel if i in (0, 5) else black
            )
            block(knob, (0, r * 0.46, 0.166), (0.022, r * 0.79, 0.011), black if i in (2, 4) else porcelain, 0.005)
        # Small engraved motifs break up the face without adding fictitious controls.
        path = np.linspace(-0.32, 0.32, 39)
        wave = np.sin((path + 0.25) * pi * 5.5)
        profiles = [
            wave,
            np.tanh(1.7 * wave),
            np.clip(2.2 * wave, -1, 1),
            np.sign(wave),
            0.65 * wave + 0.35 * np.sin(path * 31),
            np.minimum(1, wave * 2.2),
            np.round(wave * 2) * 0.5,
            np.abs(2 * wave) - 1,
        ]
        mid = -0.055 if triangle else 0.036
        markY = mid + 0.045 * profiles[i]
        if i in (2, 5, 7):
            block(base, (0, mid, z + 0.033), (0.735, 0.145, 0.022), nameplate, 0.009)
        rail("Stamped motif", np.c_[path, markY, np.full(len(path), z + 0.047)], 0.009, porcelain, base)
        # Foot switch, lock ring, indicator and two screws at the heel.
        heel = -depth * 0.5 + 0.305
        if i in (1, 4, 6):
            block(base, (0, heel, z + 0.037), (0.58, 0.311, 0.055), iron, 0.024)
            for s in (-1, 1):
                for u in range(3):
                    block(base, (s * (0.188 + 0.036 * u), heel, z + 0.071), (0.014, 0.208, 0.014), steel, 0.003)
        else:
            pin(base, (0, heel, z + 0.041), 0.19, 0.041, iron)
        pin(base, (0, heel, z + 0.079), 0.138, 0.06, accent)
        pin(base, (0, heel, z + 0.127), 0.073, 0.091, steel)
        trigger = group("Spring", (0, heel, z + 0.182), parent=base)
        pin(trigger, (0, 0, 0), 0.122, 0.06, nickel)
        pin(trigger, (0, 0, 0.030), 0.091, 0.014, steel)
        pin(base, (0.301, heel + 0.111, z + 0.048), 0.061, 0.045, bronze)
        pin(base, (0.301, heel + 0.111, z + 0.077), 0.044, 0.042, lit[i])
        heat = lib.light(
            "Heat",
            (p[0], p[1], F + 0.35),
            (p[0], p[1], F - 0.06),
            w * 1.96,
            17.0 if i != 5 else 48.0,
            (1.0, 0.184, 0.023),
        )
        heat.data.shape = "DISK"
        heat.visible_glossy = False
        aim = base.location + Vector((0, -0.09 * w, 0.47 * w))
        key = lib.light(
            "Kiln bounce",
            tuple(aim + Vector((-0.4 * w, -0.94 * w, 1.81 * w))),
            tuple(aim),
            w * 1.42,
            12,
            (1.0, 0.54, 0.22),
        )
        key.data.shape = "RECTANGLE"
        key.data.size_y = w * 0.62
        # Throw a low pool of orange light in front of the active casting.
        side = base.location + Vector((0, -w * depth * 0.54, 0.19 * w))
        ember = lib.light(
            "Footlight",
            tuple(side),
            tuple(side + Vector((0, -0.14 * w, -0.21 * w))),
            0.65 * w,
            0,
            (1.0, 0.232, 0.03),
        )
        ember.data.shape = "RECTANGLE"
        ember.data.size_y = w * 0.19
        block(base, (0, -depth * 0.5 - 0.007, 0.216), (0.824, 0.026, 0.106), iron, 0.012)
        for n in range(13):
            block(base, ((n - 6) * 0.059, -depth * 0.5 - 0.022, 0.215), (0.035, 0.012, 0.059), lit[i], 0.005)
        node = lit[i].node_tree.nodes["Principled BSDF"]
        node.inputs["Base Color"].default_value = (0.18, 0.061, 0.012, 1)
        node.inputs["Metallic"].default_value = 0.64
        for xx in (-0.39, 0.39):
            pin(base, (xx, heel + 0.126, z + 0.038), 0.026, 0.022, steel)
        panel = bpy.data.collections.new("Assembly")
        for part in base.children_recursive:
            if part.type in ("MESH", "CURVE"):
                panel.objects.link(part)
        key.light_linking.receiver_collection = panel
        casters.append((trigger, lit[i], heat, key, w, ember))
    gs = [o for o in set(S.objects) - initial if o.type == "EMPTY" and o.name.startswith("Casting")]
    bpy.context.view_layer.update()
    mid = tuple(sum((g.location for g in gs), Vector()) / 8)
    print("Casting positions", np.round(np.array([tuple(g.location) for g in gs]), 2), flush=True)
    lights(
        mid,
        [
            ((mid[0] - 13, mid[1] - 8, 9), 9, 2.1, 1360, (1.0, 0.76, 0.52)),
            ((mid[0] + 5, mid[1] + 10, 5), 16, 1.7, 1240, (1.0, 0.43, 0.14)),
            ((mid[0] + 13, mid[1] - 4, 4), 10, 1.6, 690, (0.78, 0.82, 0.96)),
            ((mid[0], mid[1] - 18, 1), 7, 4, 408, (1.0, 0.53, 0.35)),
        ],
        set(S.objects) - initial,
    )

    for obj in new_objects():
        if obj.type == "LIGHT" and obj.name.startswith("Strip softbox"):
            obj.data.energy *= 0.39

    # A serpentine sweep keeps neighbouring highlights close at the turn.
    # The casting never leaves its plinth. The metal cap moves on its barrel.
    def pose(t):
        for i, (spring, indicator, under, key, w, ember) in enumerate(casters):
            pos = i if i < 4 else 11 - i
            age = t - pos * 6
            contact = lib.seg(age, 0.3, 2.2) * (1 - lib.seg(age, 2.9, 5.5))
            active = lib.seg(age, -1, 1.4) * (1 - lib.seg(age, 4, 6.9))
            spring.location.z = (
                (0.13 + (0.28, 0.33, 0.356, 0.31, 0.32, 0.36, 0.35, 0.30)[i]) + 0.182 - 0.052 * contact
            )
            under.data.energy = 4 + 110 * active
            key.data.energy = 2 + (w * w * 224) * active
            ember.data.energy = w * w * 21 * active
            power(indicator, 0.09 + 11.4 * active)

    return pose
