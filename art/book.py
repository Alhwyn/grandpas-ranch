"""Models the story book of the opening, the candle beside it, the last seed and the tax man's stamp: python book.py <folder>
Name some after `--` to make only those, such as `-- seed`.
"""
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import TAU, ball, blend, egg, finish, lathe, linear, loft, make, mix, modify, shade, slab, step, stroke, surface, wire, wobble, write

OUT = sys.argv[1]
ONLY = sys.argv[3:]
BRASS = '#f2b63c'
GOLD, GOLD_DARK = linear(BRASS), linear('#a8661a')
PAPER, PAPER_OLD, INK = linear('#fbeccb'), linear('#d9b57c'), linear('#7a4f34')
LEATHER, LEATHER_DARK = linear('#8c2f2a'), linear('#4a1720')
WIDE, DEEP = 7.2, 4.8  # one page: from the spine out, and half of it from top to bottom


def lie(u):
    """How high the paper lies, from the spine (0) to the edge (1)."""
    return 0.24 + 0.36 * step(0.0, 0.16, u) + 0.05 * math.sin(u * math.pi) - 0.10 * u


def page(side):
    nx, nz = 78, 112
    top = [[(side * (0.02 + WIDE * i / nx), lie(i / nx), -DEEP + 2 * DEEP * k / nz) for k in range(nz + 1)] for i in range(nx + 1)]
    verts = [p for row in top for p in row]
    faces = [(i * (nz + 1) + k, i * (nz + 1) + k + 1, (i + 1) * (nz + 1) + k + 1, (i + 1) * (nz + 1) + k) for i in range(nx) for k in range(nz)]
    # The block of pages below, layer upon layer at the edge.
    rim = [i * (nz + 1) for i in range(nx + 1)] + [nx * (nz + 1) + k for k in range(1, nz + 1)] + [i * (nz + 1) + nz for i in range(nx - 1, -1, -1)]
    layers = 7
    last = rim
    for j in range(1, layers + 1):
        f = j / layers
        new = []
        for r in rim:
            x, y, z = verts[r]
            new.append(len(verts))
            verts.append((x * (1 + 0.004 * (j % 2)), mix(y, 0.11, f), z * (1 + 0.004 * (j % 2))))
        faces += [(last[a], last[a + 1], new[a + 1], new[a]) for a in range(len(rim) - 1)]
        last = new

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(PAPER, PAPER_OLD, 0.22 * (0.5 + 0.5 * wobble(p, 0.7, 3)) + 0.6 * step(0.86, 1.02, max(x / WIDE, abs(z) / DEEP)) + 0.35 * step(0.10, 0.0, x / WIDE))
        if abs(n[1]) < 0.5:
            return mix(PAPER_OLD, PAPER, 0.5 + 0.5 * math.sin(y * 190))
        # A gold frame, and lines of an old hand at the foot of the page.
        edge = min(x - 0.62, WIDE - 0.42 - x, DEEP - 0.42 - abs(z))
        c = mix(c, GOLD_DARK, 0.75 * step(0.075, 0.03, abs(edge)))
        return c
    thing = finish(make('page', verts, faces), color, 0.12, 0.10, 0.25)
    return thing


def tome():
    things = [page(-1), page(1)]

    def hide(p, n):
        grain = 0.5 + 0.5 * wobble(p, 2.2, 1)
        worn = step(0.90, 1.0, max(abs(p[0]) / (WIDE + 0.45), abs(p[2]) / (DEEP + 0.4)))
        return mix(LEATHER_DARK, LEATHER, 0.35 + 0.65 * grain) * (1 + 0.55 * worn)
    for s in (-1, 1):
        things.append(slab((WIDE + 0.42, 0.16, DEEP * 2 + 0.75), (s * (WIDE + 0.42) / 2, 0.08, 0), hide, 0.45, 0.06, cuts=(14, 1, 18), grain=0.5))
        for z in (-1, 1):  # gold corners
            x0, z0 = s * (WIDE + 0.46), z * (DEEP + 0.42)
            steps = 10
            rows = [[(x0 - s * 1.15 * i / steps, 0.175 + 0.03 * math.sin(math.pi * k / steps), z0 - z * 1.15 * k / steps * (1 - i / steps)) for k in range(steps + 1)] for i in range(steps)]
            verts = [p for row in rows for p in row]
            faces = [(i * (steps + 1) + k, i * (steps + 1) + k + 1, (i + 1) * (steps + 1) + k + 1, (i + 1) * (steps + 1) + k) for i in range(steps - 1) for k in range(steps)]
            corner = make('corner', verts, faces)
            modify(corner, 'SOLIDIFY', thickness=0.05)
            things.append(finish(corner, lambda p, n: mix(GOLD_DARK, GOLD, 0.6 + 0.4 * wobble(p, 3, 2)), 0.9))
            things.append(ball((x0 - s * 0.36, 0.215, z0 - z * 0.36), 0.085, BRASS, 0.95, 14, (1, 0.6, 1)))
    # A ribbon out of the spine, over the front edge.
    line = [(0.05, 0.40, -DEEP + 0.4), (0.10, 0.31, 0), (0.12, 0.34, DEEP - 0.5), (0.22, 0.42, DEEP + 0.05), (0.42, 0.24, DEEP + 0.5), (0.55, 0.03, DEEP + 0.95), (0.42, 0.025, DEEP + 1.8)]
    rings = []
    pts = []
    for a, b in zip(line, line[1:]):
        for k in range(8):
            pts.append(mix(np.array(a), np.array(b), k / 8))
    for p in pts:
        rings.append([tuple(p + np.array(d)) for d in ((-0.17, 0, 0), (0.17, 0, 0), (0.17, 0.022, 0), (-0.17, 0.022, 0))])
    things.append(finish(make('ribbon', *loft(rings)), lambda p, n: mix(linear('#1e6f7a'), linear('#49a7ac'), 0.5 + 0.5 * wobble(p, 3, 5)), 0.45, 0.2, 0.2))
    shade(things, 1.1, 0.0, 0.85)
    write(OUT, 'tome', things)


