"""Models the roadside stand and what it grows into: python stand.py <folder>.
Name some after `--` to make only those. People come to its front, +z."""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

from barn import boards, sign
from crops import GOLDEN, blade, dot, save, shoot
from kit import TAU, ball, finish, lathe, linear, loft, make, mix, slab, wire, wobble
from machines import CREAM, DARK, GOLD, RED, STEEL, TEAL, WOOD, awning, grained, place, words, worn

CRATES = [-1.96 + i * 0.56 for i in range(8)]


def lantern(at, r=0.075):
    x, y, z = at
    return [wire([(x, y + 0.26, z), (x, y + 0.12, z)], 0.008, DARK, 0.4, 5), lathe([(0.001, y + 0.13), (r * 0.5, y + 0.115), (r, y + 0.075), (r * 0.75, y + 0.07), (r * 0.75, y - 0.055), (r, y - 0.06), (r, y - 0.085), (0.001, y - 0.09)], 16, lambda p, n: linear('#ffdf9a') if y - 0.055 < p[1] < y + 0.07 else linear('#3a3230'), 0.8, (x, 0, z))]


def pot(at, tone, blooms, seed):
    x, y, z = at
    things = [lathe([(0.001, 0), (0.17, 0), (0.22, 0.27), (0.25, 0.28), (0.25, 0.35), (0.215, 0.35), (0.20, 0.30), (0.001, 0.305)], 26, lambda p, n: linear('#4a2c1a') if n[1] > 0.6 and math.hypot(p[0] - x, p[2] - z) < 0.2 and p[1] < y + 0.32 else linear(tone) * (0.88 + 0.22 * wobble(p, 11, seed)), 0.25, at, 0.5)]
    for i in range(16):
        a = i * GOLDEN + seed
        things.append(blade(0.30 - 0.006 * i, 0.075, (x + math.cos(a) * 0.05, y + 0.30 + 0.012 * i, z - math.sin(a) * 0.05), a, 0.9, 1.1, 0.3, 7, 4, 0.5, seed=i))
    for i in range(9):
        a = i * GOLDEN + 1 + seed
        r = 0.07 + 0.018 * i
        top = (x + math.cos(a) * r, y + 0.56 + 0.05 * math.sin(i * 2.1) - r * 0.35, z + math.sin(a) * r)
        things.append(shoot([(x, y + 0.3, z), (x + math.cos(a) * r * 0.5, y + 0.45, z + math.sin(a) * r * 0.5), top], 0.007, 0.005))
        for k in range(6):
            b = k / 6 * TAU
            things.append(dot((top[0] + math.cos(b) * 0.040, top[1] + 0.006, top[2] + math.sin(b) * 0.040), 0.028, blooms[i % len(blooms)], 0.4, 7, (1, 0.45, 1), 0.6))
        things.append(dot((top[0], top[1] + 0.014, top[2]), 0.019, '#ffd23f', 0.4, 7))
    return things


def tray(x, y, z):
    """A shallow wooden crate, open on top."""
    return [((0.50, 0.03, 0.60), (x, y, z), '#a8703f')] + [((0.50, 0.075, 0.022), (x, y + 0.05 + k * 0.085, z + s * 0.300), '#c98f52') for s in (-1, 1) for k in range(2)] + [((0.022, 0.075, 0.60), (x + s * 0.245, y + 0.05 + k * 0.085, z), '#bd8347') for s in (-1, 1) for k in range(2)]


