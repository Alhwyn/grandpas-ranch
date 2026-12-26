"""Models where the next bed goes: four stakes with a string round them and a board for the price: python plan.py <folder>"""
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import TAU, ball, lathe, linear, shade, slab, wire, wobble, write

HALF = 0.70  # from the middle to a stake


def wood(tone, seed):
    a, b = linear(tone), linear('#6d4527')
    return lambda p, n: a + (b - a) * np.clip(0.35 + 0.5 * wobble(np.array((p[0] * 3, p[1] * 0.35, p[2] * 3)), 14, seed), 0, 1)


def stake(x, z, seed):
    lean = np.array((x, 0, z)) * 0.07
    bend = lambda p: p + lean * (p[1] / 0.4) + np.array((math.sin(p[1] * 9 + seed), 0, math.cos(p[1] * 8 + seed))) * 0.004
    cap = linear('#f0cf9a')
    grain = wood('#b98250', seed)
    paint = lambda p, n: cap if p[1] > 0.425 else grain(p, n)
    top = 0.44 + 0.02 * math.sin(seed * 2.3)
    things = [lathe([(0.001, -0.06), (0.026, -0.05), (0.031, 0.02), (0.030, 0.2), (0.029, 0.33), (0.030, top - 0.02), (0.024, top), (0.001, top + 0.004)], 12, paint, 0.15, (x, 0, z), 0.6, bend)]
    knot = bend(np.array((x, 0.33, z)) - (x, 0, z)) + (x, 0, z)
    things += [wire([knot + np.array((math.cos(a) * 0.034, dy + 0.004 * math.sin(a * 2), math.sin(a) * 0.034)) for a in np.linspace(0, TAU, 13)[:-1]], 0.0075, '#f3e6c4', 0.2, 6, True) for dy in (-0.012, 0.002, 0.016)]
    # Crumbs of soil where it went in.
    rng = np.random.default_rng(seed)
    for _ in range(9):
        a, r, s = rng.random() * TAU, 0.035 + rng.random() * 0.05, 0.010 + rng.random() * 0.016
        things.append(ball((x + math.cos(a) * r, s * 0.4, z + math.sin(a) * r), s, '#6b4026', 0.05, 7, (1, 0.7, 1)))
    return things, knot


def plan():
    things, knots = [], []
    for k, (x, z) in enumerate(((-HALF, HALF), (HALF, HALF), (HALF, -HALF), (-HALF, -HALF))):
        made, knot = stake(x, z, k + 1)
        things += made
        knots.append(knot)
    for k in range(4):
        a, b = knots[k], knots[(k + 1) % 4]
        line = [a + (b - a) * t - np.array((0, 0.05 * math.sin(t * math.pi), 0)) for t in np.linspace(0, 1, 13)]
        things.append(wire(line, 0.006, '#f3e6c4', 0.2, 6))
        # A rag tied on, so you do not trip.
        if k:
            at = line[6 if k != 2 else 4]
            tint = ('#d8432f', '#e9b23a', '#3f8f8a')[k - 1]
            for s in (-1, 1):
                things.append(slab((0.030, 0.10, 0.006), at + np.array((s * 0.012, -0.05, s * 0.008)), tint, 0.1, 0.002, turn=s * 0.4 + k * math.pi / 2, cuts=(1, 4, 1), grain=0.7, tilt=s * 0.2))
            things.append(ball(at, 0.016, tint, 0.1, 10))
    # The price goes on this board; it faces the gate.
    things.append(slab((0.52, 0.30, 0.030), (0, 0.42, HALF + 0.045), wood('#e3b77c', 9), 0.15, 0.012, cuts=(10, 6, 1), grain=0.55))
    for s in (-1, 1):
        things.append(slab((0.045, 0.62, 0.030), (s * 0.17, 0.25, HALF + 0.012), wood('#b98250', 5 + s), 0.12, 0.008, cuts=(1, 8, 1), grain=0.6))
        things += [ball((s * 0.17, y, HALF + 0.062), 0.0085, '#4f4b52', 0.7, 8, (1, 1, 0.5)) for y in (0.35, 0.49)]
    return things


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    things = plan()
    shade(things, 0.15, 0.0, 0.7)
    write(sys.argv[1], 'plan', things)
