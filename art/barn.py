"""Models the barn and what it grows into: python barn.py <folder>.
Name some after `--` to make only those. The doors face +z; the floor is y 0."""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

from crops import save
from kit import TAU, ball, finish, lathe, linear, loft, make, mix, modify, slab, step, wire, wobble
from machines import CREAM, DARK, GOLD, RED, STEEL, TEAL, WOOD, basket, grained, place, tractor, words, worn, wheel
from robot import bolt, gear, hose, old_arm, old_body, rounds, rusty

WIDE, DEEP = 3.6, 4.5  # half the width and the depth
SIDE = 3.2
ROOF = [(3.92, 2.78), (2.52, 5.28), (0.0, 6.50)]  # the outside of the roof, from the eaves to the ridge
TIN = '#9fb0b4'
rng = np.random.default_rng(4)


def gable(x):
    """How high the end wall reaches."""
    x = abs(x)
    return 5.2 + (2.5 - x) / 2.5 * 1.2 if x < 2.5 else 3.2 + (3.6 - x) / 1.1 * 2.0


def boards(specs, gloss=0.3, grain=0.5, vary=0.16):
    """Many plain boards as one light mesh with crisp edges.
    Each is (size, at, tone) with, after that, a matrix to turn it and a function to reshape its points."""
    verts, faces, colors = [], [], []
    for i, (size, at, tone, *more) in enumerate(specs):
        size, at = np.array(size, float), np.array(at, float)
        turn = more[0] if more and more[0] is not None else None
        reshape = more[1] if len(more) > 1 else None
        along = int(np.argmax(size))
        u, v = [k for k in range(3) if k != along]
        n = max(1, int(round(size[along] / 0.45)))
        first = len(verts)
        shade = 1 + vary * (rng.random() - 0.6)
        base = linear(tone)
        for j in range(n + 1):
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p = np.zeros(3)
                p[along], p[u], p[v] = (j / n - 0.5) * size[along], a * size[u] / 2, b * size[v] / 2
                if turn is not None:
                    p = np.array(turn @ Vector(p))
                p = p + at
                if reshape:
                    p = np.array(reshape(p))
                verts.append(p)
                q = j * 1.7 + i * 3.1
                colors.append(base * shade * (0.90 + 0.22 * wobble((q, a * 0.7, i * 0.37), 0.9, 2)))
        faces += [(first + j * 4 + k, first + j * 4 + (k + 1) % 4, first + (j + 1) * 4 + (k + 1) % 4, first + (j + 1) * 4 + k) for j in range(n) for k in range(4)]
        faces += [tuple(first + k for k in range(4)), tuple(first + n * 4 + k for k in range(4))]
    thing = make('boards', verts, faces)
    for name, values in (('Color', [np.append(np.clip(c, 0, 1), 1) for c in colors]), ('Skin', [(gloss, grain, 0, 1)] * len(verts))):
        layer = thing.data.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
        layer.data.foreach_set('color', np.array(values, np.float32).ravel())
    for p in thing.data.polygons:
        p.use_smooth = True
    modify(thing, 'EDGE_SPLIT', split_angle=0.7)
    return thing


def sheet(wide, long, matrix, color, waves, depth=0.028, rows=6, gloss=0.6):
    """Corrugated tin: `wide` along x, `long` along z, lying flat before `matrix`."""
    n = waves * 6
    rings = []
    for j in range(rows + 1):
        z = (j / rows - 0.5) * long
        top = [((k / n - 0.5) * wide, math.cos(k / 6 * TAU) * depth, z) for k in range(n + 1)]
        rings.append(top + [(x, y - 0.012, z) for x, y, z in reversed(top)])
    thing = finish(make('sheet', *loft(rings)), color, gloss)
    thing.data.transform(matrix)
    return thing


def slope(a, b, z):
    """A frame on the roof between two of its corners: x along the ridge, y out, z down the slope."""
    a, b = np.array(a, float), np.array(b, float)
    down = np.array([a[0] - b[0], a[1] - b[1]])
    length = np.linalg.norm(down)
    down /= length
    return length, lambda s, t, out: ((b[0] + down[0] * t + -down[1] * out) * s, b[1] + down[1] * t + down[0] * out, z)


