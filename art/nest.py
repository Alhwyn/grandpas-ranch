"""Models the eggs that animals hatch from, and the nest: python nest.py <folder>.
Name some after `--` to make only those."""
import math
import sys

import bpy
import numpy as np

from crops import GOLDEN
from kit import TAU, ball, blend, egg, finish, lathe, linear, loft, make, mix, shade, soft, step, stroke, surface, wire, wobble, write
from machines import place


def feather(at, out, down, size, color, thick=0.22, gloss=0.25):
    """One flat rounded feather lying on the body: `out` is away from it, `down` where it points."""
    out, down = np.array(out, float), np.array(down, float)
    out /= np.linalg.norm(out)
    down = down - out * (down @ out)
    down /= np.linalg.norm(down)
    side = np.cross(out, down)
    n, rings = 12, []
    for t, w in ((0.0, 0.10), (0.15, 0.55), (0.45, 0.95), (0.70, 1.0), (0.88, 0.70), (1.0, 0.12)):
        lift = 0.10 * size * math.sin(t * math.pi) + 0.10 * size * t
        rings.append([tuple(np.array(at) + down * size * (t * 1.25 - 0.3) + side * size * 0.42 * w * math.cos(k / n * TAU) + out * (lift + size * thick * 0.5 * w * math.sin(k / n * TAU))) for k in range(n)])
    return finish(make('feather', *loft(rings)), color, gloss, 0.5, 0.15)


# ---- Eggs and the nest ----

def speckled():
    spots = [(np.array((math.cos(i * GOLDEN) * math.sin(b), math.cos(b), math.sin(i * GOLDEN) * math.sin(b))), 0.10 + 0.14 * ((i * 37) % 10) / 10) for i in range(70) for b in (math.acos(1 - 2 * (i + 0.5) / 70),)]

    def color(p, n):
        d = np.array((p[0] / 0.13, (p[1] - 0.17) / 0.17, p[2] / 0.13)); d /= np.linalg.norm(d) + 1e-9
        near = max(step(-0.03, 0.03, r - math.sqrt(max(0, 2 - 2 * (d @ q)))) for q, r in spots)
        return mix(linear('#f7e6c8'), linear('#b98352'), near * 0.8)
    rows = [(max(0.0008, 0.13 * math.sin(t) * (1.05 - 0.16 * (1 - math.cos(t)) / 2)), 0.17 - math.cos(t) * 0.17) for t in np.linspace(0, math.pi, 64)]
    return [lathe(rows, 96, color, 0.55)]


def striped():
    rows = [(max(0.0008, 0.17 * math.sin(t) * (1.05 - 0.16 * (1 - math.cos(t)) / 2)), 0.22 - math.cos(t) * 0.22) for t in np.linspace(0, math.pi, 90)]
    wave = lambda p: p[1] + 0.022 * math.sin(math.atan2(p[2], p[0]) * 7)
    return [lathe(rows, 112, lambda p, n: mix(linear('#8fd0c8'), linear('#fff4dc'), step(-0.28, 0.28, math.sin(wave(p) * 46))), 0.7)]


def golden():
    rows = [(max(0.0008, 0.20 * math.sin(t) * (1.05 - 0.16 * (1 - math.cos(t)) / 2)), 0.26 - math.cos(t) * 0.26) for t in np.linspace(0, math.pi, 40)]
    gold = lambda p, n: linear('#ffc02e') * (0.90 + 0.18 * wobble(p, 9, 1))
    things = [lathe(rows, 60, gold, 1.0)]
    # Scales, for whatever is inside.
    for row in range(11):
        b = 0.22 + row * 0.262
        count = max(4, round(17 * math.sin(b)))
        for k in range(count):
            a = (k + 0.5 * (row % 2)) / count * TAU
            out = np.array((math.cos(a) * math.sin(b), math.cos(b), math.sin(a) * math.sin(b)))
            r = 0.20 * math.sin(b) * (1.05 - 0.16 * (1 + math.cos(b)) / 2)
            at = (math.cos(a) * r, 0.26 + math.cos(b) * 0.26, math.sin(a) * r)
            down = np.array((math.cos(a) * math.cos(b), -math.sin(b), math.sin(a) * math.cos(b)))
            things.append(feather(at, out, down, 0.082, lambda p, n, t=('#ffc637', '#ffb41e', '#ffd25a')[(k + row) % 3]: linear(t), 0.13, 1.0))
    return things


def nest():
    things = []
    rng = np.random.default_rng(6)
    tones = ('#e8c15a', '#d6a63e', '#f2d683', '#c08f34')
    for i in range(230):
        a = rng.random() * TAU
        layer = rng.random()
        r = 0.30 + 0.10 * math.sin(layer * math.pi) * (1 if i % 2 else -0.35) + 0.02 * rng.random()
        y = 0.03 + 0.17 * layer
        long = 0.16 + 0.12 * rng.random()
        pts = []
        for t in (-0.5, 0, 0.5):
            b = a + t * long / r
            pts.append((math.cos(b) * (r + (0.025 * rng.normal())), y + 0.018 * rng.normal(), math.sin(b) * (r + 0.02 * rng.normal())))
        things.append(wire(pts, [0.005, 0.0085, 0.004], tones[i % 4], 0.3, 5))
    things.append(lathe([(0.001, 0.02), (0.30, 0.02), (0.37, 0.08), (0.36, 0.15), (0.29, 0.14), (0.20, 0.06), (0.001, 0.045)], 30, lambda p, n: linear('#b98a35') * (0.8 + 0.4 * abs(wobble(p, 30, 1))), 0.1, grain=0.8))
    return things


SETS = {'egg-speckled': (speckled, 0.05), 'egg-striped': (striped, 0.05), 'egg-golden': (golden, 0.05), 'nest': (nest, 0.10)}


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder, chosen = sys.argv[1], sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['']
    for name, (build, reach) in SETS.items():
        if any(name.startswith(c) for c in chosen):
            things = build()
            shade(things, reach, None, 0.75)
            write(folder, name, things, 0.12)
