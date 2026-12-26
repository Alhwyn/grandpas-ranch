"""What every model script here shares: shaping, colouring, shading and saving.

Needs Python 3.13 with `pip install bpy scikit-image`. Everything is in the game's own
space: metres, y up.
"""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise
from skimage.measure import marching_cubes

TAU = math.tau
mix = lambda a, b, t: a * (1 - t) + b * t
step = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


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


def write(folder, name, things, far=None):
    """Saves plain vertex data, which the game reads without a model loader (src/art.js).

    `far` also saves `<name>-far`, with that share of the triangles, for things some way off."""
    bpy.ops.object.select_all(action='DESELECT')
    for thing in things:
        thing.select_set(True)
    bpy.context.view_layer.objects.active = things[0]
    if len(things) > 1:
        bpy.ops.object.join()
    whole = bpy.context.view_layer.objects.active
    save(folder, name, whole.data)
    if far:
        modify(whole, 'DECIMATE', ratio=far)
        save(folder, name + '-far', whole.data)
    bpy.ops.object.delete()


def save(folder, name, mesh):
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


# ---- Pieces ----

both = lambda make_one: [make_one(-1), make_one(1)]


def finish(thing, color, gloss=0.2, grain=0.0, thin=0.0):
    paint(thing, color if callable(color) else (lambda p, n, c=linear(color): c))
    paint_skin(thing, gloss, grain, thin)
    return thing


def ball(at, r, color, gloss=0.5, sides=16, squash=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=sides, ring_count=max(6, sides // 2), radius=1)
    thing = bpy.context.object
    for v in thing.data.vertices:
        v.co = Vector((v.co.x * r * squash[0] + at[0], v.co.z * r * squash[1] + at[1], -v.co.y * r * squash[2] + at[2]))
    return finish(thing, color, gloss)


def lathe(profile, sides, color, gloss, at=(0, 0, 0), grain=0.0, bend=None):
    rings = []
    for r, y in profile:
        ring = [(math.cos(k / sides * TAU) * r, y, math.sin(k / sides * TAU) * r) for k in range(sides)]
        if bend:
            ring = [bend(np.array(p)) for p in ring]
        rings.append([tuple(np.array(p) + at) for p in ring])
    return finish(make('lathe', *loft(rings)), color, gloss, grain)


def wire(points, r, color, gloss, sides=7, closed=False):
    pts = [np.array(p, float) for p in points]
    n = len(pts)
    rings = []
    for i, p in enumerate(pts):
        a, b = (pts[(i - 1) % n], pts[(i + 1) % n]) if closed else (pts[max(i - 1, 0)], pts[min(i + 1, n - 1)])
        along = (b - a) / (np.linalg.norm(b - a) + 1e-9)
        u = np.cross(along, (0.1, 0.25, 0.96)); u /= np.linalg.norm(u) + 1e-9
        w = np.cross(along, u)
        rr = r[i] if not np.isscalar(r) else r
        rings.append([tuple(p + (u * math.cos(k / sides * TAU) + w * math.sin(k / sides * TAU)) * rr) for k in range(sides)])
    if closed:
        rings.append(rings[0])
    return finish(make('wire', *loft(rings, not closed)), color, gloss)


def slab(size, at, color, gloss, soft_edge=0.01, turn=0.0, cuts=(1, 1, 1), grain=0.0, tilt=0.0, segments=2):
    """A board with softened edges, cut finely enough to be shaded."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    thing = bpy.context.object
    for v in thing.data.vertices:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if soft_edge:
        modify(thing, 'BEVEL', width=min(soft_edge, min(size) * 0.45), segments=segments, limit_method='NONE')
    for axis, count in enumerate(cuts):
        for i in range(1, count):
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            normal = [0, 0, 0]; normal[axis] = 1
            where = [0, 0, 0]; where[axis] = (i / count - 0.5) * size[axis]
            bpy.ops.mesh.bisect(plane_co=where, plane_no=normal)
            bpy.ops.object.mode_set(mode='OBJECT')
    finish(thing, color, gloss, grain)
    spin = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Y') @ Matrix.Rotation(tilt, 4, 'X')
    thing.data.transform(spin)
    return thing
