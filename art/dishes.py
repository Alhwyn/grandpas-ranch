"""Models what the factory kettle cooks, the table it is shown on, and the drone that brings it: python dishes.py <folder>.
Name some after `--` to make only those. Pale `-in` pieces are tinted by the game with the colour of what went in."""
import math
import sys

import bpy
import numpy as np
from mathutils import Matrix

from crops import GOLDEN
from kit import TAU, ball, finish, lathe, linear, loft, make, shade, slab, wire, wobble, write
from machines import CREAM, DARK, GOLD, RED, STEEL, TEAL, grained, place, words, worn

PALE = '#ffffff'
CRUST = '#d9973f'


def sized(things, size):
    for thing in things:
        thing.data.transform(Matrix.Diagonal((*size, 1)))
    return things


def cloth(r, y, drop, tone, other, folds=12):
    """A round of checked cloth tied over a lid."""
    n = 72
    rings = []
    for q, h, wave in ((0.02, 0, 0), (0.5, 0.003, 0), (0.93, 0, 0), (1.03, -0.012, 0), (1.03, -0.030, 0), (1.10, -0.030 - drop * 0.5, 0.05), (1.22, -0.030 - drop, 0.10)):
        rings.append([(math.cos(k / n * TAU) * r * q * (1 + wave * math.sin(k / n * TAU * folds)), y + h, math.sin(k / n * TAU) * r * q * (1 + wave * math.sin(k / n * TAU * folds))) for k in range(n)])
    under = [[(x, y_ - 0.004, z) for x, y_, z in ring] for ring in reversed(rings)]
    check = lambda p, n_: linear(tone) if (math.floor(p[0] / 0.022) + math.floor(p[2] / 0.022)) % 2 else linear(other)
    return finish(make('cloth', *loft(rings + under)), check, 0.15, 0.5, 0.3)


def jam():
    glass = lathe([(0.001, 0.012), (0.105, 0.012), (0.118, 0.03), (0.120, 0.10), (0.120, 0.185), (0.105, 0.215), (0.001, 0.216)], 40, lambda p, n: linear(PALE) * (0.86 + 0.24 * wobble(p, 18, 1)), 1.0)
    rest = [lathe([(0.10, 0.0), (0.124, 0.0), (0.124, 0.014), (0.10, 0.014)], 40, '#e6f1f2', 1.0), lathe([(0.088, 0.21), (0.096, 0.212), (0.096, 0.243), (0.001, 0.246)], 32, GOLD, 0.8)]
    rest += [cloth(0.108, 0.252, 0.032, RED, CREAM), wire([(math.cos(a) * 0.112, 0.222, math.sin(a) * 0.112) for a in np.linspace(0, TAU, 40)[:-1]], 0.0055, '#c89a5a', 0.2, 6, True)]
    # The label, wrapped round the front.
    label = make('label', *loft([[(math.sin(a) * r, y, math.cos(a) * r) for r, y in ((0.119, 0.055), (0.1245, 0.055), (0.1245, 0.170), (0.119, 0.170))] for a in np.linspace(-0.72, 0.72, 20)]))
    rest.append(finish(label, '#fff3d8', 0.1, 0.3))
    rest += place(sized([words('JAM', 0.5, (0, 0, 0), RED, 0.012)], (0.15, 0.15, 0.10)), (0, 0.113, 0.1235))
    return {'dish-jam-in': [glass], 'dish-jam': rest}


