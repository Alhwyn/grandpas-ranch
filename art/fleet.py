import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

import kit
from crops import ONLY, OUT
from kit import TAU, ball, blend, carve, egg, finish, lathe, linear, loft, make, mix, shade, step, stroke, surface, wire, wobble, write
from machines import brick, grained, place, wheel, worn
from truck import outline, painted

DARK, STEEL, CHROME, CREAM, WOOD, GOLD = '#2b2422', '#aab0b2', '#c3cbcd', '#fff1d2', '#b27a45', '#f2b632'
LEAF, HUSK = '#4f9a36', '#8dbb45'


def slab(*a, **k):
    return kit.slab(*a, **{'segments': 1, **k})


def spun(profile, sides, color, gloss, at, turn, grain=0.0):
    return place([lathe(profile, sides, color, gloss, grain=grain)], at, turn)[0]


def body(rows, color, gloss, n=48, rings=54, bump=None, notes=None):
    rows = np.array(rows, float)
    t = np.linspace(0, len(rows) - 1, rings)
    out = []
    for i, u in enumerate(t):
        k = min(int(u), len(rows) - 2)
        f = u - k
        p0, p1, p2, p3 = rows[max(k - 1, 0)], rows[k], rows[k + 1], rows[min(k + 2, len(rows) - 1)]
        z, w, low, high, power = 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
        w = max(w, 0.004)
        ring = []
        for j in range(n):
            a = j / n * TAU
            c, s = math.cos(a), math.sin(a)
            grow = 1 + (bump(a, i / (rings - 1)) if bump else 0)
            ring.append(kept := (math.copysign(abs(c) ** (2 / power), c) * w * grow, (low + high) / 2 + math.copysign(abs(s) ** (2 / power), s) * (high - low) / 2 * grow, z))
            if notes is not None:
                notes[tuple(round(v, 2) for v in kept)] = grow
        out.append(ring)
    return finish(make('body', *loft(out)), color, gloss)


def lamp(at, r, tone, turn=(math.pi / 2, 0, 0)):
    return place([lathe([(0.001, -r * 1.1), (r * 0.6, -r * 0.9), (r * 0.95, -r * 0.2), (r, r * 0.25), (r * 1.08, r * 0.35), (r * 1.05, r * 0.5), (r * 0.9, r * 0.45)], 20, worn(tone, 3), 0.9),
                  lathe([(r * 0.9, r * 0.38), (r * 0.6, r * 0.62), (0.001, r * 0.72)], 20, '#fff3b8', 1.0)], at, turn)


def leaf(base, tip, wide, curl, tone, seed=0, n=11, thick=0.03, face=None):
    a, b = np.array(base, float), np.array(tip, float)
    along = b - a
    out = np.array(face if face is not None else (0, 1, 0), float)
    side = np.cross(along, out); side /= np.linalg.norm(side)
    up = np.cross(side, along); up /= np.linalg.norm(up)
    rings = []
    for i in range(n):
        t = i / (n - 1)
        w = wide * (math.sin(math.pi * min(1, t * 0.92 + 0.08)) ** 0.7) * (1 - 0.25 * t) + 0.012
        mid = a + along * t + up * curl * t * t
        ring = [mid + side * w * q + up * (0.22 * w * abs(q) ** 1.6 + s * thick) for s, qs in ((1, np.linspace(-1, 1, 9)), (-1, np.linspace(1, -1, 9))) for q in qs]
        rings.append([tuple(p) for p in ring])
    base_tone, light = linear(tone), linear('#d5e58a')

    def color(p, m):
        q = np.array(p) - a
        t = np.clip(q @ along / (along @ along), 0, 1)
        across = abs(q @ side) / wide
        return base_tone * (0.72 + 0.42 * t + 0.14 * wobble(p, 3, seed)) + light * 0.22 * (across < 0.10) + 0.05 * math.sin(across * 22)
    return finish(make('leaf', *loft(rings)), color, 0.45)


def seat(at, tone):
    x, y, z = at
    s = blend(0.05, egg((x, y, z), (0.52, 0.15, 0.46)), egg((x, y + 0.42, z - 0.44), (0.48, 0.44, 0.12)))
    s = carve(0.05, s, egg((x, y + 0.24, z + 0.06), (0.44, 0.20, 0.40)))
    return [finish(surface('seat', s, (x - 0.6, y - 0.25, z - 0.65), (x + 0.6, y + 0.95, z + 0.55), 0.045, 1500), worn(tone, 6), 0.7), wire([(x, y - 0.5, z), (x, y - 0.1, z)], 0.09, DARK, 0.4)]


def helm(at, r=0.40, lean=0.85):
    m = Matrix.Translation(at) @ Matrix.Rotation(-lean, 4, 'X')
    hoop = [m @ Vector((math.cos(k / 28 * TAU) * r, 0, math.sin(k / 28 * TAU) * r)) for k in range(28)]
    return [wire(hoop, 0.036, '#3a2620', 0.6, 8, True)] + [wire([m @ Vector((0, 0, 0)), hoop[k]], 0.02, STEEL, 0.8) for k in (4, 14, 24)] + [wire([m @ Vector((0, 0, 0)), m @ Vector((0, -0.75, 0))], 0.04, DARK, 0.5)]


def label(text, size, at, side, color=CREAM):
    return place([painted(text, size, color)], at, (0, side * math.pi / 2, 0))[0]


def truss(a, b, high, r, tone, count, arch=0.0, gloss=0.85):
    a, b = np.array(a, float), np.array(b, float)
    up = np.array((0, high, 0))
    at = lambda t, k: a + (b - a) * t + up * k + np.array((0, arch * 4 * t * (1 - t), 0)) * k
    things = [wire([at(t, k) for t in np.linspace(0, 1, 40)], r, worn(tone, k), gloss, 9) for k in (0, 1)]
    for i in range(count):
        p, q = i / count, (i + 1) / count
        things.append(wire([at(p, 0), at((p + q) / 2, 1)], r * 0.55, worn(CREAM, i), gloss, 6))
        things.append(wire([at((p + q) / 2, 1), at(q, 0)], r * 0.55, worn(CREAM, i), gloss, 6))
    return things


def airfoil(chord, thick, n=20):
    pts = []
    for sgn, ts in ((1, np.linspace(0, 1, n)), (-1, np.linspace(1, 0, n)[1:-1])):
        for t in ts:
            y = 5 * thick * (0.2969 * math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4)
            pts.append(((0.35 - t) * chord, (sgn * y + 0.25 * thick * math.sin(math.pi * t)) * chord))
    return pts


def plank_wing(span, chord, at, color, up=0.0, thick=0.13, ribs=13, stations=130):
    half, rings = span / 2, []
    for u in np.sin(np.linspace(-math.pi / 2, math.pi / 2, stations)):
        c = chord * max(0.06, (1 - abs(u) ** 7)) ** 0.5
        k = 1 + 0.10 * abs(math.cos(u * ribs * math.pi / 2)) ** 6
        rings.append([(at[0] + u * half, at[1] + y * k + up * abs(u), at[2] + z) for z, y in airfoil(c, thick)])
    return finish(make('wing', *loft(rings)), color, 0.75)


def rays(tone, other, root, count=9):
    a, b = linear(tone), linear(other)

    def color(p, n):
        ang = math.atan2(abs(p[0]) + 0.001, (p[2] - root)) / math.pi * count * 2
        on = step(-0.10, 0.10, math.sin(ang * math.pi)) * step(1.4, 1.6, abs(p[0]))
        return mix(a, b, on) * (0.95 + 0.09 * wobble(p, 2, 1))
    return color


