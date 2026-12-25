"""Models the farm animals, their eggs and the nest: python animals.py <folder>.
Name some after `--` to make only those. Animals face +z and stand on y 0; heads and legs are
saved round the point they turn about."""
import math
import sys

import bpy
import numpy as np

from crops import GOLDEN
from kit import TAU, ball, blend, egg, finish, lathe, linear, loft, make, mix, shade, soft, step, stroke, surface, wire, wobble, write
from machines import place


def tone(*stops):
    """Colours by height or along any line: each stop is (value, hex); `along` picks the value from a point."""
    values, colors = [s[0] for s in stops], np.array([linear(s[1]) for s in stops])
    return lambda v: np.array([np.interp(v, values, colors[:, k]) for k in range(3)])


def move(things, at):
    return place(things, at)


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


def eye(at, r, look, iris='#3a2416', white=True):
    """A big glossy eye that looks along `look`."""
    look = np.array(look, float) / np.linalg.norm(look)
    at = np.array(at, float)
    things = [ball(at, r, '#fffdf6', 1.0, 20)] if white else []
    things.append(ball(at + look * r * 0.34, r * 0.74, iris, 1.0, 18))
    things.append(ball(at + look * r * 0.55, r * 0.56, '#120d0c', 1.0, 16))
    up = np.array((0.25, 0.75, 0.0))
    things.append(ball(at + look * r * 0.95 + up * r * 0.34, r * 0.17, '#ffffff', 1.0, 9))
    return things


# ---- The hen ----

RUST, HONEY, MILK = '#c0622a', '#e9a24e', '#fff0d6'
HEN_NECK = (0, 0.330, 0.105)


def hen_body():
    form = blend(0.07, egg((0, 0.235, 0.0), (0.142, 0.130, 0.175)), egg((0, 0.285, 0.085), (0.098, 0.105, 0.090)), stroke([(0, 0.27, -0.10), (0, 0.36, -0.185)], [0.088, 0.045]))
    body = surface('body', form, (-0.2, 0.06, -0.28), (0.2, 0.46, 0.24), 0.0085, 9000)
    chest = tone((-0.2, RUST), (0.02, '#d67f38'), (0.12, HONEY), (0.20, MILK))
    things = [finish(body, lambda p, n: chest(p[2] + (0.20 - p[1]) * 0.45) * (0.93 + 0.18 * wobble(p, 26, 2)), 0.25, 0.7, 0.1)]
    # Rows of feathers on the breast and the back.
    for row in range(5):
        y = 0.345 - row * 0.042
        for k in range(-4, 5):
            a = (k + 0.5 * (row % 2)) * 0.30
            out = np.array((math.sin(a), -0.10 + 0.05 * row * -1, math.cos(a)))
            r = 0.100 + 0.052 * math.sin(min(1, (row + 1.2) / 4) * math.pi / 2)
            at = np.array((math.sin(a) * r * 0.98, y, math.cos(a) * r * 1.03 + 0.045 - row * 0.004))
            c = chest(at[2] + (0.20 - at[1]) * 0.45) * (0.96 + 0.09 * math.sin(k * 5 + row * 3))
            things.append(feather(at, out, (0, -1, 0), 0.046, lambda p, n, c=c, y=y: c * (0.90 + 0.12 * step(y - 0.045, y, p[1]))))
    # And down the back, from the tail to the neck.
    for row in range(6):
        z = -0.150 + row * 0.040
        for k in range(-3, 4):
            a = (k + 0.5 * (row % 2)) * 0.34
            r = 0.128 - 0.02 * abs(row - 2) * 0.4
            y0 = 0.235 + (0.030 if row == 0 else 0.012 if row == 1 else 0.018 * max(0, row - 3))
            c = linear((RUST, '#cc7030', '#b65a26')[(k + row * 2) % 3])
            things.append(feather((math.sin(a) * r, y0 + math.cos(a) * r * 0.98, z), (math.sin(a), math.cos(a), 0), (0, 0.12, -1), 0.056, lambda p, n, c=c: c * (0.93 + 0.14 * wobble(p, 30, 1))))
    # Wings: three layers, tips dark.
    for s in (-1, 1):
        for layer, (count, size, y, z0, tint) in enumerate(((6, 0.092, 0.225, -0.110, '#9c4a1e'), (6, 0.078, 0.262, -0.070, '#c0622a'), (5, 0.064, 0.297, -0.025, '#dd8a40'))):
            for k in range(count):
                z = z0 + k * 0.030
                x = 0.146 - 0.9 * (z - 0.0) ** 2 - (y - 0.235) * 0.22 + layer * 0.007
                things.append(feather((s * x, y - 0.004 * k, z), (s, 0.10, 0), (0, -0.55, -1), size, lambda p, n, t=tint: linear(t) * (0.92 + 0.14 * wobble(p, 30, 1))))
        things.append(ball((s * 0.128, 0.292, 0.060), 0.052, lambda p, n: linear('#dd8a40') * (0.94 + 0.15 * wobble(p, 30, 1)), 0.25, 16, (0.55, 0.85, 1.0)))
    # A proud fan of a tail.
    for k in range(9):
        a = (k - 4) * 0.27
        root = np.array((math.sin(a) * 0.022, 0.345, -0.150))
        tip = np.array((math.sin(a) * 0.125, 0.345 + math.cos(a) * 0.135, -0.245 - 0.02 * math.cos(a * 2)))
        d = tip - root
        things.append(feather(root + d * 0.35, np.cross((1, 0, 0), d) + np.array((math.sin(a), 0, 0)) * 0.05, d, 0.150, (lambda p, n: linear('#6e2f16') * (0.9 + 0.2 * wobble(p, 24, 1))) if k % 2 else (lambda p, n: linear('#a8501f') * (0.9 + 0.2 * wobble(p, 24, 1))), 0.16, 0.4))
    return things


