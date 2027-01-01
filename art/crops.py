"""Models the crops: python crops.py <folder>. Name some after `--` to make only those.

Every crop has its picked thing at full detail (`tomato`), a lighter one for the
many that hang on a plant (`tomato-small`) and the plant (`tomato-plant`)."""
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import TAU, finish, linear, loft, make, mix, paint, paint_skin, shade, step, wobble, write

OUT = sys.argv[1]
ONLY = sys.argv[3:]


def tube(points, radii, sides, flat=1.0):
    """A round stalk along a line of points."""
    points = [np.array(p, float) for p in points]
    rings = []
    up = np.array([0.13, 0.2, 0.97])
    for i, p in enumerate(points):
        along = points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]
        along /= np.linalg.norm(along) + 1e-9
        u = np.cross(along, up); u /= np.linalg.norm(u) + 1e-9
        w = np.cross(along, u)
        up = np.cross(u, along)
        rings.append([tuple(p + (u * math.cos(k / sides * TAU) + w * math.sin(k / sides * TAU) * flat) * radii[i]) for k in range(sides)])
    return loft(rings)


RIBS = 11


def pumpkin():
    rng = np.random.default_rng(4)
    edges = np.cumsum(np.concatenate([[0], rng.uniform(0.8, 1.25, RIBS)]))
    edges = edges / edges[-1] * TAU
    full = rng.uniform(-0.035, 0.05, RIBS)
    per, rows = 8, 28
    rings = []
    for j in range(rows + 1):
        t = j / rows
        a = t * math.pi
        ring = []
        for r in range(RIBS):
            for k in range(per):
                u = k / per
                u = u - 0.09 * math.sin(u * TAU)
                angle = edges[r] + (edges[r + 1] - edges[r]) * u
                bulge = (math.sin(u * math.pi) ** 0.62) * (1 + full[r]) if 0 < u < 1 else 0
                body = math.sin(a) ** 0.82
                crease = 0.80 + 0.20 * bulge
                lean = 1 + 0.035 * math.cos(angle - 0.7) + 0.02 * math.cos(2 * angle + 1)
                x = body * crease * lean * 0.335
                y = math.copysign(abs(math.cos(a)) ** 0.9, math.cos(a)) * 0.232
                y -= 0.115 * math.exp(-(x / 0.082) ** 2) * (1 if a < math.pi / 2 else -0.7)
                y *= 0.93 + 0.07 * bulge
                ring.append((x * math.cos(angle), y + 0.225, x * math.sin(angle)))
        rings.append(ring)
    body = make('pumpkin', *loft(rings))

    def lumps(p, n):
        return p + n * (wobble(p, 7, 3) * 0.006 + wobble(p, 22, 8) * 0.0016)
    for v in body.data.vertices:
        v.co = lumps(np.array(v.co), np.array(v.normal))
    deep, bright, sunny, green = (linear(c) for c in ('#b03a02', '#ee7404', '#ff9a16', '#96942c'))

    def color(p, n):
        angle = math.atan2(p[2], p[0]) % TAU
        r = int(np.searchsorted(edges, angle, side='right') - 1) % RIBS
        u = (angle - edges[r]) / (edges[r + 1] - edges[r])
        ridge = math.sin(max(0, min(1, u)) * math.pi) ** 0.8
        c = mix(deep, bright, 0.25 + 0.75 * ridge)
        c = mix(c, sunny, step(0.55, 1, ridge) * step(0.1, 0.42, p[1]) * 0.6)
        streak = wobble((math.cos(angle) * 3, p[1] * 0.5, math.sin(angle) * 3), 9, 2)
        c = c * (1 + streak * 0.14)
        rim = math.hypot(p[0], p[2])
        c = mix(c, green, step(0.10, 0.045, rim) * step(0.2, 0.3, p[1]) * 0.75)
        return mix(c, linear('#e8b765'), step(0.05, -0.01, p[1] + wobble(p, 9, 5) * 0.03) * 0.5)
    paint(body, color)
    paint_skin(body, 0.8, 0.45, 0.1)
    return body


def pumpkin_stem():
    sides, rows = 25, 14
    rings = []
    for i in range(rows + 1):
        t = i / rows
        y = 0.318 + 0.165 * t - 0.02 * t * t
        bend = 0.075 * t ** 2.1
        flare = 0.030 + 0.050 * math.exp(-t / 0.13) + 0.011 * step(0.8, 1, t)
        ring = []
        for k in range(sides):
            a = k / sides * TAU + t * 1.1
            star = 1 + (0.17 + 0.32 * math.exp(-t / 0.14)) * math.cos(a * 5 - t * 1.1 * 5)
            r = flare * star
            drop = 0.022 * math.exp(-t / 0.1) * math.cos(a * 5 - t * 5.5)
            ring.append((math.cos(a) * r + bend, y - drop - 0.32 * bend * math.cos(a) * r / 0.04, math.sin(a) * r + bend * 0.3))
        rings.append(ring)
    middle = np.mean(rings[-1], axis=0)
    for s, d in ((0.72, 0.0), (0.3, 0.008)):
        rings.append([tuple(middle + (np.array(p) - middle) * s - np.array([0, d, 0])) for p in rings[rows]])
    stem = make('stem', *loft(rings))
    top = middle[1]

    def color(p, n):
        t = step(0.31, 0.47, p[1])
        groove = 0.5 + 0.5 * wobble((p[0], p[1] * 0.2, p[2]), 60, 1)
        c = mix(linear('#8c9a35'), linear('#5f6f28'), t) * (0.75 + 0.5 * groove)
        c = mix(c, linear('#b08a4a'), step(0.55, 1, t + groove * 0.2) * 0.55)
        return mix(c, linear('#d9bd84'), 1.0 if n[1] > 0.8 and p[1] > top - 0.03 and t > 0.8 else 0)
    paint(stem, color)
    paint_skin(stem, 0.18, 0.8, 0)
    return stem