def plane():
    BLUE, SKY, YELLOW = '#1f6fb0', '#4aa6dd', '#ffc21f'
    deep, sky, cream, yellow = linear(BLUE), linear(SKY), linear(CREAM), linear(YELLOW)

    def coat(p, n):
        line = 0.10 + 0.05 * p[2]
        c = sky if p[1] > line else deep
        if abs(p[1] - line) < 0.13:
            c = cream
        if -4.4 < p[2] < -3.4:
            c = yellow if (int(math.floor(p[2] * 4)) + int(math.floor(math.atan2(p[1], p[0]) * 12 / TAU))) % 2 else cream
        return c * (0.94 + 0.10 * wobble(p, 2.2, 3))
    things = [body([(-5.5, 0.05, 0.12, 0.42, 2), (-5.0, 0.18, -0.02, 0.62, 2), (-3.4, 0.55, -0.42, 0.78, 2.1), (-1.4, 0.92, -0.86, 0.98, 2.3), (0.4, 1.05, -1.04, 1.10, 2.4), (1.8, 1.08, -1.08, 1.10, 2.2), (2.5, 1.04, -1.04, 1.04, 2.0)], coat, 0.92, 64, 110)]
    things.append(spun([(0.98, -0.75), (1.16, -0.62), (1.24, -0.2), (1.22, 0.25), (1.10, 0.46), (0.98, 0.50), (0.90, 0.40), (0.88, 0.0)], 44, worn(YELLOW, 2), 0.95, (0, 0, 2.95), (math.pi / 2, 0, 0)))
    seeds = lambda p, n: mix(linear('#2a1710'), linear('#8a5426'), step(-0.2, 0.7, math.sin(p[0] * 26) * math.sin(p[1] * 26)))
    things.append(spun([(0.90, 0.0), (0.88, 0.12), (0.5, 0.26), (0.001, 0.30)], 40, seeds, 0.4, (0, 0, 2.92), (math.pi / 2, 0, 0)))
    for i in range(9):
        a = i / 9 * TAU
        c, s = math.cos(a), math.sin(a)
        things.append(wire([(c * 0.30, s * 0.30, 3.26), (c * 0.86, s * 0.86, 3.24)], 0.115, worn('#6b5a4c', i), 0.7, 10))
        things += [wire([(c * q + math.cos(k / 10 * TAU) * -s * 0.15, s * q + math.cos(k / 10 * TAU) * c * 0.15, 3.25 + math.sin(k / 10 * TAU) * 0.15) for k in range(10)], 0.026, CHROME, 0.9, 5, True) for q in (0.48, 0.60, 0.72)]
    for row, (count, long, tilt, off, tone) in enumerate(((16, 1.25, -0.55, 0, YELLOW), (16, 1.05, -0.95, 0.5, '#ffa91a'))):
        for i in range(count):
            a = (i + off) / count * TAU
            c, s = math.cos(a), math.sin(a)
            things.append(leaf((c * 1.12, s * 1.12, 3.08 - row * 0.16), (c * (1.12 + long * 0.9), s * (1.12 + long * 0.9), 3.05 + tilt * long * 0.75), 0.30, 0.10, tone, i, 9, 0.022, (0, 0, 1)))
    things += [plank_wing(18.0, 2.7, (0, -0.72, 1.0), rays(YELLOW, CREAM, 2.2), 0.35), plank_wing(20.0, 2.8, (0, 2.45, 1.3), rays(YELLOW, CREAM, 2.6), 0.30)]
    things += [plank_wing(6.8, 1.55, (0, 0.40, -4.85), rays(YELLOW, CREAM, -4.0, 7), 0.0, 0.10, 7, 60)]
    fin = plank_wing(4.4, 1.7, (0, 0, 0), rays(BLUE, SKY, 0.8, 7), 0.0, 0.10, 5, 50)
    fin.data.transform(Matrix.Translation((0, 0.55, -4.95)) @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Scale(0.82, 4))
    things.append(fin)
    for s in (-1, 1):
        things += place([painted('PEARL', 0.52, CREAM)], (s * 0.86, 0.44, -1.95), (0, s * math.pi / 2 + s * 0.20, 0))
        for x in (7.0, 2.4):
            for z in (0.25, 1.75):
                things.append(wire([(s * x, -0.55 + 0.35 * x / 9, z), (s * x, 2.42 + 0.3 * x / 10, z + 0.25)], [0.075, 0.075], worn(BLUE, x), 0.9, 10))
            things.append(wire([(s * x, -0.55 + 0.35 * x / 9, 0.25), (s * x, 2.42 + 0.3 * x / 10, 2.0)], 0.05, worn(BLUE, x), 0.9, 8))
        for z in (0.3, 1.9):
            things += [wire([(s * 2.4, -0.45, z), (s * 7.0, 2.55, z + 0.2)], 0.02, CHROME, 0.9, 5), wire([(s * 7.0, -0.35, z), (s * 2.4, 2.4, z + 0.2)], 0.02, CHROME, 0.9, 5), wire([(s * 0.75, 0.9, z + 0.1), (s * 1.0, 2.4, z + 0.25)], 0.055, worn(BLUE, 4), 0.9, 8)]
        things.append(finish(surface('spat', blend(0.12, egg((s * 1.75, -2.0, 1.55), (0.32, 0.46, 0.95)), egg((s * 1.75, -1.75, 1.0), (0.18, 0.22, 1.15))), (s * 1.75 - 0.5, -2.35, -0.4), (s * 1.75 + 0.5, -1.35, 2.7), 0.06, 1800), lambda p, n: (cream if abs(p[1] + 1.95) < 0.09 else yellow) * (0.95 + 0.08 * wobble(p, 3, 1)), 0.95))
        things += [wire([(s * 0.6, -0.85, z), (s * 1.75, -1.75, 1.45)], [0.12, 0.10], worn(BLUE, z), 0.9, 10) for z in (2.0, 0.7)]
        things.append(wire([(s * 0.85, -0.70, 2.5), (s * 1.25, -0.95, 2.2), (s * 1.28, -1.02, 1.3), (s * 1.30, -1.08, 0.7)], [0.12, 0.13, 0.13, 0.11], '#8b7466', 0.85, 12))
    rim = [(math.cos(k / 36 * TAU) * 0.72, 1.02 - 0.05 * math.cos(k / 18 * TAU), -0.45 + math.sin(k / 36 * TAU) * 0.86) for k in range(36)]
    things += [wire(rim, 0.10, '#7a3f22', 0.5, 10, True), finish(make('hole', [(p[0], 0.98, p[2]) for p in rim], [tuple(range(36))]), '#2a1c18', 0.1)]
    glass = [[(math.sin(a) * 0.72 * (1 - 0.12 * t), 1.02 + t * 0.62, 0.62 + math.cos(a) * 0.30 - t * 0.35 + d) for a in np.linspace(-1.25, 1.25, 15)] for t, d in ((0, 0), (1, 0), (1, -0.03), (0, -0.03))]
    things.append(finish(make('glass', *loft([list(r) for r in glass], False)), '#c9ecf7', 1.0))
    things.append(wire(glass[1], 0.035, CHROME, 1.0, 7))
    things.append(wire([(x, -1.05, 0.0) for x in np.linspace(-15, 15, 50)], 0.07, CHROME, 0.9, 8))
    for i in range(21):
        x = (i - 10) * 30 / 21
        things.append(lathe([(0.001, -0.30), (0.10, -0.28), (0.13, -0.16), (0.07, 0.0), (0.05, 0.08), (0.001, 0.09)], 10, worn(YELLOW if i % 2 else BLUE, i), 0.8, (x, -1.10, 0)))
    things += [wire([(s * x, -0.62 + 0.35 * x / 9, 0.6), (s * x, -1.05, 0)], 0.035, STEEL, 0.8, 6) for s in (-1, 1) for x in (2, 5, 8)]
    return things


def prop():
    things = [spun([(0.001, 0.85), (0.16, 0.74), (0.32, 0.45), (0.38, 0.1), (0.36, -0.05), (0.001, -0.05)], 28, worn('#d8341f', 1), 1.0, (0, 0, 0), (math.pi / 2, 0, 0))]
    for k in range(3):
        rings = []
        for t in np.linspace(0, 1, 22):
            q, w, a = 0.2 + t * 2.15, 0.13 + 0.20 * math.sin(math.pi * min(1, t * 0.85 + 0.12)), 0.95 - 0.65 * t
            if t > 0.97:
                w *= 0.4
            rings.append([(math.cos(j / 14 * TAU) * w * math.cos(a) - math.sin(j / 14 * TAU) * 0.04 * math.sin(a), q, math.cos(j / 14 * TAU) * w * math.sin(a) + math.sin(j / 14 * TAU) * 0.04 * math.cos(a) + 0.12) for j in range(14)])
        blade = finish(make('blade', *loft(rings)), lambda p, n: linear(GOLD) if p[1] > 2.05 else linear('#a5642f') * (0.8 + 0.4 * wobble((p[0] * 30, p[1] * 3, 0), 1, 2)), 0.85)
        blade.data.transform(Matrix.Rotation(k / 3 * TAU, 4, 'Z'))
        things.append(blade)
    return things


