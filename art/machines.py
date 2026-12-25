"""Models the seed cart, the fruit table and the farm machines: python machines.py <folder>.
Name some after `--` to make only those. Everything faces +z."""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

from crops import GOLDEN, blade, dot, save, shoot
from kit import TAU, ball, blend, both, carve, egg, finish, lathe, linear, loft, make, mix, slab, step, stroke, surface, wire, wobble

RED, CREAM, GOLD, DARK, STEEL, WOOD, TEAL = '#c8321f', '#fff1d2', '#f2b632', '#2b2422', '#b9bcb8', '#a8703f', '#3c8a90'


def grained(tone, seed=0, along=0):
    """Painted or bare wood, with the grain running along one axis."""
    base = linear(tone)

    def color(p, n):
        q = np.array(p) * 26
        q[along] *= 0.12
        return base * (0.80 + 0.34 * (0.5 + 0.5 * wobble(q, 1, seed * 3.7)) + 0.10 * wobble(p, 4, seed))
    return color


def worn(tone, seed=0):
    """Enamel that has seen some weather."""
    base = linear(tone)
    return lambda p, n: base * (0.90 + 0.16 * wobble(p, 3.2, seed) + 0.05 * wobble(p, 24, seed)) + 0.02 * max(0, n[1])


def brick(at, half, r):
    at, half = np.array(at, float), np.array(half, float) - r

    def d(p):
        q = np.abs(p - at) - half
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
    return d


def place(things, at=(0, 0, 0), turn=(0, 0, 0)):
    m = Matrix.Translation(at) @ Matrix.Rotation(turn[1], 4, 'Y') @ Matrix.Rotation(turn[0], 4, 'X') @ Matrix.Rotation(turn[2], 4, 'Z')
    for thing in things:
        thing.data.transform(m)
    return things


def words(text, size, at, color, depth=0.02):
    bpy.ops.object.text_add()
    thing = bpy.context.object
    thing.data.body, thing.data.size, thing.data.align_x, thing.data.align_y = text, size, 'CENTER', 'CENTER'
    thing.data.extrude, thing.data.bevel_depth, thing.data.bevel_resolution, thing.data.resolution_u = depth, 0.006, 1, 5
    thing.data.offset = 0.012
    bpy.ops.object.convert(target='MESH')
    thing = bpy.context.object
    thing.data.transform(Matrix.Translation(at))
    for name in [u.name for u in thing.data.uv_layers]:
        thing.data.uv_layers.remove(thing.data.uv_layers[name])
    return finish(thing, color, 0.5)


# ---- The tractor ----

def wheel(r, wide, lugs, rim):
    """A tractor wheel standing in the y-z plane, centred at the origin."""
    inner = r * 0.64
    profile = [(inner, -0.40), (inner + 0.02, -0.50), (r * 0.80, -0.54), (r * 0.925, -0.48), (r * 0.955, -0.30), (r * 0.965, 0), (r * 0.955, 0.30), (r * 0.925, 0.48), (r * 0.80, 0.54), (inner + 0.02, 0.50), (inner, 0.40)]
    rubber = lambda p, n: linear('#34302e') * (0.85 + 0.35 * wobble(p, 12, 1)) + linear('#8a6a48') * 0.22 * step(0.90, 1.0, math.hypot(p[0], p[2]) / r) * max(0, wobble(p, 7, 5) + 0.4)
    # A closed ring, open in the middle for the rim.
    around = [[(math.cos(k / 44 * TAU) * q, y * wide, math.sin(k / 44 * TAU) * q) for k in range(44)] for q, y in profile + profile[:1]]
    things = [finish(make('tyre', *loft(around, False)), rubber, 0.18, 0.4)]
    for i in range(lugs):  # the chevron tread
        for s in (-1, 1):
            a = (i + (0.5 if s > 0 else 0)) / lugs * TAU
            bar = slab((wide * 0.60, r * 0.095, r * 0.085), (0, 0, 0), rubber, 0.15, 0.008, cuts=(2, 1, 1), grain=0.4)
            bar.data.transform(Matrix.Rotation(s * 0.55, 4, 'Y'))
            bar.data.transform(Matrix.Translation((s * wide * 0.25, r * 0.965, 0)))
            # Bars are made for an axle along x; the lathe's axle is y.
            bar.data.transform(Matrix.Rotation(a, 4, 'X'))
            bar.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))
            things.append(bar)
    dish = [(0.001, 0.10), (r * 0.15, 0.10), (r * 0.17, 0.06), (r * 0.30, 0.02), (r * 0.50, -0.04), (r * 0.56, 0.10), (r * 0.60, 0.34), (r * 0.655, 0.42), (r * 0.665, 0.36), (r * 0.655, -0.40), (r * 0.60, -0.36), (r * 0.52, -0.14), (r * 0.25, -0.10), (0.001, -0.10)]
    things.append(lathe([(q, y * wide) for q, y in dish], 36, worn(rim, 2), 0.7))
    for i in range(8):
        a = i / 8 * TAU
        things.append(ball((math.cos(a) * r * 0.235, 0.065 * wide, math.sin(a) * r * 0.235), r * 0.030, STEEL, 0.8, 8))
    things.append(lathe([(r * 0.10, 0.08 * wide), (r * 0.10, 0.26 * wide), (r * 0.05, 0.32 * wide), (0.001, 0.32 * wide)], 16, worn(RED, 3), 0.7))
    return place(things, turn=(0, 0, -math.pi / 2))


