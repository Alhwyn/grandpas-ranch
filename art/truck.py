"""Models grandpa's blue pickup: python truck.py <folder>. Its nose points to +z."""
import math

import bpy
import numpy as np
from mathutils import Matrix

import kit
from crops import ONLY, OUT
from kit import TAU, ball, blend, carve, egg, finish, lathe, linear, loft, make, mix, shade, shape, step, stroke, surface, wire, wobble, write
from machines import brick, grained, place, worn

BLUE, DEEP, CREAM, CHROME, DARK, WOOD, RUST = '#4aa0ae', '#2f7583', '#fff0d0', '#a9b3b6', '#2b2422', '#b27a45', '#8a5230'
AXLES, R = (1.30, -1.35), 0.42


def enamel(tone, seed=0):
    """Old paint, kept clean: dust along the bottom and a little rust at the lowest edges."""
    base, dust, rust = linear(tone), linear('#a98a62'), linear(RUST)

    def color(p, n):
        c = base * (0.92 + 0.13 * wobble(p, 2.6, seed) + 0.04 * wobble(p, 22, seed)) + 0.03 * max(0, n[1])
        c = mix(c, dust, 0.42 * (1 - step(0.40, 0.86, p[1])) * (0.7 + 0.5 * wobble(p, 6, seed + 2)))
        return mix(c, rust, 0.75 * step(0.18, 0.42, wobble(p, 11, seed + 5)) * (1 - step(0.40, 0.66, p[1])))
    return color


def slab(*args, **settings):
    """There are a hundred boards here, so each has the simplest soft edge."""
    return kit.slab(*args, **{'segments': 1, **settings})


def painted(text, size, color):
    """Lettering as thin as paint, facing +z."""
    bpy.ops.object.text_add()
    thing = bpy.context.object
    thing.data.body, thing.data.size, thing.data.align_x, thing.data.align_y = text, size, 'CENTER', 'CENTER'
    thing.data.extrude, thing.data.resolution_u, thing.data.offset, thing.data.space_character = 0.002, 3, size * 0.022, 1.12
    bpy.ops.object.convert(target='MESH')
    thing = bpy.context.object
    for name in [u.name for u in thing.data.uv_layers]:
        thing.data.uv_layers.remove(thing.data.uv_layers[name])
    return finish(thing, color, 0.6)


def hull(rows, color, gloss, n=44):
    """A rounded box along z: (z, half width, bottom, top, squareness) for each ring."""
    rings = []
    for z, w, low, high, power in rows:
        ring = []
        for k in range(n):
            c, s = math.cos(k / n * TAU), math.sin(k / n * TAU)
            ring.append((math.copysign(abs(c) ** (2 / power), c) * w, (low + high) / 2 + math.copysign(abs(s) ** (2 / power), s) * (high - low) / 2, z))
        rings.append(ring)
    return finish(make('hull', *loft(rings)), color, gloss)


def lean(p, n=None):
    """The cab narrows and its windscreen leans back above the belt line."""
    up = max(0.0, p[1] - 1.24)
    return (p[0] * (1 - 0.19 * up), p[1], p[2] - up * (0.30 if p[2] > 0.3 else 0.30 * max(0, (p[2] + 0.34) / 0.64)))


def outline(half, r, at, count=9):
    """A rectangle with round corners, in a plane that `at` places."""
    pts = []
    for q, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for k in range(count):
            a = (q + k / (count - 1)) * math.pi / 2
            pts.append(at(sx * (half[0] - r) + math.cos(a) * r, sy * (half[1] - r) + math.sin(a) * r))
    return pts