def hen_head():
    form = blend(0.045, egg((0, 0.075, 0.022), (0.066, 0.068, 0.066)), stroke([(0, -0.045, -0.030), (0, 0.06, 0.012)], [0.080, 0.052]))
    neck = tone((-0.09, HONEY), (0.0, '#f3c078'), (0.05, MILK))
    things = [finish(surface('head', form, (-0.13, -0.14, -0.13), (0.13, 0.17, 0.12), 0.0062, 6000), lambda p, n: neck(p[1]) * (0.95 + 0.14 * wobble(p, 30, 4)), 0.3, 0.5, 0.15)]
    # A ruff of feathers where the neck meets the body.
    for row in range(2):
        for k in range(13):
            a = k / 13 * TAU + row * 0.24
            r = 0.066 + row * 0.012
            things.append(feather((math.sin(a) * r, 0.002 - row * 0.034, math.cos(a) * r * 0.95 - 0.018 - row * 0.004), (math.sin(a), 0.25, math.cos(a)), (0, -1, 0), 0.046, lambda p, n, t=('#f6cf92', '#eeb264')[row]: linear(t)))
    red = lambda p, n: linear('#df2f2a') * (0.90 + 0.15 * wobble(p, 30, 1))
    comb = blend(0.012, stroke([(0, 0.130, 0.056), (0, 0.142, 0.012), (0, 0.118, -0.034)], [0.013, 0.016, 0.010]), egg((0, 0.160, 0.050), (0.0105, 0.022, 0.0145)), egg((0, 0.176, 0.018), (0.0115, 0.027, 0.0165)), egg((0, 0.158, -0.018), (0.0105, 0.023, 0.015)))
    things.append(finish(surface('comb', comb, (-0.03, 0.09, -0.06), (0.03, 0.215, 0.085), 0.0036, 2600), red, 0.6, 0.2, 0.5))
    for s in (-1, 1):
        things.append(ball((s * 0.013, 0.012, 0.088), 0.0165, red, 0.6, 14, (0.75, 1.45, 0.7)))
        things += eye((s * 0.040, 0.090, 0.064), 0.0205, (s * 0.30, -0.02, 0.95), '#7a3d14')
        things.append(ball((s * 0.052, 0.058, 0.062), 0.0125, '#f59a86', 0.2, 12, (0.7, 0.75, 0.8)))
    beak = lambda p, n: linear('#ffb52a') * (0.92 + 0.10 * (p[1] > 0.066))
    upper = [[(math.cos(k / 14 * TAU) * w, 0.066 + max(-0.002, math.sin(k / 14 * TAU)) * h - drop, 0.072 + z) for k in range(14)] for z, w, h, drop in ((-0.012, 0.023, 0.020, 0), (0.010, 0.021, 0.018, 0), (0.032, 0.014, 0.012, 0.003), (0.046, 0.005, 0.005, 0.010), (0.048, 0.001, 0.001, 0.012))]
    lower = [[(math.cos(k / 14 * TAU) * w, 0.063 + min(0.001, math.sin(k / 14 * TAU)) * h, 0.072 + z) for k in range(14)] for z, w, h in ((-0.012, 0.019, 0.012), (0.012, 0.015, 0.010), (0.030, 0.007, 0.006), (0.034, 0.001, 0.001))]
    things += [finish(make('beak', *loft(upper)), beak, 0.7), finish(make('beak', *loft(lower)), '#ee9418', 0.6)]
    return things


