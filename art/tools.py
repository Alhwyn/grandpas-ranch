"""Models what replanting needs, and the better tools you buy for each job: python tools.py <folder>
Name some after `--` to make only those, such as `-- sprout`."""
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import TAU, ball, blend, carve, egg, finish, lathe, linear, mix, shade, step, stroke, surface, wire, wobble, write

OUT = sys.argv[1]
ONLY = sys.argv[3:]
EARTH, CRUMB = linear('#5a3420'), linear('#8a5a38')


def soil(p, n):
    return mix(EARTH, CRUMB, 0.45 + 0.6 * wobble(p, 38, 2))


def grain(dark, light):
    low, high = linear(dark), linear(light)
    return lambda p, n: mix(low, high, 0.45 + 0.4 * math.sin(wobble((p[0], p[1] * 0.08, p[2]), 40, 3) * 11 + p[0] * 160))


def sprout():
    """The first thing out of the ground: a bent neck and two fat seed leaves, with a true leaf starting between them."""
    neck = stroke([(0, -0.05, 0), (0.012, 0.05, 0), (0.004, 0.13, 0), (0, 0.175, 0)], [0.017, 0.014, 0.012, 0.012])
    leaves = []
    for s in (-1, 1):
        leaves.append(stroke([(0, 0.170, 0), (s * 0.04, 0.200, 0.004), (s * 0.095, 0.222, 0.006), (s * 0.150, 0.212, 0.004), (s * 0.178, 0.196, 0)], [0.010, 0.020, 0.034, 0.029, 0.010]))
    flat = lambda f: (lambda p: f(np.stack((p[..., 0], p[..., 1], p[..., 2] * 0.62), -1)) * 0.8)
    buds = stroke([(0, 0.17, 0), (0.004, 0.215, 0.006), (0.012, 0.245, 0.012)], [0.011, 0.015, 0.004])
    shape = blend(0.012, neck, flat(blend(0.01, *leaves)), buds)
    low, high = linear('#cfe39a'), linear('#5fae2c')
    def tone(p, n):
        c = mix(low, high, step(0.03, 0.17, p[1]))
        return mix(c, linear('#a6d85a'), 0.5 * step(0.012, 0.0, abs(p[2])) * step(0.03, 0.06, abs(p[0])))
    return [finish(surface('sprout', shape, (-0.22, -0.06, -0.09), (0.22, 0.27, 0.09), 0.006, 900), tone, 0.35, 0.05, 0.7)]


def mound():
    """Soil patted down over a seed, with the marks of two palms."""
    field = blend(0.05, egg((0, -0.03, 0), (0.215, 0.10, 0.20)), egg((0.05, -0.02, 0.03), (0.12, 0.10, 0.11)))
    lumpy = lambda p: field(p) + 0.006 * np.sin(p[..., 0] * 61) * np.sin(p[..., 2] * 53) * np.sin(p[..., 1] * 47 + 1)
    things = [finish(surface('mound', lumpy, (-0.26, -0.04, -0.26), (0.26, 0.10, 0.26), 0.010, 700), soil, 0.06, 0.8)]
    rng = np.random.default_rng(4)
    for _ in range(16):
        a, r, s = rng.random() * TAU, 0.17 + rng.random() * 0.09, 0.010 + rng.random() * 0.014
        things.append(ball((math.cos(a) * r, s * 0.4, math.sin(a) * r), s, soil, 0.06, 6, (1, 0.75, 1)))
    return things


