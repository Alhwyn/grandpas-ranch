"""Models the farm robots: python robot.py <folder>.
Name some after `--` to make only those. Everything faces +z, and each piece turns about its own origin."""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector


from crops import blade, save
from kit import TAU, ball, blend, carve, egg, finish, lathe, linear, loft, make, mix, slab, step, stroke, surface, wire, wobble
from machines import CREAM, DARK, GOLD, RED, STEEL, TEAL, WOOD, brick, grained, place, worn


def tin(p, n):
    """Galvanized steel: pale, a little cloudy, with rust creeping up from the rim."""
    base = linear('#aeb6b8') * (0.86 + 0.20 * wobble(p, 9, 2) + 0.08 * wobble(p, 34, 5))
    return base


def rusty(tone, low, high, seed=0):
    base, rust = linear(tone), linear('#8a4a22')

    def color(p, n):
        near = 1 - step(low, high, p[1] + 0.05 * wobble(p, 14, seed))
        chip = step(0.46, 0.60, wobble(p, 15, seed + 3) * 0.9 + 0.12)
        return mix(base * (0.90 + 0.16 * wobble(p, 4, seed) + 0.05 * wobble(p, 26, seed)), rust * (0.8 + 0.4 * wobble(p, 30, seed)), max(near * 0.75, chip * 0.8))
    return color


def bolt(at, r, out, tone=STEEL):
    """A round-headed rivet looking along `out`."""
    out = np.array(out, float) / np.linalg.norm(out)
    thing = ball((0, 0, 0), r, tone, 0.85, 8, (1, 0.6, 1))
    turn = Vector((0, 1, 0)).rotation_difference(Vector(out)).to_matrix().to_4x4()
    thing.data.transform(Matrix.Translation(at) @ turn)
    return thing


def gear(r, wide, teeth, color, gloss=0.6, hole=0.22):
    """A cog in the x-y plane, looking along z."""
    n = teeth * 8
    bump = [0, 0, 0.5, 1, 1, 1, 0.5, 0]
    rings = []
    for q, z in ((hole, -0.5), (hole, 0.5), (0.62, 0.5), (0.66, 0.36), (0.76, 0.36), (0.80, 0.5), (0.98, 0.5), (1.0, 0.42), (1.0, -0.42), (0.98, -0.5), (0.80, -0.5), (0.76, -0.36), (0.66, -0.36), (0.62, -0.5), (hole, -0.5)):
        rings.append([(math.cos(k / n * TAU) * r * (q + (0.20 * bump[k % 8] if q > 0.97 else 0)), math.sin(k / n * TAU) * r * (q + (0.20 * bump[k % 8] if q > 0.97 else 0)), z * wide) for k in range(n)])
    return finish(make('gear', *loft(rings, False)), color, gloss)


def hose(points, r, tone, ribs, seed=0):
    """A ribbed hose through a few points."""
    pts = [np.array(p, float) for p in points]
    count = ribs * 4 + 1
    along, radii = [], []
    for i in range(count):
        t = i / (count - 1) * (len(pts) - 1)
        k = min(int(t), len(pts) - 2)
        f = t - k
        a, b, c, d = pts[max(k - 1, 0)], pts[k], pts[k + 1], pts[min(k + 2, len(pts) - 1)]
        along.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
        radii.append(r * (1 + 0.20 * math.cos(i / 4 * TAU)))
    return wire(along, radii, worn(tone, seed), 0.35, 12)


# ---- The first robot, out of whatever the barn had: a milk churn, a lunch box, a wheel and two tractor lamps ----