def juice():
    inside = lathe([(0.001, 0.014), (0.070, 0.014), (0.082, 0.05), (0.095, 0.24), (0.001, 0.242)], 36, lambda p, n: linear(PALE) * (0.80 + 0.30 * min(1, max(0, p[1] / 0.24))), 1.0, grain=0)
    glass = [lathe([(0.001, 0.0), (0.076, 0.0), (0.078, 0.012), (0.001, 0.013)], 36, '#e4f3f5', 1.0), lathe([(0.093, 0.236), (0.099, 0.236), (0.103, 0.292), (0.099, 0.296), (0.094, 0.290)], 40, '#e4f3f5', 1.0)]
    straw = wire([(0.0, 0.05, -0.03), (0.035, 0.33, -0.045), (0.045, 0.40, -0.05), (0.095, 0.44, -0.05), (0.125, 0.455, -0.05)], 0.0095, lambda p, n: linear(RED if int((p[1] + p[0] * 0.6) / 0.022) % 2 else CREAM), 0.5, 10)
    # A slice on the rim, a paper umbrella and two lumps of ice.
    slice_ = place([lathe([(0.001, -0.010), (0.058, -0.010), (0.062, 0), (0.058, 0.010), (0.001, 0.010)], 30, lambda p, n: linear('#f7a63a') if math.hypot(p[0], p[2]) > 0.052 else linear('#ffe39a') if math.hypot(p[0], p[2]) > 0.047 or (math.atan2(p[2], p[0]) / TAU * 8) % 1 < 0.10 else linear('#ffc04a'), 0.8)], (-0.095, 0.305, 0.02), (1.57, 0.3, 0))
    ribs = [[(math.cos(k / 48 * TAU) * r, y - 0.006 * math.cos(k / 48 * TAU * 8) * r / 0.09, math.sin(k / 48 * TAU) * r) for k in range(48)] for r, y in ((0.002, 0.03), (0.05, 0.015), (0.092, -0.012), (0.091, -0.016), (0.05, 0.010), (0.002, 0.025))]
    shade_ = place([finish(make('shade', *loft(ribs)), lambda p, n: linear((TEAL, '#ffd23f')[int((math.atan2(p[2], p[0]) / TAU + 1) * 8) % 2]), 0.2, 0.2, 0.6), wire([(0, 0.035, 0), (0, -0.16, 0)], 0.004, '#c89a5a', 0.2, 6)], (0.045, 0.385, 0.055), (0.5, 0, -0.35))
    ice = [slab((0.045, 0.045, 0.045), at, '#f2fbff', 1.0, 0.008, turn, (2, 2, 2)) for at, turn in (((-0.02, 0.243, 0.035), 0.5), ((0.035, 0.238, -0.005), 1.1))]
    return {'dish-juice-in': [inside], 'dish-juice': glass + [straw] + slice_ + shade_ + ice}


def pie():
    n = 96
    tin = lathe([(0.001, 0.0), (0.125, 0.0), (0.168, 0.052), (0.176, 0.054), (0.176, 0.060), (0.001, 0.058)], 48, worn(STEEL, 1), 0.85)
    baked = lambda p, n_: linear(CRUST) * (0.80 + 0.32 * wobble(p, 16, 3) + 0.16 * max(0, n_[1])) + (0.03, 0.005, 0)
    rim = [[(math.cos(k / n * TAU) * (0.157 + 0.021 * math.cos(a) * (1 + 0.22 * math.sin(k / n * TAU * 22))), 0.068 + 0.021 * math.sin(a) * (1 + 0.35 * math.sin(k / n * TAU * 22 + 0.8)), math.sin(k / n * TAU) * (0.157 + 0.021 * math.cos(a) * (1 + 0.22 * math.sin(k / n * TAU * 22)))) for k in range(n)] for a in np.linspace(0, TAU, 11)]
    things = [tin, finish(make('rim', *loft(rim, False)), baked, 0.45, 0.4)]
    dome = lambda x, z: 0.078 + 0.030 * (1 - (x * x + z * z) / 0.0225)
    for axis in (0, 1):
        for i in range(-2, 3):
            q = i * 0.052
            half = math.sqrt(max(0.0, 0.146 ** 2 - q * q))
            rows = []
            for t in np.linspace(-half, half, 17):
                over = 0.0055 * math.cos((t / 0.052) * math.pi) * (1 if (i + axis) % 2 else -1)
                ring = []
                for a in np.linspace(0, TAU, 9)[:-1]:
                    side, up = q + 0.0165 * math.cos(a), 0.0065 * math.sin(a)
                    x, z = (t, side) if axis else (side, t)
                    ring.append((x, dome(x, z) + over + up, z))
                rows.append(ring)
            things.append(finish(make('strip', *loft(rows)), baked, 0.45, 0.4))
    for k in range(3):
        things.append(ball((math.cos(k * TAU / 3) * 0.030, 0.118, math.sin(k * TAU / 3) * 0.030), 0.024, baked, 0.5, 14, (1.0, 0.42, 1.0)))
    things.append(ball((0, 0.124, 0), 0.014, baked, 0.5, 12))
    inside = [lathe([(0.150, 0.062), (0.146, 0.078), (0.10, 0.092), (0.05, 0.100), (0.001, 0.102)], 48, lambda p, n: linear(PALE) * (0.78 + 0.35 * wobble(p, 26, 2)), 1.0)]
    inside += [ball((math.cos(i * GOLDEN) * 0.032 * math.sqrt(i), 0.092 - 0.0010 * i, math.sin(i * GOLDEN) * 0.032 * math.sqrt(i)), 0.017, lambda p, n: linear(PALE) * (0.92 + 0.15 * wobble(p, 30, 5)), 0.95, 10) for i in range(17)]
    return {'dish-pie-in': inside, 'dish-pie': things}