def hole():
    """Lies on the bed: a dark hollow with the dug soil round it."""
    dark = linear('#1d0f0a')
    tone = lambda p, n: mix(dark, soil(p, n), step(0.055, 0.125, math.hypot(p[0], p[2])))
    bumpy = lambda p: p * (1 + 0.10 * wobble(p, 16, 3)) + np.array((0, 0.012 * wobble(p, 30, 7), 0))
    things = [lathe([(0.001, 0.006), (0.055, 0.008), (0.085, 0.016), (0.110, 0.040), (0.135, 0.050), (0.165, 0.036), (0.205, 0.0)], 22, tone, 0.05, grain=0.8, bend=bumpy)]
    rng = np.random.default_rng(8)
    for _ in range(22):
        a, r, s = rng.random() * TAU, 0.13 + rng.random() * 0.10, 0.011 + rng.random() * 0.019
        things.append(ball((math.cos(a) * r, 0.028 - (r - 0.13) * 0.2, math.sin(a) * r), s, soil, 0.06, 6, (1, 0.8, 1)))
    return things


def seed():
    return [ball((0, 0, 0), 0.032, lambda p, n: mix(linear('#b98a4e'), linear('#f3dcae'), step(-0.02, 0.03, p[1])), 0.5, 10, (0.72, 1.25, 0.72))]


def jar():
    """A clay jar sunk in the corner of a bed, that lets its water out slowly."""
    clay = lambda p, n: mix(linear('#a94f2a'), linear('#dd8b57'), 0.5 + 0.55 * wobble(p, 14, 2))
    water = '#5fc3d8'
    return [lathe([(0.02, -0.06), (0.10, -0.04), (0.128, 0.03), (0.122, 0.09), (0.080, 0.135), (0.064, 0.155), (0.070, 0.178), (0.086, 0.186), (0.084, 0.194), (0.066, 0.192), (0.056, 0.172)], 16, clay, 0.28, grain=0.4),
            lathe([(0.001, 0.165), (0.060, 0.165)], 16, water, 0.95),
            wire([(math.cos(a) * 0.127, 0.050 + 0.007 * math.cos(a * 6), math.sin(a) * 0.127) for a in np.linspace(0, TAU, 24, endpoint=False)], 0.007, '#f3dcae', 0.3, 5, True)]


# ---- Held: the fist closes round y through (0, 0, 0), as in hands.py. ----

def stick():
    """A dibber: a turned handle and a brass point, with rings to show how deep."""
    wood = grain('#6f3b1c', '#c98445')
    things = [lathe([(0.002, -0.128), (0.024, -0.126), (0.036, -0.112), (0.037, -0.098), (0.026, -0.082), (0.022, -0.055), (0.026, -0.010), (0.025, 0.040), (0.021, 0.072), (0.026, 0.084), (0.030, 0.100), (0.030, 0.150), (0.029, 0.185)], 26, wood, 0.72, grain=0.12)]
    things.append(lathe([(0.0295, 0.178), (0.0325, 0.182), (0.0325, 0.200), (0.028, 0.240), (0.018, 0.300), (0.006, 0.345), (0.001, 0.350)], 26, lambda p, n: mix(linear('#e0a53c'), linear('#5b3a22'), 0.75 * step(0.24, 0.33, p[1] + 0.02 * wobble(p, 60, 1))), 0.92))
    things += [lathe([(0.0295, y - 0.003), (0.0325, y), (0.0295, y + 0.003)], 26, '#c8402c', 0.6) for y in (0.118, 0.140, 0.162)]
    return things


