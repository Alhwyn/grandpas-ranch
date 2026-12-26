"""Renders the pieces the interface is made of, as real things in the same sunlight: python gui.py <folder>
Boards, paper, seed packets, tags. The page stretches the middles and keeps the corners (border-image in src/style.css).
Name some after `--` to make only those. Needs ffmpeg for the .webp files."""
import math
import os
import random
import subprocess
import sys

import bpy

OUT = sys.argv[1]
ONLY = sys.argv[3:]
TAU = math.tau


def srgb(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v] + [1]


def material(name, dark, light, scale=(1, 1, 1), size=3.0, bump=0.25, gloss=0.55, fine=0.0, metal=0.0, warp=1.2):
    """Two colours mixed by a stretched noise, which also gives the relief."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    at = n.new('ShaderNodeTexCoord')
    fit = n.new('ShaderNodeMapping')
    fit.inputs['Scale'].default_value = scale
    fit.inputs['Location'].default_value = (random.random() * 9, random.random() * 9, 0)
    noise = n.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = size
    noise.inputs['Detail'].default_value = 7
    noise.inputs['Distortion'].default_value = warp
    ramp = n.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.32, 0.68
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = srgb(dark), srgb(light)
    rise = n.new('ShaderNodeBump')
    rise.inputs['Strength'].default_value = bump
    rise.inputs['Distance'].default_value = 0.05
    skin = n['Principled BSDF']
    skin.inputs['Roughness'].default_value = gloss
    skin.inputs['Metallic'].default_value = metal
    l.new(at.outputs['Object'], fit.inputs['Vector'])
    l.new(fit.outputs['Vector'], noise.inputs['Vector'])
    l.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    l.new(ramp.outputs['Color'], skin.inputs['Base Color'])
    l.new(noise.outputs['Fac'], rise.inputs['Height'])
    l.new(rise.outputs['Normal'], skin.inputs['Normal'])
    return m


wood = lambda dark='#7a4a26', light='#c08a50': material('wood', dark, light, (0.55, 7, 1), 1.7, 0.5, 0.6)
paper = lambda dark='#f0dcae', light='#fff3d4': material('paper', dark, light, (1, 1, 1), 1.6, 0.12, 0.9)


def plate(points, z, thick, soft, mat, cuts=3):
    """A flat piece cut along `points`, with its front `z + thick` up and rounded edges."""
    mesh = bpy.data.meshes.new('plate')
    n = len(points)
    mesh.from_pydata([(x, y, z) for x, y in points] + [(x, y, z + thick) for x, y in points], [], [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    thing = bpy.data.objects.new('plate', mesh)
    bpy.context.collection.objects.link(thing)
    mesh.materials.append(mat)
    b = thing.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method = soft, cuts, 'ANGLE'
    b.angle_limit = 0.9
    return thing


def edge(x0, y0, x1, y1, r=0.1, rough=0.0, step=0.07, seed=1):
    """The outline of a board or sheet: round corners, and as uneven as `rough`."""
    rng = random.Random(seed)
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        pts += [(cx + math.cos(math.radians(a0 + k * 15)) * r, cy + math.sin(math.radians(a0 + k * 15)) * r) for k in range(7)]
    out = []
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]
        n = max(1, int(math.dist(a, b) / step)) if rough else 1
        for k in range(n):
            t = k / n
            w = rough if n > 1 else 0
            out.append((a[0] + (b[0] - a[0]) * t + rng.uniform(-w, w), a[1] + (b[1] - a[1]) * t + rng.uniform(-w, w)))
    return out


def knob(x, y, z, r, mat, flat=0.5):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=14, radius=r, location=(x, y, z))
    thing = bpy.context.object
    thing.scale.z = flat
    bpy.ops.object.shade_smooth()
    thing.data.materials.append(mat)


def cord(points, r, mat, closed=False):
    curve = bpy.data.curves.new('cord', 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', r, 4
    line = curve.splines.new('NURBS' if not closed else 'POLY')
    line.points.add(len(points) - 1)
    for p, q in zip(line.points, points):
        p.co = (*q, 1)
    line.use_cyclic_u = closed
    if not closed:
        line.use_endpoint_u = True
    thing = bpy.data.objects.new('cord', curve)
    bpy.context.collection.objects.link(thing)
    curve.materials.append(mat)


def rope(points, r, mat):
    """Two strands round each other."""
    for s in (0, math.pi):
        cord([(x + math.cos(i * 0.9 + s) * r * 0.55, y, z + math.sin(i * 0.9 + s) * r * 0.55) for i, (x, y, z) in enumerate(points)], r * 0.62, mat)


iron = lambda: material('iron', '#4b4247', '#8d8689', size=6, gloss=0.35, metal=0.7)
hemp = lambda: material('hemp', '#b58b4e', '#f0d79c', (1, 9, 1), 3, 0.6, 0.9)


def planks(w, h, rows, r=0.09, tones=(('#80502a', '#c99258'), ('#754824', '#bd854b'), ('#87562f', '#d09a60')), nails=True, inset=0.17):
    each = h / rows
    for k in range(rows):
        y0 = -h / 2 + k * each
        end = random.Random(k * 7 + rows).uniform(-0.05, 0.05)
        plate(edge(-w / 2 + 0.04 + end, y0 + 0.012, w / 2 - 0.04 + end * 0.6, y0 + each - 0.012, r, 0.008, 0.16, k + 3), 0, 0.12, 0.035, wood(*tones[k % len(tones)]))
        if nails:
            for x in (-1, 1):
                knob(x * (w / 2 - inset), y0 + each / 2, 0.13, 0.042, iron())


def sign():
    planks(6, 1.7, 2)


def plank():
    planks(3.4, 0.8, 1, 0.12, nails=True, inset=0.15)


def button():
    plate(edge(-2.5, -0.62, 2.5, 0.62, 0.2, 0.006, 0.2), 0, 0.10, 0.03, wood())
    plate(edge(-2.42, -0.54, 2.42, 0.54, 0.16, 0.012, 0.09, 5), 0.02, 0.12, 0.03, material('red', '#a9301f', '#d9543a', (0.5, 5, 1), 2.2, 0.35, 0.45))


def tag():
    """Kraft card with a corner cut off at each side of the hole."""
    pts = [(-1.55, -0.16), (-1.32, -0.42), (1.52, -0.42), (1.56, -0.38), (1.56, 0.38), (1.52, 0.42), (-1.32, 0.42), (-1.55, 0.16)]
    plate(pts, 0, 0.035, 0.012, paper('#dcb878', '#f3d9a2'))
    cord([(-1.30 + math.cos(a * TAU / 24) * 0.085, math.sin(a * TAU / 24) * 0.085, 0.045) for a in range(24)], 0.030, material('ring', '#a8382a', '#cf5a42', size=4), True)
    knob(-1.30, 0, 0.034, 0.07, material('gap', '#4a2f1c', '#5a3a22'), 0.08)


def sheet():
    plate(edge(-3.4, -3.4, 3.4, 3.4, 0.06, 0.022, 0.06, 4), 0, 0.03, 0.012, paper())


def note():
    plate(edge(-1.9, -0.75, 1.9, 0.75, 0.05, 0.016, 0.06, 8), 0, 0.03, 0.012, paper('#f1ddb0', '#fff4d8'))
    knob(-1.62, 0.47, 0.13, 0.115, material('pin', '#b52c1e', '#e2533c', size=1, gloss=0.2), 0.8)
    knob(-1.62, 0.47, 0.05, 0.07, iron(), 0.6)


def packet(dark='#a8382a', light='#d05a40', fold=('#8e2c20', '#b84a34')):
    kraft = paper('#ecd4a0', '#fdeec8')
    plate(edge(-0.8, -0.98, 0.8, 0.98, 0.05, 0.004, 0.2), 0, 0.09, 0.04, kraft, 5)
    # The crimped top, folded over.
    lip = [(-0.82, 0.70)] + [(x / 10 - 0.82, 0.70 - 0.018 * (x % 2)) for x in range(1, 16)] + [(0.82, 0.70), (0.82, 1.0), (-0.82, 1.0)]
    plate(lip, 0.085, 0.03, 0.01, material('band', dark, light, (1, 1, 1), 2, 0.1, 0.7))
    for x in range(-7, 8):
        plate([(x * 0.105 - 0.012, 0.75), (x * 0.105 + 0.012, 0.75), (x * 0.105 + 0.012, 0.965), (x * 0.105 - 0.012, 0.965)], 0.11, 0.012, 0.004, material('crimp', *fold))


def frame():
    """A board with a raised rim, that the big pages lie on."""
    plate(edge(-4.3, -3.5, 4.3, 3.5, 0.22, 0.0), 0, 0.06, 0.02, wood('#5d361c', '#8a5a33'))
    tones = ('#7a4a26', '#c48d54')
    for s in (-1, 1):
        plate(edge(-4.4, s * 3.36 - 0.24, 4.4, s * 3.36 + 0.24, 0.12, 0.008, 0.2, 5 + s), 0.04, 0.17, 0.05, wood(*tones))
    for s in (-1, 1):
        m = material('post', *tones, (7, 0.55, 1), 1.7, 0.5, 0.6)
        plate(edge(s * 4.16 - 0.24, -3.14, s * 4.16 + 0.24, 3.14, 0.06, 0.008, 0.2, 9 + s), 0.03, 0.16, 0.045, m)
        for y in (-3.36, 3.36):
            knob(s * 4.16, y, 0.22, 0.075, iron())
    plate(edge(-3.86, -3.06, 3.86, 3.06, 0.04, 0.012, 0.07, 6), 0.05, 0.025, 0.01, paper('#f3e0b4', '#fff5da'))


def cover():
    """An open book: red leather, brass corners, and the pages on top."""
    red = material('leather', '#7d2016', '#b83f2b', size=5, bump=0.35, gloss=0.55, warp=2.5)
    plate(edge(-4.4, -3.6, 4.4, 3.6, 0.2), 0, 0.10, 0.04, red)
    brass = material('brass', '#b07a26', '#f0c863', size=2, bump=0.08, gloss=0.3, metal=0.5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            corner = [(4.44, 3.64), (3.55, 3.64), (3.62, 3.42), (4.22, 2.82), (4.44, 2.75)]
            corner = [(x * sx, y * sy) for x, y in corner]
            plate(corner if sx * sy > 0 else corner[::-1], 0.03, 0.10, 0.03, brass)
    for k in range(3):
        plate(edge(-4.10 + k * 0.03, -3.30 + k * 0.03, 4.10 - k * 0.03, 3.30 - k * 0.03, 0.04, 0.006, 0.08, 6 + k), 0.09 + k * 0.02, 0.02, 0.006, paper('#ecd6a2', '#fbecc6') if k < 2 else paper('#f3e0b4', '#fff5da'))


def cap():
    """A wooden block with a letter burnt into it by the page."""
    plate(edge(-0.62, -0.68, 0.62, 0.60, 0.17), 0, 0.14, 0.06, wood('#6b3f20', '#94602f'))
    plate(edge(-0.56, -0.50, 0.56, 0.56, 0.15), 0.08, 0.16, 0.07, wood('#c99a5e', '#f3d39a'), 6)


def disk():
    """A slice of a log, for thumbs."""
    ring = lambda r, w, s: [(math.cos(a / 60 * TAU) * (r + w * math.sin(a / 60 * TAU * 5 + s) + w * 0.6 * math.sin(a / 60 * TAU * 11 + s * 2)), math.sin(a / 60 * TAU) * (r + w * math.sin(a / 60 * TAU * 5 + s) + w * 0.6 * math.sin(a / 60 * TAU * 11 + s * 2))) for a in range(60)]
    plate(ring(0.98, 0.014, 1), 0, 0.16, 0.05, material('bark', '#4d2f1c', '#8a5a35', (1, 1, 1), 6, 0.9, 0.8))
    plate(ring(0.88, 0.012, 1), 0.04, 0.15, 0.03, wood('#dcae70', '#f6dcaa'))
    for k, r in enumerate((0.70, 0.52, 0.34, 0.17)):
        cord([(x, y, 0.185) for x, y in ring(r, 0.012, k)], 0.013, material('year', '#b98448', '#cf9c5e'), True)


def ropes():
    """What a sign hangs from."""
    m = hemp()
    rope([(0, y / 10, 0) for y in range(-14, 15)], 0.085, m)


def groove():
    """A trough that fills up."""
    plate(edge(-2.6, -0.24, 2.6, 0.24, 0.22), 0, 0.10, 0.05, wood('#5a351c', '#87572f'))
    plate(edge(-2.52, -0.15, 2.52, 0.15, 0.145), 0.075, 0.03, 0.004, wood('#2f1a10', '#4a2c1a'))


def coin():
    gold = material('gold', '#e39a22', '#ffd766', size=1.2, bump=0.05, gloss=0.3, metal=0.35)
    circle = lambda r, n=72: [(math.cos(a / n * TAU) * r, math.sin(a / n * TAU) * r) for a in range(n)]
    plate(circle(0.95), 0, 0.16, 0.05, gold)
    cord([(x, y, 0.17) for x, y in circle(0.80)], 0.055, gold, True)
    # A carrot, stamped in the middle.
    root = [(-0.27, 0.16), (-0.18, 0.27), (0, 0.30), (0.18, 0.27), (0.27, 0.16), (0.20, -0.12), (0.10, -0.38), (0, -0.58), (-0.10, -0.38), (-0.20, -0.12)]
    plate(root, 0.12, 0.13, 0.05, gold)
    for a, long in ((-0.55, 0.26), (0, 0.33), (0.55, 0.26)):
        cord([(0, 0.27, 0.2), (math.sin(a) * long * 0.6, 0.27 + long * 0.5, 0.21), (math.sin(a) * long, 0.27 + math.cos(a) * long, 0.19)], 0.06, gold)


def compass():
    """Grandpa's compass, without its needle. It has no letters, because the needle points at the job and not north."""
    brass = material('brass', '#a86a1c', '#f0bd55', size=1.6, bump=0.08, gloss=0.28, metal=0.55)
    circle = lambda r, n=80: [(math.cos(a / n * TAU) * r, math.sin(a / n * TAU) * r) for a in range(n)]
    plate(circle(0.95), 0, 0.14, 0.05, brass)
    plate(circle(0.78), 0.10, 0.05, 0.01, paper('#f0dcae', '#fff6dc'))
    cord([(x, y, 0.17) for x, y in circle(0.85)], 0.085, brass, True)
    ink = material('ink', '#6b3a24', '#8a4f30', size=4, bump=0.05, gloss=0.8)
    for k in range(24):
        a, long = k / 24 * TAU, 0.13 if k % 6 == 0 else 0.06
        cord([(math.cos(a) * 0.72, math.sin(a) * 0.72, 0.155), (math.cos(a) * (0.72 - long), math.sin(a) * (0.72 - long), 0.155)], 0.022 if k % 6 == 0 else 0.012, ink)
    # A star in the middle, half light and half dark.
    for size, turn, dark, light in ((0.34, TAU / 8, '#c9a262', '#d9b777'), (0.52, 0, '#5f8f9a', '#a9cdd0')):
        for k in range(4):
            a = turn + k * TAU / 4
            tip = (math.cos(a) * size, math.sin(a) * size)
            for side, tone in ((1, dark), (-1, light)):
                b = a + side * TAU / 8
                points = [(0, 0), tip, (math.cos(b) * 0.13, math.sin(b) * 0.13)]
                plate(points if side == 1 else points[::-1], 0.150, 0.012, 0.002, material('star', tone, tone, bump=0, gloss=0.8))


