"""Models grandpa's presents: the welcome crate, the golden scarecrow inside it and the daily parcel: python gifts.py <folder>.
Name some after `--` to make only those. Everything faces +z."""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

from crops import blade, dot, save
from kit import TAU, ball, blend, egg, finish, lathe, linear, make, loft, mix, slab, step, surface, wire, wobble
from machines import BRASS, brick, grained, place, words

GOLD, PALE, DEEP, RED, CREAM, DARK, WOOD = '#f0b429', '#ffdf80', '#b9760f', '#c8321f', '#fff1d2', '#2b2422', '#a8703f'


def gilt(seed=0, low=DEEP, high=PALE):
    """Gold leaf over straw and cloth: deep in the folds, pale where it is rubbed."""
    a, b, c = linear(low), linear(GOLD), linear(high)

    def color(p, n):
        t = 0.52 + 0.30 * wobble(p, 7, seed) + 0.16 * wobble(p, 34, seed + 2) + 0.20 * n[1]
        return mix(a, b, t * 2) if t < 0.5 else mix(b, c, min(1, t * 2 - 1))
    return color


def straw(at, along, count, length, spread, seed=0):
    """A bundle of stalks pushed out of a sleeve, a leg or a collar."""
    rng = np.random.default_rng(seed)
    along = Vector(along).normalized()
    side = along.cross(Vector((0.3, 0.2, 1))).normalized()
    other = along.cross(side)
    things = []
    for i in range(count):
        a, r = rng.uniform(0, TAU), math.sqrt(rng.uniform(0.02, 1))
        out = (side * math.cos(a) + other * math.sin(a)) * r
        far = length * rng.uniform(0.7, 1.15)
        start = Vector(at) + out * 0.045
        end = start + along * far + out * spread * far + Vector((0, -0.12 * far, 0))
        middle = start.lerp(end, 0.5) + Vector((0, 0.03 * far, 0))
        things.append(wire([start, middle, end], [0.0085, 0.0075, 0.004], gilt(i + seed, '#c98a1c', '#ffeaa0'), 0.6, 4))
    return things


def patch(at, size, tone, turn=(0, 0, 0)):
    w, h = size
    things = [slab((w, h, 0.012), (0, 0, 0), grained(tone, 3), 0.35, 0.004, cuts=(3, 3, 1), grain=0.5)]
    for i in range(4):
        for s in (-1, 1):
            things.append(slab((0.007, 0.030, 0.007), (-w * 0.36 + i * w * 0.24, s * h * 0.5, 0.006), CREAM, 0.3, 0.002))
            things.append(slab((0.030, 0.007, 0.007), (s * w * 0.5, -h * 0.36 + i * h * 0.24, 0.006), CREAM, 0.3, 0.002))
    return place(things, at, turn)


