"""Models the second lot of farm animals: python barnyard.py <folder> [-- names]."""
import math
import sys

import numpy as np

from animals import LR, bird_bones, bird_foot, feather, hoof, leaf_ear, quad, soft_all, spot, two, wing
from kit import TAU, ball, egg, finish, lathe, linear, loft, make, mix, step, stroke, surface, wire, wobble

LEGS = ('leg', 'shin', 'foot', 'arm', 'fore', 'hand')
down_legs = {k + s: (0, -1, -0.1) for k in LEGS for s in 'LR'}


def curve(points, n):
    """`n` places along a smooth line through `points`."""
    q = np.array(points, float)
    q = np.vstack([2 * q[0] - q[1], q, 2 * q[-1] - q[-2]])
    out = []
    for t in np.linspace(0, len(points) - 1 - 1e-9, n):
        i, u = int(t), t % 1
        a, b, c, d = q[i:i + 4]
        out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return out


def lock(points, wide, color, thick=0.42, n=9, face=(1, 0, 0)):
    """A flat lock of hair that starts broad and ends in a point."""
    line, rings = curve(points, n), []
    for k, c in enumerate(line):
        along = line[min(n - 1, k + 1)] - line[max(0, k - 1)]
        along /= np.linalg.norm(along)
        across = np.cross(along, face)
        across /= max(1e-6, np.linalg.norm(across))
        up = np.cross(across, along)
        t = k / (n - 1)
        w = wide * (0.55 + 0.75 * math.sin(min(1, t * 1.6) * math.pi / 2)) * (1 - t ** 2.4) ** 0.7 + 0.0008
        rings.append([tuple(c + across * math.cos(a) * w + up * math.sin(a) * w * thick) for a in np.linspace(0, TAU, 9)[:-1]])
    return finish(make('lock', *loft(rings)), color, 0.30, 0.6, 0.2)


def drape(b, zs, low, y, off, color, thick=0.008, gloss=0.08):
    """Cloth laid over the back, from `low` on one side to `low` on the other."""
    rows = []
    for z in zs:
        top, under = [], []
        for a in np.linspace(-1.75, 1.75, 31):
            out = np.array((math.sin(a), math.cos(a), 0.0))
            reach = np.linspace(0, 0.4, 500)
            hit = reach[np.nonzero(b.field(np.array((0, y, z)) + out * reach[:, None]) < 0)[0][-1]]
            q = np.array((0, y, z)) + out * (hit + off)
            if q[1] < low: q[1] = low
            top.append(tuple(q + out * thick)); under.append(tuple(q))
        rows.append(top + under[::-1])
    return finish(make('cloth', *loft(rows)), color, gloss, 0.9)