def old_wheel():
    """The wheelbarrow wheel it balances on, turning about x."""
    r = 0.235
    rim = [(0, math.sin(k / 36 * TAU) * r, math.cos(k / 36 * TAU) * r) for k in range(36)]
    rubber = lambda p, n: mix(linear('#34302e') * (0.9 + 0.3 * wobble(p, 16, 1)), linear('#8a6a48'), 0.35 * step(0.255, 0.29, math.hypot(p[1], p[2])))
    things = [wire(rim, 0.058, rubber, 0.2, 14, True)]
    things.append(wire([(0, y * 0.78, z * 0.78) for _, y, z in rim], 0.022, worn(GOLD, 1), 0.7, 8, True))
    for i in range(22):
        a = i / 22 * TAU
        lug = slab((0.105, 0.020, 0.026), (0, 0, 0), rubber, 0.15, 0.006, turn=0.45 * (1 if i % 2 else -1))
        lug.data.transform(Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, r + 0.055, 0)))
        things.append(lug)
    for i in range(10):
        a = i / 10 * TAU
        things.append(wire([(0.030 * (1 if i % 2 else -1), math.sin(a) * 0.03, math.cos(a) * 0.03), (0, math.sin(a) * 0.175, math.cos(a) * 0.175)], 0.007, STEEL, 0.8, 6))
    things += place([lathe([(0.001, -0.075), (0.030, -0.075), (0.045, -0.04), (0.045, 0.04), (0.030, 0.075), (0.001, 0.075)], 16, worn(RED, 2), 0.8)], turn=(0, 0, math.pi / 2))
    return things