def pumpkin_leaf(size, at, turn, seed, tilt=0.0, cut=0.42, tones=('#2f6b1f', '#3f7f26', '#5da032', '#79b63c'), fine=(40, 7)):
    """A broad five-lobed leaf with veins pressed in, standing on its own stalk."""
    around, out = fine
    lobes = [(0, 1.0, 0.62), (1.12, 0.86, 0.55), (-1.12, 0.86, 0.55), (2.18, 0.66, 0.5), (-2.18, 0.66, 0.5)]
    verts, faces, veins = [], [], []
    for j in range(out + 1):
        s = (j / out) ** 0.85
        for k in range(around):
            a = (k / around - 0.5) * TAU
            edge = cut + max((l - cut) * math.exp(-(((a - m + math.pi) % TAU - math.pi) / w) ** 2 * 1.5) for m, l, w in lobes)
            edge *= 1 - 0.55 * math.exp(-((abs(a) - math.pi) / 0.32) ** 2)
            edge *= 1 + 0.035 * (1 if k % 2 else -1)
            r = s * edge * size
            near = min(abs((a - m + math.pi) % TAU - math.pi) for m, _, _ in lobes)
            vein = math.exp(-(near * (0.25 + s) / 0.09) ** 2)
            ribs = 0.5 + 0.5 * math.sin(s * 24 - near * 9)
            x, z = math.cos(a) * r, math.sin(a) * r
            y = size * (0.10 * math.sin(s * 2.2) - 0.30 * s ** 2.4 + 0.05 * s * math.sin(a * 5 + seed) - 0.045 * vein * step(0, 0.2, s) + 0.022 * ribs * s)
            verts.append((x, y, z)); veins.append((vein, s, ribs))
    for j in range(out):
        for k in range(around):
            a, b = j * around + k, j * around + (k + 1) % around
            faces.append((a, b, b + around, a + around))
    c, s = math.cos(turn), math.sin(turn)
    ct, st = math.cos(tilt), math.sin(tilt)
    placed = []
    for x, y, z in verts:
        x, y = x * ct + y * st, -x * st + y * ct
        placed.append((at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c))
    leaf = make('leaf', placed, faces)
    if sum(p.normal.y * p.area for p in leaf.data.polygons) < 0:
        leaf.data.flip_normals()
    tone = 0.5 + 0.5 * math.sin(seed * 2.4)
    a, b, c, d = (linear(t) for t in tones)
    dark, light = mix(a, b, tone), mix(c, d, tone)
    pale = linear('#b9d676')
    at_index = iter(veins * 1)

    def color(p, n):
        vein, s, ribs = next(at_index)
        c = mix(dark, light, 0.25 + 0.55 * s * ribs + 0.2 * wobble(p, 14, seed))
        return mix(c, pale, vein * 0.62 * (1 - 0.5 * s))
    paint(leaf, color)
    paint_skin(leaf, 0.34, 0.35, 1.0)
    return leaf