def horse():
    b = quad('horse', (0.105, 0.62, -0.36), (0.115, 0.46, -0.31), (0.108, 0.295, -0.430), (0.108, 0.06, -0.40), (0.105, 0.60, 0.215), (0.100, 0.455, 0.195), (0.096, 0.275, 0.212),
             (0, 0.75, 0.25), (0, 1.015, 0.485), (0.060, 1.02, 0.59), (0.034, 1.085, 0.500), (0, 0.775, -0.480), (0, 0.66, -0.26))
    limbs = [
        ('root', egg((0, 0.660, -0.325), (0.160, 0.158, 0.185))), ('root', stroke([(0, 0.745, -0.40), (0, 0.750, -0.12)], [0.070, 0.066])), ('root', egg((0, 0.625, -0.06), (0.166, 0.172, 0.270))),
        ('chest', egg((0, 0.640, 0.165), (0.142, 0.178, 0.165))), ('chest', stroke([(0, 0.745, -0.06), (0, 0.785, 0.130)], [0.062, 0.062])), ('chest', egg((0, 0.590, 0.265), (0.108, 0.115, 0.082))),
        ('neck', stroke([(0, 0.695, 0.205), (0, 0.860, 0.350), (0, 0.995, 0.455)], [0.132, 0.092, 0.066])), ('neck', stroke([(0, 0.84, 0.240), (0, 0.965, 0.370), (0, 1.055, 0.455)], [0.050, 0.044, 0.038])),
        ('head', egg((0, 1.030, 0.520), (0.062, 0.068, 0.082))), ('head', stroke([(0, 1.015, 0.560), (0, 0.905, 0.688), (0, 0.845, 0.745)], [0.058, 0.043, 0.038])), ('head', egg((0, 0.835, 0.752), (0.043, 0.040, 0.044))), ('head', egg((0, 0.800, 0.728), (0.027, 0.021, 0.030))),
        ('tail', stroke([(0, 0.780, -0.475), (0, 0.750, -0.530)], [0.034, 0.024])),
        *two(lambda s: [
            ('head', egg((s * 0.032, 0.970, 0.548), (0.036, 0.064, 0.062))), ('head', stroke([(s * 0.036, 1.042, 0.585), (s * 0.058, 1.040, 0.560)], 0.017)), ('head', egg((s * 0.026, 0.846, 0.768), (0.019, 0.022, 0.024))),
            ('leg' + LR[s], egg((s * 0.098, 0.600, -0.345), (0.080, 0.155, 0.125))), ('leg' + LR[s], stroke([(s * 0.110, 0.53, -0.325), (s * 0.115, 0.455, -0.318)], [0.078, 0.055])),
            ('shin' + LR[s], stroke([(s * 0.115, 0.455, -0.318), (s * 0.108, 0.310, -0.420)], [0.050, 0.032])), ('shin' + LR[s], egg((s * 0.108, 0.296, -0.434), (0.027, 0.040, 0.034))),
            ('foot' + LR[s], stroke([(s * 0.108, 0.280, -0.428), (s * 0.108, 0.125, -0.414), (s * 0.108, 0.060, -0.392)], [0.026, 0.021, 0.029])), ('foot' + LR[s], egg((s * 0.108, 0.108, -0.418), (0.025, 0.027, 0.028))),
            ('arm' + LR[s], egg((s * 0.095, 0.590, 0.205), (0.068, 0.140, 0.100))), ('arm' + LR[s], stroke([(s * 0.098, 0.50, 0.198), (s * 0.100, 0.45, 0.197)], [0.060, 0.046])),
            ('fore' + LR[s], stroke([(s * 0.100, 0.45, 0.197), (s * 0.096, 0.290, 0.211)], [0.045, 0.029])), ('fore' + LR[s], egg((s * 0.096, 0.276, 0.217), (0.029, 0.036, 0.030))),
            ('hand' + LR[s], stroke([(s * 0.096, 0.260, 0.212), (s * 0.096, 0.125, 0.215), (s * 0.096, 0.060, 0.236)], [0.025, 0.020, 0.029])), ('hand' + LR[s], egg((s * 0.096, 0.108, 0.213), (0.024, 0.026, 0.027)))])]
    carve = two(lambda s: [(egg((s * 0.076, 1.018, 0.602), (0.018, 0.019, 0.022)), 0.008), (egg((s * 0.036, 0.852, 0.797), (0.010, 0.015, 0.012)), 0.006)])
    GOLD, DEEP, PALE, WHITE, SMOKE = (linear(c) for c in ('#c8843a', '#9a5a22', '#e8b873', '#fff4e0', '#6d5148'))

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(GOLD, DEEP, step(0.62, 0.80, y) * 0.40 * (z < 0.3) + 0.20 * (0.5 + 0.5 * wobble(p, 8, 1)))
        c = mix(c, PALE, step(0.56, 0.44, y) * 0.55 * (y > 0.36) + 0.25 * spot((x, y, z), (0, 0.60, 0.32), (0.10, 0.12, 0.08)))
        # Dapples on the rump and sides.
        c = mix(c, PALE, step(0.15, 0.45, wobble(p, 26, 5)) * 0.38 * step(0.50, 0.62, y) * (z < 0.2))
        if z > 0.5 and y > 0.78:
            nose = step(0.735, 0.775, z + 0.25 * (0.84 - y))
            c = mix(c, SMOKE, nose * 0.8)
            blaze = 0.020 + 0.010 * step(0.95, 1.03, y) - x + 0.004 * wobble(p, 30, 1)
            front = n[2] * 0.72 + n[1] * 0.5
            c = mix(c, WHITE, step(0, 0.006, blaze) * step(0.2, 0.45, front) * step(1.075, 1.05, y) * (y > 0.85))
        socks = (0.235 if z < 0 else 0.150 if p[0] > 0 else 0.0) - y + 0.016 * wobble(p, 24, 2)
        c = mix(c, WHITE, step(-0.004, 0.006, socks))
        c = mix(c, SMOKE * 0.8, spot((x, y, z), (0.036, 0.852, 0.795), (0.011, 0.016, 0.012)))
        return c * (0.94 + 0.10 * wobble(p, 22, 2))

    def length(p, n, l):
        x, y, z = abs(p[0]), p[1], p[2]
        l *= 1 - 0.8 * spot((x, y, z), (0.068, 1.018, 0.596), (0.028, 0.028, 0.030))
        l *= 1 - 0.75 * step(0.72, 0.77, z) * (y > 0.7)
        return (l + 0.010 * step(0.115, 0.075, y)) * (0.3 if y < 0.050 else 1)
    b.body(limbs, (-0.24, 0.015, -0.60), (0.24, 1.13, 0.84), 0.0112, 9800, color,
           {'length': {'*': 0.0060, 'head': 0.0045}, 'at': length}, {'*': (0, -0.6, -1), 'neck': (0, -1, -0.5), 'head': (0, -0.8, 0.8), 'tail': (0, -1, -0.4), **down_legs}, 0.030, 0.018, carve, 0.40, 0.35, 0.12)
    cream = lambda k: lambda p, n: mix(linear('#fff3d8'), linear('#dcb87c'), 0.5 + 0.5 * math.sin(k * 2.4)) * (0.88 + 0.20 * wobble(p, 60, k))
    # The mane falls to its right side, the forelock between the ears.
    crest = curve([(0, 1.090, 0.470), (0, 1.010, 0.365), (0, 0.905, 0.250), (0, 0.830, 0.140)], 22)
    for k, c in enumerate(crest):
        long = 0.135 + 0.050 * math.sin(k * 1.9) + 0.050 * math.sin(k / 21 * math.pi)
        out = 0.066 + 0.050 * k / 21
        top = c + (0, 0.004, 0)
        for s, share in ((-1, 1.0),):
            b.add(None, lock([top, top + (s * out * 0.75, -0.020 - 0.2 * long * share, -0.004), top + (s * out * 1.18, -0.70 * long * share - 0.02, -0.012), top + (s * out * 1.12, -1.25 * long * share - 0.02, 0.006 * math.sin(k * 3))], 0.0165, cream(k), face=(s, 0.2, 0)), fur=0.007, flow=(0, -1, 0))
    # On the other side only the short roots show, combed back along the neck.
    for k, c in enumerate(curve(crest, 46)):
        w = 0.030 + 0.006 * math.sin(k * 2.2)
        b.add(None, lock([c + (-0.006, 0.006, 0), c + (0.016, 0.000, -0.010), c + (w, -0.022, -0.030), c + (w * 1.25, -0.050 - 0.006 * math.sin(k * 1.3), -0.046)], 0.0105, cream(k), 0.5, 7, (1, 0.3, 0)), fur=0.006, flow=(0, -1, -0.5))
    for k in range(7):
        t = (k - 3) / 3
        b.add('head', lock([(t * 0.022, 1.095, 0.485), (t * 0.030, 1.108, 0.540), (t * 0.034, 1.065, 0.588), (t * 0.026 + 0.006, 0.995 - 0.012 * (k % 3), 0.632)], 0.0125, cream(k), face=(0, 0.3, 1)), fur=0.006, flow=(0, -1, 0.5))
    # A long full tail.
    for k in range(20):
        a, r = k * 2.4, 0.010 + 0.0075 * (k % 4)
        dx, dz = math.cos(a) * r, math.sin(a) * r
        low = 0.20 + 0.10 * abs(math.sin(k * 1.7))
        b.add('tail', lock([(dx * 0.4, 0.782, -0.500 + dz * 0.3), (dx * 1.2, 0.735, -0.560 + dz), (dx * 2.3, 0.520, -0.590 + dz * 1.6), (dx * 1.8, low, -0.560 + dz * 1.4)], 0.0200, cream(k + 3), 0.6, 11, (math.cos(a), 0, math.sin(a) + 0.01)), fur=0.009, flow=(0, -1, 0))
    for s in (-1, 1):
        b.eye(s, (s * 0.0560, 1.0185, 0.5820), 0.0245, (s * 0.88, 0.02, 0.48), '#5a3018', '#b87632', pupil=0.76, open_top=0.82, open_low=0.88, wide=1.12, lid_fur=0.003)
        for k in range(5):
            a = (k - 2) * 0.26
            out = np.array((s * 0.88, 0, 0.48)) + np.array((s * -0.48, 0, 0.88)) * math.sin(a) * 1.2
            root = np.array((s * 0.0560, 1.0345, 0.5820)) + out * 0.0205
            b.add('lid' + LR[s], wire([tuple(root), tuple(root + out * 0.010), tuple(root + out * 0.017 + (0, 0.005, 0))], [0.0012, 0.0009, 0.0003], '#3a1c12', 0.3, 4))
        leaf_ear(b, s, (0.036, 1.080, 0.498), (0.050, 1.178, 0.516), 0.0245, (0.45, 0, 1), '#c8843a', '#f0cfa0', 0.005, 0.7, 0, 1.7)
        for bone, x, z in (('foot', 0.108, -0.384), ('hand', 0.096, 0.244)):
            rows = [[(s * x + math.cos(a) * r, y, z + o + math.sin(a) * r * 1.12) for a in np.linspace(0, TAU, 21)[:-1]] for y, r, o in ((0.0, 0.0400, 0.006), (0.006, 0.0405, 0.005), (0.030, 0.0350, 0), (0.052, 0.0305, -0.006), (0.054, 0.004, -0.006))]
            b.add(bone + LR[s], finish(make('hoof', *loft(rows)), lambda p, n: linear('#5a463a') * (0.8 + 6 * p[1] + 0.10 * wobble(p, 60, 1)), 0.6, 0.3))
        b.add('head', wire([(0, 0.8150, 0.7930), (s * 0.018, 0.8130, 0.7840), (s * 0.034, 0.8190, 0.7560), (s * 0.038, 0.8290, 0.7320)], [0.0018, 0.0020, 0.0018, 0.0007], '#4a3029', 0.4, 6))
    # A rope halter.
    blue = lambda p, n: linear('#2f6fa8') * (0.86 + 0.18 * math.sin((p[0] + p[1] + p[2]) * 420))
    for middle, axis in (((0, 0.905, 0.672), (0, -0.62, 0.70)), ((0, 1.020, 0.490), (0, 0.05, 1))):
        b.add('head', wire(b.around(middle, axis, 0.005, 40), 0.0075, blue, 0.2, 8, True))
    for s in (-1, 1):
        a, c = b.around((0, 0.905, 0.672), (0, -0.62, 0.70), 0.005, 40), b.around((0, 1.020, 0.490), (0, 0.05, 1), 0.005, 40)
        near = lambda line, y: min((q for q in line if q[0] * s > 0.01), key=lambda q: abs(q[1] - y))
        q0, q1 = near(a, 0.905), near(c, 0.985)
        b.add('head', wire([tuple(q0), tuple((q0 + q1) / 2 + (s * 0.010, 0, 0)), tuple(q1)], 0.0070, blue, 0.2, 8), ball(tuple(q0), 0.0115, '#d9a03a', 0.9, 12), ball(tuple(q1), 0.0115, '#d9a03a', 0.9, 12))
    # A striped blanket and a worn saddle.
    band = lambda z: abs(z + 0.05)

    def wool(p, n):
        z = band(p[2])
        c = '#c23a2c' if z < 0.085 else '#f6e3bb' if z < 0.103 else '#2f6fa8' if z < 0.130 else '#f6e3bb' if z < 0.142 else '#c23a2c'
        return linear(c) * (0.86 + 0.16 * math.sin(p[1] * 700) * math.sin(p[2] * 600) + 0.08 * wobble(p, 30, 2))
    b.add(None, drape(b, np.linspace(-0.215, 0.115, 21), 0.560, 0.62, 0.008, wool))
    leather = lambda p, n: linear('#7a3f1f') * (0.80 + 0.22 * wobble(p, 26, 2) + 0.30 * step(0.835, 0.90, p[1]))
    seat = soft_all([stroke([(0, 0.800, -0.165), (0, 0.800, -0.040), (0, 0.818, 0.065)], [0.060, 0.044, 0.038]), stroke([(-0.070, 0.800, -0.165), (0, 0.848, -0.185), (0.070, 0.800, -0.165)], [0.020, 0.024, 0.020]), stroke([(0, 0.830, 0.070), (0, 0.880, 0.092)], [0.020, 0.013]), egg((0, 0.890, 0.095), (0.022, 0.014, 0.022))], 0.018)
    b.add('chest', finish(surface('seat', seat, (-0.12, 0.72, -0.24), (0.12, 0.92, 0.14), 0.006, 1500), leather, 0.5, 0.5))
    b.add(None, drape(b, np.linspace(-0.135, 0.050, 11), 0.640, 0.62, 0.019, leather, 0.007, 0.5))
    b.add(None, wire(b.around((0, 0.620, 0.055), (0, 0.1, 1), 0.004, 40), 0.0095, leather, 0.5, 8, True))
    for s in (-1, 1):
        x = max(q[0] for q in b.around((0, 0.60, -0.03), (0, 0, 1), 0.030, 40)) * s
        b.add('chest', wire([(x, 0.660, -0.030), (x * 1.03, 0.560, -0.030), (x * 1.03, 0.500, -0.030)], 0.0065, leather, 0.5, 8))
        b.add('chest', wire([(x * 1.03 + math.cos(a) * 0.004, 0.462 + math.sin(a) * 0.036, -0.030 + math.cos(a) * 0.034) for a in np.linspace(0, TAU, 19)[:-1]], 0.0058, '#c8ccd2', 0.95, 8, True))
    return b