def spoked(r, wide, spokes, tone):
    things = [lathe([(r * 0.82, -wide / 2), (r * 0.98, -wide / 2), (r, -wide * 0.4), (r, wide * 0.36), (r * 1.06, wide * 0.42), (r * 1.06, wide / 2), (r * 0.82, wide / 2), (r * 0.82, -wide / 2)], 44, worn(DARK, 2), 0.6),
              lathe([(r * 0.70, -wide * 0.3), (r * 0.84, -wide * 0.36), (r * 0.84, wide * 0.36), (r * 0.70, wide * 0.3), (r * 0.70, -wide * 0.3)], 44, worn(tone, 1), 0.9),
              lathe([(0.001, -wide * 0.5), (r * 0.2, -wide * 0.5), (r * 0.22, wide * 0.55), (r * 0.12, wide * 0.75), (0.001, wide * 0.78)], 22, worn(GOLD, 1), 0.95)]
    things += [wire([(math.cos(i / spokes * TAU) * r * 0.15, 0, math.sin(i / spokes * TAU) * r * 0.15), (math.cos(i / spokes * TAU) * r * 0.75, 0, math.sin(i / spokes * TAU) * r * 0.75)], [r * 0.075, r * 0.05], worn(tone, i), 0.9, 8) for i in range(spokes)]
    return place(things, turn=(0, 0, -math.pi / 2))


def pumpkin(at, r, squash=0.86):
    def d(p):
        q = p - np.array(at)
        a = np.arctan2(q[..., 0], q[..., 1])
        ribs = 1 + 0.055 * np.abs(np.cos(a * 5)) ** 0.7 - 0.05
        flat = np.sqrt((q[..., 0] / ribs) ** 2 + (q[..., 1] / ribs) ** 2 + (q[..., 2] / squash) ** 2)
        return (flat - r) * 0.8
    return d


def loco():
    PLUM, PINE, PUMP = '#6d2f63', '#2f7d4a', '#f0761c'
    at, r = (0, 2.85, 3.35), 1.55
    shell = carve(0.04, pumpkin(at, r), egg((0, 2.85, 3.2), (1.36, 1.36, 1.22)))
    front = lambda p: 2.2 - p[..., 2]
    prism = lambda test: (lambda p: np.maximum(test(p), 3.4 - p[..., 2]))
    eye = lambda s: prism(lambda p: np.maximum.reduce([2.95 - p[..., 1], (p[..., 1] - 2.95) * 0.60 + np.abs(s * p[..., 0] - 0.62 + (p[..., 1] - 2.95) * 0.28) * 0.80 - 0.42]))
    nose = prism(lambda p: np.maximum(2.60 - p[..., 1], (p[..., 1] - 2.60) * 0.6 + np.abs(p[..., 0]) * 0.8 - 0.17))
    grin = prism(lambda p: np.maximum(np.abs(p[..., 1] - (2.02 + 0.46 * p[..., 0] ** 2)) - 0.30 + 0.19 * (np.sin(p[..., 0] * 7.5 + 0.9) > 0.45), np.abs(p[..., 0]) - 1.08))
    for hole in (eye(-1), eye(1), nose, grin):
        shell = carve(0.02, shell, hole)
    skin = linear(PUMP)
    inside = lambda p: math.sqrt(p[0] ** 2 + (p[1] - 2.85) ** 2 + ((p[2] - 3.3) / 0.86) ** 2) < 1.36

    def rind(p, n):
        a = math.atan2(p[0], p[1] - 2.85)
        return linear('#ffd23a') * 1.1 if inside(p) else skin * (0.62 + 0.48 * abs(math.cos(a * 5)) ** 0.7 + 0.08 * wobble(p, 4, 1))
    things = [finish(surface('lantern', shell, (-1.75, 1.15, 1.9), (1.75, 4.55, 4.85), 0.045, 16000), rind, 0.75)]
    plum = worn(PLUM, 1)
    things.append(spun([(0.001, -3.2), (1.18, -3.2), (1.22, -3.1), (1.22, 0.2), (1.15, 0.35), (0.001, 0.35)], 48, plum, 0.95, (0, 2.95, 2.1), (math.pi / 2, 0, 0)))
    things += [spun([(1.21, -0.09), (1.29, -0.07), (1.29, 0.07), (1.21, 0.09)], 48, worn(GOLD, z), 1.0, (0, 2.95, z), (math.pi / 2, 0, 0)) for z in (-0.75, 0.25, 1.25, 1.95)]
    things.append(lathe([(0.34, 4.0), (0.40, 4.1), (0.34, 4.2), (0.30, 4.6), (0.34, 4.9), (0.66, 5.45), (0.70, 5.62), (0.62, 5.68), (0.44, 5.62), (0.40, 5.3), (0.001, 5.3)], 30, lambda p, n: linear(GOLD) if p[1] > 5.42 or p[1] < 4.2 else linear('#3a2f33') * (0.9 + 0.2 * wobble(p, 6, 1)), 0.9, (0, 0, 1.75)))
    things.append(lathe([(0.52, 4.05), (0.55, 4.15), (0.52, 4.45), (0.36, 4.68), (0.10, 4.76), (0.08, 4.9), (0.001, 4.92)], 28, worn(GOLD, 6), 1.0, (0, 0, 0.75)))
    things += [wire([(s * 0.26, 4.1, -0.2), (s * 0.26, 4.7, -0.2), (0, 4.86, -0.2)], 0.04, PINE, 0.8, 7) for s in (-1, 1)]
    things.append(lathe([(0.26, 4.30), (0.22, 4.36), (0.17, 4.55), (0.10, 4.68), (0.001, 4.72)], 22, worn(GOLD, 2), 1.0, (0, 0, -0.2)))
    for i in range(7):
        a = 0.5 + i / 6 * 2.1
        things.append(leaf((0, 4.32, 2.7), (math.cos(a) * 1.3, 4.05 + 0.35 * math.sin(i * 2), 2.75 + math.sin(a) * -0.2 + (i % 3) * 0.35), 0.34, -0.25, LEAF, i))
    things.append(wire([(0.1, 4.30, 3.1), (0.12, 4.62, 3.15), (0.32, 4.86, 3.3), (0.55, 4.9, 3.35)], [0.24, 0.17, 0.14, 0.17], worn('#6f8a3a', 2), 0.4, 9))
    things.append(wire([(0.9 + math.cos(t * 9) * 0.16 * (1 - t * 0.4), 4.35 + math.sin(t * 9) * 0.16, 3.0 + t * 0.7) for t in np.linspace(0, 1, 40)], 0.03, LEAF, 0.5, 5))
    things += [slab((3.3, 0.34, 7.1), (0, 1.62, -0.3), worn('#3b3236', 2), 0.5, 0.08, cuts=(3, 1, 8)), slab((3.5, 0.12, 7.2), (0, 1.86, -0.3), worn('#c23a28', 2), 0.9, 0.04, cuts=(3, 1, 8))]
    for s in (-1, 1):
        things += [wire([(s * 1.30, 3.35, 1.6), (s * 1.34, 3.35, -0.9)], 0.045, GOLD, 1.0, 8), wire([(s * 1.55, 4.3 - 2.3, 2.5), (s * 1.55, 2.02, -0.9)], 0.05, GOLD, 1.0, 8)]
        things.append(spun([(0.001, -0.75), (0.34, -0.75), (0.38, -0.68), (0.38, 0.62), (0.34, 0.70), (0.12, 0.72), (0.10, 0.95), (0.001, 0.95)], 26, worn('#c23a28', s), 0.95, (s * 2.0, 1.15, 2.45), (-math.pi / 2, 0, 0)))
        side = brick((s * 1.62, 3.55, -2.25), (0.09, 1.65, 1.30), 0.06)
        side = carve(0.02, side, brick((s * 1.62, 4.35, -2.25), (0.5, 0.62, 0.92), 0.45))
        things.append(finish(surface('wall', side, (s * 1.62 - 0.2, 1.8, -3.65), (s * 1.62 + 0.2, 5.3, -0.85), 0.055, 2600), plum, 0.95))
        things.append(wire(outline((0.92, 0.62), 0.45, lambda z, y: (s * 1.73, 4.35 + y, -2.25 + z)), 0.05, GOLD, 1.0, 7, True))
        things.append(wire(outline((1.1, 0.42), 0.12, lambda z, y: (s * 1.72, 2.65 + y, -2.25 + z)), 0.03, GOLD, 1.0, 6, True))
        things.append(label('EDITH', 0.58, (s * 1.725, 2.62, -2.25), s, GOLD))
        things += lamp((s * 1.28, 4.35, 2.1), 0.28, GOLD)
        things.append(wire([(s * 0.95, 3.75, 2.0), (s * 1.25, 4.15, 2.05)], 0.05, GOLD, 0.9, 7))
    roof = [[(math.sin(a) * 2.15, 5.0 + math.cos(a) * 0.95 + d, z) for a in np.linspace(-1.25, 1.25, 22)] + [(math.sin(a) * 2.08, 4.9 + math.cos(a) * 0.95 + d, z) for a in np.linspace(1.25, -1.25, 22)] for z, d in ((-4.0, -0.05), (-3.95, 0), (-3.0, 0.03), (-2.25, 0.04), (-1.5, 0.03), (-0.6, 0), (-0.55, -0.05))]
    things.append(finish(make('roof', *loft(roof)), lambda p, n: (linear(PINE) if int(math.floor(p[2] * 2.3)) % 2 else linear('#46a062')) * (0.92 + 0.1 * wobble(p, 3, 1)), 0.85))
    things += seat((0, 3.1, -2.45), '#c23a28')
    things += [slab((3.0, 0.7, 0.16), (0, 2.3, -3.5), plum, 0.9, 0.05, cuts=(5, 2, 1)), slab((2.9, 2.6, 0.12), (0, 3.2, -1.0), worn(PINE, 3), 0.7, 0.04, cuts=(5, 4, 1))]
    things += [spun([(q, 0), (q, 0.05), (q * 0.85, 0.07), (q * 0.8, 0.03), (0.001, 0.03)], 20, lambda p, n, q=q: linear(CREAM) if math.hypot(p[0], p[2]) < q * 0.8 else linear(GOLD), 0.9, (x, y, -1.07), (-math.pi / 2, 0, 0)) for x, y, q in ((-0.5, 3.9, 0.22), (0.05, 4.1, 0.28), (0.6, 3.9, 0.2))]
    for i in range(9):
        x = (i - 4) * 0.30
        things.append(wire([(x, 1.55, 3.7), (x * 1.18, 0.95, 4.55 - abs(x) * 0.35), (x * 1.32, 0.35, 5.05 - abs(x) * 0.55)], [0.075, 0.085, 0.07], worn('#c23a28' if i % 2 else CREAM, i), 0.9, 8))
    things.append(wire([(x, 0.35, 5.05 - abs(x) * 0.42) for x in np.linspace(-1.62, 1.62, 17)], 0.09, worn(DARK, 1), 0.6, 8))
    return things