def old_body():
    """The churn, from the fork to the neck. Its foot is the ground."""
    churn = [(0.001, 0.555), (0.175, 0.555), (0.215, 0.565), (0.222, 0.585), (0.214, 0.605), (0.226, 0.640), (0.238, 0.74), (0.238, 0.86), (0.228, 0.935), (0.200, 0.995), (0.155, 1.035), (0.132, 1.055), (0.128, 1.075), (0.146, 1.085), (0.146, 1.105), (0.001, 1.105)]
    things = [lathe(churn, 40, rusty('#b4bcbe', 0.52, 0.61, 1), 0.75)]
    for y, r in ((0.655, 0.232), (0.905, 0.236)):
        things.append(wire([(math.cos(k / 40 * TAU) * r, y, math.sin(k / 40 * TAU) * r) for k in range(40)], 0.0125, worn('#8c9698', 3), 0.75, 7, True))
    # A painted heart plate on the chest, with a pressure gauge and a small bulb.
    chest = lambda x, y, d=0.0: (x, y, math.sqrt(max(0, 0.240 ** 2 - x * x)) + d)
    rows = []
    for d, grow in ((-0.02, 1.0), (0.010, 1.0), (0.016, 0.94), (0.016, 0.05)):
        row = []
        for k in range(40):
            a = k / 40 * TAU
            c, s = math.cos(a), math.sin(a)
            q = (abs(c) ** 4 + abs(s) ** 4) ** -0.25
            row.append(chest(c * q * 0.150 * grow, 0.785 + s * q * 0.098 * grow, d))
        rows.append(row)
    things.append(finish(make('plate', *loft(rows)), worn(TEAL, 2), 0.7))
    for x in (-0.128, 0.128):
        for y in (0.707, 0.863):
            things.append(bolt(chest(x, y, 0.016), 0.010, (x * 3, 0, 1)))
    gauge = [lathe([(0.001, 0.0), (0.066, 0.0), (0.070, 0.016), (0.066, 0.026), (0.058, 0.026), (0.056, 0.018), (0.001, 0.018)], 28, lambda p, n: linear(CREAM) if math.hypot(p[0], p[2]) < 0.0575 else linear(GOLD) * (0.9 + 0.2 * wobble(p, 30, 1)), 0.8)]
    for i in range(7):
        a = -2.3 + i * 0.767
        gauge.append(slab((0.005, 0.003, 0.012), (math.sin(a) * 0.045, 0.0195, -math.cos(a) * 0.045), RED if i > 4 else DARK, 0.4, 0, turn=-a))
    gauge.append(wire([(0.004, 0.022, 0.010), (-0.016, 0.022, -0.036)], [0.005, 0.0025], RED, 0.6, 6))
    gauge.append(ball((0, 0.022, 0), 0.008, DARK, 0.6, 10))
    things += place(gauge, (-0.050, 0.795, 0.246), (math.pi / 2, -0.21, 0))
    for i, tone in enumerate(('#ffd23f', '#e9563a')):
        at = chest(0.075, 0.823 - i * 0.052, 0.018)
        things += place([lathe([(0.001, 0), (0.021, 0), (0.021, 0.010), (0.016, 0.012), (0.014, 0.020), (0.001, 0.026)], 14, lambda p, n, tone=tone: linear(tone) if math.hypot(p[0], p[2]) < 0.017 else linear(STEEL), 0.9)], at, (math.pi / 2, 0.32, 0))
    # A patch, bolted on where the churn once leaked.
    patch = [[(math.cos(a) * r, y, math.sin(a) * r) for a, y in ((0.10, 0.60), (0.42, 0.59), (0.45, 0.70), (0.08, 0.715))] for r in (0.225, 0.247)]
    things.append(finish(make('patch', *loft(patch)), rusty('#c98a3c', 0.1, 0.2, 4), 0.55))
    for a, y in ((0.13, 0.617), (0.39, 0.609), (0.41, 0.684), (0.12, 0.698)):
        things.append(bolt((math.cos(a) * 0.247, y, math.sin(a) * 0.247), 0.008, (math.cos(a), 0, math.sin(a))))
    # The fork that holds the wheel, with a spring down the middle.
    for s in (-1, 1):
        things.append(wire([(s * 0.10, 0.60, 0), (s * 0.115, 0.50, 0), (s * 0.115, 0.36, 0), (s * 0.108, 0.215, 0)], [0.030, 0.026, 0.022, 0.026], worn(RED, 3 + s), 0.75, 10))
        things.append(bolt((s * 0.125, 0.235, 0), 0.028, (s, 0, 0), GOLD))
        # Shoulders: a cog each side.
        cog = gear(0.060, 0.030, 11, worn(GOLD, 5), 0.8)
        things += place([cog], (s * 0.246, 0.945, 0), (0, math.pi / 2, 0))
        things.append(wire([(s * 0.17, 0.945, 0), (s * 0.275, 0.945, 0)], 0.022, DARK, 0.6, 10))
    things.append(wire([(math.cos(k / 7 * TAU) * 0.055, 0.525 + k * 0.0011, math.sin(k / 7 * TAU) * 0.055) for k in range(43)], 0.010, STEEL, 0.8, 6))
    things.append(slab((0.25, 0.035, 0.09), (0, 0.548, 0), worn(RED, 6), 0.7, 0.012, cuts=(4, 1, 1)))
    # The apple crate on its back.
    y0, z0 = 0.70, -0.38
    for i in range(3):
        y = y0 + 0.045 + i * 0.085
        for z in (-0.145, 0.145):
            things.append(slab((0.44, 0.070, 0.016), (0, y, z0 + z), grained('#c08a52', i + (z > 0) * 4), 0.25, 0.005, cuts=(5, 1, 1), grain=0.6))
        for s in (-1, 1):
            things.append(slab((0.016, 0.070, 0.29), (s * 0.212, y, z0), grained('#b57f48', i + 8, 2), 0.25, 0.005, cuts=(1, 1, 3), grain=0.6))
    things.append(slab((0.42, 0.016, 0.29), (0, y0, z0), grained('#a8703f', 2), 0.2, 0.004, cuts=(5, 1, 3), grain=0.6))
    things += [slab((0.030, 0.27, 0.030), (s * 0.195, y0 + 0.13, z0 + z), grained('#94602f', 3, 1), 0.25, 0.006, cuts=(1, 3, 1), grain=0.5) for s in (-1, 1) for z in (-0.125, 0.125)]
    # Leather straps to the churn, and an exhaust that puffs.
    for s in (-1, 1):
        things.append(wire([(s * 0.13, 0.93, z0 + 0.15), (s * 0.125, 0.985, -0.17), (s * 0.12, 1.005, -0.05), (s * 0.13, 0.975, 0.12), (s * 0.14, 0.90, 0.195)], 0.012, '#6b3a24', 0.35, 6))
    things.append(wire([(0.14, 0.99, -0.13), (0.17, 1.06, -0.18), (0.175, 1.18, -0.19), (0.175, 1.27, -0.19)], [0.022, 0.024, 0.020, 0.026], rusty('#8f8a84', 1.0, 1.05, 7), 0.6, 12))
    return things