def planks():
    things = []
    for i in range(13):
        x = (i - 6) * 3.4

        def wood(p, n, i=i):
            ring = 0.5 + 0.5 * math.sin((p[0] * 2.2 + 0.7 * wobble((p[0], 0, p[2] * 0.12), 0.8, i)) * 5 + i)
            fine = 0.5 + 0.5 * wobble((p[0] * 4, 0, p[2] * 0.25), 1.6, i * 3)
            return mix(linear('#3f2219'), linear('#8a5231'), 0.18 + 0.42 * ring + 0.35 * fine) * (0.85 + 0.25 * ((i * 7) % 5) / 5)
        things.append(slab((3.34, 0.5, 40), (x, -0.25, 0), wood, 0.42, 0.07, cuts=(12, 1, 44), grain=0.6))
    write(OUT, 'planks', things)


def candle():
    drip = lambda a, y: 0.05 * max(0, math.sin(a * 3 + 1)) * step(0.4, 1.6, y) + 0.035 * max(0, math.sin(a * 5 + 4)) * step(1.0, 1.7, y)
    sides = 40
    rings = []
    for r, y in [(0.50, 0.12), (0.47, 0.3), (0.45, 0.8), (0.44, 1.2), (0.45, 1.6), (0.46, 1.75), (0.43, 1.83), (0.36, 1.80), (0.22, 1.72), (0.02, 1.70)]:
        rings.append([(math.cos(a) * (r + (drip(a, y) if y < 1.8 else 0)), y + (0.05 * math.sin(a * 2) if y > 1.5 and r > 0.3 else 0), math.sin(a) * (r + (drip(a, y) if y < 1.8 else 0))) for a in np.linspace(0, TAU, sides, endpoint=False)])
    wax = finish(make('wax', *loft(rings)), lambda p, n: mix(linear('#e9c68f'), linear('#fff1cf'), step(0.2, 1.8, p[1])), 0.55, 0.05, 1.0)
    things = [wax,
              lathe([(0.02, 0.0), (0.95, 0.0), (1.05, 0.08), (1.02, 0.17), (0.88, 0.12), (0.55, 0.12), (0.02, 0.13)], 44, BRASS, 0.9),
              wire([(0, 1.68, 0), (0.01, 1.85, 0), (0.05, 1.98, 0)], 0.022, '#2b1a18', 0.1, 7),
              wire([(0.98 + 0.26 * math.cos(a), 0.22 + 0.2 * math.sin(a), 0) for a in np.linspace(-2.4, 2.4, 18)], 0.05, BRASS, 0.9, 8)]
    shade(things, 0.6, 0.0, 0.7)
    write(OUT, 'candle', things)


def seed():
    body = blend(0.10, egg((0, 0.34, 0), (0.30, 0.34, 0.26)), stroke([(0, 0.55, 0), (0.02, 0.78, 0), (0.09, 0.92, 0)], [0.17, 0.07, 0.025]))

    def color(p, n):
        a = math.atan2(p[2], p[0])
        curl = abs(math.sin(a * 1.5 + p[1] * 7.0 + 0.3 * wobble(p, 4, 1)))
        c = mix(linear('#6b3a1c'), linear('#b8742f'), 0.5 + 0.5 * wobble(p, 7, 2))
        return mix(linear('#ffe27a'), c, step(0.05, 0.24, curl))
    write(OUT, 'seed', [finish(surface('seed', body, (-0.4, -0.08, -0.36), (0.4, 1.02, 0.36), 0.022, 5000), color, 0.75, 0.05, 0.4)])


def stamp():
    """A rubber stamp for very large sums. The handle stands on y."""
    dark, light = linear('#3d1c17'), linear('#8f4a2a')
    wood = lambda p, n: mix(dark, light, 0.35 + 0.5 * (0.5 + 0.5 * math.sin(p[1] * 16 + 3 * wobble(p, 3, 2))))
    things = [
        slab((2.5, 0.16, 1.3), (0, 0.08, 0), '#c22f24', 0.35, 0.04, cuts=(6, 1, 4), grain=0.2),
        slab((2.62, 0.34, 1.42), (0, 0.33, 0), wood, 0.6, 0.09, cuts=(10, 2, 6), grain=0.3),
        slab((1.9, 0.05, 0.75), (0, 0.51, 0), BRASS, 0.92, 0.02, cuts=(4, 1, 3)),
        lathe([(0.02, 0.5), (0.36, 0.5), (0.34, 0.6), (0.2, 0.74), (0.15, 0.98), (0.17, 1.2), (0.30, 1.45), (0.37, 1.68), (0.33, 1.9), (0.18, 2.03), (0.02, 2.06)], 36, wood, 0.7, grain=0.3),
        lathe([(0.02, 0.66), (0.29, 0.66), (0.30, 0.7), (0.28, 0.74), (0.02, 0.74)], 36, BRASS, 0.95),
    ]
    shade(things, 0.6, 0.0, 0.8)
    write(OUT, 'stamp', things)


for name, build in {'tome': tome, 'planks': planks, 'candle': candle, 'seed': seed, 'stamp': stamp}.items():
    if not ONLY or name in ONLY:
        build()
