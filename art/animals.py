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


# ---- The duck ----

DUCK_NECK = (0, 0.300, 0.110)


def duck_body():
    form = blend(0.06, egg((0, 0.205, -0.01), (0.135, 0.112, 0.190)), egg((0, 0.255, 0.085), (0.088, 0.090, 0.082)), stroke([(0, 0.23, -0.13), (0, 0.285, -0.225)], [0.075, 0.022]))
    white = lambda p, n: linear('#fffaf0') * (0.96 + 0.08 * wobble(p, 22, 1))
    things = [finish(surface('body', form, (-0.2, 0.05, -0.29), (0.2, 0.42, 0.24), 0.0085, 7000), white, 0.3, 0.45, 0.15)]
    for s in (-1, 1):
        for layer, (count, size, y, z0, tint) in enumerate(((6, 0.098, 0.200, -0.130, '#dfe6ea'), (6, 0.082, 0.236, -0.085, '#f1f3f2'), (5, 0.066, 0.268, -0.035, '#ffffff'))):
            for k in range(count):
                z = z0 + k * 0.031
                x = 0.139 - 0.9 * z ** 2 - (y - 0.21) * 0.22 + layer * 0.007
                things.append(feather((s * x, y - 0.003 * k, z), (s, 0.12, 0), (0, -0.28, -1), size, lambda p, n, t=tint: linear(t)))
        things.append(ball((s * 0.118, 0.262, 0.060), 0.050, white, 0.3, 16, (0.5, 0.8, 1.0)))
    for k in range(5):
        a = (k - 2) * 0.34
        things.append(feather((math.sin(a) * 0.045, 0.268, -0.190), (0, 1, -0.4), (math.sin(a) * 0.6, 0.30, -1), 0.085, '#f1f3f2', 0.18))
    # The curl every duck is proud of, and a small blue scarf.
    things.append(wire([(0, 0.285, -0.225), (0, 0.330, -0.250), (0, 0.352, -0.222), (0, 0.330, -0.205)], [0.013, 0.012, 0.009, 0.004], '#ffffff', 0.3, 9))
    ring = [(math.sin(a) * 0.077, 0.300 + 0.018 * math.cos(a) * -1, 0.098 + math.cos(a) * 0.073) for a in np.linspace(0, TAU, 33)[:-1]]
    things.append(wire(ring, 0.017, '#2f86a6', 0.2, 10, True))
    for a, long in ((0.5, 0.085), (0.95, 0.070)):
        root = np.array((math.sin(a) * 0.085, 0.288, 0.098 + math.cos(a) * 0.080))
        things.append(feather(root + (0, -0.02, 0.004), (math.sin(a), 0.1, math.cos(a)), (0.1, -1, 0), long, '#2f86a6', 0.2, 0.2))
    return things


def duck_head():
    form = blend(0.05, egg((0, 0.120, 0.022), (0.062, 0.064, 0.068)), stroke([(0, -0.035, -0.012), (0, 0.10, 0.004)], [0.060, 0.044]))
    things = [finish(surface('head', form, (-0.12, -0.13, -0.12), (0.12, 0.21, 0.13), 0.0062, 5500), lambda p, n: linear('#fffaf0') * (0.96 + 0.08 * wobble(p, 26, 4)), 0.3, 0.4, 0.15)]
    orange = lambda p, n: linear('#ff9a1f') * (0.94 + 0.08 * wobble(p, 30, 2))
    upper = [[(math.cos(k / 18 * TAU) * w, y + max(-0.0015, math.sin(k / 18 * TAU)) * h, 0.075 + z) for k in range(18)] for z, w, h, y in ((-0.012, 0.030, 0.030, 0.100), (0.012, 0.031, 0.022, 0.100), (0.035, 0.036, 0.013, 0.099), (0.055, 0.036, 0.010, 0.101), (0.067, 0.026, 0.008, 0.103), (0.071, 0.003, 0.002, 0.104))]
    lower = [[(math.cos(k / 18 * TAU) * w, 0.096 + min(0.001, math.sin(k / 18 * TAU)) * h, 0.075 + z) for k in range(18)] for z, w, h in ((-0.012, 0.024, 0.016), (0.030, 0.028, 0.010), (0.050, 0.026, 0.007), (0.060, 0.004, 0.002))]
    things += [finish(make('bill', *loft(upper)), orange, 0.7), finish(make('bill', *loft(lower)), '#e07f16', 0.6)]
    for s in (-1, 1):
        things += eye((s * 0.040, 0.142, 0.066), 0.0195, (s * 0.30, -0.02, 0.95), '#24507a')
        things.append(ball((s * 0.052, 0.108, 0.060), 0.0125, '#ffb3a0', 0.2, 12, (0.7, 0.75, 0.8)))
        things.append(ball((s * 0.010, 0.121, 0.093), 0.0035, '#a85a10', 0.4, 8))
    for k in range(3):
        things.append(feather(((k - 1) * 0.012, 0.186, 0.002), (0, 0.5, -1), ((k - 1) * 0.5, 1, -0.5), 0.034, '#ffffff', 0.2))
    return things