def stand():
    wood = [((0.15, 2.52, 0.15), (x, 1.26, 1.10), '#9a653a') for x in (-2.55, 2.55)] + [((0.15, 2.95, 0.15), (x, 1.47, -1.05), '#9a653a') for x in (-2.55, 0, 2.55)]
    wood += [((5.25, 0.12, 0.12), (0, y, z), '#9a653a') for y, z in ((2.48, 1.10), (2.88, -1.05))] + [((0.10, 0.10, 2.2), (x, 2.68, 0.02), '#9a653a', Matrix.Rotation(0.185, 4, 'X')) for x in (-2.55, -0.85, 0.85, 2.55)]
    # The counter: a thick top on painted boards.
    wood += [((5.30, 0.055, 0.235), (0, 1.005, 0.62 + d), '#c08a52') for d in (-0.36, -0.12, 0.12, 0.36)]
    front = [((0.262, 0.86, 0.045), (-2.36 + i * 0.262, 0.52, 1.02), CREAM if i % 2 else TEAL) for i in range(19)]
    front += [((5.0, 0.11, 0.07), (0, y, 1.045), '#fff1d2') for y in (0.13, 0.93)]
    wood += [((0.05, 0.86, 0.80), (s * 2.42, 0.52, 0.62), '#a8703f') for s in (-1, 1)] + [((4.8, 0.05, 0.75), (0, 0.42, 0.60), '#a8703f')]
    for x in CRATES:
        wood += tray(x, 1.045, 0.62)
    # Behind: a shelf of jars, a stool and sacks.
    wood += [((4.9, 0.05, 0.30), (0, y, -1.02), '#b57f48') for y in (0.95, 1.55)] + [((0.27, 1.9, 0.035), (-2.36 + i * 0.278, 1.05, -1.15), '#8a5a34') for i in range(18)]
    things = [boards(wood, 0.25, 0.7, 0.16), boards(front, 0.45, 0.4, 0.08)]
    things += awning(5.75, 2.75, 3.03, -1.22, 13, (RED, CREAM), 0.40)
    jam = ('#d8342c', '#f0902c', '#7a2a6a', '#e8b83a', '#8fae3c')
    for i in range(15):
        y = 0.975 if i % 2 else 1.575
        x = -2.2 + i * 0.31
        things.append(lathe([(0.001, 0), (0.070, 0), (0.078, 0.02), (0.078, 0.15), (0.060, 0.175), (0.001, 0.176)], 16, jam[i * 3 % 5], 1.0, (x, y, -1.0)))
        things.append(lathe([(0.066, 0.165), (0.072, 0.17), (0.070, 0.205), (0.001, 0.212)], 16, (CREAM, GOLD, RED)[i % 3], 0.4, (x, y, -1.0)))
    # A chalkboard, pots of flowers and lanterns under the awning.
    board = [slab((0.72, 0.95, 0.03), (0, 0, 0), lambda p, n: linear('#2f3a36') * (0.95 + 0.25 * wobble(p, 6, 2)), 0.1, 0.0, cuts=(5, 6, 1)), boards([((0.06, 1.02, 0.05), (s * 0.37, 0, 0.005), '#b9834a') for s in (-1, 1)] + [((0.80, 0.06, 0.05), (0, s * 0.49, 0.005), '#b9834a') for s in (-1, 1)], 0.3, 0.6)]
    board += [words('FRESH', 0.19, (0, 0.27, 0.02), '#fff6e2', 0.003), words('TODAY', 0.19, (0, 0.07, 0.02), '#ffd76a', 0.003)]
    board += [wire([(-0.16, -0.18, 0.022), (-0.05, -0.30, 0.022), (0.0, -0.20, 0.022), (0.05, -0.30, 0.022), (0.17, -0.16, 0.022)], 0.010, '#ee8f78', 0.1, 5)]
    things += place(board, (-3.02, 0.52, 1.82), (-0.24, 0.30, 0))
    things += pot((2.98, 0, 1.52), '#b9603a', ('#f2f0ff', '#e0708a'), 1)
    things += pot((-2.35, 0, 1.55), '#c9743a', ('#e8452f', '#ffb53a'), 3)
    for x in (-1.7, 0, 1.7):
        things += lantern((x, 2.28, 0.95))
    return things