def needle():
    """Red end first."""
    red, white = material('red', '#b02a1c', '#e5503a', size=2, bump=0.05, gloss=0.3), material('white', '#e4d8c0', '#fffaf0', size=2, bump=0.05, gloss=0.3)
    plate([(-0.17, 0), (0.17, 0), (0, 0.70)], 0, 0.07, 0.03, red)
    plate([(0.13, 0), (-0.13, 0), (0, -0.50)], 0, 0.07, 0.03, white)
    knob(0, 0, 0.08, 0.10, material('brass', '#a86a1c', '#f0bd55', size=1.6, bump=0.05, gloss=0.25, metal=0.6), 0.6)


def letter():
    white, shade = paper('#f3e2ba', '#fff8e4'), paper('#e3cb95', '#f0dcae')
    plate(edge(-0.95, -0.62, 0.95, 0.62, 0.05), 0, 0.06, 0.02, white)
    plate([(-0.90, 0.60), (0, -0.10), (0.90, 0.60)], 0.055, 0.03, 0.012, shade)
    wax = material('wax', '#a02418', '#d8432e', size=2, bump=0.15, gloss=0.25)
    plate([(math.cos(a / 40 * TAU) * (0.215 + 0.014 * math.sin(a / 40 * TAU * 5)), -0.05 + math.sin(a / 40 * TAU) * (0.215 + 0.014 * math.sin(a / 40 * TAU * 5))) for a in range(40)], 0.08, 0.07, 0.03, wax)
    cord([(math.cos(a / 24 * TAU) * 0.12, -0.05 + math.sin(a / 24 * TAU) * 0.12, 0.155) for a in range(24)], 0.02, wax, True)