def scarecrow():
    things = [wire([(0, -0.05, -0.03), (0.01, 0.9, -0.03), (0, 1.75, -0.03)], [0.045, 0.040, 0.036], grained(WOOD, 1, 1), 0.3, 9),
              wire([(-0.86, 1.36, -0.02), (0, 1.40, -0.03), (0.86, 1.37, -0.02)], [0.030, 0.036, 0.030], grained(WOOD, 4), 0.3, 9)]
    coat = blend(0.10, egg((0, 1.12, 0), (0.235, 0.34, 0.165)), egg((0, 0.88, 0), (0.27, 0.20, 0.185)))
    for s in (-1, 1):
        coat = blend(0.07, coat, *[egg((s * (0.22 + 0.105 * k), 1.365 - 0.006 * k, 0), (0.105, 0.100 + 0.007 * k, 0.090 + 0.007 * k)) for k in range(5)])
        coat = blend(0.05, coat, *[egg((s * (0.115 + 0.012 * k), 0.72 - 0.10 * k, 0.005), (0.105, 0.115, 0.105)) for k in range(4)])
    folds = lambda p: 0.010 * np.sin(p[..., 1] * 44 + p[..., 0] * 9) * np.cos(p[..., 0] * 7)
    things.append(finish(surface('coat', lambda p: coat(p) + folds(p), (-0.86, 0.25, -0.30), (0.86, 1.60, 0.30), 0.020, 9000), gilt(1), 0.75, 0.35))
    for s in (-1, 1):
        things += straw((s * 0.70, 1.345, 0), (s, -0.10, 0.05), 20, 0.24, 0.55, 5 + s)
        things += straw((s * 0.15, 0.36, 0), (s * 0.10, -1, 0.05), 15, 0.19, 0.50, 11 + s)
        cuff = [Vector((s * 0.665, 1.345 + math.cos(k / 20 * TAU) * 0.108, math.sin(k / 20 * TAU) * 0.102)) for k in range(20)]
        things.append(wire(cuff, 0.016, RED, 0.5, 6, True))
        things.append(wire([(s * 0.125, 1.36, 0.150), (s * 0.150, 1.18, 0.175), (s * 0.135, 0.92, 0.195)], 0.026, grained('#3c8a90', 3, 1), 0.4, 8))
        things.append(ball((s * 0.135, 0.915, 0.215), 0.030, CREAM, 0.7, 12, (1, 1, 0.5)))
    belt = [(math.cos(k / 28 * TAU) * 0.262, 0.86 + 0.008 * math.sin(k), math.sin(k / 28 * TAU) * 0.186) for k in range(28)]
    things.append(wire(belt, 0.017, grained('#8a5a2a', 2), 0.3, 7, True))
    things += [wire([(0.02, 0.86, 0.19), (x, 0.79, 0.215), (x * 1.5, 0.71, 0.212)], [0.015, 0.013, 0.010], grained('#8a5a2a', 5), 0.3, 6) for x in (-0.035, 0.075)]
    things += patch((0.03, 1.07, 0.172), (0.13, 0.12), RED, (-0.05, 0, 0.12))
    things += patch((-0.135, 0.56, 0.110), (0.10, 0.11), '#3c8a90', (0.05, -0.15, -0.10))
    head = blend(0.05, egg((0, 1.735, 0.015), (0.180, 0.185, 0.170)), egg((0, 1.575, 0.01), (0.085, 0.075, 0.080)))
    things.append(finish(surface('head', head, (-0.25, 1.45, -0.22), (0.25, 1.98, 0.24), 0.018, 4200), gilt(4, '#d0922a', '#ffe9a6'), 0.65, 0.4))
    neck = [(math.cos(k / 24 * TAU) * 0.092, 1.545, 0.01 + math.sin(k / 24 * TAU) * 0.088) for k in range(24)]
    things.append(wire(neck, 0.020, RED, 0.5, 7, True))
    things += place([slab((0.13, 0.085, 0.030), (s * 0.085, 0, 0), RED, 0.5, 0.012, cuts=(3, 2, 1), turn=0) for s in (-1, 1)] + [ball((0, 0, 0.014), 0.036, '#e0523a', 0.6, 12)], (0, 1.525, 0.125))
    for s in (-1, 1):
        things.append(ball((s * 0.066, 1.765, 0.170), 0.029, DARK, 0.95, 16, (1, 1.12, 0.55)))
        things.append(ball((s * 0.066 + 0.009, 1.778, 0.186), 0.008, '#ffffff', 1.0, 8))
        things.append(ball((s * 0.112, 1.700, 0.148), 0.032, '#e8743a', 0.3, 12, (1, 0.8, 0.35)))
        things.append(wire([(s * 0.040, 1.822, 0.172), (s * 0.070, 1.834, 0.166), (s * 0.100, 1.820, 0.150)], 0.0065, '#6a3d12', 0.3, 5))
    things.append(lathe([(0.030, 0), (0.026, 0.03), (0.016, 0.075), (0.001, 0.115)], 12, lambda p, n: linear('#e8702a') * (0.9 + 0.15 * wobble(p, 40, 1)), 0.5))
    place(things[-1:], (0, 1.722, 0.180), (math.pi / 2, 0, 0))
    smile = [(-0.082 + 0.0205 * k, 1.660 - 0.034 * math.sin(k / 8 * math.pi), 0.166 + 0.014 * math.sin(k / 8 * math.pi)) for k in range(9)]
    things.append(wire(smile, 0.0065, '#6a3d12', 0.3, 5))
    things += [wire([(x, y - 0.014, z + 0.004), (x, y + 0.014, z + 0.004)], 0.0050, '#6a3d12', 0.3, 4) for x, y, z in smile[1:-1:2]]
    hair = [((math.cos(a) * 0.155, 1.835, 0.01 + math.sin(a) * 0.145), (math.cos(a), -0.55, math.sin(a))) for a in np.linspace(0, TAU, 14, endpoint=False) if math.sin(a) < 0.55]
    for i, (at, out) in enumerate(hair):
        things += straw(at, out, 4, 0.14, 0.45, 30 + i)
    brim = lambda p: Vector((p[0], p[1] - 0.055 * (p[0] / 0.34) ** 2 + 0.016 * math.sin(math.atan2(p[2], p[0]) * 3 + 1), p[2]))
    hat = lathe([(0.001, 0.200), (0.070, 0.196), (0.115, 0.165), (0.145, 0.085), (0.158, 0.010), (0.200, -0.006), (0.290, -0.004), (0.345, 0.004), (0.348, -0.008), (0.290, -0.020), (0.170, -0.022), (0.001, -0.022)], 40,
                lambda p, n: mix(linear('#c98a1c'), linear('#ffe08a'), 0.5 + 0.35 * math.sin(math.hypot(p[0], p[2]) * 190 + p[1] * 190) + 0.25 * wobble(p, 20, 6)), 0.6, (0, 0, 0), 0.5, brim)
    band = wire([(math.cos(k / 28 * TAU) * 0.160, 0.030, math.sin(k / 28 * TAU) * 0.160) for k in range(28)], 0.021, RED, 0.5, 7, True)
    flower = [dot((0.105 + math.cos(k / 7 * TAU) * 0.034, 0.045 + math.sin(k / 7 * TAU) * 0.034, 0.142), 0.021, CREAM, 0.5, 8, (1, 1, 0.45)) for k in range(7)] + [ball((0.105, 0.045, 0.150), 0.019, GOLD, 0.6, 10)]
    things += place([hat, band, *flower], (0, 1.875, 0.0), (-0.10, 0, 0.09))
    bird = [ball((0, 0.055, 0), 0.058, '#2f6f9a', 0.5, 16, (0.85, 0.9, 1.15)), ball((0, 0.118, 0.040), 0.040, '#2f6f9a', 0.5, 14), ball((0, 0.045, 0.028), 0.046, '#f08a3a', 0.4, 14, (0.8, 0.85, 1)),
            lathe([(0.011, 0), (0.001, 0.034)], 7, '#f2b632', 0.6)]
    place(bird[-1:], (0, 0.115, 0.074), (math.pi / 2, 0, 0))
    bird += [ball((s * 0.022, 0.130, 0.068), 0.0065, DARK, 1.0, 8) for s in (-1, 1)] + [slab((0.034, 0.010, 0.095), (0, 0.062, -0.090), '#245a80', 0.4, 0.004, tilt=0.35)]
    bird += [ball((s * 0.046, 0.062, -0.012), 0.040, '#245a80', 0.4, 12, (0.32, 0.72, 1.2)) for s in (-1, 1)]
    things += place(bird, (-0.47, 1.462, 0.0), (0, 0.5, 0))
    return things