def fender(s):
    rings = []
    for i in range(23):
        a = math.radians(8 + 166 * i / 22)
        ring = []
        for x, d in ((0.0, 0.80), (0.0, 0.835), (0.05, 0.862), (0.34, 0.862), (0.385, 0.835), (0.392, 0.77), (0.368, 0.77), (0.36, 0.822), (0.33, 0.838), (0.05, 0.838)):
            ring.append((s * (0.50 + x), 0.74 + math.sin(a) * d, -0.72 + math.cos(a) * d))
        rings.append(ring)
    return finish(make('fender', *loft(rings)), worn(RED, 4 + s), 0.85)


def tractor():
    hood = blend(0.05, brick((0, 1.13, 0.78), (0.335, 0.30, 0.74), 0.15), egg((0, 1.30, 0.70), (0.30, 0.17, 0.80)))
    hood = carve(0.02, hood, brick((0, 1.10, 1.60), (0.235, 0.215, 0.13), 0.05))
    things = [finish(surface('hood', hood, (-0.45, 0.75, -0.05), (0.45, 1.6, 1.62), 0.021, 7000), worn(RED, 1), 0.9)]
    things += [slab((0.44, 0.40, 0.03), (0, 1.10, 1.475), DARK, 0.1, 0.0), slab((0.30, 0.36, 2.30), (0, 0.76, 0.02), worn('#4a4644', 2), 0.35, 0.03, cuts=(1, 1, 5))]
    for i in range(9):
        things.append(slab((0.016, 0.39, 0.025), (-0.176 + i * 0.044, 1.10, 1.505), worn(CREAM, i), 0.7, 0.005, cuts=(1, 3, 1)))
    things.append(slab((0.032, 0.42, 0.04), (0, 1.10, 1.512), worn(GOLD), 0.8, 0.01, cuts=(1, 3, 1)))
    for s in (-1, 1):
        # Louvres and a painted stripe down the side of the hood.
        for i in range(7):
            things.append(slab((0.016, 0.17, 0.030), (s * 0.336, 1.07, 0.50 + i * 0.075), worn('#8f2014', i), 0.6, 0.006, turn=s * 0.35))
        things.append(slab((0.012, 0.045, 1.02), (s * 0.338, 1.235, 0.72), worn(CREAM, 3), 0.8, 0.005, cuts=(1, 1, 5)))
        # Lamps on brackets.
        things.append(wire([(s * 0.30, 1.22, 1.28), (s * 0.42, 1.24, 1.30), (s * 0.44, 1.28, 1.32)], 0.018, DARK, 0.4))
        lamp = [lathe([(0.001, -0.10), (0.055, -0.085), (0.085, -0.03), (0.095, 0.03), (0.100, 0.045), (0.090, 0.050), (0.084, 0.042)], 22, worn(RED, 7), 0.85), lathe([(0.086, 0.036), (0.06, 0.056), (0.001, 0.066)], 22, '#fff3c0', 1.0)]
        things += place(lamp, (s * 0.44, 1.34, 1.32), (math.pi / 2, 0, 0))
        things.append(fender(s))
        things.append(slab((0.34, 0.035, 0.62), (s * 0.34, 0.66, -0.02), grained('#6a6562', 3, 2), 0.3, 0.01, cuts=(2, 1, 3), grain=0.5))
        things.append(wire([(s * 0.35, 0.66, 0.28), (s * 0.44, 0.45, 0.30), (s * 0.44, 0.44, 0.10), (s * 0.35, 0.64, 0.08)], 0.014, DARK, 0.4))
        # The front axle and its arms.
        things.append(wire([(0, 0.62, 1.15), (s * 0.30, 0.58, 1.15), (s * 0.46, 0.45, 1.15), (s * 0.58, 0.42, 1.15)], [0.06, 0.05, 0.045, 0.04], worn('#4a4644', 5), 0.4, 10))
        things.append(wire([(s * 0.10, 0.70, 0.50), (s * 0.44, 0.47, 1.10)], 0.02, worn('#4a4644', 6), 0.4))
        things.append(lathe([(0.10, 0), (0.10, 0.42)], 14, worn('#4a4644', 8), 0.4, (0, 0, 0)))
        place(things[-1:], (0, 0.74, -0.72), (0, 0, -s * math.pi / 2))
    # Chimney with a flap, air cleaner, radiator cap.
    things.append(lathe([(0.030, 1.38), (0.030, 1.48), (0.055, 1.50), (0.055, 1.82), (0.030, 1.85), (0.030, 2.12), (0.038, 2.13), (0.034, 2.14), (0.022, 2.135), (0.022, 2.05), (0.001, 2.05)], 18, lambda p, n: mix(linear('#8f8a84'), linear('#4a3a30'), step(1.7, 2.1, p[1]) * 0.7 + 0.2 * wobble(p, 18, 1)), 0.6, (0.17, 0, 0.86)))
    things += place([lathe([(0.001, 0), (0.042, 0), (0.042, 0.010), (0.001, 0.014)], 16, '#6a625c', 0.6)], (0.145, 2.155, 0.86), (0, 0, 0.55))
    things.append(lathe([(0.045, 1.36), (0.045, 1.52), (0.075, 1.53), (0.080, 1.60), (0.055, 1.645), (0.001, 1.655)], 18, worn(GOLD, 5), 0.8, (-0.17, 0, 0.62)))
    things.append(lathe([(0.030, 1.42), (0.036, 1.49), (0.030, 1.51), (0.001, 1.515)], 14, STEEL, 0.9, (0, 0, 1.28)))
    # Where the driver sits: dash, wheel, levers and a dished steel seat on a spring.
    things.append(finish(surface('dash', brick((0, 1.12, -0.03), (0.27, 0.22, 0.09), 0.06), (-0.35, 0.85, -0.18), (0.35, 1.4, 0.12), 0.022, 1400), worn(RED, 9), 0.85))
    for x, r in ((-0.12, 0.055), (0.03, 0.045), (0.14, 0.035)):
        things += place([lathe([(r, 0), (r, 0.014), (r * 0.86, 0.018), (r * 0.8, 0.010), (0.001, 0.010)], 18, lambda p, n, r=r: linear(CREAM) if math.hypot(p[0], p[2]) < r * 0.82 else linear(STEEL), 0.8)], (x, 1.20, -0.118), (-math.pi / 2, 0, 0))
    things.append(wire([(0, 1.12, -0.05), (0, 1.36, -0.24)], 0.020, DARK, 0.5))
    hoop = [Vector((math.cos(k / 32 * TAU) * 0.205, 0, math.sin(k / 32 * TAU) * 0.205)) for k in range(32)]
    tilt = Matrix.Translation((0, 1.38, -0.255)) @ Matrix.Rotation(-0.66, 4, 'X')
    things.append(wire([tilt @ p for p in hoop], 0.018, '#3a2620', 0.6, 9, True))
    things += [wire([tilt @ Vector((0, 0, 0)), tilt @ hoop[k]], 0.010, STEEL, 0.7) for k in (4, 15, 26)]
    for x, h, tone in ((-0.20, 0.24, RED), (0.21, 0.20, GOLD), (0.27, 0.16, DARK)):
        things += [wire([(x, 0.70, -0.16), (x * 1.05, 0.70 + h, -0.22)], 0.009, STEEL, 0.7), ball((x * 1.05, 0.72 + h, -0.224), 0.026, tone, 0.8, 12)]
    seat = blend(0.03, egg((0, 1.03, -0.62), (0.25, 0.075, 0.22)), egg((0, 1.17, -0.82), (0.23, 0.16, 0.055)))
    seat = carve(0.03, seat, egg((0, 1.115, -0.58), (0.22, 0.095, 0.20)))
    things.append(finish(surface('seat', seat, (-0.3, 0.9, -0.92), (0.3, 1.36, -0.36), 0.018, 2600), worn(GOLD, 6), 0.7))
    things.append(wire([(math.cos(k / 8 * TAU) * 0.055, 0.76 + k * 0.0045, -0.62 + math.sin(k / 8 * TAU) * 0.055) for k in range(48)], 0.012, STEEL, 0.7, 6))
    # A seed drill behind: a wooden hopper with four chutes.
    things.append(slab((1.62, 0.07, 0.07), (0, 0.55, -1.42), worn('#4a4644', 1), 0.4, 0.015, cuts=(5, 1, 1)))
    things += [wire([(s * 0.12, 0.70, -0.95), (s * 0.30, 0.56, -1.42)], 0.028, worn('#4a4644', 2), 0.4) for s in (-1, 1)]
    for k, (z, lean) in enumerate(((-1.28, -0.22), (-1.68, 0.22))):
        things.append(slab((1.56, 0.42, 0.035), (0, 0.88, z), grained(TEAL, k), 0.4, 0.008, cuts=(7, 2, 1), grain=0.5, tilt=lean))
    things += [slab((0.035, 0.42, 0.40), (s * 0.77, 0.88, -1.48), grained(TEAL, 5, 1), 0.4, 0.008, cuts=(1, 2, 3), grain=0.5) for s in (-1, 1)]
    things.append(slab((1.48, 0.03, 0.34), (0, 0.99, -1.48), lambda p, n: mix(linear('#8a5a2a'), linear('#e0b56a'), 0.5 + 0.9 * wobble(p, 55, 1)), 0.2, 0.0, cuts=(24, 1, 6), grain=0.8))
    for i in range(4):
        x = -0.6 + i * 0.4
        things.append(wire([(x, 0.70, -1.48), (x, 0.45, -1.52), (x, 0.22, -1.62), (x, 0.09, -1.66)], [0.050, 0.030, 0.026, 0.020], worn(GOLD, i), 0.7, 9))
        things += place([lathe([(0.001, -0.008), (0.14, -0.003), (0.145, 0), (0.14, 0.003), (0.001, 0.008)], 24, STEEL, 0.9)], (x + 0.05, 0.15, -1.50), (0, 0.18, math.pi / 2))
    return things