def popcorn():
    stripe = lambda p, n: linear(RED if int((math.atan2(p[2], p[0]) / TAU + 1) * 10 + 0.25) % 2 else '#fff6e6')
    n = 80
    rings = [[(math.cos(k / n * TAU) * r, y + (0.012 * abs(math.sin(k / n * TAU * 10)) if top else 0), math.sin(k / n * TAU) * r) for k in range(n)] for r, y, top in ((0.095, 0, 0), (0.105, 0.07, 0), (0.118, 0.15, 0), (0.130, 0.235, 1), (0.125, 0.235, 1), (0.112, 0.15, 0), (0.09, 0.01, 0))]
    things = [finish(make('bucket', *loft(rings)), stripe, 0.35, 0.1)]
    rng = np.random.default_rng(3)
    for i in range(46):
        layer = 0 if i < 24 else 1 if i < 38 else 2
        k = (i, i - 24, i - 38)[layer]
        r = (0.026 * math.sqrt(k + 0.4), 0.026 * math.sqrt(k + 0.3), 0.024 * math.sqrt(k + 0.2))[layer]
        at = np.array([math.cos(k * GOLDEN + layer) * r, 0.222 + 0.034 * layer - r * 0.18, math.sin(k * GOLDEN + layer) * r])
        puffs = []
        for j in range(4):
            d = rng.normal(size=3); d /= np.linalg.norm(d)
            puffs.append(ball(tuple(at + d * 0.013), 0.0155 + 0.004 * rng.random(), ('#fff8e2', '#fff1c4', '#ffe9a0')[j % 3], 0.2, 9))
        puffs.append(ball(tuple(at - (0, 0.004, 0)), 0.011, '#e3a22e', 0.4, 7))
        things += puffs
    things += [ball((0.19, 0.012, 0.06), 0.016, '#fff8e2', 0.2, 9), ball((0.202, 0.016, 0.07), 0.013, '#ffeaa0', 0.2, 9)]
    return {'dish-popcorn': things}


def stew():
    glaze = lambda p, n: linear('#fff1d6') if 0.088 < p[1] < 0.102 else linear('#2f7f86') * (0.88 + 0.22 * wobble(p, 9, 2)) if p[1] > 0.02 else linear('#b9703c')
    bowl = lathe([(0.001, 0.0), (0.085, 0.0), (0.092, 0.018), (0.140, 0.055), (0.168, 0.105), (0.172, 0.138), (0.166, 0.144), (0.158, 0.138), (0.152, 0.112), (0.001, 0.110)], 48, glaze, 0.9)
    broth = lathe([(0.157, 0.119), (0.10, 0.122), (0.001, 0.123)], 40, lambda p, n: linear('#d8721f') * (0.85 + 0.3 * wobble(p, 22, 1)), 1.0)
    things = [bowl, broth]
    for i, (x, z, kind) in enumerate(((-0.08, 0.03, 'c'), (0.02, 0.085, 'c'), (0.085, -0.035, 'c'), (-0.03, -0.075, 'c'), (0.055, 0.035, 't'), (-0.075, -0.045, 't'), (-0.025, 0.02, 'p'), (0.03, -0.015, 'p'), (0.09, 0.07, 'k'), (-0.04, 0.095, 'k'), (0.03, -0.10, 'k'), (-0.115, 0.0, 'k'), (0.12, 0.012, 'k'), (0.0, 0.055, 'k'))):
        if kind == 'c':
            things += place([lathe([(0.001, -0.012), (0.030, -0.012), (0.033, 0), (0.030, 0.012), (0.001, 0.012)], 20, lambda p, n: linear('#f08a24') if math.hypot(p[0], p[2]) > 0.013 else linear('#ffb04a'), 0.8)], (x, 0.130, z), (0.35 * math.sin(i * 2), i, 0.3 * math.cos(i)))
        elif kind == 't':
            things.append(ball((x, 0.126, z), 0.030, '#d63a22', 0.95, 14, (1, 0.7, 1)))
        elif kind == 'p':
            things.append(slab((0.042, 0.034, 0.042), (x, 0.130, z), '#f2c45a', 0.6, 0.010, i * 0.8, (2, 2, 2), 0.3, 0.25))
        else:
            things.append(ball((x, 0.128, z), 0.0125, '#ffd84a', 0.8, 9, (1, 0.8, 1)))
    things += place([lathe([(0.001, -0.022), (0.026, -0.018), (0.034, 0.0), (0.028, 0.012), (0.001, 0.006)], 18, '#c08a52', 0.3, grain=0.5), wire([(0.02, 0.0, 0), (0.10, 0.05, 0), (0.21, 0.13, 0)], [0.012, 0.010, 0.013], grained('#c08a52', 2, 0), 0.3, 9)], (0.075, 0.128, -0.075), (0, 0.8, 0))
    for i in range(4):
        things += [ball((0.0 + 0.017 * math.cos(i * 1.57), 0.146, -0.045 + 0.017 * math.sin(i * 1.57)), 0.013, '#5aa03a', 0.4, 8, (1, 0.35, 1))]
    return {'dish-stew': things}