def stalk(points, thick, tip, seed=0, sides=7):
    line = np.array(points, float)
    t = np.linspace(0, len(line) - 1, (len(line) - 1) * 6 + 1)
    smooth = []
    for v in t:
        i = min(int(v), len(line) - 2); f = v - i
        p0, p1, p2, p3 = line[max(i - 1, 0)], line[i], line[i + 1], line[min(i + 2, len(line) - 1)]
        smooth.append(0.5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    radii = [mix(thick, tip, i / (len(smooth) - 1)) for i in range(len(smooth))]
    thing = make('stalk', *tube(smooth, radii, sides))
    paint(thing, lambda p, n: mix(linear('#5c8a2c'), linear('#9dbf55'), 0.5 + 0.5 * wobble(p, 18, seed)))
    paint_skin(thing, 0.3, 0.4, 0.25)
    return thing


def curl(at, heading, seed):
    points = []
    for i in range(40):
        t = i / 39
        a = heading + t * t * 15
        r = 0.05 * (1 - t * 0.6) * t
        points.append((at[0] + math.cos(heading) * t * 0.15 + math.cos(a) * r, at[1] + 0.11 * t + 0.02 * math.sin(t * 9), at[2] + math.sin(heading) * t * 0.15 + math.sin(a) * r))
    thing = make('curl', *tube(points, [mix(0.0055, 0.0022, i / 39) for i in range(40)], 5))
    paint(thing, lambda p, n: linear('#a5c653'))
    paint_skin(thing, 0.35, 0, 0.4)
    return thing


def pumpkin_vine(**look):
    things = [stalk([(0.10, 0.50, 0.03), (0.17, 0.47, 0.10), (0.30, 0.22, 0.28), (0.46, 0.06, 0.40), (0.66, 0.05, 0.28), (0.78, 0.04, 0.02)], 0.017, 0.010, 1),
              stalk([(0.40, 0.09, 0.36), (0.16, 0.05, 0.60), (-0.18, 0.05, 0.63), (-0.50, 0.05, 0.48), (-0.68, 0.04, 0.16)], 0.014, 0.009, 2)]
    leaves = [(0.62, 0.24, 0.42, 0.30, 0.5, 0.25), (0.10, 0.22, 0.66, 0.27, 1.5, 0.3), (-0.42, 0.26, 0.56, 0.31, 2.2, 0.25), (-0.68, 0.20, 0.12, 0.27, 3.2, 0.3),
              (0.70, 0.19, -0.10, 0.26, -0.3, 0.3), (-0.50, 0.23, -0.42, 0.29, -2.4, 0.3), (0.40, 0.21, -0.56, 0.27, -1.0, 0.25)]
    root = [(0.55, 0.05, 0.36), (0.12, 0.05, 0.61), (-0.34, 0.05, 0.57), (-0.67, 0.04, 0.18), (0.76, 0.04, 0.05), (-0.36, 0.02, -0.30), (0.30, 0.02, -0.40)]
    for i, ((x, y, z, size, heading, tilt), r) in enumerate(zip(leaves, root)):
        things.append(pumpkin_leaf(size, (x, y, z), -heading, i * 1.7, tilt, **look))
        things.append(stalk([r, ((x + r[0]) / 2 + 0.02, y * 0.55, (z + r[2]) / 2), (x, y + 0.004, z)], 0.010, 0.007, i, 6))
    things += [curl((0.40, 0.09, 0.40), 0.9, 1), curl((-0.20, 0.06, 0.63), 1.9, 2), curl((0.72, 0.05, 0.16), 0.1, 3)]
    return things


def bed():
    """A mound of freshly turned soil, crumbly, with clods half sunk in it."""
    around, out = 44, 13
    ridge = lambda x, z, k, s: abs(wobble((x, 0.3, z), k, s))
    verts, faces = [(0, 0.125, 0)], []
    for j in range(1, out + 1):
        t = j / out
        for k in range(around):
            a = (k + 0.5 * (j % 2)) / around * TAU
            r = t * 0.66 * (1 + 0.07 * math.sin(a * 3 + 1) + 0.05 * math.sin(a * 5))
            x, z = math.cos(a) * r, math.sin(a) * r
            y = 0.13 * (1 - t ** 2.2) - 0.035 * t ** 6
            y += (0.06 - 0.2 * ridge(x, z, 9, 1) + 0.05 * wobble((x, 0, z), 23, 4)) * (1 - t ** 5) * 0.9
            verts.append((x, y, z))
    faces += [(0, 1 + (k + 1) % around, 1 + k) for k in range(around)]
    for j in range(out - 1):
        for k in range(around):
            a, b = 1 + j * around + k, 1 + j * around + (k + 1) % around
            c, d = a + around, b + around
            faces += [(a, b, d), (a, d, c)] if j % 2 else [(a, b, c), (b, d, c)]
    mound = make('mound', verts, faces)
    if sum(p.normal.y for p in mound.data.polygons) < 0:
        mound.data.flip_normals()
    things = [mound]
    rng = np.random.default_rng(9)
    for i in range(15):
        a, r, s = i * 2.4, rng.uniform(0.2, 0.62), rng.uniform(0.022, 0.058)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=s, location=(0, 0, 0))
        clod = bpy.context.object
        squash = rng.uniform(0.6, 0.9)
        for v in clod.data.vertices:
            p = np.array(v.co)
            p = p * (1 + 0.55 * wobble(p, 0.9 / s, i * 3.1))
            v.co = (p[0] + math.cos(a) * r, p[1] * squash + 0.12 * (1 - (r / 0.66) ** 2.2) + 0.004, p[2] + math.sin(a) * r)
        things.append(clod)
    low, high = linear('#3f2413'), linear('#80512e')
    for i, thing in enumerate(things):
        paint(thing, lambda p, n: mix(low, high, np.clip(0.45 + 0.7 * wobble(p, 13, i) + 0.25 * wobble(p, 41, 2) + (0.12 if i else 0), 0, 1)))
        paint_skin(thing, 0.04, 1.0, 0)
    return things


def round_thing(rows, sides, point, color, gloss, grain=0.0, thin=0.0):
    """A closed shape from `point(t, angle)`, t running from the top (0) to the bottom (1)."""
    rings = [[tuple(point(j / rows, k / sides * TAU)) for k in range(sides)] for j in range(rows + 1)]
    return finish(make('round', *loft(rings)), color, gloss, grain, thin)


