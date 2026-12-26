"""Models the farm animals: python animals.py <folder> [-- names]."""
import math
import sys

import numpy as np

from beast import Beast
from kit import TAU, ball, egg, finish, lathe, linear, loft, make, mix, step, stroke, surface, wire, wobble

two = lambda make_one: [x for s in (-1, 1) for x in make_one(s)]
LR = {-1: 'R', 1: 'L'}
spot = lambda p, at, r: math.exp(-(np.linalg.norm((p - np.array(at)) / np.array(r)) ** 2))


def rabbit():
    b = Beast('rabbit', {
        'root': (None, (0, 0.12, -0.06)), 'chest': ('root', (0, 0.13, 0.0)), 'neck': ('chest', (0, 0.165, 0.070)), 'head': ('neck', (0, 0.225, 0.110)),
        'earL': ('head', (0.022, 0.300, 0.105)), 'earR': ('head', (-0.022, 0.300, 0.105)), 'lidL': ('head', (0.046, 0.266, 0.153)), 'lidR': ('head', (-0.046, 0.266, 0.153)),
        'armL': ('chest', (0.036, 0.105, 0.070)), 'armR': ('chest', (-0.036, 0.105, 0.070)), 'legL': ('root', (0.062, 0.110, -0.075)), 'legR': ('root', (-0.062, 0.110, -0.075)),
        'footL': ('legL', (0.074, 0.024, -0.062)), 'footR': ('legR', (-0.074, 0.024, -0.062)), 'tail': ('root', (0, 0.115, -0.165))})
    limbs = [
        ('root', egg((0, 0.122, -0.075), (0.080, 0.102, 0.108))), ('chest', egg((0, 0.128, 0.022), (0.066, 0.080, 0.098))),
        ('neck', stroke([(0, 0.150, 0.045), (0, 0.205, 0.098)], [0.058, 0.044])),
        ('head', egg((0, 0.254, 0.122), (0.050, 0.051, 0.058))), ('head', stroke([(0, 0.262, 0.145), (0, 0.240, 0.196)], [0.036, 0.021])), ('head', egg((0, 0.226, 0.176), (0.025, 0.020, 0.030))),
        *two(lambda s: [('head', egg((s * 0.020, 0.231, 0.180), (0.021, 0.019, 0.024))), ('head', egg((s * 0.027, 0.236, 0.140), (0.030, 0.032, 0.036))),
            ('leg' + LR[s], egg((s * 0.062, 0.086, -0.070), (0.040, 0.074, 0.078))), ('leg' + LR[s], stroke([(s * 0.070, 0.055, -0.030), (s * 0.075, 0.030, -0.058)], [0.030, 0.020])),
            ('foot' + LR[s], stroke([(s * 0.074, 0.021, -0.066), (s * 0.077, 0.018, -0.010), (s * 0.077, 0.017, 0.022)], [0.017, 0.016, 0.018])),
            ('arm' + LR[s], stroke([(s * 0.040, 0.112, 0.062), (s * 0.038, 0.070, 0.074), (s * 0.036, 0.030, 0.080)], [0.030, 0.019, 0.0135])),
            ('arm' + LR[s], stroke([(s * 0.036, 0.024, 0.080), (s * 0.037, 0.0145, 0.100)], [0.0135, 0.0150]))]),
        ('tail', egg((0, 0.112, -0.186), (0.026, 0.030, 0.026)))]
    socket = two(lambda s: [(egg((s * 0.056, 0.266, 0.1605), (0.016, 0.0180, 0.0180)), 0.006)])
    BACK, FLANK, PALE, WARM = (linear(c) for c in ('#8a5a35', '#b98252', '#fbeedb', '#c98a50'))

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(FLANK, BACK, step(0.11, 0.21, y) * (1 if z < 0.08 else 0.6))
        if z > 0.085 and y > 0.19:  # the head
            c = mix(linear('#a87246'), WARM, step(0.15, 0.19, z))
            pale = max(spot((x, y, z), (0.052, 0.264, 0.154), (0.031, 0.030, 0.034)) * 0.95, spot((x, y, z), (0.014, 0.222, 0.204), (0.024, 0.018, 0.026)), step(0.222, 0.200, y) * step(0.098, 0.125, z) * 0.95)
            c = mix(c, PALE, min(1, pale * 1.15))
        elif z > 0.02 and x < 0.036 and 0.05 < y < 0.205 and z > 0.045:
            c = mix(c, PALE, step(0.045, 0.015, x) * step(0.05, 0.09, z) * 0.9)
        c = mix(c, WARM * 1.05, spot((x, y, z), (0, 0.205, 0.055), (0.05, 0.04, 0.03)) * 0.7)
        c = mix(c, PALE, step(0.075, 0.035, y) * step(0.062, 0.03, x) * (z < 0.06))
        c = mix(c, PALE * 0.97, step(0.036, 0.016, y) * 0.75)
        c = mix(c, linear('#fffaf2'), step(-0.168, -0.180, z))
        return c * (0.92 + 0.16 * wobble(p, 30, 2) + 0.10 * wobble(p, 80, 5))

    def length(p, n, l):
        x, y, z = abs(p[0]), p[1], p[2]
        l *= 1 - 0.75 * max(spot((x, y, z), (0.052, 0.264, 0.156), (0.022, 0.022, 0.024)), spot((x, y, z), (0, 0.236, 0.216), (0.020, 0.022, 0.024)))
        return l * (0.45 if y < 0.012 else 1) + 0.006 * spot((x, y, z), (0, 0.17, 0.10), (0.05, 0.035, 0.05))
    b.body(limbs, (-0.14, -0.01, -0.235), (0.14, 0.33, 0.245), 0.0046, 6400, color,
           {'length': {'*': 0.015, 'head': 0.0085, 'armL': 0.007, 'armR': 0.007, 'footL': 0.0065, 'footR': 0.0065, 'tail': 0.022, 'neck': 0.016}, 'at': length},
           {'*': (0, -0.35, -1), 'head': (0, 0.10, -1), 'armL': (0, -1, 0.1), 'armR': (0, -1, 0.1), 'footL': (0, -0.1, 1), 'footR': (0, -0.1, 1), 'tail': (0, 0.6, -1)}, 0.016, 0.010, socket)
    for s in (-1, 1):
        # Ears: a deep cup, pink inside, with fur along the back.
        outer, inner, n = [], [], 18
        for t in np.linspace(0, 1, 13):
            w = 0.0245 * math.sin((0.13 + 0.85 * t) * math.pi) ** 0.62 + 0.0015
            c = np.array((s * (0.024 + 0.040 * t + 0.010 * t * t), 0.288 + 0.158 * t, 0.103 - 0.050 * t + 0.016 * t * t))
            across = np.array((0.86, -0.18 * s, -0.50 * s)) if s > 0 else np.array((0.86, 0.18, 0.50))
            front = np.array((s * 0.50, 0.10, 0.86))
            cup = [(math.cos(a), math.sin(a)) for a in np.linspace(math.radians(158), math.radians(382), n // 2)]
            deep = w * 0.85
            back = [c + across * w * u + front * deep * (v + 0.35) for u, v in cup]
            face = [c + across * w * 0.86 * u + front * (deep * (v + 0.35) + 0.0028 + 0.0016 * (v < -0.2)) for u, v in reversed(cup)]
            outer.append([tuple(q) for q in back + face])
        ear = make('ear', *loft(outer))
        rows, across_n = 13, len(outer[0]) // 2

        def ear_color(p, n, s=s):
            inside = n @ np.array((s * 0.50, 0.10, 0.86)) > 0.15
            t = (p[1] - 0.288) / 0.158
            if inside: return mix(linear('#e79a8c'), linear('#f6cdb8'), step(0.1, 0.9, t)) * (0.95 + 0.1 * wobble(p, 60, 1))
            return mix(linear('#a87246'), linear('#5d3a24'), step(0.72, 1.0, t)) * (0.95 + 0.14 * wobble(p, 50, 1))
        finish(ear, ear_color, 0.15, 0.4, 0.55)
        b.add('ear' + LR[s], ear, fur=lambda p, n, s=s: 0.0035 if n @ np.array((s * 0.50, 0.10, 0.86)) < 0.2 else 0.0, flow=(0, 1, 0))
        b.eye(s, (s * 0.0375, 0.266, 0.1500), 0.0182, (s * 0.80, 0.08, 0.60), '#6b3a1c', '#e8cda9', pupil=0.74, open_top=1.03, open_low=0.96, slant=0.0)
        for k in range(5):
            r = (s * (0.020 + 0.003 * (k % 2)), 0.234 - 0.004 * k, 0.203 - 0.002 * k)
            b.add('head', wire([r, (s * (0.052 + 0.004 * k), r[1] + 0.012 - 0.007 * k, 0.212 - 0.004 * k), (s * (0.090 + 0.004 * (k % 3)), r[1] + 0.008 - 0.014 * k, 0.196 - 0.006 * k)], [0.0008, 0.0006, 0.0003], '#fff8ea', 0.5, 4))
        for k in range(4):
            b.add('foot' + LR[s], ball((s * 0.077 + (k - 1.5) * 0.0085, 0.010, 0.0405 - 0.002 * abs(k - 1.5)), 0.0035, '#4a342b', 0.6, 8, (0.8, 0.8, 1.6)))
            b.add('arm' + LR[s], ball((s * 0.037 + (k - 1.5) * 0.0066, 0.008, 0.1155 - 0.002 * abs(k - 1.5)), 0.0028, '#4a342b', 0.6, 8, (0.8, 0.8, 1.6)))
    # A soft split nose and the line under it.
    pink = lambda p, n: linear('#d97f78') * (0.9 + 0.2 * wobble(p, 90, 1))
    b.add('head', finish(make('nose', *loft([[(math.cos(k / 16 * TAU) * w * (1 + 0.25 * math.sin(k / 16 * TAU)), 0.2405 + math.sin(k / 16 * TAU) * h, z) for k in range(16)] for z, w, h in ((0.208, 0.0110, 0.0080), (0.2165, 0.0100, 0.0072), (0.2205, 0.0070, 0.0050), (0.2215, 0.0020, 0.0014))])), pink, 0.7, 0.3, 0.3))
    b.add('head', wire([(0, 0.236, 0.2185), (0, 0.228, 0.2165), (0, 0.222, 0.2130)], [0.0012, 0.0015, 0.0012], '#5a2a28', 0.4, 6))
    for s in (-1, 1):
        b.add('head', wire([(0, 0.2225, 0.2130), (s * 0.007, 0.2185, 0.2112), (s * 0.016, 0.2225, 0.2050)], [0.0013, 0.0013, 0.0007], '#5a2a28', 0.4, 6))
    return b


def quad(name, hip, knee, hock, foot, shoulder, elbow, wrist, neck, head, lids, ears, tail, root):
    """The bones of anything that walks on four hooves. Places are for the left side."""
    bones = {'root': (None, root), 'chest': ('root', (0, root[1], root[2] + (shoulder[2] - root[2]) * 0.4)), 'neck': ('chest', neck), 'head': ('neck', head), 'tail': ('root', tail)}
    for s in (1, -1):
        at = lambda p: (s * p[0], p[1], p[2])
        k = LR[s]
        bones |= {'ear' + k: ('head', at(ears)), 'lid' + k: ('head', at(lids)), 'leg' + k: ('root', at(hip)), 'shin' + k: ('leg' + k, at(knee)), 'foot' + k: ('shin' + k, at(hock)),
                  'arm' + k: ('chest', at(shoulder)), 'fore' + k: ('arm' + k, at(elbow)), 'hand' + k: ('fore' + k, at(wrist))}
    return Beast(name, bones)


def hoof(b, bone, at, r, high, color, split=0.12):
    """Two toes of horn."""
    for t in (-1, 1):
        rows = []
        for y, w in ((0.0, 1.0), (high * 0.2, 1.02), (high * 0.65, 0.90), (high, 0.80), (high * 1.02, 0.1)):
            rows.append([(at[0] + t * r * (0.5 + split * 0.5) + math.cos(a) * r * 0.52 * w, y, at[2] + math.sin(a) * r * (1.15 if math.sin(a) > 0 else 0.85) * w + (high - y) * 0.30) for a in np.linspace(0, TAU, 15)[:-1]])
        b.add(bone, finish(make('hoof', *loft(rows)), lambda p, n: linear(color) * (0.8 + 0.5 * p[1] / high + 0.12 * wobble(p, 60, 1)), 0.55, 0.3))


def leaf_ear(b, side, root, tip, wide, front, back_color, inside_color, fur=0.006, deep=0.55, droop=0.0, point=3.2):
    """A cupped ear from `root` to `tip`, open towards `front`."""
    root, tip, front = (np.array((side * v[0], v[1], v[2]), float) for v in (root, tip, front))
    along = tip - root
    front = front - along * (front @ along) / (along @ along)
    front /= np.linalg.norm(front)
    across = np.cross(along / np.linalg.norm(along), front)
    rows = []
    for t in np.linspace(0, 1, 12):
        w = wide * (0.42 + 0.58 * math.sin(min(1, t * 1.7) * math.pi / 2)) * (1 - t ** point) ** 0.62 + 0.002
        c = root + along * t + np.array((0, -droop * t * t, 0))
        cup = [(math.cos(a), math.sin(a)) for a in np.linspace(math.radians(165), math.radians(375), 10)]
        d = w * deep * (1.25 - t * 0.6)
        rows.append([tuple(c + across * w * u + front * d * v) for u, v in cup] + [tuple(c + across * w * 0.90 * u + front * (d * v * 0.90 + wide * 0.10)) for u, v in reversed(cup)])
    inside = lambda n: n @ front > 0.10
    ear = finish(make('ear', *loft(rows)), lambda p, n: (linear(inside_color) if inside(n) else back_color(p, n) if callable(back_color) else linear(back_color)) * (0.92 + 0.14 * wobble(p, 40, 1)), 0.15, 0.4, 0.45)
    b.add('ear' + LR[side], ear, fur=lambda p, n: fur * 0.25 if inside(n) else fur, flow=tuple(along))


def cow():
    b = quad('cow', (0.115, 0.56, -0.36), (0.125, 0.375, -0.315), (0.118, 0.215, -0.420), (0.118, 0.06, -0.395), (0.120, 0.50, 0.215), (0.112, 0.345, 0.200), (0.105, 0.185, 0.225),
             (0, 0.66, 0.27), (0, 0.775, 0.455), (0.085, 0.788, 0.530), (0.098, 0.835, 0.440), (0, 0.69, -0.495), (0, 0.60, -0.28))
    limbs = [
        ('root', egg((0, 0.560, -0.300), (0.185, 0.165, 0.205))), ('root', stroke([(0, 0.655, -0.42), (0, 0.665, -0.10)], [0.075, 0.085])), ('root', egg((0, 0.505, -0.08), (0.205, 0.195, 0.250))),
        ('chest', egg((0, 0.525, 0.140), (0.175, 0.195, 0.190))), ('chest', stroke([(0, 0.665, -0.08), (0, 0.690, 0.160)], [0.080, 0.080])), ('chest', egg((0, 0.455, 0.255), (0.095, 0.120, 0.100))),
        ('neck', stroke([(0, 0.605, 0.205), (0, 0.700, 0.375)], [0.140, 0.100])), ('neck', stroke([(0, 0.50, 0.290), (0, 0.620, 0.400)], [0.050, 0.055])),
        ('head', egg((0, 0.795, 0.470), (0.098, 0.090, 0.095))), ('head', stroke([(0, 0.800, 0.510), (0, 0.700, 0.640)], [0.080, 0.062])), ('head', egg((0, 0.688, 0.665), (0.074, 0.056, 0.060))), ('head', egg((0, 0.655, 0.635), (0.052, 0.036, 0.060))),
        ('head', stroke([(-0.045, 0.868, 0.445), (0.045, 0.868, 0.445)], 0.034)),
        ('tail', stroke([(0, 0.700, -0.485), (0, 0.660, -0.530), (0, 0.50, -0.535), (0, 0.34, -0.520)], [0.028, 0.019, 0.013, 0.012])), ('tail', stroke([(0, 0.35, -0.520), (0, 0.27, -0.518), (0, 0.20, -0.505)], [0.014, 0.030, 0.012])),
        ('root', egg((0, 0.325, -0.245), (0.085, 0.060, 0.085))),
        *two(lambda s: [
            ('head', egg((s * 0.062, 0.770, 0.500), (0.050, 0.060, 0.070))), ('head', egg((s * 0.040, 0.688, 0.672), (0.036, 0.038, 0.044))), ('head', stroke([(s * 0.060, 0.822, 0.520), (s * 0.098, 0.822, 0.500)], 0.022)),
            ('leg' + LR[s], egg((s * 0.110, 0.520, -0.345), (0.092, 0.165, 0.130))), ('leg' + LR[s], stroke([(s * 0.120, 0.47, -0.33), (s * 0.125, 0.375, -0.325)], [0.090, 0.062])),
            ('shin' + LR[s], stroke([(s * 0.125, 0.375, -0.325), (s * 0.119, 0.235, -0.410)], [0.056, 0.036])), ('shin' + LR[s], egg((s * 0.118, 0.225, -0.424), (0.031, 0.040, 0.034))),
            ('foot' + LR[s], stroke([(s * 0.118, 0.215, -0.415), (s * 0.118, 0.095, -0.395), (s * 0.118, 0.055, -0.385)], [0.031, 0.027, 0.037])),
            ('arm' + LR[s], egg((s * 0.108, 0.500, 0.195), (0.078, 0.150, 0.110))), ('arm' + LR[s], stroke([(s * 0.110, 0.42, 0.200), (s * 0.110, 0.345, 0.205)], [0.066, 0.050])),
            ('fore' + LR[s], stroke([(s * 0.110, 0.345, 0.205), (s * 0.106, 0.200, 0.218)], [0.050, 0.036])), ('fore' + LR[s], egg((s * 0.105, 0.190, 0.224), (0.036, 0.040, 0.037))),
            ('hand' + LR[s], stroke([(s * 0.105, 0.180, 0.220), (s * 0.105, 0.095, 0.222), (s * 0.105, 0.055, 0.230)], [0.031, 0.027, 0.037]))])]
    carve = [*two(lambda s: [(egg((s * 0.112, 0.790, 0.545), (0.026, 0.026, 0.028)), 0.010), (egg((s * 0.040, 0.704, 0.722), (0.013, 0.017, 0.020)), 0.008)])]
    RED, DEEP, WHITE = linear('#8c3d1c'), linear('#5c2412'), linear('#fff6e8')

    def white(p):
        """How far inside the white this is, in metres: face, chest, belly, socks, tail."""
        x, y, z = abs(p[0]), p[1], p[2]
        edge = 0.034 * wobble(p, 9, 3) + 0.010 * wobble(p, 30, 6)
        face = min(z - 0.445 - 0.10 * max(0, y - 0.80), 1) - max(0, x - 0.075) * 1.6
        patch = 0.052 - math.hypot((x - 0.100) * 0.9, (y - 0.800) * 1.0, (z - 0.520) * 0.9)  # brown round the eyes
        chest = min(z - 0.255 - x * 0.7 - max(0, y - 0.52) * 0.55, 0.65 - y, y - 0.42) if z < 0.47 else -1
        belly = 0.385 - y - abs(z + 0.05) * 0.10 if x < 0.13 and -0.36 < z < 0.26 and y > 0.24 else -1
        socks = 0.190 - y if z < 0.32 else -1
        side = 0.092 - math.hypot((z + 0.045) * 0.75, (y - 0.545) * 0.8) if p[0] > 0 else 0.070 - math.hypot((z + 0.16) * 0.8, (y - 0.60) * 0.9)
        crest = min(0.05 - x * 1.2 - abs(z - 0.30) * 0.25, y - 0.70)
        return max(min(face, -patch), chest, belly, socks, side if x > 0.05 else -1, crest) + edge

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(RED, DEEP, step(0.45, 0.72, y) * 0.35 + 0.2 * (0.5 + 0.5 * wobble(p, 9, 1)))
        c = mix(c, WHITE, step(-0.006, 0.006, white(p)))
        muzzle = step(0.664, 0.684, z + 0.10 * (0.70 - y))
        c = mix(c, linear('#e9a497'), max(muzzle, spot((x, y, z), (0.0, 0.310, -0.245), (0.09, 0.05, 0.09)) * 0.9))
        c = mix(c, linear('#4d2523'), spot((x, y, z), (0.040, 0.704, 0.718), (0.014, 0.018, 0.022)))
        return c * (0.93 + 0.12 * wobble(p, 22, 2))

    def length(p, n, l):
        x, y, z = abs(p[0]), p[1], p[2]
        l *= 1 - step(0.655, 0.680, z + 0.10 * (0.70 - y))
        l *= 1 - 0.8 * spot((x, y, z), (0.105, 0.790, 0.540), (0.032, 0.032, 0.036))
        l *= 1 - min(1, 1.3 * spot((x, y, z), (0, 0.300, -0.245), (0.09, 0.04, 0.09)))
        return (l + 0.026 * spot((x, y, z), (0, 0.885, 0.470), (0.060, 0.040, 0.050)) + 0.012 * step(0.05, 0.02, x) * step(0.72, 0.76, y) * (z < 0.42) + (0.030 if z < -0.47 and y < 0.35 else 0)) * (0.3 if y < 0.045 else 1)
    b.body(limbs, (-0.27, 0.015, -0.60), (0.27, 0.95, 0.78), 0.0105, 9500, color,
           {'length': {'*': 0.011, 'head': 0.008, **{k + s: 0.007 for k in ('shin', 'foot', 'fore', 'hand') for s in 'LR'}}, 'at': length},
           {'*': (0, -0.7, -1), 'neck': (0, -0.6, -1), 'head': (0, -1, 0.7), 'tail': (0, -1, 0), **{k + s: (0, -1, -0.1) for k in ('leg', 'shin', 'foot', 'arm', 'fore', 'hand') for s in 'LR'}}, 0.030, 0.018, carve, 0.22, 0.4, 0.10)
    for s in (-1, 1):
        b.eye(s, (s * 0.0815, 0.790, 0.525), 0.0300, (s * 0.84, 0.03, 0.54), '#6a3a1d', '#8c3d1c', pupil=0.72, open_top=0.80, open_low=0.88, wide=1.1, lid_fur=0.005)
        # Long pale lashes.
        for k in range(6):
            a = (k - 2.5) * 0.24
            out = np.array((s * 0.84, 0, 0.54)) + np.array((s * -0.54, 0, 0.84)) * math.sin(a) * 1.2
            root = np.array((s * 0.0815, 0.8095, 0.525)) + out * 0.0245
            b.add('lid' + LR[s], wire([tuple(root), tuple(root + out * 0.012 + (0, 0.001, 0)), tuple(root + out * 0.020 + (0, 0.007, 0))], [0.0013, 0.001, 0.0004], '#3a1c12', 0.3, 4))
        leaf_ear(b, s, (0.092, 0.842, 0.440), (0.225, 0.822, 0.425), 0.050, (0.15, -0.35, 1), '#8c3d1c', '#f0b9a4', 0.012, 0.55, 0.012)
        horn = [(s * (0.055 + 0.075 * math.sin(t * 1.9)), 0.880 + 0.075 * t ** 1.6, 0.440 + 0.020 * t) for t in np.linspace(0, 1, 9)]
        b.add('head', wire(horn, [0.0185 * (1 - 0.82 * t ** 1.3) for t in np.linspace(0, 1, 9)], lambda p, n: mix(linear('#f1e2c4'), linear('#5a4335'), step(0.925, 0.955, p[1])) * (0.92 + 0.08 * math.sin(p[1] * 700)), 0.6, 12))
        for z in (-0.275, -0.215):
            b.add('root', wire([(s * 0.034, 0.285, z), (s * 0.036, 0.262, z), (s * 0.036, 0.250, z)], [0.013, 0.010, 0.007], '#e79a8c', 0.4, 9))
        for bone, z in (('foot', -0.385), ('hand', 0.230)):
            hoof(b, bone + LR[s], (s * (0.118 if bone == 'foot' else 0.105), 0, z), 0.037, 0.050, '#4a3a33')
    b.add('head', wire([(-0.052, 0.672, 0.700), (-0.030, 0.660, 0.716), (0, 0.657, 0.722), (0.030, 0.660, 0.716), (0.052, 0.672, 0.700)], [0.0012, 0.003, 0.0034, 0.003, 0.0012], '#7a3b38', 0.4, 6))
    # A leather collar with a brass bell.
    ring = b.around((0, 0.640, 0.300), (0, 0.45, 0.89), 0.007)
    b.add(None, wire(ring, 0.0125, lambda p, n: linear('#b3242a') * (0.9 + 0.2 * wobble(p, 60, 1)), 0.45, 10, True))
    low = min(ring, key=lambda q: q[1])
    b.add(None, *[t for t in (lathe([(0.001, 0.0), (0.013, -0.002), (0.024, -0.010), (0.028, -0.030), (0.034, -0.054), (0.038, -0.060), (0.034, -0.060), (0.001, -0.050)], 20, '#e0a02c', 0.95, (low[0], low[1] - 0.012, low[2] + 0.014)),
        ball((low[0], low[1] - 0.072, low[2] + 0.014), 0.010, '#7a5418', 0.8, 10))])
    return b


def sheep():
    b = quad('sheep', (0.085, 0.36, -0.220), (0.092, 0.245, -0.200), (0.088, 0.150, -0.262), (0.088, 0.045, -0.245), (0.085, 0.33, 0.130), (0.082, 0.230, 0.120), (0.078, 0.130, 0.135),
             (0, 0.47, 0.18), (0, 0.565, 0.275), (0.050, 0.572, 0.330), (0.055, 0.600, 0.275), (0, 0.44, -0.345), (0, 0.42, -0.17))
    limbs = [
        ('root', egg((0, 0.410, -0.175), (0.165, 0.150, 0.185))), ('root', egg((0, 0.395, -0.04), (0.172, 0.160, 0.180))), ('chest', egg((0, 0.405, 0.095), (0.150, 0.155, 0.155))),
        ('neck', stroke([(0, 0.450, 0.130), (0, 0.535, 0.230)], [0.110, 0.080])), ('head', egg((0, 0.622, 0.262), (0.058, 0.040, 0.050))),
        ('head', egg((0, 0.572, 0.290), (0.056, 0.060, 0.062))), ('head', stroke([(0, 0.565, 0.320), (0, 0.500, 0.398)], [0.045, 0.030])), ('head', egg((0, 0.488, 0.400), (0.031, 0.026, 0.028))),
        ('tail', stroke([(0, 0.450, -0.335), (0, 0.360, -0.372), (0, 0.290, -0.365)], [0.030, 0.036, 0.022])),
        *two(lambda s: [
            ('head', egg((s * 0.024, 0.525, 0.340), (0.024, 0.032, 0.040))),
            ('leg' + LR[s], egg((s * 0.088, 0.330, -0.205), (0.065, 0.105, 0.085))), ('leg' + LR[s], stroke([(s * 0.092, 0.29, -0.20), (s * 0.092, 0.235, -0.205)], [0.055, 0.042])),
            ('shin' + LR[s], stroke([(s * 0.092, 0.235, -0.205), (s * 0.088, 0.150, -0.256)], [0.036, 0.022])),
            ('foot' + LR[s], stroke([(s * 0.088, 0.150, -0.256), (s * 0.088, 0.070, -0.245), (s * 0.088, 0.042, -0.240)], [0.0215, 0.0175, 0.024])),
            ('arm' + LR[s], egg((s * 0.080, 0.310, 0.125), (0.055, 0.095, 0.075))), ('arm' + LR[s], stroke([(s * 0.083, 0.28, 0.125), (s * 0.082, 0.225, 0.125)], [0.048, 0.034])),
            ('fore' + LR[s], stroke([(s * 0.082, 0.225, 0.125), (s * 0.079, 0.135, 0.133)], [0.031, 0.022])),
            ('hand' + LR[s], stroke([(s * 0.079, 0.135, 0.133), (s * 0.079, 0.070, 0.134), (s * 0.079, 0.042, 0.140)], [0.0220, 0.0175, 0.024]))])]
    carve = [*two(lambda s: [(egg((s * 0.0665, 0.572, 0.340), (0.017, 0.017, 0.018)), 0.006), (egg((s * 0.014, 0.500, 0.428), (0.005, 0.010, 0.010)), 0.004)])]
    WOOL, SHADE, COAL = linear('#fbf3e2'), linear('#e2cfae'), linear('#2b2226')

    def wool(p):
        """1 where the wool grows, 0 on the bare black face and legs."""
        x, y, z = abs(p[0]), p[1], p[2]
        face = step(0.262, 0.285, z + 0.35 * (0.60 - y)) * (1 - spot((x, y, z), (0, 0.640, 0.270), (0.062, 0.028, 0.050)) * 1.3) if y > 0.44 and z > 0.2 else 0
        legs = step(0.215, 0.185, y + 0.010 * wobble(p, 30, 1))
        return max(0, min(1, 1 - max(face, legs)))

    def color(p, n):
        w = wool(p)
        c = mix(SHADE, WOOL, 0.55 + 0.45 * step(-0.4, 0.5, wobble(p, 26, 2)))
        dark = mix(COAL, linear('#4a3c3e'), spot((abs(p[0]), p[1], p[2]), (0, 0.490, 0.425), (0.035, 0.030, 0.030)))
        return mix(dark, c, step(0.35, 0.65, w)) * (0.94 + 0.12 * wobble(p, 40, 2))

    def length(p, n, l):
        x, y, z = abs(p[0]), p[1], p[2]
        bare = 1 - 0.8 * spot((x, y, z), (0.060, 0.572, 0.336), (0.022, 0.022, 0.024))
        return mix(0.0045 * bare * (z < 0.418 or y > 0.51), 0.034, wool(p) ** 1.5) * (0.4 if y < 0.03 else 1)
    curls = lambda p: 0.0075 * np.sin(p[..., 0] * 85 + 2 * np.sin(p[..., 1] * 40)) * np.sin(p[..., 1] * 80 + 1.5 * np.sin(p[..., 2] * 45)) * np.sin(p[..., 2] * 82 + 2 * np.sin(p[..., 0] * 38)) * step(0.22, 0.27, p[..., 1]) * step(0.30, 0.25, p[..., 2] - 0.5 * np.maximum(0, p[..., 1] - 0.6))
    b.body(limbs, (-0.23, 0.015, -0.45), (0.23, 0.72, 0.47), 0.0082, 9000, color, {'length': {'*': 0.03}, 'at': length},
           {'*': (0, -0.6, -0.4), 'head': (0, -1, 0.5), **{k + s: (0, -1, -0.1) for k in ('shin', 'foot', 'fore', 'hand') for s in 'LR'}}, 0.026, 0.014, carve, 0.1, 0.5, 0.2, curls)
    for s in (-1, 1):
        b.eye(s, (s * 0.0490, 0.573, 0.3290), 0.0195, (s * 0.80, 0.04, 0.60), '#c98f3a', '#2b2226', rim='#171113', pupil=0.60, open_top=0.72, open_low=0.88, lid_fur=0.003)
        leaf_ear(b, s, (0.050, 0.603, 0.278), (0.152, 0.578, 0.282), 0.029, (0.1, -0.35, 1), '#2b2226', '#c98a80', 0.005, 0.5, 0.010)
        for bone, z in (('foot', -0.240), ('hand', 0.140)):
            hoof(b, bone + LR[s], (s * (0.088 if bone == 'foot' else 0.079), 0, z), 0.025, 0.036, '#1c1617')
    b.add('head', wire([(0, 0.496, 0.4275), (0, 0.486, 0.428), (0, 0.478, 0.4245)], [0.0012, 0.0018, 0.0012], '#0f0b0c', 0.5, 6))
    for s in (-1, 1):
        b.add('head', wire([(0, 0.478, 0.4245), (s * 0.012, 0.474, 0.4200), (s * 0.026, 0.480, 0.4040)], [0.0018, 0.0017, 0.0008], '#0f0b0c', 0.5, 6))
    return b


def pig():
    b = quad('pig', (0.105, 0.30, -0.225), (0.112, 0.195, -0.200), (0.108, 0.115, -0.250), (0.108, 0.035, -0.240), (0.105, 0.27, 0.150), (0.102, 0.180, 0.140), (0.098, 0.100, 0.150),
             (0, 0.36, 0.22), (0, 0.385, 0.290), (0.068, 0.432, 0.385), (0.070, 0.470, 0.330), (0, 0.41, -0.385), (0, 0.34, -0.17))
    limbs = [
        ('root', egg((0, 0.345, -0.205), (0.170, 0.160, 0.185))), ('root', egg((0, 0.315, -0.02), (0.178, 0.170, 0.210))), ('chest', egg((0, 0.335, 0.130), (0.160, 0.155, 0.160))),
        ('neck', stroke([(0, 0.350, 0.170), (0, 0.375, 0.285)], [0.140, 0.112])), ('head', egg((0, 0.405, 0.330), (0.108, 0.105, 0.098))),
        ('head', stroke([(0, 0.385, 0.375), (0, 0.346, 0.432)], [0.078, 0.047])), ('head', egg((0, 0.312, 0.415), (0.050, 0.036, 0.060))),
        *two(lambda s: [
            ('head', egg((s * 0.060, 0.350, 0.350), (0.055, 0.060, 0.068))),
            ('leg' + LR[s], egg((s * 0.105, 0.270, -0.225), (0.080, 0.120, 0.105))), ('leg' + LR[s], stroke([(s * 0.112, 0.24, -0.215), (s * 0.112, 0.190, -0.205)], [0.066, 0.052])),
            ('shin' + LR[s], stroke([(s * 0.112, 0.190, -0.205), (s * 0.108, 0.110, -0.246)], [0.046, 0.031])),
            ('foot' + LR[s], stroke([(s * 0.108, 0.110, -0.246), (s * 0.108, 0.060, -0.240), (s * 0.108, 0.040, -0.236)], [0.030, 0.027, 0.031])),
            ('arm' + LR[s], egg((s * 0.102, 0.255, 0.145), (0.070, 0.110, 0.088))), ('arm' + LR[s], stroke([(s * 0.104, 0.22, 0.145), (s * 0.102, 0.170, 0.142)], [0.058, 0.044])),
            ('fore' + LR[s], stroke([(s * 0.102, 0.170, 0.142), (s * 0.099, 0.100, 0.148)], [0.040, 0.030])),
            ('hand' + LR[s], stroke([(s * 0.099, 0.100, 0.148), (s * 0.099, 0.060, 0.149), (s * 0.099, 0.040, 0.153)], [0.030, 0.027, 0.031]))])]
    carve = [*two(lambda s: [(egg((s * 0.088, 0.430, 0.400), (0.017, 0.017, 0.019)), 0.007)])]
    PINK, PALE, ROSE = linear('#f09c8c'), linear('#fcc9b8'), linear('#dc6f64')

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(PALE, PINK, step(0.16, 0.42, y) * 0.75 + 0.15 * wobble(p, 8, 1))
        c = mix(c, ROSE, 0.55 * max(spot((x, y, z), (0.068, 0.355, 0.400), (0.040, 0.035, 0.045)), spot((x, y, z), (0, 0.360, 0.480), (0.07, 0.06, 0.05)), step(0.13, 0.04, y) * 0.6))
        # Mud from the last good wallow.
        mud = step(0.0, 0.05, 0.085 - y + 0.06 * wobble(p, 16, 4)) * 0.75 + step(0.02, 0.06, 0.05 - math.hypot(z + 0.17, y - 0.42) * 0.9 + 0.05 * wobble(p, 18, 8)) * (p[0] > 0.02) * 0.6
        return mix(c, linear('#7a4b30'), min(0.8, mud)) * (0.95 + 0.10 * wobble(p, 26, 2))

    def length(p, n, l):
        x, y, z = abs(p[0]), p[1], p[2]
        l *= 1 - step(0.440, 0.462, z)
        l *= 1 - 0.85 * spot((x, y, z), (0.082, 0.430, 0.396), (0.026, 0.026, 0.030))
        return (l + 0.008 * step(0.035, 0.01, x) * step(0.44, 0.48, y)) * (0.3 if y < 0.03 else 1)
    b.body(limbs, (-0.24, 0.012, -0.44), (0.24, 0.56, 0.54), 0.0090, 8500, color, {'length': {'*': 0.0062, 'head': 0.0050}, 'at': length},
           {'*': (0, -0.6, -1), 'head': (0, 0.2, -1), **{k + s: (0, -1, -0.1) for k in ('leg', 'shin', 'foot', 'arm', 'fore', 'hand') for s in 'LR'}}, 0.030, 0.016, carve, 0.42, 0.45, 0.4)
    # The snout: a soft round plate with two deep nostrils.
    plate = [[(math.cos(a) * w * (1 + 0.06 * math.cos(2 * a)), 0.343 + math.sin(a) * w * 0.86 - dz * 0.35, 0.462 + dz) for a in np.linspace(0, TAU, 29)[:-1]] for w, dz in ((0.040, -0.02), (0.050, 0.000), (0.0565, 0.012), (0.0575, 0.024), (0.0530, 0.0325), (0.0460, 0.0340), (0.030, 0.0315), (0.012, 0.0310), (0.001, 0.0310))]
    b.add('head', finish(make('snout', *loft(plate)), lambda p, n: mix(ROSE, PINK, 0.35 + 0.3 * wobble(p, 30, 1)) * (0.95 + 0.1 * wobble(p, 90, 2)), 0.6, 0.5, 0.35))
    for s in (-1, 1):
        b.add('head', ball((s * 0.0205, 0.334, 0.4915), 0.0105, lambda p, n: linear('#7a2f2c'), 0.4, 14, (0.85, 1.45, 0.35)))
        b.eye(s, (s * 0.0735, 0.431, 0.3870), 0.0215, (s * 0.70, 0.05, 0.72), '#6b4a30', '#eda592', rim='#9a4b42', pupil=0.70, open_top=0.86, open_low=0.80, lid_fur=0.002)
        for k in range(4):
            root = np.array((s * (0.079 + 0.004 * k), 0.4485, 0.4040 - 0.004 * k))
            out = np.array((s * 0.75, 0.2, 0.65))
            b.add('lid' + LR[s], wire([tuple(root), tuple(root + out * 0.010 + (0, 0.002, 0))], [0.0010, 0.0004], '#fbe6d6', 0.3, 4))
        # Big ears that flop forward over the brow.
        leaf_ear(b, s, (0.062, 0.478, 0.318), (0.158, 0.548, 0.420), 0.060, (0.10, -0.75, 0.75), '#f09c8c', '#e58377', 0.004, 0.40, 0.050)
        for bone, z in (('foot', -0.236), ('hand', 0.153)):
            hoof(b, bone + LR[s], (s * (0.108 if bone == 'foot' else 0.099), 0, z), 0.033, 0.040, '#6d4a40')
    b.add('head', wire([(-0.056, 0.318, 0.425), (-0.040, 0.302, 0.450), (0, 0.296, 0.464), (0.040, 0.302, 0.450), (0.056, 0.318, 0.425)], [0.0010, 0.0026, 0.0028, 0.0026, 0.0010], '#a24d46', 0.4, 6))
    tail = [(math.sin(t * 11) * 0.026 * min(1, t * 3), 0.415 + math.cos(t * 11) * 0.026 * min(1, t * 3), -0.375 - t * 0.075) for t in np.linspace(0, 1, 34)]
    b.add('tail', wire(tail, [0.0135 * (1 - 0.6 * t) for t in np.linspace(0, 1, 34)], lambda p, n: PINK * 0.97, 0.4, 9))
    return b


# ---- Birds ----

def feather(at, out, back, long, wide, color, lace=None, curl=0.10, cup=0.16):
    """One thin feather lying along `back`, its face towards `out`, with a quill and a paler or darker edge."""
    at, out, back = np.array(at, float), np.array(out, float), np.array(back, float)
    out /= np.linalg.norm(out)
    back = back - out * (back @ out)
    back /= np.linalg.norm(back)
    side = np.cross(out, back)
    across = (-1, -0.55, 0, 0.55, 1)
    rings, shades = [], []
    for t, w in ((0.0, 0.35), (0.25, 0.86), (0.55, 1.0), (0.78, 0.86), (0.93, 0.52), (1.0, 0.12)):
        middle = at + back * long * t + out * (curl * long * math.sin(t * math.pi * 0.9) * 0.35)
        top = [middle + side * wide * 0.5 * w * u - out * wide * cup * u * u * w + out * wide * (0.030 if u == 0 else 0) for u in across]
        low = [q - out * wide * 0.035 for q in reversed(top)]
        rings.append([tuple(q) for q in top + low])
        shades += [(t, abs(u) * w) for u in across + across[::-1]]
    thing = make('feather', *loft(rings))
    base = linear(color)
    edge = linear(lace) if lace else base * 0.8
    tone = 0.93 + 0.14 * abs(math.sin(at[0] * 911 + at[1] * 577 + at[2] * 313))
    finish(thing, '#ffffff', 0.30, 0.55, 0.15)
    layer = thing.data.color_attributes['Color'].data
    for v in thing.data.vertices:
        t, u = shades[v.index] if v.index < len(shades) else (0.5, 0.5)
        c = mix(base, edge, max(step(0.55, 1.0, u), step(0.80, 1.0, t))) * tone * (0.80 + 0.20 * step(0, 0.3, t)) * (1.08 if u == 0 else 1)
        layer[v.index].color = (*np.clip(c, 0, 1), 1)
    return thing


def wing(b, s, rows, lift=0.004):
    """Rows of feathers folded along the side, from the long ones underneath to the small ones at the shoulder.
    Each row: count, first z, last z, first y, last y, long, wide, direction, color, edge."""
    for layer, (count, z0, z1, y0, y1, long, wide, way, color, lace) in enumerate(rows):
        for k in range(count):
            t = k / max(1, count - 1)
            y, z = mix(y0, y1, t), mix(z0, z1, t)
            reach = np.linspace(0, 0.3, 300)
            line = np.stack([reach, np.full(300, y), np.full(300, z)], 1)
            inside = np.nonzero(b.field(line) < 0)[0]
            x = reach[inside[-1]] if len(inside) else 0.05
            e = 1e-3
            here = np.array((x, y, z))
            slope = np.array([b.field(here + d) - b.field(here - d) for d in np.eye(3) * e])
            slope /= np.linalg.norm(slope)
            at = here + slope * (lift + 0.0036 * layer + 0.0011 * (k % 2))
            b.add('wing' + LR[s], feather(at * (s, 1, 1), slope * (s, 1, 1), way, long * (1 - 0.12 * abs(t - 0.4)), wide, color, lace))


def bird_bones(name, hip, ankle, neck, head, eye, wing_at, tail, root):
    bones = {'root': (None, root), 'neck': ('root', neck), 'head': ('neck', head), 'tail': ('root', tail)}
    for s in (1, -1):
        at = lambda p: (s * p[0], p[1], p[2])
        bones |= {'lid' + LR[s]: ('head', at(eye)), 'wing' + LR[s]: ('root', at(wing_at)), 'leg' + LR[s]: ('root', at(hip)), 'foot' + LR[s]: ('leg' + LR[s], at(ankle))}
    return Beast(name, bones)


def bird_foot(b, s, x, top, z, thick, long, color, web=False):
    """A scaly shank and three toes forward, one back."""
    bone = 'foot' + LR[s]
    skin = lambda p, n: linear(color) * (0.80 + 0.22 * abs(math.sin(p[1] * 330)) + 0.10 * wobble(p, 60, 1))
    b.add(bone, wire([(s * x, top, z - 0.006), (s * x, top * 0.55, z), (s * x, 0.014, z + 0.002)], [thick * 1.2, thick * 0.92, thick * 1.1], skin, 0.45, 10))
    tips = []
    for a, size in ((-0.55, 0.92), (0, 1.08), (0.55, 0.92), (math.pi, 0.50)):
        d = np.array((math.sin(a), 0, math.cos(a)))
        root = np.array((s * x, 0.012, z + 0.002))
        line = [root, root + d * long * size * 0.35 + (0, 0.003, 0), root + d * long * size * 0.72 + (0, -0.003, 0), root + d * long * size + (0, -0.006, 0)]
        b.add(bone, wire([tuple(q) for q in line], [thick, thick * 0.92, thick * 0.78, thick * 0.55], skin, 0.45, 8))
        b.add(bone, wire([tuple(line[-1]), tuple(line[-1] + d * thick * 1.6 + (0, -0.002, 0))], [thick * 0.42, thick * 0.08], '#6b4b2c', 0.7, 6))
        tips.append(line[-1])
    if web:
        rim = [np.array((s * x, 0.010, z + 0.002)), tips[0], (tips[0] + tips[1]) / 2 - (0, 0, long * 0.16), tips[1], (tips[1] + tips[2]) / 2 - (0, 0, long * 0.16), tips[2]]
        b.add(bone, finish(make('web', *loft([[tuple(np.array(q) * (1, 0, 1) + (0, 0.007 + o, 0)) for q in rim] for o in (-0.0022, 0.0022)])), lambda p, n: linear(color) * 0.92, 0.5, 0.3, 0.5))


def hen():
    b = bird_bones('hen', (0.050, 0.150, 0.0), (0.052, 0.098, -0.004), (0, 0.255, 0.085), (0, 0.375, 0.128), (0.024, 0.413, 0.158), (0.080, 0.265, 0.060), (0, 0.270, -0.130), (0, 0.18, -0.01))
    limbs = [
        ('root', egg((0, 0.218, -0.020), (0.103, 0.092, 0.142))), ('root', egg((0, 0.203, 0.075), (0.082, 0.086, 0.074))), ('root', egg((0, 0.180, -0.085), (0.084, 0.076, 0.082))),
        ('tail', stroke([(0, 0.250, -0.105), (0, 0.310, -0.185)], [0.064, 0.028])),
        ('neck', stroke([(0, 0.240, 0.075), (0, 0.315, 0.118), (0, 0.375, 0.132)], [0.072, 0.048, 0.036])), ('head', egg((0, 0.405, 0.140), (0.036, 0.037, 0.043))),
        *two(lambda s: [('leg' + LR[s], egg((s * 0.050, 0.138, 0.002), (0.038, 0.050, 0.046))), ('leg' + LR[s], stroke([(s * 0.051, 0.115, 0.0), (s * 0.052, 0.090, -0.003)], [0.026, 0.013]))])]
    RUST, GOLD, CREAM = linear('#a8481a'), linear('#d8812f'), linear('#f3c98a')

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(GOLD, RUST, step(0.22, 0.42, y))
        c = mix(c, CREAM, step(0.20, 0.13, y) * 0.75)
        c = mix(c, GOLD * 1.1, spot((x, y, z), (0, 0.30, 0.16), (0.06, 0.06, 0.05)) * 0.6)
        return c * (0.90 + 0.18 * wobble(p, 34, 2))
    b.body(limbs, (-0.14, 0.07, -0.24), (0.14, 0.46, 0.21), 0.0050, 7000, color,
           {'length': {'*': 0.016, 'head': 0.006, 'neck': 0.020, 'tail': 0.016}, 'at': lambda p, n, l: l * (1 - 0.9 * spot((abs(p[0]), p[1], p[2]), (0.030, 0.405, 0.160), (0.020, 0.022, 0.026))) + 0.008 * step(0.16, 0.12, p[1])},
           {'*': (0, -0.75, -1), 'neck': (0, -1, -0.15), 'head': (0, -0.4, -1), 'legL': (0, -1, -0.2), 'legR': (0, -1, -0.2), 'tail': (0, 0.55, -1)}, 0.020, 0.012, (), 0.2, 0.5, 0.15)
    for s in (-1, 1):
        wing(b, s, [
            (7, -0.080, 0.012, 0.196, 0.186, 0.118, 0.034, (0, -0.02, -1), '#7a2f10', '#3c1a10'),
            (8, -0.078, 0.034, 0.222, 0.206, 0.088, 0.036, (0, -0.10, -1), '#a8481a', '#5e2410'),
            (8, -0.062, 0.050, 0.246, 0.228, 0.064, 0.034, (0, -0.16, -1), '#c4642a', '#7a3214'),
            (7, -0.036, 0.062, 0.266, 0.250, 0.048, 0.030, (0, -0.20, -1), '#d47a36', '#8f4119')])
        bird_foot(b, s, 0.052, 0.100, 0.0, 0.0078, 0.056, '#eaa93a')
        # The bare red face, eye, ear and wattle.
        red = lambda p, n: linear('#cf2a24') * (0.88 + 0.22 * wobble(p, 120, 1))
        b.add('head', ball((s * 0.0265, 0.407, 0.158), 0.0190, red, 0.45, 16, (0.55, 0.95, 1.05)))
        b.add('head', ball((s * 0.0125, 0.366, 0.172), 0.0125, red, 0.55, 14, (0.55, 1.75, 0.95)))
        b.add('head', ball((s * 0.0340, 0.388, 0.140), 0.0080, '#f0d9c4', 0.3, 12, (0.5, 1.3, 0.9)))
        b.eye(s, (s * 0.0275, 0.4135, 0.1610), 0.0118, (s * 0.86, 0.05, 0.50), '#e8902a', '#cf3a2e', rim='#5a1512', pupil=0.52, open_top=0.86, open_low=0.90)
    comb = lambda p: soft_all([stroke([(0, 0.436, 0.176), (0, 0.447, 0.140), (0, 0.434, 0.104)], [0.0065, 0.0080, 0.0050])] + [stroke([(0, 0.442, z), (0, 0.442 + h, z - 0.006)], [0.0070, 0.0030]) for z, h in ((0.172, 0.018), (0.156, 0.028), (0.139, 0.032), (0.122, 0.026), (0.107, 0.016))], 0.005)(p)
    b.add('head', finish(surface('comb', comb, (-0.015, 0.42, 0.09), (0.015, 0.49, 0.19), 0.0022, 1100), lambda p, n: linear('#d42a26') * (0.85 + 0.25 * wobble(p, 110, 3)), 0.5, 0.5, 0.5))
    horn = lambda p, n: mix(linear('#e9b04a'), linear('#a8641e'), step(0.200, 0.180, p[2]) * 0.4)
    for low, rows in ((False, ((0.172, 0.0135, 0.0135, 0.403), (0.186, 0.0115, 0.0115, 0.402), (0.200, 0.0075, 0.0080, 0.399), (0.211, 0.0030, 0.0040, 0.395), (0.2135, 0.0006, 0.0008, 0.393))), (True, ((0.172, 0.0110, 0.0080, 0.401), (0.190, 0.0080, 0.0060, 0.400), (0.204, 0.0015, 0.0015, 0.398)))):
        rings = [[(math.cos(a) * w, y + (min(0.0004, math.sin(a)) if low else max(-0.0004, math.sin(a))) * h, z) for a in np.linspace(0, TAU, 17)[:-1]] for z, w, h, y in rows]
        b.add('head', finish(make('beak', *loft(rings)), horn, 0.7, 0.3))
    # The tail: two tents of feathers leaning together.
    for layer, (count, long, c, e) in enumerate(((6, 0.128, '#4a1d10', '#26110c'), (6, 0.112, '#7a2f10', '#3c1a10'), (5, 0.090, '#a8481a', '#5e2410'))):
        for s in (-1, 1):
            for k in range(count):
                t = k / (count - 1)
                b.add('tail', feather((s * (0.006 + 0.026 * t + layer * 0.004), 0.312 - 0.040 * t - layer * 0.004, -0.165 + 0.020 * t + layer * 0.018), (s * 1, 0.35 + 0.2 * t, 0.10), (s * 0.12, 0.95 - 0.75 * t, -0.75 - 0.35 * t), long * (1 - 0.15 * t), 0.036, c, e, 0.16))
    # Back feathers over the roots of the wings.
    for row in range(5):
        for k in range(5):
            a = (k - 2 + 0.5 * (row % 2)) * 0.30
            z = 0.040 - row * 0.034
            out = np.array((math.sin(a), math.cos(a), 0.0))
            reach = np.linspace(0, 0.2, 200)
            hit = reach[np.nonzero(b.field(np.array((0, 0.218, z)) + out * reach[:, None]) < 0)[0][-1]]
            b.add('root' if row < 4 else 'tail', feather(np.array((0, 0.218, z)) + out * (hit + 0.008), out, (0, 0.10, -1), 0.060, 0.036, ('#b5561f', '#a8481a')[(row + k) % 2], '#6b2b12'))
    return b


def soft_all(fields, k):
    from kit import blend
    return blend(k, *fields)


def duck():
    b = bird_bones('duck', (0.048, 0.105, -0.015), (0.050, 0.070, -0.018), (0, 0.215, 0.095), (0, 0.335, 0.125), (0.027, 0.392, 0.152), (0.082, 0.220, 0.060), (0, 0.215, -0.170), (0, 0.15, -0.02))
    limbs = [
        ('root', egg((0, 0.170, -0.035), (0.104, 0.086, 0.172))), ('root', egg((0, 0.168, 0.075), (0.086, 0.086, 0.078))), ('tail', stroke([(0, 0.185, -0.150), (0, 0.228, -0.238)], [0.060, 0.014])),
        ('neck', stroke([(0, 0.205, 0.085), (0, 0.285, 0.122), (0, 0.350, 0.122)], [0.060, 0.041, 0.037])), ('head', egg((0, 0.385, 0.132), (0.042, 0.043, 0.050))), ('head', egg((0, 0.372, 0.160), (0.030, 0.026, 0.026))),
        *two(lambda s: [('head', egg((s * 0.020, 0.368, 0.142), (0.024, 0.026, 0.028))), ('leg' + LR[s], egg((s * 0.048, 0.105, -0.015), (0.034, 0.040, 0.042)))])]
    white = lambda p, n: mix(linear('#fffaf0'), linear('#f3e2b8'), 0.35 * step(0.16, 0.09, p[1]) + 0.25 * spot((abs(p[0]), p[1], p[2]), (0, 0.42, 0.13), (0.04, 0.03, 0.05))) * (0.95 + 0.08 * wobble(p, 30, 2))
    b.body(limbs, (-0.14, 0.05, -0.27), (0.14, 0.45, 0.22), 0.0050, 7000, white,
           {'length': {'*': 0.013, 'head': 0.0055, 'neck': 0.0085, 'tail': 0.012}, 'at': lambda p, n, l: l * (1 - 0.8 * spot((abs(p[0]), p[1], p[2]), (0.034, 0.392, 0.156), (0.016, 0.017, 0.020))) * (1 - step(0.168, 0.180, p[2]) * (p[1] > 0.3))},
           {'*': (0, -0.35, -1), 'neck': (0, -1, -0.15), 'head': (0, -0.3, -1), 'tail': (0, 0.3, -1)}, 0.022, 0.012, (), 0.25, 0.45, 0.2)
    for s in (-1, 1):
        wing(b, s, [
            (8, -0.120, 0.000, 0.172, 0.150, 0.128, 0.034, (0, 0.18, -1), '#e6e9ea', '#c3ccd2'),
            (8, -0.105, 0.028, 0.194, 0.172, 0.094, 0.036, (0, 0.10, -1), '#f3f3ef', '#d2d8da'),
            (8, -0.080, 0.048, 0.213, 0.194, 0.068, 0.034, (0, 0.02, -1), '#fbf8f0', '#dfe2e0'),
            (7, -0.046, 0.062, 0.228, 0.214, 0.050, 0.030, (0, -0.05, -1), '#fffdf6', '#e8e8e2')])
        bird_foot(b, s, 0.050, 0.075, -0.014, 0.0088, 0.066, '#f28a1c', True)
        b.eye(s, (s * 0.0295, 0.3935, 0.1545), 0.0158, (s * 0.84, 0.05, 0.54), '#3f6d9a', '#fffaf0', rim='#5b4a3c', pupil=0.72, open_top=0.92, open_low=0.95, lid_fur=0.002)
        b.add('head', ball((s * 0.0095, 0.3835, 0.2050), 0.0026, '#8a4510', 0.4, 8, (0.8, 0.7, 1.8)))
    # The bill: high at the face, wide and flat at the tip, with a small nail and a smile.
    orange = lambda p, n: mix(linear('#f59a20'), linear('#e0701a'), step(0.372, 0.360, p[1])) * (0.94 + 0.10 * wobble(p, 60, 2))
    for low, rows in ((False, ((0.160, 0.0265, 0.0270, 0.3660), (0.178, 0.0245, 0.0215, 0.3655), (0.200, 0.0235, 0.0140, 0.3640), (0.222, 0.0270, 0.0090, 0.3640), (0.238, 0.0250, 0.0070, 0.3655), (0.247, 0.0165, 0.0050, 0.3665), (0.2505, 0.0040, 0.0020, 0.3665))),
                      (True, ((0.160, 0.0235, 0.0130, 0.3640), (0.200, 0.0205, 0.0085, 0.3620), (0.225, 0.0225, 0.0060, 0.3625), (0.240, 0.0140, 0.0040, 0.3640), (0.244, 0.0030, 0.0015, 0.3645)))):
        rings = [[(math.cos(a) * w, y + (min(0.0004, math.sin(a)) if low else max(-0.0006, math.sin(a))) * h + 0.004 * abs(math.cos(a)) ** 3 * (z < 0.185), z) for a in np.linspace(0, TAU, 21)[:-1]] for z, w, h, y in rows]
        b.add('head', finish(make('bill', *loft(rings)), orange, 0.65, 0.3, 0.25))
    b.add('head', ball((0, 0.3695, 0.2470), 0.0050, '#c86414', 0.6, 10, (1, 0.5, 0.8)))
    for layer, (count, long, c) in enumerate(((7, 0.080, '#e6e9ea'), (6, 0.064, '#f6f4ee'), (5, 0.050, '#fffdf6'))):
        for k in range(count):
            t = (k / (count - 1) - 0.5) * 2
            b.add('tail', feather((t * 0.030, 0.232 + layer * 0.005 - abs(t) * 0.010, -0.190 + layer * 0.024), (t * 0.5, 1, 0.35), (t * 0.45, 0.42, -1), long, 0.032, c, '#cdd5d9'))
    for s in (-0.6, 0.6):  # the curl every duck is proud of
        b.add('tail', wire([(s * 0.012, 0.236, -0.215), (s * 0.014, 0.268, -0.246), (s * 0.016, 0.292, -0.232), (s * 0.017, 0.288, -0.210), (s * 0.017, 0.274, -0.208)], [0.0075, 0.0080, 0.0065, 0.0045, 0.0015], '#ffffff', 0.3, 9))
    # A blue knitted scarf, wound twice and tied to one side.
    blue = lambda p, n: linear('#2b7fa3') * (0.86 + 0.2 * wobble(p, 130, 1))
    for y, tight, r in ((0.254, 0.0015, 0.0115), (0.272, 0.0005, 0.0105)):
        line = b.around((0, y, 0.110), (0, 0.92, 0.30), tight, 60)
        # The yarn runs round in ribs.
        n, rings = 12, []
        for k, q in enumerate(line):
            along = line[(k + 1) % 60] - line[k - 1]
            along /= np.linalg.norm(along)
            out = np.cross((0, 0.92, 0.30), along); out /= np.linalg.norm(out)
            up = np.cross(along, out)
            rings.append([tuple(q + (out * math.cos(a) * 0.72 + up * math.sin(a) * 1.05) * r * (1 + 0.10 * (-1) ** k)) for a in np.linspace(0, TAU, n + 1)[:-1]])
        b.add(None, finish(make('scarf', *loft(rings + rings[:1], False)), blue, 0.08, 1.0))
        if y < 0.26: knot = np.array(line[7]) + (0, 0.004, 0.006)
    b.add('neck', ball(tuple(knot), 0.0150, blue, 0.08, 14, (1, 0.95, 0.8)))
    for turn, long in ((-0.12, 0.074), (0.34, 0.060)):
        d = np.array((turn, -1, 0.30)) / np.linalg.norm((turn, -1, 0.30))
        rings = [[tuple(knot + (0, 0, 0.004 - 0.016 * t * t) + d * long * t + np.array((math.cos(a) * 0.0135 * (0.75 + 0.35 * t) * (1 + 0.06 * (-1) ** k), 0, math.sin(a) * 0.0045))) for a in np.linspace(0, TAU, 13)[:-1]] for k, t in enumerate(np.linspace(0, 1, 13))]
        b.add('neck', finish(make('end', *loft(rings)), lambda p, n, long=long, d=d: linear('#f4efe0') if 0.70 < (p - knot) @ d / long < 0.86 else blue(p, n), 0.08, 0.9))
    return b


def dragon():
    bones = {'root': (None, (0, 0.17, -0.02)), 'chest': ('root', (0, 0.24, 0.0)), 'neck': ('chest', (0, 0.315, 0.030)), 'head': ('neck', (0, 0.380, 0.060)), 'jaw': ('head', (0, 0.405, 0.075)),
             'tail': ('root', (0, 0.120, -0.120)), 'tip': ('tail', (0, 0.050, -0.250)), 'fin': ('tip', (0, 0.055, -0.360))}
    for s in (1, -1):
        at = lambda *p: (s * p[0], p[1], p[2])
        bones |= {'lid' + LR[s]: ('head', at(0.060, 0.462, 0.140)), 'ear' + LR[s]: ('head', at(0.080, 0.450, 0.060)), 'arm' + LR[s]: ('chest', at(0.078, 0.255, 0.040)), 'fore' + LR[s]: ('arm' + LR[s], at(0.108, 0.200, 0.070)),
                  'leg' + LR[s]: ('root', at(0.080, 0.130, 0.0)), 'foot' + LR[s]: ('leg' + LR[s], at(0.092, 0.050, 0.010)), 'wing' + LR[s]: ('chest', at(0.045, 0.300, -0.055)), 'web' + LR[s]: ('wing' + LR[s], at(0.150, 0.400, -0.110))}
    b = Beast('dragon', bones)
    limbs = [
        ('root', egg((0, 0.165, -0.015), (0.115, 0.115, 0.115))), ('chest', egg((0, 0.245, 0.005), (0.088, 0.088, 0.080))), ('neck', stroke([(0, 0.280, 0.010), (0, 0.375, 0.040)], [0.064, 0.050])),
        ('head', egg((0, 0.455, 0.060), (0.098, 0.086, 0.092))), ('head', stroke([(0, 0.432, 0.110), (0, 0.418, 0.188)], [0.062, 0.043])), ('head', egg((0, 0.424, 0.200), (0.047, 0.034, 0.032))),
        ('jaw', egg((0, 0.388, 0.140), (0.052, 0.022, 0.066))),
        ('tail', stroke([(0, 0.130, -0.090), (0, 0.075, -0.180), (0, 0.045, -0.260)], [0.078, 0.050, 0.034])), ('tip', stroke([(0, 0.045, -0.260), (0.012, 0.040, -0.320), (0.010, 0.060, -0.375)], [0.034, 0.022, 0.013])),
        *two(lambda s: [
            ('head', egg((s * 0.052, 0.420, 0.110), (0.044, 0.040, 0.048))), ('head', stroke([(s * 0.034, 0.500, 0.128), (s * 0.072, 0.500, 0.108)], 0.020)), ('head', egg((s * 0.024, 0.442, 0.208), (0.019, 0.016, 0.018))),
            ('arm' + LR[s], stroke([(s * 0.070, 0.262, 0.030), (s * 0.108, 0.200, 0.066)], [0.034, 0.024])), ('fore' + LR[s], stroke([(s * 0.108, 0.200, 0.066), (s * 0.094, 0.165, 0.112)], [0.024, 0.018])), ('fore' + LR[s], egg((s * 0.092, 0.160, 0.120), (0.022, 0.018, 0.020))),
            ('leg' + LR[s], egg((s * 0.086, 0.115, 0.0), (0.058, 0.076, 0.070))), ('foot' + LR[s], stroke([(s * 0.092, 0.060, 0.0), (s * 0.095, 0.030, 0.030)], [0.040, 0.030])), ('foot' + LR[s], egg((s * 0.097, 0.024, 0.052), (0.042, 0.026, 0.046)))])]
    carve = two(lambda s: [(egg((s * 0.072, 0.462, 0.146), (0.028, 0.030, 0.026)), 0.010), (egg((s * 0.024, 0.446, 0.228), (0.006, 0.005, 0.010)), 0.004)])
    TEAL, DEEP, BRIGHT, SAND, AMBER = (linear(c) for c in ('#1f9c86', '#0f5a5e', '#52c79a', '#f6d58a', '#e59a3a'))

    def belly(p):
        """Above 0 on the pale plates that run from the chin down to the tail."""
        x, y, z = abs(p[0]), p[1], p[2]
        if y > 0.372: return min(0.402 - y, 0.045 - x) if z > 0.05 else -1
        if z < -0.10: return min(0.026 - x * 0.7, 0.055 - y + (z + 0.26) * -0.1)
        return min(0.060 - x + 0.10 * max(0, 0.17 - abs(y - 0.16)), z - 0.020, y - 0.085)

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(TEAL, DEEP, step(0.02, -0.12, z) * 0.55 + step(0.47, 0.54, y) * 0.55)
        c = mix(c, BRIGHT, 0.55 * max(spot((x, y, z), (0.06, 0.420, 0.13), (0.06, 0.05, 0.07)), spot((x, y, z), (0.11, 0.12, 0.03), (0.05, 0.06, 0.06))))
        freckle = wobble(p, 34, 7)
        c = mix(c, DEEP, step(0.25, 0.4, freckle) * 0.45 * (z < 0.09))
        w = step(-0.002, 0.003, belly(p))
        line = abs(((y * 1.0 - z * 0.25) / 0.030) % 1 - 0.5) if z > -0.1 else abs((z / 0.030) % 1 - 0.5)
        plate = mix(AMBER, SAND, step(0.03, 0.17, 0.5 - line)) if y < 0.372 or z < 0 else SAND
        return mix(c, plate, w) * (0.95 + 0.10 * wobble(p, 24, 2))
    b.body(limbs, (-0.19, -0.005, -0.41), (0.19, 0.57, 0.27), 0.0066, 14000, color, {'length': {'*': 0.0}}, {'*': (0, -1, 0)}, 0.022, 0.014, carve,
           lumps=lambda p: 0.0035 * step(-0.002, 0.004, 0.062 - np.abs(p[..., 0])) * step(0.05, 0.075, p[..., 2]) * step(0.37, 0.35, p[..., 1]) * np.abs(np.sin((p[..., 1] - p[..., 2] * 0.25) / 0.030 * math.pi)),
           skin=lambda p: (0.50, 0.05, 0.3) if belly(p) > 0 else (0.52, 1.0 - 0.6 * step(0.12, 0.20, p[2]), 0.18))
    ivory = lambda p, n: linear('#fbeecb') * (0.92 + 0.1 * wobble(p, 60, 1))
    for s in (-1, 1):
        b.eye(s, (s * 0.0600, 0.4610, 0.1290), 0.0305, (s * 0.60, 0.06, 0.80), '#f0a21c', '#1a8a78', rim='#0c4248', pupil=0.60, open_top=0.84, open_low=0.90, lid_fur=0)
        # Horns that sweep back, ringed near the head.
        horn = [(s * (0.044 + 0.040 * t + 0.012 * math.sin(t * 3)), 0.525 + 0.105 * math.sin(t * 1.35), 0.040 - 0.115 * t ** 1.3) for t in np.linspace(0, 1, 14)]
        b.add('head', wire(horn, [0.0200 * (1 - t) ** 0.8 * (1 + 0.06 * (-1) ** k * (t < 0.6)) + 0.0012 for k, t in enumerate(np.linspace(0, 1, 14))], lambda p, n: mix(linear('#c98a3c'), linear('#fdf0cc'), step(0.53, 0.60, p[1])), 0.6, 12))
        # Fringed ears: a web between three spines.
        root = np.array((s * 0.088, 0.462, 0.050))
        ends = [np.array(q) * (s, 1, 1) for q in ((0.165, 0.535, 0.010), (0.182, 0.482, -0.004), (0.152, 0.432, 0.004))]
        rim = [ends[0], (ends[0] + ends[1]) / 2 * 0.90 + root * 0.10, ends[1], (ends[1] + ends[2]) / 2 * 0.90 + root * 0.10, ends[2]]
        rows = [[tuple(root + (q - root) * t + (0, 0, 0.004 * o)) for q in rim] + [tuple(root + (q - root) * t + (0, 0, 0.004 * o - 0.004)) for q in reversed(rim)] for t, o in ((0.12, 0), (0.5, 1.5), (0.8, 1), (1, 0))]
        b.add('ear' + LR[s], finish(make('fringe', *loft(rows)), lambda p, n, root=root: mix(linear('#e8743a'), linear('#f8b04e'), step(0.02, 0.11, np.linalg.norm(p - root))), 0.35, 0.2, 0.9))
        for q in ends:
            b.add('ear' + LR[s], wire([tuple(root), tuple((root + q) / 2 + (0, 0, 0.006)), tuple(q)], [0.0085, 0.006, 0.002], lambda p, n: TEAL, 0.5, 8))
        for k in range(3):
            b.add('foot' + LR[s], wire([(s * 0.097 + (k - 1) * 0.023, 0.020, 0.088 - 0.006 * abs(k - 1)), (s * 0.097 + (k - 1) * 0.025, 0.019, 0.102 - 0.006 * abs(k - 1)), (s * 0.097 + (k - 1) * 0.026, 0.008, 0.112 - 0.006 * abs(k - 1))], [0.0095, 0.0075, 0.001], ivory, 0.7, 9))
            b.add('fore' + LR[s], wire([(s * 0.092 + (k - 1) * 0.011, 0.156, 0.134), (s * 0.092 + (k - 1) * 0.012, 0.149, 0.146), (s * 0.092 + (k - 1) * 0.012, 0.141, 0.149)], [0.0052, 0.0040, 0.0006], ivory, 0.7, 8))
        b.add('head', wire([(s * 0.034, 0.404, 0.200), (s * 0.035, 0.392, 0.204), (s * 0.034, 0.380, 0.202)], [0.0068, 0.0050, 0.0006], ivory, 0.8, 8))
        # Wings: an arm, three long fingers, and thin skin that lets the sun through.
        shoulder, wrist = np.array((s * 0.045, 0.300, -0.055)), np.array((s * 0.150, 0.400, -0.110))
        fingers = [np.array(q) * (s, 1, 1) for q in ((0.330, 0.450, -0.170), (0.312, 0.325, -0.190), (0.232, 0.232, -0.180))]
        inner = np.array((s * 0.060, 0.225, -0.110))
        share = lambda p, s=s: {'web' + LR[s]: float(step(0.115, 0.185, abs(p[0]))), 'wing' + LR[s]: 1 - float(step(0.115, 0.185, abs(p[0])))}
        rim = [fingers[0]]
        for q0, q1 in zip(fingers, fingers[1:] + [inner]):
            for t in (0.25, 0.5, 0.75):
                q = mix(q0, q1, t)
                rim.append(q + (wrist - q) * 0.30 * math.sin(t * math.pi))
            rim.append(q1)
        rows = []
        for t in (0, 0.25, 0.5, 0.75, 1.0):
            line = [wrist + (q - wrist) * t + np.array((0, 0, 0.016 * math.sin(t * math.pi) * (1 if k % 4 else -0.3))) for k, q in enumerate(rim)]
            rows.append([tuple(q) for q in line] + [tuple(q - (0, 0, 0.003)) for q in reversed(line)])
        skin = finish(make('web', *loft(rows)), lambda p, n, w=wrist: mix(linear('#d9562f'), linear('#fbb24c'), step(0.05, 0.19, np.linalg.norm(p - w))) * (0.94 + 0.12 * wobble(p, 40, 3)), 0.35, 0.25, 1.0)
        b.add(share, skin)
        root_skin = [[tuple(shoulder), tuple(mix(shoulder, wrist, 0.5)), tuple(wrist), tuple(mix(wrist, inner, 0.5) + (0, 0, -0.0048)), tuple(inner)], [tuple(np.array(q) - (0, 0, 0.003)) for q in (shoulder, mix(shoulder, wrist, 0.5), wrist, mix(wrist, inner, 0.5) + (0, 0, -0.0048), inner)]]
        b.add(share, finish(make('web', *loft(root_skin)), '#d9562f', 0.35, 0.25, 1.0))
        bone = lambda p, n: mix(TEAL, DEEP, 0.3)
        b.add(share, wire([tuple(shoulder), tuple(mix(shoulder, wrist, 0.5) + (0, 0.010, 0)), tuple(wrist)], [0.018, 0.0135, 0.0125], bone, 0.5, 10))
        for q in fingers:
            b.add(share, wire([tuple(wrist), tuple(mix(wrist, q, 0.5) + (0, 0.004, -0.004)), tuple(q)], [0.0095, 0.0068, 0.0020], bone, 0.5, 8))
        b.add(share, wire([tuple(wrist), tuple(wrist + (s * 0.004, 0.022, 0.006)), tuple(wrist + (s * -0.004, 0.036, 0.014))], [0.0085, 0.0055, 0.0005], ivory, 0.7, 8))
    # The mouth, a small smile.
    b.add('head', wire([(-0.064, 0.418, 0.140), (-0.052, 0.402, 0.182), (-0.026, 0.400, 0.2215), (0, 0.402, 0.2310), (0.026, 0.400, 0.2215), (0.052, 0.402, 0.182), (0.064, 0.418, 0.140)], [0.0010, 0.0026, 0.0028, 0.0028, 0.0028, 0.0026, 0.0010], '#0c3f40', 0.4, 6))
    # Plates down the back, tall between the shoulders and small at the tail.
    spine = [(0.538, 0.030, 0.026), (0.520, -0.020, 0.034), (0.462, -0.040, 0.030), (0.398, -0.024, 0.030), (0.340, -0.056, 0.036), (0.278, -0.090, 0.040), (0.214, -0.124, 0.038), (0.150, -0.158, 0.034), (0.108, -0.202, 0.029), (0.080, -0.246, 0.024), (0.064, -0.290, 0.019), (0.060, -0.330, 0.015)]
    names = ['head', 'head', 'head', 'neck', 'chest', 'chest', 'root', 'tail', 'tail', 'tail', 'tip', 'tip']
    for i, ((y, z, h), name) in enumerate(zip(spine, names)):
        y0, z0 = spine[max(0, i - 1)][:2]
        y1, z1 = spine[min(len(spine) - 1, i + 1)][:2]
        d = np.array((0, y1 - y0, z1 - z0)); d /= np.linalg.norm(d)
        up = np.array((0, -d[2], d[1]))
        c = np.array((0.0, y, z)) - up * 0.010
        rows = [[tuple(c + up * (h * t + 0.0) + d * (math.cos(a) * h * 0.62 * w + h * 0.45 * t * t) + np.array((math.sin(a) * h * 0.20 * w, 0, 0))) for a in np.linspace(0, TAU, 13)[:-1]] for t, w in ((0, 1), (0.35, 0.94), (0.7, 0.66), (0.92, 0.32), (1.05, 0.04))]
        b.add(name, finish(make('plate', *loft(rows)), lambda p, n, c=c, up=up, h=h: mix(linear('#e0632f'), linear('#fbb24c'), step(0.1, 0.9, (p - c) @ up / h)), 0.45, 0.3, 0.6))
    leaf = [[(0.010 + w * u, 0.062 + 0.85 * k, -0.372 - 0.35 * k + o) for u in (-1, -0.5, 0, 0.5, 1)] + [(0.010 + w * u, 0.062 + 0.85 * k - 0.004, -0.372 - 0.35 * k + o - 0.005) for u in (1, 0.5, 0, -0.5, -1)] for w, k, o in ((0.006, -0.012, 0), (0.030, 0.012, 0), (0.036, 0.030, 0), (0.022, 0.058, 0), (0.002, 0.084, 0))]
    b.add('fin', finish(make('spade', *loft(leaf)), lambda p, n: mix(linear('#e0632f'), linear('#fbb24c'), step(0.06, 0.13, p[1])), 0.4, 0.3, 0.7))
    return b


ALL = {'rabbit': rabbit, 'cow': cow, 'sheep': sheep, 'pig': pig, 'hen': hen, 'duck': duck, 'dragon': dragon}
if __name__ == '__main__':
    for one in sys.argv[3:] or list(ALL):
        ALL[one]().save(sys.argv[1])