# ---- Fur ----

def furry(name, form, low, high, cell, faces, color, grain=0.8, gloss=0.15, thin=0.1):
    return finish(surface(name, form, low, high, cell, faces), color, gloss, grain, thin)


def tuft(at, out, down, size, color, count=5, spread=0.5):
    """A few locks of hair that start together."""
    out, down = np.array(out, float) / np.linalg.norm(out), np.array(down, float) / np.linalg.norm(down)
    side = np.cross(out, down)
    things = []
    for k in range(count):
        a = (k - (count - 1) / 2) / max(1, count - 1) * spread * 2
        things.append(feather(at, out + side * a * 0.3, down + side * a, size * (1 - 0.18 * abs(a)), color, 0.30, 0.2))
    return things


RABBIT_NECK = (0, 0.265, 0.120)


def rabbit_body():
    fur = tone((0.05, '#f4e3cc'), (0.13, '#c9a07a'), (0.24, '#a8795a'))
    form = blend(0.05, egg((0, 0.150, -0.055), (0.125, 0.125, 0.140)), egg((0, 0.190, 0.070), (0.090, 0.100, 0.095)), egg((0.088, 0.095, -0.075), (0.052, 0.080, 0.095)), egg((-0.088, 0.095, -0.075), (0.052, 0.080, 0.095)))
    things = [furry('body', form, (-0.19, -0.01, -0.24), (0.19, 0.32, 0.2), 0.0085, 7000, lambda p, n: fur(p[1] - max(0, p[2]) * 0.25) * (0.94 + 0.16 * wobble(p, 34, 2)))]
    for i in range(16):
        b = math.acos(1 - 2 * (i + 0.5) / 16)
        d = np.array((math.cos(i * GOLDEN) * math.sin(b), math.cos(b), math.sin(i * GOLDEN) * math.sin(b)))
        things.append(ball(tuple(np.array((0, 0.165, -0.205)) + d * 0.030), 0.026, '#fffaf0', 0.1, 10))
    for s in (-1, 1):
        things.append(ball((s * 0.098, 0.022, 0.000), 0.036, '#e8cfb2', 0.15, 16, (0.85, 0.6, 1.9)))
    # A soft white bib.
    for row in range(3):
        for k in range(-2, 3):
            a = (k + 0.5 * (row % 2)) * 0.30
            things.append(feather((math.sin(a) * 0.086, 0.232 - row * 0.034, 0.072 + math.cos(a) * 0.088 - row * 0.002), (math.sin(a), 0.1, math.cos(a)), (0, -1, 0), 0.046, '#fff3e0', 0.25, 0.1))
    return things