def dot(at, r, color, gloss=0.5, sides=6, squash=(1, 1, 1), thin=0.0):
    rows = max(3, sides // 2)
    return round_thing(rows, sides, lambda t, a: (at[0] + math.sin(0.12 + t * (math.pi - 0.24)) * math.cos(a) * r * squash[0], at[1] + math.cos(t * math.pi) * r * squash[1],
                                                  at[2] + math.sin(0.12 + t * (math.pi - 0.24)) * math.sin(a) * r * squash[2]), color, gloss, 0, thin)


GREENS = ('#2f6b1f', '#7ab83f', '#c3dc82')


def blade(length, width, at=(0, 0, 0), heading=0.0, rise=0.6, droop=1.0, fold=0.2, rows=8, cross=4, full=0.42, teeth=0.0, wave=0.0, veins=5, tones=GREENS, seed=0, gloss=0.34, grain=0.3, thin=1.0, roll=0.0):
    """A leaf from `at` towards `heading`: a midrib, side veins, and an edge that can be toothed or wavy."""
    verts, notes, faces = [], [], []
    ch, sh, cr, sr = math.cos(heading), math.sin(heading), math.cos(roll), math.sin(roll)
    for i in range(rows + 1):
        t = i / rows
        w = width * (math.sin(math.pi * t ** (math.log(0.5) / math.log(full))) ** 0.8 if 0 < t < 1 else 0.04 * (1 - t))
        w *= 1 + teeth * (1 if i % 2 else -1)
        x, y = length * t * (1 - 0.12 * t), length * (rise * t - droop * t * t * 0.7)
        for j in range(cross + 1):
            u = j / cross * 2 - 1
            side = u * w
            up = abs(u) ** 1.4 * fold * w + wave * width * math.sin(t * 13 + seed + (2 if u > 0 else 0)) * abs(u)
            rib = math.sin((t * veins * 2 + abs(u) * 1.1) * math.pi) * 0.5 + 0.5
            up += 0.05 * w * rib * (1 - abs(u))
            side, up = side * cr - up * sr, side * sr + up * cr
            verts.append((at[0] + x * ch + side * sh, at[1] + y + up, at[2] - x * sh + side * ch))
            notes.append((t, abs(u), rib))
            if i and j:
                a = i * (cross + 1) + j
                faces.append((a, a - 1, a - cross - 2, a - cross - 1))
    leaf = make('blade', verts, faces)
    if sum(p.normal.y * p.area for p in leaf.data.polygons) < 0:
        leaf.data.flip_normals()
    low, high, pale = (linear(c) for c in tones)
    tone = 0.85 + 0.3 * (0.5 + 0.5 * math.sin(seed * 2.4))
    at_index = iter(notes)

    def color(p, n):
        t, u, rib = next(at_index)
        c = mix(low, high, min(1, 0.22 + 0.5 * t + 0.28 * rib)) * tone
        return mix(c, pale, (1 - step(0.0, 0.3, u)) * 0.6 * (1 - 0.6 * t))
    return finish(leaf, color, gloss, grain, thin)


def calyx(n, length, width, y, r, rise, droop, tones=GREENS, rows=5, **more):
    return [blade(length * (0.88 + 0.24 * ((i * 7) % 5) / 5), width, (math.cos(i / n * TAU) * r, y, -math.sin(i / n * TAU) * r), i / n * TAU, rise, droop, rows=rows, cross=2, seed=i, tones=tones, **more) for i in range(n)]


def shoot(points, thick, tip, tones=('#4f7d28', '#96bb52'), sides=6, gloss=0.3, grain=0.4):
    thing = stalk(points, thick, tip, 0, sides)
    low, high = linear(tones[0]), linear(tones[1])
    mesh = thing.data
    for name in ('Color', 'Skin'):
        mesh.color_attributes.remove(mesh.color_attributes[name])
    top = max(v.co.y for v in mesh.vertices) + 1e-6
    return finish(thing, lambda p, n: mix(low, high, max(0, min(1, p[1] / top * 0.7 + 0.3 * wobble(p, 18, 1) + 0.1))), gloss, grain, 0.2)


GOLDEN = 2.39996


def frond(length, at, heading, rise, droop, pairs, size, seed):
    """A feathery leaf: a stem with small cut leaflets down both sides."""
    spine = lambda t: (at[0] + math.cos(heading) * length * t * (1 - 0.12 * t), at[1] + length * (rise * t - droop * t * t * 0.7), at[2] - math.sin(heading) * length * t * (1 - 0.12 * t))
    things = [shoot([spine(t) for t in (0, 0.33, 0.66, 1)], 0.0085, 0.003, sides=5)]
    for i in range(pairs):
        t = 0.30 + 0.68 * i / (pairs - 1)
        s = size * math.sin(math.pi * (0.22 + 0.72 * (i / (pairs - 1)))) ** 0.8
        for side in (-1, 1):
            things.append(blade(s, s * 0.30, spine(t), heading + side * (0.95 - 0.35 * t), 0.45, 0.7, 0.3, 6, 2, 0.5, 0.42, tones=('#3c7a22', '#83c244', '#a9d468'), seed=i + seed))
    things.append(blade(size * 0.8, size * 0.24, spine(1), heading, 0.2, 0.8, 0.3, 6, 2, 0.5, 0.42, tones=('#3c7a22', '#83c244', '#a9d468'), seed=seed))
    return things


def carrot(small):
    rows, sides = (13, 12) if small else (46, 28)
    rng = np.random.default_rng(2)
    rings = np.sort(rng.uniform(0.06, 0.92, 15))

    def point(t, a):
        y = 0.362 * (1 - t)
        r = 0.079 * (1 - t) ** 0.62 * (1 - 0.18 * math.exp(-((t - 0.0) / 0.03) ** 2)) + 0.003
        if t < 0.02: r *= 0.55
        groove = sum(math.exp(-((t - g) / 0.007) ** 2) * (0.6 + 0.4 * math.sin(a * 1.0 + g * 60)) for g in rings)
        r *= 1 - 0.05 * min(1, groove) + 0.035 * wobble((math.cos(a), t * 3, math.sin(a)), 1.6, 3)
        bend = 0.012 * math.sin(t * 4)
        return (math.cos(a) * r + bend, y - (0.012 if t < 0.02 else 0), math.sin(a) * r)
    low, high = linear('#d24d06'), linear('#fb8a1c')

    def color(p, n):
        t = 1 - p[1] / 0.362
        line = max(math.exp(-((t - g) / 0.009) ** 2) for g in rings)
        c = mix(high, low, 0.25 + 0.4 * wobble(p, 16, 2) + 0.35 * t) * (1 - 0.3 * line)
        return mix(c, linear('#7f8f35'), step(0.045, 0.0, t) * 0.8)
    things = [round_thing(rows, sides, point, color, 0.6, 0.35, 0.1)]
    if not small:
        for i in range(9):
            t, a = 0.2 + i * 0.085, i * GOLDEN
            p = np.array(point(t, a)); out = np.array((math.cos(a), -0.4, math.sin(a)))
            things.append(shoot([p, p + out * 0.018, p + out * 0.03 + (0, -0.02, 0)], 0.0016, 0.0005, ('#c9671a', '#e0a060'), 4))
        for i in range(5):
            things += frond(0.27, (math.cos(i * GOLDEN) * 0.012, 0.345, -math.sin(i * GOLDEN) * 0.012), i * GOLDEN, 1.55 - i * 0.05, 0.85, 7, 0.062, i)
    return things


def carrot_plant():
    things = []
    for i in range(12):
        a = i * GOLDEN
        things += frond(0.56 - 0.03 * (i % 4), (math.cos(a) * 0.025, 0.12, -math.sin(a) * 0.025), a, 2.0 - 0.18 * (i % 5), 1.15, 6, 0.135, i)
    return things


def strawberry(small):
    rows, sides, count = (10, 14, 22) if small else (30, 40, 70)
    def base(t, a):
        q = t * math.pi
        y = math.cos(q)
        r = math.sin(q) ** 0.85 * (1 + 0.30 * y if y < 0 else 1 + 0.02 * y) * (1 + 0.035 * math.cos(a * 3 + 1))
        return np.array((math.cos(a) * r * 0.102, 0.125 + (y * 0.118 if y < 0 else y * 0.092) - 0.018 * math.exp(-(r / 0.3) ** 2) * (y > 0), math.sin(a) * r * 0.102))
    seeds = []
    for i in range(count):
        t = 0.17 + 0.76 * ((i + 0.5) / count) ** 0.92
        seeds.append((base(t, i * GOLDEN), t, i * GOLDEN))
    places = np.array([s[0] for s in seeds])

    def point(t, a):
        p = base(t, a)
        if small: return p
        pit = np.exp(-(np.linalg.norm(places - p, axis=1) / 0.0088) ** 2).max()
        centre = np.array((0, 0.125, 0))
        return centre + (p - centre) * (1 + 0.02 - 0.075 * pit)
    red, deep, pale = linear('#e0141c'), linear('#a50713'), linear('#f6b59a')
    things = [round_thing(rows, sides, point, lambda p, n: mix(mix(deep, red, step(0.0, 0.14, p[1])), pale, step(0.195, 0.222, p[1]) * 0.75), 0.92, 0.12, 0.15)]
    for p, t, a in seeds:
        things.append(dot(p, 0.0052, '#f3c64b', 0.7, 4 if small else 6, (0.8, 1.35, 0.8)))
    things += calyx(6 if small else 9, 0.095, 0.021, 0.212, 0.006, 0.42, 1.0, rows=3 if small else 6)
    if not small:
        things.append(shoot([(0, 0.205, 0), (0.004, 0.24, 0), (0.02, 0.275, 0.004)], 0.007, 0.005))
    return things


def strawberry_plant():
    things = []
    for i in range(9):
        a, reach, high = i * GOLDEN, 0.20 + 0.035 * (i % 4), 0.36 - 0.05 * (i % 4)
        end = (math.cos(a) * reach, high, -math.sin(a) * reach)
        things.append(shoot([(math.cos(a) * 0.03, 0.03, -math.sin(a) * 0.03), (end[0] * 0.55, high * 0.7, end[2] * 0.55), end], 0.009, 0.006, ('#8a6a3a', '#92b955'), 5))
        for k in (-1, 0, 1):
            things.append(blade(0.21 if k == 0 else 0.185, 0.085, end, a + k * 1.25, 0.22, 0.75, 0.25, 9, 4, 0.55, 0.10, tones=('#276a24', '#63ab38', '#b2d67a'), seed=i + k, gloss=0.45))
    return things


def corn(small):
    lines, kernels = 14, 21
    per_a, per_y = (2, 2) if small else (4, 4)
    rng = np.random.default_rng(5)
    tint = rng.uniform(0, 1, (lines, kernels + 1))
    y0, tall = 0.045, 0.325

    def point(t, a):
        u, v = a / TAU * lines, t * kernels
        body = 0.060 * (1 - 0.18 * (1 - t) ** 2) * min(1, ((t + 0.012) / 0.16)) ** 0.5
        fu, fv = u % 1, (v + 0.5 * (int(u) % 2)) % 1
        bump = (math.sin(fu * math.pi) * math.sin(fv * math.pi)) ** 0.45 if t > 0.01 else 0
        r = body * (0.90 + 0.14 * bump)
        return (math.cos(a) * r, y0 + tall * (1 - t), math.sin(a) * r)

    def color(p, n):
        a = math.atan2(p[2], p[0]) % TAU
        u, v = a / TAU * lines + 1e-4, (1 - (p[1] - y0) / tall) * kernels
        shade_ = tint[int(u) % lines, int(max(0, min(kernels, v + 0.5 * (int(u) % 2))))]
        fu, fv = u % 1, (v + 0.5 * (int(u) % 2)) % 1
        bump = max(0, math.sin(fu * math.pi) * math.sin(fv * math.pi)) ** 0.4
        return mix(linear('#c8780a'), mix(linear('#f9b91a'), linear('#ffdc5e'), shade_), 0.25 + 0.75 * bump)
    things = [round_thing(kernels * per_y if not small else 28, lines * per_a, point, color, 0.85, 0.1, 0.15)]
    husk = ('#5f9a35', '#b5d06a', '#dfe9ae')
    for i in range(3 if small else 6):
        a = i / (3 if small else 6) * TAU + 0.3
        things.append(blade(0.30 if i % 2 else 0.25, 0.062, (math.cos(a) * 0.03, 0.03, -math.sin(a) * 0.03), a, 1.35, 1.35 - 0.1 * (i % 2), -0.5, 6 if small else 12, 2 if small else 6, 0.45, veins=2, tones=husk, seed=i, thin=0.6))
    things.append(shoot([(0, -0.02, 0), (0, 0.02, 0), (0, 0.06, 0)], 0.026, 0.040, ('#7fa848', '#b5cf77'), 6 if small else 12))
    for i in range(4 if small else 16):
        a = i * GOLDEN
        things.append(shoot([(0, 0.355, 0), (math.cos(a) * 0.016, 0.395, math.sin(a) * 0.016), (math.cos(a) * 0.045, 0.39 - 0.02 * (i % 3), math.sin(a) * 0.045)], 0.0022, 0.0012, ('#a8662a', '#d9a55a'), 3))
    return things


def corn_plant():
    points = [(0.0, 0.0, 0.0), (0.012, 0.5, 0.0), (-0.008, 1.05, 0.008), (0.012, 1.72, 0.0)]
    things = [shoot(points, 0.038, 0.017, ('#5a8a2e', '#a4c65a'), 9)]
    for i in range(6):
        things.append(dot((0.004, 0.16 + i * 0.25, 0.0), 0.040 - i * 0.003, '#8db04a', 0.35, 9, (1, 0.35, 1)))
    for i in range(10):
        a = i * 2.75
        things.append(blade(0.82 - 0.035 * i, 0.062, (0, 0.18 + i * 0.145, 0), a, 1.1, 1.65, 0.45, 13, 4, 0.34, wave=0.22, veins=1, tones=('#3f8426', '#86c145', '#d2e69a'), seed=i))
    for i in range(9):
        a = i * GOLDEN
        things.append(shoot([(0.012, 1.68, 0), (0.012 + math.cos(a) * 0.05, 1.86, math.sin(a) * 0.05), (0.012 + math.cos(a) * 0.15, 1.95 - 0.03 * (i % 3), math.sin(a) * 0.15)], 0.008, 0.005, ('#c79a3c', '#eccf7a'), 4))
    return things


def tomato(small):
    def point(t, a):
        q = t * math.pi
        lobes = 1 + 0.045 * math.cos(a * 5) * math.exp(-((t - 0.12) / 0.32) ** 2) + 0.012 * math.cos(a * 2 + 1)
        r = math.sin(q) ** 0.86 * 0.128 * lobes
        y = math.copysign(abs(math.cos(q)) ** 0.95, math.cos(q)) * 0.099
        y -= 0.026 * math.exp(-(r / 0.034) ** 2) * (1 if t < 0.5 else -0.3)
        return (math.cos(a) * r, 0.101 + y, math.sin(a) * r)
    red, deep = linear('#e8210c'), linear('#b30d08')

    def color(p, n):
        c = mix(deep, red, step(-0.02, 0.15, p[1]) + 0.2 * wobble(p, 12, 3))
        near = math.hypot(p[0], p[2])
        return mix(c, linear('#f08a2a'), step(0.055, 0.015, near) * step(0.1, 0.18, p[1]) * 0.6)
    things = [round_thing(9 if small else 26, 15 if small else 40, point, color, 0.98, 0.04, 0.15)]
    things += calyx(5 if small else 6, 0.10, 0.017, 0.181, 0.004, 0.40, 0.95, rows=4 if small else 9)
    things.append(shoot([(0, 0.17, 0), (0.002, 0.20, 0), (0.016, 0.235, 0.006)], 0.0085, 0.006, sides=5 if small else 8))
    return things


def tomato_plant():
    things = [shoot([(0.05, -0.02, 0), (0.05, 0.7, 0), (0.05, 1.42, 0)], 0.017, 0.015, ('#a97a42', '#d9b071'), 8, 0.3, 0.8),
              shoot([(0, 0, 0), (0.03, 0.35, 0.035), (0.055, 0.7, -0.03), (0.03, 1.0, 0.035), (0.04, 1.26, 0.0)], 0.022, 0.009, sides=7)]
    for y in (0.42, 0.88):
        things.append(finish(make('string', *tube([(0.045 + math.cos(k / 12 * TAU) * 0.034, y, math.sin(k / 12 * TAU) * 0.036) for k in range(13)], [0.005] * 13, 4)), '#e6d3a4', 0.1))
    for i in range(14):
        a, y = i * GOLDEN, 0.18 + i * 0.082
        long_ = 0.38 - 0.011 * i
        end = lambda t: (0.035 + math.cos(a) * long_ * t, y + long_ * (0.55 * t - 0.62 * t * t), -math.sin(a) * long_ * t)
        things.append(shoot([end(0), end(0.5), end(1)], 0.007, 0.004, sides=4))
        look = dict(rows=8, cross=2, full=0.42, teeth=0.22, tones=('#24601f', '#5a9f35', '#a5cf72'))
        things.append(blade(0.23, 0.080, end(1), a, 0.0, 0.7, 0.3, seed=i, **look))
        for t, s in ((0.5, 0.16), (0.85, 0.19)):
            for k in (-1, 1):
                things.append(blade(s, 0.062, end(t), a + k * 1.15, 0.2, 0.9, 0.3, seed=i + k, **look))
    return things


def sunflower(small):
    def disk(t, a):
        r = 0.150 * min(1, t * 1.9)
        y = 0.062 + 0.040 * (1 - (r / 0.150) ** 2) - 0.022 * math.exp(-(r / 0.05) ** 2) if t <= 0.527 else 0.062 - 0.085 * (t - 0.527) / 0.473
        if t > 0.527: r *= 1 - 0.75 * ((t - 0.527) / 0.473) ** 1.6
        return (math.cos(a) * max(r, 0.002), y, math.sin(a) * max(r, 0.002))
    things = [round_thing(12, 28, disk, lambda p, n: linear('#4a7a2a') if n[1] < 0.1 else mix(linear('#6b3a14'), linear('#2a140c'), step(0.03, 0.13, math.hypot(p[0], p[2]))), 0.3, 0.4)]
    count = 90 if small else 230
    for i in range(count):
        r = 0.143 * math.sqrt((i + 0.5) / count)
        a = i * GOLDEN
        y = 0.062 + 0.040 * (1 - (r / 0.150) ** 2) - 0.022 * math.exp(-(r / 0.05) ** 2)
        f = r / 0.143
        tone = mix(linear('#b7a035'), linear('#5a2c10'), step(0.12, 0.4, f)) if f < 0.4 else mix(linear('#5a2c10'), linear('#e59a1c'), step(0.55, 1.0, f))
        s = (0.0125 if small else 0.0082) * (0.7 + 0.45 * f)
        verts = [(math.cos(a) * r + math.cos(k / 4 * TAU + a) * s, y - 0.002, math.sin(a) * r + math.sin(k / 4 * TAU + a) * s) for k in range(4)] + [(math.cos(a) * (r + 0.004), y + s * 1.7, math.sin(a) * (r + 0.004))]
        things.append(finish(make('seed', verts, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]), lambda p, n, tone=tone, y=y: tone * (1.25 if p[1] > y + 0.004 else 0.7), 0.5))
    petal = dict(rows=6 if small else 9, cross=2 if small else 4, full=0.45, veins=1, gloss=0.4, grain=0.2, thin=0.9)
    for ring_, (n, long_, rise, droop, lift) in enumerate(((19, 0.215, 0.62, 0.55, 0.066), (19, 0.255, 0.20, 0.30, 0.054))):
        for i in range(n):
            a = (i + 0.5 * ring_) / n * TAU + 0.05 * math.sin(i * 3)
            things.append(blade(long_ * (0.92 + 0.16 * ((i * 7) % 5) / 5), 0.042, (math.cos(a) * 0.135, lift, -math.sin(a) * 0.135), a, rise, droop, 0.35, tones=('#f08a05', '#ffcb1f', '#f7a410'), seed=i, **petal))
    things += calyx(11, 0.15, 0.035, 0.03, 0.10, 0.12, 0.15)
    return things