def till():
    """An old brass cash register, standing on whatever it is put on. It faces the buyer at +z."""
    brass = lambda p, n: linear('#e0a83a') * (0.88 + 0.16 * wobble(p, 16, 1))
    profile = [(-0.20, 0.0), (0.20, 0.0), (0.21, 0.10), (0.16, 0.13), (0.03, 0.26), (0.02, 0.36), (-0.16, 0.36), (-0.20, 0.28)]
    body = finish(make('body', *loft([[(x, y, -z) for z, y in profile] for x in (-0.215, -0.205, 0.205, 0.215)])), brass, 0.9)
    things = [body, slab((0.50, 0.05, 0.47), (0, 0.025, 0), grained(WOOD, 2), 0.4, 0.012, cuts=(3, 1, 3)), slab((0.34, 0.13, 0.05), (0, 0.44, 0.03), brass, 0.9, 0.02), slab((0.28, 0.085, 0.02), (0, 0.44, 0.058), CREAM, 0.9, 0.004), words('$ $ $', 0.085, (0, 0.44, 0.068), RED, 0.003)]
    for r in range(3):
        for k in range(5):
            y, z = 0.155 + r * 0.043, -0.135 + r * 0.047
            things.append(wire([(-0.14 + k * 0.07, y, z), (-0.14 + k * 0.07, y + 0.025, z - 0.022)], 0.006, STEEL, 0.8, 5))
            things.append(ball((-0.14 + k * 0.07, y + 0.032, z - 0.028), 0.0175, CREAM if (r + k) % 3 else RED, 0.8, 8, (1, 0.6, 1)))
    things += [wire([(0.215, 0.20, 0.02), (0.27, 0.20, 0.02), (0.27, 0.28, -0.04), (0.27, 0.36, -0.06)], 0.013, STEEL, 0.9, 7), ball((0.27, 0.375, -0.063), 0.027, '#2b2422', 0.8, 10)]
    things += [ball((0, 0.535, 0.02), 0.045, brass, 0.95, 14, (1, 0.75, 1)), wire([(-0.13, 0.07, 0.215), (0.13, 0.07, 0.215)], 0.010, STEEL, 0.9, 6)]
    return things


def bunting(a, b, sag, count, seed=0):
    a, b = np.array(a, float), np.array(b, float)
    line = lambda t: a * (1 - t) + b * t - (0, sag * 4 * t * (1 - t), 0)
    things = [wire([line(t) for t in np.linspace(0, 1, 15)], 0.007, CREAM, 0.2, 5)]
    d = (b - a) / np.linalg.norm(b - a)
    side = np.cross(d, (0, 1, 0))
    for i in range(count):
        p, q = line((i + 0.12) / count), line((i + 0.88) / count)
        tip = (p + q) / 2 - (0, 0.24, 0) + side * 0.03 * math.sin(i * 2)
        flag = make('flag', [tuple(v + side * o) for o in (-0.004, 0.004) for v in (p, q, (q + tip) / 2, tip, (p + tip) / 2)], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(k, (k + 1) % 5, (k + 1) % 5 + 5, k + 5) for k in range(5)])
        things.append(finish(flag, (RED, CREAM, TEAL, GOLD)[(i + seed) % 4], 0.2, 0.2, 0.5))
    return things