def almanac():
    """The catalogue, shut."""
    plate(edge(-0.70, -0.90, 0.76, 0.86, 0.05), 0, 0.10, 0.02, paper('#e8d3a0', '#fff3d4'))
    red = material('cover', '#97291c', '#cf4c35', size=2.4, bump=0.2, gloss=0.6)
    plate(edge(-0.76, -0.86, 0.72, 0.90, 0.07), 0.09, 0.05, 0.025, red)
    plate(edge(-0.80, -0.87, -0.52, 0.91, 0.05), 0.10, 0.09, 0.04, material('spine', '#6d1c13', '#97301f', size=3))
    plate(edge(-0.36, -0.42, 0.56, 0.52, 0.06), 0.13, 0.02, 0.008, paper())
    orange, green = material('o', '#e0701c', '#ff9a3a', size=2), material('g', '#4c7f2a', '#7eb544', size=2)
    plate([(-0.06, 0.12), (0.04, 0.19), (0.16, 0.19), (0.26, 0.12), (0.20, -0.10), (0.10, -0.33), (0.00, -0.10)], 0.145, 0.06, 0.03, orange)
    for a in (-0.5, 0, 0.5):
        cord([(0.10, 0.17, 0.17), (0.10 + math.sin(a) * 0.12, 0.30, 0.19), (0.10 + math.sin(a) * 0.24, 0.17 + math.cos(a) * 0.27, 0.17)], 0.035, green)