def sunflower_plant():
    things = [shoot([(0, 0, 0), (0.02, 0.6, 0.01), (-0.01, 1.2, 0), (0, 1.62, -0.01), (0, 1.735, 0.03)], 0.036, 0.026, ('#4f7f2a', '#94ba50'), 9, 0.15, 0.9)]
    for i in range(8):
        a, y = i * GOLDEN, 0.26 + i * 0.165
        reach = 0.13
        at = (math.cos(a) * reach, y + 0.085, -math.sin(a) * reach)
        things.append(shoot([(0, y, 0), (at[0] * 0.5, y + 0.05, at[2] * 0.5), at], 0.011, 0.008, sides=5))
        things.append(blade(0.46 - 0.018 * i, 0.195 - 0.009 * i, at, a, 0.30, 0.95, 0.18, 12, 6, 0.36, 0.045, 0.08, 5, ('#2c6a20', '#6bb13a', '#bada83'), i, grain=0.6))
    return things


def watermelon(small):
    def point(t, a):
        q = t * math.pi
        r = math.sin(q) ** 0.93 * 0.258 * (1 + 0.012 * math.cos(a * 9))
        return (-math.cos(q) * 0.352, 0.252 + math.cos(a) * r, math.sin(a) * r)
    dark, mid, light = linear('#0f4a22'), linear('#2f7a34'), linear('#a5d468')

    def color(p, n):
        a = math.atan2(p[2], p[1] - 0.252)
        ragged = wobble((p[0], math.cos(a) * 0.5, math.sin(a) * 0.5), 13, 2) * 1.25 + wobble(p, 34, 4) * 0.7
        band = math.cos(a * 9 + ragged)
        c = mix(light, mid, step(-0.35, 0.05, band))
        c = mix(c, dark, step(0.0, 0.45, band))
        c = mix(c, light, 0.25 * step(0.1, 0.5, wobble((p[0] * 1.0, p[1], p[2]), 40, 7)))
        return mix(c, linear('#efdc8a'), step(0.05, -0.03, p[1] + 0.03 * wobble(p, 9, 1)) * 0.85)
    rows, sides = (34, 54) if small else (56, 90)
    things = [round_thing(rows, sides, point, color, 0.9, 0.12)]
    things.append(shoot([(0.335, 0.252, 0), (0.372, 0.27, 0.0), (0.40, 0.315, 0.015), (0.38, 0.35, 0.04)], 0.018, 0.010, ('#6f8a35', '#a3b860'), 7))
    return things


