"""Models your own hands, with grandpa's old shirt on, and the tools they hold: python hands.py <folder>
Name some after `--` to make only those, such as `-- arm`.

There is one arm, the right one, closed round a handle that runs along y through (0, 0, 0). The game mirrors it.
The palm is on the +x side, the fingers go round the front (-z), and the elbow is towards you (+z) and down.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import TAU, ball, blend, carve, egg, finish, lathe, linear, make, mix, modify, shade, soft, step, stroke, surface, wire, wobble, write

OUT = sys.argv[1]
ONLY = sys.argv[3:]
SKIN, FLUSH, DEEP = linear('#dc9b70'), linear('#cf6f52'), linear('#a8623f')
RED, DARK, LINE = linear('#b8382c'), linear('#5e1c22'), linear('#efc678')
WRIST = np.array((0.062, -0.012, 0.118))
ALONG = np.array((0.40, -0.42, 0.82)); ALONG /= np.linalg.norm(ALONG)
at = lambda t, *off: tuple(WRIST + ALONG * t + (off or (0, 0, 0)))

# Each finger: how high it sits, how long, how thick. Knuckle, middle joint, last joint, tip.
FINGERS = [(0.0465, 0.97, 0.0158), (0.0155, 1.06, 0.0164), (-0.0150, 1.0, 0.0156), (-0.0430, 0.86, 0.0138)]


def joints(y, long, thick):
    tilt = -0.10 * y
    r = 0.030 + thick  # how far from the middle of the handle a finger lies
    return [np.array(p) for p in ((0.052, y * 0.98, -0.030 + tilt), (0.020 * long, y, -r * 1.10 * long), (-r * 0.93, y * 0.97, -0.026 * long), (-r * 0.84, y * 0.95, 0.010), (-r * 0.50, y * 0.94, 0.0285))]


THUMB = [np.array(p) for p in ((0.058, 0.018, 0.078), (0.040, 0.044, 0.066), (0.010, 0.052, 0.0545), (-0.020, 0.046, 0.0500), (-0.036, 0.043, 0.0465))]


def arm(glove=None):
    """`glove` is (leather, seam, cuff) for a gloved one."""
    fingers = []
    for y, long, r in FINGERS:
        p = joints(y, long, r)
        bone = stroke(p, [r * 1.10, r * 1.05, r * 1.0, r * 0.95, r * 0.84])
        knuckle = egg(p[1] + (0.002, 0, -0.001), (r * 1.08, r * 1.02, r * 1.10))
        fingers.append(blend(0.005, bone, knuckle, egg(p[2], (r * 1.08, r * 1.0, r * 1.04))))
    hand = blend(0.022,
        egg((0.058, 0.004, 0.020), (0.026, 0.064, 0.056)),   # back of the hand
        egg((0.056, 0.014, 0.066), (0.027, 0.046, 0.048)),
        egg((0.040, 0.026, 0.060), (0.028, 0.028, 0.030)),   # ball of the thumb
        egg((0.050, -0.030, 0.058), (0.024, 0.028, 0.044)),  # heel
        stroke([(0.060, -0.002, 0.085), at(0.0), at(0.03)], [0.036, 0.0335, 0.0335]))
    # Tendons run back from the knuckles, and the knuckles stand up.
    ridges = [stroke([(0.071, y * 0.98, -0.018), (0.080, y * 0.72 + 0.002, 0.030), (0.080, y * 0.35, 0.075)], [0.0085, 0.0062, 0.003]) for y, _, _ in FINGERS]
    hand = blend(0.012, hand, *ridges, *[egg((0.064, y * 0.98, -0.025), (0.0165, 0.0145, 0.0175)) for y, _, _ in FINGERS])
    fore = blend(0.03, stroke([at(-0.01), at(0.04), at(0.13), at(0.24), at(0.34)], [0.0325, 0.0345, 0.044, 0.053, 0.056]), egg(at(0.012, 0.030, 0.012, -0.004), (0.013, 0.013, 0.013)))
    skin = blend(0.018, hand, fore)
    # Fingers meet the palm softly and each other in a clean crease.
    row = lambda p: np.minimum.reduce([soft(np.full(p.shape[:-1], 1.0), f(p), 0.0001) for f in fingers])
    skin = blend(0.009, skin, row)
    thumb = blend(0.006, stroke(THUMB, [0.0215, 0.0195, 0.0175, 0.0170, 0.0135]), egg(THUMB[2], (0.019, 0.0185, 0.0185)))
    skin = blend(0.007, skin, thumb)
    # Creases across the joints.
    cuts = []
    for y, long, r in FINGERS:
        p = joints(y, long, r)
        for q, turn in ((p[1], (0.45, 0, -1)), (p[2], (-1, 0, -0.12))):
            out = np.array(turn, float); out /= np.linalg.norm(out)
            side = np.cross(out, (0, 1, 0))
            for k in (-0.0035, 0.0035):
                c = q + out * r * 1.10 + side * k
                cuts.append(stroke([c - (0, r * 0.55, 0), c + (0, r * 0.55, 0)], 0.0011))
    if glove:
        # Leather sits a little off the hand, and folds over at the wrist.
        snug = skin
        cuff = stroke([at(0.030), at(0.052), at(0.078)], [0.0385, 0.0445, 0.0515])
        loose = lambda p: snug(p) - 0.0022 + 0.0007 * np.sin(p[..., 0] * 210) * np.sin(p[..., 1] * 190)
        ends = lambda p: (p - WRIST) @ ALONG
        skin = blend(0.006, lambda p: np.where(ends(p) < 0.05, loose(p), snug(p) + 0.0008), lambda p: np.maximum(cuff(p), ends(p) - 0.080))
    else:
        skin = carve(0.0025, skin, blend(0.001, *cuts))

    def tone(p, n):
        c = SKIN * (1 + 0.07 * wobble(p, 30, 2))
        red = 0
        for y, long, r in FINGERS:
            j = joints(y, long, r)
            red = max(red, 0.50 * math.exp(-(np.linalg.norm(p - j[1]) / 0.019) ** 2), 0.42 * math.exp(-(np.linalg.norm(p - (0.066, y, -0.025)) / 0.018) ** 2), 0.55 * math.exp(-(np.linalg.norm(p - j[4]) / 0.017) ** 2), 0.28 * math.exp(-(np.linalg.norm(p - j[2]) / 0.015) ** 2))
        red = max(red, 0.45 * math.exp(-(np.linalg.norm(p - THUMB[4]) / 0.020) ** 2), 0.3 * math.exp(-(np.linalg.norm(p - THUMB[2]) / 0.02) ** 2))
        c = mix(c, FLUSH, red)
        # Freckles, and a little more sun on the outside of the arm.
        t = (p - WRIST) @ ALONG
        if glove and t < 0.0815:
            leather, seam, cuff = (linear(x) for x in glove)
            c = mix(leather * (0.86 + 0.22 * wobble(p, 26, 4)), leather * 0.55, 0.30 * red)
            for y, long, r in FINGERS:  # a row of stitches down each finger's back
                j = joints(y, long, r)
                near = min(np.linalg.norm(p - (j[0] + (j[1] - j[0]) * k / 5 + (0.010, 0, -0.010))) for k in range(1, 6))
                c = mix(c, seam, 0.95 * step(0.0062, 0.0040, near))
            if t > 0.034:
                c = mix(cuff * (0.94 + 0.1 * wobble(p, 60, 2)), seam, step(0.0032, 0.0018, min(abs(t - 0.040), abs(t - 0.074))))
            return c
        if t > 0.0:
            c = mix(c, DEEP, 0.10 * step(0, 0.1, t) + 0.30 * step(0.80, 0.93, 0.5 + 0.5 * wobble(p, 210, 5)))
        return c
    things = [finish(surface('skin', skin, (-0.08, -0.22, -0.09), (0.27, 0.085, 0.42), 0.0036, 15000), tone, *((0.30, 0.45, 0.0) if glove else (0.40, 0.10, 0.30)))]
    # Nails, set into the tips.
    for (y, long, r) in () if glove else FINGERS:
        p = joints(y, long, r)
        things.append(nail((p[3] + p[4]) / 2, p[4] - p[3], (-0.75, 0, 0.75), r))
    if not glove: things.append(nail(THUMB[4] * 0.62 + THUMB[3] * 0.38, THUMB[4] - THUMB[3], (0, 0.25, 1), 0.0168))
    things += sleeve()
    return things


def nail(middle, along, out, r):
    along = np.array(along, float); along /= np.linalg.norm(along)
    out = np.array(out, float); out -= along * (out @ along); out /= np.linalg.norm(out)
    side = np.cross(along, out)
    verts, faces = [], []
    n, m = 9, 9
    for i in range(n):
        for j in range(m):
            u, v = i / (n - 1) * 2 - 1, j / (m - 1) * 2 - 1
            wide = 0.74 * r * (1 - 0.32 * max(0, abs(u) - 0.35) ** 1.3 * 2)
            a = v * 0.92
            verts.append(tuple(np.array(middle) + along * u * r * 0.80 + side * math.sin(a) * wide * 1.15 + out * (r * 0.93 + 0.0012 - (1 - math.cos(a)) * r * 0.80 - 0.0016 * u * u)))
    for i in range(n - 1):
        for j in range(m - 1):
            a = i * m + j
            faces.append((a, a + 1, a + m + 1, a + m))
    thing = make('nail', verts, faces)
    if sum(p.normal @ Vector(out) for p in thing.data.polygons) < 0:
        thing.data.flip_normals()
    modify(thing, 'SOLIDIFY', thickness=0.0022, offset=-1)
    tip = lambda p, _: mix(linear('#e79c80'), linear('#f6d9c4'), step(0.62, 0.74, ((p - middle) @ along) / r))
    return finish(thing, tip, 0.78, 0, 0.2)


def sleeve():
    """Flannel, rolled up twice, the way he wore it."""
    WRIST = globals()['WRIST'] - ALONG * 0.055  # rolled well up the arm, but in sight
    at = lambda t: tuple(WRIST + ALONG * t)
    u = np.cross(ALONG, (0, 1, 0)); u /= np.linalg.norm(u)
    w = np.cross(ALONG, u)

    def place(p):
        q = p - WRIST
        t = q @ ALONG
        return t, math.atan2(q @ w, q @ u)

    def plaid(p, n):
        t, a = place(p)
        a = a / TAU * 7
        across, round_ = (t / 0.062) % 1, a % 1
        c = RED * (0.92 + 0.12 * wobble(p, 60, 3))
        c = mix(c, DARK, 0.62 * step(0.50, 0.53, across) * (1 - step(0.92, 0.95, across)))
        c = mix(c, DARK, 0.62 * step(0.50, 0.53, round_) * (1 - step(0.92, 0.95, round_)))
        for v in (across, round_):
            if abs(v - 0.24) < 0.034: c = mix(c, LINE, 0.80)
        return c
    # Folds gather behind the roll and slacken towards the elbow.
    def cloth(p):
        q = p - WRIST
        t = q @ ALONG
        a = np.arctan2(q @ w, q @ u)
        r = np.linalg.norm(q - t[..., None] * ALONG, axis=-1)
        fold = 0.0042 * np.sin(t * 74 + 1.5 * np.sin(a * 2 + 0.6)) * np.exp(-((t - 0.27) / 0.085) ** 2) + 0.0034 * np.sin(t * 30 + a * 2) + 0.0025 * np.sin(a * 5 + t * 20)
        body = r - (0.0685 + 0.055 * (t - 0.2) + fold)
        return np.maximum(body, np.maximum(0.195 - t, t - 0.52)) * 0.9
    low, high = np.minimum(at(0.17), at(0.55)) - 0.10, np.maximum(at(0.17), at(0.55)) + 0.10
    things = [finish(surface('sleeve', cloth, low, high, 0.0044, 24000), plaid, 0.10, 0.75)]
    # The two rolls, each a soft band that is not quite even.
    def band(t0, size, r0, seed):
        ring = []
        for i in range(40):
            a = i / 40 * TAU
            ring.append(np.array(at(t0 + 0.004 * math.sin(a * 2 + seed))) + (u * math.cos(a) + w * math.sin(a)) * (r0 + 0.0016 * math.sin(a * 5 + seed)))
        ring.append(ring[0])
        return stroke(ring, [size * (1 + 0.10 * math.sin(i / 40 * TAU * 3 + seed)) for i in range(41)])
    low, high = np.array(at(0.19)) - 0.11, np.array(at(0.19)) + 0.11
    rolls = blend(0.003, band(0.172, 0.0125, 0.0555, 0), band(0.190, 0.0140, 0.0600, 2), band(0.210, 0.0125, 0.0610, 4))
    pale = lambda p, n: mix(plaid(p, n), linear('#f1c9a4'), 0.34 if place(p)[0] < 0.184 else 0.08)
    things.append(finish(surface('roll', rolls, low, high, 0.0040, 11000), pale, 0.10, 0.75))
    return things


# ---- What they hold ----

def grain(dark, light, along=1):
    low, high = linear(dark), linear(light)

    def color(p, n):
        q = [p[0], p[1], p[2]]
        q[along] *= 0.08
        g = 0.5 + 0.5 * math.sin(wobble(q, 40, 3) * 11 + q[0] * 160)
        return mix(low, high, 0.15 + 0.75 * g)
    return color


def trowel():
    things = [lathe([(0.002, -0.112), (0.018, -0.110), (0.026, -0.100), (0.0275, -0.088), (0.0235, -0.066), (0.0245, -0.040), (0.0275, -0.005), (0.0265, 0.035), (0.0215, 0.066), (0.0205, 0.078), (0.018, 0.081)], 26, grain('#7c4420', '#cf8c4a'), 0.72, grain=0.15)]
    for y in (-0.082, -0.075):
        things.append(lathe([(0.0255, y - 0.0025), (0.0272, y), (0.0255, y + 0.0025)], 26, '#b3301f', 0.6))
    things.append(lathe([(0.018, 0.070), (0.0225, 0.072), (0.0228, 0.094), (0.0195, 0.100), (0.010, 0.106)], 26, '#d79a35', 0.92))
    steel = lambda p, n: mix(linear('#6d7a85'), linear('#a9b6bf'), 0.5 + 0.5 * wobble((p[0], p[1] * 0.2, p[2]), 60, 2))
    things.append(wire([(0, 0.095, 0), (0, 0.125, 0.004), (0, 0.150, 0.016), (0, 0.175, 0.021), (0, 0.205, 0.014)], [0.0092, 0.0085, 0.0085, 0.0095, 0.010], steel, 0.85, 12))
    # A blade that is a scoop, worn bright along the edge and earthy at the tip.
    verts, faces, n, m = [], [], 29, 17
    for i in range(n):
        t = i / (n - 1)
        wide = 0.050 * min(1, (t / 0.10 + 0.25)) ** 0.5 * (1 - max(0, (t - 0.50) / 0.50) ** 2.3) ** 0.62 + 0.0006
        for j in range(m):
            v = j / (m - 1) * 2 - 1
            verts.append((v * wide, 0.178 + t * 0.190, 0.004 + 0.020 * (v * wide / 0.05) ** 2 - 0.018 * math.sin(t * math.pi * 0.8) + 0.016 * t))
    for i in range(n - 1):
        for j in range(m - 1):
            a = i * m + j
            faces.append((a, a + 1, a + m + 1, a + m))
    blade = make('blade', verts, faces)
    modify(blade, 'SOLIDIFY', thickness=0.0035, offset=0)

    def metal(p, n):
        t = (p[1] - 0.178) / 0.190
        wide = 0.050 * (1 - max(0, (t - 0.50) / 0.50) ** 2.3 if t < 1 else 0) ** 0.62
        c = mix(steel(p, n), linear('#dfe7ea'), 0.8 * step(0.86, 0.97, abs(p[0]) / max(wide, 1e-4)))
        dirt = step(0.60, 0.92, t + 0.16 * wobble(p, 60, 4))
        return mix(c, linear('#5b3a22'), 0.82 * dirt)
    things.append(finish(blade, metal, 0.62, 0.15))
    return things


def basket():
    """Willow, with the handle over the top from side to side."""
    n, rows = 32, 11
    wide = lambda y: 0.172 + (y + 0.10) / 0.20 * 0.068
    things = []
    straw = ['#a96c34', '#c4884a', '#b57a3e', '#9b602d']
    for k in range(rows):
        y = -0.092 + k * 0.0182
        ring = []
        for i in range(n * 3):
            a = i / (n * 3) * TAU
            weave = 0.0075 * math.cos(a * n / 2 + math.pi * k)
            r = wide(y) + weave
            ring.append((math.cos(a) * r, y + 0.0012 * math.sin(a * 3 + k), math.sin(a) * r))
        tone = grain(straw[k % 4], '#e2b472' if k % 2 else '#d6a35e', 0)
        things.append(wire(ring, 0.0092, tone, 0.35, 6, True))
    for i in range(n):
        a = i / n * TAU
        things.append(wire([(math.cos(a) * wide(y), y, math.sin(a) * wide(y)) for y in (-0.10, 0.0, 0.105)], 0.0062, '#7c4a22', 0.3, 5))
    things.append(lathe([(0.0, -0.098), (0.166, -0.098), (0.170, -0.090), (0.0, -0.088)], 32, grain('#6d3f1e', '#9a6433', 0), 0.25))
    # A rim and a handle, both plaited from two strands.
    for s in (0, math.pi):
        ring = [(math.cos(a) * (0.243 + 0.0085 * math.cos(a * 22 + s)), 0.108 + 0.0085 * math.sin(a * 22 + s), math.sin(a) * (0.243 + 0.0085 * math.cos(a * 22 + s))) for a in np.linspace(0, TAU, 176, endpoint=False)]
        things.append(wire(ring, 0.0115, grain('#a96a30', '#ecc07c', 0), 0.4, 6, True))
        bow = []
        for t in np.linspace(0, 1, 90):
            a = t * math.pi
            x, y = -math.cos(a) * 0.236, 0.04 + math.sin(a) ** 0.72 * 0.29
            bow.append((x, y + 0.0085 * math.sin(t * 62 + s), 0.0085 * math.cos(t * 62 + s)))
        things.append(wire(bow, 0.0118, grain('#a96a30', '#ecc07c', 0), 0.4, 7))
    # A strip of cloth wound where it is held.
    things.append(finish(surface('wrap', lambda p: np.maximum(np.linalg.norm((p - (0, 0.33, 0))[..., 1:], axis=-1) - 0.0225 - 0.0022 * np.sin(p[..., 0] * 330 + 2 * np.arctan2(p[..., 2], p[..., 1] - 0.33)), np.abs(p[..., 0]) - 0.085), (-0.10, 0.29, -0.04), (0.10, 0.37, 0.04), 0.0036, 2200), '#b8382c', 0.12, 0.6))
    return things


def can():
    """A watering can that has been left out in the rain. The handle comes down behind, where you hold it."""
    blue, pale = linear('#2f7f93'), linear('#57aab8')

    def enamel(p, n):
        c = mix(blue, pale, 0.5 + 0.5 * wobble(p, 9, 2))
        return mix(c, linear('#8a4f2c'), 0.75 * step(0.74, 0.90, 0.5 + 0.5 * wobble(p, 34, 6)))
    body = [(0.02, -0.142), (0.160, -0.142), (0.170, -0.138), (0.172, -0.128), (0.166, -0.120), (0.166, -0.060), (0.170, -0.054), (0.166, -0.048), (0.156, 0.060), (0.160, 0.067), (0.155, 0.074), (0.150, 0.125), (0.156, 0.134), (0.150, 0.143), (0.140, 0.140), (0.136, 0.120), (0.134, 0.06), (0.0, 0.06)]
    things = [lathe(body, 48, enamel, 0.82, grain=0.10)]
    brass = '#d79a35'
    # A half lid over the front, and the spout out of it.
    things.append(lathe([(0.0, 0.150), (0.09, 0.148), (0.146, 0.140), (0.146, 0.134), (0.0, 0.140)], 48, enamel, 0.82, bend=lambda p: np.array((p[0], p[1], min(p[2], 0.004)))))
    things.append(wire([(0, -0.075, -0.13), (0, -0.045, -0.21), (0, 0.045, -0.31), (0, 0.150, -0.405), (0, 0.178, -0.43)], [0.045, 0.036, 0.028, 0.023, 0.023], enamel, 0.82, 18))
    things.append(wire([(0, 0.172, -0.424), (0, 0.186, -0.437), (0, 0.206, -0.456), (0, 0.212, -0.462)], [0.026, 0.030, 0.062, 0.058], brass, 0.92, 24))
    things.append(wire([(0, 0.118, -0.13), (0, 0.130, -0.25), (0, 0.108, -0.355)], 0.0075, brass, 0.9, 8))
    # The grip runs through (0, 0.20, 0.20), leaning back.
    things.append(wire([(0, 0.145, -0.10), (0, 0.235, -0.055), (0, 0.300, 0.03), (0, 0.300, 0.11), (0, 0.256, 0.165), (0, 0.200, 0.205), (0, 0.140, 0.240), (0, 0.060, 0.245), (0, -0.020, 0.200), (0, -0.040, 0.160)], [0.015, 0.0165, 0.018, 0.019, 0.020, 0.021, 0.020, 0.018, 0.016, 0.015], brass, 0.82, 16))
    return things


bpy.ops.wm.read_factory_settings(use_empty=True)
for name, build, reach in (('arm', arm, 0.05), ('arm-glove', lambda: arm(('#d59a4a', '#fff0c8', '#c8402c')), 0.05), ('arm-magic', lambda: arm(('#2b4a8c', '#ffd35a', '#f0b63a')), 0.05), ('held-trowel', trowel, 0.06), ('held-basket', basket, 0.12), ('held-can', can, 0.12)):
    if ONLY and name not in ONLY:
        continue
    things = build()
    shade(things, reach, None, 0.85)
    write(OUT, name, things)