def rabbit_head():
    fur = tone((-0.04, '#f0dcc2'), (0.03, '#c9a07a'), (0.12, '#a8795a'))
    form = blend(0.035, egg((0, 0.055, 0.025), (0.076, 0.070, 0.082)), egg((0.026, 0.026, 0.084), (0.032, 0.027, 0.028)), egg((-0.026, 0.026, 0.084), (0.032, 0.027, 0.028)))
    things = [furry('head', form, (-0.12, -0.06, -0.10), (0.12, 0.16, 0.15), 0.0062, 6000, lambda p, n: mix(fur(p[1]), linear('#fff3e0'), step(0.062, 0.095, p[2]) * step(0.075, 0.035, p[1])) * (0.94 + 0.15 * wobble(p, 36, 3)))]
    for s in (-1, 1):
        # Long ears, pink inside, one of them bent.
        bend = 0.0 if s > 0 else 1.0
        spine = lambda t, s=s, b=bend: np.array((s * (0.032 + 0.030 * t + b * 0.075 * max(0, t - 0.55) ** 1.2 * 2.2), 0.105 + 0.205 * t - b * 0.20 * max(0, t - 0.6) ** 1.5 * 2.0, -0.005 - 0.035 * t + b * 0.04 * max(0, t - 0.6)))
        outer, inner = [], []
        for t in np.linspace(0, 1, 14):
            w = 0.036 * math.sin((0.16 + 0.80 * t) * math.pi) ** 0.75 + 0.002
            c = spine(t)
            outer.append([tuple(c + (math.cos(k / 14 * TAU) * w, 0, math.sin(k / 14 * TAU) * 0.013 - 0.004)) for k in range(14)])
            inner.append([tuple(c + (math.cos(k / 14 * TAU) * w * 0.66, 0, 0.0075 + math.sin(k / 14 * TAU) * 0.003)) for k in range(14)])
        things.append(finish(make('ear', *loft(outer)), lambda p, n: linear('#a8795a') * (0.94 + 0.14 * wobble(p, 34, 2)), 0.15, 0.7, 0.4))
        things.append(finish(make('inner', *loft(inner[1:-1])), '#f2a99b', 0.2, 0.2, 0.5))
        things += eye((s * 0.050, 0.075, 0.080), 0.0215, (s * 0.42, 0.02, 0.9), '#5a3018')
        for k in range(3):
            things.append(wire([(s * 0.035, 0.028 + k * 0.006, 0.106), (s * 0.075, 0.026 + k * 0.013, 0.112), (s * 0.118, 0.012 + k * 0.021, 0.098)], [0.0016, 0.0013, 0.0008], '#fff8ea', 0.3, 4))
    things.append(ball((0, 0.044, 0.112), 0.0115, '#e8776e', 0.7, 14, (1.2, 0.8, 0.7)))
    things += [ball((s * 0.0065, 0.004, 0.103), 0.0075, '#fffdf4', 0.7, 10, (0.8, 1.6, 0.5)) for s in (-1, 1)]
    return things


def paw_leg(high, r, color, foot, hoof=None):
    """Hangs from the hip at the origin down to y -high."""
    rows = [(0.001, 0.03), (r * 1.15, 0.02), (r * 1.1, -high * 0.35), (r * 0.92, -high * 0.70), (r * 0.98, -high + 0.045), (0.001, -high + 0.04)]
    rows = [(rows[0][0], rows[0][1])] + [(np.interp(t, [0, 0.4, 0.75, 1], [r * 1.15, r * 1.1, r * 0.90, r * 0.98]), 0.02 - t * (high - 0.02)) for t in np.linspace(0, 1, 9)] + [(0.001, -high + 0.035)]
    things = [lathe(rows, 18, color if callable(color) else lambda p, n: linear(color) * (0.94 + 0.14 * wobble(p, 28, 1)), 0.2, grain=0.5)]
    if hoof:
        things.append(lathe([(0.001, -high), (r * 1.10, -high), (r * 1.12, -high + 0.012), (r * 1.0, -high + 0.050), (0.001, -high + 0.052)], 18, hoof, 0.7))
        things.append(ball((0, -high + 0.018, r * 1.02), r * 0.20, '#2a1a16', 0.3, 8, (0.5, 1.6, 0.6)))
    else:
        things.append(ball((0, -high + r * 0.62, r * 0.35), r * 1.05, foot, 0.2, 14, (1, 0.62, 1.35)))
    return things


# ---- The pig ----

PIG_NECK = (0, 0.330, 0.215)
PINK, ROSE = '#f7a8a4', '#e5807f'


def pig_skin(p, n):
    return mix(linear(PINK), linear('#ffc9c0'), step(0.30, 0.12, p[1])) * (0.95 + 0.12 * wobble(p, 14, 2))


def pig_body():
    form = blend(0.10, egg((0, 0.300, -0.02), (0.205, 0.195, 0.270)), egg((0, 0.315, 0.14), (0.160, 0.160, 0.140)))
    things = [finish(surface('body', form, (-0.27, 0.05, -0.35), (0.27, 0.56, 0.34), 0.0125, 8000), pig_skin, 0.55, 0.25, 0.35)]
    # Two patches of mud and a tail like a spring.
    tail = [(math.cos(t * 13) * 0.028 * (1 - t * 0.3), 0.395 + math.sin(t * 13) * 0.028 * (1 - t * 0.3), -0.285 - t * 0.075) for t in np.linspace(0, 1, 34)]
    things.append(wire(tail, [0.0125 * (1 - 0.6 * t) for t in np.linspace(0, 1, 34)], ROSE, 0.5, 9))
    return things


