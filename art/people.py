"""Models the pieces that neighbors and helpers are put together from: python people.py <folder>
Name some after `--` to make only those, such as `-- hair-curly`.

Pieces are pale, so the game can tint each one: skin, hair, shirt and trousers
(src/ranch.js). Only eyes, shoes, straw and buttons carry their own colours.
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
PALE = np.array((0.9, 0.9, 0.9))
GOLD = '#e8a62a'
EYES = [(s * 0.088, 1.462, 0.196) for s in (-1, 1)]


# ---- Faces ----

def front(field, x, y, start=0.42):
    """How far forward a shape reaches at a height."""
    z = np.arange(start, 0.0, -0.002)
    inside = np.nonzero(field(np.stack([np.full_like(z, x), np.full_like(z, y), z], -1)) < 0)[0]
    return float(z[inside[0]]) if len(inside) else 0.0


def face(kind):
    jaw, cheek, nose = {
        'round': (((0, 1.345, 0.03), (0.182, 0.142, 0.172)), 0.088, [((0, 1.440, 0.225), 0.018), ((0, 1.408, 0.272), 0.036)]),
        'long': (((0, 1.318, 0.035), (0.155, 0.165, 0.162)), 0.070, [((0, 1.490, 0.212), 0.018), ((0, 1.440, 0.262), 0.026), ((0, 1.398, 0.300), 0.034)]),
        'broad': (((0, 1.332, 0.030), (0.202, 0.148, 0.176)), 0.082, [((0, 1.460, 0.216), 0.022), ((0, 1.405, 0.272), 0.043)]),
    }[kind]
    shape = blend(0.05, egg((0, 1.475, -0.01), (0.234, 0.228, 0.232)), egg(*jaw), *both(lambda s: egg((s * 0.122, 1.368, 0.112), (cheek, cheek * 0.85, cheek))))
    if kind != 'round':
        shape = blend(0.04, shape, egg((0, 1.205 if kind == 'long' else 1.222, 0.095), (0.062, 0.042, 0.055)))
    sockets = lambda p: np.minimum(*[egg((s * 0.088, 1.462, 0.252), (0.064, 0.052, 0.048))(p) for s in (-1, 1)])
    shape = carve(0.02, shape, sockets)
    wide = {'round': 0.022, 'long': 0.024, 'broad': 0.036}[kind]
    tip = nose[-1][0]
    shape = blend(0.02, shape, stroke([n[0] for n in nose], [n[1] for n in nose]), *both(lambda s: egg((s * wide, tip[1] - 0.008, tip[2] - 0.026), (0.021, 0.018, 0.024))))
    ear = lambda s: carve(0.012, egg((s * 0.246, 1.438, -0.015), (0.032, 0.066, 0.046)), egg((s * 0.276, 1.443, 0.006), (0.020, 0.042, 0.027)))
    shape = blend(0.015, shape, *both(ear), stroke([(0, 1.10, -0.01), (0, 1.25, 0)], 0.066))
    # A smile pressed in, with a lip under it.
    low, half, up = {'round': (1.326, 0.066, 0.026), 'long': (1.306, 0.058, 0.020), 'broad': (1.318, 0.076, 0.024)}[kind]
    line = [(half * t, low + up * abs(t) ** 1.8) for t in np.linspace(-1, 1, 13)]
    mouth = [(x, y, front(shape, x, y)) for x, y in line]
    groove = stroke([(x, y, z + 0.005) for x, y, z in mouth], [0.006 + 0.006 * (1 - abs(t) ** 2) for t in np.linspace(-1, 1, 13)])
    shape = blend(0.010, shape, stroke([(x * 0.6, y - 0.021, z - 0.006) for x, y, z in mouth[3:10]], 0.010))
    shape = carve(0.006, shape, groove)

    def color(p, n):
        blush = sum(math.exp(-(np.linalg.norm((p - (s * 0.150, 1.366, 0.185)) / 0.055) ** 2)) for s in (-1, 1))
        end = math.exp(-(np.linalg.norm((p - tip) / 0.045) ** 2))
        ears = step(0.228, 0.275, abs(p[0])) if 1.33 < p[1] < 1.55 else 0
        c = mix(PALE, np.array((0.98, 0.50, 0.42)), min(0.75, blush * 0.62 + end * 0.25 + ears * 0.35))
        lip = np.min(np.linalg.norm(np.array([(x * 0.7, y - 0.017, z) for x, y, z in mouth]) - p, axis=1))
        return mix(c, np.array((0.92, 0.42, 0.38)), step(0.022, 0.006, lip) * 0.45)
    things = [finish(surface('head', shape, (-0.31, 1.08, -0.27), (0.31, 1.74, 0.36), 0.0078, 3700), color, 0.42, 0.18, 0.25)]
    # The smile itself, laid into the groove as its own clean shape.
    rings = []
    for t in np.linspace(-1, 1, 25):
        x, y = half * 0.96 * t, low + up * abs(t) ** 1.8
        tall = 0.0016 + 0.0078 * (1 - abs(t) ** 2.4)
        z = front(shape, x, y)
        rings.append([(x, y + math.cos(a) * tall - 0.35 * tall, z + 0.0012 + 0.0022 * math.sin(a)) for a in (k / 8 * TAU for k in range(8))])
    things.append(finish(make('smile', *loft(rings)), lambda p, n: np.array((0.20, 0.030, 0.035)), 0.25))
    for s, (x, y, z) in zip((-1, 1), EYES):  # a cheek pushed up under each eye
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=0.0565)
        under = bpy.context.object
        slope = Vector((s * 0.10, -1, -0.16)).normalized()
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.bisect(plane_co=slope * 0.0345, plane_no=slope, clear_inner=True)
        bpy.ops.object.mode_set(mode='OBJECT')
        modify(under, 'SOLIDIFY', thickness=0.0055, offset=-1)
        under.data.transform(Matrix.Translation((x, y, z)))
        things.append(finish(under, lambda p, n: mix(PALE, np.array((0.95, 0.6, 0.52)), 0.3), 0.4, 0.1, 0.2))
    for s, (x, y, z) in zip((-1, 1), EYES):  # soft lids
        bpy.ops.mesh.primitive_uv_sphere_add(segments=22, ring_count=12, radius=0.0570)
        lid = bpy.context.object
        lid.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
        slope = Vector((s * -0.10, 1, -0.30)).normalized()
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.bisect(plane_co=slope * 0.0180, plane_no=slope, clear_inner=True)
        bpy.ops.object.mode_set(mode='OBJECT')
        modify(lid, 'SOLIDIFY', thickness=0.0055, offset=-1)
        lid.data.transform(Matrix.Translation((x, y, z)))
        things.append(finish(lid, lambda p, n: mix(PALE, np.array((0.95, 0.6, 0.52)), 0.4), 0.4, 0.1, 0.2))
    return things


def eyes(iris, rim):
    things = []
    for s, (x, y, z) in zip((-1, 1), EYES):
        look = Vector((-s * 0.03, -0.02, 1)).normalized()

        def white(p, n, c=np.array((x, y, z))):
            a = (p - c) / 0.052 @ np.array(look)
            if a > 0.83: return linear('#120d14')
            if a > 0.575: return mix(linear(iris[0]), linear(iris[1]), step(0.86, 0.60, a))
            return linear(rim) if a > 0.535 else linear('#f3e9dc')
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=24, radius=0.052)
        eye = bpy.context.object
        eye.data.transform(Matrix.Translation((x, y, z)) @ Vector((0, 0, 1)).rotation_difference(look).to_matrix().to_4x4())
        things.append(finish(eye, white, 0.97))
        things.append(ball((x + 0.014, y + 0.017, z + 0.0480), 0.0085, '#ffffff', 1, 8))
    return things


def lock(p, n):
    """Pale hair, in strands."""
    return PALE * (0.62 + 0.42 * (0.5 + 0.5 * wobble((p[0], p[1] * 0.35, p[2]), 44, 3)))


def brows():
    things = []
    for s in (-1, 1):
        line = [(s * (0.034 + 0.022 * i), 1.556 + 0.012 * math.sin(i / 4 * 2.8) - 0.0035 * i, 0.232 - (i / 4) ** 2 * 0.055) for i in range(5)]
        things.append(finish(surface('brow', stroke(line, [0.012, 0.014, 0.013, 0.011, 0.006]), (min(0, s * 0.18), 1.50, 0.12), (max(0, s * 0.18), 1.60, 0.27), 0.005, 260), lock, 0.4, 0.2))
    return things


# ---- Hair ----

def scalp(grow=0.022, brow=1.592, temple=1.50, nape=1.27, combed='back'):
    """Hair close to the head, down to a hairline, with the marks of a comb."""
    skull = egg((0, 1.475, -0.014), (0.234 + grow, 0.228 + grow, 0.234 + grow))

    def d(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        a = np.arctan2(np.abs(x), z)  # 0 in front, pi behind
        line = np.where(a < 0.9, brow - (brow - temple) * (a / 0.9) ** 3, np.where(a < 1.75, temple + (1.40 - temple) * np.clip((a - 0.9) / 0.4, 0, 1), 1.40 + (nape - 1.40) * np.clip((a - 1.75) / 0.6, 0, 1)))
        if combed == 'back':
            comb = np.sin(np.arctan2(x, y - 1.40) * 30)
        elif combed == 'side':
            comb = np.sin((z * 0.8 + 0.25 * x + 0.5 * (y - 1.5)) * 120)
        else:
            comb = np.sin(np.arctan2(x, z) * 26)
        return -soft(-(skull(p) + comb * 0.0028), y - line, 0.014)
    return d


def strands(points, radii):
    return stroke(points, radii)


def hair(style):
    low, high, faces, cell = (-0.36, 1.16, -0.38), (0.36, 1.80, 0.32), 3000, 0.0085
    if style == 'short':
        locks = []
        for i in range(9):  # brushed up and over
            x = -0.13 + i * 0.030
            locks.append(strands([(x, 1.62, 0.175 - abs(x) * 0.25), (x + 0.025, 1.70 + 0.012 * math.sin(i * 2), 0.150 - abs(x) * 0.2), (x + 0.070, 1.722 - 0.01 * i / 9, 0.06), (x + 0.10, 1.70 - 0.004 * i, -0.04)], [0.022, 0.033, 0.030, 0.008]))
        shape = blend(0.009, scalp(combed='side'), *locks, *both(lambda s: strands([(s * 0.236, 1.52, 0.03), (s * 0.236, 1.40, 0.045)], [0.02, 0.009])))
    elif style == 'bun':
        coil = [(0.075 * math.cos(t * 13) * (1 - t), 1.745 + 0.075 * t, -0.115 + 0.075 * math.sin(t * 13) * (1 - t)) for t in np.linspace(0, 1, 26)]
        loose = both(lambda s: strands([(s * 0.205, 1.56, 0.115), (s * 0.236, 1.45, 0.110), (s * 0.222, 1.35, 0.125)], [0.012, 0.010, 0.004]))
        shape = blend(0.007, scalp(), egg((0, 1.755, -0.115), (0.078, 0.062, 0.078)), strands(coil, [0.030 * (1 - 0.45 * t) for t in np.linspace(0, 1, 26)]), *loose)
        high = (0.36, 1.90, 0.32)
    elif style == 'long':
        low = (-0.40, 0.98, -0.40)
        locks = []
        for i in range(17):
            a = mix(1.45, TAU - 1.45, i / 16)
            out = np.array((math.sin(a), 0, math.cos(a)))
            side = abs(math.sin(a))
            wave = lambda k: 0.012 * math.sin(i * 1.9 + k * 2)
            locks.append(strands([tuple(out * 0.215 + (0, 1.62, -0.01)), tuple(out * 0.262 + (wave(0), 1.48, -0.01)), tuple(out * 0.266 + (wave(1), 1.33, -0.015)), tuple(out * (0.235 + 0.02 * side) + (wave(2), 1.18, -0.05)), tuple(out * 0.205 + (wave(3) * 2, 1.045 + 0.02 * math.sin(i * 2.3), -0.075))], [0.025, 0.038, 0.040, 0.036, 0.009]))
        part_ = both(lambda s: strands([(s * 0.005, 1.722, 0.06), (s * 0.09, 1.685, 0.155), (s * 0.185, 1.60, 0.155), (s * 0.240, 1.48, 0.085), (s * 0.255, 1.36, 0.045)], [0.022, 0.035, 0.038, 0.034, 0.024]))
        shape = blend(0.008, scalp(), *part_, *locks)
        faces = 4200
    elif style == 'curly':
        curls = []
        for i in range(150):
            y = 1 - 1.52 * (i + 0.5) / 150
            r, a = math.sqrt(1 - y * y), i * 2.39996
            x, z = math.cos(a) * r, math.sin(a) * r
            if (z > 0.35 and y < 0.42) or (z > -0.15 and y < 0.02 and abs(x) > 0.5 and z > 0.1):
                continue
            curls.append((x * 0.262, 1.505 + y * 0.262, z * 0.255 - 0.03, 0.040 + 0.010 * math.sin(i * 2.3)))
        curls = np.array(curls)

        def shape(p):
            out = scalp(0.03)(p)
            for x, y, z, r in curls:
                out = soft(out, np.linalg.norm(p - (x, y, z), axis=-1) - r, 0.007)
            return out
        low, high, faces = (-0.38, 1.16, -0.38), (0.38, 1.86, 0.32), 4400
    elif style == 'braids':
        low = (-0.42, 0.98, -0.36)
        knots = []
        for s in (-1, 1):
            for i in range(9):
                t = i / 8
                at = (s * (0.255 + 0.020 * math.sin(t * 3)), 1.405 - 0.325 * t, -0.03 + 0.10 * t)
                twist = 0.014 * (1 if i % 2 else -1)
                size = 0.040 * (1 - 0.35 * t)
                knots += [egg((at[0] + twist, at[1], at[2] + 0.006), (size, size * 0.74, size)), egg((at[0] - twist, at[1] - 0.012, at[2] - 0.006), (size * 0.9, size * 0.7, size * 0.9))]
            knots.append(strands([(s * 0.275, 1.075, 0.07), (s * 0.280, 1.02, 0.08)], [0.022, 0.007]))
        shape = blend(0.004, scalp(combed='down'), *knots)
        faces = 3800
    elif style == 'bob':
        locks = []
        for i in range(19):
            a = mix(1.05, TAU - 1.05, i / 18)
            out = np.array((math.sin(a), 0, math.cos(a)))
            locks.append(strands([tuple(out * 0.20 + (0, 1.65, -0.01)), tuple(out * 0.270 + (0, 1.50, -0.012)), tuple(out * 0.285 + (0, 1.36, -0.012)), tuple(out * 0.255 + (0, 1.265 + 0.008 * math.sin(i * 2), -0.012))], [0.026, 0.038, 0.040, 0.014]))
        fringe = [strands([(-0.11 + i * 0.037, 1.70, 0.09), (-0.125 + i * 0.041, 1.645, 0.195 - abs(i - 3) * 0.012), (-0.118 + i * 0.041, 1.578 + 0.004 * (i % 2), 0.222 - abs(i - 3) * 0.018)], [0.03, 0.028, 0.009]) for i in range(7)]
        shape = blend(0.008, scalp(), *locks, *fringe)
        faces = 4200
    else:  # 'ring': what is left around a bald head
        locks = []
        for i in range(17):
            a = mix(1.35, TAU - 1.35, i / 16)
            out = np.array((math.sin(a), 0, math.cos(a)))
            locks.append(strands([tuple(out * 0.226 + (0, 1.545, -0.012)), tuple(out * 0.250 + (0, 1.46, -0.012)), tuple(out * 0.246 + (0, 1.36 - 0.03 * (abs(math.sin(a)) < 0.8), -0.012))], [0.020, 0.030, 0.014]))
        shape = blend(0.007, *locks)
    return [finish(surface('hair', shape, low, high, cell, faces), lock, 0.45, 0.2)]


def beard():
    locks = []
    for i in range(15):
        a = mix(-1.35, 1.35, i / 14)
        out = np.array((math.sin(a), 0, math.cos(a)))
        k = math.cos(a * 0.9)
        locks.append(strands([tuple(out * (0.205 - 0.01 * k) + (0, 1.375 - 0.085 * k, 0.02)), tuple(out * 0.205 + (0, 1.31 - 0.085 * k, 0.025)), tuple(out * (0.175 + 0.015 * math.sin(i * 2)) + (0, 1.245 - 0.12 * k, 0.045))], [0.026, 0.036, 0.010]))
    lip = both(lambda s: strands([(s * 0.006, 1.358, 0.262), (s * 0.055, 1.346, 0.252), (s * 0.105, 1.312, 0.215)], [0.016, 0.019, 0.010]))
    return [finish(surface('beard', blend(0.007, *locks, *lip), (-0.3, 1.04, -0.05), (0.3, 1.46, 0.32), 0.0075, 3000), lock, 0.4, 0.2)]


def moustache():
    half = lambda s: blend(0.004, *[strands([(s * 0.006, 1.362 - f * 0.008, 0.266 - f * 0.010), (s * 0.050, 1.356 - f * 0.018, 0.258 - f * 0.012), (s * 0.095, 1.334 - f * 0.010, 0.228), (s * 0.116, 1.338, 0.212)], [0.014, 0.018, 0.012, 0.005]) for f in (0, 0.5, 1)])
    return [finish(surface('moustache', blend(0.005, half(-1), half(1)), (-0.15, 1.29, 0.17), (0.15, 1.40, 0.31), 0.0055, 900), lock, 0.4, 0.2)]


def glasses():
    things = []
    for s in (-1, 1):
        things.append(wire([(s * 0.088 + math.cos(a) * 0.066, 1.455 + math.sin(a) * 0.060, 0.262 - 0.9 * max(0, abs(0.088 + s * math.cos(a) * 0.066 * s) - 0.088) ** 1.3) for a in np.linspace(0, TAU, 28, endpoint=False)], 0.0062, '#3a2028', 0.9, 6, True))
        things.append(wire([(s * 0.152, 1.464, 0.232), (s * 0.215, 1.468, 0.14), (s * 0.250, 1.468, 0.02)], 0.0055, '#3a2028', 0.9, 5))
    things.append(wire([(-0.024, 1.462, 0.263), (0, 1.470, 0.270), (0.024, 1.462, 0.263)], 0.006, '#3a2028', 0.9, 6))
    return things


# ---- Clothes ----

BODY = blend(0.06, egg((0, 1.06, 0), (0.180, 0.125, 0.135)), egg((0, 0.90, 0.012), (0.196, 0.19, 0.160)), egg((0, 0.75, 0.0), (0.192, 0.12, 0.158)))
SHOULDERS = blend(0.05, BODY, *both(lambda s: egg((s * 0.180, 1.108, -0.005), (0.074, 0.060, 0.074))))


def shirt(kind):
    def body(p):
        y = p[..., 1]
        folds = 0.004 * np.sin(y * 60 + p[..., 0] * 22) * np.exp(-((y - 0.80) / 0.06) ** 2)
        return -soft(-(SHOULDERS(p) - 0.012 + folds), y - 0.735, 0.01)

    def color(p, n):
        if kind == 'plaid':
            a = p[0] if abs(n[2]) > 0.6 else p[2]
            across, up = 0.5 + 0.5 * math.cos(a * TAU / 0.120), 0.5 + 0.5 * math.cos(p[1] * TAU / 0.120)
            return PALE * (1.08 - 0.40 * step(0.55, 0.8, across) - 0.40 * step(0.55, 0.8, up))
        if kind == 'striped':
            return PALE * (1.08 if math.sin(p[1] * TAU / 0.105) > 0 else 0.55)
        return PALE * (1 + 0.12 * wobble(p, 11, 2))
    things = [finish(surface('shirt', body, (-0.3, 0.70, -0.24), (0.3, 1.23, 0.25), 0.0092, 3000), color, 0.18, 0.5)]
    if kind != 'striped':
        for s in (-1, 1):
            line = [(s * 0.012, 1.150, front(SHOULDERS, 0.0, 1.145) + 0.020), (s * 0.070, 1.182, 0.098), (s * 0.100, 1.205, 0.02), (s * 0.075, 1.215, -0.07), (0, 1.217, -0.092)]
            things.append(finish(surface('collar', stroke(line, [0.018, 0.026, 0.024, 0.022, 0.022]), (-0.14, 1.10, -0.13), (0.14, 1.26, 0.20), 0.007, 420), PALE_COLOR, 0.2, 0.4))
        for y in (1.08, 1.0, 0.92, 0.84):
            things.append(ball((0, y, front(SHOULDERS, 0, y) + 0.014), 0.010, '#ffffff', 0.8, 8, (1, 1, 0.5)))
    else:
        ring = [(0.098 * math.cos(a), 1.188 + 0.018 * -math.sin(a), 0.004 + 0.092 * math.sin(a)) for a in np.linspace(0, TAU, 24, endpoint=False)]
        things.append(wire(ring, 0.014, lambda p, n: PALE, 0.2, 7, True))
    return things


PALE_COLOR = lambda p, n: PALE


def denim(p, n):
    return PALE * (0.92 + 0.16 * wobble(p, 60, 1) + 0.14 * wobble(p, 7, 4))


def trousers():
    hips = lambda p: -soft(-(BODY(p) - 0.018), np.abs(p[..., 1] - 0.70) - 0.092, 0.012)
    things = [finish(surface('hips', blend(0.02, hips, *both(lambda s: stroke([(s * 0.105, 0.68, 0), (s * 0.115, 0.61, 0)], 0.094))), (-0.26, 0.50, -0.24), (0.26, 0.82, 0.25), 0.010, 1300), denim, 0.18, 0.7)]
    return things


def belt():
    ring = [(0.209 * math.cos(a), 0.782, 0.006 + 0.176 * math.sin(a)) for a in np.linspace(0, TAU, 30, endpoint=False)]
    things = [wire(ring, 0.019, '#6b3a1c', 0.6, 8, True)]
    things.append(slab((0.062, 0.050, 0.016), (0, 0.782, 0.202), GOLD, 0.9, 0.006))
    return things


def overalls():
    """Bib, straps and hips in one, worn over a shirt."""
    grow = lambda p: SHOULDERS(p) - 0.026
    def cloth(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        # Low at the back, high in front, scooped under the arms.
        top = np.where(z > 0, 1.045, 0.93) - np.clip(np.abs(x) - 0.095, 0, 1) * 2.4
        top = np.maximum(top, 0.80)
        shell = -soft(-grow(p), top - y, 0.010)
        return -soft(-shell, y - 0.61, 0.012)
    legs = both(lambda s: stroke([(s * 0.105, 0.68, 0), (s * 0.115, 0.61, 0)], 0.096))
    things = [finish(surface('bib', blend(0.02, cloth, *legs), (-0.28, 0.50, -0.26), (0.28, 1.10, 0.27), 0.0092, 2600), denim, 0.18, 0.7)]
    top = lambda x, y: front(grow, x, y)
    for s in (-1, 1):
        line = [(s * 0.082, 1.02, top(0.082, 1.02) + 0.004), (s * 0.095, 1.10, top(0.095, 1.10) + 0.006), (s * 0.108, 1.182, 0.065), (s * 0.108, 1.198, -0.015), (s * 0.092, 1.13, -0.128), (s * 0.055, 0.95, -0.176)]
        things.append(finish(surface('strap', lambda p, l=line: np.maximum(stroke(l, 0.024)(p), SHOULDERS(p) - 0.034), (min(s * 0.03, s * 0.15), 0.9, -0.22), (max(s * 0.03, s * 0.15), 1.24, 0.22), 0.0075, 520), denim, 0.18, 0.7))
    pocket = lambda p: np.maximum(np.abs(BODY(p) - 0.032) - 0.008, np.maximum(np.abs(p[..., 0]) - 0.066, np.maximum(np.abs(p[..., 1] - 0.945) - 0.045, -p[..., 2])))
    things.append(finish(surface('pocket', pocket, (-0.09, 0.88, 0.05), (0.09, 1.01, 0.25), 0.006, 420), lambda p, n: denim(p, n) * 1.12, 0.18, 0.7))
    return things


def studs():
    grow = lambda p: SHOULDERS(p) - 0.026
    return [ball((s * 0.082, 1.018, front(grow, 0.082, 1.018) + 0.018), 0.016, GOLD, 0.92, 10, (1, 1, 0.6)) for s in (-1, 1)] \
        + [ball((s * 0.215, 0.80, 0.02), 0.012, GOLD, 0.92, 8, (0.6, 1, 1)) for s in (-1, 1)]


def dress():
    def cloth(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        t = np.clip((0.80 - y) / 0.40, 0, 1)
        a = np.arctan2(z, x)
        r = 0.195 + 0.155 * t ** 0.85 + 0.018 * t * np.cos(a * 9) + 0.004 * np.cos(a * 4)
        skirt = np.maximum((np.sqrt(x * x + (z / 0.88) ** 2) - r) * 0.85, np.maximum(0.405 - y, y - 0.83))
        inner = np.maximum((np.sqrt(x * x + (z / 0.88) ** 2) - r + 0.022) * 0.85, y - 0.62)
        skirt = np.maximum(skirt, -inner)
        top = -soft(-(SHOULDERS(p) - 0.013), y - 1e-3 - 0.80 + 0 * x, 0.012)
        waist = 0.010 * np.exp(-((y - 0.815) / 0.02) ** 2)
        return soft(top, skirt, 0.02) + waist
    def hem(p, n):
        # A pale band round the hem.
        return np.array((1.5, 1.45, 1.35)) if 0.425 < p[1] < 0.462 else PALE * (0.86 + 0.1 * wobble(p, 9, 2))
    things = [finish(surface('dress', cloth, (-0.40, 0.38, -0.36), (0.40, 1.23, 0.36), 0.0095, 4000), hem, 0.2, 0.4)]
    collar = [(0.115 * math.cos(a), 1.178 - 0.028 * max(0, math.sin(a)), 0.012 + 0.112 * math.sin(a)) for a in np.linspace(0, TAU, 26, endpoint=False)]
    things.append(wire(collar, 0.022, lambda p, n: np.array((1.0, 1.0, 0.96)), 0.2, 7, True))
    return things


def apron():
    grow = lambda p: SHOULDERS(p) - 0.030
    def cloth(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        wide = np.where(y > 0.86, 0.105, 0.165 + 0.01 * np.sin(y * 30))
        skin_ = np.abs(np.minimum(grow(p), np.sqrt(x * x + (z / 0.92) ** 2) - 0.212 - np.clip(0.72 - y, 0, 1) * 0.10)) - 0.008
        return np.maximum(np.maximum(skin_, np.abs(x) - wide), np.maximum(np.maximum(0.46 - y, y - 1.06), 0.03 - z))
    def check(p, n):
        return PALE * (0.95 if (math.floor(p[0] / 0.034) + math.floor(p[1] / 0.034)) % 2 else 0.62) if p[1] < 0.50 or p[1] > 1.02 else PALE
    things = [finish(surface('apron', cloth, (-0.2, 0.43, 0.0), (0.2, 1.10, 0.28), 0.0085, 2200), check, 0.2, 0.4)]
    ring = [(0.222 * math.cos(a), 0.865, 0.006 + 0.190 * math.sin(a)) for a in np.linspace(0, TAU, 30, endpoint=False)]
    things.append(wire(ring, 0.011, PALE_COLOR, 0.2, 6, True))
    for s in (-1, 1):
        things.append(wire([(s * 0.09, 1.05, front(grow, 0.09, 1.05) + 0.004), (s * 0.108, 1.13, front(grow, 0.108, 1.13)), (s * 0.095, 1.213, 0.02), (0, 1.232, -0.088)], 0.010, PALE_COLOR, 0.2, 6))
        things.append(finish(surface('bow', blend(0.006, stroke([(0, 0.868, -0.205), (s * 0.055, 0.905, -0.225), (s * 0.085, 0.868, -0.222), (s * 0.02, 0.858, -0.21)], [0.012, 0.018, 0.016, 0.01]), stroke([(0, 0.865, -0.21), (s * 0.045, 0.74, -0.235)], [0.012, 0.017])), (-0.12, 0.7, -0.27), (0.12, 0.94, -0.17), 0.007, 420), PALE_COLOR, 0.2, 0.3))
    things.append(finish(surface('pocket', lambda p: np.maximum(np.abs(np.sqrt(p[..., 0] ** 2 + (p[..., 2] / 0.92) ** 2) - 0.226) - 0.007, np.maximum(np.abs(p[..., 0]) - 0.085, np.maximum(np.abs(p[..., 1] - 0.70) - 0.055, -p[..., 2]))), (-0.11, 0.62, 0.1), (0.11, 0.78, 0.26), 0.0065, 420), lambda p, n: PALE * 1.08, 0.2, 0.4))
    return things


# ---- Limbs: arms hang from the shoulder, legs from the hip ----

def sleeve():
    cloth = lambda p: -soft(-stroke([(0, 0.0, 0), (0.004, -0.13, -0.004), (0.004, -0.235, 0.0)], [0.068, 0.060, 0.064])(p), p[..., 1] + 0.222, 0.010)
    roll = [(0.004 + 0.061 * math.cos(a), -0.222, 0.061 * math.sin(a)) for a in np.linspace(0, TAU, 18, endpoint=False)]
    return [finish(surface('sleeve', cloth, (-0.1, -0.30, -0.1), (0.1, 0.09, 0.1), 0.0095, 760), PALE_COLOR, 0.18, 0.5), wire(roll, 0.016, lambda p, n: PALE * 0.9, 0.18, 7, True)]


def forearm():
    fingers = [stroke([(0.004, -0.435, 0.050 - i * 0.024), (0.010, -0.470 - 0.006 * math.sin(i + 0.6), 0.054 - i * 0.026), (-0.006, -0.498 - 0.010 * math.sin(i * 0.9 + 0.5), 0.052 - i * 0.025)], [0.0170, 0.0158, 0.0125]) for i in range(4)]
    arm = blend(0.012, stroke([(0.004, -0.18, 0), (0.002, -0.27, 0.006), (0, -0.37, 0.012)], [0.048, 0.046, 0.033]), egg((0, -0.415, 0.014), (0.027, 0.045, 0.047)), *fingers,
                stroke([(-0.006, -0.398, 0.045), (-0.018, -0.425, 0.078), (-0.020, -0.455, 0.084)], [0.0185, 0.017, 0.013]))
    return [finish(surface('arm', arm, (-0.07, -0.54, -0.07), (0.07, -0.13, 0.12), 0.0062, 1000), lambda p, n: mix(PALE, np.array((0.98, 0.62, 0.54)), 0.4 * step(-0.46, -0.505, p[1])), 0.4, 0.2, 0.25)]


def leg():
    cloth = blend(0.02, stroke([(0, 0.06, 0), (0, -0.2, 0.004), (0, -0.42, 0)], [0.096, 0.083, 0.078]))
    ring = [(0.079 * math.cos(a), -0.432, 0.079 * math.sin(a)) for a in np.linspace(0, TAU, 20, endpoint=False)]
    return [finish(surface('trousers', lambda p: np.maximum(cloth(p), -0.44 - p[..., 1]), (-0.13, -0.47, -0.13), (0.13, 0.18, 0.13), 0.010, 900), denim, 0.18, 0.7), wire(ring, 0.017, lambda p, n: PALE * 1.12, 0.18, 7, True)]


def bare_leg():
    shape = stroke([(0, 0.02, 0), (0, -0.2, 0.004), (0.0, -0.30, -0.008), (0, -0.46, 0)], [0.066, 0.054, 0.053, 0.038])
    return [finish(surface('leg', shape, (-0.1, -0.52, -0.1), (0.1, 0.12, 0.1), 0.0095, 620), lambda p, n: mix(PALE, np.array((0.98, 0.62, 0.54)), 0.25 * math.exp(-((p[1] + 0.21) / 0.04) ** 2) * (p[2] > 0)), 0.4, 0.15, 0.2)]


def boot():
    shape = blend(0.03, stroke([(0, -0.41, 0), (0, -0.52, 0)], [0.066, 0.064]), egg((0, -0.545, 0.01), (0.070, 0.062, 0.080)), egg((0, -0.568, 0.100), (0.071, 0.050, 0.092)))
    upper = lambda p: -soft(-np.maximum(shape(p), p[..., 1] + 0.408), p[..., 1] + 0.588, 0.004)
    sole = lambda p: np.maximum(shape(p) - 0.009, np.abs(p[..., 1] + 0.598) - 0.013)
    leather = lambda p, n: mix(linear('#5a2c14'), linear('#8f4f26'), 0.5 + 0.5 * wobble(p, 18, 2))
    things = [finish(surface('boot', upper, (-0.1, -0.64, -0.1), (0.1, -0.38, 0.22), 0.0078, 700), leather, 0.62, 0.25), finish(surface('sole', sole, (-0.11, -0.63, -0.11), (0.11, -0.57, 0.23), 0.008, 260), '#2c1a16', 0.3)]
    for i in range(3):
        y, z = -0.468 - i * 0.026, 0.070 + i * 0.016
        things.append(wire([(-0.026, y, z), (0, y + 0.006, z + 0.008), (0.026, y, z)], 0.0052, '#f0dcae', 0.2, 5))
    return things


def shoe():
    shape = blend(0.03, egg((0, -0.555, 0.0), (0.060, 0.050, 0.070)), egg((0, -0.572, 0.090), (0.062, 0.042, 0.086)))
    sock = lathe([(0.040, -0.55), (0.049, -0.52), (0.049, -0.47), (0.054, -0.462), (0.054, -0.440), (0.044, -0.436)], 16, '#fff6e6', 0.15, grain=0.3)
    cut = lambda p: np.maximum(np.maximum(shape(p), -0.606 - p[..., 1]), -(np.linalg.norm((p - (0, -0.50, 0.012)) / (0.055, 0.05, 0.062), axis=-1) - 1) * 0.05)
    things = [sock, finish(surface('shoe', cut, (-0.1, -0.63, -0.1), (0.1, -0.48, 0.2), 0.007, 900), '#7a2430', 0.88)]
    things.append(wire([(-0.056, -0.545, 0.035), (0, -0.520, 0.052), (0.056, -0.545, 0.035)], 0.009, '#7a2430', 0.88, 6))
    return things


# ---- Hats ----

def straw_hat():
    def weave(p, n):
        r = math.hypot(p[0], p[2] + 0.01)
        a = math.atan2(p[2] + 0.01, p[0])
        rows = math.sin((r + p[1] * 1.2) * 300)
        cross = math.sin(a * 46 + (2 if rows > 0 else 0))
        return mix(linear('#c48a35'), linear('#f6d583'), 0.5 + 0.28 * rows + 0.22 * cross)

    def brim(p):
        r = math.hypot(p[0], p[2])
        t = step(0.25, 0.46, r)
        a = math.atan2(p[2], p[0])
        return np.array((p[0] * (1 + 0.012 * math.sin(a * 5)), p[1] + t * (0.060 * math.cos(a) ** 2 - 0.045 * math.sin(a) ** 2 + 0.012 * math.sin(a * 3 + 1)), p[2] * 1.02 - 0.01))
    crown = [(0.262, 1.592), (0.262, 1.63), (0.258, 1.68), (0.248, 1.735), (0.228, 1.782), (0.195, 1.812), (0.150, 1.822), (0.100, 1.812), (0.050, 1.802), (0.012, 1.800)]
    def pinch(p):
        dent = 0.020 * math.exp(-((abs(p[0]) - 0.10) / 0.05) ** 2) * step(1.72, 1.80, p[1]) * (p[2] > 0)
        return np.array((p[0], p[1] - dent, p[2] * 1.04 - 0.01))
    rim = [(0.245, 1.600), (0.30, 1.604), (0.35, 1.603), (0.40, 1.602), (0.440, 1.603), (0.456, 1.609), (0.463, 1.600), (0.456, 1.591), (0.42, 1.590), (0.36, 1.590), (0.30, 1.590), (0.24, 1.588)]
    things = [lathe(crown, 40, weave, 0.3, grain=0.6, bend=pinch), lathe(rim, 52, weave, 0.3, grain=0.6, bend=brim)]
    for i in range(7):  # loose straws
        a = i * 2.4
        at = brim(np.array((math.cos(a) * 0.455, 1.602, math.sin(a) * 0.455)))
        things.append(wire([at, at + (math.cos(a + 0.4) * 0.03, 0.006, math.sin(a + 0.4) * 0.03), at + (math.cos(a + 0.7) * 0.055, -0.004, math.sin(a + 0.7) * 0.055)], 0.0028, '#e9c266', 0.2, 4))
    return things


def hat_band():
    ring = [(0.258, 1.612), (0.2695, 1.614), (0.2675, 1.65), (0.264, 1.672), (0.252, 1.674)]
    things = [lathe(ring, 40, PALE_COLOR, 0.3, grain=0.4, bend=lambda p: np.array((p[0], p[1], p[2] * 1.04 - 0.01)))]
    things.append(finish(surface('knot', blend(0.006, egg((0.262, 1.643, 0.05), (0.016, 0.02, 0.02)), stroke([(0.266, 1.64, 0.05), (0.292, 1.615, 0.085)], [0.012, 0.016]), stroke([(0.266, 1.64, 0.05), (0.296, 1.625, 0.028)], [0.012, 0.016])), (0.22, 1.58, 0.0), (0.33, 1.69, 0.12), 0.006, 300), PALE_COLOR, 0.3, 0.3))
    return things


# ---- The special helpers: a coat to tint, hats, goggles and what they hold ----

def coat():
    """A long coat, open below the belt, with two rows of buttons."""
    def cloth(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        t = np.clip((0.82 - y) / 0.42, 0, 1)
        a = np.arctan2(z, x)
        r = 0.205 + 0.105 * t ** 0.9 + 0.012 * t * np.cos(a * 7)
        ring = np.sqrt(x * x + (z / 0.88) ** 2)
        skirt = np.maximum(np.maximum((ring - r) * 0.9, 0.395 - y), y - 0.84)
        skirt = np.maximum(skirt, -np.maximum((ring - r + 0.024) * 0.9, y - 0.70))
        slit = np.maximum(np.abs(x) - 0.012 - t * 0.055, np.maximum(-z, y - 0.72))
        skirt = np.maximum(skirt, -slit)
        top = -soft(-(SHOULDERS(p) - 0.024), y - 0.80, 0.012)
        return soft(top, skirt, 0.02) + 0.012 * np.exp(-((y - 0.83) / 0.02) ** 2)
    color = lambda p, n: PALE * (0.95 + 0.10 * wobble(p, 10, 2) - 0.25 * (abs(p[1] - 0.415) < 0.012))
    things = [finish(surface('coat', cloth, (-0.37, 0.37, -0.33), (0.37, 1.24, 0.33), 0.0095, 4200), color, 0.25, 0.4)]
    grow = lambda p: SHOULDERS(p) - 0.026
    for s in (-1, 1):
        line = [(s * 0.016, 1.02, front(grow, 0.016, 1.02) + 0.008), (s * 0.055, 1.11, front(grow, 0.055, 1.11) + 0.010), (s * 0.105, 1.190, 0.075), (s * 0.110, 1.222, 0.0), (s * 0.075, 1.232, -0.080), (0, 1.234, -0.105)]
        things.append(finish(surface('lapel', stroke(line, [0.012, 0.034, 0.034, 0.030, 0.028, 0.028]), (-0.16, 0.98, -0.15), (0.16, 1.29, 0.23), 0.007, 560), lambda p, n: PALE * 1.06, 0.25, 0.4))
        for y in (0.98, 0.90):
            things.append(ball((s * 0.055, y, front(grow, 0.055, y) + 0.010), 0.013, GOLD, 0.92, 10, (1, 1, 0.55)))
        things.append(finish(surface('pocket', lambda p, s=s: np.maximum(np.abs(np.sqrt(p[..., 0] ** 2 + (p[..., 2] / 0.88) ** 2) - 0.262) - 0.012, np.maximum(np.abs(p[..., 0] - s * 0.15) - 0.055, np.maximum(np.abs(p[..., 1] - 0.655) - 0.022, -p[..., 2]))), (min(s * 0.08, s * 0.22), 0.61, 0.05), (max(s * 0.08, s * 0.22), 0.70, 0.29), 0.006, 320), lambda p, n: PALE * 1.08, 0.25, 0.3))
    ring = [(0.226 * math.cos(a), 0.822, 0.004 + 0.198 * math.sin(a)) for a in np.linspace(0, TAU, 34, endpoint=False)]
    things += [wire(ring, 0.017, lambda p, n: PALE * 0.80, 0.4, 8, True), slab((0.058, 0.050, 0.016), (0, 0.822, 0.216), GOLD, 0.9, 0.006)]
    return things


def wild_hair():
    """White tufts that stand out over the ears, and a little one on top."""
    locks = []
    for s in (-1, 1):
        for i in range(11):
            a = 1.05 + i * 0.155
            out = np.array((s * math.sin(a), 0, math.cos(a)))
            up = 0.05 * math.sin(i * 2.1) + 0.05
            y = 1.50 + 0.035 * math.sin(i * 1.7)
            locks.append(strands([tuple(out * 0.215 + (0, y, -0.01)), tuple(out * 0.275 + (0, y + up * 0.4, -0.015)), tuple(out * (0.335 + 0.03 * math.sin(i * 3)) + (0, y + up, -0.02)), tuple(out * (0.375 + 0.03 * math.sin(i * 3)) + (0, y + up * 1.9, -0.02))], [0.040, 0.050, 0.034, 0.008]))
        locks += [strands([tuple(np.array((s * math.sin(a), 0, math.cos(a))) * 0.23 + (0, 1.40, -0.01)), tuple(np.array((s * math.sin(a), 0, math.cos(a))) * 0.30 + (0, 1.375, -0.02)), tuple(np.array((s * math.sin(a), 0, math.cos(a))) * 0.345 + (0, 1.40, -0.02))], [0.036, 0.036, 0.008]) for a in (1.5, 2.0, 2.5)]
    locks += [strands([(x, 1.69, 0.03), (x * 1.6 + 0.01, 1.755, 0.03), (x * 2.4 + 0.03, 1.80, 0.05)], [0.026, 0.024, 0.006]) for x in (-0.035, 0.0, 0.035)]
    return [finish(surface('hair', blend(0.010, *locks), (-0.46, 1.28, -0.46), (0.46, 1.86, 0.26), 0.0095, 4200), lock, 0.4, 0.2)]


def goggles():
    """Brass goggles pushed up on the forehead."""
    things = []
    for s in (-1, 1):
        cup = [lathe([(0.001, -0.02), (0.060, -0.02), (0.066, 0.0), (0.066, 0.030), (0.058, 0.036), (0.052, 0.030)], 26, GOLD, 0.95), lathe([(0.052, 0.026), (0.030, 0.034), (0.001, 0.037)], 22, '#58c4c8', 1.0)]
        for thing in cup:
            thing.data.transform(Matrix.Translation((s * 0.078, 1.622, 0.188)) @ Matrix.Rotation(s * 0.30, 4, 'Y') @ Matrix.Rotation(math.pi / 2 - 0.42, 4, 'X'))
        things += cup
    ring = [(0.243 * math.sin(a), 1.60 - 0.035 * (1 - math.cos(a)) / 2, -0.012 + 0.238 * math.cos(a)) for a in np.linspace(0.45, TAU - 0.45, 34)]
    things.append(wire(ring, 0.017, '#6b3a1c', 0.5, 8))
    things.append(wire([(-0.02, 1.625, 0.222), (0.02, 1.625, 0.222)], 0.012, GOLD, 0.9, 7))
    return things


def rain_hat():
    """A yellow sou'wester, long behind."""
    def brim(p):
        a = math.atan2(p[2], p[0])
        t = step(0.25, 0.42, math.hypot(p[0], p[2]))
        back = max(0, -math.sin(a))
        return np.array((p[0], p[1] - t * (0.02 + 0.10 * back) + t * 0.045 * max(0, math.sin(a)) ** 3, p[2] * (1 + 0.16 * back * t) - 0.012))
    yellow = lambda p, n: linear('#f2b21f') * (0.95 + 0.08 * wobble(p, 6, 1))
    rows = [(0.255, 1.585), (0.262, 1.62), (0.258, 1.69), (0.235, 1.755), (0.180, 1.808), (0.100, 1.838), (0.02, 1.845)]
    rim = [(0.245, 1.600), (0.32, 1.596), (0.39, 1.588), (0.402, 1.580), (0.39, 1.574), (0.32, 1.582), (0.245, 1.586)]
    things = [lathe(rows, 40, yellow, 0.85, bend=lambda p: np.array((p[0], p[1], p[2] * 1.03 - 0.012))), lathe(rim, 48, yellow, 0.85, bend=brim)]
    for k in range(4):  # the seams
        a = k * math.pi / 4
        things.append(wire([(math.cos(a) * r * 1.01, y + 0.003, math.sin(a) * r * 1.04 - 0.012) for r, y in rows] + [(-math.cos(a) * r * 1.01, y + 0.003, -math.sin(a) * r * 1.04 - 0.012) for r, y in reversed(rows)], 0.006, '#c98a10', 0.6, 5))
    return things