W, H, D = 1.02, 0.74, 0.80


def crate():
    things = [slab((W - 0.06, 0.05, D - 0.06), (0, 0.05, 0), grained(WOOD, 1), 0.3, 0.008, cuts=(6, 1, 4), grain=0.6)]
    for k in range(4):
        y = 0.115 + k * 0.170
        for s in (-1, 1):
            things.append(slab((W, 0.155, 0.034), (0, y, s * D / 2), grained(('#c08a50', '#b57c42', '#c9945a', '#ae763e')[k], k + s), 0.3, 0.010, cuts=(9, 2, 1), grain=0.6))
            things.append(slab((0.034, 0.155, D), (s * W / 2, y, 0), grained(('#b57c42', '#c08a50', '#ae763e', '#c9945a')[k], k + 5 * s, 2), 0.3, 0.010, cuts=(1, 2, 7), grain=0.6))
    for x in (-1, 1):
        for z in (-1, 1):
            things.append(slab((0.085, H + 0.02, 0.085), (x * W / 2, H / 2 + 0.01, z * D / 2), grained('#8f5b32', x + z, 1), 0.3, 0.014, cuts=(1, 6, 1), grain=0.5))
            for y in (0.12, 0.66):
                things.append(slab((0.115, 0.075, 0.115), (x * W / 2, y, z * D / 2), BRASS, 0.95, 0.010))
                things.append(ball((x * W / 2, y, z * (D / 2 + 0.060)), 0.012, PALE, 0.9, 8, (1, 1, 0.5)))
    for s in (-1, 1):
        things.append(slab((0.135, H, 0.020), (0, H / 2, s * (D / 2 + 0.024)), grained(RED, 3, 1), 0.65, 0.006, cuts=(2, 6, 1)))
        things.append(slab((0.020, H, 0.135), (s * (W / 2 + 0.024), H / 2, 0), grained(RED, 4, 1), 0.65, 0.006, cuts=(1, 6, 2)))
    rng = np.random.default_rng(4)
    for i in range(110):
        x, z, a = rng.uniform(-0.42, 0.42), rng.uniform(-0.31, 0.31), rng.uniform(0, TAU)
        r, y = rng.uniform(0.07, 0.15), 0.56 + rng.uniform(0, 0.10)
        things.append(wire([(x - math.cos(a) * r, y, z - math.sin(a) * r), (x, y + 0.05, z), (x + math.cos(a) * r, y - 0.01, z + math.sin(a) * r)], 0.0085, gilt(i, '#c99a3c', '#fff0b0'), 0.4, 4))
    things.append(slab((0.88, 0.03, 0.66), (0, 0.55, 0), '#b98a34', 0.2, 0.0, cuts=(5, 1, 4)))
    tag = [slab((0.27, 0.17, 0.012), (0, 0, 0), grained(CREAM, 1), 0.3, 0.004, cuts=(4, 3, 1)), words('FOR YOU', 0.052, (0.01, -0.005, 0.008), '#7a2c1c', 0.003), dot((-0.112, 0.055, 0.008), 0.011, DARK, 0.5, 8, (1, 1, 0.4))]
    things += place(tag, (0.265, 0.46, D / 2 + 0.034), (0, 0, -0.10))
    things.append(wire([(0.05, 0.70, D / 2 + 0.036), (0.10, 0.60, D / 2 + 0.050), (0.152, 0.525, D / 2 + 0.044)], 0.0055, CREAM, 0.3, 5))
    return things