def rest():
    for s in (-1, 1):
        plate(edge(s * 0.34 - 0.17, -0.62, s * 0.34 + 0.17, 0.62, 0.10, 0.004, 0.2, 3 + s), 0, 0.16, 0.05, material('stick', '#5d351b', '#94602f', (7, 0.55, 1), 1.7, 0.5, 0.6))


def awning():
    """Two stripes of cloth that repeat sideways."""
    for k, m in ((-1, material('r', '#b8321f', '#d6472f', (5, 1, 1), 2, 0.08, 0.8)), (0, material('w', '#f3e2ba', '#fff6de', (5, 1, 1), 2, 0.08, 0.8)), (1, material('r', '#b8321f', '#d6472f', (5, 1, 1), 2, 0.08, 0.8)), (-2, material('w', '#f3e2ba', '#fff6de', (5, 1, 1), 2, 0.08, 0.8))):
        x = k * 0.6
        lap = [(x + 0.3 + math.cos(a / 16 * math.pi) * 0.295, -0.18 - math.sin(a / 16 * math.pi) * 0.27) for a in range(17)]
        plate([(x + 0.005, 0.6), *reversed(lap), (x + 0.595, 0.6)], 0, 0.06, 0.03, m)
    cord([(-1.4, -0.15, 0.05), (0, -0.15, 0.05), (1.4, -0.15, 0.05)], 0.018, material('seam', '#7e2115', '#9a3322'))