def wheel(s):
    """On its axle along x, with the cap to the outside."""
    rubber = lambda p, n: linear('#332e2c') * (0.85 + 0.35 * wobble(p, 12, 1)) + linear('#8a6a48') * 0.20 * step(0.88, 1.0, math.hypot(p[0], p[2]) / R) * max(0, wobble(p, 7, 5) + 0.4)
    profile = [(0.25, -0.085), (0.27, -0.110), (0.335, -0.125), (0.392, -0.108), (0.412, -0.075), (0.418, 0), (0.412, 0.075), (0.392, 0.108), (0.335, 0.125), (0.27, 0.110), (0.25, 0.085)]
    around = [[(math.cos(k / 48 * TAU) * q, y, math.sin(k / 48 * TAU) * q) for k in range(48)] for q, y in profile + profile[:1]]
    things = [finish(make('tyre', *loft(around, False)), rubber, 0.18, 0.35)]
    for i in range(26):
        for side in (-1, 1):
            bar = slab((0.036, 0.085, 0.016), (0, 0, 0), rubber, 0.15, 0, grain=0.4)
            bar.data.transform(Matrix.Translation((side * 0.052, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
            bar.data.transform(Matrix.Translation((0, 0, 0.415)))
            bar.data.transform(Matrix.Rotation((i + (side > 0) * 0.5) / 26 * TAU, 4, 'X'))
            things.append(place([bar], turn=(0, 0, math.pi / 2))[0])
    # The white wall, a blue rim with round holes, and a chrome cap.
    wall = [[(math.cos(k / 48 * TAU) * q, y, math.sin(k / 48 * TAU) * q) for k in range(48)] for q, y in ((0.264, 0.104), (0.272, 0.117), (0.330, 0.131), (0.338, 0.126), (0.336, 0.10), (0.264, 0.104))]
    things.append(finish(make('wall', *loft(wall, False)), worn(CREAM, 3), 0.4))
    things.append(lathe([(0.001, 0.052), (0.13, 0.055), (0.165, 0.070), (0.205, 0.045), (0.232, 0.050), (0.246, 0.112), (0.262, 0.120), (0.270, 0.108), (0.256, 0.09), (0.256, -0.10), (0.001, -0.10)], 40, worn(BLUE, 5), 0.9))
    for i in range(10):
        a = i / 10 * TAU
        things.append(ball((math.cos(a) * 0.200, 0.046, math.sin(a) * 0.200), 0.017, DARK, 0.2, 10, (1, 0.35, 1)))
    things.append(lathe([(0.125, 0.052), (0.128, 0.078), (0.110, 0.100), (0.060, 0.122), (0.046, 0.124), (0.040, 0.136), (0.001, 0.142)], 30, CHROME, 1.0))
    return place(things, turn=(0, 0, -s * math.pi / 2))


def cab():
    outer = blend(0.05, brick((0, 1.20, 0.30), (0.76, 0.66, 0.64), 0.17), egg((0, 1.66, 0.28), (0.74, 0.27, 0.62)))
    room = brick((0, 1.24, 0.30), (0.695, 0.58, 0.575), 0.10)
    shell = carve(0.012, outer, room)
    for hole in (brick((0, 1.52, 0.98), (0.605, 0.185, 0.25), 0.085), brick((0, 1.52, 0.32), (1.1, 0.185, 0.40), 0.085), brick((0, 1.53, -0.40), (0.47, 0.145, 0.25), 0.075)):
        shell = carve(0.008, shell, hole)
    blue, cream, inside = enamel(BLUE, 1), worn(CREAM, 2), linear('#7b5a40')
    box = lambda p: room(p) < 0.022
    skin = surface('cab', shell, (-0.82, 0.48, -0.42), (0.82, 2.02, 1.02), 0.0185, 9000)
    things = [finish(skin, lambda p, n: inside * (0.8 + 0.3 * wobble(p, 5, 1)) if box(p) else mix(blue(p, n), cream(p, n), step(1.722, 1.728, p[1])), 0.9)]
    # The seam between the colours, frames round the windows and the bar in the windscreen.
    things.append(wire(outline((0.768, 0.648), 0.18, lambda x, z: (x, 1.725, 0.30 + z), 10), 0.014, CHROME, 1.0, 7, True))
    things.append(wire(outline((0.61, 0.19), 0.085, lambda x, y: (x, 1.52 + y, 0.935)), 0.017, CHROME, 1.0, 7, True))
    things.append(wire(outline((0.475, 0.15), 0.075, lambda x, y: (x, 1.53 + y, -0.342)), 0.014, CHROME, 1.0, 7, True))
    things.append(wire([(0, 1.33, 0.935), (0, 1.71, 0.935)], 0.017, CHROME, 1.0, 7))
    for s in (-1, 1):
        things.append(wire(outline((0.405, 0.19), 0.085, lambda z, y: (s * 0.762, 1.52 + y, 0.32 + z)), 0.015, CHROME, 1.0, 7, True))
        things.append(wire([(s * 0.752, 1.34, 0.56), (s * 0.752, 1.70, 0.56)], 0.011, CHROME, 1.0, 6))
        # Door: its seam, hinges, handle, a stripe and grandpa's lettering.
        things.append(wire(outline((0.425, 0.385), 0.09, lambda z, y: (s * 0.7595, 0.945 + y, 0.32 + z)), 0.0065, '#1d4a54', 0.3, 6, True))
        things += [slab((0.022, 0.055, 0.045), (s * 0.768, y, 0.752), CHROME, 0.9, 0.008) for y in (0.74, 1.14)]
        things.append(wire([(s * 0.762, 1.165, 0.06), (s * 0.800, 1.168, 0.05), (s * 0.802, 1.168, -0.05), (s * 0.795, 1.166, -0.065)], [0.014, 0.012, 0.014, 0.010], CHROME, 1.0, 8))
        for row, (text, size, y) in enumerate((("GRANDPA'S", 0.125, 1.00), ('RANCH', 0.165, 0.85))):
            things += place([painted(text, size, CREAM)], (s * 0.764, y, 0.35), (0, s * math.pi / 2, 0))
        # A round mirror on an arm.
        things.append(wire([(s * 0.75, 1.30, 0.80), (s * 0.90, 1.36, 0.84), (s * 0.94, 1.46, 0.84)], 0.010, CHROME, 1.0, 7))
        things += place([lathe([(0.001, 0.026), (0.05, 0.018), (0.078, 0.002), (0.080, -0.008), (0.072, -0.010), (0.001, -0.006)], 22, CHROME, 1.0)], (s * 0.945, 1.50, 0.845), (math.pi / 2, 0, 0))
        things.append(wire([(s * 0.10, 1.335, 0.955), (s * 0.30, 1.40, 0.952), (s * 0.46, 1.475, 0.948)], 0.007, DARK, 0.4, 6))
    # Inside: a bench, the dash, the wheel and a gear stick.
    things.append(finish(surface('bench', blend(0.04, brick((0, 0.96, 0.12), (0.62, 0.10, 0.26), 0.08), brick((0, 1.20, -0.16), (0.62, 0.24, 0.08), 0.07)), (-0.7, 0.82, -0.28), (0.7, 1.48, 0.42), 0.03, 1400), lambda p, n: linear('#a5522f') * (0.75 + 0.25 * (math.sin(p[0] * 42) > -0.75)) * (0.9 + 0.2 * wobble(p, 9, 2)), 0.4, 0.3))
    things.append(slab((1.20, 0.20, 0.12), (0, 1.22, 0.79), enamel(DEEP, 3), 0.8, 0.03, cuts=(4, 1, 1)))
    hoop = Matrix.Translation((-0.32, 1.345, 0.52)) @ Matrix.Rotation(-0.75, 4, 'X')
    at = [hoop @ __import__('mathutils').Vector((math.cos(k / 28 * TAU) * 0.175, 0, math.sin(k / 28 * TAU) * 0.175)) for k in range(28)]
    things += [wire(at, 0.013, CREAM, 0.8, 8, True), wire([(-0.32, 1.20, 0.74), (-0.32, 1.345, 0.52)], 0.018, DARK, 0.5)]
    things += [wire([at[0], at[14]], 0.009, CHROME, 0.9, 6), wire([at[7], (-0.32, 1.345, 0.52)], 0.009, CHROME, 0.9, 6)]
    things += [wire([(0.02, 0.80, 0.55), (0.03, 1.13, 0.42)], 0.009, CHROME, 0.9, 6), ball((0.03, 1.145, 0.415), 0.026, CREAM, 0.9, 12)]
    for thing in things:
        shape(thing, lean)
    return things


def nose():
    things = [hull([(0.84, 0.58, 0.60, 1.225, 4.2), (1.05, 0.565, 0.60, 1.235, 4.0), (1.35, 0.53, 0.60, 1.235, 3.6), (1.62, 0.485, 0.60, 1.215, 3.3), (1.82, 0.445, 0.60, 1.185, 3.0), (1.96, 0.405, 0.61, 1.140, 2.9), (2.04, 0.355, 0.63, 1.085, 2.8), (2.075, 0.29, 0.67, 1.02, 2.7), (2.085, 0.20, 0.72, 0.95, 2.6)], enamel(BLUE, 6), 0.95)]
    # The grille: chrome bars like a moustache, bent round a dark mouth.
    things.append(hull([(1.98, 0.385, 0.625, 0.985, 2.8), (2.07, 0.360, 0.640, 0.970, 2.7), (2.105, 0.29, 0.675, 0.935, 2.6), (2.115, 0.12, 0.76, 0.85, 2.4)], DARK, 0.3))
    for i in range(5):
        y = 0.672 + i * 0.066
        half = 0.385 * (1 - abs((i - 2) / 3.1) ** 2.6)
        things.append(wire([(x, y, 2.150 - 0.95 * x * x) for x in np.linspace(-half, half, 13)], [0.008] + [0.017] * 11 + [0.008], CHROME, 1.0, 8))
    things.append(wire([(math.cos(k / 40 * TAU) * 0.405, 0.805 + math.sin(k / 40 * TAU) * 0.198, 2.105 - 0.75 * (math.cos(k / 40 * TAU) * 0.405) ** 2) for k in range(40)], 0.021, CHROME, 1.0, 8, True))
    # A ridge along the hood with a small carrot on the end, where others have a leaping deer.
    things.append(wire([(0, 1.238, 0.98), (0, 1.247, 1.35), (0, 1.226, 1.65), (0, 1.190, 1.86)], [0.008, 0.014, 0.014, 0.010], CHROME, 1.0, 8))
    things.append(wire([(0, 1.215, 1.80), (0, 1.232, 1.88), (0, 1.243, 1.96), (0, 1.248, 2.05)], [0.022, 0.030, 0.021, 0.004], CHROME, 1.0, 12))
    things += [wire([(0, 1.215, 1.80), (x, 1.258, 1.72), (x * 1.7, 1.272, 1.66)], [0.010, 0.013, 0.003], CHROME, 1.0, 7) for x in (-0.028, 0, 0.028)]
    for s in (-1, 1):
        for i in range(4):  # louvres
            things.append(wire([(s * (0.545 - i * 0.004), 1.07 - i * 0.047, 1.08), (s * (0.505 - i * 0.004), 1.07 - i * 0.047, 1.45)], 0.010, CHROME, 1.0, 6))
    return things


def fender(s, front):
    z = AXLES[0 if front else 1]
    if front:
        body = blend(0.07, egg((s * 0.73, 0.70, z + 0.06), (0.275, 0.375, 0.76)), stroke([(s * 0.80, 0.74, 0.90), (s * 0.80, 0.56, 0.62), (s * 0.80, 0.46, 0.40)], [0.13, 0.080, 0.030]))
    else:
        body = blend(0.05, egg((s * 0.82, 0.72, z - 0.02), (0.215, 0.345, 0.69)), stroke([(s * 0.80, 0.60, -0.92), (s * 0.80, 0.47, -0.66)], [0.10, 0.035]))
        body = carve(0.02, body, lambda p: s * p[..., 0] - 0.70)
    body = carve(0.03, body, lambda p: np.hypot(p[..., 1] - 0.44, p[..., 2] - z) - 0.50)
    body = carve(0.02, body, lambda p: p[..., 1] - 0.42)
    low, high = sorted((s * 0.42, s * 1.06))
    things = [finish(surface('fender', body, (low, 0.36, z - 1.0), (high, 1.14, z + 0.92), 0.021, 3000), enamel(BLUE, 8 + s + front), 0.95)]
    things.append(finish(make('lining', *loft([[(x, 0.44 + math.sin(a) * 0.505, z + math.cos(a) * 0.505) for a in np.linspace(0.05, math.pi - 0.05, 18)] + [(x, 0.44 + math.sin(a) * 0.485, z + math.cos(a) * 0.485) for a in np.linspace(math.pi - 0.05, 0.05, 18)] for x in (s * (0.45 if front else 0.68), s * 0.86)])), DARK, 0.1))
    return things


def lamp(s):
    pod = [lathe([(0.001, -0.20), (0.05, -0.185), (0.10, -0.12), (0.128, -0.03), (0.132, 0.02)], 26, enamel(BLUE, 3), 0.95),
           lathe([(0.130, 0.012), (0.146, 0.020), (0.150, 0.036), (0.140, 0.052), (0.120, 0.050), (0.118, 0.03)], 30, CHROME, 1.0),
           lathe([(0.122, 0.038), (0.110, 0.066), (0.070, 0.086), (0.001, 0.094)], 28, lambda p, n: mix(linear('#ffe39a'), linear('#fffbe8'), step(0.02, 0.11, math.hypot(p[0], p[2]))) * (0.94 + 0.08 * math.cos(p[0] * 150)), 1.0)]
    return place(pod, (s * 0.665, 0.965, 1.985), (math.pi / 2 - 0.05, 0, 0))


def bed():
    things = [slab((1.46, 0.07, 1.96), (0, 0.90, -1.28), grained(WOOD, 1, 2), 0.25, 0.01, cuts=(8, 1, 6), grain=0.6)]
    things += [slab((0.012, 0.006, 1.94), (-0.55 + i * 0.22, 0.937, -1.28), DARK, 0.1, 0) for i in range(6)]
    # A steel sill, stakes and planks with a little air between them.
    for s in (-1, 1):
        things.append(slab((0.09, 0.13, 2.02), (s * 0.765, 0.905, -1.28), enamel(BLUE, 4 + s), 0.9, 0.025, cuts=(1, 2, 8)))
        for z in (-0.36, -1.28, -2.20):
            things.append(slab((0.055, 0.70, 0.085), (s * 0.735, 1.30, z), grained('#8f5f35', 3 + z, 1), 0.25, 0.012, cuts=(1, 5, 1), grain=0.6))
        for i in range(3):
            y = 1.06 + i * 0.215
            things.append(slab((0.036, 0.165, 2.02), (s * 0.785, y, -1.28), grained(('#c08950', WOOD, '#c99257')[i], i * 3 + s, 2), 0.25, 0.012, cuts=(1, 2, 12), grain=0.6))
            things += [ball((s * 0.806, y, z), 0.013, '#6a625c', 0.7, 8, (0.6, 1, 1)) for z in (-0.36, -1.28, -2.20)]
    for z, seed in ((-0.29, 5), (-2.27, 9)):
        for i in range(3):
            things.append(slab((1.50, 0.165, 0.036), (0, 1.06 + i * 0.215, z), grained((WOOD, '#c99257', '#bd8449')[i], i + seed), 0.25, 0.012, cuts=(9, 2, 1), grain=0.6))
    things += [slab((0.05, 0.62, 0.045), (x, 1.27, -2.302), '#6a625c', 0.5, 0.01, cuts=(1, 4, 1)) for x in (-0.42, 0.42)]
    # Two slatted crates and a milk can. The rest is free for what you sell.
    for k, (x, z, turn, w) in enumerate(((-0.36, -0.66, 0.10, 0.56), (0.32, -0.70, -0.16, 0.52))):
        box = [slab((w, 0.02, 0.44), (0, 0.02, 0), grained('#a8743e', k), 0.2, 0.004, cuts=(4, 1, 3), grain=0.6)]
        for i in range(3):
            for q in (-1, 1):
                box.append(slab((w, 0.095, 0.018), (0, 0.075 + i * 0.112, q * 0.225), grained(('#d3a063', '#c48f52', '#dcae72')[i], k * 5 + i + q), 0.2, 0.004, cuts=(5, 1, 1), grain=0.6))
                box.append(slab((0.018, 0.095, 0.45), (q * w / 2, 0.075 + i * 0.112, 0), grained(('#c48f52', '#dcae72', '#d3a063')[i], k * 7 + i + q, 2), 0.2, 0.004, cuts=(1, 1, 4), grain=0.6))
        box += [slab((0.035, 0.36, 0.035), (a * (w / 2 - 0.028), 0.185, b * 0.198), grained('#a8743e', 4, 1), 0.2, 0.005, cuts=(1, 3, 1), grain=0.6) for a in (-1, 1) for b in (-1, 1)]
        things += place(box, (x, 0.935, z), (0, turn, 0))
    things.append(lathe([(0.001, 0.935), (0.135, 0.935), (0.148, 0.95), (0.148, 1.26), (0.140, 1.31), (0.088, 1.40), (0.086, 1.47), (0.112, 1.49), (0.112, 1.51), (0.095, 1.525), (0.040, 1.54), (0.036, 1.565), (0.001, 1.57)], 26, worn('#c3c7c4', 4), 0.85, (0.50, 0, -2.02)))
    things += [wire([(0.50 + s * 0.135, 1.31, -2.02), (0.50 + s * 0.200, 1.35, -2.02), (0.50 + s * 0.190, 1.25, -2.02), (0.50 + s * 0.147, 1.21, -2.02)], 0.011, '#9da19e', 0.8, 7) for s in (-1, 1)]
    return things


def bumper(z, way, wide):
    curve = lambda x: z - way * 0.16 * abs(x / wide) ** 2.4
    rows = []
    for x in np.linspace(-wide, wide, 25):
        tall = 0.066 * (1 - 0.25 * abs(x / wide) ** 6)
        rows.append([(x, 0.50 + math.sin(a) * tall, curve(x) + way * (math.cos(a) * 0.022 + 0.012 * (abs(math.sin(a)) < 0.3))) for a in (k / 14 * TAU for k in range(14))])
    things = [finish(make('bumper', *loft(rows)), CHROME, 1.0)]
    things += [finish(surface('guard', egg((x, 0.525, curve(x) + way * 0.018), (0.034, 0.115, 0.036)), (x - 0.05, 0.38, z - 0.12), (x + 0.05, 0.66, z + 0.12), 0.013, 300), CHROME, 1.0) for x in (-0.34, 0.34)]
    things += [slab((0.05, 0.05, 0.26), (x, 0.52, z - way * 0.15), DARK, 0.3, 0.01) for x in (-0.34, 0.34)]
    return things


def truck():
    things = cab() + nose() + bed() + bumper(2.27, 1, 0.93) + bumper(-2.42, -1, 0.88)
    things += [slab((0.13, 0.13, 4.35), (x, 0.55, -0.08), worn('#3b3533', 2), 0.25, 0.02, cuts=(1, 1, 6)) for x in (-0.34, 0.34)]
    for z in AXLES:
        things.append(wire([(-0.72, R, z), (0, R, z), (0.72, R, z)], 0.045, worn('#3b3533', 1), 0.3, 10))
    for s in (-1, 1):
        things += fender(s, True) + fender(s, False) + lamp(s)
        # The running board, with ribs to step on.
        things.append(slab((0.27, 0.05, 1.16), (s * 0.835, 0.425, -0.09), enamel(BLUE, 5), 0.8, 0.018, cuts=(1, 1, 5)))
        things += [slab((0.020, 0.012, 1.02), (s * (0.75 + i * 0.042), 0.453, -0.09), DARK, 0.2, 0.004, cuts=(1, 1, 3)) for i in range(5)]
        things.append(wire([(s * 0.978, 0.44, -0.66), (s * 0.978, 0.44, 0.48)], 0.012, CHROME, 1.0, 7))
        # Tail lamps.
        things += place([lathe([(0.001, -0.03), (0.052, -0.02), (0.060, 0.01), (0.054, 0.022), (0.048, 0.016)], 18, CHROME, 1.0), lathe([(0.050, 0.014), (0.036, 0.036), (0.001, 0.044)], 18, '#d8341f', 1.0)], (s * 0.70, 0.74, -2.31), (-math.pi / 2, 0, 0))
    # A number plate, and the exhaust.
    things += [slab((0.36, 0.15, 0.014), (0, 0.72, -2.325), CREAM, 0.6, 0.012), slab((0.30, 0.10, 0.018), (0, 0.72, -2.328), '#3f8a46', 0.6, 0.008)]
    things += place([painted('OLD 1', 0.088, CREAM)], (0, 0.72, -2.34), (0, math.pi, 0))
    things.append(wire([(0.52, 0.36, -1.0), (0.52, 0.35, -1.9), (0.54, 0.34, -2.30)], 0.028, worn('#8a857f', 2), 0.6, 10))
    return things


def save(name, build, reach, floor, far):
    if not ONLY or name in ONLY:
        things = build()
        shade(things, reach, floor, 0.9)
        write(OUT, name, things, far)


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    save('truck', truck, 0.30, 0.0, 0.2)
    save('truck-wheel', lambda: wheel(1), 0.10, None, 0.2)  # turned round for the other side
