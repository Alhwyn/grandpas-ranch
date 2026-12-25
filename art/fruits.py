"""Models the fruits from the seed cart: python fruits.py <folder>. Name some after `--` to make only those.

Each has the same three files as a crop in crops.py: the picked one, a lighter one to
hang on the plant (`-small`), and the plant."""
import math

import bpy
import numpy as np
from mathutils import Matrix

from crops import GOLDEN, blade, calyx, dot, pumpkin_leaf, round_thing, save, shoot, tube
from kit import TAU, finish, linear, loft, make, mix, step, wobble

LEAFY = ('#1f5c22', '#4f9a34', '#a9d277')


def twig(at, up=0.035, lean=0.012, thick=0.006, tones=('#6a5a2c', '#8f8a45'), sides=6):
    x, y, z = at
    return shoot([(x, y - 0.01, z), (x + lean * 0.3, y + up * 0.5, z), (x + lean, y + up, z + lean * 0.4)], thick, thick * 0.8, tones, sides)


def leaf_on(at, length=0.11, width=0.032, heading=0.4, tones=LEAFY, small=False, **more):
    return blade(length, width, at, heading, 0.35, 0.85, 0.3, 4 if small else 10, 2 if small else 6, tones=tones, gloss=0.55, **more)


# ---- Trees ----

def tree(seed, length, width, tones=LEAFY, bark=('#5b3d24', '#a07a50'), leaves=300, high=1.18, wide=0.56, deep=0.50, bloom=None):
    """A small orchard tree: a trunk that forks, and leaves all over a round crown."""
    rng = np.random.default_rng(seed)
    fork = (0.02, high - deep - 0.02, 0.01)
    things = [shoot([(0, -0.03, 0), (0.025, 0.25, 0.012), (-0.01, 0.48, -0.01), fork], 0.062, 0.042, bark, 10, 0.12, 1.0)]
    for i in range(4):  # roots that grip the soil
        a = i * 1.6 + 0.3
        things.append(shoot([(math.cos(a) * 0.02, 0.10, math.sin(a) * 0.02), (math.cos(a) * 0.09, 0.02, math.sin(a) * 0.09), (math.cos(a) * 0.17, -0.03, math.sin(a) * 0.17)], 0.040, 0.012, bark, 6, 0.12, 1.0))
    for i in range(6):
        a = i * GOLDEN
        r, y = wide * (0.62 if i % 2 else 0.40), high + (0.02 if i % 2 else 0.24)
        things.append(shoot([fork, (math.cos(a) * r * 0.45, (fork[1] + y) / 2 - 0.02, math.sin(a) * r * 0.45), (math.cos(a) * r, y, math.sin(a) * r)], 0.030, 0.010, bark, 6, 0.12, 0.9))
    # Shade inside the crown, so no light shows through it.
    dark = linear(tones[0]) * 0.55
    things.append(round_thing(9, 16, lambda t, a: np.array((0, high, 0)) + np.array((math.sin(t * math.pi) * math.cos(a) * wide, math.cos(t * math.pi) * deep, math.sin(t * math.pi) * math.sin(a) * wide)) * 0.70
                              * (1 + 0.16 * wobble((math.cos(a) * math.sin(t * math.pi), math.cos(t * math.pi), math.sin(a) * math.sin(t * math.pi)), 2.4, seed)),
                              lambda p, n: mix(dark, dark * 2.2, step(-0.2, 1, n[1])), 0.1, 0.8, 0.3))
    for i in range(leaves):
        y = 1 - 1.88 * (i + 0.5) / leaves
        a = i * GOLDEN + rng.uniform(-0.2, 0.2)
        r = math.sqrt(1 - y * y)
        lump = 0.80 + 0.17 * wobble((math.cos(a) * r, y, math.sin(a) * r), 2.4, seed) + rng.uniform(-0.05, 0.07)
        at = (math.cos(a) * r * wide * lump, high + y * deep * lump, -math.sin(a) * r * wide * lump)
        s = rng.uniform(0.85, 1.25)
        # Shingled: near the top they reach out, further down they hang along the crown.
        things.append(blade(length * s, width * s, at, a + rng.uniform(-1.0, 1.0), 0.55 * y + 0.12 + rng.uniform(-0.25, 0.25), 0.75, 0.22, 4, 2, 0.45, tones=tones, seed=i, gloss=0.5, grain=0.15, roll=rng.uniform(-0.5, 0.5)))
    for i in range(bloom[1] if bloom else 0):
        y, a = 0.75 - 1.2 * (i + 0.5) / bloom[1], i * GOLDEN + 1.1
        r = math.sqrt(1 - y * y) * wide * 0.98
        at = np.array((math.cos(a) * r, high + y * deep * 0.98, math.sin(a) * r))
        for k in range(5):
            things.append(blade(0.036, 0.013, at, k / 5 * TAU, 0.5, 0.3, 0.2, 3, 2, 0.6, tones=(bloom[0], bloom[0], '#ffffff'), seed=k, thin=0.9))
        things.append(dot(at + (0, 0.006, 0), 0.008, '#f2c33c', 0.4, 4))
    return things


# ---- Lemon ----

def lemon(small):
    def point(t, a):
        q = t * math.pi
        y = math.cos(q)
        r = math.sin(q) ** 0.92 * 0.083 * (1 + 0.02 * math.cos(a * 3 + 1))
        # A nipple at the far end, a collar round the stem.
        tip = 0.034 * math.exp(-((1 - t) / 0.105) ** 2) - 0.004 * math.exp(-((1 - t) / 0.035) ** 2)
        r += 0.017 * math.exp(-((1 - t - 0.10) / 0.055) ** 2) + 0.006 * math.exp(-((t - 0.09) / 0.05) ** 2)
        r *= min(1, math.sin(q) * 6 + 0.02)
        p = np.array((math.cos(a) * r, 0.142 + y * 0.106 - tip + 0.008 * math.exp(-(t / 0.08) ** 2), math.sin(a) * r))
        if not small:
            pores = wobble(p, 95, 3)
            p = np.array((0, 0.14, 0)) + (p - np.array((0, 0.14, 0))) * (1 - 0.018 * max(0, pores) + 0.02 * wobble(p, 17, 6))
        return p
    ripe, deep, green = linear('#ffd21a'), linear('#f0a806'), linear('#a9b83a')

    def color(p, n):
        c = mix(ripe, deep, 0.35 * step(0.13, 0.03, p[1]) + 0.35 * max(0, wobble(p, 95, 3)) + 0.12 * wobble(p, 14, 1))
        c = mix(c, green, step(0.235, 0.262, p[1]) * 0.6)
        return mix(c, green, step(0.022, 0.004, p[1]) * 0.35)
    things = [round_thing(12 if small else 44, 14 if small else 44, point, color, 0.85, 0.3, 0.25)]
    things.append(twig((0, 0.252, 0), 0.034, 0.014, 0.0065, sides=4 if small else 8))
    things += calyx(5, 0.020, 0.008, 0.252, 0.004, 0.1, 0.6, rows=3)
    things.append(leaf_on((0.008, 0.272, 0), 0.135, 0.036, 0.5, small=small, seed=1))
    if not small: things.append(leaf_on((0.004, 0.268, 0), 0.105, 0.030, 2.7, seed=2))
    return things


# ---- Apple ----