def salad():
    """Fruit piled into half a coconut."""
    husk = lambda p, n: linear('#fff8ea') if math.hypot(p[0], p[2]) < 0.142 and p[1] > 0.02 and n[1] > -0.2 else linear('#7a4a28') * (0.75 + 0.6 * abs(wobble((p[0], p[1] * 0.3, p[2]), 34, 1)))
    things = [lathe([(0.001, 0.0), (0.07, 0.004), (0.125, 0.045), (0.150, 0.10), (0.152, 0.135), (0.145, 0.140), (0.128, 0.134), (0.10, 0.10), (0.001, 0.09)], 44, husk, 0.25, grain=0.9)]
    tones = ['#e8392e', '#ffb52e', '#86c23a', '#5b4bb0', '#ff7a3a', '#f5e04a', '#e0509a']
    for i in range(30):
        r = 0.0225 * math.sqrt(i + 0.5)
        at = (math.cos(i * GOLDEN) * r, 0.128 + 0.060 * (1 - (r / 0.128) ** 2), math.sin(i * GOLDEN) * r)
        tone = tones[i * 3 % 7]
        if i % 4 == 1:
            things.append(slab((0.036, 0.036, 0.036), at, tone, 0.9, 0.009, i, (1, 1, 1), 0, i * 0.7))
        else:
            things.append(ball(at, 0.0225 if i % 3 else 0.026, tone, 0.95, 12))
    star = [[(math.sin(k / 10 * TAU) * (0.050 if k % 2 == 0 else 0.026) * q, math.cos(k / 10 * TAU) * (0.050 if k % 2 == 0 else 0.026) * q, z) for k in range(10)] for q, z in ((0.05, 0.010), (0.9, 0.010), (1, 0), (0.9, -0.010), (0.05, -0.010))]
    things += place([finish(make('star', *loft(star)), lambda p, n: linear('#ffe257') if math.hypot(p[0], p[1]) > 0.014 else linear('#fff5b8'), 0.9)], (0.035, 0.232, 0.025), (-0.35, 0.3, 0.2))
    for k in range(2):
        things += place([ball((0, 0, 0), 0.034, '#4f9a35', 0.4, 12, (1, 0.2, 0.5))], (-0.055 + k * 0.03, 0.212, -0.015 - k * 0.03), (0, 0.6 + k * 1.5, 0.5))
    things += [wire([(-0.07, 0.14, 0.06), (-0.125, 0.33, 0.10)], 0.005, '#c89a5a', 0.2, 6), ball((-0.127, 0.338, 0.102), 0.016, RED, 0.9, 12)]
    return {'dish-salad': things}