def pig_head():
    form = blend(0.05, egg((0, 0.045, 0.045), (0.135, 0.128, 0.120)), egg((0, 0.005, 0.120), (0.075, 0.062, 0.075)), egg((0.075, 0.0, 0.075), (0.05, 0.05, 0.05)), egg((-0.075, 0.0, 0.075), (0.05, 0.05, 0.05)))
    things = [finish(surface('head', form, (-0.2, -0.13, -0.13), (0.2, 0.23, 0.24), 0.0088, 7000), pig_skin, 0.55, 0.25, 0.35)]
    snout = place([lathe([(0.001, 0.0), (0.056, 0.0), (0.064, 0.010), (0.066, 0.034), (0.060, 0.046), (0.048, 0.050), (0.001, 0.048)], 36, lambda p, n: linear(ROSE) * (0.95 + 0.1 * wobble(p, 20, 1)), 0.75)], (0, 0.008, 0.172), (1.50, 0, 0))
    things += snout
    things += [ball((s * 0.023, 0.012, 0.2205), 0.0115, '#8a3a40', 0.5, 12, (0.8, 1.35, 0.5)) for s in (-1, 1)]
    for s in (-1, 1):
        things += eye((s * 0.072, 0.082, 0.128), 0.0265, (s * 0.25, -0.02, 0.95), '#3f2a5a')
        # Ears that flop forward.
        rows = []
        for t in np.linspace(0, 1, 10):
            w = 0.058 * (1 - t) ** 0.6 + 0.002
            c = np.array((s * (0.086 + 0.030 * t), 0.150 + 0.060 * math.sin(t * 2.2) - 0.055 * t * t, 0.010 + 0.080 * t * t + 0.02 * t))
            rows.append([tuple(c + (s * math.cos(k / 14 * TAU) * w * 0.85, math.sin(k / 14 * TAU) * 0.010 + math.cos(k / 14 * TAU) * w * -0.35, 0)) for k in range(14)])
        things.append(finish(make('ear', *loft(rows)), lambda p, n: linear(ROSE if n[2] > 0.25 else PINK), 0.45, 0.2, 0.6))
        things.append(ball((s * 0.110, 0.022, 0.110), 0.022, '#ee7f86', 0.3, 12, (0.6, 0.8, 0.8)))
    things.append(wire([(-0.045, -0.050, 0.170), (-0.020, -0.063, 0.178), (0.020, -0.063, 0.178), (0.045, -0.050, 0.170)], 0.0045, '#a84a52', 0.4, 6))
    return things


# ---- The sheep ----

SHEEP_NECK = (0, 0.440, 0.230)


def curls(middle, r, count, size, color, seed=0, keep=lambda d: True):
    """Wool: many round curls over an egg."""
    things = []
    for i in range(count):
        b = math.acos(1 - 2 * (i + 0.5) / count)
        d = np.array((math.cos(i * GOLDEN + seed) * math.sin(b), math.cos(b), math.sin(i * GOLDEN + seed) * math.sin(b)))
        if keep(d):
            things.append(egg(np.array(middle) + d * r, (size * (0.90 + 0.25 * (0.5 + 0.5 * math.sin(i * 2.4))),) * 3))
    return things


def wool_color(p, n):
    return linear('#fff6e4') * (0.97 + 0.07 * wobble(p, 18, 2))


def sheep_body():
    lumps = curls((0, 0.385, -0.01), np.array((0.185, 0.170, 0.250)), 92, 0.054, None)
    form = blend(0.016, egg((0, 0.385, -0.01), (0.195, 0.180, 0.262)), *lumps, egg((0, 0.43, -0.285), (0.05, 0.055, 0.055)))
    return [finish(surface('wool', form, (-0.28, 0.13, -0.38), (0.28, 0.63, 0.32), 0.0110, 17000), wool_color, 0.08, 1.0, 0.25)]