def reel():
    """The turning bat reel of the harvester, centred on its axle along x."""
    things = [wire([(-1.22, 0, 0), (0, 0, 0), (1.22, 0, 0)], 0.030, worn('#4a4644', 1), 0.4, 10)]
    for x in (-1.15, -0.39, 0.39, 1.15):
        for i in range(6):
            a = i / 6 * TAU
            things.append(wire([(x, 0, 0), (x, math.sin(a) * 0.44, math.cos(a) * 0.44)], 0.014, worn(GOLD, i), 0.7, 6))
            b = a + TAU / 6
            things.append(wire([(x, math.sin(a) * 0.40, math.cos(a) * 0.40), (x, math.sin(b) * 0.40, math.cos(b) * 0.40)], 0.010, worn(GOLD, i), 0.7, 5))
    for i in range(6):
        a = i / 6 * TAU
        bat = slab((2.36, 0.085, 0.028), (0, 0.46, 0), grained(CREAM if i % 2 else RED, i), 0.5, 0.008, cuts=(8, 1, 1), grain=0.3)
        things += place([bat], turn=(a, 0, 0))
        for k in range(13):
            things += place([wire([(-1.11 + k * 0.185, 0.49, 0), (-1.11 + k * 0.185, 0.57, 0.025)], 0.006, STEEL, 0.8, 4)], turn=(a, 0, 0))
    return things