def cloudberry(small):
    things = []
    count = 19 if small else 32
    for i in range(count):
        t = (i + 0.4) / count
        y = 1 - 1.72 * t
        r = math.sqrt(max(0, 1 - y * y))
        a = i * GOLDEN
        size = (0.036 if small else 0.030) * (1 - 0.18 * max(0, y))
        at = (math.cos(a) * r * 0.072, 0.128 + y * 0.064, math.sin(a) * r * 0.072)
        warm = mix(linear('#f07c0c'), linear('#ffb649'), 0.5 + 0.5 * math.sin(i * 2.7))
        things.append(dot(at, size, lambda p, n, warm=warm: mix(warm, linear('#ffe6b0'), step(0.3, 1.0, n[1]) * 0.4), 0.96, 7 if small else 14, thin=0.55))
    if small: things.append(dot((0, 0.125, 0), 0.075, '#ffb04a', 0.7, 6))
    things += calyx(5 if small else 7, 0.125, 0.030, 0.052, 0.02, 0.15, 0.35, ('#3b7f8c', '#8fcfc8', '#d5f2e6'), 3 if small else 7)
    return things


def cloudberry_plant():
    things = []
    frost = ('#1f6574', '#6fbdb4', '#d9f5ea')
    for i in range(13):
        a, reach, high = i * GOLDEN, 0.13 + 0.028 * (i % 5), 0.60 - 0.085 * (i % 5)
        end = (math.cos(a) * reach, high, -math.sin(a) * reach)
        things.append(shoot([(math.cos(a) * 0.03, 0, -math.sin(a) * 0.03), (end[0] * 0.5, high * 0.65, end[2] * 0.5), end], 0.011, 0.007, ('#7d5a78', '#7fb7b0'), 5))
        for k in (-1, 0, 1):
            things.append(blade(0.24, 0.085, end, a + k * 1.0, 0.35, 0.95, 0.3, 9, 4, 0.5, 0.09, 0.10, 4, frost, i + k, gloss=0.6))
    return things