def bow(size, tone):
    """Two loops, two tails and a knot, tied at the origin."""
    things = []
    for s in (-1, 1):
        for turn, lift in ((0.0, 1.0), (0.75, 0.75)):
            rings = []
            for i in range(17):
                t = i / 16 * TAU
                x, y = s * size * (0.5 - 0.5 * math.cos(t)) * 1.05, size * 0.44 * lift * math.sin(t) * math.sin(t / 2) ** 0.6 + size * 0.10
                wide = size * (0.13 + 0.17 * math.sin(t / 2))
                rings.append([(x, y, -wide), (x, y + 0.006, 0), (x, y, wide), (x, y - 0.012, wide), (x, y - 0.006, 0), (x, y - 0.012, -wide)])
            loop = finish(make('loop', *loft(rings, False)), tone, 0.7)
            things += place([loop], turn=(0, turn, 0))
        tail = []
        for i in range(9):
            t = i / 8
            x, y, wide = s * size * 1.15 * t, size * (0.10 - 0.16 * t + 0.09 * math.sin(t * 6)), size * (0.10 + 0.10 * t)
            tail.append([(x, y, -wide), (x + s * 0.03 * t, y + 0.004, 0), (x, y, wide), (x, y - 0.010, wide), (x + s * 0.03 * t, y - 0.006, 0), (x, y - 0.010, -wide)])
        things += place([finish(make('tail', *loft(tail)), tone, 0.7)], turn=(0, 0.65 * s, 0))
    things.append(ball((0, size * 0.13, 0), size * 0.20, tone, 0.75, 16, (1, 0.8, 1)))
    return things