def apple(small):
    def point(t, a):
        q = t * math.pi
        y = math.cos(q)
        r = math.sin(q) ** 0.80 * 0.118 * (1 + 0.10 * y) * (1 + 0.030 * math.cos(a * 5 + 0.5) * step(0.45, 1.0, t))
        h = 0.105 + y * 0.100
        h -= 0.040 * math.exp(-(r / 0.034) ** 2) * (y > 0) - 0.020 * math.exp(-(r / 0.034) ** 2) * (y < 0)
        return (math.cos(a) * r, h, math.sin(a) * r)
    red, deep, gold = linear('#d8161a'), linear('#8f0a14'), linear('#f2b53a')

    def color(p, n):
        a = math.atan2(p[2], p[0])
        streak = wobble((math.cos(a) * 2.2, p[1] * 1.2, math.sin(a) * 2.2), 11, 4)
        blush = 0.5 + 0.5 * math.cos(a - 0.8)
        c = mix(red, deep, step(0.0, 0.5, streak) * 0.6 + 0.25 * blush)
        near = math.hypot(p[0], p[2])
        c = mix(c, gold, min(1, step(0.35, 0.0, blush + streak * 0.5) * 0.55 + step(0.062, 0.012, near) * step(0.1, 0.17, p[1]) * 0.75))
        fleck = wobble(p, 120, 9)
        return mix(c, linear('#f6d9a0'), 0.35 * step(0.42, 0.55, fleck))
    things = [round_thing(12 if small else 34, 16 if small else 46, point, color, 1.0, 0.04, 0.1)]
    things.append(twig((0, 0.175, 0), 0.070, 0.022, 0.0062, ('#4a2f1a', '#8a6236'), 4 if small else 8))
    things.append(leaf_on((0.004, 0.205, 0), 0.115, 0.037, 0.3, small=small, seed=1, teeth=0.03))
    return things


# ---- Mango ----

def mango(small):
    def point(t, a):
        q = t * math.pi
        y = math.cos(q)
        r = math.sin(q) ** 0.9
        side = math.cos(a)
        x = side * r * 0.100 + 0.028 * (1 - y * y) * -y + 0.020 * math.exp(-((t - 0.78) / 0.14) ** 2) * max(0, side)
        return (x + 0.014 * y, 0.142 + y * 0.138, math.sin(a) * r * 0.084)
    sun, orange, red, green = linear('#ffc02a'), linear('#f98a12'), linear('#d8321e'), linear('#7d9a34')

    def color(p, n):
        lit = n[0] * 0.55 + p[1] * 3.2 - 0.35 + 0.22 * wobble(p, 11, 2)
        c = mix(sun, orange, step(-0.35, 0.15, lit))
        c = mix(c, red, step(0.0, 0.55, lit) * 0.9)
        c = mix(c, green, step(0.1, 0.8, -n[0] * 0.8 + p[1] * 2.5 - 0.35) * 0.55)
        return mix(c, linear('#ffe39a'), 0.4 * step(0.4, 0.55, wobble(p, 130, 5)))
    things = [round_thing(12 if small else 36, 16 if small else 44, point, color, 0.88, 0.1, 0.15)]
    things.append(twig((0.014, 0.277, 0), 0.040, 0.012, 0.0075, sides=4 if small else 8))
    if not small: things.append(leaf_on((0.02, 0.298, 0), 0.19, 0.030, 0.5, seed=3))
    return things


# ---- Star fruit ----

def starfruit(small):
    around = 20 if small else 50
    def point(t, a):
        q = t * math.pi
        k = abs((a / TAU * 5) % 1 - 0.5) * 2  # 1 on a ridge, 0 in a valley
        body = math.sin(q) ** 0.62
        fin = body * (0.030 + 0.100 * k ** 1.15)
        ridge = 0.006 * math.exp(-((1 - k) / 0.10) ** 2) * body
        y = 0.150 + 0.146 * math.cos(q) - 0.020 * k * math.cos(q) * (1 - body)
        return (math.cos(a) * (fin - ridge), y, math.sin(a) * (fin - ridge))
    gold, deep, green = linear('#ffc21c'), linear('#e88a08'), linear('#9dbb2e')

    def color(p, n):
        r = math.hypot(p[0], p[2])
        k = abs((math.atan2(p[2], p[0]) % TAU / TAU * 5) % 1 - 0.5) * 2
        c = mix(deep, gold, step(0.025, 0.085, r))
        c = mix(c, linear('#ffe680'), step(0.55, 0.95, k) * 0.45)
        return mix(c, green, min(1, step(0.90, 1.0, k) * 0.55 + step(0.24, 0.285, p[1]) * 0.6))
    things = [round_thing(12 if small else 34, around, point, color, 1.0, 0.05, 0.8)]
    things.append(twig((0, 0.280, 0), 0.042, 0.012, 0.0065, sides=4 if small else 8))
    if not small: things.append(leaf_on((0.008, 0.305, 0), 0.10, 0.034, 0.6, seed=4))
    return things


# ---- Blueberries ----

def blueberry(small):
    spots = [(0, 0.050, 0.0, 0.052), (0.082, 0.047, 0.022, 0.049), (-0.060, 0.049, 0.062, 0.050), (-0.052, 0.046, -0.066, 0.048), (0.040, 0.046, -0.082, 0.047), (0.032, 0.124, 0.022, 0.050), (-0.046, 0.121, -0.004, 0.047), (0.034, 0.047, 0.092, 0.047)]
    blue, dusk, bloom = linear('#2f4bb0'), linear('#1b1c58'), linear('#8ea6e6')
    things = []
    for i, (x, y, z, r) in enumerate(spots):
        lean = np.array((x * 5, 1.0, z * 5)) if y > 0.1 else np.array((x * 11, 0.62, z * 11))
        up = lean / np.linalg.norm(lean)
        u = np.cross(up, (0.2, 0.1, 0.9)); u /= np.linalg.norm(u)
        w = np.cross(up, u)
        c = np.array((x, y, z))

        def point(t, a, r=r, c=c, up=up, u=u, w=w):
            q = t * math.pi
            s, h = math.sin(q), math.cos(q) * 0.94
            h -= 0.24 * math.exp(-(s / 0.26) ** 2) * (h > 0)
            return c + ((u * math.cos(a) + w * math.sin(a)) * s + up * h) * r

        def color(p, n, c=c, up=up, i=i, r=r):
            high = float(np.dot(p - c, up)) / r
            v = mix(dusk, blue, 0.55 + 0.4 * wobble(p, 22, i))
            v = mix(v, bloom, 0.50 * step(-0.9, 0.6, high + 0.5 * wobble(p, 30, i + 3)))
            return mix(v, linear('#141238'), step(0.78, 0.60, high) * 0 + (0.75 if high > 0.55 and np.linalg.norm(np.cross(p - c, up)) < r * 0.24 else 0))
        things.append(round_thing(7 if small else 18, 9 if small else 26, point, color, 0.42, 0.35, 0.1))
        for k in range(5):  # the little crown
            a = k / 5 * TAU
            out = u * math.cos(a) + w * math.sin(a)
            side = np.cross(up, out)
            base = c + up * r * 0.84 + out * r * 0.27
            tip = c + up * r * 1.10 + out * r * 0.47
            things.append(finish(make('crown', [base - side * r * 0.17, base + side * r * 0.17, tip, base - up * r * 0.12 + out * r * 0.05], [(0, 1, 2), (1, 3, 2), (3, 0, 2), (0, 3, 1)]), lambda p, n: mix(linear('#26275f'), bloom, 0.3), 0.3))
    if not small:
        things.append(leaf_on((0.02, 0.10, 0.05), 0.13, 0.040, -0.9, seed=1))
        things.append(leaf_on((-0.05, 0.08, -0.03), 0.12, 0.038, 2.6, seed=2))
    return things


