"""Models Mr. Pinch of the Tax Department, his hat and his desk: python pinch.py <folder>
Name some after `--` to make only those, such as `-- desk`.

Soft things are strokes blended together in a distance field, then turned into
a surface (needs `pip install scikit-image`). His arms hang from (0, 0, 0) at
the shoulder and his legs from the hip, so the game can swing them.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import TAU, ball, blend, both, carve, egg, finish, lathe, linear, loft, make, mix, modify, shade, slab, soft, step, stroke, surface, wire, wobble, write

OUT = sys.argv[1]
ONLY = sys.argv[3:]


# ---- Mr. Pinch ----

# Pale and cold: he has not been outside for pleasure in thirty-one years.
SKIN, FLUSH, HAIR = linear('#cfae9c'), linear('#a8626c'), linear('#b9b6c2')
COAT, COAT_LIGHT = linear('#271a30'), linear('#46324f')
VEST, VEST_LIGHT = linear('#1f6b45'), linear('#2f8f5c')
GOLD = '#e8a62a'
EYE = (0.088, 1.462, 0.196)


def skin_color(p, n):
    c = SKIN * (1 + 0.08 * wobble(p, 9, 2))
    nose = math.exp(-(np.linalg.norm((p - (0, 1.402, 0.35)) / (0.075, 0.06, 0.09)) ** 2))
    cheeks = sum(math.exp(-(np.linalg.norm((p - (s * 0.205, 1.35, 0.19)) / 0.075) ** 2)) for s in (-1, 1))
    ears = step(0.285, 0.33, abs(p[0])) if 1.36 < p[1] < 1.56 else 0
    c = mix(c, FLUSH, min(0.8, nose * 0.55 + cheeks * 0.45 + ears * 0.4))
    # Deep violet round the eyes, where the sleep should have been.
    dark = sum(math.exp(-(np.linalg.norm((p - (s * EYE[0], EYE[1] - 0.008, 0.25)) / (0.070, 0.056, 0.08)) ** 2)) for s in (-1, 1))
    return mix(c, linear('#4d3552'), min(0.88, dark * 0.95))


def head():
    shape = blend(0.05,
        egg((0, 1.500, -0.015), (0.232, 0.205, 0.232)),
        egg((0, 1.345, 0.030), (0.255, 0.155, 0.205)),
        # Jowls that hang past the corners of the mouth.
        *both(lambda s: egg((s * 0.185, 1.300, 0.105), (0.100, 0.105, 0.115))),
        egg((0, 1.252, 0.150), (0.085, 0.052, 0.075)))
    # And under the chin another chin, and another.
    shape = blend(0.018, shape, stroke([(-0.215, 1.225, 0.02), (-0.13, 1.180, 0.150), (0, 1.165, 0.195), (0.13, 1.180, 0.150), (0.215, 1.225, 0.02)], [0.060, 0.064, 0.066, 0.064, 0.060]))
    shape = blend(0.014, shape, stroke([(-0.235, 1.165, 0.0), (-0.15, 1.115, 0.150), (0, 1.095, 0.205), (0.15, 1.115, 0.150), (0.235, 1.165, 0.0)], [0.060, 0.062, 0.062, 0.062, 0.060]))
    # A brow that comes down like a shutter.
    brow = blend(0.03, shape, stroke([(-0.165, 1.560, 0.150), (-0.05, 1.520, 0.218), (0.05, 1.520, 0.218), (0.165, 1.560, 0.150)], 0.033))
    sockets = lambda p: np.minimum(*[egg((s * EYE[0], EYE[1], 0.255), (0.064, 0.046, 0.052))(p) for s in (-1, 1)])
    face = carve(0.022, brow, sockets)
    face = blend(0.022, face, stroke([(0, 1.500, 0.215), (0, 1.455, 0.275), (0, 1.408, 0.325)], [0.024, 0.038, 0.056]),
                 *both(lambda s: egg((s * 0.044, 1.395, 0.290), (0.030, 0.026, 0.034))))
    ear = lambda s: carve(0.012, egg((s * 0.268, 1.452, -0.020), (0.034, 0.074, 0.052)), egg((s * 0.300, 1.457, 0.003), (0.022, 0.048, 0.03)))
    face = blend(0.015, face, *both(ear))
    lip = stroke([(-0.075, 1.268, 0.222), (0, 1.282, 0.240), (0.075, 1.268, 0.222)], 0.016)
    face = blend(0.012, face, lip)
    things = [finish(surface('head', face, (-0.36, 1.00, -0.29), (0.36, 1.74, 0.43), 0.0080, 8500), skin_color, 0.46, 0.18, 0.18)]
    # No smile, and no frown. Nothing.
    things.append(wire([(-0.088 + 0.0176 * i, 1.297 - 0.020 * abs((i - 5) / 5) ** 2.2, 0.232 - 0.020 * ((i - 5) / 5) ** 2) for i in range(11)], 0.0065, '#3f1826', 0.3, 6))
    return things + trim()


def trim():
    """His eyelids and his monocle."""
    things = []
    for s in (-1, 1):
        x, y, z = s * EYE[0], EYE[1], EYE[2]
        for top, cut in ((True, 0.20), (False, -0.52)):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=30, ring_count=20, radius=0.0580)
            lid = bpy.context.object
            lid.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
            slope = Vector((s * (-0.26 if top else 0.12), 1 if top else -1, 0.10 if top else 0)).normalized()
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.bisect(plane_co=slope * (0.0580 * (cut if top else -cut)), plane_no=slope, clear_inner=True)
            bpy.ops.object.mode_set(mode='OBJECT')
            modify(lid, 'SOLIDIFY', thickness=0.0060, offset=-1)
            lid.data.transform(Matrix.Translation((x, y, z)))
            things.append(finish(lid, lambda p, n: mix(SKIN, linear('#4d3552'), 0.62), 0.45, 0.12, 0.1))
    # One gold monocle on a chain. The other eye does not need help.
    c = np.array((EYE[0] + 0.002, EYE[1] - 0.004, 0.272))
    ring = [c + (math.cos(a) * 0.064, math.sin(a) * 0.060, -0.35 * abs(math.cos(a) * 0.064) ** 1.4 * (1 if math.cos(a) > 0 else 0.3)) for a in np.linspace(0, TAU, 44, endpoint=False)]
    things.append(wire(ring, 0.0082, GOLD, 0.95, 8, True))
    line = [(0.150, 1.452, 0.250), (0.205, 1.38, 0.262), (0.245, 1.27, 0.235), (0.262, 1.16, 0.205), (0.235, 1.05, 0.250), (0.185, 0.99, 0.318)]
    curve = [np.array(line[int(i)]) * (1 - i % 1) + np.array(line[min(5, int(i) + 1)]) * (i % 1) for i in np.linspace(0, 5, 44)]
    things.append(wire(curve, [0.0050 if i % 2 else 0.0030 for i in range(44)], GOLD, 0.95, 5))
    return things


def eyes(cold):
    """Two black holes with a coin at the bottom of each. Or, once somebody has been kind to him, eyes."""
    things = []
    for s in (-1, 1):
        x, y, z = s * EYE[0], EYE[1], EYE[2]
        look = Vector((-s * 0.04, -0.03, 1)).normalized()

        def tone(p, n, c=np.array((x, y, z))):
            a = ((p - c) / 0.052) @ np.array(look)
            if cold:
                if a > 0.972: return linear('#ffd27a')
                if a > 0.945: return linear('#8a5a18')
                return linear('#07050a')
            if a > 0.945: return linear('#15101c')
            if a > 0.78: return mix(linear('#1f6f8a'), linear('#58c0cf'), step(0.94, 0.78, a))
            if a > 0.75: return linear('#17404f')
            return linear('#fbf6ee')
        bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=56, radius=0.052)
        eye = bpy.context.object
        eye.data.transform(Matrix.Translation((x, y, z)) @ Vector((0, 0, 1)).rotation_difference(look).to_matrix().to_4x4())
        things.append(finish(eye, tone, 0.80 if cold else 0.97))
        # Brows: down in the middle, or up in the middle.
        lift = lambda i: 0.0085 * i if cold else 0.030 + 0.012 * math.sin(i / 6 * 2.6) - 0.0050 * i
        ends = lambda i: 0.0105 * i if cold else 0.034 + 0.012 * math.sin(i / 6 * 2.6) - 0.0065 * i
        tufts = [stroke([(s * (0.026 + i * 0.020), 1.516 + lift(i), 0.258 - (i / 6) ** 2 * 0.052), (s * (0.060 + i * 0.023), 1.534 + ends(i), 0.262 - (i / 6) ** 2 * 0.070)], [0.0165, 0.0075]) for i in range(7)]
        things.append(finish(surface('brow', blend(0.004, *tufts), (min(0, s * 0.24), 1.47, 0.12), (max(0, s * 0.24), 1.66, 0.30), 0.0042, 900), hair_color, 0.45, 0.25))
        if not cold:
            things.append(ball((x + 0.012, y + 0.014, z + 0.0495), 0.0085, '#ffffff', 1, 8))
    return things


def gape():
    """His head with the mouth wide open: a jaw that hangs to his chest, two rows of teeth, and the dark behind them.

    The game folds everything under y = 1.275 back up to shut it (see `gape` in src/intro.js)."""
    lerp = lambda a, b, t: a + (b - a) * t
    # The lips, from the top (0) round and back.
    def rim(a, k=1.0, deep=0.0):
        up = 0.5 + 0.5 * math.cos(a)
        wide = 0.226 + 0.022 * (1 - up)
        x = wide * k * math.copysign(abs(math.sin(a)) ** 0.8, math.sin(a))
        return (x, 1.092 + 0.172 * k * math.cos(a), lerp(0.500, 0.262, up) - 0.085 * math.sin(a) ** 2 - deep)
    loop = [rim(a) for a in np.linspace(0, TAU, 41)]
    skull = blend(0.05, egg((0, 1.500, -0.015), (0.232, 0.205, 0.232)), egg((0, 1.360, 0.020), (0.255, 0.130, 0.205)))
    # Cheeks pulled long, a jaw like a drawer, and the chins it pushes ahead of it.
    face = blend(0.055, skull,
        egg((0, 1.120, 0.030), (0.285, 0.300, 0.190)),
        *both(lambda s: stroke([(s * 0.225, 1.350, 0.080), (s * 0.272, 1.180, 0.170), (s * 0.268, 1.010, 0.270), (s * 0.190, 0.890, 0.380)], [0.075, 0.068, 0.072, 0.085])),
        egg((0, 0.900, 0.300), (0.265, 0.115, 0.235)))
    face = blend(0.016, face, stroke([(-0.255, 0.900, 0.16), (-0.165, 0.815, 0.330), (0, 0.785, 0.400), (0.165, 0.815, 0.330), (0.255, 0.900, 0.16)], [0.056, 0.064, 0.068, 0.064, 0.056]))
    inside = blend(0.05, egg((0, 1.100, 0.300), (0.214, 0.165, 0.235)), egg((0, 1.060, 0.420), (0.205, 0.130, 0.200)))
    face = carve(0.020, face, inside)
    face = blend(0.020, face, stroke(loop, 0.027))
    # The upper face is the one he always wears.
    face = blend(0.03, face, stroke([(-0.165, 1.560, 0.150), (-0.05, 1.520, 0.218), (0.05, 1.520, 0.218), (0.165, 1.560, 0.150)], 0.033))
    face = carve(0.022, face, lambda p: np.minimum(*[egg((s * EYE[0], EYE[1], 0.255), (0.064, 0.046, 0.052))(p) for s in (-1, 1)]))
    face = blend(0.022, face, stroke([(0, 1.500, 0.215), (0, 1.455, 0.275), (0, 1.408, 0.325)], [0.024, 0.038, 0.056]), *both(lambda s: egg((s * 0.044, 1.395, 0.290), (0.030, 0.026, 0.034))))
    ear = lambda s: carve(0.012, egg((s * 0.268, 1.452, -0.020), (0.034, 0.074, 0.052)), egg((s * 0.300, 1.457, 0.003), (0.022, 0.048, 0.03)))
    face = blend(0.015, face, *both(ear))
    ring = np.array(loop)

    def tone(p, n):
        lip = float(np.min(np.linalg.norm(ring - p, axis=1)))
        if float(inside(np.array(p))) < 0.016 and lip > 0.022:
            depth = step(0.42, 0.10, p[2])
            return mix(linear('#a8344a'), linear('#12030a'), min(1, depth * 1.15))
        return mix(skin_color(p, n), linear('#8c2f42'), 0.85 * step(0.050, 0.026, lip))
    things = [finish(surface('gape', face, (-0.40, 0.66, -0.29), (0.40, 1.74, 0.62), 0.0090, 12000), tone, 0.50, 0.14, 0.12)]
    # Teeth: big, square, and not all his own.
    gum = lambda top: stroke([rim(a, 0.90, 0.020) for a in (np.linspace(-1.15, 1.15, 15) if top else np.linspace(math.pi - 1.25, math.pi + 1.25, 15))], 0.024)
    for top in (True, False):
        things.append(finish(surface('gum', gum(top), (-0.27, 0.86, 0.08), (0.27, 1.32, 0.54), 0.0075, 1200), '#a52f48', 0.85))
        count = 8 if top else 9
        for i in range(count):
            a = lerp(-1.02, 1.02, i / (count - 1)) if top else math.pi + lerp(-1.12, 1.12, i / (count - 1))
            x, y, z = rim(a, 0.86, 0.012)
            fang = top and i in (1, 6)
            tall = (0.040 if top else 0.033) * (1.5 if fang else 1) * (1 + 0.10 * math.sin(i * 2.3 + top))
            wide = 0.0245 * (0.92 if fang else 1)
            gold = (top and i == 5) or (not top and i == 2)
            lean = 0.10 * math.sin(i * 3.1)
            y += (-0.75 if top else 0.75) * tall
            tooth = stroke([(x, y + tall * 0.62, z), (x + lean * 0.02, y - tall * 0.62, z)], [wide, wide * (0.42 if fang else 0.92)] if top else [wide * 0.90, wide])
            flat = lambda p, y=y, tall=tall, fang=fang: -soft(-tooth(p), -(np.abs(p[..., 1] - y) - tall * (1.5 if fang else 1.0)), 0.010)
            things.append(finish(surface('tooth', flat, (x - 0.045, y - 0.105, z - 0.045), (x + 0.045, y + 0.105, z + 0.045), 0.0052, 260), GOLD if gold else (lambda p, n, y=y, up=1 if top else -1: mix(linear('#fff6df'), linear('#d3a860'), step(-0.01, 0.05, (p[1] - y) * up))), 0.97 if gold else 0.90))
    # A tongue that has tasted everything, and at the back the thing that hangs there.
    tongue = blend(0.03, stroke([(0, 1.000, 0.150), (0, 1.010, 0.280), (0, 0.985, 0.390), (0.006, 0.965, 0.455)], [0.085, 0.092, 0.086, 0.060]))
    low = lambda p: tongue(p * (0.72, 1.25, 1) + (0, -0.250, 0)) * 0.8 + 0.010 * np.exp(-(p[..., 0] / 0.016) ** 2)
    things.append(finish(surface('tongue', low, (-0.20, 0.86, 0.04), (0.20, 1.12, 0.56), 0.0085, 2200), lambda p, n: mix(linear('#e0566e'), linear('#6a1430'), step(0.40, 0.14, p[2])), 0.88, 0.25, 0.3))
    things.append(ball((0, 1.165, 0.170), 0.024, '#c23a55', 0.9, 14, (0.8, 1.7, 0.8)))
    return things + trim()


def hair_color(p, n):
    lock = 0.5 + 0.5 * wobble((p[0], p[1] * 0.35, p[2]), 48, 3)
    return HAIR * (0.55 + 0.5 * lock)


def hair():
    things = []
    # A moustache with ambitions.
    def half(s):
        locks = []
        for i in range(5):
            f = i / 4
            locks.append(stroke([(s * 0.008, 1.345 - f * 0.012, 0.276 - f * 0.014), (s * 0.060, 1.338 - f * 0.026, 0.276 - f * 0.014), (s * 0.125, 1.312 - f * 0.012, 0.262 - f * 0.012),
                                 (s * 0.200, 1.310 + f * 0.004, 0.240), (s * 0.262, 1.345 + f * 0.004, 0.205), (s * 0.292, 1.398, 0.190), (s * 0.276, 1.422, 0.200)],
                                [0.017, 0.022, 0.018, 0.0125, 0.0095, 0.0075, 0.005]))
        return blend(0.0025, *locks)
    things.append(finish(surface('moustache', lambda p: soft(half(-1)(p), half(1)(p), 0.006), (-0.33, 1.25, 0.12), (0.33, 1.46, 0.33), 0.0046, 3600), hair_color, 0.45, 0.25))
    # Tufts over the ears, and what is left at the back.
    locks = []
    for i in range(23):
        a = mix(0.42, TAU / 2 - 0.42, i / 22) + math.pi
        out = np.array((math.cos(a), 0, math.sin(a)))
        side = abs(math.cos(a))
        flick = 0.03 + 0.045 * side + 0.012 * math.sin(i * 2.1)
        base = np.array((0, 0, -0.005))
        locks.append(stroke([tuple(base + out * 0.222 + (0, 1.56 - 0.01 * math.sin(i), 0)), tuple(base + out * 0.252 + (0, 1.47, 0)), tuple(base + out * 0.243 + (0, 1.37 - 0.02 * side, 0)), tuple(base + out * (0.225 + flick) + (0, 1.305 + 0.022 * math.sin(i * 1.7), 0))], [0.022, 0.033, 0.029, 0.007]))
    for s in (-1, 1):  # sideburns
        locks.append(stroke([(s * 0.228, 1.54, 0.05), (s * 0.254, 1.44, 0.070), (s * 0.278, 1.345, 0.085), (s * 0.276, 1.27, 0.10)], [0.018, 0.026, 0.032, 0.010]))
    things.append(finish(surface('hair', blend(0.007, *locks), (-0.36, 1.24, -0.36), (0.36, 1.62, 0.17), 0.008, 5200), hair_color, 0.4, 0.25))
    # Seven hairs, combed with care.
    for i in range(7):
        z = -0.12 + i * 0.036
        line = []
        for k in range(15):
            a = mix(0.30, math.pi - 0.62, k / 14)
            line.append((math.cos(a) * 0.236, 1.475 + math.sin(a) * (0.229 - 1.2 * z * z), z + 0.045 * math.sin(k / 14 * 2.4)))
        things.append(wire(line, [0.0055 * math.sin((k + 1.2) / 16.4 * math.pi) + 0.0012 for k in range(15)], hair_color, 0.4, 5))
    return things


def torso():
    """As wide as he is tall, near enough, and every bit of it buttoned."""
    belly = blend(0.09, egg((0, 1.02, -0.01), (0.300, 0.150, 0.225)), egg((0, 0.775, 0.055), (0.500, 0.335, 0.430)), egg((0, 0.550, 0.0), (0.410, 0.170, 0.340)))
    def vest_color(p, n):
        stripe = 0.5 + 0.5 * math.sin(p[0] * 95)
        return mix(VEST, VEST_LIGHT, step(0.55, 0.9, stripe)) * (1 + 0.1 * wobble(p, 20, 1))
    things = [finish(surface('vest', belly, (-0.56, 0.34, -0.46), (0.56, 1.20, 0.54), 0.0170, 5200), vest_color, 0.42, 0.3)]
    shoulders = blend(0.06, belly, *both(lambda s: egg((s * 0.300, 1.085, -0.015), (0.105, 0.082, 0.100))))

    def coat(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        shell = shoulders(p) - 0.026
        # It has not met in the middle since 1998.
        gap = np.where(y > 0.98, 0.085 + np.clip(y - 0.98, 0, 1) * 0.35, 0.085 + np.clip(0.98 - y, 0, 1) * 0.62)
        front = np.where(z > -0.02, gap - np.abs(x), -0.05)
        tails = np.minimum(*[stroke([(s * 0.19, 0.62, -0.285), (s * 0.20, 0.44, -0.320), (s * 0.17, 0.24, -0.335)], [0.140, 0.115, 0.075])(p) for s in (-1, 1)])
        flat = np.abs(z + 0.245 + (0.62 - y) * 0.16) - 0.034
        tails = -soft(-tails, -flat, 0.012)
        whole = soft(shell, tails, 0.03)
        whole = -soft(-whole, -(0.450 - y - np.clip(-z, 0, 1) * 1.4), 0.014)
        return -soft(-whole, -front, 0.014)

    def cloth(p, n):
        fold = 0.5 + 0.5 * wobble((p[0], p[1] * 0.5, p[2]), 8, 4)
        return mix(COAT, COAT_LIGHT, 0.12 + 0.6 * fold)
    things.append(finish(surface('coat', coat, (-0.60, 0.13, -0.52), (0.60, 1.24, 0.58), 0.0145, 9000), cloth, 0.30, 0.5))
    front = lambda x, y: float(max((z for z in np.arange(0.02, 0.56, 0.004) if belly(np.array((x, y, z))) < 0), default=0.02))
    # A collar of fur, from something else he took.
    tufts = []
    for s in (-1, 1):
        for i in range(17):
            t = i / 16
            x, y = s * (0.105 + 0.155 * math.sin(t * math.pi * 0.62)), 0.84 + 0.335 * t
            z = front(x, y) + 0.030 if t < 0.72 else mix(front(x, y) + 0.030, -0.03, (t - 0.72) / 0.28)
            if t > 0.75: x = s * (0.255 + 0.02 * math.sin(i))
            for k in range(3):
                a = i * 2.4 + k * 2.09
                tufts.append(stroke([(x, y, z), (x + 0.045 * math.cos(a), y - 0.030 + 0.030 * math.sin(a), z + 0.014)], [0.042, 0.011]))
    for i in range(15):
        a = math.pi + (i + 0.5) / 15 * math.pi
        x, z = math.cos(a) * 0.262, math.sin(a) * 0.215 - 0.02
        tufts += [stroke([(x, 1.165, z), (x * (1.16 + 0.05 * k), 1.12 - 0.02 * k, z * 1.16)], [0.046, 0.012]) for k in (0, 1)]
    fur = lambda p, n: mix(linear('#6d5a72'), linear('#cfc3cf'), 0.5 + 0.5 * wobble((p[0], p[1] * 0.6, p[2]), 50, 2))
    things.append(finish(surface('fur', blend(0.006, *tufts), (-0.40, 0.76, -0.34), (0.40, 1.26, 0.56), 0.0090, 8500), fur, 0.15, 0.7, 0.2))
    # Shirt front, and a tie that has to go the long way round.
    shirt = surface('shirt', lambda p: np.maximum(belly(p) - 0.008, np.maximum(np.abs(p[..., 0]) - 0.15 * np.clip((p[..., 1] - 0.88) / 0.2, 0, 1), np.maximum(0.88 - p[..., 1], -p[..., 2]))), (-0.2, 0.86, 0.0), (0.2, 1.18, 0.52), 0.010, 1200)
    things.append(finish(shirt, '#efe8de', 0.25, 0.1))
    spots = [(0, 1.050), (0, 1.00), (0, 0.93), (0, 0.85), (0, 0.79), (0, 0.755)]
    tie = blend(0.008, egg((0, 1.055, front(0, 1.055) + 0.030), (0.036, 0.030, 0.024)), stroke([(x, y, front(x, y) + 0.014) for x, y in spots], [0.018, 0.026, 0.036, 0.044, 0.030, 0.010]))
    things.append(finish(surface('tie', tie, (-0.08, 0.72, 0.1), (0.08, 1.10, 0.56), 0.008, 1300), lambda p, n: linear('#8f1626') if math.sin((p[1] + p[0] * 0.8) * 130) > -0.35 else linear('#e9b44a'), 0.7, 0.2))
    # Buttons, all of them holding on for dear life.
    for y in (0.68, 0.59, 0.50):
        for s in (-1, 1):
            things.append(ball((s * 0.055, y, front(s * 0.055, y) + 0.005), 0.019, GOLD, 0.95, 14, (1, 1, 0.55)))
    # A chain you could moor a boat with.
    for s in (-1, 1):
        chain = [(s * x, 0.665 - 0.085 * math.sin((x - 0.05) / 0.17 * math.pi), front(s * x, 0.65) + 0.020) for x in np.linspace(0.05, 0.22, 15)]
        things.append(wire(chain, [0.0125 if i % 2 else 0.0080 for i in range(15)], GOLD, 0.97, 7))
    things.append(ball((-0.225, 0.662, front(-0.225, 0.662) + 0.020), 0.040, GOLD, 0.97, 20, (1, 1, 0.45)))
    return things


def sleeve():
    """One arm, hanging: sleeve, cuff, and a hand made for holding forms."""
    cloth = blend(0.02, stroke([(0, -0.01, 0), (0.004, -0.17, -0.012), (0, -0.315, 0.012)], [0.098, 0.084, 0.076]), egg((0, -0.13, 0.02), (0.085, 0.06, 0.080)))

    def folds(p, n):
        f = 0.5 + 0.5 * math.sin(p[1] * 70 + p[2] * 30) * math.exp(-((p[1] + 0.17) / 0.07) ** 2)
        return mix(COAT, COAT_LIGHT, 0.1 + 0.5 * f)
    things = [finish(surface('sleeve', cloth, (-0.13, -0.42, -0.13), (0.13, 0.12, 0.13), 0.010, 1700), folds, 0.22, 0.55)]
    things.append(lathe([(0.03, -0.32), (0.070, -0.322), (0.074, -0.33), (0.072, -0.382), (0.064, -0.387), (0.03, -0.38)], 22, '#fffaf0', 0.25, (0, 0, 0.012)))
    things.append(ball((0.073, -0.355, 0.012), 0.013, GOLD, 0.95, 10))
    fingers = [stroke([(0.004, -0.435, 0.052 - i * 0.024), (0.010, -0.472 - 0.006 * math.sin(i + 0.6), 0.056 - i * 0.026), (-0.006, -0.503 - 0.010 * math.sin(i * 0.9 + 0.5), 0.054 - i * 0.025)], [0.0205, 0.0190, 0.0125]) for i in range(4)]
    hand = blend(0.010, egg((0, -0.418, 0.014), (0.036, 0.050, 0.056)), stroke([(0, -0.36, 0.012), (0, -0.40, 0.012)], [0.030, 0.034]), *fingers,
                 stroke([(-0.006, -0.398, 0.045), (-0.018, -0.425, 0.078), (-0.020, -0.455, 0.084)], [0.018, 0.0165, 0.0125]))
    def tone(p, n):
        return mix(SKIN, FLUSH, 0.12 + 0.35 * step(-0.47, -0.51, p[1]))
    things.append(finish(surface('hand', hand, (-0.07, -0.55, -0.07), (0.07, -0.33, 0.12), 0.0052, 2200), tone, 0.4, 0.2, 0.25))
    # A ring for every ranch, and he is running out of fingers.
    for i in (0, 1, 3):
        a = 0.462
        z = 0.055 - i * 0.0255
        things.append(lathe([(0.0195, -a - 0.007), (0.0235, -a - 0.004), (0.0235, -a + 0.004), (0.0195, -a + 0.007)], 18, GOLD, 0.97, (0.008, 0, z)))
        things.append(ball((0.033, -a, z), 0.0095, ['#c3202c', '#2fb36b', '', '#7a4fd0'][i], 1, 10))
    return things


def leg():
    def pinstripe(p, n):
        a = math.atan2(p[2], p[0])
        return mix(linear('#3a3f4e'), linear('#8f95a6'), step(0.80, 0.97, math.cos(a * 9))) * (1 + 0.15 * wobble(p, 16, 2))
    cloth = blend(0.02, stroke([(0, 0.08, 0), (0, -0.2, 0.004), (0, -0.46, 0)], [0.098, 0.079, 0.074]), egg((0, -0.455, 0.012), (0.085, 0.028, 0.092)))
    things = [finish(surface('trousers', cloth, (-0.13, -0.52, -0.13), (0.13, 0.2, 0.14), 0.0095, 1500), pinstripe, 0.2, 0.5)]
    shoe = blend(0.03, egg((0, -0.545, 0.0), (0.066, 0.062, 0.075)), egg((0, -0.572, 0.105), (0.064, 0.045, 0.092)))
    flat = lambda p: -soft(-shoe(p), p[..., 1] + 0.600, 0.006)
    things.append(finish(surface('shoe', flat, (-0.1, -0.64, -0.1), (0.1, -0.46, 0.23), 0.007, 1200), lambda p, n: linear('#241a20') if p[1] > -0.592 else linear('#7a4a2c'), 0.88))
    spat = lambda p: np.maximum(shoe(p) - 0.006, np.maximum(p[..., 2] - 0.075, -(p[..., 1] + 0.572)))
    things.append(finish(surface('spat', spat, (-0.1, -0.6, -0.1), (0.1, -0.46, 0.12), 0.007, 700), '#f2ead9', 0.2, 0.3))
    for i in range(3):
        things.append(ball((0.071, -0.50 - i * 0.024, 0.02 + i * 0.004), 0.007, '#241a20', 0.8, 8))
    return things


def hat():
    """Taller than it needs to be, and leaning a little."""
    def lean(p):
        t = max(0.0, p[1] - 1.6)
        return np.array((p[0] + t * t * 0.10, p[1] - 0.02 * p[0] * step(1.6, 2.0, p[1]), p[2] * 1.05 - t * 0.06 - 0.02))
    def brim(p):
        r = math.hypot(p[0], p[2])
        q = p.copy()
        q[1] += step(0.24, 0.40, r) * (0.055 * (p[0] / max(r, 1e-6)) ** 2 - 0.022 * (p[2] / max(r, 1e-6)) ** 2)
        return np.array((q[0], q[1], q[2] * 1.08 - 0.02))
    def silk(p, n):
        nap = 0.5 + 0.5 * wobble((p[0] * 0.6, p[1] * 0.25, p[2] * 0.6), 30, 6)
        return mix(linear('#1c1022'), linear('#43264f'), nap * 0.8)
    crown = [(0.236, 1.605), (0.232, 1.66), (0.228, 1.74), (0.230, 1.82), (0.238, 1.90), (0.250, 1.97), (0.259, 2.015), (0.262, 2.032), (0.257, 2.043), (0.243, 2.046), (0.20, 2.041), (0.10, 2.036)]
    things = [lathe(crown, 44, silk, 0.78, grain=0.12, bend=lean)]
    rim = [(0.20, 1.612), (0.25, 1.616), (0.31, 1.613), (0.36, 1.612), (0.378, 1.618), (0.385, 1.610), (0.380, 1.600), (0.36, 1.597), (0.30, 1.600), (0.22, 1.600)]
    things.append(lathe(rim, 52, silk, 0.78, grain=0.12, bend=brim))
    band = [(0.232, 1.622), (0.2415, 1.624), (0.2405, 1.66), (0.2375, 1.70), (0.2365, 1.712), (0.228, 1.714)]
    things.append(lathe(band, 44, '#1f7a4c', 0.72, grain=0.1, bend=lean))
    # His ticket, always the same one.
    things.append(slab((0.085, 0.115, 0.004), (0.13, 1.725, 0.208), '#fdf6e3', 0.2, 0, 0.55, tilt=-0.12))
    for i, w in enumerate((0.055, 0.045, 0.055)):
        things.append(slab((w, 0.007, 0.005), (0.1312, 1.752 - i * 0.02, 0.2095), '#b3202c', 0.2, 0, 0.55, tilt=-0.12))
    return things


# ---- His desk ----

def wood(dark='#5a2e17', light='#a5622f', along=0):
    low, high = linear(dark), linear(light)

    def color(p, n):
        q = [p[0], p[1], p[2]]
        q[along] *= 0.09
        g = 0.5 + 0.5 * math.sin(wobble(q, 9, 3) * 13 + q[2] * 40)
        return mix(low, high, 0.2 + 0.5 * g + 0.25 * wobble(q, 60, 2))
    return color


def letters(text, size, at, color, gloss, depth=0.004, flat=False, turn=math.pi):
    curve = bpy.data.curves.new('text', 'FONT')
    curve.body, curve.size, curve.extrude, curve.align_x, curve.resolution_u = text, size, depth, 'CENTER', 3
    thing = bpy.data.objects.new('text', curve)
    bpy.context.collection.objects.link(thing)
    bpy.context.view_layer.objects.active = thing
    bpy.ops.object.select_all(action='DESELECT')
    thing.select_set(True)
    bpy.ops.object.convert(target='MESH')
    thing = bpy.context.object
    thing.data.transform(Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Y') @ (Matrix.Rotation(-math.pi / 2, 4, 'X') if flat else Matrix.Identity(4)))
    return finish(thing, color, gloss)


def paper(at, turn, seed, size=(0.30, 0.40), color='#fbf6ea', marks=None):
    """A sheet that has been handled."""
    nx, nz = 6, 8
    rng = np.random.default_rng(seed)
    corner = rng.uniform(0, 0.02, 4)
    verts, faces = [], []
    for i in range(nx + 1):
        for j in range(nz + 1):
            u, v = i / nx - 0.5, j / nz - 0.5
            lift = sum(c * max(0, (su * u + sv * v) - 0.62) * 3 for c, (su, sv) in zip(corner, ((1, 1), (1, -1), (-1, 1), (-1, -1))))
            verts.append((u * size[0], 0.0012 * math.sin(u * 9 + seed) + lift, v * size[1]))
    for i in range(nx):
        for j in range(nz):
            a = i * (nz + 1) + j
            faces.append((a, a + 1, a + nz + 2, a + nz + 1))
    sheet = make('sheet', verts, faces)
    if sum(p.normal.y for p in sheet.data.polygons) < 0:
        sheet.data.flip_normals()
    modify(sheet, 'SOLIDIFY', thickness=0.003, offset=-1)
    finish(sheet, color, 0.12)
    sheet.data.transform(Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Y'))
    return sheet


def pile(x, z, count, seed, thick):
    """A stack in bundles, none of them straight."""
    rng = np.random.default_rng(seed)
    things, y = [], 0.858
    tones = ['#fbf4e4', '#f3e7cd', '#fffaf0', '#f6d9d2', '#e6ecd8']
    for i in range(count):
        t = rng.uniform(0.7, 1.35) * thick
        turn = rng.uniform(-0.22, 0.22)
        at = (x + rng.uniform(-0.014, 0.014), y + t / 2, z + rng.uniform(-0.014, 0.014))
        tone = linear(tones[int(rng.integers(0, 5))])
        # Lines along the sides: the edges of many sheets.
        color = lambda p, n, tone=tone, y=y: tone * (1 if abs(n[1]) > 0.5 else 0.80 + 0.20 * (int((p[1]) * 420) % 2))
        things.append(slab((0.31, t, 0.41), at, color, 0.12, 0.003, turn, (1, 3, 1)))
        y += t + 0.0008
    things.append(paper((x, y + 0.004, z), rng.uniform(-0.15, 0.15), seed + 5))
    return things, y + 0.005


def desk():
    things = [slab((1.70, 0.05, 0.80), (0, 0.825, 0), wood(), 0.72, 0.016, 0, (34, 1, 16), 0.25),
              slab((1.62, 0.03, 0.72), (0, 0.79, 0), wood('#3d1e10', '#7a4522'), 0.5, 0.008, 0, (12, 1, 4))]
    # Green leather let into the top, with a gold line round it.
    things.append(slab((1.34, 0.008, 0.56), (0, 0.8505, 0), lambda p, n: mix(linear('#17492f'), linear('#24694a'), 0.5 + 0.5 * wobble(p, 11, 1)), 0.38, 0.003, 0, (18, 1, 8), 0.9))
    for sx, sz, x, z in ((1.30, 0.006, 0, 0.262), (1.30, 0.006, 0, -0.262), (0.006, 0.53, 0.647, 0), (0.006, 0.53, -0.647, 0)):
        things.append(slab((sx, 0.003, sz), (x, 0.8555, z), GOLD, 0.85, 0))
    for x in (-0.835, 0.835):
        for z in (-0.385, 0.385):
            things.append(slab((0.06, 0.058, 0.06), (x, 0.825, z), GOLD, 0.92, 0.012))
    # Front: a frame, two sunk panels, and a plate that says who is asking.
    things.append(slab((1.54, 0.46, 0.03), (0, 0.555, -0.335), wood(), 0.6, 0.008, 0, (18, 6, 1), 0.25))
    for x in (-0.55, 0.55):
        things.append(slab((0.36, 0.34, 0.02), (x, 0.555, -0.350), wood('#6b3a1d', '#b9743a'), 0.7, 0.009, 0, (6, 6, 1), 0.25))
    things.append(slab((0.58, 0.17, 0.018), (0, 0.585, -0.354), GOLD, 0.9, 0.007, 0, (6, 3, 1)))
    things.append(letters('TAX DEPT.', 0.098, (0, 0.553, -0.364), '#3a2010', 0.4))
    # Turned legs on brass feet, with a stretcher between them.
    for x in (-0.74, 0.74):
        for z in (-0.30, 0.30):
            legs = [(0.034, 0.78), (0.036, 0.70), (0.026, 0.68), (0.036, 0.655), (0.030, 0.60), (0.024, 0.40), (0.021, 0.24), (0.031, 0.215), (0.022, 0.19), (0.019, 0.08)]
            things.append(lathe(legs[::-1], 16, wood(along=1), 0.65, (x, 0, z)))
            things.append(lathe([(0.012, 0.0), (0.024, 0.004), (0.026, 0.03), (0.022, 0.085), (0.015, 0.088)], 14, GOLD, 0.92, (x, 0, z)))
    for x in (-0.74, 0.74):
        things.append(slab((0.024, 0.03, 0.58), (x, 0.215, 0), wood(along=2), 0.5, 0.006, 0, (1, 1, 5)))
    # Grandpa's file, and everybody else's.
    a, top = pile(-0.50, 0.02, 11, 3, 0.040)
    b, top_b = pile(0.02, 0.07, 5, 8, 0.030)
    things += a + b
    things.append(letters('OVERDUE', 0.062, (-0.50, top + 0.003, -0.02), '#c3202c', 0.2, 0.0008, True, math.pi + 0.25))
    # A banker's lamp.
    lamp = np.array((0.60, 0.85, 0.14))
    things.append(lathe([(0.02, 0.0), (0.105, 0.002), (0.110, 0.012), (0.098, 0.024), (0.045, 0.034), (0.026, 0.05), (0.016, 0.075), (0.02, 0.09), (0.012, 0.11), (0.011, 0.27), (0.017, 0.28), (0.017, 0.30), (0.008, 0.306)], 26, GOLD, 0.94, lamp))
    shade_ = []
    for i in range(21):
        x = -0.165 + 0.33 * i / 20
        end = 1 - 0.30 * abs(i / 10 - 1) ** 4
        shade_.append([(x + lamp[0], lamp[1] + 0.30 + math.sin(t) * 0.088 * end - 0.018, lamp[2] - 0.035 + math.cos(t) * 0.092 * end) for t in np.linspace(-0.12, math.pi + 0.12, 15)])
    verts = [p for r in shade_ for p in r]
    faces = [(i * 15 + k, i * 15 + k + 1, (i + 1) * 15 + k + 1, (i + 1) * 15 + k) for i in range(20) for k in range(14)] + [tuple(range(15)), tuple(range(300, 315))]
    glass = make('shade', verts, faces)
    modify(glass, 'SOLIDIFY', thickness=0.007)
    things.append(finish(glass, lambda p, n: mix(linear('#0d6a3c'), linear('#2fb36b'), step(0, 0.09, p[1] - lamp[1] - 0.29)), 0.97, 0, 0.3))
    things.append(wire([lamp + (0.09, 0.29, -0.035), lamp + (0.09, 0.22, -0.035)], 0.003, GOLD, 0.9, 5))
    things.append(ball(lamp + (0.09, 0.215, -0.035), 0.009, GOLD, 0.9, 8))
    # The stamp, on its pad.
    pad = np.array((0.34, 0.856, -0.20))
    things.append(slab((0.17, 0.022, 0.12), pad + (0, 0.011, 0), '#2b2230', 0.6, 0.005, 0.25))
    things.append(slab((0.145, 0.006, 0.095), pad + (0, 0.0225, 0), '#8f1420', 0.3, 0.002, 0.25))
    things.append(slab((0.10, 0.026, 0.062), pad + (0, 0.040, 0), wood('#6b3a1d', '#c98247'), 0.6, 0.005, 0.25))
    things.append(lathe([(0.012, 0.052), (0.016, 0.056), (0.012, 0.072), (0.013, 0.085), (0.026, 0.110), (0.031, 0.130), (0.028, 0.150), (0.015, 0.162), (0.004, 0.165)], 20, '#b3202c', 0.93, pad))
    # Ink and a quill.
    ink = np.array((-0.20, 0.855, -0.20))
    things.append(lathe([(0.02, 0.0), (0.040, 0.002), (0.043, 0.012), (0.040, 0.034), (0.022, 0.046), (0.018, 0.056), (0.024, 0.060), (0.022, 0.066), (0.012, 0.064)], 20, '#1f3f7a', 0.96, ink))
    quill = [ink + (0.01 + 0.16 * t ** 1.3, 0.04 + 0.30 * t, 0.02 - 0.04 * t) for t in np.linspace(0, 1, 12)]
    things.append(wire(quill, [0.0042 * (1 - t * 0.7) for t in np.linspace(0, 1, 12)], '#f4e6c8', 0.4, 5))
    verts, faces = [], []
    for i in range(13):
        t = i / 12
        c = ink + (0.01 + 0.16 * (0.3 + 0.7 * t) ** 1.3, 0.04 + 0.30 * (0.3 + 0.7 * t), 0.02 - 0.04 * (0.3 + 0.7 * t))
        w = 0.034 * math.sin(min(1, t * 0.93 + 0.07) * math.pi) ** 0.6 * (0.86 + 0.14 * (i % 2))
        verts += [c + (-w * 0.9, w * 0.45 - 0.01, 0.006), c, c + (w * 0.9, -w * 0.45 - 0.01, 0.006)]
        if i:
            for k in (0, 1):
                j = (i - 1) * 3 + k
                faces.append((j, j + 1, j + 4, j + 3))
    feather = make('feather', verts, faces)
    modify(feather, 'SOLIDIFY', thickness=0.003)
    things.append(finish(feather, lambda p, n: mix(linear('#fffaf0'), linear('#d8566a'), step(1.05, 1.2, p[1])), 0.25, 0, 0.4))
    # A bell, in case somebody is waiting.
    bell = np.array((0.15, 0.855, -0.24))
    things.append(lathe([(0.01, 0.0), (0.045, 0.001), (0.047, 0.010), (0.040, 0.013), (0.041, 0.018), (0.038, 0.034), (0.026, 0.047), (0.008, 0.053), (0.004, 0.060), (0.0015, 0.062)], 24, GOLD, 0.97, bell))
    # His name, facing you.
    things.append(slab((0.30, 0.062, 0.035), (-0.50, 0.888, -0.31), wood('#4a2412', '#8a4d25'), 0.7, 0.008, 0, (4, 1, 1)))
    things.append(slab((0.27, 0.044, 0.004), (-0.50, 0.889, -0.329), GOLD, 0.92, 0.0))
    things.append(letters('MR. PINCH', 0.040, (-0.50, 0.8755, -0.331), '#2a1810', 0.3, 0.0012))
    return things


bpy.ops.wm.read_factory_settings(use_empty=True)
for name, build, reach, floor in (('pinch-body', lambda: head() + hair() + torso(), 0.14, None), ('pinch-cold', lambda: eyes(True), 0.04, None), ('pinch-warm', lambda: eyes(False), 0.04, None), ('pinch-gape', lambda: gape() + hair(), 0.10, None), ('pinch-trunk', torso, 0.14, None), ('pinch-arm', sleeve, 0.08, None), ('pinch-leg', leg, 0.12, -0.62), ('pinch-hat', hat, 0.2, None), ('desk', desk, 0.22, 0.0)):
    if ONLY and name not in ONLY:
        continue
    things = build()
    shade(things, reach, floor, 0.9)
    write(OUT, name, things)