def sides():
    """The first upgrade: roofs over the fruit tables, flags, and scales on the counter."""
    things = []
    for s in (-1, 1):
        x = s * 3.98
        posts = [((0.11, 2.30, 0.11), (x + d * 0.98, 1.15, 1.30), '#9a653a') for d in ((1,) if s > 0 else (-1,))] + [((0.11, 2.62, 0.11), (x + s * 0.98, 1.31, -0.62), '#9a653a')]
        posts += [((2.05, 0.09, 0.09), (x, 2.27, 1.30), '#9a653a'), ((2.05, 0.09, 0.09), (x, 2.55, -0.62), '#9a653a'), ((0.09, 0.09, 1.98), (x + s * 0.98, 2.42, 0.34), '#9a653a', Matrix.Rotation(0.145, 4, 'X'))]
        things.append(boards(posts, 0.25, 0.7))
        roof = awning(2.20, 2.15, 2.68, -0.76, 6, (TEAL, CREAM), 0.32)
        things += place(roof, (x, 0, 0))
        things += lantern((x, 2.08, 1.25), 0.065)
        things += bunting((s * 2.6, 3.0, 1.3), (s * 5.0, 2.62, 1.45), 0.16, 7, int(s) + 1)
    # The scales.
    things += place([lathe([(0.001, 0), (0.12, 0), (0.13, 0.03), (0.05, 0.05), (0.035, 0.12), (0.035, 0.30), (0.001, 0.31)], 20, worn(TEAL, 2), 0.8), lathe([(0.001, 0.30), (0.05, 0.305), (0.17, 0.34), (0.18, 0.36), (0.16, 0.352), (0.001, 0.32)], 26, worn(GOLD, 3), 0.95)], (-2.28, 1.035, 0.30))
    return things


def kiosk():
    """A round counter under a big umbrella, for one more till."""
    front = [((0.225, 0.90, 0.05), (math.sin(a) * 0.62, 0.48, math.cos(a) * 0.62), (CREAM, RED)[i % 2], Matrix.Rotation(a, 4, 'Y')) for i, a in ((i, i / 18 * TAU) for i in range(18))]
    things = [boards(front, 0.45, 0.4, 0.08)]
    things.append(lathe([(0.001, 0.92), (0.74, 0.92), (0.76, 0.94), (0.76, 0.98), (0.73, 1.0), (0.001, 1.0)], 40, lambda p, n: linear('#c08a52') * (0.85 + 0.25 * wobble((p[0] * 4, p[1], p[2] * 0.4), 5, 1)), 0.35, grain=0.6))
    things.append(lathe([(0.60, 0.0), (0.70, 0.0), (0.70, 0.07), (0.60, 0.07)], 36, GOLD, 0.6))
    things.append(wire([(0, 1.0, -0.30), (0, 2.9, -0.30)], 0.040, grained(CREAM, 2, 1), 0.5, 12))
    n, ribs = 80, 8
    rings = []
    for t in list(np.linspace(0.03, 1, 12)):
        ring = []
        for k in range(n):
            a = k / n * TAU
            u = (a / TAU * ribs) % 1
            sagging = math.sin(u * math.pi)
            r = 1.45 * t * (1 - 0.055 * sagging * t)
            ring.append((math.sin(a) * r, 2.95 - 0.52 * t ** 1.7 - 0.045 * sagging * t, math.cos(a) * r - 0.30))
        rings.append(ring)
    hem = [(x, y - 0.13 * (0.5 + 0.5 * math.sin((k / n * ribs * 2 % 1) * math.pi)), z) for k, (x, y, z) in enumerate(rings[-1])]
    under = [[(x, y - 0.014, z) for x, y, z in ring] for ring in reversed(rings)]
    stripe = lambda p, n: linear((RED, CREAM)[int((math.atan2(p[0], p[2] + 0.30) / TAU + 1) * ribs + 1e-4) % 2]) * (0.95 + 0.08 * wobble(p, 3, 1))
    things.append(finish(make('umbrella', *loft(rings + [hem] + under)), stripe, 0.25, 0.25, 0.5))
    things.append(ball((0, 2.99, -0.30), 0.06, GOLD, 0.95, 14))
    things += lantern((0.0, 2.10, 0.42), 0.06)
    return things