def wheat_line(t):
    lean = 0.17 * max(0, t - 0.55) ** 2 * 6
    return np.array([lean, 1.24 * t - lean * 0.42, 0.0])


def wheat_ear():
    rows, sides = 14, 6
    pale, gold, deep = linear('#ffe08a'), linear('#f0b63a'), linear('#a8691a')

    def point(t, a):
        u = 1 - t
        at = wheat_line(0.76 + 0.24 * u)
        row = u * rows / 2
        swell = (0.5 + 0.5 * math.cos((row - 0.5 * (int(a / TAU * sides + 0.5) % 2)) * TAU)) ** 0.7
        r = 0.052 * math.sin(math.pi * min(1, 0.10 + 0.90 * t) ** 0.8) ** 0.55 * (0.62 + 0.42 * swell)
        return at + np.array([math.cos(a) * r, 0.10 * r * math.cos(a) * -1, math.sin(a) * r * 0.86])

    def color(p, n):
        side = 0.5 + 0.5 * math.sin((p[1] - 0.94) * 150 + 3 * math.atan2(n[2], n[0]))
        return mix(mix(deep, gold, 0.35 + 0.65 * side), pale, 0.55 * side * max(0, n[1] + 0.4))
    things = [round_thing(rows, sides, point, color, 0.55, 0.2, 0.5)]
    for i in range(9):
        a = i * GOLDEN
        base = wheat_line(0.82 + 0.018 * i)
        out = np.array([math.cos(a) * 0.075 + 0.05, 0.20, math.sin(a) * 0.075])
        root = base + np.array([math.cos(a) * 0.03, 0, math.sin(a) * 0.03])
        across = np.array([-math.sin(a), 0, math.cos(a)]) * 0.0045
        things.append(finish(make('awn', [tuple(root - across), tuple(root + across), tuple(root + out)], [(0, 1, 2)]), '#ffe9a6', 0.4, 0.0, 0.7))
    return things


