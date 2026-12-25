"""Makes light versions of finished models, for when they are seen from further off: python lighter.py <folder>

Reads each `<name>.bin` that the other scripts wrote and saves `<name>-far.bin` (or `-tiny`) beside it.
Run it again after changing one of the models below. Name some after `--` to make only those.
"""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import modify, save

OUT = sys.argv[1]
ONLY = sys.argv[3:]
FAR = {'soil': 0.10, 'cart': 0.12, 'table': 0.10, 'tractor': 0.18, 'wheel-back': 0.10, 'wheel-front': 0.12, 'reel': 0.25, 'desk': 0.12,
       'robot-wheel': 0.10, 'robot-body': 0.10, 'robot-head': 0.12, 'robot-hat': 0.25, 'robot-arm': 0.12,
       'pod-body': 0.06, 'pod-head': 0.08, 'pod-arm': 0.10, 'pod-ring': 0.15,
       'stand': 0.10, 'stand-till': 0.12, 'stand-sides': 0.25, 'stand-kiosk': 0.25, 'stand-hall': 0.20,
       'barn': 0.16, 'barn-doors': 0.35, 'barn-inside': 0.08, 'barn-patches': 0.15, 'barn-workshop': 0.09, 'barn-factory': 0.30, 'barn-kettle': 0.2, 'barn-gear': 0.12,
       'pinch-body': 0.09, 'pinch-cold': 0.15, 'pinch-warm': 0.15, 'pinch-hat': 0.2, 'pinch-leg': 0.15, 'pinch-arm': 0.15}
# What grows on the neighbors' farms, never seen from nearer than a road's width.
TINY = {name: 0.30 for crop in ('strawberry', 'corn', 'pumpkin', 'watermelon', 'sunflower') for name in (f'{crop}-plant-far', 'pumpkin-far' if crop == 'pumpkin' else f'{crop}-small-far')}


def load(name):
    data = open(f'{OUT}/{name}.bin', 'rb').read()
    count, corners = np.frombuffer(data, np.uint32, 2)
    scale = float(np.frombuffer(data, np.float32, 1, 8)[0])
    at = 12
    place = np.frombuffer(data, np.int16, count * 3, at).reshape(-1, 3) / 32767 * scale
    at += count * 6
    index = np.frombuffer(data, np.uint16, corners, at).reshape(-1, 3)
    at += corners * 2 + count * 3
    color = (np.frombuffer(data, np.uint8, count * 3, at).reshape(-1, 3) / 255) ** 2.2
    skin = np.frombuffer(data, np.uint8, count * 3, at + count * 3).reshape(-1, 3) / 255
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(place.tolist(), [], index.tolist())
    for title, values in (('Color', color), ('Skin', skin)):
        layer = mesh.color_attributes.new(title, 'FLOAT_COLOR', 'POINT')
        layer.data.foreach_set('color', np.hstack([values, np.ones((count, 1))]).astype(np.float32).ravel())
    for p in mesh.polygons:
        p.use_smooth = True
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(thing)
    return thing


for names, end in ((FAR, '-far'), (TINY, '')):
    for name, ratio in names.items():
        if ONLY and name not in ONLY:
            continue
        thing = load(name)
        modify(thing, 'DECIMATE', ratio=ratio)
        save(OUT, name + end if end else name.removesuffix('-far') + '-tiny', thing.data)
        bpy.data.objects.remove(thing)