def old_head():
    """An enamel lunch box with lamps for eyes. The neck is the origin."""
    box = lambda p, n: worn(CREAM, 1)(p, n)
    shell = brick((0, 0.215, 0.0), (0.225, 0.150, 0.155), 0.075)
    things = [finish(surface('head', shell, (-0.28, 0.02, -0.21), (0.28, 0.41, 0.21), 0.014, 4200), box, 0.85)]
    # A red band where the lid closes.
    band = [((abs(c) ** 5 + abs(s) ** 5) ** -0.2, c, s) for c, s in ((math.cos(k / 56 * TAU), math.sin(k / 56 * TAU)) for k in range(56))]
    things.append(wire([(c * q * 0.226, 0.322, s * q * 0.156) for q, c, s in band], 0.0095, worn(RED, 2), 0.85, 7, True))
    # The face: lamp rims, a brow over each, rosy cheeks and a slot for a smile.
    for s in (-1, 1):
        rim = [lathe([(0.001, -0.02), (0.070, -0.02), (0.086, 0.010), (0.090, 0.040), (0.082, 0.050), (0.074, 0.044), (0.070, 0.024), (0.001, 0.018)], 30, lambda p, n: linear('#2a2422') if math.hypot(p[0], p[2]) < 0.071 else linear(STEEL) * (0.95 + 0.2 * wobble(p, 20, 3)), 0.9)]
        things += place(rim, (s * 0.105, 0.225, 0.150), (math.pi / 2, 0, 0))
        hood = []
        for d, q in ((0.030, 0.088), (0.034, 0.099), (0.082, 0.101), (0.082, 0.092)):
            hood.append([(s * 0.105 + math.cos(a) * q, 0.225 + math.sin(a) * q, 0.150 + d) for a in np.linspace(0.42, math.pi - 0.42, 13)])
        lid = hood + hood[:1]
        faces = [(i * 13 + k, i * 13 + k + 1, (i + 1) * 13 + k + 1, (i + 1) * 13 + k) for i in range(4) for k in range(12)]
        things.append(finish(make('hood', [p for row in lid for p in row], faces + [(0, 13, 26, 39), (12, 25, 38, 51)]), worn(RED, 7 + s), 0.85))
        # Cheeks and ears: a bolt through a rubber washer.
        things += place([lathe([(0.001, 0), (0.021, 0), (0.017, 0.004), (0.001, 0.006)], 18, '#ee8f78', 0.5)], (s * 0.172, 0.130, 0.148), (math.pi / 2, s * 0.25, 0))
        ear = [lathe([(0.001, 0), (0.062, 0), (0.066, 0.018), (0.054, 0.030), (0.040, 0.030), (0.036, 0.046), (0.022, 0.056), (0.001, 0.058)], 22, lambda p, n: linear(TEAL) if p[1] < 0.031 else linear(GOLD), 0.8)]
        things += place(ear, (s * 0.222, 0.215, 0), (0, 0, -s * math.pi / 2))
    smile = [(x, 0.098 + 2.6 * x * x, 0.157) for x in np.linspace(-0.066, 0.066, 11)]
    things.append(wire(smile, [0.004] + [0.0085] * 9 + [0.004], '#4a2a26', 0.3, 7))
    # A whisk for an aerial, and a neck like a bellows.
    things.append(wire([(0.222 + 0.030, 0.235, 0), (0.262, 0.33, -0.004), (0.258, 0.42, -0.01)], 0.006, STEEL, 0.85, 6))
    for i in range(5):
        a = i / 5 * math.pi
        loop = [(0.258 + math.cos(a) * math.sin(t) * 0.036, 0.42 + 0.058 * (1 - math.cos(t)), -0.01 + math.sin(a) * math.sin(t) * 0.036) for t in np.linspace(0, TAU, 18)[:-1]]
        things.append(wire(loop, 0.0028, STEEL, 0.9, 4, True))
    things.append(lathe([(0.062, -0.030)] + [(0.062 + 0.014 * (i % 2), -0.030 + i * 0.013) for i in range(1, 9)] + [(0.05, 0.085)], 22, '#3a3432', 0.3))
    return things