def goat():
    b = quad('goat', (0.078, 0.37, -0.205), (0.084, 0.262, -0.180), (0.080, 0.168, -0.252), (0.080, 0.04, -0.235), (0.075, 0.355, 0.120), (0.072, 0.255, 0.112), (0.068, 0.145, 0.125),
             (0, 0.465, 0.145), (0, 0.615, 0.245), (0.040, 0.648, 0.32), (0.042, 0.655, 0.262), (0, 0.475, -0.290), (0, 0.41, -0.15))
    limbs = [
        ('root', egg((0, 0.400, -0.175), (0.108, 0.112, 0.140))), ('root', egg((0, 0.378, -0.025), (0.124, 0.126, 0.165))), ('chest', egg((0, 0.392, 0.090), (0.100, 0.122, 0.115))), ('root', stroke([(0, 0.472, -0.22), (0, 0.480, -0.02)], 0.042)), ('chest', stroke([(0, 0.480, -0.02), (0, 0.488, 0.09)], 0.044)),
        ('neck', stroke([(0, 0.425, 0.115), (0, 0.530, 0.190), (0, 0.615, 0.250)], [0.086, 0.060, 0.050])),
        ('head', egg((0, 0.642, 0.278), (0.046, 0.045, 0.054))), ('head', stroke([(0, 0.640, 0.305), (0, 0.582, 0.390)], [0.041, 0.027])), ('head', egg((0, 0.570, 0.402), (0.028, 0.024, 0.026))), ('head', egg((0, 0.548, 0.384), (0.018, 0.014, 0.022))),
        ('head', stroke([(0, 0.545, 0.372), (0, 0.505, 0.372), (0, 0.462, 0.360)], [0.013, 0.013, 0.005])),
        ('tail', stroke([(0, 0.475, -0.285), (0, 0.520, -0.330), (0, 0.545, -0.350)], [0.028, 0.022, 0.010])),
        *two(lambda s: [
            ('head', egg((s * 0.019, 0.602, 0.325), (0.023, 0.032, 0.042))), ('head', stroke([(s * 0.026, 0.666, 0.315), (s * 0.043, 0.664, 0.300)], 0.012)),
            ('leg' + LR[s], egg((s * 0.077, 0.350, -0.195), (0.054, 0.095, 0.080))), ('leg' + LR[s], stroke([(s * 0.082, 0.30, -0.185), (s * 0.084, 0.255, -0.185)], [0.048, 0.036])),
            ('shin' + LR[s], stroke([(s * 0.084, 0.255, -0.185), (s * 0.080, 0.170, -0.246)], [0.032, 0.021])), ('foot' + LR[s], stroke([(s * 0.080, 0.166, -0.248), (s * 0.080, 0.075, -0.238), (s * 0.080, 0.042, -0.228)], [0.0195, 0.0155, 0.0215])),
            ('arm' + LR[s], egg((s * 0.072, 0.340, 0.118), (0.045, 0.090, 0.066))), ('arm' + LR[s], stroke([(s * 0.073, 0.29, 0.116), (s * 0.072, 0.25, 0.114)], [0.042, 0.030])),
            ('fore' + LR[s], stroke([(s * 0.072, 0.25, 0.114), (s * 0.069, 0.150, 0.124)], [0.028, 0.0195])), ('fore' + LR[s], egg((s * 0.069, 0.146, 0.127), (0.020, 0.024, 0.021))),
            ('hand' + LR[s], stroke([(s * 0.069, 0.140, 0.124), (s * 0.069, 0.075, 0.125), (s * 0.069, 0.042, 0.134)], [0.0190, 0.0152, 0.0215]))])]
    carve = two(lambda s: [(egg((s * 0.050, 0.647, 0.327), (0.014, 0.0145, 0.016)), 0.006), (egg((s * 0.016, 0.578, 0.427), (0.005, 0.008, 0.008)), 0.004)])
    TAN, ASH, NIGHT, CREAM = (linear(c) for c in ('#c39a6c', '#94755a', '#33262a', '#fbefd9'))

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(TAN, ASH, step(0.30, 0.47, y) * 0.55 + 0.25 * wobble(p, 14, 1))
        c = mix(c, CREAM, step(0.315, 0.275, y + x * 0.3 + 0.010 * wobble(p, 22, 1)) * (y > 0.23) * step(0.10, 0.06, x))
        if z < 0.2: c = mix(c, NIGHT, step(0.022, 0.010, x + 0.005 * wobble(p, 30, 3)) * step(0.46, 0.49, y))  # the line down its back
        c = mix(c, NIGHT, step(0.185, 0.150, y + 0.012 * wobble(p, 30, 1)) * (z < 0.2))
        # A broad cream band round the middle.
        c = mix(c, CREAM, step(-0.004, 0.008, 0.056 - abs(z + 0.02 + 0.10 * (y - 0.38)) + 0.014 * wobble(p, 16, 6)) * (y > 0.22) * (z > -0.12))
        if z > 0.22 and y > 0.44:
            stripe = 0.0135 - abs(x - 0.030 + 0.13 * max(0, 0.64 - y)) + 0.003 * wobble(p, 40, 1)
            c = mix(c, CREAM, step(-0.001, 0.004, stripe) * step(0.285, 0.31, z))
            c = mix(c, NIGHT, step(0.014, 0.004, x) * step(0.29, 0.33, z) * (y > 0.575) * 0.75)
            c = mix(c, CREAM, max(step(0.390, 0.410, z), step(0.548, 0.535, y)))
            c = mix(c, linear('#c98078'), spot((x, y, z), (0.008, 0.576, 0.428), (0.018, 0.013, 0.012)) * 0.85)
        c = mix(c, NIGHT, step(0.530, 0.548, y) * (z < -0.25))
        return c * (0.93 + 0.13 * wobble(p, 34, 2))

    def length(p, n, l):
        x, y, z = abs(p[0]), p[1], p[2]
        l *= 1 - 0.8 * spot((x, y, z), (0.046, 0.647, 0.323), (0.020, 0.020, 0.022))
        l *= 1 - 0.8 * step(0.402, 0.420, z)
        beard = step(0.545, 0.525, y) * (z > 0.3)
        return (l + 0.013 * beard + 0.010 * spot((x, y, z), (0, 0.690, 0.300), (0.030, 0.020, 0.030)) + 0.012 * step(0.34, 0.27, y) * (y > 0.24) * (x < 0.11)) * (0.3 if y < 0.032 else 1)
    b.body(limbs, (-0.17, 0.012, -0.40), (0.17, 0.72, 0.46), 0.0072, 8600, color,
           {'length': {'*': 0.0140, 'neck': 0.018, 'head': 0.0065, 'tail': 0.020, **{k + s: 0.0055 for k in ('shin', 'foot', 'fore', 'hand') for s in 'LR'}}, 'at': length},
           {'*': (0, -1, -0.7), 'neck': (0, -1, -0.4), 'head': (0, -1, 0.3), 'tail': (0, 1, -0.4), **down_legs}, 0.022, 0.012, carve, 0.2, 0.45, 0.12)
    for s in (-1, 1):
        b.eye(s, (s * 0.0365, 0.6480, 0.3155), 0.0165, (s * 0.84, 0.04, 0.54), '#e5a72e', '#94755a', rim='#2a1c1c', pupil=0.60, open_top=0.80, open_low=0.90, lid_fur=0.003, slot=-0.24)
        leaf_ear(b, s, (0.040, 0.655, 0.258), (0.138, 0.668, 0.262), 0.0230, (0.1, -0.25, 1), '#94755a', '#e8b6a2', 0.006, 0.6, 0.022, 2.4)
        horn = [(s * (0.021 + 0.020 * t + 0.026 * t * t), 0.680 + 0.135 * math.sin(t * 1.75), 0.282 - 0.020 * t - 0.115 * t * t) for t in np.linspace(0, 1, 26)]
        b.add('head', wire(horn, [0.0165 * (1 - t) ** 0.7 * (1 + 0.075 * (-1) ** k * (t < 0.8)) + 0.0014 for k, t in enumerate(np.linspace(0, 1, 26))], lambda p, n: mix(linear('#8a6d55'), linear('#4b3a34'), step(0.74, 0.82, p[1])) * (0.9 + 0.12 * wobble(p, 90, 1)), 0.45, 11))
        for bone, x, z in (('foot', 0.080, -0.228), ('hand', 0.069, 0.134)):
            hoof(b, bone + LR[s], (s * x, 0, z), 0.0225, 0.033, '#2a2022')
        b.add('head', wire([(0, 0.5560, 0.4240), (s * 0.012, 0.5530, 0.4170), (s * 0.026, 0.5600, 0.3930)], [0.0016, 0.0016, 0.0007], '#4a2c2a', 0.4, 6))
    # A daisy it found, and will not give back.
    b.add('head', wire([(-0.020, 0.553, 0.408), (0.018, 0.551, 0.426), (0.052, 0.556, 0.440), (0.078, 0.572, 0.452)], [0.0026, 0.0028, 0.0026, 0.0024], '#5f9a3a', 0.3, 7))
    heart, look = np.array((0.082, 0.578, 0.456)), np.array((0.45, 0.45, 0.77)) / np.linalg.norm((0.45, 0.45, 0.77))
    u = np.cross(look, (0, 1, 0)); u /= np.linalg.norm(u); v = np.cross(u, look)
    for k in range(11):
        a = k / 11 * TAU
        d = u * math.cos(a) + v * math.sin(a)
        b.add('head', feather(heart + d * 0.005, look, d, 0.0215, 0.0098, '#fffaf0', '#f3e6d0', 0.25))
    b.add('head', ball(tuple(heart + look * 0.0025), 0.0085, lambda p, n: linear('#f2b01e') * (0.85 + 0.3 * wobble(p, 300, 1)), 0.3, 12))
    return b