def arms():
    things = []
    for s in (-1, 1):
        a, b = np.array((s * 1.7, 0, 3.7)), np.array((s * 12.4, 0, 8.4))
        out = np.array((-s * 0.40, 0, 0.917))
        rows = []
        for t in np.linspace(0, 1, 34):
            mid = a + (b - a) * t
            curve = [(0.16, 0.42), (0.40, 0.14), (0.75, 0.0), (1.10, 0.05), (1.42, 0.26), (1.46, 0.20), (1.12, -0.06), (0.75, -0.11), (0.36, 0.04), (0.12, 0.36)]
            rows.append([tuple(mid + out * q + np.array((0, y * (1 - 0.18 * t), 0))) for y, q in curve])
        board = finish(make('board', *loft(rows)), lambda p, n: (linear(CREAM) if p[1] > 1.12 else linear(LEAF) if int(math.floor(abs(p[0]) * 0.9)) % 2 else linear('#66b04a')) * (0.92 + 0.12 * wobble(p, 2, 3)), 0.85)
        things.append(board)
        for t in np.linspace(0.04, 0.96, 8):
            mid = a + (b - a) * t
            things.append(wire([tuple(mid - out * 0.12 + np.array((0, y, 0))) for y in (0.2, 0.7, 1.15)], 0.05, DARK, 0.5, 7))
        things.append(wire([tuple(a - out * 0.2 + np.array((0, 1.5, 0))), tuple((a + b) / 2 - out * 0.15 + np.array((0, 1.75, 0))), tuple(b - out * 0.1 + np.array((0, 1.1, 0)))], 0.09, worn('#c23a28', s), 0.9, 9))
        things.append(finish(surface('tip', blend(0.1, egg((s * 12.5, 0.55, 8.9), (0.42, 0.48, 1.3)), egg((s * 12.5, 0.75, 8.2), (0.46, 0.55, 0.7))), (s * 12.5 - 0.7, 0, 7.3), (s * 12.5 + 0.7, 1.5, 10.4), 0.08, 1600), worn('#c23a28', 2), 0.95))
        x = 2.75 + s * 1.12
        things.append(slab((0.18, 0.78, 9.9), (x, 3.32, 0.2), grained(WOOD, s, 2), 0.3, 0.03, tilt=0.48, cuts=(1, 2, 12), grain=0.6))
        things.append(slab((0.24, 0.10, 9.95), (x, 3.72, 0.4), worn(GOLD, 1), 0.95, 0.03, tilt=0.48, cuts=(1, 1, 10)))
        things += [wire([(x, 0.75 + k * 1.05, 3.9 - k * 2.3), (x - s * 0.25, 1.75 if k < 2 else 1.6, 2.6 - k * 1.9)], 0.07, DARK, 0.5, 7) for k in range(4)]
    things += [spun([(0.001, -1.2), (0.24, -1.2), (0.24, 1.2), (0.001, 1.2)], 18, worn(GOLD, 2), 0.95, (2.75, y, z), (0, 0, math.pi / 2)) for y, z in ((1.05, 4.5), (5.45, -3.95))]
    return things


def wagon(tone, trim):
    def make_one():
        things = []
        for s in (-1, 1):
            for i in range(3):
                x = s * (1.55 + i * 0.13)
                things += place([slab((0.13, 0.42, 4.7 + i * 0.12), (0, 0, 0), grained(tone, i * 3 + s, 2), 0.55, 0.035, cuts=(1, 2, 8), grain=0.5)], (x, 1.42 + i * 0.42, 0), (0, 0, -s * 0.28))
                things += place([slab((3.1 + i * 0.27, 0.42, 0.13), (0, 0, 0), grained(tone, i * 5 + s, 0), 0.55, 0.035, cuts=(6, 2, 1), grain=0.5)], (0, 1.42 + i * 0.42, s * (2.30 + i * 0.06)), (s * 0.14, 0, 0))
            things.append(wire([(s * 1.52, 1.2, z) if k == 0 else (s * 1.98, 2.52, z * 1.03) for k in (0, 1) for z in (2.35,)], 0.09, trim, 0.95, 8))
            things.append(wire([(s * 1.52, 1.2, -2.35), (s * 1.98, 2.52, -2.42)], 0.09, trim, 0.95, 8))
            things += [wire([(s * 1.60, 1.2, z), (s * 1.92, 2.5, z)], 0.055, worn(DARK, 1), 0.6, 7) for z in (-0.9, 0.9)]
        things.append(wire(outline((1.98, 2.46), 0.25, lambda x, z: (x, 2.52, z)), 0.10, worn(CREAM, 1), 0.85, 8, True))
        things += [slab((3.0, 0.2, 4.6), (0, 1.12, 0), grained('#7a4f2c', 1, 2), 0.3, 0.04, cuts=(4, 1, 6)), slab((0.3, 0.24, 6.2), (0, 0.92, 0.5), worn('#3b3236', 1), 0.5, 0.05)]
        things.append(wire([(0, 0.92, 3.5), (0.16, 0.95, 3.62), (0, 0.98, 3.75), (-0.16, 0.95, 3.62)], 0.06, trim, 0.9, 7, True))
        things += [wire([(-1.7, 0.62, z), (1.7, 0.62, z)], 0.08, DARK, 0.5, 8) for z in (-1.5, 1.5)]
        return things
    return make_one