def barn():
    walls = []
    for i in range(24):
        x = -3.45 + i * 0.3
        low = 3.12 if abs(x) < 1.56 else 0.22
        for z in (DEEP - 0.03, -DEEP + 0.03):
            base = low if z > 0 else 0.22
            walls.append(((0.292, 1.0, 0.07), (x, 0.5, z), RED, None, lambda p, base=base: (p[0], base + p[1] * (gable(p[0]) - base), p[2])))
    for i in range(30):
        z = -4.35 + i * 0.3
        walls += [((0.07, SIDE - 0.22, 0.292), (s * (WIDE - 0.03), (SIDE + 0.22) / 2, z), RED) for s in (-1, 1)]
    things = [boards(walls, 0.35, 0.6, 0.26)]
    things.append(boards([((0.03, SIDE - 0.25, 0.05), (s * (WIDE + 0.018), (SIDE + 0.25) / 2, -4.2 + i * 0.6), '#a82817') for s in (-1, 1) for i in range(15)], 0.35, 0.5))
    # Fieldstones along the foot of the walls.
    stones = []
    for s in (-1, 1):
        stones += [((s * (WIDE + 0.01)), -4.3 + i * 0.46) for i in range(20)]
        stones += [(x, s * (DEEP + 0.01)) for x in np.arange(-3.5, 3.6, 0.46) if s < 0 or abs(x) > 1.75]
    for i, (x, z) in enumerate(stones):
        r = 0.23 + 0.05 * math.sin(i * 2.7)
        things.append(ball((x, 0.12, z), r, lambda p, n, i=i: linear(('#a39a8c', '#8d8a86', '#b5a78f', '#7f7d7e')[i % 4]) * (0.85 + 0.3 * wobble(p, 7, i)), 0.15, 8, (1, 0.72 + 0.1 * math.sin(i * 1.9), 1)))
    # The roof: rows of shingles over plain decks.
    shingles, tones = [], ['#6d5a55', '#7a635b', '#63524f', '#84695c']
    for (a, b), rows in ((ROOF[:2], 9), (ROOF[1:], 9)):
        length, at = slope(a, b, 0)
        angle = math.atan2(a[1] - b[1], a[0] - b[0])  # going down
        for s in (-1, 1):
            turn = Matrix.Rotation(s * angle if s > 0 else math.pi - angle, 4, 'Z')
            shingles.append(((length, 0.05, 9.7), (*at(s, length / 2, -0.03)[:2], 0), '#4a3d3a', turn))
            for j in range(rows):
                t = (j + 0.62) * length / rows
                z, i = -4.95, j
                while z < 4.93:
                    w = min(0.40 + 0.22 * rng.random(), 4.95 - z)
                    lift = Matrix.Rotation(-s * 0.075, 4, 'Z')
                    drop = 0.03 * (rng.random() - 0.5)
                    x, y, _ = at(s, t + drop, 0.030)
                    shingles.append(((length / rows * 1.36, 0.045, w - 0.018), (x, y, z + w / 2), tones[int(rng.integers(4))], lift @ turn))
                    z += w
    things.append(boards(shingles, 0.18, 0.7, 0.22))
    for z in np.linspace(-4.7, 4.7, 12):  # the ridge
        things.append(boards([((0.34, 0.05, 0.82), (s * 0.13, ROOF[2][1] + 0.045, z), '#5d4c49', Matrix.Rotation(-s * 0.45, 4, 'Z')) for s in (-1, 1)], 0.2, 0.6))
    # White trim: corners, rakes, the frame of the door and the round window.
    trim = [((0.20, SIDE - 0.1, 0.20), (s * WIDE, SIDE / 2 + 0.1, z), CREAM) for s in (-1, 1) for z in (-DEEP, DEEP)]
    for z in (DEEP + 0.42, -DEEP - 0.42):
        for a, b in (ROOF[:2], ROOF[1:]):
            dx, dy = a[0] - b[0], a[1] - b[1]
            for s in (-1, 1):
                trim.append(((math.hypot(dx, dy) + 0.05, 0.24, 0.07), (s * (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.11, z), CREAM, Matrix.Rotation(math.atan2(dy, dx) if s > 0 else math.pi - math.atan2(dy, dx), 4, 'Z')))
    trim += [((0.20, 3.12, 0.10), (s * 1.66, 1.56, DEEP + 0.05), CREAM) for s in (-1, 1)] + [((3.72, 0.22, 0.12), (0, 3.20, DEEP + 0.06), CREAM)]
    things.append(boards(trim, 0.45, 0.35, 0.06))
    ring = [(math.cos(k / 36 * TAU) * 0.55, 4.72 + math.sin(k / 36 * TAU) * 0.55, DEEP + 0.06) for k in range(36)]
    things.append(wire(ring, 0.085, worn(CREAM, 2), 0.45, 9, True))
    things += place([lathe([(0.001, 0), (0.53, 0), (0.53, 0.02), (0.001, 0.03)], 30, lambda p, n: mix(linear('#ffd98a'), linear('#f0a94a'), 0.5 + 0.8 * wobble(p, 2.2, 1)), 0.95)], (0, 4.72, DEEP + 0.03), (math.pi / 2, 0, 0))
    things.append(boards([((0.07, 1.06, 0.06), (0, 4.72, DEEP + 0.08), CREAM), ((1.06, 0.07, 0.06), (0, 4.72, DEEP + 0.08), CREAM)], 0.45, 0.3, 0.05))
    # A window on each long side.
    for s in (-1, 1):
        for z in (-2.4, 1.9):
            if s > 0:
                continue
            things.append(boards([((0.05, 0.9, 1.0), (s * (WIDE + 0.03), 1.9, z), '#ffcf7d')] + [((0.09, 1.1, 0.11), (s * (WIDE + 0.05), 1.9, z + d), CREAM) for d in (-0.53, 0, 0.53)] + [((0.09, 0.11, 1.16), (s * (WIDE + 0.05), 1.9 + d, z), CREAM) for d in (-0.5, 0.5)], 0.6, 0.2, 0.05))
    # A cupola with slats, and a carrot for a weathervane.
    top = ROOF[2][1]
    slats = [((0.10, 0.95, 0.10), (x * 0.45, top + 0.35, z * 0.45), CREAM) for x in (-1, 1) for z in (-1, 1)]
    for k in range(6):
        for s in (-1, 1):
            slats += [((0.84, 0.10, 0.03), (0, top + 0.08 + k * 0.125, s * 0.44), '#f0dfbd', Matrix.Rotation(s * 0.6, 4, 'X')), ((0.03, 0.10, 0.84), (s * 0.44, top + 0.08 + k * 0.125, 0), '#f0dfbd', Matrix.Rotation(-s * 0.6, 4, 'Z'))]
    slats += [((0.80, 0.8, 0.80), (0, top + 0.35, 0), '#4a3a34'), ((1.12, 0.09, 1.12), (0, top + 0.86, 0), CREAM)]
    things.append(boards(slats, 0.4, 0.3, 0.08))
    hood = [[(x * r, y, z * r) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, y in ((0.62, top + 0.90), (0.40, top + 1.08), (0.18, top + 1.36), (0.03, top + 1.50))]
    cap = finish(make('cap', *loft(hood)), worn('#3f8a86', 3), 0.6)
    modify(cap, 'EDGE_SPLIT', split_angle=0.7)
    things.append(cap)
    things.append(wire([(0, top + 1.45, 0), (0, top + 2.15, 0)], 0.022, DARK, 0.6, 8))
    things.append(wire([(-0.30, top + 1.80, 0), (0.30, top + 1.80, 0)], 0.014, DARK, 0.6, 6))
    things.append(wire([(0, top + 1.80, -0.30), (0, top + 1.80, 0.30)], 0.014, DARK, 0.6, 6))
    things += place([lathe([(0.001, -0.48), (0.02, -0.44), (0.055, -0.20), (0.085, 0.08), (0.092, 0.18), (0.07, 0.24), (0.001, 0.25)], 16, lambda p, n: linear('#f07f22') * (0.9 + 0.2 * wobble((0, p[1], 0), 20, 1)), 0.6)], (0.02, top + 2.13, 0), (0, 0, math.pi / 2 + 0.05))
    things += [wire([(-0.22, top + 2.13, 0), (-0.38, top + 2.16 + a, b), (-0.50, top + 2.20 + a * 2.2, b * 2)], [0.022, 0.026, 0.008], '#5f9a35', 0.4, 7) for a, b in ((0, 0), (0.07, 0.05), (-0.06, -0.05), (0.03, -0.08))]
    # A horseshoe over the door for luck, and lamps on goosenecks.
    shoe = [(math.sin(a) * 0.13, 3.52 - math.cos(a) * 0.16, DEEP + 0.05) for a in np.linspace(-2.5, 2.5, 18)]
    things.append(wire(shoe, 0.026, '#6a625c', 0.7, 7))
    for s in (-1, 1):
        things.append(wire([(s * 2.35, 3.35, DEEP + 0.02), (s * 2.35, 3.62, DEEP + 0.16), (s * 2.35, 3.62, DEEP + 0.42), (s * 2.35, 3.44, DEEP + 0.50)], 0.022, DARK, 0.6, 7))
        things.append(lathe([(0.001, 3.46), (0.05, 3.45), (0.09, 3.40), (0.20, 3.31), (0.21, 3.29), (0.17, 3.30), (0.001, 3.38)], 20, lambda p, n: linear(TEAL) if n[1] > -0.2 else linear('#fff0c0'), 0.7, (s * 2.35, 0, DEEP + 0.50)))
    # Hay beside the door.
    for x, y, z, a in ((-2.75, 0.36, 5.45, 0.2), (-2.65, 1.06, 5.4, 0.5), (-3.95, 0.36, 5.3, -0.1)):
        things += place(bale(), (x, y, z), (0, a, 0))
    return things


def bale():
    straw = lambda p, n: mix(linear('#b9832a'), linear('#f3d47e'), 0.5 + 0.5 * wobble((p[0] * 0.35, p[1], p[2]), 26, 3)) * (0.86 + 0.25 * wobble(p, 6, 1))
    block = slab((1.25, 0.72, 0.80), (0, 0, 0), straw, 0.2, 0.09, cuts=(9, 5, 6), grain=1.0)
    for v in block.data.vertices:
        v.co += Vector(v.co).normalized() * 0.030 * wobble(v.co, 9, 2)
    things = [block]
    for x in (-0.36, 0.36):
        c = [(x, 0.375, -0.415), (x, 0.375, 0.415), (x, -0.375, 0.415), (x, -0.375, -0.415)]
        things.append(wire([np.array(c[k // 6]) * (1 - k % 6 / 6) + np.array(c[(k // 6 + 1) % 4]) * (k % 6 / 6) for k in range(24)], 0.012, '#c2482e', 0.3, 5, True))
    for i in range(26):
        a = rng.random(3) - 0.5
        p = np.array([a[0] * 1.25, 0.36 * np.sign(a[1]), a[2] * 0.8]) if i % 2 else np.array([a[0] * 1.25, a[1] * 0.7, 0.40 * np.sign(a[2])])
        d = (rng.random(3) - 0.5) * 0.22
        things.append(wire([p, p + d * 0.5 + p * 0.08, p + d + p * 0.10], [0.008, 0.007, 0.003], '#f0cd74', 0.2, 4))
    return things


def leaf(s):
    """One leaf of the big door, 1.56 wide, its middle at the origin."""
    list_ = [((0.250, 3.02, 0.05), (-0.65 + i * 0.26, 1.56, 0), '#b52a19') for i in range(6)]
    for y in (0.18, 2.94):
        list_.append(((1.56, 0.20, 0.05), (0, y, 0.05), CREAM))
    list_ += [((0.18, 2.96, 0.05), (d * 0.69, 1.56, 0.052), CREAM) for d in (-1, 1)]
    a = math.atan2(2.56, 1.2)
    list_ += [((math.hypot(1.2, 2.56), 0.16, 0.04), (0, 1.56, 0.048 + 0.012 * d), CREAM, Matrix.Rotation(d * a, 4, 'Z')) for d in (-1, 1)]
    things = [boards(list_, 0.4, 0.45, 0.10)]
    things.append(wire([(-s * 0.55, 1.42, 0.09), (-s * 0.55, 1.46, 0.15), (-s * 0.55, 1.74, 0.15), (-s * 0.55, 1.78, 0.09)], 0.018, DARK, 0.7, 7))
    for d in (-0.45, 0.45):  # the wheels it rolls on
        things.append(boards([((0.07, 0.36, 0.025), (d, 3.10, 0.085), '#55504c')], 0.5, 0.2))
        things += place([lathe([(0.001, -0.02), (0.085, -0.02), (0.085, 0.02), (0.001, 0.02)], 16, STEEL, 0.8)], (d, 3.26, 0.09), (math.pi / 2, 0, 0))
    return things


def doors_shut():
    return place(leaf(-1), (-0.785, 0, DEEP + 0.13)) + place(leaf(1), (0.785, 0, DEEP + 0.13))


# ---- The workshop ----

def inside():
    """What the open doors show: a bench, tools, and a robot that is not quite finished."""
    things = place(leaf(-1), (-2.50, 0, DEEP + 0.14)) + place(leaf(1), (2.50, 0, DEEP + 0.14))
    things.append(wire([(-3.4, 3.27, DEEP + 0.17), (3.4, 3.27, DEEP + 0.17)], 0.022, '#55504c', 0.7, 7))
    room = [((0.36, 3.2, 0.05), (-1.62 + i * 0.36, 1.6, 1.35), '#dca46c') for i in range(10)]
    room += [((0.05, 3.2, 0.36), (s * 1.78, 1.6, 1.5 + i * 0.36), '#c78c58') for s in (-1, 1) for i in range(9)]
    room += [((0.34, 0.05, 3.2), (-1.62 + i * 0.36, 0.03, 2.95), '#bd8a5c') for i in range(10)]
    room += [((3.6, 0.05, 3.2), (0, 3.18, 2.95), '#8a5c3c')]
    # The bench along the back.
    room += [((3.3, 0.09, 0.75), (0, 0.98, 1.78), '#c08a52')] + [((0.10, 0.94, 0.10), (x, 0.47, z), '#8a5a34') for x in (-1.5, 0, 1.5) for z in (1.5, 2.08)] + [((3.1, 0.05, 0.55), (0, 0.35, 1.8), '#8a5a34')]
    room += [((2.9, 0.06, 0.28), (0.1, 2.28, 1.52), '#b57f48')]
    things.append(boards(room, 0.2, 0.7, 0.2))
    # Tools on the wall, each on its nail.
    for i, x in enumerate((-1.3, -1.05, -0.80)):  # spanners
        h = 0.34 - i * 0.05
        things.append(wire([(x, 1.45, 1.40), (x, 1.45 + h, 1.40)], 0.020, STEEL, 0.85, 7))
        for y, sweep in ((1.45 + h, 1), (1.45, -1)):
            things.append(wire([(x + math.sin(a) * 0.048, y + sweep * (0.03 - math.cos(a) * 0.048), 1.40) for a in np.linspace(-2.2, 2.2, 10)], 0.016, STEEL, 0.85, 6))
    things.append(wire([(-0.45, 1.42, 1.40), (-0.45, 1.86, 1.40)], 0.022, grained(WOOD, 1, 1), 0.3, 7))
    things.append(slab((0.26, 0.11, 0.09), (-0.45, 1.88, 1.42), STEEL, 0.8, 0.015))
    things.append(slab((0.56, 0.18, 0.012), (0.95, 1.72, 1.40), STEEL, 0.9, 0.003, tilt=0.0))
    things.append(slab((0.16, 0.20, 0.04), (0.60, 1.72, 1.41), worn(GOLD, 3), 0.5, 0.02))
    for i, (x, r, tone) in enumerate(((0.0, 0.20, GOLD), (0.30, 0.12, '#b9763a'))):
        things += place([gear(r, 0.05, 12 - i * 3, worn(tone, i), 0.8)], (x, 1.70 + i * 0.15, 1.42))
    # On the shelf: tins of paint and jars of screws.
    for i, tone in enumerate((RED, TEAL, GOLD, '#7fae4c', CREAM, '#d98a2b', '#8a5fa0')):
        things.append(lathe([(0.001, 2.31), (0.085, 2.31), (0.088, 2.50), (0.094, 2.505), (0.094, 2.52), (0.08, 2.525), (0.001, 2.52)], 14, lambda p, n, tone=tone: linear(tone) if p[1] < 2.503 else linear(STEEL), 0.7, (-1.15 + i * 0.40, 0, 1.52)))
    # On the bench: a vise, a lamp, a second churn with one arm in, and an arm still to go.
    things += [slab((0.16, 0.16, 0.24), (-1.25, 1.12, 1.95), worn(RED, 4), 0.7, 0.02), slab((0.22, 0.13, 0.05), (-1.25, 1.24, 2.05), STEEL, 0.8, 0.012), slab((0.22, 0.13, 0.05), (-1.25, 1.24, 2.16), STEEL, 0.8, 0.012), wire([(-1.25, 1.14, 2.0), (-1.25, 1.14, 2.30)], 0.02, STEEL, 0.8), wire([(-1.36, 1.14, 2.29), (-1.14, 1.14, 2.29)], 0.012, STEEL, 0.8)]
    half = [t for t in old_body()]
    things += place(half, (0.15, 0.48, 1.78), (0, 0.35, 0))
    things += place(old_arm(), (0.95, 1.10, 1.95), (0, 0.4, math.pi / 2))
    things.append(slab((0.42, 0.20, 0.22), (1.32, 1.12, 1.66), worn(RED, 6), 0.8, 0.02))
    things.append(wire([(1.18, 1.21, 1.66), (1.18, 1.30, 1.66), (1.46, 1.30, 1.66), (1.46, 1.21, 1.66)], 0.013, DARK, 0.6, 6))
    # A lamp on a cord. Its bulb is lit by the game.
    things.append(wire([(0, 3.15, 3.0), (0, 2.75, 3.0)], 0.010, DARK, 0.4, 5))
    things.append(lathe([(0.001, 2.78), (0.05, 2.77), (0.09, 2.70), (0.26, 2.58), (0.27, 2.56), (0.22, 2.57), (0.001, 2.68)], 22, lambda p, n: linear(TEAL) if n[1] > -0.2 else linear('#fff0c0'), 0.7, (0, 0, 3.0)))
    # Crates and a wheel by the wall.
    things += place([slab((0.55, 0.5, 0.55), (0, 0.27, 0), grained('#c08a52', 2), 0.25, 0.02, cuts=(3, 3, 3), grain=0.6)], (1.35, 0, 3.3), (0, 0.3, 0))
    return things


def patched():
    """Outside, from the workshop on: a stovepipe, a tin patch, a ladder and an aerial."""
    things = []
    length, at = slope(ROOF[1], ROOF[2], 0)
    for s, z, wide in ((1, 1.6, 2.3), (-1, -1.9, 1.9)):
        angle = math.atan2(ROOF[1][1] - ROOF[2][1], ROOF[1][0]) * s
        x, y, _ = at(s, 1.45, 0.105)
        m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(angle, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        things.append(sheet(wide, 1.75, m, rusty(TIN, 5.0, 5.4, 3), 9))
        for dz in (-0.42, 0, 0.42):
            for t in (0.75, 2.12):
                px, py, _ = at(s, t, 0.15)
                things.append(bolt((px, py, z + dz * wide), 0.028, (s * 0.4, 1, 0)))
    pipe = rusty('#8f8a84', 5.0, 5.1, 5)
    things.append(wire([(-1.6, 5.2, 2.6), (-1.6, 6.9, 2.6), (-1.6, 7.15, 2.6)], 0.17, pipe, 0.55, 16))
    things.append(wire([(-1.6, 6.05, 2.6), (-1.6, 6.12, 2.6)], 0.27, '#5b5552', 0.4, 16))
    for y in (6.45, 6.95):
        things.append(wire([(-1.6 + math.cos(k / 20 * TAU) * 0.175, y, 2.6 + math.sin(k / 20 * TAU) * 0.175) for k in range(20)], 0.018, STEEL, 0.7, 6, True))
    things.append(lathe([(0.001, 7.60), (0.10, 7.52), (0.32, 7.38), (0.33, 7.36), (0.001, 7.42)], 20, pipe, 0.55, (-1.6, 0, 2.6)))
    things += [wire([(-1.6 + math.cos(a) * 0.16, 7.1, 2.6 + math.sin(a) * 0.16), (-1.6 + math.cos(a) * 0.2, 7.42, 2.6 + math.sin(a) * 0.2)], 0.012, STEEL, 0.6, 5) for a in (0.5, 2.6, 4.7)]
    # A dish made from a colander, turned to the sky.
    dish = [lathe([(0.001, 0), (0.12, 0.02), (0.26, 0.09), (0.36, 0.20), (0.375, 0.20), (0.27, 0.07), (0.12, -0.005), (0.001, -0.02)], 26, worn(CREAM, 2), 0.7), wire([(0, 0, 0), (0, 0.32, 0)], 0.012, DARK, 0.5, 6), ball((0, 0.34, 0), 0.04, RED, 0.8, 12)]
    things += place(dish, (1.75, 6.30, 3.7), (0.75, 0.4, 0))
    things.append(wire([(1.75, 5.75, 3.6), (1.75, 6.28, 3.66)], 0.03, DARK, 0.5, 8))
    # Bulbs on a string over the door; see the game for their light.
    things.append(wire([(-1.9 + 3.8 * t, 3.60 - 0.22 * math.sin(t * math.pi * 2 % math.pi), DEEP + 0.30) for t in np.linspace(0, 1, 21)], 0.009, DARK, 0.3, 5))
    return things


def sign(text, size, wide, tone, ink):
    things = [boards([((wide, 0.27, 0.06), (0, y, 0), tone) for y in (-0.14, 0.14)] + [((wide + 0.12, 0.07, 0.09), (0, y, 0.01), GOLD) for y in (-0.31, 0.31)] + [((0.07, 0.69, 0.09), (s * (wide / 2 + 0.03), 0, 0.01), GOLD) for s in (-1, 1)], 0.4, 0.5, 0.1)]
    return things + [words(text, size, (0, 0.0, 0.05), ink, 0.018)]


def drum(at, tone, seed):
    ribs = [(0.001, 0), (0.28, 0), (0.29, 0.02)] + [(0.28 + (0.014 if abs(y - 0.28) < 0.025 or abs(y - 0.56) < 0.025 else 0), y) for y in np.linspace(0.05, 0.80, 28)] + [(0.29, 0.83), (0.27, 0.845), (0.26, 0.82), (0.001, 0.82)]
    return lathe(ribs, 26, rusty(tone, 0.02, 0.22, seed), 0.55, at)


def workshop():
    """The sign, and a lean-to of tin along one side for whatever may come in handy."""
    things = place(sign('WORKSHOP', 0.40, 2.75, '#3b6f74', '#fff1cf'), (0, 3.98, DEEP + 0.20))
    x0, x1, z0, z1 = WIDE, 6.5, -0.6, 3.6
    things.append(boards([((0.14, 2.35, 0.14), (x1 - 0.1, 1.17, z), '#8a5a34') for z in (z0 + 0.1, (z0 + z1) / 2, z1 - 0.1)] + [((0.12, 0.16, z1 - z0 + 0.2), (x1 - 0.1, 2.40, (z0 + z1) / 2), '#8a5a34')] + [((0.10, 0.10, 0.9), (x1 - 0.1, 2.05, z1 - 0.55), '#8a5a34', Matrix.Rotation(-0.8, 4, 'X'))], 0.2, 0.7))
    drop = math.atan2(0.62, x1 - x0 + 0.3)
    for i, tone in enumerate((TIN, '#b7855a', TIN)):
        m = Matrix.Translation(((x0 + x1) / 2 + 0.12, 2.78 + 0.015 * (i % 2), z0 + 0.68 + i * 1.42)) @ Matrix.Rotation(-drop, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        things.append(sheet(1.52, x1 - x0 + 0.55, m, rusty(tone, 2.3, 2.5, i), 8))
    # Under it: drums, crates, old tractor wheels, pipes and a barrow of gears.
    things += [drum((4.05, 0, 3.05), '#3f8a86', 1), drum((4.72, 0, 3.25), '#c98a3c', 2), drum((4.35, 0.845, 3.12), '#b9402c', 3)]
    things += place(wheel(0.74, 0.36, 18, GOLD), (3.92, 0.72, 1.6), (0, 0, 0.16))
    things += place(wheel(0.42, 0.22, 14, RED), (4.35, 0.40, 1.75), (0, 0.15, 0.32))
    things.append(boards([((0.8, 0.08, 0.10), (5.5, 0.05, 2.2 + d), '#8a5a34') for d in (-0.3, 0.3)] + [((0.13, 0.55, 0.85), (5.15 + i * 0.145, 0.38, 2.2), '#c08a52') for i in (0, 5)] + [((0.72, 0.12, 0.03), (5.51, 0.18 + k * 0.17, 2.2 + d), '#c08a52') for k in range(3) for d in (-0.42, 0.42)], 0.25, 0.7))
    for i, (x, y, z, r, tone) in enumerate(((5.40, 0.42, 2.12, 0.26, GOLD), (5.66, 0.52, 2.36, 0.20, '#b9763a'), (5.45, 0.62, 2.40, 0.16, STEEL))):
        things += place([gear(r, 0.08, 11, worn(tone, i), 0.75)], (x, y, z), (1.1 + i * 0.4, i, 0))
    for i in range(7):
        a = i * 0.9
        things.append(wire([(5.75 + (i % 3) * 0.13, 0.08 + (i // 3) * 0.12, -0.45), (5.75 + (i % 3) * 0.13, 0.08 + (i // 3) * 0.12, 1.45)], 0.055, ('#b9763a', STEEL, '#8f8a84')[i % 3], 0.7, 12))
    things.append(boards([((0.95, 0.9, 0.06), (4.6, 0.5, -0.45), '#a8703f')] + [((0.95, 0.06, 0.5), (4.6, 0.1 + k * 0.42, -0.22), '#b57f48') for k in range(3)], 0.2, 0.7))
    return things


# ---- The factory ----

COPPER = '#c9743a'


def factory():
    """A hall with a saw-tooth roof beside the barn, two chimneys, a tank and a belt that comes out at the front."""
    things = place(sign('GRANDPA & CO', 0.34, 3.0, '#8f2014', '#ffe9b0'), (0, 3.98, DEEP + 0.20))
    x0, x1, z0, z1, high = WIDE, 9.3, -4.0, 3.4, 3.3
    middle = (x0 + x1) / 2
    panel = lambda p, n: linear('#4f9a98') * (0.92 + 0.12 * wobble(p, 2.5, 3) + 0.05 * wobble(p, 18, 1))
    upright = Matrix.Rotation(math.pi / 2, 4, 'X')
    # Walls of ribbed panels: the long side, the back, and the front with a wide door.
    things.append(sheet(z1 - z0, high - 0.4, Matrix.Translation((x1, high / 2 + 0.2, (z0 + z1) / 2)) @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ upright, panel, 28, 0.03, 5))
    things.append(sheet(x1 - x0, high - 0.4, Matrix.Translation((middle, high / 2 + 0.2, z0)) @ upright, panel, 22, 0.03, 5))
    for a, b in ((x0, 4.35), (7.15, x1)):
        things.append(sheet(b - a, high - 0.4, Matrix.Translation(((a + b) / 2, high / 2 + 0.2, z1)) @ upright, panel, int((b - a) * 4), 0.03, 5))
    things.append(sheet(2.8, high - 2.5, Matrix.Translation((5.75, (high + 2.5) / 2, z1)) @ upright, panel, 11, 0.03, 2))
    frame = [((x1 - x0 + 0.2, 0.40, 0.16), (middle, 0.2, z), '#b9aa95') for z in (z0, )] + [((0.16, 0.40, z1 - z0), (x1, 0.2, (z0 + z1) / 2), '#b9aa95')] + [((b - a, 0.40, 0.16), ((a + b) / 2, 0.2, z1), '#b9aa95') for a, b in ((x0, 4.35), (7.15, x1 + 0.08))]
    frame += [((0.20, high + 0.1, 0.20), (x, high / 2, z), CREAM) for x, z in ((x1, z1), (x1, z0), (4.35, z1), (7.15, z1))] + [((3.0, 0.20, 0.20), (5.75, 2.52, z1), CREAM), ((x1 - x0 + 0.2, 0.20, 0.22), (middle, high, z1 + 0.02), CREAM), ((0.22, 0.20, z1 - z0 + 0.2), (x1 + 0.02, high, (z0 + z1) / 2), CREAM)]
    # Inside the wide door: a dark room with a lit back wall.
    frame += [((0.5, 2.5, 0.06), (4.6 + i * 0.5, 1.25, 0.9), '#6a5a4c') for i in range(5)] + [((2.9, 0.05, 2.6), (5.75, 0.03, 2.1), '#8d8276')] + [((0.06, 2.5, 2.5), (x, 1.25, 2.1), '#57493e') for x in (4.36, 7.14)] + [((2.9, 0.06, 2.6), (5.75, 2.5, 2.1), '#3c322b')]
    # The roof: three teeth, glass to the front.
    step_ = (z1 - z0) / 3
    for k in range(3):
        back, front = z0 + k * step_, z0 + (k + 1) * step_
        run = math.hypot(step_, 1.25)
        things.append(sheet(x1 - x0 + 0.3, run + 0.12, Matrix.Translation((middle, high + 0.70, (back + front) / 2)) @ Matrix.Rotation(-math.atan2(1.25, step_), 4, 'X'), worn('#8fa3a8', k), 22, 0.026, 5))
        frame += [((x1 - x0 + 0.24, 0.12, 0.14), (middle, high + y, front), CREAM) for y in (0.12, 1.28)] + [((0.10, 1.2, 0.12), (x0 + 0.12 + i * (x1 - x0 - 0.2) / 6, high + 0.68, front), CREAM) for i in range(7)]
        for i in range(6):
            w = (x1 - x0 - 0.2) / 6
            things.append(slab((w - 0.10, 1.05, 0.03), (x0 + 0.12 + (i + 0.5) * w, high + 0.68, front), lambda p, n: mix(linear('#ffdf96'), linear('#bfe6ea'), step(high + 0.4, high + 1.1, p[1] + 0.2 * wobble(p, 1.5, 2))), 1.0, 0.0, cuts=(1, 3, 1)))
        for x in (x0 + 0.02, x1 - 0.02):
            tri = [[(x + d, high, back), (x + d, high, front), (x + d, high + 1.25, front)] for d in (-0.03, 0.03)]
            side = finish(make('gable', *loft(tri)), panel, 0.5)
            modify(side, 'EDGE_SPLIT', split_angle=0.7)
            things.append(side)
    things.append(boards(frame, 0.4, 0.25, 0.08))
    # Two chimneys in stripes, and copper pipes that wander over to the barn.
    for x, z, h, r in ((8.35, -2.9, 9.2, 0.42), (6.95, -3.1, 8.0, 0.36)):
        rows = [(r * 1.12, 3.2), (r * 1.12, 3.7), (r, 3.75)] + [(r * (1 - 0.18 * t), 3.75 + (h - 3.95) * t) for t in np.linspace(0, 1, 25)] + [(r * 0.98, h - 0.18), (r * 0.98, h), (r * 0.74, h), (r * 0.70, h - 0.5), (0.001, h - 0.5)]
        things.append(lathe(rows, 28, lambda p, n, h=h: linear('#3b332f') if p[1] < h - 0.3 and n[1] > 0.5 else linear(CREAM if int((h - p[1]) / 0.72) % 2 else RED) * (0.93 + 0.12 * wobble(p, 3, 1)) if p[1] > h - 2.95 else linear('#b8674a') * (0.86 + 0.2 * wobble((p[0], p[1] * 5, p[2]), 3, 2)), 0.5, (x, 0, z)))
    copper = lambda p, n: mix(linear(COPPER), linear('#4fa58c'), 0.55 * step(0.45, 0.75, 0.5 + 0.6 * wobble(p, 3.5, 4))) * (0.92 + 0.15 * wobble(p, 11, 1))
    for path, r in (([(4.4, 4.7, -1.9), (4.4, 5.7, -1.9), (4.3, 5.95, -1.9), (3.9, 6.0, -1.9), (2.4, 6.0, -1.9), (2.1, 5.9, -1.9), (2.0, 5.4, -1.9)], 0.15), ([(9.38, 0.5, 2.6), (9.55, 0.7, 2.6), (9.6, 1.1, 2.6), (9.6, 2.6, 2.6), (9.6, 2.95, 2.4), (9.6, 3.05, 1.9), (9.6, 3.05, -2.4), (9.5, 3.05, -2.7), (9.2, 3.05, -2.8)], 0.11)):
        things.append(wire(path, r, copper, 0.85, 16))
        for a, b in zip(path[2:-1], path[3:]):
            m = (np.array(a) + np.array(b)) / 2
            d = np.array(b, float) - np.array(a)
            if np.linalg.norm(d) > 0.9:
                d /= np.linalg.norm(d)
                things.append(wire([m - d * 0.05, m + d * 0.05], r * 1.35, worn(GOLD, 3), 0.85, 16))
    # The juice tank on the other side of the barn: glass, with gold bands.
    tx, tz = -4.75, 2.2
    things.append(lathe([(0.001, 0.62), (0.78, 0.62), (0.80, 0.70), (0.80, 1.1), (0.80, 2.4), (0.80, 2.55), (0.79, 2.56), (0.001, 2.56)], 36, lambda p, n: mix(linear('#e8641c'), linear('#ffb53a'), step(0.6, 2.6, p[1] + 0.15 * wobble(p, 3, 1))), 1.0, (tx, 0, tz)))
    things.append(lathe([(0.79, 2.56), (0.80, 2.60), (0.80, 3.05), (0.74, 3.30), (0.55, 3.50), (0.20, 3.60), (0.18, 3.74), (0.001, 3.75)], 36, lambda p, n: linear('#d9f0ee') if p[1] < 3.06 else worn(GOLD, 1)(p, n), 1.0, (tx, 0, tz)))
    for y in (0.66, 1.30, 1.95, 2.60, 3.05):
        things.append(wire([(tx + math.cos(k / 36 * TAU) * 0.81, y, tz + math.sin(k / 36 * TAU) * 0.81) for k in range(36)], 0.040, worn(GOLD, 2), 0.9, 8, True))
    things += [wire([(tx + math.cos(a) * 0.62, 0.65, tz + math.sin(a) * 0.62), (tx + math.cos(a) * 0.72, 0, tz + math.sin(a) * 0.72)], 0.065, worn('#55504c', 1), 0.5, 10) for a in (0.8, 2.36, 3.93, 5.5)]
    things.append(wire([(tx, 3.70, tz), (tx, 4.05, tz), (tx + 0.15, 4.2, tz), (tx + 0.5, 4.22, tz), (tx + 1.6, 4.22, tz)], 0.10, copper, 0.85, 14))
    things.append(wire([(tx, 0.95, tz + 0.78), (tx, 0.95, tz + 1.02), (tx, 0.84, tz + 1.08)], [0.05, 0.05, 0.04], worn(GOLD, 5), 0.9, 10))
    # The belt, on rollers and legs. The game sets things moving on it.
    bx, front = 5.75, 7.0
    belt = []
    path = [(0.92, 1.2), (0.92, front - 0.15), (0.89, front), (0.81, front + 0.06), (0.73, front), (0.70, front - 0.15), (0.70, 1.2)]
    belt = [[(bx + x, y, z) for y, z in path] for x in (-0.48, 0.48)]
    band = finish(make('belt', *loft(belt)), '#3f3a3c', 0.3)
    modify(band, 'EDGE_SPLIT', split_angle=0.7)
    things.append(band)
    rail = [((0.09, 0.24, front - 1.0), (bx + s * 0.55, 0.83, (front + 1.2) / 2), GOLD) for s in (-1, 1)] + [((0.10, 0.72, 0.10), (bx + s * 0.55, 0.36, z), '#4a6f74') for s in (-1, 1) for z in (3.0, 4.8, 6.6)] + [((1.1, 0.08, 0.08), (bx, 0.30, z), '#4a6f74') for z in (3.0, 4.8, 6.6)]
    things.append(boards(rail, 0.7, 0.1, 0.06))
    for z in np.linspace(3.6, front - 0.1, 7):
        things += [bolt((bx + s * 0.60, 0.83, z), 0.040, (s, 0, 0)) for s in (-1, 1)]
    # Crates waiting at the end of it.
    for x, y, z, a in ((4.55, 0.24, 6.6, 0.15), (4.45, 0.24, 5.9, -0.1), (4.5, 0.74, 6.3, 0.3)):
        things += place([slab((0.62, 0.46, 0.55), (0, 0, 0), grained('#c08a52', int(x * 9)), 0.25, 0.02, cuts=(3, 3, 3), grain=0.6), slab((0.66, 0.08, 0.59), (0, 0.12, 0), grained('#94602f', 2), 0.25, 0.012, cuts=(3, 1, 3)), slab((0.66, 0.08, 0.59), (0, -0.12, 0), grained('#94602f', 3), 0.25, 0.012, cuts=(3, 1, 3))], (x, y, z), (0, a, 0))
    return things


def kettle():
    """The cooking pot on its brick stove, standing in front of the hall."""
    brick = lambda p, n: linear('#b8674a') * (0.80 + 0.30 * (0.5 + 0.5 * wobble((math.floor(p[0] * 5 + math.floor(p[1] * 9) * 0.5), math.floor(p[1] * 9), math.floor(p[2] * 5)), 1.7, 3)))
    things = [slab((1.62, 0.62, 1.50), (0, 0.31, 0), brick, 0.1, 0.03, cuts=(9, 6, 9), grain=0.8), slab((1.76, 0.09, 1.64), (0, 0.65, 0), '#cbb79c', 0.3, 0.02, cuts=(4, 1, 4), grain=0.6)]
    things.append(slab((0.66, 0.40, 0.06), (0, 0.28, 0.755), '#2a2422', 0.4, 0.05))
    things += [wire([(-0.26 + k * 0.13, 0.12, 0.80), (-0.26 + k * 0.13, 0.46, 0.80)], 0.016, '#55504c', 0.6, 6) for k in range(5)]
    things += [ball((-0.2 + k * 0.1, 0.17 + 0.03 * (k % 2), 0.77), 0.05, ('#ff9a3c', '#ffce5a')[k % 2], 0.3, 8) for k in range(5)]
    copper = lambda p, n: linear(COPPER) * (0.90 + 0.10 * wobble(p, 22, 1) + 0.12 * wobble(p, 4, 2))
    pot = [(0.001, 0.70), (0.30, 0.70), (0.52, 0.76), (0.66, 0.92), (0.70, 1.12), (0.67, 1.34), (0.63, 1.46), (0.70, 1.50), (0.715, 1.53), (0.69, 1.55), (0.60, 1.48), (0.60, 1.38), (0.001, 1.38)]
    things.append(lathe(pot, 44, lambda p, n: mix(linear('#c8341f'), linear('#f08a2e'), 0.5 + 0.7 * wobble(p, 6, 2)) if p[1] < 1.40 and math.hypot(p[0], p[2]) < 0.601 and n[1] > 0.3 and p[1] > 1.3 else copper(p, n), 0.95))
    for s in (-1, 1):
        things.append(wire([(s * 0.64, 1.36, -0.14), (s * 0.80, 1.40, -0.12), (s * 0.84, 1.41, 0), (s * 0.80, 1.40, 0.12), (s * 0.64, 1.36, 0.14)], 0.030, worn(GOLD, 2), 0.9, 9))
        things += [bolt((s * 0.655, 1.36, z), 0.030, (s, 0, 0), GOLD) for z in (-0.14, 0.14)]
    for i, (a, r, tone) in enumerate(((0.4, 0.28, '#e9563a'), (1.7, 0.38, '#f4c430'), (2.9, 0.20, '#7fae4c'), (4.1, 0.40, '#f08a2e'), (5.2, 0.33, '#e0708a'))):
        things.append(ball((math.cos(a) * r, 1.385, math.sin(a) * r), 0.085, tone, 0.8, 12, (1, 0.7, 1)))
    return things


def ladle():
    """Stirs by itself. Turns about y."""
    return [wire([(0.30, 1.30, 0), (0.34, 1.62, 0), (0.42, 2.05, 0), (0.45, 2.22, 0)], [0.030, 0.026, 0.028, 0.034], grained(WOOD, 2, 1), 0.35, 9), ball((0.30, 1.32, 0), 0.11, STEEL, 0.9, 14, (1, 0.7, 1))]


def one_gear():
    return [gear(0.50, 0.12, 14, worn(GOLD, 2), 0.8, 0.16)] + [wire([(math.cos(a) * 0.09, math.sin(a) * 0.09, 0), (math.cos(a) * 0.33, math.sin(a) * 0.33, 0)], 0.045, worn(GOLD, 3), 0.8, 8) for a in (i / 5 * TAU for i in range(5))] + place([lathe([(0.001, -0.09), (0.09, -0.09), (0.09, 0.07), (0.05, 0.10), (0.001, 0.10)], 14, worn(RED, 2), 0.8)], turn=(math.pi / 2, 0, 0))


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    save('barn', barn, 0.55, None, 0.95)
    save('barn-doors', doors_shut, 0.3, None, 0.8)
    save('barn-inside', inside, 0.5, None, 0.55)
    save('barn-patches', patched, 0.4, None, 0.8)
    save('barn-workshop', workshop, 0.6, None, 1.0)
    save('barn-factory', factory, 0.7, None, 1.0)
    save('barn-kettle', kettle, 0.4, None, 0.9)
    save('barn-ladle', ladle, 0.2, None, 0.6)
    save('barn-gear', one_gear, 0.15, None, 0.8)