def blueberry_plant():
    things = []
    rng = np.random.default_rng(8)
    for i in range(15):
        a, reach, high = i * GOLDEN, 0.13 + 0.044 * (i % 6), 0.82 - 0.085 * (i % 6)
        end = np.array((math.cos(a) * reach, high, -math.sin(a) * reach))
        line = lambda t, e=end: np.array((e[0] * t ** 1.3, e[1] * t, e[2] * t ** 1.3))
        things.append(shoot([line(0.02), line(0.5), line(1)], 0.012, 0.006, ('#7a4a34', '#8fa64a'), 5))
        for k in range(12):
            t = 0.34 + 0.66 * k / 11
            things.append(blade(rng.uniform(0.12, 0.16), rng.uniform(0.036, 0.046), line(t), a + k * GOLDEN, 0.5, 0.95, 0.3, 4, 2, 0.5, tones=('#24603a', '#5fa552', '#b6d995') if k < 10 else ('#6a4a3a', '#9fb457', '#dbe79a'), seed=i + k, gloss=0.45))
    return things


# ---- Bananas ----

def bananas(small, count=6, rows=1):
    peel, rich, tip = linear('#ffd62e'), linear('#eaa40c'), linear('#5a4322')
    things = []
    sides, along = (6, 7) if small else (15, 22)
    for row in range(rows):
        for i in range(count):
            f = (i / (count - 1) - 0.5) * 1.75
            long_ = 0.255 * (1 - 0.10 * abs(f))
            heading, lift = f * 0.95, 0.030 * abs(f)

            def at(t, heading=heading, long_=long_, lift=lift, row=row):
                bend = t * 1.75
                x, y = long_ * 0.62 * math.sin(bend) + 0.018, long_ * 0.62 * (math.cos(bend) - 1) + 0.255 + lift - 0.002 * row
                return np.array((x * math.cos(heading), y, x * math.sin(heading)))
            points = [at(k / along) for k in range(along + 1)]
            rings = []
            for k, p in enumerate(points):
                t = k / along
                d = at(min(1, t + 0.02)) - at(max(0, t - 0.02)); d /= np.linalg.norm(d)
                u = np.array((-math.sin(heading), 0, math.cos(heading))); w = np.cross(d, u)
                r = 0.0285 * min(1, 0.30 + (t / 0.20) ** 1.4 * 0.70) * (1 if t < 0.82 else 1 - 0.72 * ((t - 0.82) / 0.18) ** 1.6)
                rings.append([tuple(p + (u * math.cos(a) + w * math.sin(a)) * r * (1 + 0.055 * math.cos(a * 5))) for a in (j / sides * TAU for j in range(sides))])

            def color(p, n, points=points, i=i):
                k = int(np.argmin([np.linalg.norm(q - p) for q in points])) / along
                c = mix(peel, rich, 0.30 + 0.35 * wobble(p, 15, i) - 0.25 * n[1])
                c = mix(c, linear('#b6c04a'), step(0.24, 0.05, k) * 0.7)
                c = mix(c, tip, step(0.945, 0.985, k))
                return mix(c, linear('#8a5a1e'), 0.7 * step(0.44, 0.56, wobble((p[0] * 0.5, p[1], p[2] * 0.5), 60, 7)))
            things.append(finish(make('banana', *loft(rings)), color, 0.55, 0.15, 0.1))
    things.append(shoot([(-0.012, 0.225, 0), (0.0, 0.262, 0), (-0.008, 0.318, 0)], 0.030, 0.020, ('#7d6a2c', '#a6a744'), 6 if small else 12))
    return things


def banana_plant():
    trunk = ('#6e7a34', '#b3bd62')
    things = [shoot([(0, -0.03, 0), (0.02, 0.45, 0), (0.0, 0.95, 0.01), (0.01, 1.32, 0)], 0.088, 0.040, trunk, 14, 0.4, 0.5)]
    for i in range(5):  # old sheaths peeling off the trunk
        a = i * GOLDEN
        things.append(blade(0.50, 0.055, (math.cos(a) * 0.060, 0.05 + i * 0.13, -math.sin(a) * 0.060), a, 1.9, 1.7, -0.6, 7, 2, 0.35, veins=1, tones=('#7d6a34', '#b9a65a', '#d9cf94'), seed=i, thin=0.4))
    for i in range(9):
        a = i * GOLDEN + 0.8
        rise = 1.25 - 0.10 * i
        things.append(blade(0.98 - 0.03 * (i % 3), 0.155, (math.cos(a) * 0.02, 1.22 + 0.012 * i, -math.sin(a) * 0.02), a, rise, 1.55, 0.35, 15, 6, 0.46, 0.05, 0.10, 7, ('#2f7a2c', '#7cc04a', '#d5e89a'), i, 0.6, 0.15))
    # The stalk the bunch hangs from, with its purple bell.
    things.append(shoot([(0.03, 1.28, 0.02), (0.20, 1.36, 0.05), (0.30, 1.20, 0.07), (0.315, 0.80, 0.075), (0.32, 0.52, 0.075)], 0.024, 0.013, ('#6f8a35', '#a5b855'), 7))
    things.append(round_thing(10, 12, lambda t, a: (0.32 + math.sin(t * math.pi) ** 0.8 * 0.052 * math.cos(a), 0.535 - t * 0.185, 0.075 + math.sin(t * math.pi) ** 0.8 * 0.052 * math.sin(a)), lambda p, n: mix(linear('#4a1535'), linear('#9a3a62'), 0.5 + 0.5 * wobble(p, 20, 3)), 0.5, 0.2))
    return things


# ---- Pineapple ----