def hall():
    """The last upgrade: one big timber roof over everything, with a sign and rows of lamps."""
    half, back, front, eaves, ridge = 6.7, -1.75, 2.35, 3.45, 4.85
    middle = (back + front) / 2
    posts = [((0.22, eaves, 0.22), (x, eaves / 2, z), '#8a5a34') for x in (-half + 0.3, half - 0.3) for z in (back + 0.15, front - 0.15)] + [((0.20, eaves, 0.20), (x, eaves / 2, back + 0.15), '#8a5a34') for x in (-2.9, 2.9)]
    posts += [((2 * half, 0.24, 0.20), (0, eaves, z), '#9a653a') for z in (back + 0.15, front - 0.15)]
    pitch = math.atan2(ridge - eaves, front - middle)
    run = math.hypot(ridge - eaves, front - middle)
    for x in np.linspace(-half + 0.3, half - 0.3, 6):
        posts += [((0.14, 0.18, front - back), (x, eaves + 0.06, middle), '#9a653a')]
        posts += [((0.13, 0.15, run + 0.2), (x, (eaves + ridge) / 2 - 0.02, middle + s * (front - middle) / 2), '#9a653a', Matrix.Rotation(s * pitch, 4, 'X')) for s in (-1, 1)]
        posts += [((0.12, ridge - eaves, 0.12), (x, (eaves + ridge) / 2, middle), '#8a5a34')]
    for x in (-half + 0.3, half - 0.3):
        for s in (-1, 1):
            posts.append(((0.10, 0.12, 0.95), (x, eaves - 0.36, middle + s * (front - middle - 0.5)), '#9a653a', Matrix.Rotation(s * 0.8, 4, 'X')))
        posts.append(((0.95, 0.12, 0.10), (x - math.copysign(0.36, x), eaves - 0.36, front - 0.15), '#9a653a', Matrix.Rotation(math.copysign(0.8, -x), 4, 'Z')))
    things = [boards(posts, 0.25, 0.7, 0.14)]
    rng = np.random.default_rng(7)
    shingles = []
    tones = ['#a8432f', '#b54c33', '#9a3b2b', '#bf5a3c']
    rows = 8
    for s in (-1, 1):
        turn = Matrix.Rotation(s * pitch, 4, 'X')
        normal = np.array((0, math.cos(pitch), s * math.sin(pitch)))
        down = np.array((0, -math.sin(pitch), s * math.cos(pitch)))
        top = np.array((0, ridge + 0.06, middle))
        shingles.append(((2 * half + 0.3, 0.05, run + 0.35), top + down * (run / 2 + 0.16) + normal * 0.06, '#6a4632', turn))
        for j in range(rows):
            x = -half - 0.2
            while x < half + 0.18:
                w = min(0.42 + 0.22 * rng.random(), half + 0.2 - x)
                at = top + down * ((j + 0.62) * (run + 0.35) / rows + 0.03 * (rng.random() - 0.5)) + normal * 0.115
                shingles.append(((w - 0.018, 0.045, (run + 0.35) / rows * 1.36), at + (x + w / 2, 0, 0), tones[int(rng.integers(4))], Matrix.Rotation(s * 0.075, 4, 'X') @ turn))
                x += w
        for i in range(16):
            shingles.append(((0.86, 0.05, 0.34), (-half + 0.25 + i * 0.88, ridge + 0.17, middle + s * 0.13), '#8f3524', Matrix.Rotation(s * 0.5, 4, 'X')))
    things.append(boards(shingles, 0.2, 0.7, 0.22))
    things += place(sign("GRANDPA'S MARKET", 0.46, 4.9, '#3b6f74', '#fff1cf'), (0, eaves + 0.42, front + 0.12))
    for x in np.linspace(-5.6, 5.6, 8):
        things += lantern((x, eaves - 0.42, front - 0.15), 0.085)
    things += bunting((-half + 0.3, eaves - 0.05, front + 0.02), (-2.6, eaves - 0.05, front + 0.02), 0.20, 10) + bunting((2.6, eaves - 0.05, front + 0.02), (half - 0.3, eaves - 0.05, front + 0.02), 0.20, 10, 2)
    return things


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    save('stand', stand, 0.35, 0.0, 0.95)
    save('stand-till', till, 0.10, None, 0.8)
    save('stand-sides', sides, 0.35, None, 0.8)
    save('stand-kiosk', kiosk, 0.45, 0.0, 0.9)
    save('stand-hall', hall, 0.6, None, 0.8)
