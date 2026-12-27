// Animals from art/beast.py: one skin over bones, and real fur up close.
// The fur is the skin drawn again in thin layers, each a little further out and
// showing only the hairs that reach that far.
import * as THREE from 'three';
import { art } from './art.js';
import { skinMaterial } from './models.js';
import { gpu } from './gpu.js';

const LAYERS = [16, 7]; // near, and a few steps away
const NEAR = 3.6, AFAR = 9.5; // metres

export const fur = { reach: 1 }; // less on slower computers, see src/pace.js

// How fine the fur is, in hairs per metre, and what share of the skin it covers.
const FUR = { sheep: { hairs: 210 }, cow: { hairs: 380 }, pig: { hairs: 420, cover: 0.22 }, hen: { hairs: 250 }, duck: { hairs: 270 }, rooster: { hairs: 260 }, horse: { hairs: 420 }, goat: { hairs: 420 }, dog: { hairs: 430 }, cat: { hairs: 640 } };

const furs = new Map();
function furMaterial(longest, { hairs = 470, cover = 1 }) {
  const key = `fur ${longest.toFixed(4)} ${hairs} ${cover}`;
  if (!furs.has(key)) furs.set(key, skinMaterial({
    key,
    kind: { fur: { longest, hairs, cover } },
    patch(shader) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float fur;\nattribute vec3 comb;\nattribute float layer;\nvarying float vHigh;\nvarying float vFur;')
        .replace('vOwn = position;', `vOwn = position;
          vHigh = layer;
          vFur = fur;
          // Hairs start upright and lean over towards their tips.
          transformed += (normalize(normal) * layer * (1.0 - 0.35 * layer) + comb * layer * layer * 0.75) * fur * ${longest.toFixed(5)};`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHigh;\nvarying float vFur;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vFur < 0.004) discard;
          // Bent a little, so that no rows or rings show.
          vec3 at = (vOwn + 0.0035 * sin(vOwn.yzx * 74.0 + 2.0 * sin(vOwn.zxy * 41.0))) * ${hairs.toFixed(1)};
          // Further off, single hairs are finer than a pixel and must not sparkle.
          float blur = smoothstep(0.35, 0.95, min(abs(dFdx(vViewPosition.x)), abs(dFdy(vViewPosition.y))) * ${(hairs * 0.75).toFixed(1)});
          vec3 cell = floor(at);
          float one = hash31(cell), two = hash31(cell + 17.3), three = hash31(cell + 41.7);
          float lock = noise3(vOwn * ${(hairs * 0.13).toFixed(1)});
          float tall = mix((0.55 + 0.45 * one) * (0.62 + 0.55 * lock), 0.45 + 0.25 * lock, blur);
          float thin = 1.0 - vHigh / tall;
          if (${cover < 1 ? `three > ${cover.toFixed(2)} || ` : ''}thin < 0.0 || length(at - cell - vec3(0.35 + 0.3 * one, 0.35 + 0.3 * two, 0.35 + 0.3 * three)) > 0.20 + 0.40 * sqrt(max(thin, 0.0)) + blur * 2.0) discard;
          // Dark between the hairs, bright where the light reaches; no two hairs quite alike.
          float shade = mix(${cover < 1 ? '0.95' : '0.42'}, 1.16, smoothstep(0.0, 0.75, vHigh)) * (0.80 + 0.34 * two) * (0.86 + 0.26 * lock);
          diffuseColor.rgb *= mix(shade, mix(0.78, 1.0, vHigh) * (0.90 + 0.18 * lock), blur);
          vec3 tilt = (vec3(one, two, three) - 0.5) * (1.0 - blur);`)
        .replace('skinClose = 1.0', 'skinClose = 0.0 * 1.0')
        .replace('#include <opaque_fragment>', `
          // Light catches the tips, most of all against the sun.
          outgoingLight += diffuseColor.rgb * pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.0) * vHigh * 0.35;
          #include <opaque_fragment>`)
        .replace('#include <lights_physical_fragment>', 'normal = normalize(normal + tilt * 0.55);\n#include <lights_physical_fragment>');
    },
  }));
  return furs.get(key);
}

const coats = new Map();
function coat(geometry, count) {
  const key = `${geometry.uuid} ${count}`;
  if (!coats.has(key)) {
    const layered = new THREE.InstancedBufferGeometry();
    layered.instanceCount = count;
    layered.setIndex(new THREE.BufferAttribute(geometry.index.array.subarray(0, geometry.userData.furry), 1));
    for (const name of ['position', 'normal', 'color', 'skin', 'fur', 'comb', 'skinIndex', 'skinWeight']) layered.setAttribute(name, geometry.attributes[name]);
    if (gpu) { // it takes eight lists at most, so two of them become one
      const { fur: long, comb } = geometry.attributes;
      layered.deleteAttribute('fur');
      layered.setAttribute('comb', new THREE.BufferAttribute(Int16Array.from({ length: long.count * 4 }, (_, i) => Math.round((i % 4 < 3 ? comb.getComponent(i >> 2, i % 4) : long.getX(i >> 2)) * 32767)), 4, true));
    }
    layered.setAttribute('layer', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => (i + 1) / count), 1));
    coats.set(key, layered);
  }
  return coats.get(key);
}