def cake():
    """Three tiers, gold running down the sides, and a star on top."""
    things = [lathe([(0.001, 0.0), (0.09, 0.0), (0.05, 0.02), (0.035, 0.06), (0.05, 0.085), (0.22, 0.095), (0.225, 0.105), (0.22, 0.112), (0.001, 0.112)], 48, worn(GOLD, 2), 0.95)]
    y = 0.112
    for tier, (r, h, tone) in enumerate(((0.185, 0.105, '#fff2e4'), (0.132, 0.095, '#f7b7c4'), (0.082, 0.085, '#fff2e4'))):
        things.append(lathe([(0.001, y), (r, y), *[(r + 0.004, y + 0.01 + (h - 0.022) * t) for t in np.linspace(0, 1, 9)], (r - 0.008, y + h), (0.001, y + h)], 48, tone, 0.45, grain=0.1))
        n = 120
        drip = lambda a: 0.022 + 0.026 * (0.5 + 0.5 * math.sin(a * (9 - tier * 2) + tier)) * (0.6 + 0.4 * math.sin(a * 3 + tier * 2))
        rings = [[(math.cos(a) * (r + o), y + h + e - (drip(a) if low else 0), math.sin(a) * (r + o)) for a in (k / n * TAU for k in range(n))] for o, e, low in ((0.002, -0.004, 1), (0.012, -0.001, 1), (0.013, 0.006, 1), (0.011, -0.004, 0), (0.0, 0.008, 0), (-r + 0.001, 0.009, 0))]
        things.append(finish(make('drip', *loft(rings)), GOLD, 1.0))
        count = (18, 13, 8)[tier]
        for k in range(count):
            a = k / count * TAU
            things.append(ball((math.cos(a) * (r + 0.008), y + 0.010, math.sin(a) * (r + 0.008)), 0.0145, ('#e8392e', '#fff8ee')[k % 2], 0.8, 10))
        y += h + 0.008
        if tier < 2:
            edge = (0.158, 0.107)[tier]
            for k in range((9, 7)[tier]):
                a = k / (9, 7)[tier] * TAU + tier
                things.append(ball((math.cos(a) * edge, y + 0.012, math.sin(a) * edge), 0.018, ('#d8302a', '#4d57b8', '#ffb52e')[k % 3], 0.95, 12))
    star = [[(math.sin(k / 10 * TAU) * (0.075 if k % 2 == 0 else 0.034) * q, math.cos(k / 10 * TAU) * (0.075 if k % 2 == 0 else 0.034) * q, z) for k in range(10)] for q, z in ((0.05, 0.022), (0.55, 0.016), (1, 0), (0.55, -0.016), (0.05, -0.022))]
    things += place([finish(make('star', *loft(star)), GOLD, 1.0)], (0, y + 0.075, 0), (0, 0.2, 0))
    for k in range(5):
        a = k / 5 * TAU + 0.3
        x, z = math.cos(a) * 0.058, math.sin(a) * 0.058
        things += [wire([(x, y - 0.004, z), (x, y + 0.055, z)], 0.006, lambda p, n: linear(TEAL if int(p[1] / 0.011) % 2 else CREAM), 0.5, 8), ball((x, y + 0.068, z), 0.0085, '#ffcf4a', 1.0, 9, (1, 1.6, 1))]
    return {'dish-cake': things}


def table():
    """A round table with two tiers, for up to eight dishes."""
    cloth_ = []
    n = 120
    for r, y, w in ((0.02, 0.80, 0), (0.60, 0.80, 0), (0.655, 0.795, 0), (0.672, 0.775, 0.0), (0.685, 0.60, 0.02), (0.693, 0.515, 0.027), (0.6935, 0.510, 0.0275), (0.70, 0.42, 0.035)):
        cloth_.append([(math.cos(k / n * TAU) * r * (1 + w * math.sin(k / n * TAU * 14)), y + (0.018 * math.cos(k / n * TAU * 14) if y < 0.5 else 0), math.sin(k / n * TAU) * r * (1 + w * math.sin(k / n * TAU * 14))) for k in range(n)])
    under = [[(x * 0.985, y - 0.008, z * 0.985) for x, y, z in ring] for ring in reversed(cloth_)]
    fabric = lambda p, n_: linear(CREAM) if p[1] > 0.785 else linear(TEAL if p[1] > 0.5125 else GOLD)
    things = [finish(make('cloth', *loft(cloth_ + under)), fabric, 0.12, 0.5, 0.1)]
    things.append(lathe([(0.001, 0.0), (0.27, 0.0), (0.28, 0.04), (0.10, 0.09), (0.07, 0.40), (0.07, 0.76), (0.001, 0.77)], 28, grained('#8a5a34', 1), 0.35, grain=0.5))
    things.append(lathe([(0.001, 0.80), (0.12, 0.80), (0.05, 0.83), (0.035, 1.02), (0.05, 1.10), (0.001, 1.10)], 28, worn(GOLD, 3), 0.9))
    things.append(lathe([(0.001, 1.10), (0.30, 1.10), (0.315, 1.115), (0.315, 1.13), (0.30, 1.125), (0.001, 1.125)], 44, '#fff6e6', 0.9))
    return {'dish-table': things}