def pineapple(small):
    turns, floors = 8, 9
    per_a, per_y = (4, 4) if small else (6, 5)
    y0, tall = 0.004, 0.300

    def cell(a, y):
        v = (y - y0) / tall * floors
        u = a / TAU * turns
        d, e = u + v / 2, u - v / 2
        fd, fe = d % 1, e % 1
        return (int(math.floor(d)) * 7 + int(math.floor(e)) * 13) % 17 / 17, 1 - max(abs(fd - 0.5), abs(fe - 0.5)) * 2

    def point(t, a):
        q = t * math.pi
        body = 0.114 * math.sin(max(0.02, min(math.pi - 0.02, q))) ** 0.42 * (1 + 0.05 * math.cos(q) * -1)
        y = y0 + tall * (0.5 + 0.5 * math.cos(q) * abs(math.cos(q)) ** -0.25) if abs(math.cos(q)) > 1e-3 else y0 + tall * 0.5
        _, k = cell(a % TAU, y)
        r = body * (0.93 + 0.11 * min(1, k * 1.5) ** 0.7 + 0.05 * step(0.65, 1, k))
        return (math.cos(a) * r, y, math.sin(a) * r)
    gold, amber, brown, green = linear('#f7b322'), linear('#d97a10'), linear('#6a3c14'), linear('#8c9a35')

    def color(p, n):
        tone, k = cell(math.atan2(p[2], p[0]) % TAU, p[1])
        c = mix(amber, gold, step(0.0, 0.16, p[1]) * 0.35 + 0.6 * tone)
        c = mix(c, green, 0.35 * step(0.12, 0.30, p[1]) * (1 - tone))
        c = mix(brown, c, step(0.02, 0.42, k))
        return mix(c, brown, step(0.80, 0.95, k) * 0.7)
    things = [round_thing(floors * per_y, turns * per_a * 2, point, color, 0.5, 0.35, 0.1)]
    if not small:  # a dry bract at the heart of each eye
        for j in range(1, floors):
            for i in range(turns):
                y = y0 + tall * j / floors
                a = (i + 0.5 * (j % 2) + 0.5) / turns * TAU
                t = math.acos(max(-1, min(1, math.copysign(abs((y - y0) / tall * 2 - 1) ** (1 / 0.75), (y - y0) / tall * 2 - 1)))) / math.pi
                p = np.array(point(t, a))
                things.append(blade(0.024, 0.0070, p * (0.99, 1, 0.99), -a, 1.0, 0.6, 0.3, 3, 2, 0.35, veins=1, tones=('#7a4a1c', '#d9b06a', '#f0d79a'), seed=i, thin=0.2))
    tones = ('#2f6b4a', '#6fae6c', '#c6e0a8')
    for ring, (n, long_, rise, droop) in enumerate(((5, 0.19, 2.5, 1.0), (7, 0.185, 1.7, 1.25), (8, 0.16, 1.0, 1.25), (8, 0.11, 0.5, 0.9))):
        for i in range(n if not small else max(4, n - 3)):
            a = i / (n if not small else max(4, n - 3)) * TAU + ring * 0.5
            r = 0.008 + 0.010 * ring
            things.append(blade(long_, 0.017 if not small else 0.022, (math.cos(a) * r, 0.300 - 0.006 * ring, -math.sin(a) * r), a, rise, droop, 0.5, 4 if small else 9, 2, 0.28, 0.0 if small else 0.05, veins=1, tones=tones, seed=i + ring, gloss=0.5, thin=0.5))
    return things


def pineapple_plant():
    things = [shoot([(0, -0.02, 0), (0, 0.2, 0), (0, 0.36, 0)], 0.040, 0.034, ('#6f8a45', '#a9bf6a'), 9)]
    for i in range(34):
        a, k = i * GOLDEN, i / 33
        things.append(blade(0.66 - 0.16 * k, 0.034, (math.cos(a) * 0.035, 0.02 + 0.20 * k, -math.sin(a) * 0.035), a, 0.85 + 0.95 * k, 1.25, 0.6, 9, 2, 0.30, 0.035, veins=1, tones=('#2a6650', '#6ba873', '#cfe6b4'), seed=i, gloss=0.5, thin=0.6))
    return things


# ---- Grapes ----

def grapes(small):
    things = []
    rng = np.random.default_rng(6)
    count = 24 if small else 46
    for i in range(count):
        t = (i + 0.5) / count
        y = 0.285 - 0.265 * t ** 0.92
        r = 0.092 * (1 - t) ** 0.55 * (0.45 + 0.55 * min(1, t / 0.12)) + 0.004
        a = i * GOLDEN + rng.uniform(-0.2, 0.2)
        size = (0.034 if small else 0.0275) * rng.uniform(0.92, 1.08)
        tone = mix(linear('#5a1f7a'), linear('#8a2f86'), rng.uniform(0, 1))
        things.append(dot((math.cos(a) * r, y, math.sin(a) * r), size, lambda p, n, tone=tone, i=i: mix(tone, linear('#c3a3e0'), 0.42 * step(-0.2, 0.9, n[1] + 0.7 * wobble(p, 26, i))), 0.85, 7 if small else 15, (1, 1.1, 1), 0.45))
    if not small: things.append(round_thing(8, 10, lambda t, a: (math.sin(t * math.pi) * 0.060 * (1.2 - t) * math.cos(a), 0.29 - 0.24 * t, math.sin(t * math.pi) * 0.060 * (1.2 - t) * math.sin(a)), '#3a1450', 0.3))
    things.append(shoot([(0, 0.27, 0), (0.004, 0.32, 0), (0.024, 0.355, 0.006)], 0.0085, 0.0065, ('#7a6a35', '#a8a24e'), 4 if small else 8))
    if not small:
        things.append(pumpkin_leaf(0.115, (0.030, 0.325, 0.02), 0.7, 2.0, 0.35, 0.5, fine=(40, 5)))
        things.append(tendril((0.01, 0.33, 0), 2.6))
    return things


def tendril(at, heading):
    points = []
    for i in range(30):
        t = i / 29
        a = heading + t * 13
        r = 0.018 * t
        points.append((at[0] + math.cos(heading) * t * 0.07 + math.cos(a) * r, at[1] + 0.03 * math.sin(t * 3), at[2] + math.sin(heading) * t * 0.07 + math.sin(a) * r))
    return finish(make('tendril', *tube(points, [mix(0.0030, 0.0013, i / 29) for i in range(30)], 5)), '#a5c653', 0.35, 0, 0.4)