def header():
    """What holds the reel: side plates, a trough and a row of teeth."""
    things = []
    for s in (-1, 1):
        plate = [(0.10, -0.62), (0.62, -0.58), (0.78, -0.30), (0.70, 0.06), (0.36, 0.34), (0.12, 0.62), (0.06, 0.60), (0.06, -0.30)]
        rings = [[(s * (1.26 + d), y, z) for y, z in plate] for d in (0, 0.045)]
        things.append(finish(make('plate', *loft(rings)), worn(RED, 2 + s), 0.85))
        things.append(ball((s * 1.33, 0.52, 0), 0.055, GOLD, 0.8, 14, (0.5, 1, 1)))
        things.append(wire([(s * 0.35, 0.72, -1.05), (s * 0.62, 0.40, -0.50)], 0.035, worn('#4a4644', 3), 0.4))
    trough = [(0.70, -0.60), (0.30, -0.56), (0.10, -0.36), (0.07, 0.10), (0.05, 0.36), (0.03, 0.36), (0.04, -0.38), (0.26, -0.60), (0.70, -0.64)]
    things.append(finish(make('trough', *loft([[(x, y, z) for y, z in trough] for x in np.linspace(-1.26, 1.26, 9)])), worn('#8f2014', 5), 0.7))
    for i in range(19):
        x = -1.17 + i * 0.13
        things.append(finish(make('tooth', [(x - 0.026, 0.035, 0.34), (x + 0.026, 0.035, 0.34), (x + 0.026, 0.065, 0.34), (x - 0.026, 0.065, 0.34), (x, 0.045, 0.56)], [(0, 1, 2, 3), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]), STEEL, 0.9))
    return things