def old_hat():
    """Grandpa's straw hat, which it found on a nail and will not give back."""
    straw = lambda p, n: mix(linear('#c8922f'), linear('#f2cf74'), 0.5 + 0.5 * math.sin(math.hypot(p[0], p[2] * 1.15) * 230 + 4 * p[1] * 60)) * (0.88 + 0.22 * wobble(p, 40, 2))
    bend = lambda p: np.array([p[0] * 1.0, p[1] + 0.35 * p[0] ** 2 - 0.28 * p[2] ** 2 + 0.010 * wobble(p, 7, 3), p[2]])
    hat = [(0.001, 0.120), (0.060, 0.122), (0.100, 0.108), (0.122, 0.070), (0.130, 0.010), (0.150, 0.000), (0.220, -0.002), (0.262, 0.004), (0.264, -0.006), (0.220, -0.014), (0.140, -0.014), (0.001, -0.010)]
    things = [lathe(hat, 44, straw, 0.25, grain=0.8, bend=bend)]
    things.append(wire([bend(np.array((math.cos(k / 36 * TAU) * 0.131, 0.020, math.sin(k / 36 * TAU) * 0.131))) for k in range(36)], 0.012, worn(RED, 1), 0.4, 6, True))
    things.append(blade(0.13, 0.05, (0.125, 0.025, 0.03), -0.4, 0.9, 0.7, 0.3, 7, 4, 0.5, seed=2))
    return things


def old_arm():
    """The right arm hanging from the shoulder: a drain hose with a three-fingered hand."""
    things = [hose([(0, 0, 0), (0.035, -0.10, 0.005), (0.045, -0.22, 0.02), (0.030, -0.335, 0.055)], 0.030, '#6d6a66', 14, 1)]
    things.append(ball((0, 0, 0), 0.046, worn(RED, 1), 0.8, 16))
    wrist = [lathe([(0.001, 0.02), (0.040, 0.02), (0.046, 0.0), (0.050, -0.045), (0.042, -0.060), (0.001, -0.062)], 20, worn(TEAL, 3), 0.8)]
    for i in range(3):
        a = i / 3 * TAU + math.pi / 2
        c, s = math.cos(a), math.sin(a)
        wrist.append(wire([(c * 0.026, -0.052, s * 0.026), (c * 0.062, -0.085, s * 0.062), (c * 0.058, -0.125, s * 0.058), (c * 0.022, -0.158, s * 0.022)], [0.015, 0.016, 0.015, 0.011], worn(GOLD, i), 0.8, 9))
        wrist.append(ball((c * 0.024, -0.158, s * 0.024), 0.0175, '#c0392b', 0.4, 10))
        wrist.append(ball((c * 0.062, -0.086, s * 0.062), 0.0185, STEEL, 0.9, 10))
    things += place(wrist, (0.030, -0.345, 0.057), (-0.25, 0, 0))
    return things


# ---- What the factory makes of it later: the same friend, made for it ----

SHELL, GLASS, SKY = '#fbf4e4', '#17202c', '#2fb8c4'


def smooth_shell(p, n):
    return linear(SHELL) * (0.97 + 0.03 * wobble(p, 3, 1))


def rounds(rows, color, gloss=1.0, sides=48, power=2.0):
    """Closed rings, one above another: (half width, half depth, height, and how far forward)."""
    rings = []
    for x, z, y, *ahead in rows:
        ring = []
        for k in range(sides):
            c, s = math.cos(k / sides * TAU), math.sin(k / sides * TAU)
            q = (abs(c) ** power + abs(s) ** power) ** (-1 / power)
            ring.append((c * q * x, y, s * q * z + (ahead[0] if ahead else 0)))
        rings.append(ring)
    return finish(make('rounds', *loft(rings)), color, gloss)


def bulge(low, high, r, y0, y1, count=9, lip=0.007):
    """Rows of an egg's skin between two heights, with rounded lips at both ends."""
    skin = lambda y: r * math.sqrt(max(0.0, 1 - ((y - 0.80) / (0.30 if y > 0.80 else 0.37)) ** 2))
    rows = [(skin(y0) - lip * 2, low)] if low is not None else []
    rows += [(skin(y0) - lip * 0.3, y0 + lip * 0.2)] if low is not None else []
    rows += [(skin(y), y) for y in np.linspace(y0 + (lip if low is not None else 0), y1 - (lip if high is not None else 0), count)]
    rows += [(skin(y1) - lip * 0.3, y1 - lip * 0.2), (skin(y1) - lip * 2, high)] if high is not None else []
    return [(max(q, 0.001), q * 0.88 if q > 0.001 else 0.001, y) for q, y in rows]