def lid():
    """The crate's lid with its bow, hinged at the origin along the back edge."""
    things = []
    for k in range(4):
        things.append(slab((W + 0.10, 0.045, 0.205), (0, 0.035, 0.115 + k * 0.215), grained(('#c9945a', '#b57c42', '#c08a50', '#ae763e')[k], k + 9), 0.3, 0.010, cuts=(9, 1, 2), grain=0.6))
    things += [slab((0.085, 0.035, D + 0.06), (s * 0.40, 0.072, D / 2 + 0.03), grained('#8f5b32', s, 2), 0.3, 0.010, cuts=(1, 1, 7), grain=0.5) for s in (-1, 1)]
    things += [slab((0.135, 0.016, D + 0.10), (0, 0.066, D / 2 + 0.03), grained(RED, 5, 2), 0.65, 0.005, cuts=(2, 1, 7)), slab((W + 0.12, 0.016, 0.135), (0, 0.098, D / 2 + 0.03), grained(RED, 6), 0.65, 0.005, cuts=(9, 1, 2))]
    things += place(bow(0.34, grained(RED, 7)), (0, 0.105, D / 2 + 0.03), (0, 0.35, 0))
    return things


def parcel():
    """Brown paper, string and a sprig from the garden."""
    paper = lambda p, n: linear('#c79a62') * (0.86 + 0.16 * wobble(p, 9, 1) + 0.08 * wobble(p, 60, 2))
    box = brick((0, 0.135, 0), (0.215, 0.135, 0.165), 0.022)
    crumple = lambda p: 0.0035 * np.sin(p[..., 0] * 31 + p[..., 1] * 23) * np.sin(p[..., 2] * 37 - p[..., 1] * 11)
    things = [finish(surface('paper', lambda p: box(p) + crumple(p), (-0.27, -0.03, -0.21), (0.27, 0.32, 0.21), 0.013, 3600), paper, 0.22, 0.5)]
    things += [slab((0.150, 0.006, 0.340), (0.0, 0.272, 0), lambda p, n: paper(p, n) * 1.08, 0.2, 0.002, cuts=(3, 1, 5), turn=0.02)]
    twine = grained(RED, 2)
    for x0, z0, x1, z1 in ((0, 1, 0, -1), (1, 0, -1, 0)):
        a, b = (0.223, 0.173)
        loop = [(x0 * a, 0.004, z0 * b), (x0 * a, 0.14, z0 * (b + 0.002)), (x0 * a * 0.97, 0.276, z0 * b * 0.96), (0, 0.282, 0), (x1 * a * 0.97, 0.276, z1 * b * 0.96), (x1 * a, 0.14, z1 * (b + 0.002)), (x1 * a, 0.004, z1 * b)]
        things.append(wire(loop, 0.0085, twine, 0.5, 6))
    things += place(bow(0.125, twine), (0, 0.275, 0), (0, 0.5, 0))
    for i in range(5):
        things.append(blade(0.13 - 0.012 * i, 0.026, (0.055 + 0.018 * i, 0.286, -0.050 + 0.010 * i), 0.5 + 0.55 * (i % 2 * 2 - 1), 0.35, 0.5, 0.3, 6, 3, 0.5, seed=i))
    things += place([slab((0.115, 0.075, 0.008), (0, 0, 0), grained(CREAM, 1), 0.3, 0.003, cuts=(3, 2, 1)), words('FOR YOU', 0.022, (0.004, -0.002, 0.005), '#7a2c1c', 0.0015)], (0.10, 0.165, 0.176), (0, 0, -0.14))
    return things


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    save('scarecrow', scarecrow, 0.22, 0.0, 0.9)
    save('gift-crate', crate, 0.25, 0.0, 0.95)
    save('gift-lid', lid, 0.15)
    save('gift-parcel', parcel, 0.12, 0.0, 0.9)