def cob_combine():
    ROWS, LONG = 20, 14
    seen = {}
    base, dark, tip = linear('#ffc21c'), linear('#b8650a'), linear('#ffe27a')

    def kernels(a, t):
        i = t * LONG
        off = 0.5 if int(i) % 2 else 0
        return 0.095 * (abs(math.sin((a / TAU * ROWS + off) * math.pi)) ** 0.5) * (abs(math.sin(i * math.pi)) ** 0.5) - 0.05

    def corn(p, n):
        full = step(-0.045, 0.035, seen.get(tuple(round(float(v), 2) for v in p), 1.03) - 1)
        shiny = mix(base, tip, 0.25 + 0.35 * wobble(p, 1.2, 4))
        return mix(dark, shiny, full) * (0.95 + 0.12 * wobble(p, 1.6, 2))
    things = [body([(1.45, 2.05, 1.55, 4.05, 3.2), (0.2, 2.28, 1.40, 4.18, 3.0), (-2.0, 2.32, 1.38, 4.2, 2.9), (-4.0, 2.10, 1.5, 4.05, 2.6), (-5.4, 1.62, 1.75, 3.75, 2.3), (-6.4, 0.95, 2.1, 3.35, 2.0), (-6.85, 0.30, 2.5, 2.95, 2.0)], corn, 0.85, ROWS * 9, LONG * 9 + 1, kernels, seen)]
    for ring, (count, high, out, wide) in enumerate(((14, 1.95, 1.05, 0.72), (14, 1.35, 1.45, 0.62))):
        for i in range(count):
            a = (i + ring * 0.5) / count * TAU
            c, s = math.copysign(abs(math.cos(a)) ** 0.7, math.cos(a)), math.copysign(abs(math.sin(a)) ** 0.7, math.sin(a))
            if s > 0.75 and ring:
                continue
            lift = 0.65 if s > 0.75 else 1
            things.append(leaf((c * 2.05, 3.55, -2.0 + s * 2.4), (c * (2.05 + out), 3.6 + high * lift, -2.0 + s * (2.4 + out * 0.7)), wide, 0.35 if ring == 0 else 0.55, HUSK if (i + ring) % 2 else LEAF, i, 12, 0.03, (c, 0.3, s)))
    GREEN = '#2f7d3a'
    green = worn(GREEN, 2)
    things += [wire([(-2.1, 0.85, -4.6), (2.1, 0.85, -4.6)], 0.17, DARK, 0.5, 10), wire([(0, 0.85, -4.6), (0, 1.9, -4.6)], 0.30, green, 0.9, 12), wire([(-2.8, 1.55, 1.2), (2.8, 1.55, 1.2)], 0.28, DARK, 0.5, 12)]
    things.append(finish(surface('feeder', blend(0.1, brick((0, 1.55, 3.6), (0.95, 0.65, 2.2), 0.2), brick((0, 2.6, 2.2), (1.45, 0.55, 1.5), 0.3)), (-1.6, 0.7, 0.4), (1.6, 3.4, 6.0), 0.08, 3600), green, 0.9))
    things.append(slab((3.3, 0.18, 3.2), (0, 3.18, 2.75), worn('#4a4644', 1), 0.4, 0.05, cuts=(4, 1, 4)))
    for s in (-1, 1):
        things.append(wire([(s * 1.5, 3.2, 4.2), (s * 1.62, 4.4, 4.55), (s * 1.45, 6.2, 4.0), (s * 1.35, 6.75, 3.4)], 0.10, green, 0.9, 10))
        things.append(wire([(s * 1.5, 3.2, 1.3), (s * 1.55, 5.0, 1.2), (s * 1.38, 6.75, 1.5)], 0.10, green, 0.9, 10))
        things.append(wire([(s * 1.58, 4.15, 4.45), (s * 1.6, 4.15, 1.25)], 0.055, CHROME, 0.95, 8))
        things.append(slab((0.14, 0.86, 3.1), (s * 1.58, 3.70, 2.85), green, 0.92, 0.06, cuts=(1, 3, 6)))
        things.append(slab((0.18, 0.10, 3.14), (s * 1.58, 4.14, 2.85), worn(GOLD, 1), 0.95, 0.04))
        things.append(label('KOFI', 0.52, (s * 1.66, 3.70, 2.85), s, GOLD))
        things.append(wire([(s * 1.6, 5.2, 4.35), (s * 2.35, 5.35, 4.5), (s * 2.4, 5.2, 4.5)], 0.04, DARK, 0.6, 7))
        things.append(slab((0.42, 0.62, 0.08), (s * 2.45, 4.95, 4.5), worn(GREEN, 7), 0.9, 0.03))
        things.append(slab((0.34, 0.52, 0.02), (s * 2.45, 4.95, 4.455), '#dff2f7', 1.0, 0.0))
        for x in (0.45, 1.0):
            things += lamp((s * x, 6.98, 4.25), 0.20, GOLD)
        things += [wire([(s * 0.8 + dx, 3.9, -5.0), (s * 0.8 + dx, 5.9, -5.05), (s * 0.8 + dx, 6.3, -5.35)], [0.16, 0.16, 0.17], CHROME, 1.0, 14) for dx in (0,)]
        things.append(wire([(s * 0.8, 4.1, -5.0), (s * 0.8, 5.0, -5.02)], 0.23, worn('#6b5a4c', 1), 0.7, 14))
        things += place([lathe([(0.001, -0.05), (0.24, -0.04), (0.26, 0.02), (0.20, 0.10), (0.001, 0.13)], 20, '#e23a22', 1.0)], (s * 1.05, 2.9, -6.15), (-math.pi / 2, 0, 0))
        fender = [[(s * (2.3 + x), 1.55 + math.sin(a) * q, 1.2 + math.cos(a) * q) for x, q in ((0, 1.82), (0, 1.92), (1.25, 1.92), (1.38, 1.80), (1.30, 1.74), (1.2, 1.82))] for a in np.linspace(0.35, 2.6, 24)]
        things.append(finish(make('fender', *loft(fender)), green, 0.92))
    roof = blend(0.15, brick((0, 6.95, 2.65), (1.75, 0.22, 1.75), 0.2), egg((0, 7.05, 2.6), (1.35, 0.42, 1.4)))
    things.append(finish(surface('roof', roof, (-1.95, 6.55, 0.7), (1.95, 7.65, 4.6), 0.075, 2600), lambda p, n: (linear(CREAM) if p[1] > 7.05 else linear(GREEN)) * (0.94 + 0.1 * wobble(p, 3, 1)), 0.9))
    things += [spun([(0.001, 0), (0.17, 0), (0.17, 0.22), (0.10, 0.32), (0.001, 0.34)], 16, '#ff9a1c', 1.0, (0, 7.42, 2.0), (0, 0, 0))]
    things += seat((0, 3.75, 2.35), '#7a3f22') + helm((0, 4.55, 3.45))
    things.append(slab((1.3, 1.0, 0.4), (0, 3.75, 3.95), green, 0.9, 0.12, cuts=(3, 2, 1)))
    auger = [(-2.55, 4.0, -0.2), (-2.75, 4.7, -0.5), (-2.85, 4.95, -1.2), (-2.95, 5.0, -4.0), (-3.0, 4.95, -7.2), (-3.0, 4.7, -7.7)]
    things.append(wire(auger, [0.30, 0.32, 0.32, 0.30, 0.30, 0.34], worn('#e0661c', 2), 0.95, 16))
    things += [spun([(0.30, -0.08), (0.38, -0.06), (0.38, 0.06), (0.30, 0.08)], 20, worn(CREAM, 1), 0.9, (-2.95, 5.0, z), (math.pi / 2, 0, 0)) for z in (-2.0, -4.2, -6.4)]
    things += [wire([(1.9 + 0.35 * k, 3.1, z), (1.9 + 0.35 * k, 3.15 - 2.2 * k, z)], 0.045, STEEL, 0.9, 7) for k in (1,) for z in (3.1, 3.75)]
    things += [slab((0.34, 0.08, 0.72), (2.25, 1.05 + i * 0.48, 3.42), STEEL, 0.8, 0.02) for i in range(5)]
    return things


def corn_head():
    SPAN, N = 25, 17
    green, gold = '#2f7d3a', '#f5b81c'
    wall = [[(x, y, z) for y, z in ((0.18, 0.9), (0.10, 0.1), (0.20, -0.72), (0.75, -1.02), (1.55, -0.95), (2.0, -0.62), (2.08, -0.72), (1.62, -1.10), (0.72, -1.16), (0.08, -0.85), (-0.02, 0.1), (0.08, 0.95))] for x in np.linspace(-SPAN / 2, SPAN / 2, 70)]
    things = [finish(make('wall', *loft(wall)), lambda p, n: (linear(CREAM) if p[1] > 1.86 else linear(green) if p[2] < -0.5 else linear('#8f9698')) * (0.92 + 0.1 * wobble(p, 2, 1)), 0.85)]
    for i in range(N):
        x = (i - (N - 1) / 2) * SPAN / N
        rows = []
        for t in np.linspace(0, 1, 16):
            w, h = 0.52 * (1 - t ** 2.2) + 0.02, 0.62 * (1 - t ** 1.8) + 0.02
            rows.append([(x + math.cos(k / 16 * TAU) * w, 0.30 + max(-0.18, math.sin(k / 16 * TAU) * h) + 0.18 * (1 - t), 0.35 + t * 2.9) for k in range(16)])
        things.append(finish(make('snout', *loft(rows)), lambda p, n: (linear(CREAM) if 2.55 < p[2] < 2.75 else linear(gold if p[2] < 2.55 else '#e0461f')) * (0.92 + 0.12 * wobble(p, 3, i)), 1.0))
    for s in (-1, 1):
        side = [[(s * (SPAN / 2 + 0.12 + d), y, z) for y, z in ((0.1, 3.1), (0.65, 2.3), (1.55, 1.0), (2.2, -0.2), (2.25, -1.0), (0.2, -1.0))] for d in (-0.10, -0.06, 0.06, 0.10)]
        things.append(finish(make('side', *loft(side)), worn('#e0661c', s), 0.95))
        things += lamp((s * (SPAN / 2 - 0.5), 2.35, -0.6), 0.2, gold)
    things += truss((-SPAN / 2, 2.0, -1.0), (SPAN / 2, 2.0, -1.0), 0.45, 0.07, green, 18, 0.25)
    return things


