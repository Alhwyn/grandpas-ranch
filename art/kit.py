"""What every model script here shares: shaping, colouring, shading and saving.

Needs Python 3.13 with `pip install bpy scikit-image`. Everything is in the game's own
space: metres, y up.
"""
import math

import bpy
import numpy as np
from mathutils import Vector, noise
from skimage.measure import marching_cubes


def linear(hex_color):
    v = np.array([int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def wobble(p, scale, seed=0.0):
    return noise.noise(Vector((p[0] * scale + seed, p[1] * scale - seed, p[2] * scale + seed * 2)))


def make(name, verts, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], faces)
    mesh.validate()
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(thing)
    bpy.context.view_layer.objects.active = thing
    bpy.ops.object.select_all(action='DESELECT')
    thing.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return thing


def modify(thing, kind, **settings):
    bpy.context.view_layer.objects.active = thing
    m = thing.modifiers.new(kind, kind)
    for key, value in settings.items():
        setattr(m, key, value)
    bpy.ops.object.modifier_apply(modifier=m.name)


def loft(rings, cap=True):
    n = len(rings[0])
    verts = [p for ring in rings for p in ring]
    faces = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(rings) - 1) for k in range(n)]
    if cap:
        faces += [tuple(range(n)), tuple(range((len(rings) - 1) * n, len(rings) * n))]
    return verts, faces


def paint(thing, color_at):
    """Colours each vertex from its place and normal."""
    mesh = thing.data
    layer = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for v in mesh.vertices:
        c = np.clip(color_at(np.array(v.co), np.array(v.normal)), 0, 1)
        layer.data[v.index].color = (*c, 1)
    for p in mesh.polygons:
        p.use_smooth = True


def shape(thing, move):
    for v in thing.data.vertices:
        v.co = Vector(move(np.array(v.co), np.array(v.normal)))
    thing.data.update()


def paint_skin(thing, gloss=0.3, grain=0.0, thin=0.0, at=None):
    """How the surface takes light: how shiny, how rough to the touch, how much sun comes through."""
    layer = thing.data.color_attributes.new('Skin', 'FLOAT_COLOR', 'POINT')
    for v in thing.data.vertices:
        g = at(np.array(v.co)) if at else (gloss, grain, thin)
        layer.data[v.index].color = (*g, 1)


def shade(things, reach=0.25, floor=None, strength=1.0):
    """Darkens creases and contact points with light bounced in Cycles. All things shade each other."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 64
    scene.render.bake.target = 'VERTEX_COLORS'
    scene.world = scene.world or bpy.data.worlds.new('World')
    scene.world.light_settings.distance = reach
    ground = None
    if floor is not None:
        ground = make('ground', [(-3, floor, -3), (3, floor, -3), (3, floor, 3), (-3, floor, 3)], [(0, 1, 2, 3)])
    for thing in things:
        ao = thing.data.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
        thing.data.color_attributes.active_color = ao
        thing.data.materials.clear()
        thing.data.materials.append(bpy.data.materials.new('bake'))
        bpy.ops.object.select_all(action='DESELECT')
        thing.select_set(True)
        bpy.context.view_layer.objects.active = thing
        bpy.ops.object.bake(type='AO')
        base = thing.data.color_attributes['Color']
        ao = thing.data.color_attributes['AO']
        for a, c in zip(ao.data, base.data):
            k = 1 - strength * (1 - max(0.0, min(1.0, a.color[0])) ** 0.8)
            # Shadows keep the colour of what they fall on, a little deeper and warmer.
            c.color = (c.color[0] * (0.30 + 0.70 * k), c.color[1] * (0.20 + 0.80 * k), c.color[2] * (0.24 + 0.76 * k), 1)
        thing.data.color_attributes.remove(thing.data.color_attributes['AO'])
        thing.data.color_attributes.active_color = thing.data.color_attributes['Color']
    if ground:
        bpy.data.objects.remove(ground)


def write(folder, name, things):
    """Saves plain vertex data, which the game reads without a model loader (src/art.js)."""
    bpy.ops.object.select_all(action='DESELECT')
    for thing in things:
        thing.select_set(True)
    bpy.context.view_layer.objects.active = things[0]
    if len(things) > 1:
        bpy.ops.object.join()
    mesh = bpy.context.view_layer.objects.active.data
    mesh.calc_loop_triangles()
    count = len(mesh.vertices)
    position = np.empty(count * 3, np.float32)
    mesh.vertices.foreach_get('co', position)
    normal = np.empty(count * 3, np.float32)
    mesh.vertices.foreach_get('normal', normal)
    color, skin = np.empty(count * 4, np.float32), np.empty(count * 4, np.float32)
    mesh.color_attributes['Color'].data.foreach_get('color', color)
    mesh.color_attributes['Skin'].data.foreach_get('color', skin)
    index = np.empty(len(mesh.loop_triangles) * 3, np.int32)
    mesh.loop_triangles.foreach_get('vertices', index)
    assert count < 65536
    scale = float(np.abs(position).max())  # everything fits in a box this far each way
    byte = lambda v: np.round(np.clip(v.reshape(-1, 4)[:, :3], 0, 1) * 255).astype(np.uint8).tobytes()
    with open(f'{folder}/{name}.bin', 'wb') as f:
        f.write(np.array([count, len(index)], np.uint32).tobytes())
        f.write(np.array([scale], np.float32).tobytes())
        f.write(np.round(position / scale * 32767).astype(np.int16).tobytes())
        f.write(index.astype(np.uint16).tobytes())
        f.write(np.round(normal * 127).astype(np.int8).tobytes())
        f.write(byte(np.clip(color, 0, 1) ** (1 / 2.2)))
        f.write(byte(skin))
    print(name, count, 'points', len(index) // 3, 'triangles')
    bpy.ops.object.delete()


# ---- Strokes in a distance field ----

def egg(at, r):
    at, r = np.array(at, float), np.array(r, float)

    def d(p):
        q = p - at
        k0 = np.linalg.norm(q / r, axis=-1)
        k1 = np.linalg.norm(q / (r * r), axis=-1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    return d


def stroke(points, radii):
    """A rounded stroke through points, thick or thin along the way."""
    pts = [np.array(p, float) for p in points]
    rad = [radii] * len(pts) if np.isscalar(radii) else list(radii)

    def d(p):
        best = None
        for a, b, ra, rb in zip(pts, pts[1:], rad, rad[1:]):
            ab = b - a
            t = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
            one = np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
            best = one if best is None else soft(best, one, 0.006)
        return best
    return d


def soft(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def blend(k, *shapes):
    def d(p):
        out = shapes[0](p)
        for s in shapes[1:]:
            out = soft(out, s(p), k)
        return out
    return d


def carve(k, a, b):
    return lambda p: -soft(-a(p), b(p), k)


def surface(name, field, low, high, cell, faces):
    """Turns a distance field into a clean, light mesh."""
    axes = [np.arange(l, h + cell, cell) for l, h in zip(low, high)]
    p = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
    verts, tris, _, _ = marching_cubes(field(p), 0, spacing=(cell,) * 3)
    thing = make(name, verts + np.array(low), tris.tolist())
    modify(thing, 'SMOOTH', factor=0.5, iterations=3)
    if len(tris) > faces:
        modify(thing, 'DECIMATE', ratio=faces / len(tris))
    return thing