def wheat_stalk():
    straw = ('#a98a34', '#dcb84e', '#f7e4a0')
    low, high = linear('#8f8a35'), linear('#e6c259')

    def point(t, a):
        at = wheat_line(0.78 * (1 - t))
        r = 0.0105 + 0.004 * t
        return at + np.array([math.cos(a) * r, 0, math.sin(a) * r])
    things = [round_thing(4, 4, point, lambda p, n: mix(low, high, min(1, p[1] / 0.8)), 0.4, 0.3, 0.3)]
    for i, (y, a, size) in enumerate(((0.22, 0.6, 0.46), (0.45, 3.4, 0.42), (0.66, 5.2, 0.34))):
        things.append(blade(size, 0.026, (0, y, 0), a, 1.15, 1.9, 0.35, 5, 2, 0.35, wave=0.2, veins=1, tones=straw, seed=i, thin=0.8))
    return things


def save(name, build, reach=0.12, floor=None, strength=0.85):
    if ONLY and not any(name == o or name.startswith(o + '-') for o in ONLY):
        return
    things = build()
    shade(things, reach, floor, strength)
    write(OUT, name, things, 0.36 if name.startswith('fleet-wheat') else 0.45 if name in ('grapes-plant', 'papaya-plant') else 0.22 if name.endswith('-plant') else 0.3 if name.endswith('-small') or name == 'pumpkin' else None)


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    save('pumpkin', lambda: [pumpkin(), pumpkin_stem()], 0.22, 0.0, 1.0)
    save('pumpkin-plant', pumpkin_vine, 0.25, -0.02, 0.8)
    save('soil', bed, 0.12, None, 1.0)
    save('watermelon', lambda: watermelon(False), 0.22, 0.0)
    save('watermelon-small', lambda: watermelon(True), 0.22, 0.0)
    save('watermelon-plant', lambda: pumpkin_vine(cut=0.2, tones=('#2a6a34', '#3b7f3c', '#5aa04a', '#7fb868')), 0.25, -0.02, 0.8)
    for name, item, plant in (('carrot', carrot, carrot_plant), ('strawberry', strawberry, strawberry_plant), ('corn', corn, corn_plant), ('tomato', tomato, tomato_plant), ('sunflower', sunflower, sunflower_plant), ('cloudberry', cloudberry, cloudberry_plant)):
        save(name, lambda: item(False), 0.06)
        save(name + '-small', lambda: item(True), 0.06)
        save(name + '-plant', plant, 0.22, -0.02, 0.85)
    save('fleet-wheat-ear', wheat_ear, 0.05)
    save('fleet-wheat-stalk', wheat_stalk, 0.4, 0.0, 0.8)