# What: how, wide, high (in hundreds of dots).
PIECES = {'sign': (sign, 6.2, 1.9), 'plank': (plank, 3.5, 0.9), 'button': (button, 5.2, 1.44), 'tag': (tag, 3.3, 1.0), 'sheet': (sheet, 7, 7), 'note': (note, 4, 1.7), 'packet': (packet, 1.8, 2.16), 'packet-green': (lambda: packet('#4c7f2a', '#7eb544', ('#3c6820', '#649a36')), 1.8, 2.16), 'frame': (frame, 9, 7.4), 'cover': (cover, 9, 7.4), 'cap': (cap, 1.4, 1.44), 'disk': (disk, 2.1, 2.1), 'rope': (ropes, 0.3, 2.4), 'groove': (groove, 5.4, 0.6),
          'coin': (coin, 2, 2), 'compass': (compass, 2, 2), 'needle': (needle, 2, 2), 'letter': (letter, 2, 1.4), 'almanac': (almanac, 1.8, 1.96), 'rest': (rest, 1.3, 1.44), 'awning': (awning, 1.2, 1.0)}


for name, (build, wide, high) in PIECES.items():
    if ONLY and name not in ONLY:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(name)
    build()
    scene = bpy.context.scene
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    camera.data.type, camera.data.ortho_scale = 'ORTHO', max(wide, high)
    camera.location.z = 10
    scene.collection.objects.link(camera)
    scene.camera = camera
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle, sun.data.color = 3.1, 0.12, (1, 0.93, 0.80)
    sun.rotation_euler = (-0.72, -0.52, 0)
    scene.collection.objects.link(sun)
    world = scene.world = bpy.data.worlds.new('sky')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.78, 0.86, 1, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    r = scene.render
    r.engine, r.film_transparent = 'CYCLES', True
    scene.cycles.samples, scene.cycles.device = 40, 'CPU'
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'Standard'
    r.resolution_x, r.resolution_y = round(wide * 100), round(high * 100)
    r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
    r.filepath = f'/tmp/gui-{name}.png'
    bpy.ops.render.render(write_still=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', r.filepath, '-c:v', 'libwebp', '-quality', '88', os.path.join(OUT, f'{name}.webp')], check=True)
    print('made', name)