// A soft dark patch where the animal touches the ground, which the sun's wide shadow is too coarse to show.
function contact(geometry) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const wide = (max.x - min.x) * 2, deep = (max.z - min.z) * 1.7, middle = (max.z + min.z) / 2;
  const size = 64, dark = new Float32Array(size * size), at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const low = at.getY(i) / max.y;
    if (low > 0.34) continue;
    const u = (at.getX(i) / wide + 0.5) * size, v = ((at.getZ(i) - middle) / deep + 0.5) * size, reach = 5 + low * 30;
    for (let y = Math.max(0, Math.floor(v - reach)); y < Math.min(size, v + reach); y++) {
      for (let x = Math.max(0, Math.floor(u - reach)); x < Math.min(size, u + reach); x++) {
        const near = Math.max(0, 1 - Math.hypot(x - u, y - v) / reach);
        dark[y * size + x] = Math.max(dark[y * size + x], near * near * (3 - 2 * near) * 0.75 / (1 + low * 5));
      }
    }
  }
  const map = new THREE.DataTexture(Uint8Array.from({ length: size * size * 4 }, (_, i) => (i % 4 < 3 ? [38, 24, 30][i % 4] : dark[i >> 2] * 255)), size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).scale(1, 1, -1), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  patch.position.set(0, 0.012, middle);
  patch.renderOrder = 1;
  return patch;
}

// Scales, each a small raised plate with a paler edge. They end where the grain does.
const scales = () => skinMaterial({
  key: 'scales',
  kind: { scales: true },
  patch(shader) {
    shader.fragmentShader = shader.fragmentShader.replace(/float grainAt\(vec3 p\) \{[^}]*\}/, `float grainAt(vec3 p) {
      p *= 58.0;
      vec3 i = floor(p), f = fract(p);
      float one = 9.0, two = 9.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
        vec3 o = vec3(x, y, z);
        float d = length(o + 0.25 + 0.5 * vec3(hash31(i + o), hash31(i + o + 9.1), hash31(i + o + 23.7)) - f);
        if (d < one) { two = one; one = d; } else if (d < two) two = d;
      }
      return smoothstep(0.0, 0.22, two - one) * (1.0 - 0.35 * one);
    }`).replace('dFdy(skinHeight)) * 0.0011', 'dFdy(skinHeight)) * 0.0024').replace('* 0.26 *', '* 0.55 *');
  },
});

let bare, armor;
export class Beast extends THREE.LOD {
  constructor(name) {
    super();
    const near = art[`beast-${name}`], far = art[`beast-${name}-far`];
    const { bones, longest, lids } = near.userData;
    this.lids = Object.entries(lids).map(([id, line]) => [id, new THREE.Vector3(...line)]);
    this.bones = {};
    const list = bones.map(([id, parent, ...at]) => {
      const bone = new THREE.Bone();
      const from = parent < 0 ? [0, 0, 0] : bones[parent].slice(2);
      bone.position.set(...at.map((v, k) => v - from[k]));
      bone.rest = bone.position.clone();
      this.bones[id] = bone;
      return bone;
    });
    bones.forEach(([, parent], i) => { if (parent < 0) this.add(list[i]); else list[parent].add(list[i]); });
    this.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(list);
    bare ??= skinMaterial();
    const hide = name === 'dragon' ? armor ??= scales() : bare;
    const dress = (geometry, material, shadow) => {
      const mesh = new THREE.SkinnedMesh(geometry, material);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), 1.1);
      mesh.bind(this.skeleton, new THREE.Matrix4());
      return mesh;
    };
    for (const [i, from] of [0, NEAR].entries()) {
      const both = new THREE.Group();
      both.add(dress(near, hide, true));
      if (near.userData.furry) both.add(dress(coat(near, LAYERS[i]), furMaterial(longest, FUR[name] ?? {}), false));
      this.addLevel(both, from, 0.1);
    }
    this.addLevel(dress(far, bare, true), AFAR, 0.1);
    this.add(this.ground = contact(far));
  }

  update(camera) {
    this.levels[1].distance = NEAR * fur.reach;
    this.levels[2].distance = AFAR * fur.reach;
    super.update(camera);
  }

  // Turns one bone from how it was modeled: x nods, y looks around, z leans.
  turn(id, x = 0, y = 0, z = 0) { this.bones[id]?.rotation.set(x, y, z); }

  // 0 is open, 1 is closed.
  blink(much) { for (const [id, line] of this.lids) this.bones[id].quaternion.setFromAxisAngle(line, much * 1.5); }
}