def bird_leg(high, thick, color, web=False):
    """Hangs from the hip at the origin down to y -high."""
    skin = lambda p, n: linear(color) * (0.92 + 0.12 * math.sin(p[1] * 520))
    things = [wire([(0, 0.02, 0), (0, -high * 0.5, 0.006), (0, -high + 0.012, 0)], [thick * 1.25, thick, thick * 1.05], skin, 0.5, 10)]
    for a in (-0.55, 0, 0.55, math.pi):
        long = 0.030 if a == math.pi else 0.058
        d = np.array((math.sin(a), 0, math.cos(a)))
        things.append(wire([(0, -high + 0.012, 0), tuple(d * long * 0.55 + (0, -high + 0.013, 0)), tuple(d * long + (0, -high + 0.006, 0))], [thick, thick * 0.95, thick * 0.6], color, 0.5, 9))
    if web:
        rows = [[(x, -high + 0.008 + o, z) for x, z in ((0, 0.0), (-0.030, 0.050), (-0.014, 0.046), (0, 0.058), (0.014, 0.046), (0.030, 0.050))] for o in (-0.003, 0.003)]
        things.append(finish(make('web', *loft(rows)), color, 0.5))
    return things


# ---- Eggs and the nest ----

def one_egg(r, h, color, gloss, extra=()):
    rows = [(max(0.0008, r * math.sin(t) * (1 - 0.13 * math.cos(t) * -1 * (1 if t < 1.57 else 1))), h / 2 - math.cos(t) * h / 2) for t in np.linspace(0, math.pi, 30)]
    rows = [(max(0.0008, r * math.sin(t) * (1.0 - 0.16 * (1 - math.cos(t)) / 2 + 0.05)), h / 2 - math.cos(t) * h / 2) for t in np.linspace(0, math.pi, 30)]
    return [lathe(rows, 44, color, gloss)] + list(extra)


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


SETS = {
    'hen-body': (hen_body, 0.07), 'hen-head': (hen_head, 0.05), 'hen-leg': (lambda: bird_leg(0.115, 0.0095, '#f5a623'), 0.03),
    'egg-speckled': (speckled, 0.05), 'egg-striped': (striped, 0.05), 'egg-golden': (golden, 0.05), 'nest': (nest, 0.10),
}

if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder, chosen = sys.argv[1], sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['']
    for name, (build, reach) in SETS.items():
        if any(name.startswith(c) for c in chosen):
            things = build()
            shade(things, reach, None, 0.75)
            write(folder, name, things, 0.12)