def paws(b, s, hand, foot, r, color, claw):
    """Toes, and small claws between the fur."""
    for bone, (x, z) in (('hand', hand), ('foot', foot)):
        for k in range(4):
            t = (k - 1.5) / 1.5
            b.add(bone + LR[s], ball((s * x + t * r * 0.72, r * 0.40, z + r * (0.62 - 0.22 * t * t)), r * 0.36, color, 0.2, 10, (0.8, 0.95, 1.15)))
            b.add(bone + LR[s], ball((s * x + t * r * 0.74, r * 0.24, z + r * (0.98 - 0.22 * t * t)), r * 0.13, claw, 0.6, 7, (0.7, 0.8, 1.5)))


def dog():
    b = quad('dog', (0.060, 0.305, -0.165), (0.066, 0.210, -0.140), (0.062, 0.110, -0.208), (0.062, 0.02, -0.18), (0.060, 0.295, 0.110), (0.058, 0.208, 0.096), (0.055, 0.088, 0.110),
             (0, 0.385, 0.140), (0, 0.495, 0.195), (0.030, 0.52, 0.246), (0.044, 0.548, 0.190), (0, 0.360, -0.232), (0, 0.33, -0.12))
    limbs = [
        ('root', egg((0, 0.322, -0.150), (0.074, 0.082, 0.108))), ('root', egg((0, 0.328, -0.025), (0.080, 0.088, 0.140))), ('chest', egg((0, 0.322, 0.085), (0.084, 0.104, 0.105))), ('chest', egg((0, 0.345, 0.150), (0.068, 0.085, 0.052))),
        ('neck', stroke([(0, 0.365, 0.105), (0, 0.470, 0.175)], [0.078, 0.060])),
        ('head', egg((0, 0.512, 0.200), (0.060, 0.054, 0.060))), ('head', stroke([(0, 0.497, 0.240), (0, 0.484, 0.318)], [0.036, 0.0235])), ('head', egg((0, 0.464, 0.285), (0.021, 0.012, 0.040))), ('head', egg((0, 0.482, 0.326), (0.021, 0.019, 0.018))),
        ('tail', stroke([(0, 0.360, -0.230), (0, 0.310, -0.300), (0, 0.315, -0.375), (0, 0.365, -0.430)], [0.026, 0.026, 0.026, 0.010])),
        *two(lambda s: [
            ('head', egg((s * 0.030, 0.487, 0.215), (0.030, 0.032, 0.040))), ('head', stroke([(s * 0.012, 0.536, 0.240), (s * 0.034, 0.537, 0.232)], 0.012)), ('head', egg((s * 0.012, 0.478, 0.318), (0.014, 0.014, 0.020))),
            ('leg' + LR[s], egg((s * 0.060, 0.285, -0.155), (0.044, 0.085, 0.068))), ('leg' + LR[s], stroke([(s * 0.064, 0.245, -0.145), (s * 0.066, 0.205, -0.143)], [0.042, 0.030])),
            ('shin' + LR[s], stroke([(s * 0.066, 0.205, -0.143), (s * 0.062, 0.115, -0.203)], [0.028, 0.0180])), ('foot' + LR[s], stroke([(s * 0.062, 0.110, -0.205), (s * 0.062, 0.045, -0.195), (s * 0.062, 0.022, -0.178)], [0.0170, 0.0155, 0.020])), ('foot' + LR[s], egg((s * 0.062, 0.018, -0.166), (0.0235, 0.019, 0.030))),
            ('arm' + LR[s], egg((s * 0.060, 0.280, 0.108), (0.038, 0.075, 0.054))), ('arm' + LR[s], stroke([(s * 0.060, 0.24, 0.102), (s * 0.058, 0.205, 0.099)], [0.034, 0.026])),
            ('fore' + LR[s], stroke([(s * 0.058, 0.205, 0.099), (s * 0.056, 0.092, 0.109)], [0.0250, 0.0172])), ('hand' + LR[s], stroke([(s * 0.056, 0.088, 0.109), (s * 0.056, 0.040, 0.112), (s * 0.056, 0.022, 0.120)], [0.0168, 0.0165, 0.020])), ('hand' + LR[s], egg((s * 0.056, 0.018, 0.130), (0.0235, 0.019, 0.030)))])]
    carve = two(lambda s: [(egg((s * 0.031, 0.520, 0.258), (0.0135, 0.0135, 0.0130)), 0.006)])
    COAL, SOOT, WHITE, RUST = (linear(c) for c in ('#2b2428', '#4a3a38', '#fffaf0', '#b9692e'))

    def white(p):
        x, y, z = abs(p[0]), p[1], p[2]
        edge = 0.006 * wobble(p, 30, 4)
        blaze = (0.0095 + 0.024 * step(0.268, 0.300, z) - x) if z > 0.19 and y > 0.475 else -1
        muzzle = min(z - 0.268, 1) if y > 0.44 else -1
        ruff = min(0.062 + 0.30 * max(0, z - 0.06) - x, 0.440 - y, y - 0.215, z - 0.055) if z < 0.24 else -1
        collar = min(0.024 - abs(z - 0.110 - (y - 0.38) * 0.45), 0.428 - y) if y > 0.26 else -1
        paws_ = 0.145 - y if z > 0 else 0.070 - y
        belly = min(0.250 - y, 0.05 - x) if abs(z) < 0.2 else -1
        tip = -0.375 - z
        return max(blaze, muzzle, ruff, collar, paws_, belly, tip) + edge

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(COAL, SOOT, 0.35 + 0.35 * wobble(p, 18, 1))
        rust = max(spot((x, y, z), (0.052, 0.480, 0.232), (0.020, 0.022, 0.034)), spot((x, y, z), (0.020, 0.546, 0.246), (0.010, 0.008, 0.012)) * 1.1, step(0.185, 0.155, y) * step(0.07, 0.085, y) * 0.8 if z < 0 else step(0.175, 0.155, y) * 0.7)
        c = mix(c, RUST, min(1, rust))
        c = mix(c, WHITE, step(-0.002, 0.004, white(p)))
        return c * (0.94 + 0.12 * wobble(p, 34, 2))

    def length(p, n, l):
        x, y, z = abs(p[0]), p[1], p[2]
        l *= 1 - 0.8 * spot((x, y, z), (0.030, 0.520, 0.254), (0.018, 0.018, 0.018))
        l *= 1 - 0.55 * step(0.25, 0.30, z)
        l += 0.012 * spot((x, y, z), (0, 0.330, 0.170), (0.07, 0.08, 0.06)) + 0.009 * spot((x, y, z), (0.056, 0.475, 0.190), (0.02, 0.03, 0.03))
        if y > 0.10: l += 0.012 * spot((x, y, z), (0.062, 0.24, -0.215), (0.04, 0.07, 0.03))
        return l * (0.4 if y < 0.025 else 1)
    b.body(limbs, (-0.13, -0.005, -0.46), (0.13, 0.60, 0.37), 0.0062, 8600, color,
           {'length': {'*': 0.0175, 'neck': 0.020, 'head': 0.0075, 'tail': 0.034, **{k + s: 0.0070 for k in ('shin', 'foot', 'fore', 'hand') for s in 'LR'}}, 'at': length},
           {'*': (0, -0.7, -1), 'neck': (0, -1, -0.4), 'head': (0, 0.1, -1), 'tail': (0, -0.7, -1), **down_legs}, 0.018, 0.010, carve, 0.28, 0.45, 0.1)
    for s in (-1, 1):
        b.eye(s, (s * 0.0275, 0.5195, 0.2435), 0.0158, (s * 0.46, 0.05, 0.88), '#a5642a', '#2b2428', rim='#171013', pupil=0.62, open_top=0.88, open_low=0.88, lid_fur=0.003)
        # Ears that stand up and tip over at the ends.
        root, rows = np.array((s * 0.044, 0.540, 0.188)), []
        for t in np.linspace(0, 1, 13):
            bend = max(0, t - 0.52)
            c = root + np.array((s * (0.026 * t + 0.060 * bend), 0.098 * t - 0.175 * bend - 0.30 * bend * bend, 0.010 * t + 0.095 * bend))
            w = 0.0285 * (0.75 + 0.3 * math.sin(min(1, t * 2) * math.pi / 2)) * (1 - t ** 1.9) ** 0.75 + 0.0018
            front, across = np.array((s * 0.45, 0.10 + 2.2 * bend, 0.88)), np.array((0.88, 0, -0.45 * s))
            front /= np.linalg.norm(front)
            cup = [(math.cos(a), math.sin(a)) for a in np.linspace(math.radians(170), math.radians(370), 10)]
            rows.append([tuple(c + across * w * u + front * w * 0.55 * v) for u, v in cup] + [tuple(c + across * w * 0.88 * u + front * (w * 0.46 * v + 0.0035)) for u, v in reversed(cup)])
        inner = lambda n, s=s: n @ np.array((s * 0.45, 0.1, 0.88)) > 0.15
        b.add('ear' + LR[s], finish(make('ear', *loft(rows)), lambda p, n, f=inner: COAL * (0.8 if f(n) else 1.15) * (0.92 + 0.14 * wobble(p, 50, 1)), 0.15, 0.4, 0.3), fur=lambda p, n, f=inner: 0.004 if f(n) and p[1] < 0.60 else 0.0095, flow=(s * 0.3, 1, 0))
        paws(b, s, (0.056, 0.132), (0.062, -0.164), 0.0235, lambda p, n: WHITE * 0.96, '#3a2c2c')
        b.add('head', wire([(0, 0.4685, 0.3400), (s * 0.010, 0.4640, 0.3340), (s * 0.026, 0.4620, 0.3000), (s * 0.036, 0.4690, 0.2640)], [0.0016, 0.0020, 0.0022, 0.0008], '#1c1214', 0.4, 6))
    b.add('head', ball((0, 0.4945, 0.3385), 0.0135, lambda p, n: linear('#1a1416') * (0.9 + 0.3 * wobble(p, 160, 1)), 0.85, 18, (1.12, 0.82, 0.80)))
    b.add('head', wire([(0, 0.486, 0.3460), (0, 0.4685, 0.3405)], 0.0013, '#1c1214', 0.4, 6))
    # The tongue, out a little to one side.
    tongue = [[tuple(np.array((0.006 + 0.005 * t + math.cos(a) * 0.0115 * w, 0.4610 - 0.034 * t * t - 0.004 * t + math.sin(a) * 0.0030 - 0.0022 * abs(math.cos(a)) * -1, 0.318 + 0.026 * t - 0.012 * t * t))) for a in np.linspace(0, TAU, 13)[:-1]] for t, w in ((0, 0.8), (0.25, 0.95), (0.5, 1.0), (0.75, 0.95), (0.92, 0.65), (1.0, 0.15))]
    b.add('head', finish(make('tongue', *loft(tongue)), lambda p, n: linear('#e8747c') * (0.82 if abs(p[0] - 0.009) < 0.002 else 1), 0.7, 0.3, 0.5))
    # A red neckerchief with white dots.
    dots = lambda p, n: linear('#fff2dc') if math.sin(p[0] * 230) * math.sin(p[1] * 230 + 0.6) > 0.72 else linear('#d0342b') * (0.90 + 0.14 * wobble(p, 60, 1))
    ring = b.around((0, 0.408, 0.140), (0, 0.80, 0.58), 0.0145, 44)
    b.add(None, wire(ring, 0.0105, dots, 0.12, 9, True))
    front = sorted((q for q in ring if q[2] > 0.14), key=lambda q: q[0])
    rows = []
    for t in np.linspace(0, 1, 9):
        row = []
        for u in np.linspace(0, 1, 13):
            edge = front[int(round((0.08 + 0.84 * u) * (len(front) - 1)))]
            q = np.array(edge) * (1 - t) + np.array((0, 0.272, 0)) * t
            z = np.linspace(0.05, 0.32, 300)
            hits = np.nonzero(b.field(np.stack([np.full(300, q[0]), np.full(300, q[1]), z], 1)) < 0)[0]
            q[2] = max((z[hits[-1]] if len(hits) else 0.15) + 0.0165, edge[2] * (1 - t))
            row.append(q)
        rows.append([tuple(q + (0, 0, 0.004)) for q in row] + [tuple(q) for q in reversed(row)])
    b.add('chest', finish(make('kerchief', *loft(rows)), dots, 0.12, 0.8))
    return b