# ---- The sprinkler ----

BRASS = lambda p, n: mix(linear('#a8741c'), linear('#f0c35a'), 0.55 + 0.45 * wobble(p, 16, 1))


def sprinkler():
    things = [lathe([(0.030, 0.02), (0.030, 0.10), (0.045, 0.11), (0.045, 0.15), (0.026, 0.17), (0.024, 1.02), (0.040, 1.03), (0.040, 1.09), (0.022, 1.11), (0.001, 1.11)], 16, BRASS, 0.95)]
    for i in range(3):
        a = i / 3 * TAU + 0.4
        things.append(wire([(0, 0.62, 0), (math.cos(a) * 0.20, 0.30, math.sin(a) * 0.20), (math.cos(a) * 0.32, 0.0, math.sin(a) * 0.32)], [0.018, 0.016, 0.015], worn(TEAL, i), 0.7, 8))
        things.append(ball((math.cos(a) * 0.325, 0.012, math.sin(a) * 0.325), 0.034, DARK, 0.3, 10, (1, 0.6, 1)))
    ring = [(math.cos(k / 24 * TAU) * 0.185, 0.33, math.sin(k / 24 * TAU) * 0.185) for k in range(24)]
    things.append(wire(ring, 0.010, worn(TEAL, 4), 0.7, 6, True))
    hose = [(0.03 + 0.10 * t + 0.05 * math.sin(t * 7), 0.055 - 0.02 * min(1, t * 2), 0.80 * t) for t in np.linspace(0, 1, 26)]
    things.append(wire(hose, 0.024, lambda p, n: linear('#3f8a46') * (0.9 + 0.3 * (int(p[2] * 40) % 2)), 0.5, 8))
    return things


def sprinkler_head():
    """Turns on top of the post. Throws its water towards +z."""
    things = [lathe([(0.034, 0), (0.044, 0.02), (0.044, 0.06), (0.030, 0.08), (0.030, 0.13), (0.012, 0.15), (0.001, 0.15)], 16, BRASS, 0.95)]
    things.append(wire([(0, 0.055, 0), (0, 0.075, 0.09), (0, 0.115, 0.20)], [0.028, 0.024, 0.016], BRASS, 0.95, 12))
    things.append(wire([(0, 0.05, 0), (0, 0.062, -0.08), (0, 0.090, -0.15)], [0.022, 0.018, 0.012], BRASS, 0.95, 10))
    things.append(wire([(0.02, 0.115, 0.0), (0.075, 0.115, 0.07), (0.055, 0.118, 0.17), (0.006, 0.122, 0.235)], [0.010, 0.012, 0.012, 0.016], worn(RED, 1), 0.8, 8))
    things.append(wire([(0.02, 0.115, 0.0), (-0.06, 0.115, -0.05), (-0.085, 0.115, -0.10)], [0.010, 0.012, 0.024], worn(RED, 2), 0.8, 8))
    return things


# ---- The seed cart ----