def melon_boat():
    FLESH, RIND, STRIPE, CORAL = '#f0444a', '#1f6b34', '#9ccf5a', '#ff7a4d'
    flesh, rind, stripe, pale = linear(FLESH), linear(RIND), linear(STRIPE), linear('#f3f7d8')
    c = (0, 3.75, -1.1)
    whole = egg(c, (2.35, 2.15, 4.6))
    bowl = carve(0.05, whole, lambda p: 3.72 - p[..., 1] if False else p[..., 1] * 0 + 1)
    hull = lambda p: np.maximum(whole(p), p[..., 1] - 3.72)
    hull = carve(0.04, hull, lambda p: np.maximum(egg(c, (2.0, 1.8, 4.2))(p), 3.45 - p[..., 1]))

    def paint_it(p, n):
        q = math.sqrt((p[0] / 2.35) ** 2 + ((p[2] + 1.1) / 4.6) ** 2)
        if p[1] > 3.36 and q < 0.875:
            return flesh * (0.92 + 0.14 * wobble(p, 3, 2))
        if p[1] > 3.62:
            return pale
        a = math.atan2(p[1] - 3.75, p[0])
        z = p[2] * 0.9
        wave = math.sin(a * 9 + 0.55 * math.sin(z * 2.6) + 1.6 * wobble((p[0], p[1], p[2]), 1.4, 3))
        return mix(rind, stripe, step(0.15, 0.55, wave)) * (0.92 + 0.12 * wobble(p, 5, 1))
    things = [finish(surface('hull', hull, (-2.5, 1.5, -5.8), (2.5, 3.85, 3.6), 0.062, 17000), paint_it, 0.95)]
    rng = np.random.default_rng(4)
    for _ in range(46):
        a, q = rng.random() * TAU, 0.35 + rng.random() ** 0.6 * 0.47
        x, z = math.cos(a) * q * 2.3, -1.1 + math.sin(a) * q * 4.5
        if abs(x) < 0.7 and -1.7 < z < 0.9:
            continue
        things.append(ball((x, 3.47, z), 0.13, '#2a1712', 0.95, 9, (0.62, 0.35, 1.15)))
    rail = [(math.cos(k / 60 * TAU) * 2.18, 3.76, -1.1 + math.sin(k / 60 * TAU) * 4.4) for k in range(60)]
    things.append(wire(rail, 0.07, CHROME, 1.0, 8, True))
    for s in (-1, 1):
        things.append(label('OMAR', 0.66, (s * 2.33, 3.08, -1.2), s, CREAM))
        for z in (-3.0, 1.0):
            things.append(wire([(s * 1.55, 3.0, z), (s * 2.35, 3.3, z), (s * 2.95, 2.9, z), (s * 3.0, 1.5, z)], [0.22, 0.2, 0.2, 0.22], worn(CORAL, z), 0.9, 12))
            things.append(wire([(s * 2.75 + math.cos(k * 0.8) * 0.17, 1.9 + k * 0.02, z + 0.28 + math.sin(k * 0.8) * 0.17) for k in range(48)], 0.035, CHROME, 0.95, 6))
        things += lamp((s * 0.95, 4.05, 2.6), 0.26, GOLD)
        things.append(wire([(s * 1.6, 3.3, 2.3), (s * 1.75, 3.4, 3.4), (s * 1.6, 2.75, 4.1)], [0.17, 0.16, 0.14], worn(CORAL, 4), 0.9, 10))
        things.append(wire([(s * 0.35, 3.8, -4.4), (s * 0.35, 4.3, -5.1), (s * 0.42, 4.4, -5.6)], [0.13, 0.13, 0.15], CHROME, 1.0, 12))
    things += seat((0, 3.98, -0.72), CREAM) + helm((0, 4.95, 0.45))
    wedge = lambda p: np.maximum.reduce([np.abs(p[..., 2] - 1.0) - 0.22, np.hypot(p[..., 0], p[..., 1] - 5.0) - 1.0, p[..., 1] - 4.95])
    things.append(finish(surface('slice', lambda p: wedge(p) - 0.02, (-1.2, 3.7, 0.6), (1.2, 5.1, 1.4), 0.05, 2600), lambda p, n: (rind if math.hypot(p[0], p[1] - 5.0) > 0.94 else pale if math.hypot(p[0], p[1] - 5.0) > 0.82 else flesh) * 1.0, 0.9))
    things += [ball((x, y, 1.0 + s * 0.24), 0.06, '#2a1712', 0.9, 8, (0.6, 1.1, 0.4)) for x, y in ((-0.5, 4.75), (0, 4.75), (0.5, 4.75), (-0.28, 4.45), (0.28, 4.45)) for s in (-1, 1)]
    for q, w in ((2.0, 0.085), (1.35, 0.03), (0.7, 0.03)):
        for z in (-4.62, -5.42):
            things.append(wire([(math.cos(k / 44 * TAU) * q, 5.75 + math.sin(k / 44 * TAU) * q, z) for k in range(44)], w, CHROME if q < 2 else worn(CORAL, 2), 0.95, 7, True))
    for k in range(16):
        a = k / 16 * TAU
        things += [wire([(math.cos(a) * 0.15, 5.75 + math.sin(a) * 0.15, z), (math.cos(a) * 2.0, 5.75 + math.sin(a) * 2.0, z)], 0.025, CHROME, 0.9, 5) for z in (-4.62, -5.42)]
        things.append(wire([(math.cos(a) * 2.0, 5.75 + math.sin(a) * 2.0, -4.62), (math.cos(a) * 2.0, 5.75 + math.sin(a) * 2.0, -5.42)], 0.03, CHROME, 0.9, 5))
    things.append(finish(surface('motor', blend(0.1, brick((0, 4.35, -3.9), (0.72, 0.65, 0.75), 0.2), egg((0, 5.4, -4.15), (0.42, 0.5, 0.6))), (-0.9, 3.5, -4.95), (0.9, 6.1, -2.9), 0.07, 2200), worn(CORAL, 6), 0.95))
    things += [slab((0.05, 0.6, 0.9), (x, 4.65, -3.75), DARK, 0.4, 0.01) for x in np.linspace(-0.6, 0.6, 7)]
    return things


def parasol():
    rings = []
    for q, y in ((0.02, 1.02), (0.5, 0.95), (1.1, 0.74), (1.7, 0.42), (2.25, 0.02), (2.30, -0.14), (2.22, -0.12), (1.66, 0.34), (1.08, 0.66), (0.5, 0.87), (0.02, 0.94)):
        rings.append([(math.cos(k / 80 * TAU) * q * (1 - 0.05 * abs(math.sin(k / 80 * TAU * 5)) * (q > 1.6)), y - 0.14 * abs(math.sin(k / 80 * TAU * 5)) * (q > 2.2), math.sin(k / 80 * TAU) * q) for k in range(80)])
    tone = lambda p, n: linear('#f0444a') if math.floor((math.atan2(p[2], p[0]) / TAU * 10) % 2) else linear(CREAM)
    return [finish(make('cloth', *loft(rings)), tone, 0.4), wire([(0, -3.3, 0), (0, 1.05, 0)], 0.055, CHROME, 0.95, 9), ball((0, 1.1, 0), 0.12, GOLD, 1.0, 12)] + [wire([(math.cos(k / 10 * TAU) * 2.2, 0.0, math.sin(k / 10 * TAU) * 2.2), (0, 0.35, 0)], 0.022, STEEL, 0.8, 5) for k in range(10)]


def melon_boom():
    things = truss((-15, 2.35, 3.5), (15, 2.35, 3.5), 0.75, 0.11, '#1f6b34', 20, 0.8)
    for k in (-1, -0.6, -0.2, 0.2, 0.6, 1):
        x = k * 14.88
        plate = [[(x + d, y, z) for y, z in ((2.65, 3.3), (2.65, 3.85), (1.45, 4.95), (0.95, 4.95), (0.95, 4.35), (1.9, 3.3))] for d in (-0.10, 0.10)]
        things.append(finish(make('plate', *loft(plate)), worn('#ff7a4d', k), 0.95))
        things.append(ball((x, 1.15, 4.6), 0.2, GOLD, 0.95, 12, (1.0, 1, 1)))
    return things