def new_body():
    """An egg of a body that floats. Its foot is the ground."""
    things = [rounds(bulge(0.468, 0.640, 0.232, 0.470, 0.640, 7), SKY), rounds(bulge(0.645, 0.930, 0.232, 0.647, 0.930, 13), smooth_shell), rounds(bulge(0.935, 1.075, 0.232, 0.937, 1.072, 8), smooth_shell)]
    things.append(rounds([(q, q * 0.88, y) for q, y in ((0.10, 0.46), (0.178, 0.60), (0.207, 0.66), (0.207, 0.90), (0.183, 0.95), (0.08, 1.06))], '#39454f', 0.6, 30))
    # A round window on the chest, like the old gauge.
    disk = [lathe([(0.001, -0.03), (0.082, -0.03), (0.086, 0.002), (0.080, 0.014), (0.070, 0.014), (0.067, 0.004)], 44, worn(GOLD, 1), 1.0), lathe([(0.067, 0.000), (0.055, 0.008), (0.030, 0.013), (0.001, 0.015)], 36, GLASS, 1.0)]
    things += place(disk, (0, 0.80, 0.199), (math.pi / 2, 0, 0))
    for s in (-1, 1):
        things += place([lathe([(0.001, -0.02), (0.050, -0.02), (0.056, 0.006), (0.050, 0.020), (0.040, 0.022), (0.034, 0.012), (0.001, 0.012)], 28, worn(GOLD, 2), 1.0)], (s * 0.212, 0.905, 0), (0, 0, -s * (math.pi / 2 - 0.35)))
    things.append(lathe([(0.001, 0.480), (0.074, 0.475), (0.092, 0.452), (0.082, 0.428), (0.058, 0.420), (0.001, 0.420)], 34, '#39454f', 0.8))
    # A smooth bin on its back, held by two struts.
    at = -0.345
    things.append(rounds([(0.150, 0.080, 0.700, at), (0.180, 0.108, 0.706, at), (0.196, 0.122, 0.730, at), (0.205, 0.130, 0.80, at), (0.211, 0.135, 0.915, at)], '#efe7d6', 1.0, 48, 5))
    things.append(rounds([(0.211, 0.135, 0.915, at), (0.222, 0.146, 0.920, at), (0.226, 0.150, 0.940, at), (0.220, 0.144, 0.958, at), (0.200, 0.124, 0.960, at), (0.192, 0.116, 0.945, at), (0.182, 0.108, 0.74, at), (0.120, 0.06, 0.73, at)], SKY, 1.0, 48, 5))
    things += [wire([(s * 0.09, 0.84, -0.15), (s * 0.09, 0.85, -0.23)], 0.030, '#39454f', 0.7, 14) for s in (-1, 1)]
    return things


def new_head():
    """A smooth helmet with a dark glass face. A sprout grows on top."""
    wide, tall, deep, y = 0.245, 0.190, 0.200, 0.215

    def slice_(t, grow=1.0):  # t: 0 at the very front, pi at the back
        return math.sin(t) * grow, math.cos(t) * deep * grow
    around = 60
    face = 0.98  # where the shell gives way to glass

    def turned(rows, color, gloss=1.0):
        rings = [[(math.cos(k / around * TAU) * q * wide, y + math.sin(k / around * TAU) * q * tall, z) for k in range(around)] for q, z in rows]
        return finish(make('turned', *loft(rings)), color, gloss)
    shell = [(slice_(face)[0] - 0.045, slice_(face)[1] - 0.012), (slice_(face)[0] - 0.012, slice_(face)[1] + 0.004)] + [slice_(t) for t in np.linspace(face + 0.05, math.pi - 0.001, 26)]
    things = [turned(shell, smooth_shell)]
    rim = slice_(face)
    things.append(wire([(math.cos(k / 60 * TAU) * (rim[0] - 0.030) * wide, y + math.sin(k / 60 * TAU) * (rim[0] - 0.030) * tall, rim[1] + 0.002) for k in range(60)], 0.0085, worn(GOLD, 4), 1.0, 9, True))
    things.append(turned([(0.001, 0.178), (0.15, 0.1765), (0.30, 0.171), (0.45, 0.160), (0.60, 0.143), (0.72, 0.124), (0.80, 0.106)], GLASS))
    for s in (-1, 1):
        ear = [lathe([(0.001, 0), (0.060, 0), (0.068, 0.014), (0.060, 0.030), (0.046, 0.036), (0.040, 0.026)], 30, worn(GOLD, 3), 1.0), lathe([(0.040, 0.024), (0.026, 0.032), (0.001, 0.036)], 24, SKY, 1.0)]
        things += place(ear, (s * 0.230, y, -0.01), (0, 0, -s * math.pi / 2))
    things.append(lathe([(0.068, -0.045), (0.074, 0.0), (0.095, 0.045), (0.001, 0.06)], 26, '#39454f', 0.7))
    things.append(lathe([(0.001, 0.385), (0.044, 0.392), (0.046, 0.402), (0.034, 0.412), (0.001, 0.414)], 22, SKY, 1.0))
    things.append(wire([(0, 0.400, 0), (0.004, 0.44, -0.002), (0.0, 0.485, 0.004)], [0.012, 0.009, 0.008], '#7fb23c', 0.5, 8))
    for a, size in ((0.35, 0.150), (3.5, 0.125)):
        things.append(blade(size, 0.082, (0, 0.478, 0.002), a, 0.95, 0.9, 0.35, 9, 5, 0.5, tones=('#4f9a2c', '#86cc44', '#c0ec78'), gloss=0.6, seed=int(a)))
    return things