def cook_hat():
    def puff_(p):
        a = math.atan2(p[2], p[0])
        t = step(1.70, 1.80, p[1])
        k = 1 + 0.055 * t * math.cos(a * 9)
        return np.array((p[0] * k + 0.02 * t, p[1] + 0.012 * t * math.cos(a * 4 + 1), p[2] * k * 1.02 - 0.015))
    white = lambda p, n: np.array((0.97, 0.95, 0.90)) * (0.94 + 0.08 * wobble(p, 7, 1))
    return [lathe([(0.250, 1.575), (0.262, 1.58), (0.262, 1.70), (0.268, 1.715), (0.31, 1.77), (0.335, 1.84), (0.320, 1.91), (0.255, 1.955), (0.14, 1.965), (0.02, 1.955)], 54, white, 0.2, grain=0.3, bend=puff_), lathe([(0.255, 1.60), (0.271, 1.602), (0.271, 1.665), (0.255, 1.668)], 44, '#d2452f', 0.3, bend=lambda p: np.array((p[0], p[1], p[2] * 1.02 - 0.015)))]


def tricorn():
    navy = lambda p, n: linear('#2c3f6e') * (0.92 + 0.16 * wobble(p, 7, 2))

    def fold(p):
        a = math.atan2(p[2], p[0]) - math.pi / 2  # 0 in front, where a corner is
        t = step(0.25, 0.44, math.hypot(p[0], p[2]))
        up = (1 - math.cos(a * 3)) / 2
        k = 1 - 0.30 * t * up
        return np.array((p[0] * k, p[1] + 0.165 * t * up, p[2] * k * 1.02 - 0.010))
    rows = [(0.252, 1.590), (0.258, 1.64), (0.252, 1.71), (0.225, 1.765), (0.150, 1.795), (0.02, 1.800)]
    rim = [(0.245, 1.602), (0.33, 1.600), (0.42, 1.600), (0.452, 1.602), (0.452, 1.590), (0.42, 1.588), (0.33, 1.588), (0.245, 1.590)]
    edge = [fold(np.array((math.cos(a) * 0.455, 1.597, math.sin(a) * 0.455))) for a in np.linspace(0, TAU, 72, endpoint=False)]
    things = [lathe(rows, 40, navy, 0.35, grain=0.4, bend=lambda p: np.array((p[0], p[1], p[2] * 1.02 - 0.01))), lathe(rim, 72, navy, 0.35, grain=0.4, bend=fold), wire(edge, 0.011, GOLD, 0.85, 7, True)]
    # A red feather at the side.
    for t in np.linspace(0, 1, 13):
        at = np.array((0.225 + 0.05 * math.sin(t * 3), 1.68 + 0.27 * t, 0.06 - 0.16 * t))
        w = 0.055 * math.sin(math.pi * min(1, 0.15 + t * 0.85)) + 0.006
        things.append(ball(at, 1.0, '#e0442c', 0.4, 8, (0.012, 0.024, w)))
    return things