def sheep_head():
    face = lambda p, n: linear('#4a3a40') * (0.95 + 0.14 * wobble(p, 20, 1))
    form = blend(0.045, egg((0, 0.060, 0.050), (0.082, 0.092, 0.082)), egg((0, 0.015, 0.115), (0.055, 0.050, 0.062)))
    things = [finish(surface('head', form, (-0.14, -0.08, -0.08), (0.14, 0.19, 0.22), 0.0075, 5000), face, 0.4, 0.4, 0.05)]
    top = blend(0.012, *[egg(at, (r, r * 0.95, r)) for at, r in (((0, 0.150, 0.040), 0.055), ((0.045, 0.140, 0.020), 0.045), ((-0.045, 0.140, 0.020), 0.045), ((0.022, 0.175, 0.005), 0.045), ((-0.025, 0.172, 0.010), 0.043), ((0, 0.125, 0.080), 0.034), ((0.03, 0.12, -0.03), 0.05), ((-0.03, 0.12, -0.03), 0.05))])
    things.append(finish(surface('mop', top, (-0.12, 0.04, -0.10), (0.12, 0.25, 0.14), 0.0080, 4000), wool_color, 0.08, 1.0, 0.25))
    for s in (-1, 1):
        things += eye((s * 0.052, 0.072, 0.112), 0.0225, (s * 0.28, -0.02, 0.95), '#c08a2a')
        rows = []
        for t in np.linspace(0, 1, 10):
            w = 0.030 * math.sin((0.15 + 0.82 * t) * math.pi) ** 0.7 + 0.001
            c = np.array((s * (0.070 + 0.105 * t), 0.092 - 0.035 * t * t, 0.030))
            rows.append([tuple(c + (0, math.cos(k / 12 * TAU) * w, math.sin(k / 12 * TAU) * 0.011)) for k in range(12)])
        things.append(finish(make('ear', *loft(rows)), lambda p, n: linear('#c98a86') if n[2] > 0.75 else linear('#4a3a40'), 0.35, 0.3, 0.3))
        things.append(ball((s * 0.017, 0.028, 0.172), 0.0065, '#221a1e', 0.6, 9, (0.8, 1.2, 0.6)))
    things.append(wire([(-0.025, -0.012, 0.168), (0, -0.018, 0.176), (0.025, -0.012, 0.168)], 0.0035, '#221a1e', 0.4, 6))
    return things


# ---- The cow ----

COW_NECK = (0, 0.640, 0.330)


def cow_patches(p):
    """Below 0 where the coat is brown."""
    q = (abs(p[0]) * 0.8 + 0.31 * p[0], p[1], p[2])
    return wobble(q, 3.1, 11.3) + 0.10


def hide(p, n):
    return mix(linear('#8a4a2a'), linear('#fff6e8'), step(-0.012, 0.012, cow_patches(p))) * (0.95 + 0.12 * wobble(p, 16, 1))


def cow_body():
    form = blend(0.12, egg((0, 0.560, -0.05), (0.235, 0.215, 0.360)), egg((0, 0.590, 0.20), (0.175, 0.180, 0.170)), egg((0, 0.59, -0.28), (0.185, 0.175, 0.14)))
    things = [finish(surface('body', form, (-0.31, 0.28, -0.50), (0.31, 0.85, 0.45), 0.0125, 15000), hide, 0.35, 0.45, 0.1)]
    things.append(ball((0, 0.360, -0.165), 0.088, '#f7a8a4', 0.5, 18, (1, 0.8, 1.05)))
    things += [ball((s * 0.036, 0.288, z), 0.0165, '#ec8a88', 0.5, 10, (1, 1.6, 1)) for s in (-1, 1) for z in (-0.20, -0.13)]
    things.append(wire([(0, 0.690, -0.420), (0, 0.660, -0.475), (0.01, 0.52, -0.490), (0.02, 0.40, -0.478)], [0.020, 0.015, 0.011, 0.012], '#fff0dc', 0.3, 9))
    things += tuft((0.02, 0.385, -0.478), (0, 0, -1), (0, -1, 0), 0.085, '#5a2f1c', 5, 0.35)
    return things