def new_arm():
    """Two smooth pieces that hang in the air, and a mitten."""
    things = [ball((0.012, -0.02, 0), 0.048, '#39454f', 0.8, 18), ball((0.047, -0.198, 0.016), 0.034, '#39454f', 0.8, 14)]
    upper = [lathe([(0.001, -0.180), (0.030, -0.176), (0.044, -0.160), (0.047, -0.12), (0.044, -0.06), (0.032, -0.030), (0.001, -0.026)], 26, smooth_shell, 1.0)]
    things += place(upper, (0.016, 0, 0), (-0.06, 0, 0.14))
    fore = [lathe([(0.001, 0.0), (0.036, -0.004), (0.050, -0.022), (0.056, -0.07), (0.060, -0.112)], 28, smooth_shell, 1.0),
            lathe([(0.060, -0.112), (0.067, -0.116), (0.070, -0.140), (0.064, -0.158), (0.040, -0.166), (0.001, -0.166)], 28, SKY, 1.0)]
    for x, z, a in ((-0.045, 0.012, -0.10), (0.0, 0.036, 0.0), (0.045, 0.012, 0.10), (0.0, -0.038, 0.0)):
        fore.append(wire([(x * 0.8, -0.150, z * 0.8), (x, -0.190, z), (x * 0.95, -0.225, z * 0.9), (x * 0.6, -0.250, z * 0.5)], [0.019, 0.0195, 0.018, 0.012], '#39454f', 0.8, 10))
        fore.append(ball((x * 0.6, -0.250, z * 0.5), 0.0125, '#39454f', 0.8, 10))
    things += place(fore, (0.049, -0.212, 0.018), (-0.30, 0, -0.04))
    return things


def new_ring():
    """The ring it hovers on, turning about y."""
    things = [lathe([(0.105, -0.018), (0.150, -0.022), (0.170, -0.006), (0.170, 0.008), (0.150, 0.020), (0.105, 0.016), (0.098, 0.0), (0.105, -0.018)], 44, worn(GOLD, 2), 1.0)]
    things += [place([lathe([(0.001, 0), (0.016, 0), (0.014, 0.008), (0.001, 0.010)], 12, SKY, 1.0)], (math.cos(a) * 0.135, 0.017, math.sin(a) * 0.135))[0] for a in (i / 6 * TAU for i in range(6))]
    return things


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    save('robot-wheel', old_wheel, 0.06)
    save('robot-body', old_body, 0.16)
    save('robot-head', old_head, 0.10)
    save('robot-hat', old_hat, 0.08)
    save('robot-arm', old_arm, 0.06)
    save('pod-body', new_body, 0.16)
    save('pod-head', new_head, 0.10, None, 0.7)
    save('pod-arm', new_arm, 0.06)
    save('pod-ring', new_ring, 0.05)