def bell():
    """Held in a hand at the origin, rung by swinging."""
    brass = lambda p, n: linear('#e8b23c') * (0.92 + 0.12 * wobble(p, 18, 1))
    return [lathe([(0.001, 0.10), (0.020, 0.095), (0.026, 0.06), (0.018, 0.02), (0.020, -0.03), (0.016, -0.045), (0.001, -0.046)], 16, '#7a3d20', 0.6),
            lathe([(0.001, -0.040), (0.024, -0.045), (0.052, -0.070), (0.062, -0.115), (0.075, -0.165), (0.100, -0.195), (0.103, -0.206), (0.090, -0.205), (0.062, -0.165), (0.045, -0.09), (0.001, -0.07)], 28, brass, 0.95), ball((0, -0.195, 0), 0.022, '#55504c', 0.8, 10)]


def spyglass():
    along = lambda things: [t.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X')) or t for t in things]
    return along([lathe([(0.001, -0.14), (0.030, -0.14), (0.034, -0.13), (0.028, -0.12), (0.028, 0.0), (0.034, 0.004), (0.034, 0.02), (0.001, 0.02)], 20, GOLD, 0.95), lathe([(0.001, 0.0), (0.036, 0.0), (0.036, 0.15), (0.001, 0.15)], 20, '#7a3d20', 0.6), lathe([(0.036, 0.14), (0.048, 0.15), (0.050, 0.30), (0.055, 0.305), (0.055, 0.325), (0.046, 0.325), (0.044, 0.312)], 24, GOLD, 0.95), lathe([(0.044, 0.312), (0.02, 0.320), (0.001, 0.322)], 20, '#8fd4e0', 1.0)])


def flask():
    glass = lambda p, n: mix(linear('#9a4fd0'), linear('#e6a0ff'), step(-0.16, -0.05, p[1] + 0.02 * wobble(p, 20, 1))) if p[1] < -0.045 else linear('#cfeef0')
    return [lathe([(0.001, -0.175), (0.075, -0.175), (0.090, -0.160), (0.088, -0.135), (0.030, -0.030), (0.024, 0.0), (0.024, 0.055), (0.032, 0.062), (0.030, 0.070), (0.001, 0.070)], 28, glass, 1.0), lathe([(0.001, 0.055), (0.021, 0.055), (0.026, 0.10), (0.001, 0.102)], 14, '#b98350', 0.3)] + [ball(at, r, '#fff0ff', 1.0, 8) for at, r in (((0.05, -0.13, 0.055), 0.012), ((0.03, -0.09, 0.045), 0.009), ((-0.04, -0.12, 0.062), 0.010))]


def spoon():
    wood = lambda p, n: linear('#b9783f') * (0.88 + 0.22 * wobble((p[0] * 5, p[1] * 0.6, p[2] * 5), 9, 1))
    return [wire([(0, 0.26, 0), (0, 0.10, 0), (0, -0.12, 0), (0, -0.30, 0.01)], [0.018, 0.014, 0.014, 0.017], wood, 0.35, 9), finish(surface('bowl', carve(0.01, egg((0, -0.36, 0.012), (0.062, 0.082, 0.030)), egg((0, -0.36, 0.040), (0.048, 0.066, 0.030))), (-0.08, -0.46, -0.04), (0.08, -0.26, 0.06), 0.006, 700), wood, 0.35)]


bpy.ops.wm.read_factory_settings(use_empty=True)
pieces = {
    **{f'face-{k}': (lambda k=k: face(k), 0.12) for k in ('round', 'long', 'broad')},
    'eyes-brown': (lambda: eyes(('#4a240f', '#9c5a26'), '#2a140a'), 0.03), 'eyes-green': (lambda: eyes(('#2f5a2c', '#7fae52'), '#1c3018'), 0.03), 'eyes-blue': (lambda: eyes(('#1f5f8f', '#69b7dc'), '#173a52'), 0.03),
    'brows': (brows, 0.03), 'beard': (beard, 0.07), 'moustache': (moustache, 0.05), 'glasses': (glasses, 0.03),
    **{f'hair-{k}': (lambda k=k: hair(k), 0.10) for k in ('short', 'bun', 'long', 'curly', 'braids', 'bob', 'ring')},
    **{f'shirt-{k}': (lambda k=k: shirt(k), 0.10) for k in ('plain', 'plaid', 'striped')},
    'trousers': (trousers, 0.10), 'belt': (belt, 0.04), 'overalls': (overalls, 0.08), 'studs': (studs, 0.03), 'dress': (dress, 0.14), 'apron': (apron, 0.08),
    'sleeve': (sleeve, 0.08), 'forearm': (forearm, 0.07), 'leg': (leg, 0.10), 'leg-bare': (bare_leg, 0.10), 'boot': (boot, 0.08), 'shoe': (shoe, 0.08),
    'coat': (coat, 0.12), 'hair-wild': (wild_hair, 0.10), 'goggles': (goggles, 0.03), 'hat-rain': (rain_hat, 0.12), 'hat-cook': (cook_hat, 0.10), 'hat-tricorn': (tricorn, 0.12),
    'hold-bell': (bell, 0.05), 'hold-spyglass': (spyglass, 0.04), 'hold-flask': (flask, 0.04), 'hold-spoon': (spoon, 0.04),
    'hat-straw': (straw_hat, 0.14), 'hat-band': (hat_band, 0.05),
}
for name, (build, reach) in pieces.items():
    if ONLY and name not in ONLY:
        continue
    things = build()
    shade(things, reach, None, 0.85)
    write(OUT, name, things, 0.2)