def cow_head():
    form = blend(0.055, egg((0, 0.060, 0.070), (0.115, 0.120, 0.115)), egg((0, 0.000, 0.165), (0.080, 0.072, 0.085)), stroke([(0, -0.05, -0.09), (0, 0.03, 0.02)], [0.125, 0.10]))
    coat = lambda p, n: mix(linear('#fff6e8'), linear('#8a4a2a'), step(0.030, 0.052, abs(p[0]) + 0.015 * math.sin(p[1] * 40)) * step(-0.14, -0.06, p[2])) * (0.95 + 0.12 * wobble(p, 18, 1))
    things = [finish(surface('head', form, (-0.21, -0.22, -0.24), (0.21, 0.24, 0.29), 0.0098, 9000), coat, 0.35, 0.45, 0.1)]
    muzzle = blend(0.03, egg((0, -0.012, 0.212), (0.084, 0.060, 0.052)), egg((0, -0.050, 0.195), (0.060, 0.032, 0.045)))
    things.append(finish(surface('muzzle', muzzle, (-0.12, -0.11, 0.12), (0.12, 0.08, 0.29), 0.0080, 3500), lambda p, n: linear('#f7b3a8') * (0.95 + 0.1 * wobble(p, 20, 1)), 0.6, 0.25, 0.3))
    for s in (-1, 1):
        things.append(ball((s * 0.038, 0.004, 0.256), 0.0125, '#8a4a4a', 0.5, 12, (1.1, 0.8, 0.6)))
        things += eye((s * 0.078, 0.092, 0.148), 0.0290, (s * 0.30, -0.03, 0.95), '#4a2a16')
        things.append(wire([(s * 0.060, 0.128, 0.158), (s * 0.085, 0.130, 0.160), (s * 0.110, 0.112, 0.146)], [0.003, 0.005, 0.003], '#3a1f14', 0.3, 6))
        things.append(wire([(s * 0.062, 0.165, 0.050), (s * 0.105, 0.200, 0.055), (s * 0.118, 0.250, 0.070)], [0.024, 0.018, 0.005], lambda p, n: mix(linear('#f2dfb8'), linear('#8a6a48'), step(0.215, 0.25, p[1])), 0.7, 12))
        rows = []
        for t in np.linspace(0, 1, 11):
            w = 0.044 * math.sin((0.14 + 0.83 * t) * math.pi) ** 0.7 + 0.001
            c = np.array((s * (0.098 + 0.125 * t), 0.118 - 0.030 * t * t, 0.035))
            rows.append([tuple(c + (0, math.cos(k / 14 * TAU) * w, math.sin(k / 14 * TAU) * 0.014)) for k in range(14)])
        things.append(finish(make('ear', *loft(rows)), lambda p, n: linear('#f2a99b') if n[2] > 0.8 else linear('#8a4a2a'), 0.3, 0.4, 0.3))
    things += tuft((0, 0.180, 0.085), (0, 0.4, 1), (0, -1, 0.2), 0.080, '#6a361e', 5, 0.6)
    # A bell on a red collar.
    ring = [(math.sin(a) * 0.150, -0.055 - 0.055 * math.cos(a), -0.075 + 0.02 * math.cos(a) + math.cos(a) * 0.115) for a in np.linspace(0, TAU, 41)[:-1]]
    things.append(wire(ring, 0.017, '#c8322a', 0.4, 9, True))
    things += place([lathe([(0.001, 0.0), (0.016, 0.0), (0.026, -0.012), (0.032, -0.045), (0.042, -0.058), (0.040, -0.063), (0.001, -0.050)], 24, '#ffc233', 1.0), ball((0, -0.062, 0), 0.012, '#8a5a1e', 0.8, 10)], (0, -0.115, 0.072))
    return things


# ---- The little dragon ----

DRAGON_NECK = (0, 0.330, 0.105)
JADE, MOSS, SUN = '#4fb58a', '#2f8a74', '#ffd070'


def dragon_skin(p, n):
    return mix(linear(JADE), linear(MOSS), step(0.05, 0.9, n[1]) * 0.6) * (0.93 + 0.14 * wobble(p, 20, 1))