def drone():
    """Four quiet rotors, one eye and a claw. It faces +z."""
    white = '#f3f1ea'
    shell = lathe([(0.001, -0.115), (0.09, -0.11), (0.18, -0.065), (0.21, 0.0), (0.18, 0.07), (0.09, 0.115), (0.001, 0.122)], 44, lambda p, n: linear(white) if abs(p[1] + 0.012) > 0.020 else linear(TEAL), 0.95)
    things = [shell, lathe([(0.06, 0.112), (0.075, 0.112), (0.06, 0.135), (0.001, 0.14)], 24, GOLD, 0.9)]
    face = place(sized([lathe([(0.001, 0.0), (0.085, 0.0), (0.092, 0.012), (0.080, 0.030), (0.001, 0.045)], 32, '#1d2530', 1.0)], (1.35, 1, 0.9)), (0, 0.005, 0.158), (1.45, 0, 0))
    things += face
    for a in (TAU / 8 + k * TAU / 4 for k in range(4)):
        x, z = math.cos(a), math.sin(a)
        things.append(wire([(x * 0.15, 0.03, z * 0.15), (x * 0.26, 0.055, z * 0.26), (x * 0.36, 0.06, z * 0.36)], [0.030, 0.020, 0.018], TEAL, 0.8, 12))
        things.append(lathe([(0.001, 0.02), (0.030, 0.025), (0.034, 0.06), (0.024, 0.10), (0.001, 0.105)], 18, DARK, 0.8, (x * 0.36, 0, z * 0.36)))
        things.append(wire([(x * 0.36 + math.cos(b) * 0.155, 0.085, z * 0.36 + math.sin(b) * 0.155) for b in np.linspace(0, TAU, 37)[:-1]], 0.012, white, 0.9, 8, True))
    for s in (-1, 1):
        things.append(wire([(s * 0.05, -0.10, 0), (s * 0.13, -0.17, 0), (s * 0.12, -0.25, 0), (s * 0.07, -0.29, 0)], 0.012, STEEL, 0.9, 8))
    eyes = [place(sized([lathe([(0.001, 0), (0.020, 0), (0.017, 0.007), (0.001, 0.009)], 18, '#8df3ff', 1.0)], (1, 1, 1.35)), (s * 0.040, 0.012, 0.197), (1.45, 0, 0)) for s in (-1, 1)]
    things += eyes[0] + eyes[1]
    things += [wire([(0, 0.13, 0), (0.0, 0.20, -0.02)], 0.005, DARK, 0.6, 6), ball((0, 0.21, -0.022), 0.017, RED, 0.95, 12)]
    spin = [slab((0.27, 0.004, 0.026), (0, 0, 0), '#cfd8dc', 0.9, 0.001, k * math.pi / 2) for k in range(2)]
    return {'drone': things, 'drone-rotor': spin}


SETS = {'jam': (jam, 0.08), 'juice': (juice, 0.06), 'pie': (pie, 0.05), 'popcorn': (popcorn, 0.05), 'stew': (stew, 0.06), 'salad': (salad, 0.06), 'cake': (cake, 0.04), 'table': (table, 0.4), 'drone': (drone, 0.12)}

if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder, chosen = sys.argv[1], sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else SETS
    for key in chosen:
        build, reach = SETS[key]
        pieces = build()
        shade([thing for things in pieces.values() for thing in things], reach, None, 0.8)
        for name, things in pieces.items():
            write(folder, name, things, 0.15 if name not in ('drone-rotor',) else None)