def drill():
    """A hand seed drill: a copper tube with a funnel full of seed on its side."""
    copper = lambda p, n: mix(linear('#a84f2a'), linear('#f0a070'), 0.5 + 0.5 * wobble((p[0], p[1] * 0.3, p[2]), 22, 2))
    green = linear('#3f7d3a')
    paint = lambda p, n: mix(green, linear('#7fb05c'), 0.5 + 0.5 * wobble(p, 18, 5))
    things = [lathe([(0.002, -0.125), (0.026, -0.122), (0.030, -0.108), (0.024, -0.085), (0.0235, 0.0), (0.0235, 0.080)], 24, grain('#6f3b1c', '#c98445'), 0.7, grain=0.12),
              lathe([(0.026, 0.072), (0.034, 0.078), (0.034, 0.275), (0.029, 0.300)], 26, copper, 0.92),
              lathe([(0.029, 0.296), (0.030, 0.320), (0.016, 0.375), (0.002, 0.385)], 22, '#87939c', 0.85)]
    for y in (0.092, 0.180, 0.262):
        things.append(lathe([(0.033, y - 0.006), (0.0385, y), (0.033, y + 0.006)], 26, '#d79a35', 0.92))
    shift = lambda p: np.array((p[0] - 0.088, p[1], p[2]))
    things.append(lathe([(0.012, 0.225), (0.020, 0.215), (0.030, 0.180), (0.060, 0.115), (0.066, 0.085), (0.070, 0.082), (0.068, 0.078), (0.058, 0.084), (0.050, 0.112)], 26, paint, 0.75, bend=shift))
    things.append(lathe([(0.001, 0.098), (0.056, 0.098)], 22, '#c79a5a', 0.2, bend=shift))
    rng = np.random.default_rng(3)
    for _ in range(40):
        a, r = rng.random() * TAU, math.sqrt(rng.random()) * 0.050
        things.append(ball((-0.088 + math.cos(a) * r, 0.094 - rng.random() * 0.010, math.sin(a) * r), 0.0085, '#ecd09a', 0.45, 7, (0.8, 1.2, 0.8)))
    things.append(wire([(-0.086, 0.215, 0), (-0.070, 0.245, 0), (-0.030, 0.262, 0)], 0.012, copper, 0.9, 10))
    return things


def hose():
    """A brass nozzle with a lever, on a green hose that hangs down out of sight."""
    brass = lambda p, n: mix(linear('#b8791f'), linear('#f3c25a'), 0.5 + 0.5 * wobble(p, 26, 2))
    rubber = lambda p, n: mix(linear('#1f6b3a'), linear('#46a35a'), 0.5 + 0.5 * math.sin(p[1] * 260))
    things = [lathe([(0.018, -0.120), (0.026, -0.115), (0.0255, -0.080), (0.0225, -0.040), (0.0245, 0.020), (0.0225, 0.075), (0.026, 0.085), (0.026, 0.110)], 24, '#33404a', 0.45, grain=0.35),
              wire([(0, 0.100, 0), (0, 0.140, -0.010), (0, 0.175, -0.045), (0, 0.205, -0.110)], [0.024, 0.024, 0.025, 0.024], brass, 0.92, 20),
              wire([(0, 0.196, -0.092), (0, 0.214, -0.130), (0, 0.232, -0.172), (0, 0.236, -0.182)], [0.028, 0.032, 0.064, 0.060], brass, 0.92, 26),
              wire([(0.0, 0.130, -0.030), (0.0, 0.110, -0.062), (0.0, 0.050, -0.066), (0.0, -0.040, -0.058)], [0.008, 0.009, 0.0085, 0.007], '#c8402c', 0.7, 10),
              wire([(0, -0.110, 0), (0, -0.170, 0.012), (0.02, -0.27, 0.070), (0.06, -0.40, 0.18), (0.08, -0.62, 0.30)], 0.0225, rubber, 0.55, 14)]
    for y in (-0.122, -0.136):
        things.append(lathe([(0.024, y - 0.005), (0.0305, y), (0.024, y + 0.005)], 24, brass, 0.92))
    return things


