"""How an animal is built: one body blended from strokes, each belonging to a bone, so it bends
without seams, with fur that is combed, coloured and as long as it should be in every place.

An animal faces +z and stands on y 0. The game reads the result in src/beast.js.
"""
import json
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

from kit import TAU, ball, finish, linear, loft, make, mix, modify, paint, paint_skin, shade, soft, step, surface, wobble

BYTE = lambda v: np.round(np.clip(v, 0, 1) * 255).astype(np.uint8).tobytes()
SIGNED = lambda v: np.round(np.clip(v, -1, 1) * 127).astype(np.int8).tobytes()


class Beast:
    """`bones`: name to (parent, place it turns about). `limbs`: (bone, field) that make the body."""

    def __init__(self, name, bones):
        self.name, self.bones, self.order = name, bones, list(bones)
        self.things = []  # (object, weights, fur, comb)

    def body(self, limbs, low, high, cell, faces, color, fur, comb, blend=0.02, bend=0.012, carve=(), gloss=0.12, grain=0.4, thin=0.12, lumps=None, skin=None):
        """The skin. `fur` gives metres for each bone, or a function of (point, normal, that length)."""
        def field(p):
            out = None
            for _, d in limbs:
                out = d(p) if out is None else soft(out, d(p), blend)
            for d, k in carve:
                out = -soft(-out, d(p), k)
            return out - lumps(p) if lumps else out
        self.field = field
        thing = surface(self.name, field, low, high, cell, faces)
        modify(thing, 'SMOOTH', factor=0.35, iterations=2)
        at, normal = self.points(thing)
        near = np.stack([d(at) for _, d in limbs], 1)
        pull = np.exp(-(near - near.min(1, keepdims=True)) / bend)
        weights = np.zeros((len(at), len(self.order)))
        for k, (bone, _) in enumerate(limbs):
            weights[:, self.order.index(bone)] += pull[:, k]
        weights = self.even(thing, weights / weights.sum(1, keepdims=True), 4)
        long = weights @ np.array([fur['length'].get(b, fur['length']['*']) for b in self.order])
        if 'at' in fur:
            long = np.array([fur['at'](p, n, l) for p, n, l in zip(at, normal, long)])
        flow = weights @ np.array([comb.get(b, comb['*']) for b in self.order], float)
        flow -= normal * (flow * normal).sum(1, keepdims=True)
        flow /= np.maximum(np.linalg.norm(flow, axis=1, keepdims=True), 1e-6)
        paint(thing, color)
        paint_skin(thing, gloss, grain, thin, skin)
        self.things.append([thing, weights, long, flow])
        return thing

    @staticmethod
    def points(thing):
        at, normal = np.empty(len(thing.data.vertices) * 3), np.empty(len(thing.data.vertices) * 3)
        thing.data.vertices.foreach_get('co', at)
        thing.data.vertices.foreach_get('normal', normal)
        return at.reshape(-1, 3), normal.reshape(-1, 3)

    @staticmethod
    def even(thing, values, times):
        ends = np.empty(len(thing.data.edges) * 2, int)
        thing.data.edges.foreach_get('vertices', ends)
        a, b = ends.reshape(-1, 2).T
        for _ in range(times):
            total, count = values.copy(), np.ones(len(values))
            for i, j in ((a, b), (b, a)):
                np.add.at(total, i, values[j])
                np.add.at(count, i, 1)
            values = total / count[:, None]
        return values

    def add(self, bone, *things, fur=0.0, flow=(0, 0, -1)):
        """Something that moves with one bone, or with several if `bone` is a function of the point."""
        for thing in things:
            at, normal = self.points(thing)
            weights = np.zeros((len(at), len(self.order)))
            if bone is None:  # rides on the body beneath it
                body = self.things[0]
                under, _ = self.points(body[0])
                weights = np.array([body[1][np.argmin(((under - p) ** 2).sum(1))] for p in at])
            elif callable(bone):
                for i, p in enumerate(at):
                    for name, w in bone(p).items():
                        weights[i, self.order.index(name)] = w
            else:
                weights[:, self.order.index(bone)] = 1
            comb = np.array(flow, float) - normal * (normal @ np.array(flow, float))[:, None]
            comb /= np.maximum(np.linalg.norm(comb, axis=1, keepdims=True), 1e-6)
            long = np.array([fur(p, n) for p, n in zip(at, normal)]) if callable(fur) else np.full(len(at), fur)
            self.things.append([thing, weights, long, comb])

    def around(self, middle, axis, off, count=36):
        """A closed line round the body, `off` metres above the skin, for a collar or a scarf."""
        axis = np.array(axis, float) / np.linalg.norm(axis)
        side = np.array((1.0, 0, 0))
        up = np.cross(axis, side)
        line = []
        for a in np.linspace(0, TAU, count + 1)[:-1]:
            out = side * math.sin(a) - up * math.cos(a)
            reach = np.linspace(0, 0.4, 400)
            inside = np.nonzero(self.field(np.array(middle) + out * reach[:, None]) < 0)[0]
            line.append(np.array(middle) + out * (reach[inside[-1]] + off))
        return line

    def eye(self, side, at, r, look, iris, lid, rim='#2a1814', pupil=0.62, open_top=0.42, open_low=0.72, wide=1.0, lid_fur=0.0035, slant=0.12, slot=None):
        """A dark glossy eye set in its lids. The upper lid has its own bone, `lidL` or `lidR`."""
        at, look = np.array(at, float), np.array(look, float) / np.linalg.norm(look)
        turn = Vector((0, 0, 1)).rotation_difference(Vector(look)).to_matrix().to_4x4()
        # Rings run round the look, close together where the colours change.
        edges = [0.03, 0.18, 0.34, pupil - 0.03, pupil + 0.01, pupil + 0.16, 1.02, 1.12, 1.20, 1.35, 1.55]
        rings = [[(math.cos(k / 26 * TAU) * math.sin(a) * r, math.sin(k / 26 * TAU) * math.sin(a) * r, math.cos(a) * r) for k in range(26)] for a in edges]
        globe = make('eye', *loft(rings))
        dark, bright = linear(iris) * 0.35, linear(iris)

        def color(p, n):
            q = p / r
            a = math.acos(max(-1, min(1, q[2])))
            if slot is None: black = a < pupil - 0.01
            elif slot > 0: black = abs(q[0]) < slot * (1 - (q[1] / 0.72) ** 2)  # a cat's
            else: black = abs(q[1]) < -slot and abs(q[0]) < 0.60 and q[2] > 0  # a goat's lies flat
            if black: return linear('#070506')
            if a < 1.07:
                glow = step(0.5, -0.7, q[1]) * 0.9 + 0.22
                streak = 0.85 + 0.3 * abs(math.sin(math.atan2(q[1], q[0]) * 9))
                return mix(dark, bright, glow) * streak
            if a < 1.16: return linear('#0b0707')
            return linear('#1a1210')
        finish(globe, color, 1.0)
        shine = [ball((0.36 * r, 0.44 * r, 0.80 * r), r * 0.155, '#ffffff', 1.0, 10, (1, 1, 0.5)), ball((-0.34 * r, -0.42 * r, 0.83 * r), r * 0.07, '#b9c4d6', 1.0, 8, (1, 1, 0.4))]
        # The game turns the upper lid about this line to close it.
        name = 'lidR' if side < 0 else 'lidL'
        self.bones[name] = (self.bones[name][0], tuple(at))
        across = np.cross((0, 1, 0), look)
        self.lids = {**getattr(self, 'lids', {}), name: [round(float(v), 4) for v in across / np.linalg.norm(across)]}
        lids = []
        for top, cut in ((True, open_top), (False, open_low)):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=r * 1.09)
            cap = bpy.context.object
            cap.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
            # The upper lid is half a ball tipped back, so it has something to close with.
            tip = math.asin(min(0.98, cut)) if top else 0
            facing = Vector((side * slant, math.cos(tip), -math.sin(tip))).normalized() if top else Vector((-side * slant * 0.5, -1, 0.16)).normalized()
            start = r * (0 if top else cut)
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.bisect(plane_co=facing * start, plane_no=facing, clear_inner=True)
            bpy.ops.object.mode_set(mode='OBJECT')
            modify(cap, 'SOLIDIFY', thickness=r * 0.07, offset=-1)
            finish(cap, lambda p, n, f=np.array(facing), c=start: mix(linear(rim), linear(lid), step(c + r * 0.06, c + r * 0.20, p @ f)), 0.35, 0.2)
            ends = [step(start + r * 0.05, start + r * 0.25, np.array(v.co) @ np.array(facing)) for v in cap.data.vertices]
            lids.append((cap, ends))
        place = Matrix.Translation(at) @ turn @ Matrix.Scale(wide, 4, Vector((1, 0, 0)))
        for thing in (globe, *shine, lids[0][0], lids[1][0]):
            thing.data.transform(place)
            thing.data.update()
        self.add('head', globe, *shine)
        for bone, (cap, ends) in zip(('lidR' if side < 0 else 'lidL', 'head'), lids):
            self.add(bone, cap)
            self.things[-1][2] = np.array(ends) * lid_fur

    def save(self, folder, floor=0.0, far=900, reach=0.12, strength=0.9):
        things = [t[0] for t in self.things]
        for thing in things:
            for p in thing.data.polygons:
                p.use_smooth = True
        shade(things, reach, floor, strength)
        # Furry pieces first, so the game can draw fur on those alone.
        self.things.sort(key=lambda t: t[2].max() <= 0)
        self.write(folder, self.name)
        for t in self.things:
            thing, weights, long, comb = t
            faces = len(thing.data.polygons)
            ratio = far / sum(len(x[0].data.polygons) for x in self.things) if thing is not self.things[0][0] else 0
            # From afar the fur is only a slightly fuller body.
            at, normal = self.points(thing)
            full = at + (normal * 0.55 + comb * 0.3) * long[:, None]
            thing.data.vertices.foreach_set('co', full.reshape(-1))
            groups = [thing.vertex_groups.new(name=b) for b in self.order]
            for i, row in enumerate(weights):
                for k in np.nonzero(row > 0.004)[0]:
                    groups[k].add([i], float(row[k]), 'REPLACE')
            modify(thing, 'DECIMATE', ratio=min(1, (far * 0.72 / faces) if t is self.things[0] else 0.16 if faces > 60 else 0.24 if len(self.things) > 40 else 1))
            weights = np.zeros((len(thing.data.vertices), len(self.order)))
            for v in thing.data.vertices:
                for g in v.groups:
                    weights[v.index, g.group] = g.weight
            t[1:] = [weights / np.maximum(weights.sum(1, keepdims=True), 1e-6), np.zeros(len(weights)), np.zeros((len(weights), 3))]
        self.write(folder, self.name + '-far')
        for t in self.things:
            bpy.data.objects.remove(t[0])

    def write(self, folder, name):
        parts = {k: [] for k in ('at', 'normal', 'color', 'skin', 'index', 'weights', 'long', 'comb')}
        count, furry = 0, 0
        for thing, weights, long, comb in self.things:
            mesh = thing.data
            mesh.calc_loop_triangles()
            n = len(mesh.vertices)
            at, normal = self.points(thing)
            color, skin = np.empty(n * 4, np.float32), np.empty(n * 4, np.float32)
            mesh.color_attributes['Color'].data.foreach_get('color', color)
            mesh.color_attributes['Skin'].data.foreach_get('color', skin)
            index = np.empty(len(mesh.loop_triangles) * 3, np.int32)
            mesh.loop_triangles.foreach_get('vertices', index)
            for k, v in zip(parts, (at, normal, color.reshape(-1, 4)[:, :3], skin.reshape(-1, 4)[:, :3], index + count, weights, long, comb)):
                parts[k].append(v)
            count += n
            if long.max() > 0:
                furry += len(index)
        whole = {k: np.concatenate(v) for k, v in parts.items()}
        scale, longest = float(np.abs(whole['at']).max()), max(1e-4, float(whole['long'].max()))
        four = np.argsort(-whole['weights'], 1)[:, :4]
        share = np.take_along_axis(whole['weights'], four, 1)
        share /= share.sum(1, keepdims=True)
        assert count < 65536
        about = {'furry': furry, 'lids': getattr(self, 'lids', {}), 'longest': longest, 'bones': [[b, self.order.index(p) if p else -1, *[round(float(v), 4) for v in at]] for b, (p, at) in self.bones.items()]}
        with open(f'{folder}/beast-{name}.bin', 'wb') as f:
            f.write(np.array([count, len(whole['index'])], np.uint32).tobytes())
            f.write(np.array([scale], np.float32).tobytes())
            f.write(np.round(whole['at'] / scale * 32767).astype(np.int16).tobytes())
            f.write(whole['index'].astype(np.uint16).tobytes())
            f.write(SIGNED(whole['normal']))
            f.write(BYTE(np.clip(whole['color'], 0, 1) ** (1 / 2.2)))
            f.write(BYTE(whole['skin']))
            f.write(BYTE(whole['long'] / longest))
            f.write(SIGNED(whole['comb']))
            f.write(four.astype(np.uint8).tobytes())
            f.write(BYTE(share))
            f.write(json.dumps(about).encode())
        print(name, count, 'points', len(whole['index']) // 3, 'triangles', furry // 3, 'with fur')
