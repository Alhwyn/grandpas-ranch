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
from kit import blend, carve, egg, linear, loft, make, modify, paint, paint_skin, shade, soft, stroke, surface, wobble, write

OUT = sys.argv[1]
ONLY = sys.argv[3:]
TAU = math.tau
mix = lambda a, b, t: a * (1 - t) + b * t
step = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


both = lambda make_one: [make_one(-1), make_one(1)]


def finish(thing, color, gloss=0.2, grain=0.0, thin=0.0):
    paint(thing, color if callable(color) else (lambda p, n, c=linear(color): c))
    paint_skin(thing, gloss, grain, thin)
    return thing


def ball(at, r, color, gloss=0.5, sides=16, squash=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=sides, ring_count=max(6, sides // 2), radius=1)
    thing = bpy.context.object
    for v in thing.data.vertices:
        v.co = Vector((v.co.x * r * squash[0] + at[0], v.co.z * r * squash[1] + at[1], -v.co.y * r * squash[2] + at[2]))
    return finish(thing, color, gloss)


def lathe(profile, sides, color, gloss, at=(0, 0, 0), grain=0.0, bend=None):
    rings = []
    for r, y in profile:
        ring = [(math.cos(k / sides * TAU) * r, y, math.sin(k / sides * TAU) * r) for k in range(sides)]
        if bend:
            ring = [bend(np.array(p)) for p in ring]
        rings.append([tuple(np.array(p) + at) for p in ring])
    return finish(make('lathe', *loft(rings)), color, gloss, grain)


def wire(points, r, color, gloss, sides=7, closed=False):
    pts = [np.array(p, float) for p in points]
    n = len(pts)
    rings = []
    for i, p in enumerate(pts):
        a, b = (pts[(i - 1) % n], pts[(i + 1) % n]) if closed else (pts[max(i - 1, 0)], pts[min(i + 1, n - 1)])
        along = (b - a) / (np.linalg.norm(b - a) + 1e-9)
        u = np.cross(along, (0.1, 0.25, 0.96)); u /= np.linalg.norm(u) + 1e-9
        w = np.cross(along, u)
        rr = r[i] if not np.isscalar(r) else r
        rings.append([tuple(p + (u * math.cos(k / sides * TAU) + w * math.sin(k / sides * TAU)) * rr) for k in range(sides)])
    if closed:
        rings.append(rings[0])
    return finish(make('wire', *loft(rings, not closed)), color, gloss)


def slab(size, at, color, gloss, soft_edge=0.01, turn=0.0, cuts=(1, 1, 1), grain=0.0, tilt=0.0):
    """A board with softened edges, cut finely enough to be shaded."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    thing = bpy.context.object
    for v in thing.data.vertices:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if soft_edge:
        modify(thing, 'BEVEL', width=min(soft_edge, min(size) * 0.45), segments=2, limit_method='NONE')
    for axis, count in enumerate(cuts):
        for i in range(1, count):
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            normal = [0, 0, 0]; normal[axis] = 1
            where = [0, 0, 0]; where[axis] = (i / count - 0.5) * size[axis]
            bpy.ops.mesh.bisect(plane_co=where, plane_no=normal)
            bpy.ops.object.mode_set(mode='OBJECT')
    finish(thing, color, gloss, grain)
    spin = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Y') @ Matrix.Rotation(tilt, 4, 'X')
    thing.data.transform(spin)
    return thing


# ---- Mr. Pinch ----

SKIN, FLUSH, HAIR = linear('#e3a27c'), linear('#c95e48'), linear('#c9c6cc')
COAT, COAT_LIGHT = linear('#271a30'), linear('#46324f')
VEST, VEST_LIGHT = linear('#1f6b45'), linear('#2f8f5c')
GOLD = '#e8a62a'
EYE = (0.088, 1.462, 0.196)


def skin_color(p, n):
    c = SKIN * (1 + 0.10 * wobble(p, 9, 2))
    nose = math.exp(-(np.linalg.norm((p - (0, 1.385, 0.36)) / (0.075, 0.06, 0.09)) ** 2))
    cheeks = sum(math.exp(-(np.linalg.norm((p - (s * 0.158, 1.36, 0.17)) / 0.065) ** 2)) for s in (-1, 1))
    ears = step(0.225, 0.275, abs(p[0])) if 1.33 < p[1] < 1.55 else 0
    c = mix(c, FLUSH, min(0.8, nose * 0.62 + cheeks * 0.5 + ears * 0.5))
    tired = sum(math.exp(-(np.linalg.norm((p - (s * 0.088, 1.412, 0.235)) / (0.055, 0.022, 0.06)) ** 2)) for s in (-1, 1))
    return mix(c, linear('#a0607a'), min(0.5, tired * 0.5))


def head():
    shape = blend(0.05,
        egg((0, 1.475, -0.01), (0.232, 0.225, 0.232)),
        egg((0, 1.335, 0.035), (0.165, 0.155, 0.165)),
        *both(lambda s: egg((s * 0.125, 1.362, 0.105), (0.082, 0.07, 0.085))),
        egg((0, 1.222, 0.095), (0.07, 0.05, 0.06)))
    brow = blend(0.03, shape, stroke([(-0.14, 1.535, 0.165), (0, 1.522, 0.212), (0.14, 1.535, 0.165)], 0.028))
    sockets = lambda p: np.minimum(*[egg((s * 0.088, 1.462, 0.25), (0.066, 0.05, 0.05))(p) for s in (-1, 1)])
    face = carve(0.02, brow, sockets)
    # A long nose that leads the way.
    face = blend(0.022, face, stroke([(0, 1.495, 0.215), (0, 1.445, 0.285), (0, 1.392, 0.345)], [0.022, 0.034, 0.05]),
                 *both(lambda s: egg((s * 0.036, 1.383, 0.302), (0.027, 0.024, 0.032))))
    ear = lambda s: carve(0.012, egg((s * 0.247, 1.432, -0.015), (0.034, 0.078, 0.052)), egg((s * 0.282, 1.437, 0.008), (0.022, 0.05, 0.03)))
    face = blend(0.015, face, *both(ear), stroke([(0, 1.08, -0.01), (0, 1.25, 0)], 0.068))
    lip = stroke([(-0.045, 1.272, 0.196), (0, 1.278, 0.208), (0.045, 1.272, 0.196)], 0.014)
    face = blend(0.012, face, lip)
    things = [finish(surface('head', face, (-0.32, 1.05, -0.27), (0.32, 1.74, 0.43), 0.0075, 5200), skin_color, 0.42, 0.22, 0.25)]
    mouth = wire([(-0.05 + 0.01 * i, 1.291 - 0.012 * ((i - 5) / 5) ** 2, 0.200 + 0.011 * (1 - ((i - 5) / 5) ** 2)) for i in range(11)], 0.006, '#6b2430', 0.3, 6)
    things.append(mouth)
    for s in (-1, 1):
        x, y, z = s * EYE[0], EYE[1], EYE[2]
        look = Vector((-s * 0.05, -0.03, 1)).normalized()

        def white(p, n, c=np.array((x, y, z))):
            d = (p - c) / 0.052
            a = d @ np.array(look)
            if a > 0.955: return linear('#15101c')
            if a > 0.80: return mix(linear('#1f6f8a'), linear('#4fb3c4'), step(0.95, 0.8, a))
            if a > 0.775: return linear('#17404f')
            return linear('#fbf6ee')
        # Rings run round the iris, so its edge stays clean.
        bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=48, radius=0.052)
        eye = bpy.context.object
        eye.data.transform(Matrix.Translation((x, y, z)) @ Vector((0, 0, 1)).rotation_difference(look).to_matrix().to_4x4())
        things.append(finish(eye, white, 0.97))
        things.append(ball((x + 0.012, y + 0.016, z + 0.0495), 0.0075, '#ffffff', 1, 8))
        # Lids that have seen thirty-one years of forms.
        for top, cut in ((True, 0.30), (False, -0.62)):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=0.0575)
            lid = bpy.context.object
            lid.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
            slope = Vector((s * (0.22 if top else -0.1), 1 if top else -1, 0.10 if top else 0)).normalized()
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.bisect(plane_co=slope * (0.0575 * (cut if top else -cut)), plane_no=slope, clear_inner=True)
            bpy.ops.object.mode_set(mode='OBJECT')
            modify(lid, 'SOLIDIFY', thickness=0.0055, offset=-1)
            lid.data.transform(Matrix.Translation((x, y, z)))
            things.append(finish(lid, lambda p, n: mix(SKIN, FLUSH, 0.28) * 0.95, 0.4, 0.15, 0.2))
    # Glasses that slid down long ago.
    for s in (-1, 1):
        ring = [(s * 0.079 + math.cos(a) * 0.055, 1.418 + max(-1, min(0.42, math.sin(a))) * 0.047, 0.286 - 0.2 * abs(math.cos(a) * 0.055 + 0.03 * 1) ** 1.5) for a in np.linspace(0, TAU, 40, endpoint=False)]
        things.append(wire(ring, 0.0052, GOLD, 0.92, 6, True))
        things.append(wire([(s * 0.133, 1.432, 0.272), (s * 0.19, 1.442, 0.20), (s * 0.236, 1.452, 0.10), (s * 0.250, 1.462, 0.02)], 0.0045, GOLD, 0.92, 6))
    things.append(wire([(-0.026, 1.436, 0.285), (-0.014, 1.447, 0.305), (0, 1.451, 0.312), (0.014, 1.447, 0.305), (0.026, 1.436, 0.285)], 0.005, GOLD, 0.92, 6))
    return things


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
            locks.append(stroke([(s * 0.008, 1.337 - f * 0.012, 0.262 - f * 0.018), (s * 0.055, 1.332 - f * 0.026, 0.262 - f * 0.018), (s * 0.108, 1.300 - f * 0.012, 0.226 - f * 0.012),
                                 (s * 0.160, 1.292 + f * 0.004, 0.186), (s * 0.198, 1.318 + f * 0.004, 0.168), (s * 0.203, 1.346, 0.172), (s * 0.184, 1.352, 0.180)],
                                [0.017, 0.022, 0.018, 0.0125, 0.0095, 0.0075, 0.005]))
        return blend(0.0025, *locks)
    things.append(finish(surface('moustache', lambda p: soft(half(-1)(p), half(1)(p), 0.006), (-0.24, 1.25, 0.12), (0.24, 1.38, 0.31), 0.0042, 3000), hair_color, 0.45, 0.25))
    # Eyebrows, both doubtful.
    for s in (-1, 1):
        lift = 0.012 if s > 0 else 0
        tufts = [stroke([(s * (0.03 + i * 0.019), 1.522 + lift * 1.2 + 0.013 * math.sin(i / 6 * 3), 0.238 - (i / 6) ** 2 * 0.05), (s * (0.058 + i * 0.021), 1.541 + lift + 0.016 * math.sin(i / 6 * 3) - i * 0.0018, 0.246 - (i / 6) ** 2 * 0.066)], [0.0135, 0.0065]) for i in range(7)]
        things.append(finish(surface('brow', blend(0.004, *tufts), (min(s * 0.0, s * 0.22), 1.49, 0.12), (max(s * 0.0, s * 0.22), 1.60, 0.28), 0.0042, 900), hair_color, 0.45, 0.25))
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
        locks.append(stroke([(s * 0.222, 1.53, 0.05), (s * 0.226, 1.44, 0.075), (s * 0.196, 1.345, 0.10), (s * 0.186, 1.30, 0.12)], [0.018, 0.024, 0.026, 0.008]))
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
    belly = blend(0.06, egg((0, 1.06, 0), (0.172, 0.125, 0.135)), egg((0, 0.90, 0.022), (0.198, 0.19, 0.172)), egg((0, 0.75, 0.0), (0.186, 0.12, 0.152)))
    def vest_color(p, n):
        stripe = 0.5 + 0.5 * math.sin(p[0] * 150)
        return mix(VEST, VEST_LIGHT, step(0.55, 0.9, stripe)) * (1 + 0.1 * wobble(p, 20, 1))
    things = [finish(surface('vest', belly, (-0.25, 0.6, -0.2), (0.25, 1.22, 0.24), 0.01, 2200), vest_color, 0.35, 0.3)]
    # The coat hangs over it, open in front, with tails behind.
    shoulders = blend(0.05, belly, *both(lambda s: egg((s * 0.185, 1.105, -0.005), (0.075, 0.062, 0.075))), stroke([(0, 0.86, -0.06), (0, 0.66, -0.06)], [0.17, 0.185]))

    def coat(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        shell = shoulders(p) - 0.022
        # Narrow at the top button, wide below it.
        gap = np.where(y > 0.93, 0.045 + np.clip(y - 0.93, 0, 1) * 0.42, 0.045 + np.clip(0.93 - y, 0, 1) * 0.75)
        front = np.where(z > -0.02, gap - np.abs(x), -0.05)
        tails = stroke([(-0.095, 0.72, -0.125), (-0.10, 0.52, -0.155), (-0.09, 0.38, -0.165)], [0.075, 0.066, 0.05])(p)
        tails = np.minimum(tails, stroke([(0.095, 0.72, -0.125), (0.10, 0.52, -0.155), (0.09, 0.38, -0.165)], [0.075, 0.066, 0.05])(p))
        # Tails are cloth, not cushions.
        flat = np.abs(z + 0.10 + (0.72 - y) * 0.16) - 0.030
        tails = -soft(-tails, -flat, 0.012)
        whole = soft(shell, tails, 0.02)
        whole = -soft(-whole, -(0.655 - y - np.clip(-z, 0, 1) * 1.6), 0.012)
        return -soft(-whole, -front, 0.012)

    def cloth(p, n):
        fold = 0.5 + 0.5 * wobble((p[0], p[1] * 0.5, p[2]), 10, 4)
        return mix(COAT, COAT_LIGHT, 0.15 + 0.6 * fold)
    things.append(finish(surface('coat', coat, (-0.32, 0.3, -0.27), (0.32, 1.23, 0.26), 0.0085, 6200), cloth, 0.22, 0.55))
    front = lambda x, y: float(max((z for z in np.arange(0.05, 0.26, 0.004) if belly(np.array((x, y, z))) < 0), default=0.05))
    for s in (-1, 1):  # lapels, in satin
        lapel = [(s * 0.052, 0.94), (s * 0.085, 1.0), (s * 0.122, 1.07), (s * 0.112, 1.135), (s * 0.082, 1.185)]
        line = [(x, y, front(x, y) + 0.016) for x, y in lapel]
        flat = surface('lapel', blend(0.012, stroke(line, [0.014, 0.027, 0.038, 0.030, 0.022])), (-0.2, 0.9, 0.02), (0.2, 1.23, 0.24), 0.007, 800)
        things.append(finish(flat, '#4a3058', 0.7, 0.1))
    # Shirt, wing collar and a tie knotted once, in 1994.
    collar = [(0.080 + 0.012 * step(1.19, 1.255, y), y) for y in np.linspace(1.165, 1.252, 6)] + [(0.083, 1.254), (0.072, 1.245)]
    things.append(lathe(collar, 30, '#fbf7ef', 0.3, (0, 0, 0.0), 0.1))
    for s in (-1, 1):
        wing = make('wing', [(s * 0.004, 1.25, 0.093), (s * 0.052, 1.253, 0.080), (s * 0.058, 1.195, 0.105), (s * 0.018, 1.185, 0.122)], [(0, 1, 2, 3)])
        modify(wing, 'SOLIDIFY', thickness=0.007)
        things.append(finish(wing, '#fffdf6', 0.3))
    y0 = 1.135
    shirt = surface('shirt', blend(0.02, egg((0, 1.10, front(0, 1.10) - 0.018), (0.075, 0.10, 0.03))), (-0.1, 0.98, 0.05), (0.1, 1.22, 0.2), 0.008, 500)
    things.append(finish(shirt, '#f8f3ea', 0.25, 0.1))
    tie = blend(0.008, egg((0, 1.172, 0.128), (0.026, 0.022, 0.018)), stroke([(0, 1.155, 0.135), (0, 1.09, front(0, 1.09) + 0.016), (0, 1.0, front(0, 1.0) + 0.012), (0, 0.965, front(0, 0.965) + 0.006)], [0.014, 0.024, 0.032, 0.012]))
    things.append(finish(surface('tie', tie, (-0.06, 0.93, 0.08), (0.06, 1.21, 0.24), 0.006, 900), lambda p, n: linear('#b3202c') if math.sin((p[1] + p[0] * 0.8) * 170) > -0.35 else linear('#e9b44a'), 0.6, 0.2))
    for y in (0.93, 0.875, 0.82, 0.765):
        things.append(ball((0, y, front(0, y) + 0.004), 0.0125, GOLD, 0.92, 12, (1, 1, 0.55)))
    # The watch he is never late by.
    chain = [(x, 0.842 - 0.045 * math.sin((x - 0.012) / 0.105 * math.pi), front(x, 0.82) + 0.012) for x in np.linspace(0.012, 0.117, 13)]
    things.append(wire(chain, [0.0062 if i % 2 else 0.0042 for i in range(13)], GOLD, 0.95, 6))
    things.append(ball((0.120, 0.838, front(0.12, 0.838) + 0.008), 0.021, GOLD, 0.95, 16, (1, 1, 0.5)))
    # A folded handkerchief.
    things.append(finish(surface('square', blend(0.004, *[stroke([(-0.135 + i * 0.014, 1.0, 0.150 - i * -0.004), (-0.14 + i * 0.017, 1.034 + (i % 2) * 0.012, 0.150 - i * -0.004)], [0.011, 0.004]) for i in range(4)]), (-0.18, 0.97, 0.1), (-0.05, 1.07, 0.2), 0.005, 400), '#fff8ea', 0.2))
    return things


def sleeve():
    """One arm, hanging: sleeve, cuff, and a hand made for holding forms."""
    cloth = blend(0.02, stroke([(0, -0.01, 0), (0.004, -0.17, -0.012), (0, -0.315, 0.012)], [0.068, 0.056, 0.060]), egg((0, -0.17, 0.02), (0.05, 0.03, 0.045)))

    def folds(p, n):
        f = 0.5 + 0.5 * math.sin(p[1] * 70 + p[2] * 30) * math.exp(-((p[1] + 0.17) / 0.07) ** 2)
        return mix(COAT, COAT_LIGHT, 0.1 + 0.5 * f)
    things = [finish(surface('sleeve', cloth, (-0.1, -0.4, -0.1), (0.1, 0.09, 0.1), 0.009, 1300), folds, 0.22, 0.55)]
    things.append(lathe([(0.03, -0.32), (0.052, -0.322), (0.055, -0.33), (0.054, -0.372), (0.048, -0.376), (0.03, -0.37)], 22, '#fffaf0', 0.25, (0, 0, 0.012)))
    things.append(ball((0.054, -0.35, 0.012), 0.009, GOLD, 0.95, 10))
    fingers = [stroke([(0.004, -0.435, 0.052 - i * 0.024), (0.010, -0.472 - 0.006 * math.sin(i + 0.6), 0.056 - i * 0.026), (-0.006, -0.503 - 0.010 * math.sin(i * 0.9 + 0.5), 0.054 - i * 0.025)], [0.0165, 0.0152, 0.0115]) for i in range(4)]
    hand = blend(0.010, egg((0, -0.415, 0.014), (0.026, 0.045, 0.046)), stroke([(0, -0.36, 0.012), (0, -0.40, 0.012)], [0.030, 0.034]), *fingers,
                 stroke([(-0.006, -0.398, 0.045), (-0.018, -0.425, 0.078), (-0.020, -0.455, 0.084)], [0.018, 0.0165, 0.0125]))
    def tone(p, n):
        return mix(SKIN, FLUSH, 0.12 + 0.35 * step(-0.47, -0.51, p[1]))
    things.append(finish(surface('hand', hand, (-0.07, -0.55, -0.07), (0.07, -0.33, 0.12), 0.0052, 2200), tone, 0.4, 0.2, 0.25))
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
for name, build, reach, floor in (('pinch-body', lambda: head() + hair() + torso(), 0.14, None), ('pinch-arm', sleeve, 0.08, None), ('pinch-leg', leg, 0.12, -0.62), ('pinch-hat', hat, 0.2, None), ('desk', desk, 0.22, 0.0)):
    if ONLY and name not in ONLY:
        continue
    things = build()
    shade(things, reach, floor, 0.9)
    write(OUT, name, things)