def dragon_body():
    tail = stroke([(0, 0.20, -0.10), (0, 0.13, -0.24), (0.03, 0.10, -0.36), (0.09, 0.13, -0.45), (0.12, 0.19, -0.49)], [0.095, 0.068, 0.045, 0.026, 0.012])
    form = blend(0.05, egg((0, 0.225, -0.015), (0.128, 0.140, 0.140)), egg((0, 0.290, 0.060), (0.080, 0.085, 0.075)), tail)
    things = [finish(surface('body', form, (-0.2, 0.04, -0.55), (0.24, 0.42, 0.22), 0.0088, 9000), dragon_skin, 0.6, 0.35, 0.25)]
    # Golden plates down the belly, and a crest along the back.
    for k in range(6):
        y = 0.315 - k * 0.038
        rows = []
        for a in np.linspace(-0.62, 0.62, 13):
            r = 0.012
            z = 0.125 + 0.028 * math.sin(k * 0.62) - 0.085 * (1 - math.cos(a)) * 1.25 + (0.012 if k in (1, 2, 3) else 0)
            c = np.array((math.sin(a) * (0.082 + 0.028 * math.sin(k * 0.62)), y, z - 0.004))
            w = 0.022 * math.cos(a) ** 0.4
            rows.append([tuple(c + (0, math.cos(b) * w, math.sin(b) * r)) for b in np.linspace(0, TAU, 9)[:-1]])
        things.append(finish(make('plate', *loft(rows)), SUN, 0.7, 0.2, 0.2))
    line = [((0, 0.385, -0.005), 0.034), ((0, 0.368, -0.055), 0.042), ((0, 0.325, -0.105), 0.044), ((0, 0.255, -0.155), 0.038), ((0, 0.198, -0.215), 0.033), ((0.008, 0.162, -0.275), 0.027), ((0.028, 0.145, -0.345), 0.021), ((0.06, 0.150, -0.405), 0.016)]
    for (at, size), nxt in zip(line, line[1:] + [((0.10, 0.18, -0.46), 0)]):
        d = np.array(nxt[0]) - np.array(at)
        d /= np.linalg.norm(d)
        up = np.cross(d, (1, 0, 0)); up = up if up[1] > 0 else -up
        things.append(finish(make('spike', *loft([[tuple(np.array(at) + d * math.cos(k / 10 * TAU) * size * 0.62 * w + np.array((1, 0, 0)) * math.sin(k / 10 * TAU) * size * 0.26 * w + up * size * h - d * h * size * -0.25) for k in range(10)] for h, w in ((-0.4, 1), (0.1, 0.95), (0.6, 0.6), (1.0, 0.10))])), '#ff8a4a', 0.6, 0.2, 0.4))
    heart = [(0.125, 0.195, -0.495), 0.030]
    things += [ball((0.128 + s * 0.016, 0.212, -0.497), 0.021, '#ff8a4a', 0.6, 12, (1, 1.1, 0.5)) for s in (-1, 1)] + [ball((0.128, 0.198, -0.497), 0.018, '#ff8a4a', 0.6, 12, (1, 1.2, 0.5))]
    return things


def dragon_wing():
    """The left one, spread along +x from the shoulder at the origin. The game mirrors it."""
    fingers = [(0.20, 0.135, -0.03), (0.235, 0.045, -0.055), (0.185, -0.045, -0.07), (0.09, -0.085, -0.06)]
    elbow = np.array((0.085, 0.085, 0.0))
    things = [wire([(0, 0, 0), tuple(elbow), fingers[0]], [0.018, 0.014, 0.005], JADE, 0.6, 9)]
    things += [wire([tuple(elbow), tuple((elbow + f) / 2 + (0, 0.012, 0)), f], [0.011, 0.008, 0.004], JADE, 0.6, 7) for f in fingers[1:]]
    edge = []
    for a, b in zip(fingers, fingers[1:]):
        a, b = np.array(a), np.array(b)
        edge += [a * (1 - t) + b * t + (elbow - (a + b) / 2) * 0.55 * t * (1 - t) for t in np.linspace(0, 1, 7)[:-1]]
    edge.append(np.array(fingers[-1]))
    edge.append(np.array((0.005, -0.03, -0.01)))
    n = len(edge)
    for o in (0,):
        points, faces = [], []
        for layer in (-0.003, 0.003):
            for r in range(5):
                t = r / 4
                points += [tuple(np.array(elbow if i < n - 1 else (0.0, 0.0, 0.0)) * (1 - t) + e * t + (0, 0, layer - 0.012 * math.sin(t * math.pi))) for i, e in enumerate(edge)]
        for side in (0, 5 * n):
            for r in range(4):
                for i in range(n - 1):
                    q = (side + r * n + i, side + r * n + i + 1, side + (r + 1) * n + i + 1, side + (r + 1) * n + i)
                    faces.append(q if side else q[::-1])
        for i in range(n - 1):
            a, b = 4 * n + i, 4 * n + i + 1
            faces.append((a, b, b + 5 * n, a + 5 * n))
        web = make('web', points, faces)
        things.append(finish(web, lambda p, n_: mix(linear('#ffb45a'), linear('#ff8a4a'), step(0.05, 0.22, math.hypot(p[0], p[1]))), 0.45, 0.2, 0.9))
    return things