def cat():
    b = quad('cat', (0.040, 0.192, -0.122), (0.045, 0.132, -0.098), (0.042, 0.066, -0.148), (0.042, 0.012, -0.12), (0.038, 0.188, 0.072), (0.037, 0.132, 0.060), (0.035, 0.056, 0.070),
             (0, 0.228, 0.095), (0, 0.285, 0.140), (0.023, 0.31, 0.19), (0.034, 0.340, 0.145), (0, 0.222, -0.162), (0, 0.21, -0.085))
    limbs = [
        ('root', egg((0, 0.202, -0.105), (0.053, 0.058, 0.074))), ('root', egg((0, 0.196, -0.015), (0.055, 0.060, 0.096))), ('chest', egg((0, 0.200, 0.066), (0.050, 0.063, 0.060))),
        ('neck', stroke([(0, 0.224, 0.078), (0, 0.276, 0.128)], [0.047, 0.043])),
        ('head', egg((0, 0.308, 0.152), (0.054, 0.047, 0.049))), ('head', egg((0, 0.300, 0.190), (0.018, 0.016, 0.020))), ('head', egg((0, 0.2715, 0.193), (0.0130, 0.0110, 0.0130))),
        ('tail', stroke([(0, 0.222, -0.160), (0, 0.262, -0.210), (0, 0.345, -0.230), (0, 0.415, -0.212), (0, 0.440, -0.178)], [0.0175, 0.0160, 0.0150, 0.0145, 0.0110])),
        *two(lambda s: [
            ('head', egg((s * 0.027, 0.291, 0.172), (0.029, 0.026, 0.029))), ('head', egg((s * 0.0105, 0.2855, 0.2020), (0.0150, 0.0120, 0.0130))),
            ('leg' + LR[s], egg((s * 0.040, 0.178, -0.115), (0.030, 0.058, 0.048))), ('leg' + LR[s], stroke([(s * 0.043, 0.150, -0.105), (s * 0.045, 0.128, -0.100)], [0.029, 0.021])),
            ('shin' + LR[s], stroke([(s * 0.045, 0.128, -0.100), (s * 0.042, 0.068, -0.144)], [0.0195, 0.0125])), ('foot' + LR[s], stroke([(s * 0.042, 0.066, -0.146), (s * 0.042, 0.028, -0.136), (s * 0.042, 0.015, -0.122)], [0.0120, 0.0112, 0.0140])), ('foot' + LR[s], egg((s * 0.042, 0.013, -0.114), (0.0165, 0.0135, 0.0210))),
            ('arm' + LR[s], egg((s * 0.038, 0.180, 0.070), (0.026, 0.050, 0.036))), ('arm' + LR[s], stroke([(s * 0.038, 0.152, 0.066), (s * 0.037, 0.130, 0.063)], [0.0235, 0.0180])),
            ('fore' + LR[s], stroke([(s * 0.037, 0.130, 0.063), (s * 0.035, 0.058, 0.070)], [0.0175, 0.0125])), ('hand' + LR[s], stroke([(s * 0.035, 0.056, 0.070), (s * 0.035, 0.028, 0.072), (s * 0.035, 0.015, 0.077)], [0.0122, 0.0118, 0.0140])), ('hand' + LR[s], egg((s * 0.035, 0.013, 0.083), (0.0165, 0.0135, 0.0210)))])]
    carve = two(lambda s: [(egg((s * 0.0245, 0.3125, 0.2015), (0.0150, 0.0145, 0.0120)), 0.005)])
    GINGER, DEEP, CREAM, WHITE = (linear(c) for c in ('#ee9a44', '#c0601c', '#f9cf95', '#fffaf0'))

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(GINGER, CREAM, step(0.21, 0.14, y) * 0.55)
        w = 0.35 * wobble(p, 22, 2)
        if z < -0.158 and y > 0.215: stripes = math.sin((y * 0.8 - z * 0.7) * 205)  # rings round the tail
        elif z > 0.115 and y > 0.25:
            stripes = max(math.sin(x * 330 + 1.2) * step(0.318, 0.332, y), math.sin((y + z * 0.35) * 300) * step(0.036, 0.046, x) * 0.95, -0.2)  # the M on its brow, lines across the cheeks
        else: stripes = math.sin((z + 0.25 * abs(y - 0.20)) * 165 + w * 3) * step(0.115, 0.150, y) if y > 0.115 else math.sin(y * 270) * 0.8
        c = mix(c, DEEP, step(0.10 + w * 0.5, 0.62 + w * 0.5, stripes) * 0.96)
        c = mix(c, DEEP, step(0.012, 0.004, x) * step(0.235, 0.250, y) * (-0.16 < z < 0.10) * 0.8)
        e = 0.004 * wobble(p, 40, 4)
        white = max(min(0.030 + 0.12 * (0.30 - y) - x, z - 0.178) if y > 0.262 else -1, 0.0245 - math.hypot((x - 0.004) * 0.9, y - 0.282) if z > 0.165 else -1,
                    min(0.030 - x, z - 0.088, 0.268 - y) if y > 0.13 else -1, min(0.018 - x, z - 0.07) if 0.13 < y < 0.27 else -1, 0.034 - y, min(0.149 - y, 0.028 - x) if -0.09 < z < 0.06 and y > 0.10 else -1)
        c = mix(c, WHITE, step(-0.0015, 0.003, white + e))
        return c * (0.95 + 0.10 * wobble(p, 44, 2))

    def length(p, n, l):
        x, y, z = abs(p[0]), p[1], p[2]
        l *= 1 - 0.8 * spot((x, y, z), (0.0245, 0.3125, 0.198), (0.018, 0.018, 0.016))
        l *= 1 - 0.6 * spot((x, y, z), (0, 0.291, 0.212), (0.018, 0.016, 0.014))
        l += 0.006 * spot((x, y, z), (0, 0.205, 0.120), (0.035, 0.045, 0.030)) + 0.005 * spot((x, y, z), (0.050, 0.283, 0.160), (0.016, 0.022, 0.024))
        return l * (0.45 if y < 0.016 else 1)
    b.body(limbs, (-0.09, -0.004, -0.27), (0.09, 0.475, 0.235), 0.0044, 8200, color,
           {'length': {'*': 0.0095, 'neck': 0.012, 'head': 0.0060, 'tail': 0.0115, **{k + s: 0.0050 for k in ('shin', 'foot', 'fore', 'hand') for s in 'LR'}}, 'at': length},
           {'*': (0, -0.5, -1), 'neck': (0, -1, -0.3), 'head': (0, 0.2, -1), 'tail': (0, 0.9, 0.1), **down_legs}, 0.013, 0.008, carve, 0.25, 0.45, 0.14)
    for s in (-1, 1):
        b.eye(s, (s * 0.0235, 0.3120, 0.1865), 0.0155, (s * 0.34, 0.03, 0.94), '#a3c43f', '#ee9a44', rim='#4a2a1c', pupil=0.62, open_top=0.96, open_low=0.93, lid_fur=0.002, slot=0.42, slant=-0.10)
        leaf_ear(b, s, (0.034, 0.336, 0.143), (0.052, 0.402, 0.146), 0.0270, (0.35, 0.05, 1), lambda p, n: mix(GINGER, DEEP, step(0.350, 0.395, p[1]) * 0.7), '#f2b7a4', 0.0045, 0.55, 0, 1.15)
        paws(b, s, (0.035, 0.083), (0.042, -0.114), 0.0165, lambda p, n: WHITE * 0.97, '#e9cdb8')
        for k in range(6):
            r = (s * (0.016 + 0.002 * (k % 2)), 0.2895 - 0.0030 * k, 0.2115 - 0.001 * k)
            b.add('head', wire([r, (s * (0.044 + 0.003 * k), r[1] + 0.008 - 0.004 * k, 0.216 - 0.003 * k), (s * (0.082 + 0.004 * (k % 3)), r[1] + 0.003 - 0.010 * k, 0.200 - 0.005 * k)], [0.0008, 0.0006, 0.0003], '#ffffff', 0.5, 4))
        b.add('head', wire([(0, 0.2865, 0.2150), (s * 0.0055, 0.2800, 0.2145), (s * 0.0145, 0.2795, 0.2090), (s * 0.0225, 0.2850, 0.1980)], [0.0011, 0.0013, 0.0013, 0.0005], '#8a4636', 0.4, 6))
    nose = [[(math.cos(a) * w * (1 + 0.30 * math.sin(a)), 0.2965 + math.sin(a) * h, z) for a in np.linspace(0, TAU, 17)[:-1]] for z, w, h in ((0.2080, 0.0070, 0.0050), (0.2145, 0.0065, 0.0046), (0.2170, 0.0045, 0.0032), (0.2176, 0.0010, 0.0008))]
    b.add('head', finish(make('nose', *loft(nose)), '#e58a80', 0.7, 0.3, 0.3), wire([(0, 0.293, 0.2160), (0, 0.2865, 0.2152)], 0.0010, '#8a4636', 0.4, 6))
    ring = b.around((0, 0.250, 0.108), (0, 0.72, 0.69), 0.0070, 40)
    b.add(None, wire(ring, 0.0058, lambda p, n: linear('#2f8f8a') * (0.9 + 0.15 * wobble(p, 90, 1)), 0.4, 9, True))
    low = max(ring, key=lambda q: q[2] - abs(q[0]) * 3 - q[1] * 0.3)
    b.add('neck', ball(tuple(low + (0, -0.009, 0.006)), 0.0100, '#e8b23a', 0.95, 16), wire([tuple(low + (-0.009, -0.011, 0.008)), tuple(low + (0, -0.0118, 0.0165)), tuple(low + (0.009, -0.011, 0.008))], 0.0009, '#6b4a14', 0.5, 5))
    return b