def spoked(r, at, s):
    x, y, z = at
    rim = [(x, y + math.sin(k / 40 * TAU) * r, z + math.cos(k / 40 * TAU) * r) for k in range(40)]
    things = [wire(rim, 0.042, grained(GOLD, 2), 0.5, 10, True)]
    things.append(wire([(px, y + (py - y) * 1.035, z + (pz - z) * 1.035) for px, py, pz in rim], 0.030, '#55504c', 0.6, 6, True))
    for i in range(12):
        a = i / 12 * TAU
        things.append(wire([(x, y + math.sin(a) * q, z + math.cos(a) * q) for q in (0.05, r * 0.35, r * 0.7, r)], [0.026, 0.019, 0.024, 0.018], grained(GOLD, i), 0.5, 7))
    things += place([lathe([(0.001, -0.09), (0.075, -0.09), (0.095, -0.03), (0.095, 0.03), (0.070, 0.09), (0.040, 0.13), (0.001, 0.14)], 18, worn(RED, 1), 0.7)], at, (0, 0, -s * math.pi / 2))
    return things


def basket(at, wide, deep, tall, tone='#c98f4e', turn=0.0):
    """A woven tray, open on top."""
    sides, rows = 40, 7
    rings = []
    square = lambda a: 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** 0.62
    for k, inner in [(j, False) for j in range(rows + 1)] + [(rows, True), (1, True)]:
        t = k / rows
        ring = []
        for i in range(sides):
            a = i / sides * TAU
            weave = 0 if inner else 0.006 * (1 if (i // 2 + k) % 2 else -1)
            q = (0.88 + 0.12 * t) * square(a) - (0.10 if inner else 0)
            ring.append((math.cos(a) * (wide / 2 * q + weave), tall * t, math.sin(a) * (deep / 2 * q + weave)))
        rings.append(ring)
    thing = finish(make('basket', *loft(rings)), lambda p, n: linear(tone) * (0.72 + 0.5 * (0.5 + 0.5 * wobble(p, 34, 2))), 0.3, 0.7)
    lip = [(math.cos(a) * wide / 2 * square(a), tall, math.sin(a) * deep / 2 * square(a)) for a in (i / 40 * TAU for i in range(40))]
    return place([thing, wire(lip, 0.014, '#8f5b2c', 0.3, 6, True)], at, (0, turn, 0))


def awning(wide, deep, y, z, stripes, colors, drop=0.30):
    things = []
    w = wide / stripes
    for i in range(stripes):
        x0 = -wide / 2 + i * w
        rings = []
        for j in range(12):  # down the slope, then a scalloped hem
            t = j / 8
            row = []
            for k in range(7):
                u = k / 6
                belly = math.sin(u * math.pi)
                if j <= 8:
                    p = (x0 + u * w, y - drop * t ** 1.35 + 0.030 * belly * math.sin(t * math.pi * 0.9) - 0.02 * belly * 0, z + deep * t)
                else:
                    h = (j - 8) / 3
                    p = (x0 + u * w, y - drop - 0.19 * h * (0.45 + 0.55 * belly ** 0.6), z + deep + 0.018 * h + 0.012 * math.sin(i * 2 + h * 3))
                row.append(p)
            back = [(px, py - 0.012, pz - 0.008) for px, py, pz in reversed(row)]
            rings.append(row + back)
        things.append(finish(make('stripe', *loft(rings)), worn(colors[i % len(colors)], i), 0.25, 0.25, 0.5))
    return things


SHELVES = [(0.98, 0.30), (1.24, -0.02), (1.50, -0.34)]  # height, z


def cart():
    things = spoked(0.50, (0.98, 0.52, -0.12), 1) + spoked(0.50, (-0.98, 0.52, -0.12), -1)
    things.append(wire([(-1.0, 0.52, -0.12), (1.0, 0.52, -0.12)], 0.030, '#55504c', 0.5, 8))
    # The box: painted planks between corner posts.
    for i in range(9):
        x = -0.72 + i * 0.18
        things.append(slab((0.172, 0.50, 0.035), (x, 0.70, 0.50), grained(TEAL if i % 2 else '#5fa9a6', i, 1), 0.45, 0.008, cuts=(2, 4, 1), grain=0.4))
        things.append(slab((0.172, 1.02, 0.035), (x, 0.98, -0.56), grained(TEAL if i % 2 else '#5fa9a6', i + 9, 1), 0.45, 0.008, cuts=(2, 5, 1), grain=0.4))
    for s in (-1, 1):
        for i in range(5):
            top = 0.96 + 0.52 * (i / 4) ** 1.0
            z = 0.39 - i * 0.21
            things.append(slab((0.035, top - 0.45, 0.205), (s * 0.80, (top + 0.45) / 2, z), grained('#5fa9a6' if i % 2 else TEAL, i + 20, 1), 0.45, 0.008, cuts=(1, 4, 2), grain=0.4))
        for z, h in ((0.52, 2.10), (-0.56, 2.36)):
            things.append(slab((0.070, h - 0.42, 0.070), (s * 0.80, (h + 0.42) / 2, z), grained(CREAM, 3 + s, 1), 0.45, 0.012, cuts=(1, 8, 1), grain=0.4))
        things.append(wire([(s * 0.62, 0.52, 0.52), (s * 0.62, 0.30, 0.64), (s * 0.60, 0.02, 0.62)], [0.032, 0.030, 0.036], grained(WOOD, 4, 1), 0.3, 8))
        things.append(wire([(s * 0.66, 0.60, -0.58), (s * 0.66, 0.70, -0.95), (s * 0.60, 0.80, -1.30)], [0.036, 0.034, 0.030], grained(WOOD, 7, 2), 0.35, 9))
    things.append(slab((1.62, 0.05, 1.10), (0, 0.47, -0.02), grained(WOOD, 2), 0.3, 0.01, cuts=(6, 1, 4), grain=0.6))
    things.append(slab((1.70, 0.06, 0.09), (0, 0.965, 0.53), grained(GOLD, 2), 0.6, 0.02, cuts=(8, 1, 1), grain=0.3))
    for y, z in SHELVES:
        things.append(slab((1.56, 0.035, 0.36), (0, y, z), grained('#c08a52', int(y * 10)), 0.3, 0.008, cuts=(8, 1, 3), grain=0.6))
        things.append(slab((1.56, 0.075, 0.025), (0, y + 0.02, z + 0.185), grained(CREAM, int(y * 7)), 0.5, 0.008, cuts=(8, 1, 1), grain=0.3))
        for i in range(3):
            things += basket((-0.51 + i * 0.51, y + 0.018, z), 0.40, 0.29, 0.11, ('#c98f4e', '#b97c3e', '#d6a262')[i])
    things += awning(2.02, 1.42, 2.44, -0.68, 9, (GOLD, CREAM), 0.36)
    # The sign over the front.
    things.append(slab((1.30, 0.36, 0.05), (0, 2.42, 0.66), grained('#6a3d22', 3), 0.4, 0.02, cuts=(8, 3, 1), grain=0.5))
    things.append(words('SEEDS', 0.31, (0, 2.415, 0.695), '#ffe9b0'))
    things += [wire([(s * 0.52, 2.26, 0.66), (s * 0.52, 2.12, 0.60), (s * 0.60, 2.02, 0.52)], 0.012, DARK, 0.4) for s in (-1, 1)]
    # Seed packets pegged along a string.
    line = [(-0.78 + 1.56 * t, 2.02 - 0.09 * math.sin(t * math.pi), 0.55) for t in np.linspace(0, 1, 15)]
    things.append(wire(line, 0.005, CREAM, 0.2, 5))
    for i, tone in enumerate(('#e9563a', '#f4c430', '#6f9a3c', '#8a4a9a', '#f08a2a', '#4f7fc0')):
        t = 0.09 + i * 0.164
        x, y = -0.78 + 1.56 * t, 2.02 - 0.09 * math.sin(t * math.pi)
        lean = 0.10 * math.sin(i * 2.3)
        packet = [slab((0.130, 0.175, 0.012), (0, -0.095, 0), CREAM, 0.5, 0.003), slab((0.106, 0.095, 0.016), (0, -0.105, 0), tone, 0.6, 0.003), dot((0, -0.105, 0.009), 0.028, '#fff6d8', 0.5, 10, (1, 1.2, 0.3)), slab((0.018, 0.045, 0.024), (0, 0.0, 0.002), WOOD, 0.3, 0.004)]
        things += place(packet, (x, y, 0.556), (0.05, lean, lean))
    # A lantern at one corner, sacks of seed and a potted seedling by the wheels.
    things.append(wire([(0.80, 2.02, 0.55), (0.96, 2.06, 0.62), (1.02, 2.00, 0.66)], 0.010, DARK, 0.5))
    things.append(lathe([(0.001, 1.99), (0.030, 1.97), (0.065, 1.93), (0.068, 1.92), (0.050, 1.915), (0.050, 1.80), (0.068, 1.795), (0.068, 1.775), (0.001, 1.77)], 14, lambda p, n: linear('#ffd98a') if 1.80 < p[1] < 1.915 else linear('#3a3230'), 0.7, (1.02, 0, 0.66)))
    for i, (x, z, r, seeds) in enumerate(((-1.12, 0.62, 0.21, '#e8c070'), (-0.80, 0.92, 0.17, '#5a3a24'))):
        sack = lambda t, r=r: r * (0.86 + 0.24 * math.sin(min(1, t * 1.15) * math.pi) ** 0.7) if t < 0.86 else r * (0.86 + 0.9 * (t - 0.86))
        rows = [(0.001, 0.005)] + [(sack(k / 14), 0.005 + k / 14 * r * 1.9) for k in range(15)] + [(r * 0.80, r * 1.86), (r * 0.74, r * 1.66), (0.001, r * 1.78)]
        cloth = linear('#d2b07a')
        things.append(lathe(rows, 30, lambda p, n, r=r, x=x, z=z, seeds=seeds: linear(seeds) * (0.7 + 0.7 * (0.5 + 0.5 * wobble(p, 70, 3))) if p[1] > r * 1.62 and math.hypot(p[0] - x, p[2] - z) < r * 0.78 else cloth * (0.82 + 0.3 * wobble(p, 60, 2) + 0.12 * wobble(p, 8, 1)), 0.1, (x, 0, z), 0.9,
                            lambda p, r=r: p * (1 + 0.05 * wobble(p, 9, r * 30), 1, 1 + 0.05 * wobble(p, 9, r * 60))))
    things.append(lathe([(0.001, 0), (0.105, 0), (0.135, 0.17), (0.155, 0.175), (0.155, 0.215), (0.132, 0.215), (0.125, 0.18), (0.001, 0.185)], 22, lambda p, n: linear('#4a2c1a') if p[1] < 0.19 and p[1] > 0.175 and n[1] > 0.5 else linear('#b9603a') * (0.9 + 0.2 * wobble(p, 14, 2)), 0.15, (1.16, 0, 0.62), 0.6))
    for i in range(9):
        a = i * GOLDEN
        things.append(blade(0.24 - 0.008 * i, 0.055, (1.16 + math.cos(a) * 0.02, 0.18 + 0.030 * i, 0.62 - math.sin(a) * 0.02), a, 0.9, 1.1, 0.3, 7, 4, 0.5, seed=i))
    return things


# ---- The fruit table at the end of the stand ----

TABLE = [(0.62, 0.50), (0.90, 0.10), (1.18, -0.30)]


def table():
    """Three steps with room for three baskets on each."""
    things = []
    for k, (y, z) in enumerate(TABLE):
        for d in (-0.095, 0.095):
            things.append(slab((1.86, 0.045, 0.185), (0, y, z + d), grained(WOOD, k * 2 + (d > 0)), 0.3, 0.010, cuts=(9, 1, 2), grain=0.6))
        things.append(slab((1.86, 0.27, 0.030), (0, y - 0.155, z + 0.17), grained((RED, CREAM, RED)[k], k), 0.5, 0.010, cuts=(9, 3, 1), grain=0.4))
        for i in range(3):
            things += basket((-0.60 + i * 0.60, y + 0.022, z), 0.50, 0.34, 0.13, ('#c98f4e', '#d6a262', '#b97c3e')[(i + k) % 3])
    for s in (-1, 1):
        for y, z in TABLE:
            things.append(slab((0.065, y, 0.065), (s * 0.88, y / 2, z), grained(CREAM, 2, 1), 0.4, 0.010, cuts=(1, 5, 1), grain=0.4))
        things.append(wire([(s * 0.90, 0.12, 0.55), (s * 0.90, 1.00, -0.34)], 0.026, grained(WOOD, 3, 1), 0.3, 6))
    return things


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    save('tractor', tractor, 0.30, 0.0, 0.9)
    save('wheel-back', lambda: wheel(0.74, 0.40, 20, GOLD), 0.12)
    save('wheel-front', lambda: wheel(0.42, 0.22, 16, GOLD), 0.08)
    save('reel', reel, 0.12)
    save('header', header, 0.30, 0.0)
    save('sprinkler', sprinkler, 0.15, 0.0)
    save('sprinkler-head', sprinkler_head, 0.06)
    save('cart', cart, 0.30, 0.0, 0.9)
    save('table', table, 0.30, 0.0, 0.9)