def dragon_head():
    form = blend(0.045, egg((0, 0.080, 0.030), (0.096, 0.090, 0.090)), egg((0, 0.048, 0.110), (0.064, 0.048, 0.060)), stroke([(0, -0.04, -0.04), (0, 0.05, 0.0)], [0.062, 0.055]))
    things = [finish(surface('head', form, (-0.15, -0.12, -0.12), (0.15, 0.21, 0.20), 0.0075, 7000), dragon_skin, 0.6, 0.35, 0.25)]
    for s in (-1, 1):
        things += eye((s * 0.056, 0.100, 0.088), 0.0300, (s * 0.26, -0.02, 0.95), '#e08a1a')
        things.append(ball((s * 0.022, 0.074, 0.160), 0.0125, JADE, 0.6, 12, (1, 0.9, 1)))
        things.append(ball((s * 0.024, 0.077, 0.171), 0.0055, '#1f5a4a', 0.5, 9))
        things.append(wire([(s * 0.045, 0.150, -0.005), (s * 0.066, 0.195, -0.035), (s * 0.062, 0.232, -0.075)], [0.018, 0.013, 0.004], SUN, 0.8, 11))
        rows = []
        for t in np.linspace(0, 1, 9):
            w = 0.034 * math.sin((0.16 + 0.80 * t) * math.pi) ** 0.8 + 0.001
            c = np.array((s * (0.082 + 0.080 * t), 0.095 + 0.030 * t, -0.012 - 0.040 * t))
            rows.append([tuple(c + (0, math.cos(k / 12 * TAU) * w, math.sin(k / 12 * TAU) * 0.008)) for k in range(12)])
        things.append(finish(make('ear', *loft(rows)), lambda p, n: linear('#ffb45a') if n[2] > 0.5 else linear(JADE), 0.5, 0.2, 0.5))
        things.append(ball((s * 0.080, 0.062, 0.088), 0.0150, '#ff9a7a', 0.2, 12, (0.6, 0.75, 0.8)))
        things.append(ball((s * 0.030, 0.022, 0.160), 0.0060, '#fffdf4', 0.8, 9, (0.8, 1.5, 0.8)))
    things.append(wire([(-0.050, 0.036, 0.138), (-0.026, 0.026, 0.163), (0.026, 0.026, 0.163), (0.050, 0.036, 0.138)], 0.0035, '#1f5a4a', 0.4, 6))
    return things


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


SETS = {
    'hen-body': (hen_body, 0.07), 'hen-head': (hen_head, 0.05), 'hen-leg': (lambda: bird_leg(0.115, 0.0095, '#f5a623'), 0.03),
    'duck-body': (duck_body, 0.07), 'duck-head': (duck_head, 0.05), 'duck-leg': (lambda: bird_leg(0.095, 0.0095, '#ff9a1f', True), 0.03),
    'rabbit-body': (rabbit_body, 0.07), 'rabbit-head': (rabbit_head, 0.05), 'rabbit-leg': (lambda: paw_leg(0.12, 0.024, '#c9a07a', '#f0dcc2'), 0.04),
    'pig-body': (pig_body, 0.10), 'pig-head': (pig_head, 0.07), 'pig-leg': (lambda: paw_leg(0.17, 0.044, PINK, None, '#9a5a5c'), 0.05),
    'sheep-body': (sheep_body, 0.05), 'sheep-head': (sheep_head, 0.06), 'sheep-leg': (lambda: paw_leg(0.24, 0.031, '#4a3a40', None, '#221a1e'), 0.05),
    'cow-body': (cow_body, 0.14), 'cow-head': (cow_head, 0.09), 'cow-leg': (lambda: paw_leg(0.40, 0.056, '#fff0dc', None, '#4a3428'), 0.06),
    'dragon-body': (dragon_body, 0.07), 'dragon-head': (dragon_head, 0.06), 'dragon-wing': (dragon_wing, 0.05), 'dragon-leg': (lambda: paw_leg(0.115, 0.034, JADE, SUN), 0.04),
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