def paddles():
    things = [spun([(0.001, -2.85), (0.13, -2.85), (0.13, 2.85), (0.001, 2.85)], 14, CHROME, 0.95, (0, 0, 0), (0, 0, math.pi / 2))]
    for k in range(6):
        a = k / 6 * TAU
        bits = []
        rows = [[(x, 0.80 + y, z) for y, z in ((0.36, 0.13), (0.18, 0.02), (0, 0.0), (0, -0.06), (0.18, -0.05), (0.36, 0.06))] for x in np.linspace(-2.75, 2.75, 12)]
        bits.append(finish(make('paddle', *loft(rows)), worn('#f0444a' if k % 2 else CREAM, k), 0.85))
        bits += [wire([(x, 0.1, 0), (x, 1.0, 0)], 0.05, '#1f6b34', 0.9, 7) for x in (-2.6, 0, 2.6)]
        bits += place([], (0, 0, 0))
        for b in bits:
            b.data.transform(Matrix.Rotation(a, 4, 'X'))
        things += bits
    return things


VINE = 3.75
WALLS = [-15 + VINE * k for k in range(9)]
GOLDEN = 2.39996


def grape_frame():
    TEAL, YELLOW, OAK = '#1f8f93', '#f7bf2c', ('#a9713a', '#c08a4c', '#b57d42')
    things = [slab((30.2, 0.16, 3.7), (0, 3.36, 0), grained(WOOD, 1, 0), 0.3, 0.02, cuts=(40, 1, 5), grain=0.5)]
    for z in (-1.9, 1.9):
        things += [slab((30.4, 0.34, 0.2), (0, 3.36, z), worn(TEAL, z), 0.9, 0.06, cuts=(24, 1, 1))]
        things.append(wire([(x, 4.5, z * 1.02) for x in np.linspace(-15.1, 15.1, 40)], 0.05, CREAM, 0.9, 7))
        things += [wire([(x, 3.4, z), (x, 4.5, z * 1.02)], 0.04, CREAM, 0.9, 6) for x in WALLS if x]
    for k, x in enumerate(WALLS):
        tone = YELLOW if k % 2 == 0 else CREAM
        things.append(finish(surface('wall', brick((x, 1.95, 0), (0.17, 1.32, 2.15), 0.16), (x - 0.4, 0.5, -2.4), (x + 0.4, 3.45, 2.4), 0.09, 900), worn(tone, k), 0.95))
        things.append(slab((0.42, 0.16, 4.1), (x, 0.74, 0), worn(TEAL, k), 0.8, 0.05))
        things += place([lathe([(0.001, 0), (0.42, 0), (0.46, 0.05), (0.40, 0.10), (0.001, 0.12)], 20, GOLD, 0.95)], (x, 2.55, 2.12), (math.pi / 2, 0, 0))
        for s in (-1, 1):
            if abs(x + s) > 15.2:
                continue
            for i in range(9):
                z = -1.7 + i * 0.425
                things.append(slab((1.22, 0.05, 0.52), (x + s * 0.86, 0.60 + 0.03 * (i % 2), z), '#e7f3d2' if i % 2 else '#d5e8b8', 0.95, 0.02))
    for k in range(8):
        x = WALLS[k] + VINE / 2
        if abs(x) < 2:
            continue
        def staves(p, n, x=x, k=k):
            a = np.arctan2(p[2], p[0] - x) / TAU * 18 + 0.25
            i = int(math.floor(a)) % 18
            seam = abs(a - math.floor(a) - 0.5) * 2
            return mix(mix(linear(OAK[(i * 7 + k) % 3]), linear(OAK[(i * 5) % 3]), 0.4), linear('#6b4322'), 0.75 * step(0.80, 0.97, seam))
        things.append(lathe([(1.20, 3.44), (1.29, 3.70), (1.34, 3.97), (1.36, 4.24), (1.37, 4.50), (1.33, 4.56), (1.26, 4.56), (1.22, 4.50), (1.18, 3.97), (1.05, 3.50)], 72, staves, 0.4, (x, 0, 0)))
        for y, r in ((3.66, 1.29), (4.32, 1.37)):
            things.append(wire([(x + math.cos(j / 36 * TAU) * r, y, math.sin(j / 36 * TAU) * r) for j in range(36)], 0.06, STEEL, 0.95, 6, True))
    for k in range(8):
        x = WALLS[k] + VINE / 2
        things.append(spun([(0.50, -0.2), (0.62, -0.2), (0.66, 0), (0.62, 0.22), (0.50, 0.22)], 24, worn(TEAL, k), 0.9, (x, 2.72, -2.25), (math.pi / 2, 0, 0)))
        things += [slab((0.98, 0.05, 0.16), (x, 2.72, -2.25), CHROME, 0.9, 0.02), slab((0.16, 0.98, 0.05), (x, 2.72, -2.25), CHROME, 0.9, 0.02)]
    return things


def grape_rods():
    things = []
    for k in range(8):
        x = WALLS[k] + VINE / 2
        for i in range(6):
            y = 0.95 + i * 0.27
            things.append(wire([(x - 1.62, y, 1.75), (x - 1.05, y, 1.45), (x - 0.62, y, 0.75), (x - 0.52, y, 0.0), (x - 0.62, y, -0.75), (x - 1.05, y, -1.45), (x - 1.62, y, -1.75)], 0.055, '#e0483a' if i % 2 else '#ff8a4a', 0.95, 7))
        things.append(wire([(x - 1.60, 0.85, 1.72), (x - 1.60, 2.40, 1.72)], 0.08, CHROME, 0.95, 8))
    return things


def grape_cab():
    TEAL = '#1f8f93'
    things = [finish(surface('deck', brick((0, 3.66, 0.3), (1.8, 0.24, 1.95), 0.18), (-2.0, 3.3, -1.9), (2.0, 4.0, 2.5), 0.09, 1200), worn(TEAL, 1), 0.9)]
    rng = np.random.default_rng(4)
    pale, deep, glow = linear('#c3e052'), linear('#8db82c'), linear('#f4ffc0')
    count = 96
    for i in range(count):
        t = (i + 0.5) / count
        back = 1.9 - 5.0 * t
        r = 2.15 * (1 - t) ** 0.42 * min(1, 0.55 + t * 5)
        a = i * GOLDEN
        up = math.sin(a)
        drop = 1.9 * max(0, t - 0.45) ** 1.5
        if up < -0.25 and t < 0.68:
            continue
        size = rng.uniform(0.40, 0.48)
        tone = mix(deep, pale, rng.uniform(0.2, 1))
        at = (math.cos(a) * r, 6.75 + up * r * 0.72 - drop, back)
        things.append(ball(at, size, lambda p, n, tone=tone: mix(tone, glow, 0.55 * step(0.55, 1.0, n[1] + 0.25 * n[2])), 1.0, 14, (1, 1.05, 1)))
    for row, (up, many) in enumerate(((-0.28, 11), (0.05, 10), (0.38, 8), (0.70, 5))):
        for i in range(many):
            a = math.pi * (i + 0.5) / many
            q = math.sqrt(1 - up * up)
            tone = mix(deep, pale, rng.uniform(0.2, 1))
            things.append(ball((math.cos(a) * q * 1.95, 6.95 + up * 1.25, 0.35 + math.sin(a) * q * 2.0), rng.uniform(0.40, 0.47), lambda p, n, tone=tone: mix(tone, glow, 0.55 * step(0.55, 1.0, n[1] + 0.25 * n[2])), 1.0, 14, (1, 1.05, 1)))
    things.append(finish(surface('core', egg((0, 6.95, 0.35), (1.75, 0.95, 1.9)), (-2.0, 5.9, -1.8), (2.0, 8.1, 2.5), 0.12, 900), '#7fa62a', 0.6))
    things.append(wire([(0, 7.8, 1.6), (0.05, 8.5, 2.0), (0.35, 9.0, 2.1), (0.8, 9.15, 2.0)], [0.20, 0.15, 0.13, 0.17], worn('#7a5230', 2), 0.4, 10))
    for i, a in enumerate((0.3, 1.25, 2.1, 2.95, -0.5)):
        things.append(leaf((math.cos(a) * 0.1, 8.25, 1.7 + math.sin(a) * 0.1), (math.cos(a) * 1.9, 8.15 - 0.1 * (i % 2), 1.7 - math.sin(a) * 1.5), 0.72, -0.35, LEAF if i % 2 else '#3c7d2c', i, 13, 0.04))
    for sx in (-1, 1):
        for sz in (-1, 1):
            z = 0.25 + sz * 1.5
            things.append(wire([(sx * 1.6, 3.8, z), (sx * 1.78, 5.0, z), (sx * 1.6, 6.4, 0.2 + sz * 1.3)], 0.08, CREAM, 0.95, 10))
        things += lamp((sx * 1.5, 4.0, 2.3), 0.22, GOLD)
        things.append(wire([(sx * 1.72, 4.65, 1.75), (sx * 1.72, 4.65, -1.2)], 0.045, CHROME, 0.95, 7))
    things += seat((0, 4.12, -0.08), '#ffd76a') + helm((0, 4.98, 1.0))
    things.append(finish(surface('dash', blend(0.1, brick((0, 4.2, 1.6), (0.85, 0.5, 0.28), 0.14), egg((0, 4.7, 1.5), (0.8, 0.22, 0.3))), (-1.1, 3.6, 1.0), (1.1, 5.1, 2.1), 0.06, 1500), worn('#5f9a2c', 4), 0.95))
    things += place([painted('NORA', 0.46, CREAM)], (0, 4.28, 1.90))
    return things