def pouch():
    """A linen bag that never runs out of seed, tied with a red cord."""
    linen = lambda p, n: mix(linear('#b08c58'), linear('#ead3a2'), 0.5 + 0.5 * math.sin(p[1] * 300) * math.sin(math.atan2(p[2], p[0]) * 40) * 0.5 + 0.3 * wobble(p, 14, 2))
    fold = lambda p: p * np.array((1 + 0.05 * math.sin(math.atan2(p[2], p[0]) * 7) * step(0.10, 0.22, p[1]),) * 1 + (1,) + (1 + 0.05 * math.sin(math.atan2(p[2], p[0]) * 7) * step(0.10, 0.22, p[1]),))
    things = [lathe([(0.001, 0.0), (0.10, 0.004), (0.150, 0.04), (0.162, 0.10), (0.140, 0.17), (0.088, 0.222), (0.080, 0.240), (0.105, 0.285), (0.118, 0.300), (0.108, 0.298), (0.075, 0.262)], 42, linen, 0.12, grain=0.7, bend=fold),
              lathe([(0.001, 0.262), (0.082, 0.262)], 24, '#a8793f', 0.2)]
    things += [wire([(math.cos(a) * 0.091, y, math.sin(a) * 0.091) for a in np.linspace(0, TAU, 24, endpoint=False)], 0.009, '#c8402c', 0.3, 7, True) for y in (0.224, 0.240)]
    things.append(wire([(0.0, 0.232, 0.095), (0.02, 0.19, 0.150), (0.035, 0.12, 0.172)], 0.008, '#c8402c', 0.3, 7))
    rng = np.random.default_rng(5)
    for k in range(46):
        a, r = rng.random() * TAU, math.sqrt(rng.random()) * 0.078
        things.append(ball((math.cos(a) * r, 0.270 + rng.random() * 0.022 + 0.02 * (1 - r / 0.08), math.sin(a) * r), 0.0145, '#f0d79f', 0.5, 8, (0.75, 1.2, 0.75)))
    for x, y, z, s in ((0.20, 0.014, 0.10, 1), (0.23, 0.014, 0.04, 1), (0.16, 0.014, 0.18, 1)):
        things.append(ball((x, y, z), 0.016, '#f0d79f', 0.5, 9, (1.2, 0.8, 0.8)))
    return things


def whistle():
    """Brass, with a pea in it, on a red ribbon."""
    brass = lambda p, n: mix(linear('#b8791f'), linear('#ffd36a'), 0.5 + 0.4 * wobble(p, 20, 2))
    drum = lambda p: np.maximum(np.linalg.norm(p[..., :2], axis=-1) - 0.10, np.abs(p[..., 2]) - 0.060) - 0.006
    def mouth(p):
        q = np.abs(p - (0.135, 0.068, 0)) - (0.120, 0.030, 0.052)
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - 0.006
    slot = lambda p: np.maximum(np.abs(p[..., 0] - 0.085) - 0.026, np.maximum(0.055 - p[..., 1], np.abs(p[..., 2]) - 0.044))
    body = carve(0.004, blend(0.012, drum, mouth), slot)
    def tone(p, n):
        inside = abs(p[0] - 0.085) < 0.024 and 0.02 < p[1] < 0.094 and abs(p[2]) < 0.043
        return linear('#4a2a10') if inside else brass(p, n)
    things = [finish(surface('whistle', body, (-0.13, -0.13, -0.09), (0.28, 0.13, 0.09), 0.0045, 7000), tone, 0.95, 0.0)]
    things.append(wire([(-0.118 + 0.026 * math.cos(a), 0.045 + 0.026 * math.sin(a), 0) for a in np.linspace(0, TAU, 20, endpoint=False)], 0.0075, brass, 0.95, 8, True))
    things.append(wire([(-0.135, 0.06, 0), (-0.19, 0.12, 0.02), (-0.20, 0.0, 0.05), (-0.12, -0.10, 0.09), (0.02, -0.125, 0.12), (0.17, -0.10, 0.10), (0.25, -0.05, 0.04)], 0.011, '#c8402c', 0.3, 8))
    return things


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


if __name__ == '__main__':
    for name, build, reach, far in (('sprout', sprout, 0.05, None), ('mound', mound, 0.08, None), ('hole', hole, 0.05, None), ('seed', seed, 0.02, None), ('jar', jar, 0.08, None), ('pouch', pouch, 0.08, None), ('whistle', whistle, 0.05, None), ('held-stick', stick, 0.06, None), ('held-drill', drill, 0.06, None), ('held-hose', hose, 0.06, None)):
        if ONLY and name not in ONLY:
            continue
        fresh()
        things = build()
        shade(things, reach, 0.0 if name in ('mound', 'hole') else None, 0.8)
        write(OUT, name, things)