def sickle(points, wide, color, sheen, lean=(1, 0, 0), n=14):
    """One long curved tail feather."""
    line, rings = curve(points, n), []
    for k, c in enumerate(line):
        along = line[min(n - 1, k + 1)] - line[max(0, k - 1)]
        along /= np.linalg.norm(along)
        out = np.array(lean, float) - along * (along @ np.array(lean, float))
        out /= np.linalg.norm(out)
        side, t = np.cross(out, along), k / (n - 1)
        w = wide * 0.5 * (0.35 + 0.65 * min(1, t * 4)) * (1 - t ** 3) ** 0.6 + 0.0006
        top = [c + side * w * u - out * w * 0.45 * u * u + out * (0.0022 if u == 0 else 0) for u in (-1, -0.5, 0, 0.5, 1)]
        rings.append([tuple(q) for q in top + [q - out * 0.0014 for q in reversed(top)]])
    a, z = linear(color), linear(sheen)
    return finish(make('sickle', *loft(rings)), lambda p, n: mix(a, z, 0.5 + 0.5 * math.sin(p[1] * 60 + p[2] * 45)) * (0.9 + 0.2 * wobble(p, 60, 1)), 0.75, 0.5, 0.12)


def rooster():
    b = bird_bones('rooster', (0.050, 0.185, 0.0), (0.052, 0.120, -0.004), (0, 0.300, 0.080), (0, 0.445, 0.120), (0.024, 0.483, 0.150), (0.080, 0.310, 0.060), (0, 0.330, -0.110), (0, 0.22, -0.01))
    limbs = [
        ('root', egg((0, 0.268, -0.015), (0.098, 0.090, 0.132))), ('root', egg((0, 0.268, 0.078), (0.082, 0.090, 0.072))), ('root', egg((0, 0.240, -0.075), (0.076, 0.070, 0.078))),
        ('tail', stroke([(0, 0.305, -0.090), (0, 0.370, -0.155)], [0.060, 0.028])),
        ('neck', stroke([(0, 0.300, 0.080), (0, 0.385, 0.115), (0, 0.450, 0.124)], [0.074, 0.050, 0.036])), ('head', egg((0, 0.475, 0.132), (0.036, 0.037, 0.043))),
        *two(lambda s: [('leg' + LR[s], egg((s * 0.050, 0.180, 0.002), (0.037, 0.058, 0.045))), ('leg' + LR[s], stroke([(s * 0.051, 0.145, 0.0), (s * 0.052, 0.112, -0.003)], [0.025, 0.013]))])]
    GREEN, INK, FLAME, HONEY = (linear(c) for c in ('#1d5148', '#16232b', '#c2461a', '#f0a02e'))

    def color(p, n):
        x, y, z = abs(p[0]), p[1], p[2]
        c = mix(INK, GREEN, 0.5 + 0.5 * wobble(p, 16, 1))
        c = mix(c, FLAME, step(0.300, 0.340, y) * step(0.05, -0.02, z) * step(-0.12, -0.07, z))
        c = mix(c, HONEY, step(0.300, 0.350, y + z * 0.25) * step(0.03, 0.07, z))
        c = mix(c, FLAME * 1.1, step(0.430, 0.462, y) * 0.75)
        return c * (0.90 + 0.18 * wobble(p, 34, 2))
    b.body(limbs, (-0.13, 0.09, -0.22), (0.13, 0.53, 0.20), 0.0050, 7000, color,
           {'length': {'*': 0.0095, 'head': 0.0055, 'neck': 0.0065, 'tail': 0.009}, 'at': lambda p, n, l: l * (1 - 0.9 * spot((abs(p[0]), p[1], p[2]), (0.030, 0.475, 0.152), (0.020, 0.022, 0.026))) + 0.008 * step(0.19, 0.14, p[1])},
           {'*': (0, -0.75, -1), 'neck': (0, -1, -0.15), 'head': (0, -0.4, -1), 'legL': (0, -1, -0.2), 'legR': (0, -1, -0.2), 'tail': (0, 0.55, -1)}, 0.020, 0.012, (), 0.45, 0.5, 0.12)
    # Hackles: long narrow feathers that hang from the neck like a cape.
    def hit(at, out):
        out = np.array(out, float) / np.linalg.norm(out)
        reach = np.linspace(0, 0.2, 260)
        inside = np.nonzero(b.field(np.array(at, float) + out * reach[:, None]) < 0)[0]
        return np.array(at, float) + out * reach[inside[-1]] if len(inside) else np.array(at, float), out
    for row, (y, z, long, wide, c, e) in enumerate(((0.318, 0.082, 0.070, 0.020, '#c2461a', '#1a1a20'), (0.342, 0.094, 0.070, 0.020, '#d9641c', '#5e2410'), (0.366, 0.104, 0.066, 0.019, '#ec8a22', '#a0400f'), (0.390, 0.111, 0.060, 0.018, '#f5a62e', '#c2601a'), (0.413, 0.117, 0.054, 0.017, '#f7b53e', '#cf721e'), (0.434, 0.121, 0.044, 0.016, '#ee9a2e', '#c2601a'), (0.452, 0.124, 0.034, 0.014, '#e8872a', '#b8501a'))):
        count = 18 - row
        for k in range(count):
            a = (k + 0.5 * (row % 2)) / count * TAU
            at, out = hit((0, y, z), (math.sin(a), 0.10, math.cos(a)))
            b.add('neck', feather(at + out * (0.0065 + 0.0014 * (k % 2) + 0.0007 * row), out + (0, 0.16, 0), (0, -1, -0.12), long, wide, c, e, 0.10, 0.10))
    for s in (-1, 1):
        wing(b, s, [
            (7, -0.080, 0.012, 0.246, 0.238, 0.112, 0.032, (0, -0.10, -1), '#8a3a16', '#33160e'), (8, -0.074, 0.034, 0.270, 0.256, 0.086, 0.034, (0, -0.18, -1), '#1d5a52', '#0e2a30'),
            (8, -0.058, 0.050, 0.294, 0.278, 0.062, 0.032, (0, -0.22, -1), '#b23c18', '#5e1f10'), (7, -0.032, 0.062, 0.314, 0.300, 0.048, 0.028, (0, -0.24, -1), '#cf541d', '#7a2a12')])
        bird_foot(b, s, 0.052, 0.122, 0.0, 0.0088, 0.062, '#eab03a')
        b.add('foot' + LR[s], wire([(s * 0.050, 0.046, -0.004), (s * 0.046, 0.044, -0.018), (s * 0.044, 0.052, -0.030)], [0.0055, 0.0038, 0.0006], '#8a6a44', 0.6, 8))  # the spur
        red = lambda p, n: linear('#d3261f') * (0.88 + 0.22 * wobble(p, 120, 1))
        b.add('head', ball((s * 0.0265, 0.477, 0.150), 0.0205, red, 0.45, 16, (0.55, 0.95, 1.05)), ball((s * 0.0120, 0.420, 0.168), 0.0165, red, 0.55, 16, (0.50, 1.95, 0.95)), ball((s * 0.0345, 0.457, 0.132), 0.0095, '#f6efe4', 0.3, 12, (0.5, 1.3, 0.9)))
        b.eye(s, (s * 0.0275, 0.4835, 0.1530), 0.0120, (s * 0.86, 0.05, 0.50), '#f09a2a', '#d3261f', rim='#5a1512', pupil=0.48, open_top=0.72, open_low=0.90)
    peaks = ((0.172, 0.022), (0.152, 0.036), (0.130, 0.044), (0.107, 0.040), (0.086, 0.028))
    comb = soft_all([stroke([(0, 0.505, 0.174), (0, 0.520, 0.134), (0, 0.502, 0.082)], [0.0075, 0.0100, 0.0060])] + [stroke([(0, 0.515, z), (0, 0.515 + h * 0.6, z - 0.004), (0, 0.515 + h, z - 0.014)], [0.0125, 0.0100, 0.0050]) for z, h in peaks], 0.007)
    b.add('head', finish(surface('comb', comb, (-0.018, 0.485, 0.055), (0.018, 0.59, 0.20), 0.0026, 1300), lambda p, n: linear('#d8241f') * (0.85 + 0.25 * wobble(p, 110, 3)), 0.5, 0.5, 0.5))
    horn = lambda p, n: mix(linear('#e9b04a'), linear('#9a5a1a'), step(0.192, 0.172, p[2]) * 0.4)
    for low, rows in ((False, ((0.164, 0.0140, 0.0145, 0.473), (0.178, 0.0120, 0.0125, 0.472), (0.194, 0.0080, 0.0090, 0.468), (0.206, 0.0034, 0.0045, 0.462), (0.2090, 0.0006, 0.0008, 0.459))), (True, ((0.164, 0.0115, 0.0085, 0.470), (0.182, 0.0084, 0.0062, 0.468), (0.196, 0.0015, 0.0015, 0.465)))):
        rings = [[(math.cos(a) * w, y + (min(0.0004, math.sin(a)) if low else max(-0.0004, math.sin(a))) * h, z) for a in np.linspace(0, TAU, 17)[:-1]] for z, w, h, y in rows]
        b.add('head', finish(make('beak', *loft(rings)), horn, 0.7, 0.3))
    # The tail: a fan of dark feathers under great curved ones that shine green and blue.
    for s in (-1, 1):
        for k in range(6):
            t = k / 5
            b.add('tail', feather((s * (0.008 + 0.022 * t), 0.372 - 0.045 * t, -0.140 + 0.018 * t), (s, 0.3, 0.1), (s * 0.12, 0.95 - 0.55 * t, -0.62 - 0.3 * t), 0.130 - 0.02 * t, 0.036, '#1c3f42', '#0f2026', 0.16))
        for k in range(7):
            t = k / 6
            high, far, drop = 0.235 - 0.120 * t, 0.150 + 0.055 * t, 0.115 + 0.075 * t
            x, y, z = s * (0.006 + 0.024 * t), 0.366 - 0.040 * t, -0.128 + 0.014 * t
            b.add('tail', sickle([(x, y, z), (x * 1.5, y + high * 0.72, z - far * 0.28), (x * 2.0, y + high, z - far * 0.74), (x * 2.3, y + high - drop * 0.42, z - far * 1.10), (x * 2.4, y + high - drop * 1.15, z - far * 1.24)], 0.028 - 0.006 * t, ('#12514a', '#173f5a', '#1c2f4a')[k % 3], ('#2f9a78', '#2c7fa0', '#3f5fa0')[k % 3], (s, 0.12, 0.05)))
        # Saddle feathers that spill down beside the tail.
        for k in range(9):
            t = k / 8
            at, out = hit((0, 0.285, -0.105 + 0.085 * t), (s, 0.62 - 0.1 * (k % 2), 0))
            b.add('root', feather(at + out * 0.005, out, (s * 0.10, -0.75, -0.80), 0.082, 0.018, ('#e8871f', '#d9641c')[k % 2], '#8f3410', 0.12, 0.10))
    for row in range(5):
        for k in range(5):
            a = (k - 2 + 0.5 * (row % 2)) * 0.32
            z = 0.030 - row * 0.030
            at, out = hit((0, 0.270, z), (math.sin(a), math.cos(a), 0))
            b.add('root' if row < 4 else 'tail', feather(at + out * 0.010, out, (0, 0.05, -1), 0.060, 0.030, ('#d9641c', '#c2461a')[(row + k) % 2], '#7a2a12'))
    return b


ALL = {'horse': horse, 'goat': goat, 'dog': dog, 'cat': cat, 'rooster': rooster}
if __name__ == '__main__':
    for one in sys.argv[3:] or list(ALL):
        ALL[one]().save(sys.argv[1])