def planter():
    TEAL, YELLOW, GREEN = '#1f8f93', '#f7bf2c', '#5f9a2c'
    things = [slab((30, 0.3, 0.3), (0, 1.55, z), worn(TEAL, z), 0.9, 0.06, cuts=(24, 1, 1)) for z in (-1.0, 0.7)]
    for s in (-1, 1):
        things.append(wire([(s * 1.6, 1.55, 0.7), (s * 0.9, 1.4, 2.4), (s * 0.3, 1.0, 3.9)], [0.13, 0.12, 0.10], worn(YELLOW, 4), 0.9, 10))
        things.append(wire([(s * 5, 1.7, 0.7), (s * 0.4, 1.5, 3.3)], 0.06, CHROME, 0.95, 7))
    for k in range(8):
        x = WALLS[k] + VINE / 2
        things += [slab((0.24, 0.3, 1.9), (x + s * 0.62, 1.55, -0.15), worn(YELLOW, k), 0.9, 0.06) for s in (-1, 1)]
        things += [wire([(x + s * 0.62, 1.5, 0.75), (x + s * 0.4, 1.0, 1.0), (x + s * 0.05, 0.15, 1.05)], [0.10, 0.08, 0.05], worn(DARK, k), 0.7, 8) for s in (-1, 1)]
        things.append(slab((0.10, 0.75, 0.7), (x, 0.28, 1.0), STEEL, 1.0, 0.03))
        for s in (-1, 1):
            things.append(spun([(0.001, -0.07), (0.34, -0.07), (0.40, 0), (0.34, 0.07), (0.001, 0.07)], 22, worn(DARK, k + s), 0.5, (x + s * 0.32, 0.38, -1.25), (0, s * 0.18, math.pi / 2)))
            things.append(wire([(x + s * 0.62, 1.4, -1.0), (x + s * 0.5, 0.8, -1.2), (x + s * 0.34, 0.38, -1.25)], 0.05, CREAM, 0.9, 7))
        things.append(slab((2.6, 0.12, 1.5), (x, 1.98, -0.15), grained(WOOD, k, 0), 0.3, 0.02, cuts=(6, 1, 3), grain=0.5))
        for s in (-1, 1):
            things.append(slab((2.7, 0.42, 0.10), (x, 2.2, -0.15 + s * 0.75), grained('#c48f52', k + s, 0), 0.3, 0.02, cuts=(6, 1, 1), grain=0.5))
            things.append(slab((0.10, 0.42, 1.5), (x + s * 1.3, 2.2, -0.15), grained('#d3a063', k + s, 2), 0.3, 0.02, cuts=(1, 1, 4), grain=0.5))
    for s in (-1, 1):
        things.append(wire([(s * 14.7, 1.6, -0.2), (s * 14.7, 4.3, -0.2)], 0.07, CREAM, 0.9, 8))
        things.append(spun([(0.001, 0), (0.42, 0.02), (0.46, 0.12), (0.30, 0.26), (0.001, 0.32)], 22, '#ffffff', 1.0, (s * 14.7, 4.3, -0.2), (0, 0, 0)))
        things.append(ball((s * 14.7, 4.68, -0.2), 0.10, '#ff5a3a', 1.0, 10))
    return things


def plow():
    RED, BLUE = '#c8321f', '#2f7583'
    HALF = 7.5
    things = truss((-HALF, 1.0, 0), (HALF, 1.0, 0), 0.62, 0.10, RED, 12, 0.35)
    things += [slab((14.2, 0.22, 0.24), (0, 1.0, -1.4), worn(RED, 2), 0.9, 0.05, cuts=(20, 1, 1))]
    things += [slab((0.2, 0.2, 1.5), (k * HALF, 1.0, -0.7), worn(RED, k), 0.9, 0.05) for k in (-0.92, -0.62, -0.3, 0.3, 0.62, 0.92)]
    for s in (-1, 1):
        things.append(wire([(s * 2.0, 1.0, 0.1), (s * 1.1, 1.05, 2.2), (s * 0.35, 0.95, 3.7)], [0.13, 0.12, 0.10], worn(RED, 4), 0.9, 10))
        things.append(wire([(s * 2.0, 1.9, 0.0), (s * 0.4, 1.5, 3.4)], 0.05, CHROME, 0.95, 7))
        things.append(wire([(s * 4.2, 1.9, 0.0), (s * 3.4, 1.35, -1.35)], [0.11, 0.07], '#e0a01f', 0.95, 10))
        things += [slab((1.9, 0.42, 0.5), (s * 5.6, 1.42, -0.75), grained(BLUE, s, 0), 0.6, 0.06, cuts=(4, 1, 1)), label('', 0.1, (0, 0, 0), 1)][:1]
        things += place([lathe([(0.001, 0), (0.22, 0), (0.24, 0.03), (0.001, 0.08)], 18, '#e23a22', 1.0)], (s * 7.35, 1.35, -1.55), (-math.pi / 2, 0, 0))
    steel = linear('#c9d2d6')
    for i in range(24):
        x = -HALF + 15 / 24 * (i + 0.5)
        row = 0 if i % 2 else -1.4
        rows = []
        for t in np.linspace(0, 1, 9):
            twist = 0.35 + 0.95 * t
            y0, w = 0.03 + 0.10 * t, 0.36 - 0.04 * t
            mid = np.array((x - 0.16 + 0.42 * t, 0, row + 0.24 - 0.50 * t))
            rows.append([(mid[0] + math.sin(b) * 0.10 * t, y0 + v * (0.62 - 0.12 * t), mid[2] + math.cos(v * 2.6 + twist) * 0.12 + d) for d, vs in ((0.018, np.linspace(0, 1, 7)), (-0.018, np.linspace(1, 0, 7))) for v in vs for b in (v * 2,)])
        things.append(finish(make('mold', *loft(rows)), lambda p, n: mix(linear('#6a4a34'), steel, step(0.02, 0.28, p[1])) * (0.92 + 0.14 * wobble(p, 6, i)), 1.0))
        things.append(wire([(x, 1.0, row), (x - 0.02, 0.75, row - 0.16), (x, 0.38, row - 0.02)], [0.075, 0.07, 0.055], worn(DARK, i), 0.6, 8))
    return things


BUILDS = {
    'fleet-plane': (plane, 0.7), 'fleet-prop': (prop, 0.3), 'fleet-loco': (loco, 0.6), 'fleet-arms': (arms, 0.6),
    'fleet-wagon-a': (wagon('#4f9a45', GOLD), 0.6), 'fleet-wagon-b': (wagon('#8a3f7c', GOLD), 0.6), 'fleet-wagon-c': (wagon('#2f86a8', GOLD), 0.6),
    'fleet-spoked': (lambda: spoked(1.0, 0.36, 12, '#c23a28'), 0.3), 'fleet-combine': (cob_combine, 0.7), 'fleet-head': (corn_head, 0.6),
    'fleet-boat': (melon_boat, 0.6), 'fleet-parasol': (parasol, 0.5), 'fleet-boom': (melon_boom, 0.5), 'fleet-paddles': (paddles, 0.4),
    'fleet-vineyard': (grape_frame, 0.5), 'fleet-rods': (grape_rods, 0.3), 'fleet-cab': (grape_cab, 0.6), 'fleet-planter': (planter, 0.5), 'fleet-plow': (plow, 0.5),
    'fleet-wheel-gold': (lambda: wheel(1.0, 0.6, 18, GOLD), 0.2), 'fleet-wheel-melon': (lambda: wheel(1.0, 0.6, 18, '#f0444a'), 0.2),
}

if __name__ == '__main__':
    for name in ONLY or BUILDS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build, reach = BUILDS[name]
        things = build()
        bpy.ops.object.select_all(action='DESELECT')
        for t in things:
            t.select_set(True)
        bpy.context.view_layer.objects.active = things[0]
        if len(things) > 1:
            bpy.ops.object.join()
        whole = bpy.context.view_layer.objects.active
        shade([whole], reach, None, 0.85)
        write(OUT, name, [whole], 0.22)