def grapes_plant():
    wood = ('#7d5a34', '#c39a63')
    things = []
    for x in (-0.60, 0.60):  # a post at each end, two wires
        things.append(shoot([(x, -0.05, 0), (x, 0.7, 0), (x, 1.50, 0)], 0.036, 0.033, wood, 9, 0.2, 0.9))
    for y in (0.92, 1.36):
        things.append(shoot([(-0.62, y, 0), (0, y - 0.012, 0), (0.62, y, 0)], 0.005, 0.005, ('#7a7a72', '#a8a89c'), 4, 0.8))
    bark = ('#4a3320', '#8a6844')
    things.append(shoot([(0.02, -0.02, 0), (-0.03, 0.35, 0.02), (0.03, 0.70, -0.01), (0, 1.0, 0.01), (0.02, 1.34, 0)], 0.038, 0.018, bark, 8, 0.1, 1.0))
    for y, s in ((0.92, 1), (0.94, -1), (1.35, 1), (1.36, -1)):
        things.append(shoot([(0, y - 0.10, 0), (s * 0.16, y + 0.01, 0.012), (s * 0.38, y - 0.004, -0.012), (s * 0.58, y + 0.02, 0.01)], 0.017, 0.007, ('#5a4326', '#95a24c'), 6))
    rng = np.random.default_rng(12)
    for i in range(24):
        y = (0.98, 1.42)[i % 2] + rng.uniform(-0.09, 0.10)
        x = -0.56 + 1.12 * (i + 0.5) / 24
        side = 1 if (i // 2) % 2 else -1
        things.append(pumpkin_leaf(rng.uniform(0.17, 0.22), (x, y, side * rng.uniform(0.06, 0.13)), -side * math.pi / 2 + rng.uniform(-0.6, 0.6), i * 1.7, rng.uniform(0.5, 1.0), 0.5, ('#2f6b22', '#47882c', '#6aa83a', '#93c24c'), (20, 4)))
    return things


# ---- Dragon fruit ----

def dragonfruit(small):
    pink, deep, lime = linear('#ee2a78'), linear('#b30f56'), linear('#a8c83e')
    shape = lambda t, a: np.array((math.cos(a) * math.sin(t * math.pi) ** 0.82 * 0.112, 0.150 + 0.140 * math.cos(t * math.pi), math.sin(a) * math.sin(t * math.pi) ** 0.82 * 0.112))
    things = [round_thing(12 if small else 30, 14 if small else 36, shape, lambda p, n: mix(deep, pink, 0.55 + 0.4 * wobble(p, 14, 2) + 0.4 * step(0.05, 0.2, p[1])), 0.62, 0.2, 0.25)]
    count = 15 if small else 27
    for i in range(count):
        t = 0.90 - 0.80 * (i + 0.3) / count
        a = i * GOLDEN
        p = shape(t, a)
        high = p[1] / 0.29
        long_ = 0.075 + 0.055 * high
        at = (p[0] * 0.95, p[1] - 0.012, p[2] * 0.95)
        things.append(blade(long_, 0.030 - 0.007 * high, at, -a, 1.0 + 1.0 * high, 0.55 - 0.75 * high, -0.3, 4 if small else 9, 2 if small else 4, 0.30, veins=1, tones=('#d81e68', '#a9c93f', '#f06a9c'), seed=i, gloss=0.6, thin=0.5))
    for i in range(6 if small else 11):  # the dry flower on top
        a = i * GOLDEN
        things.append(blade(0.085, 0.012, (math.cos(a) * 0.010, 0.280, -math.sin(a) * 0.010), a, 1.8, 0.9, 0.3, 4, 2, 0.4, veins=1, tones=('#a8b43c', '#e6d98a', '#f4ecc0'), seed=i))
    return things


def dragonfruit_plant():
    things = [shoot([(0, -0.05, 0), (0, 0.55, 0), (0, 1.12, 0)], 0.052, 0.046, ('#7d5a34', '#c39a63'), 10, 0.2, 0.9)]
    things.append(finish(make('hoop', *tube([(math.cos(k / 20 * TAU) * 0.20, 1.10, math.sin(k / 20 * TAU) * 0.20) for k in range(21)], [0.016] * 21, 6)), '#8a5f38', 0.2, 0.8))
    for a in (0.4, 0.4 + math.pi / 2):
        things.append(shoot([(-math.cos(a) * 0.20, 1.09, -math.sin(a) * 0.20), (0, 1.10, 0), (math.cos(a) * 0.20, 1.09, math.sin(a) * 0.20)], 0.016, 0.016, ('#7d5a34', '#c39a63'), 6))
    skin, edge = linear('#3f8a4c'), linear('#a9cf72')
    for i in range(13):
        a = i / 13 * TAU + 0.12 * math.sin(i * 5)
        out, drop = 0.40 + 0.10 * (i % 3) / 2, 0.30 + 0.16 * ((i * 2) % 3) / 2
        line = lambda t: np.array((0, 0, 0)) + (np.array((math.cos(a) * 0.07, 0.62 + 0.75 * t / 0.4, math.sin(a) * 0.07)) if t < 0.4 else
            np.array((math.cos(a) * (0.07 + out * math.sin((t - 0.4) / 0.6 * 1.75)), 1.37 - (drop + 0.16) * (1 - math.cos((t - 0.4) / 0.6 * 1.75)) + 0.07 * math.sin((t - 0.4) / 0.6 * math.pi), math.sin(a) * (0.07 + out * math.sin((t - 0.4) / 0.6 * 1.75)))))
        n = 26
        points = [line(k / n) for k in range(n + 1)]
        rings = []
        across = np.array((-math.sin(a), 0, math.cos(a)))
        for k, p in enumerate(points):
            d = points[min(k + 1, n)] - points[max(k - 1, 0)]; d /= np.linalg.norm(d)
            w = np.cross(d, across); w /= np.linalg.norm(w)
            size = 0.052 * min(1, (1 - k / n) / 0.10 + 0.25) * (1 + 0.16 * (1 if k % 3 else -1))
            ring = []
            for j in range(6):  # three wings
                r = size if j % 2 == 0 else size * 0.30
                b = j / 6 * TAU + 0.5
                ring.append(tuple(p + (across * math.cos(b) + w * math.sin(b)) * r))
            rings.append(ring)
        thing = make('arm', *loft(rings))
        centres = np.array(points)
        things.append(finish(thing, lambda p, n, c=centres: mix(skin, edge, step(0.026, 0.052, np.linalg.norm(c - p, axis=1).min())), 0.42, 0.25, 0.35))
    return things


# ---- Orange ----

def orange(small):
    def point(t, a):
        q = t * math.pi
        r = math.sin(q) ** 0.96 * 0.108
        y = 0.106 + math.cos(q) * 0.103 - 0.008 * math.exp(-(r / 0.020) ** 2) * (1 if t < 0.5 else -1)
        p = np.array((math.cos(a) * r, y, math.sin(a) * r))
        if small: return p
        c = np.array((0, 0.106, 0))
        return c + (p - c) * (1 - 0.020 * max(0, wobble(p, 100, 3)) + 0.012 * wobble(p, 12, 6))
    ripe, deep, green = linear('#ff8c0a'), linear('#e56400'), linear('#7f9a2e')

    def color(p, n):
        c = mix(ripe, deep, 0.30 * step(0.10, 0.0, p[1]) + 0.55 * max(0, wobble(p, 100, 3)) + 0.18 * wobble(p, 11, 1))
        near = math.hypot(p[0], p[2])
        return mix(c, green, step(0.030, 0.008, near) * step(0.15, 0.2, p[1]) * 0.7)
    things = [round_thing(12 if small else 44, 16 if small else 48, point, color, 0.82, 0.3, 0.2), dot((0, 0.202, 0), 0.010, '#6f7a2c', 0.3, 6, (1, 0.5, 1))]
    things += calyx(5, 0.018, 0.009, 0.204, 0.003, 0.15, 0.6, rows=3)
    things.append(twig((0, 0.206, 0), 0.030, 0.010, 0.0060, sides=4 if small else 8))
    things.append(leaf_on((0.006, 0.225, 0), 0.135, 0.042, 0.5, small=small, seed=1))
    if not small: things.append(leaf_on((0.002, 0.222, 0), 0.110, 0.036, 2.9, seed=2))
    return things


# ---- Cherries ----

def cherry(small):
    dark, red = linear('#7a0616'), linear('#d3122a')
    things = []
    for i, (x, y, z, r) in enumerate(((-0.066, 0.066, 0.0, 0.066), (0.070, 0.058, 0.022, 0.062))):
        def point(t, a, x=x, y=y, z=z, r=r):
            q = t * math.pi
            s = math.sin(q) ** 0.94 * (1 - 0.05 * math.exp(-((a - 1.2) / 0.22) ** 2))
            return (x + math.cos(a) * s * r, y + math.cos(q) * r * 0.94 - 0.30 * r * math.exp(-(s / 0.24) ** 2) * (t < 0.5), z + math.sin(a) * s * r)
        things.append(round_thing(10 if small else 28, 13 if small else 34, point, lambda p, n, i=i: mix(dark, red, step(-0.6, 0.9, n[1] + 0.6 * wobble(p, 9, i))), 1.0, 0.0, 0.3))
        things.append(shoot([(x, y + r * 0.60, z), (x * 0.92, y + 0.13, z * 0.8), (x * 0.45 + 0.004, 0.265, z * 0.4), (0.010, 0.330, 0)], 0.0055, 0.0050, ('#6f8a30', '#a9b552'), 4 if small else 8))
    things.append(dot((0.010, 0.332, 0), 0.013, '#7a5a30', 0.2, 6, (1.2, 0.8, 1)))
    things.append(leaf_on((0.012, 0.330, 0), 0.150, 0.046, 0.35, small=small, seed=1, teeth=0.05))
    if not small: things.append(leaf_on((0.008, 0.330, 0), 0.115, 0.038, 2.7, seed=2, teeth=0.05))
    return things


# ---- Peach ----

def peach(small):
    def point(t, a):
        q = t * math.pi
        cleft = math.exp(-(((a + math.pi) % TAU - math.pi) / 0.20) ** 2)
        r = math.sin(q) ** 0.90 * 0.114 * (1 - 0.105 * cleft * math.sin(q) ** 0.4)
        h = 0.106 + math.cos(q) * 0.104 - 0.034 * math.exp(-(r / 0.030) ** 2) * (t < 0.5) - 0.010 * math.exp(-((1 - t) / 0.06) ** 2)
        return (math.cos(a) * r, h, math.sin(a) * r)
    cream, coral, rose = linear('#ffc46b'), linear('#f9863f'), linear('#d43a3c')

    def color(p, n):
        a = math.atan2(p[2], p[0])
        lit = 0.55 * math.cos(a - 1.1) + 3.0 * (p[1] - 0.10) + 0.5 * wobble(p, 9, 4) + 0.20 * wobble((p[0] * 3, p[1] * 0.6, p[2] * 3), 16, 2)
        c = mix(cream, coral, step(-0.6, 0.15, lit))
        c = mix(c, rose, step(0.0, 0.75, lit) * 0.85)
        # Down on the skin catches the light round the edge.
        return mix(c, linear('#ffe2b8'), 0.14 + 0.10 * wobble(p, 90, 5))
    things = [round_thing(12 if small else 36, 18 if small else 52, point, color, 0.22, 0.75, 0.35)]
    things.append(twig((0, 0.180, 0), 0.042, 0.010, 0.0070, ('#5b3d24', '#8a6236'), 4 if small else 8))
    things.append(leaf_on((0.004, 0.205, 0), 0.190, 0.034, 0.5, small=small, seed=1))
    if not small: things.append(leaf_on((0, 0.200, 0), 0.150, 0.030, 2.8, seed=2))
    return things


# ---- Pear ----

def pear(small):
    def point(t, a):
        q = t * math.pi
        y = math.cos(q)
        r = math.sin(q) ** 0.85 * (0.108 - 0.050 * step(-0.15, 0.95, y)) * (1 + 0.025 * math.cos(a * 3 + 1))
        h = 0.148 + y * (0.146 if y > 0 else 0.140) + 0.012 * math.exp(-((1 - t) / 0.05) ** 2) - 0.010 * math.exp(-(t / 0.05) ** 2)
        return (math.cos(a) * r + 0.012 * max(0, y) ** 2, h, math.sin(a) * r)
    green, gold, blush = linear('#a9bf2e'), linear('#e3cf3c'), linear('#d9743a')

    def color(p, n):
        a = math.atan2(p[2], p[0])
        c = mix(green, gold, step(0.02, 0.24, p[1]) * 0.55 + 0.35 * wobble(p, 9, 2))
        c = mix(c, blush, 0.60 * step(0.45, 1.0, math.cos(a - 0.9) + 0.4 * wobble(p, 12, 6)))
        c = mix(c, linear('#8a6a2a'), 0.55 * step(0.36, 0.5, wobble(p, 125, 9)))
        return mix(c, linear('#7d6a30'), step(0.030, 0.008, math.hypot(p[0] - 0.012, p[2])) * step(0.26, 0.29, p[1]) * 0.6)
    things = [round_thing(14 if small else 40, 14 if small else 42, point, color, 0.72, 0.18, 0.15)]
    things.append(twig((0.012, 0.282, 0), 0.062, 0.024, 0.0068, ('#4a2f1a', '#8a6236'), 4 if small else 8))
    things.append(leaf_on((0.018, 0.312, 0), 0.115, 0.040, 0.3, small=small, seed=1))
    return things


# ---- Kiwi ----

def kiwi(small):
    """One whole, and one cut across to show the green."""
    fuzz, dark = linear('#8f6a35'), linear('#5f421f')
    body = lambda t, a, at, r, tall: np.array(at) + (math.cos(a) * math.sin(t * math.pi) ** 0.9 * r, math.cos(t * math.pi) * tall, math.sin(a) * math.sin(t * math.pi) ** 0.9 * r)
    bristle = lambda p, n: mix(dark, fuzz, 0.55 + 0.75 * wobble((p[0], p[1] * 0.25, p[2]), 70, 3) + 0.25 * wobble(p, 12, 1))
    x = 0.0 if small else -0.085
    things = [round_thing(12 if small else 30, 13 if small else 36, lambda t, a: body(t, a, (x, 0.116, 0), 0.086, 0.114), bristle, 0.12, 1.0)]
    things += [dot((x, 0.230, 0), 0.013, '#4a3216', 0.1, 6, (1, 0.6, 1)), dot((x, 0.003, 0), 0.010, '#4a3216', 0.1, 6, (1, 0.6, 1))]
    if small: return things + [twig((0, 0.230, 0), 0.045, 0.008, 0.0055, sides=4)]
    # The half leans on the whole one, its cut face to the front.
    around, out = 48, 12
    rim, tall = 0.086, 0.098
    rings = [[(math.cos(k / around * TAU) * math.sin(u * math.pi / 2) ** 0.9 * rim, -math.cos(u * math.pi / 2) * tall, math.sin(k / around * TAU) * math.sin(u * math.pi / 2) ** 0.9 * rim) for k in range(around)] for u in np.linspace(0.04, 1, 14)]
    half = finish(make('half', *loft(rings)), bristle, 0.12, 1.0)
    face = [[(math.cos(k / around * TAU) * r, 0.0016 + 0.0022 * (1 - (r / rim) ** 2), math.sin(k / around * TAU) * r) for k in range(around)] for r in np.linspace(rim * 0.985, 0.001, out * 2)]

    def flesh(p, n):
        r = math.hypot(p[0], p[2]) / rim
        a = math.atan2(p[2], p[0])
        ray = 0.5 + 0.5 * math.cos(a * 24)
        c = mix(linear('#8fc42a'), linear('#5c9a14'), step(0.35, 0.9, r) * (0.55 + 0.45 * ray))
        c = mix(c, linear('#f2f0c4'), step(0.30, 0.20, r))
        return mix(c, linear('#b9d25a'), step(0.93, 0.98, r))
    cut = finish(make('cut', *loft(face)), flesh, 0.95, 0.1, 0.5)
    pieces = [half, cut]
    for i in range(24):
        a = (i + 0.5) / 24 * TAU
        for r in (0.40, 0.52) if i % 2 else (0.46,):
            pieces.append(dot((math.cos(a) * r * rim, 0.004, math.sin(a) * r * rim), 0.0050, '#17120c', 0.9, 6, (0.75, 0.6, 0.75)))
    lean = Matrix.Translation((0.086, 0.083, 0.030)) @ Matrix.Rotation(-0.35, 4, 'Z') @ Matrix.Rotation(1.12, 4, 'X')
    for thing in pieces: thing.data.transform(lean)
    return things + pieces


# ---- Coconut ----

def coconut(small):
    def point(t, a):
        q = t * math.pi
        r = math.sin(q) ** 0.92 * 0.142 * (1 + 0.030 * math.cos(a * 3))
        p = np.array((math.cos(a) * r, 0.142 + math.cos(q) * 0.146, math.sin(a) * r))
        if small: return p
        c = np.array((0, 0.142, 0))
        strand = wobble((math.cos(a) * 2, p[1] * 1.6, math.sin(a) * 2), 9, 2) + 0.6 * wobble((math.cos(a) * 5, p[1] * 2, math.sin(a) * 5), 11, 4)
        return c + (p - c) * (1 + 0.035 * strand)
    husk, dark, pale = linear('#8a5a2c'), linear('#4d2c14'), linear('#c49a5c')

    def color(p, n):
        a = math.atan2(p[2], p[0])
        strand = wobble((math.cos(a) * 5, p[1] * 2, math.sin(a) * 5), 11, 4)
        return mix(mix(dark, husk, 0.60 + 0.9 * strand), pale, step(0.25, 0.6, strand + 0.3 * wobble(p, 60, 1)) * 0.65)
    things = [round_thing(12 if small else 36, 15 if small else 54, point, color, 0.14, 1.0)]
    if not small:
        for i in range(3):  # its face
            a = 1.57 + (i - 1) * 0.42
            y = 0.226 if i != 1 else 0.186
            r = 0.105 if i != 1 else 0.134
            things.append(dot((math.cos(a) * r, y, math.sin(a) * r), 0.019, '#24130a', 0.3, 12, (1, 1, 0.5)))
        rng = np.random.default_rng(3)
        for i in range(70):  # loose hairs
            t, a = rng.uniform(0.10, 0.9), rng.uniform(0, TAU)
            p, q = np.array(point(t, a)), np.array(point(min(0.97, t + 0.10), a + rng.uniform(-0.25, 0.25)))
            out = np.array((math.cos(a), 0.1, math.sin(a)))
            things.append(shoot([p, (p + q) / 2 + out * 0.012, q + out * rng.uniform(0.0, 0.016)], 0.0017, 0.0007, ('#8a5a2c', '#d2a868'), 3))
    return things


def coconut_plant():
    """A young palm that leans a little."""
    bark = ('#7a5c3a', '#bd9a68')
    line = lambda t: np.array((0.10 * math.sin(t * 1.7), 1.48 * t - 0.03, 0.03 * math.sin(t * 3)))
    rings = []
    rows = 30
    for i in range(rows + 1):
        t = i / rows
        p, r = line(t), (0.085 - 0.034 * t + 0.045 * math.exp(-t / 0.05)) * (1.07 if i % 2 else 0.95)
        rings.append([(p[0] + math.cos(k / 12 * TAU) * r, p[1], p[2] + math.sin(k / 12 * TAU) * r) for k in range(12)])
    low, high = linear(bark[0]), linear(bark[1])
    things = [finish(make('palm', *loft(rings)), lambda p, n: mix(low, high, 0.45 + 0.5 * wobble(p, 14, 1) + 0.3 * n[1]), 0.12, 1.0)]
    top = line(1)
    tones = ('#2c7a34', '#78b944', '#d2e08a')
    for i in range(11):
        a = i * GOLDEN
        long_, rise, droop = 0.86 - 0.02 * (i % 4), 1.15 - 0.085 * i, 1.45
        spine = lambda t, a=a, long_=long_, rise=rise: (top[0] + math.cos(a) * long_ * t * (1 - 0.12 * t), top[1] + long_ * (rise * t - droop * t * t * 0.7), top[2] - math.sin(a) * long_ * t * (1 - 0.12 * t))
        things.append(shoot([spine(t) for t in (0, 0.33, 0.66, 1)], 0.014, 0.004, ('#8a9a3c', '#c0c860'), 4))
        for k in range(15):
            t = 0.16 + 0.82 * k / 14
            s = 0.27 * math.sin(math.pi * (0.20 + 0.70 * k / 14)) ** 0.7
            for side in (-1, 1):
                things.append(blade(s, 0.021, spine(t), a + side * (1.12 - 0.45 * t), 0.10, 1.0, 0.4, 3, 2, 0.35, veins=1, tones=tones, seed=i + k, gloss=0.5))
    for i in range(3):  # dry stubs of old leaves
        a = i * 2.1 + 0.5
        things.append(blade(0.24, 0.035, tuple(top + (0, -0.05, 0)), a, 0.1, 1.5, -0.4, 5, 2, 0.3, veins=1, tones=('#8a6a3a', '#c9a86a', '#e0c890'), seed=i, thin=0.3))
    return things


# ---- Papaya ----

def papaya(small):
    def point(t, a):
        q = t * math.pi
        y = math.cos(q)
        r = math.sin(q) ** 0.82 * (0.098 - 0.030 * step(-0.2, 1.0, y)) * (1 + 0.035 * math.cos(a * 5))
        return (math.cos(a) * r, 0.186 + y * 0.182 - 0.010 * math.exp(-((1 - t) / 0.05) ** 2), math.sin(a) * r)
    amber, gold, green = linear('#f58a16'), linear('#ffc02e'), linear('#5f9a34')

    def color(p, n):
        lit = p[1] / 0.37 + 0.30 * wobble(p, 7, 3) + 0.16 * math.cos(math.atan2(p[2], p[0]) - 0.6)
        c = mix(amber, gold, step(0.05, 0.50, lit))
        c = mix(c, green, step(0.50, 1.0, lit) * 0.95)
        return mix(c, linear('#ffe39a'), 0.3 * step(0.42, 0.55, wobble(p, 120, 5)))
    things = [round_thing(14 if small else 40, 15 if small else 46, point, color, 0.74, 0.12, 0.15)]
    things.append(shoot([(0, 0.360, 0), (0.002, 0.385, 0), (0.010, 0.415, 0.003)], 0.015, 0.011, ('#6f8a35', '#b0b862'), 5 if small else 10))
    return things


def papaya_plant():
    things = [shoot([(0, -0.03, 0), (0.015, 0.45, 0.01), (-0.01, 0.95, 0), (0, 1.40, 0)], 0.072, 0.040, ('#8a8a5a', '#b8b884'), 12, 0.2, 0.8)]
    for i in range(16):  # scars where leaves have been
        a, y = i * GOLDEN, 0.14 + i * 0.052
        r = 0.066 - 0.018 * y
        things.append(dot((math.cos(a) * r, y, math.sin(a) * r), 0.016, '#6a6a44', 0.1, 6, (1, 0.7, 1)))
    for i in range(12):
        a, rise = i * GOLDEN + 0.4, 0.10 + 0.045 * i
        reach = 0.50 - 0.018 * i
        end = (math.cos(a) * reach, 1.18 + rise + 0.014 * i, math.sin(a) * reach)
        things.append(shoot([(math.cos(a) * 0.03, 1.16 + 0.018 * i, math.sin(a) * 0.03), (end[0] * 0.55, end[1] + 0.02, end[2] * 0.55), end], 0.013, 0.008, ('#7a9a40', '#c0cf78'), 5))
        things.append(pumpkin_leaf(0.31, end, -a, i * 1.7, 0.30, 0.16, ('#2a6b2a', '#3f8a34', '#62ab40', '#8cc452'), (30, 4)))
    return things


# ---- Pomegranate ----

def pomegranate(small):
    def point(t, a):
        q = t * math.pi
        r = math.sin(q) ** 0.86 * 0.126 * (1 + 0.030 * math.cos(a * 6 + 0.4))
        return (math.cos(a) * r, 0.118 + math.cos(q) * 0.114, math.sin(a) * r)
    red, wine, gold = linear('#cf2032'), linear('#8c0c26'), linear('#f0a24a')

    def color(p, n):
        a = math.atan2(p[2], p[0])
        c = mix(red, wine, 0.35 + 0.5 * wobble(p, 8, 3) + 0.25 * math.cos(a * 6 + 0.4) * -0.5)
        c = mix(c, gold, 0.55 * step(0.25, 0.9, math.cos(a - 1.0) + 0.6 * wobble(p, 10, 6) - 0.25))
        return mix(c, linear('#f6c890'), 0.35 * step(0.40, 0.55, wobble(p, 100, 9)))
    things = [round_thing(12 if small else 36, 16 if small else 48, point, color, 0.80, 0.14, 0.1)]
    for i in range(6):  # the crown it wears
        a = i / 6 * TAU
        things.append(blade(0.050, 0.021, (math.cos(a) * 0.026, 0.222, -math.sin(a) * 0.026), a, 1.7, 0.3, 0.5, 4 if small else 9, 2 if small else 4, 0.34, veins=1, tones=('#a8142a', '#e2543a', '#f3b06a'), seed=i, gloss=0.6, thin=0.3))
    if not small:
        things.append(dot((0, 0.232, 0), 0.022, '#e0a044', 0.2, 10, (1, 0.5, 1)))
        for i in range(14):
            a, r = i * GOLDEN, 0.017 * math.sqrt((i + 0.5) / 14)
            things.append(shoot([(math.cos(a) * r, 0.235, math.sin(a) * r), (math.cos(a) * r * 1.2, 0.250, math.sin(a) * r * 1.2), (math.cos(a) * r * 1.5, 0.262, math.sin(a) * r * 1.5)], 0.0018, 0.0026, ('#e0a044', '#ffd98a'), 4))
    return things


# ---- Raspberries ----

def raspberry(small):
    """Three together, each built of little drops."""
    things = []
    for j, (x, z, s, lean) in enumerate(((0, 0, 1.0, 0.0),) if small else ((-0.070, 0.0, 1.0, 0.10), (0.066, 0.034, 0.94, -0.12), (0.022, -0.080, 0.90, 0.0))):
        count = 20 if small else 44
        for i in range(count):
            t = (i + 0.5) / count
            y = 0.128 - 0.122 * t
            r = 0.058 * math.sqrt(max(0.02, 1 - (1 - t) ** 2.6 * 0.62)) * (1 - t ** 3.2 * 0.92)
            a = i * GOLDEN
            tone = mix(linear('#c60f3a'), linear('#f0385a'), 0.5 + 0.5 * math.sin(i * 2.7 + j))
            at = (x + (math.cos(a) * r + lean * y) * s, y * s, z + math.sin(a) * r * s)
            things.append(dot(at, (0.0210 if small else 0.0152) * s, lambda p, n, tone=tone: mix(tone, linear('#ffb0b8'), step(0.3, 1.0, n[1]) * 0.35), 0.85, 6 if small else 10, thin=0.6))
        things.append(round_thing(6, 8, lambda t, a: (x + (math.sin(t * math.pi) * 0.050 * math.cos(a) + lean * 0.07) * s, (0.122 - 0.10 * t) * s, z + math.sin(t * math.pi) * 0.050 * math.sin(a) * s), '#8c0a28', 0.4))
        top = (x + lean * 0.13 * s, 0.132 * s, z)
        for i in range(5):
            a = i / 5 * TAU + j
            things.append(blade(0.060, 0.013, top, a, 0.45, 1.1, 0.3, 3 if small else 6, 2, 0.4, tones=('#4f7f3a', '#9fc26a', '#d5e6b0'), seed=i))
        things.append(shoot([top, (top[0], top[1] + 0.022, top[2]), (top[0] * 0.7, top[1] + 0.050, top[2] * 0.7)], 0.0042, 0.0036, ('#7f9a45', '#b5c878'), 4 if small else 6))
    return things


def raspberry_plant():
    things = []
    for i in range(9):  # arching canes
        a, reach, high = i * GOLDEN, 0.30 + 0.05 * (i % 3), 0.98 - 0.09 * (i % 5)
        line = lambda t, a=a, reach=reach, high=high: np.array((math.cos(a) * reach * t ** 1.5, high * (1.28 * t - 0.42 * t ** 3), -math.sin(a) * reach * t ** 1.5))
        things.append(shoot([line(t) for t in (0, 0.35, 0.7, 1.0)], 0.012, 0.005, ('#8a5a3a', '#a8a858'), 5))
        for k in range(7):
            t, h = 0.30 + 0.70 * k / 6, a + k * GOLDEN
            at = line(t)
            for side in (-1, 0, 1):
                things.append(blade(0.150 if side == 0 else 0.118, 0.052, tuple(at), h + side * 0.95, 0.40, 0.95, 0.28, 6, 2, 0.45, 0.13, tones=('#2f6f35', '#6fae4a', '#c8e0a0'), seed=i + k + side))
    return things


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    citrus = ('#1f6428', '#57a338', '#b9dc80')
    glossy = ('#1c5a30', '#3f8f3c', '#a5cf7a')
    for name, item, plant in (
        ('lemon', lemon, lambda: tree(3, 0.215, 0.066, citrus, bloom=('#fff3e2', 12))),
        ('blueberry', blueberry, blueberry_plant),
        ('apple', apple, lambda: tree(5, 0.200, 0.075, ('#28601f', '#68a63a', '#bcd98a'))),
        ('banana', bananas, banana_plant),
        ('pineapple', pineapple, pineapple_plant),
        ('grapes', grapes, grapes_plant),
        ('mango', mango, lambda: tree(9, 0.310, 0.054, glossy, leaves=300, wide=0.54)),
        ('dragonfruit', dragonfruit, dragonfruit_plant),
        ('starfruit', starfruit, lambda: tree(14, 0.195, 0.066, ('#2c6a3a', '#7ab14a', '#d2e694'), wide=0.55, bloom=('#e58ac0', 16))),
        # These share a tree with one above; see `shares` in src/produce.js.
        ('orange', orange, None), ('cherry', cherry, None), ('peach', peach, None), ('pear', pear, None), ('kiwi', kiwi, None), ('pomegranate', pomegranate, None),
        ('coconut', coconut, coconut_plant), ('papaya', papaya, papaya_plant), ('raspberry', raspberry, raspberry_plant),
    ):
        save(name, lambda: item(False), 0.06)
        save(name + '-small', lambda: item(True), 0.06)
        if plant: save(name + '-plant', plant, 0.22, -0.02, 0.85)
