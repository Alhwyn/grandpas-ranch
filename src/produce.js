// The eight crops: the plant, what it bears, and one of them picked.
// All of them are built here from soft shapes, like everything else on the ranch.
import * as THREE from 'three';
import { LOOK } from './look.js';
import { part, sculpt, join, cylinder, ball, pill, each, puff, wind } from './models.js';

const { PI, sin, cos, abs } = Math;
const TURN = 2.39996;

// A curved leaf that starts at the origin and reaches along +x.
function blade(length, width, { rise = 0.6, droop = 1, fold = 0.25, rows = 7, notch = 0 } = {}) {
  const points = [];
  const index = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const w = width * Math.sin(PI * Math.min(1, t * 0.9 + 0.1)) ** 0.7 * (1 - notch * (i % 2)) * (t === 1 ? 0 : 1);
    const x = length * t * (1 - 0.12 * t);
    const y = length * (rise * t - droop * t * t * 0.7);
    points.push(x, y + fold * w, -w, x, y, 0, x, y + fold * w, w);
    if (i) for (const k of [0, 1]) { const a = (i - 1) * 3 + k; index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  }
  const count = points.length / 3;
  const g = new THREE.BufferGeometry();
  // Both faces, so a leaf never vanishes from behind.
  g.setAttribute('position', new THREE.Float32BufferAttribute([...points, ...points], 3));
  const back = [];
  for (let i = 0; i < index.length; i += 3) back.push(index[i] + count, index[i + 2] + count, index[i + 1] + count);
  g.setIndex([...index, ...back]);
  g.computeVertexNormals();
  // Lit mostly from above, like the grass.
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) { const v = new THREE.Vector3(n.getX(i) * 0.5, abs(n.getY(i)) * 0.5 + 0.6, n.getZ(i) * 0.5).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
const leaf = (length, width, shape, color, at, turn) => part(blade(length, width, shape), color, { at, turn });

// Leaves on short stems, all round.
const tuft = (n, length, width, shape, color, spread = 0.1) => each(n, (i) => {
  const a = i * TURN;
  const s = 0.75 + (i * 7 % 10) / 28;
  return leaf(length * s, width * s, shape, color, [cos(a) * spread, 0.02, -sin(a) * spread], [0, a, 0]);
});
const stem = (r, h, color = LOOK.leaf, bend = 0) => part(sculpt(new THREE.CylinderGeometry(r * 0.7, r, h, 8, 8).translate(0, h / 2, 0), (p) => { p.x += sin(p.y * 2.2) * bend; }), color);

const vine = (spread) => [
  ...each(9, (i, a) => {
    const d = spread * (0.45 + (i % 3) * 0.24);
    return leaf(0.34, 0.2, { rise: 0.5, droop: 0.9, fold: -0.15, rows: 5 }, LOOK.leaf, [cos(a) * d * 0.7, 0.12 + (i % 3) * 0.05, -sin(a) * d * 0.7], [0, a + (i % 2) * 0.6, 0]);
  }),
  ...each(4, (i, a) => part(new THREE.TorusGeometry(spread * 0.42, 0.018, 5, 14, PI * 0.8), LOOK.sprout, { at: [cos(a) * 0.12, 0.05, sin(a) * 0.12], turn: [PI / 2 - 0.12, 0, a] })),
];

const melon = (r) => sculpt(new THREE.SphereGeometry(r, 32, 20), (p) => { p.x *= 1.32; });
function stripes(g) { // wavy dark bands
  const { position, color } = g.attributes;
  const [dark, light] = ['#27502f', '#8dbb62'].map((c) => new THREE.Color(c));
  const mixed = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const a = Math.atan2(position.getZ(i), position.getY(i));
    const band = sin(a * 8 + sin(position.getX(i) * 18) * 0.7);
    mixed.lerpColors(dark, light, THREE.MathUtils.smoothstep(band, -0.25, 0.35)).toArray(color.array, i * 3);
  }
  return g;
}

// One of each, standing at the origin and about as big as life.
export const items = {
  carrot: join(
    part(sculpt(new THREE.CylinderGeometry(0.075, 0.008, 0.36, 18, 14), (p) => {
      const t = (p.y + 0.18) / 0.36;
      const k = 1 + 0.05 * sin(t * 34) * t + (t > 0.93 ? -0.35 : 0);
      p.x *= k; p.z *= k;
    }), LOOK.carrot, { at: [0, 0.18, 0] }),
    ...each(6, (i) => leaf(0.22, 0.04, { rise: 1.5, droop: 0.9, notch: 0.5, rows: 8 }, LOOK.leaf, [0, 0.35, 0], [0, i * TURN, 0])),
  ),
  strawberry: join(
    part(sculpt(new THREE.SphereGeometry(0.1, 20, 16), (p) => { const k = p.y < 0 ? 1 + p.y * 3.4 : 1; p.x *= k; p.z *= k; p.y *= 1.2; }), LOOK.berry, { at: [0, 0.12, 0] }),
    ...each(26, (i) => {
      const y = 0.85 - i / 26 * 1.6;
      const r = Math.sqrt(Math.max(0, 1 - y * y)) * (y < 0 ? 1 + y * 0.34 : 1) * 0.1;
      return part(ball(0.0065, 0), '#ffe08a', { at: [cos(i * TURN) * r, 0.12 + y * 0.12, sin(i * TURN) * r], scale: [1, 1.7, 1] });
    }),
    ...each(6, (i, a) => leaf(0.1, 0.03, { rise: 0.25, droop: 0.6, rows: 3 }, LOOK.leaf, [0, 0.235, 0], [0, a, 0])),
  ),
  corn: join(
    part(sculpt(new THREE.CylinderGeometry(0.03, 0.062, 0.34, 20, 24), (p) => {
      const a = Math.atan2(p.z, p.x);
      const k = 1 + 0.07 * sin(p.y * 150) + 0.05 * cos(a * 10);
      p.x *= k; p.z *= k;
    }), LOOK.corn, { at: [0, 0.21, 0] }),
    ...each(4, (i, a) => leaf(0.3, 0.075, { rise: 1.5, droop: 0.95, fold: -0.5 }, LOOK.leaf, [0, 0.02, 0], [0, a, 0])),
    part(cylinder(0.03, 0.03, 0.07, 8), LOOK.sprout, { at: [0, 0.03, 0] }),
  ),
  tomato: join(
    part(sculpt(new THREE.SphereGeometry(0.12, 24, 16), (p) => {
      const k = 1 - 0.05 * abs(cos(Math.atan2(p.z, p.x) * 2.5)) ** 4;
      p.x *= k; p.z *= k; p.y *= 0.84;
    }), ['#c22f1d', '#f0573a'], { at: [0, 0.1, 0] }),
    ...each(5, (i, a) => leaf(0.09, 0.02, { rise: 0.3, droop: 0.5, rows: 3 }, LOOK.leaf, [0, 0.195, 0], [0, a, 0])),
    part(cylinder(0.008, 0.012, 0.05, 6), LOOK.leaf, { at: [0, 0.215, 0] }),
  ),
  pumpkin: join(
    part(sculpt(new THREE.SphereGeometry(0.3, 36, 16), (p) => {
      const a = Math.atan2(p.z, p.x);
      const rib = 1 - 0.13 * abs(cos(a * 4)) ** 6;
      const dip = 1 - 0.3 * Math.exp(-((p.x ** 2 + p.z ** 2) / 0.011));
      p.set(p.x * rib * 1.08, p.y * 0.78 * dip, p.z * rib * 1.08);
    }), LOOK.pumpkin, { at: [0, 0.22, 0] }),
    part(sculpt(cylinder(0.022, 0.045, 0.14, 8), (p) => { p.x += (p.y + 0.07) ** 2 * 1.6; }), LOOK.sprout, { at: [0, 0.44, 0] }),
  ),
  sunflower: join(
    part(sculpt(ball(0.17, 3), (p) => { p.y *= p.y > 0 ? 0.32 : 0.45; }), ['#3d2418', '#7a4a28'], { at: [0, 0.05, 0] }),
    ...each(17, (i, a) => leaf(0.24, 0.05, { rise: 0.18, droop: 0.12, rows: 5 }, LOOK.petal, [cos(a) * 0.13, 0.05, -sin(a) * 0.13], [0, a, 0])),
    ...each(17, (i, a) => leaf(0.2, 0.05, { rise: 0.42, droop: 0.2, rows: 5 }, ['#d9831a', '#ffbe35'], [cos(a + 0.18) * 0.12, 0.06, -sin(a + 0.18) * 0.12], [0, a + 0.18, 0])),
    ...each(40, (i) => { const r = 0.15 * Math.sqrt(i / 40); return part(ball(0.011, 0), '#c98a3c', { at: [cos(i * TURN) * r, 0.105 - r * r * 1.4, sin(i * TURN) * r] }); }),
  ),
  watermelon: join(stripes(part(melon(0.26), LOOK.melon, { at: [0, 0.25, 0] })), part(cylinder(0.012, 0.02, 0.09, 6), LOOK.sprout, { at: [0.35, 0.27, 0], turn: [0, 0, -1.2] })),
  cloudberry: join(
    ...each(16, (i) => {
      const y = 0.95 - i / 16 * 1.75;
      const r = Math.sqrt(1 - y * y) * 0.085;
      return part(ball(0.048, 1), LOOK.cloudy, { at: [cos(i * TURN) * r, 0.13 + y * 0.08, sin(i * TURN) * r] });
    }),
    ...each(5, (i, a) => leaf(0.13, 0.035, { rise: 0.1, droop: 0.4, rows: 3 }, ['#5a86a8', '#a9d0dc'], [0, 0.05, 0], [0, a, 0])),
  ),
};

const bear = (item, list) => join(list.map(({ at, turn = [0, 0, 0], s = 1 }) => {
  const g = item.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(s, s, s)));
  return g;
}));
const around = (n, r, y, more = {}) => Array.from({ length: n }, (_, i) => ({ at: [cos(i * TURN) * r, typeof y === 'function' ? y(i) : y, sin(i * TURN) * r], turn: [0, i * 2, 0], ...more }));

// `tall` is where the fruit sits, for the sparkle and the pick.
export const plants = {
  carrot: { plant: join(tuft(13, 0.52, 0.075, { rise: 1.35, droop: 0.95, notch: 0.45, rows: 10 }, LOOK.leaf, 0.03)), fruit: bear(items.carrot, [{ at: [0, -0.23, 0], s: 1.25 }]), tall: 0.35 },
  strawberry: { plant: join(tuft(16, 0.42, 0.15, { rise: 0.95, droop: 0.9, fold: 0.1, rows: 5 }, LOOK.leaf, 0.06)), fruit: bear(items.strawberry, around(7, 0.36, 0.0, { s: 1.15 })), tall: 0.3 },
  corn: { plant: join(stem(0.04, 1.75), each(11, (i) => leaf(0.75 - i * 0.025, 0.085, { rise: 1.0, droop: 1.35 }, LOOK.leaf, [0, 0.2 + i * 0.13, 0], [0, i * TURN, 0])),
    each(6, (i, a) => leaf(0.26, 0.018, { rise: 1.6, droop: 0.9 }, LOOK.gold, [0, 1.72, 0], [0, a, 0]))),
  fruit: bear(items.corn, [{ at: [0.05, 0.85, 0.02], turn: [0, 0, -0.42], s: 1.1 }, { at: [-0.05, 1.05, -0.02], turn: [0, 1, 0.42], s: 1.1 }, { at: [0, 0.65, 0.05], turn: [0.45, 0, 0] }]), tall: 1.1 },
  tomato: { plant: join(part(cylinder(0.022, 0.028, 1.35, 8), LOOK.wood, { at: [0, 0.67, 0] }), stem(0.025, 1.2, LOOK.leaf, 0.05),
    each(26, (i) => leaf(0.4 - i * 0.007, 0.12, { rise: 0.55, droop: 1.0, fold: 0.1, rows: 6, notch: 0.3 }, LOOK.leaf, [0, 0.18 + i * 0.04, 0], [0, i * TURN, 0]))),
  fruit: bear(items.tomato, around(8, 0.26, (i) => 0.24 + i * 0.105)), tall: 0.7 },
  pumpkin: { plant: join(vine(0.78)), fruit: bear(items.pumpkin, [{ at: [0, 0, 0], s: 1.25 }]), tall: 0.5 },
  sunflower: { plant: join(stem(0.045, 1.72, LOOK.leaf, 0.03), each(9, (i) => leaf(0.42, 0.17, { rise: 0.55, droop: 0.9, fold: 0.1 }, LOOK.leaf, [0, 0.2 + i * 0.14, 0], [0, i * TURN, 0]))),
    fruit: bear(items.sunflower, [{ at: [0, 1.72, 0.04], turn: [1.15, 0, 0], s: 1.35 }]), tall: 1.7 },
  watermelon: { plant: join(vine(0.85)), fruit: bear(items.watermelon, [{ at: [0, 0, 0], turn: [0, 0.4, 0], s: 1.3 }]), tall: 0.5 },
  cloudberry: { plant: join(each(3, (k) => tuft(20 - k * 3, 0.62 - k * 0.06, 0.12, { rise: 0.75 + k * 0.5, droop: 1.0, fold: 0.15, rows: 5 }, ['#3f6f86', '#a5cfcb'], 0.05 + k * 0.03).map((g) => g.rotateY(k * 0.7)))),
    fruit: bear(items.cloudberry, around(9, 0.36, (i) => 0.18 + (i % 4) * 0.13, { s: 1.35 })), tall: 0.5 },
};

export const soil = join(
  part(puff(0.62, 3, 2), LOOK.soil, { scale: [1, 0.2, 1] }),
  ...each(5, (i) => part(puff(0.07, 1, i), LOOK.soil, { at: [cos(i * TURN) * 0.5, 0.08, sin(i * TURN) * 0.5] })),
);
export const weed = join(
  tuft(15, 0.95, 0.045, { rise: 1.5, droop: 0.95 }, LOOK.weeds, 0.12),
  each(4, (i) => [stem(0.012, 0.8 + i * 0.09, LOOK.weeds, 0.09), part(ball(0.05, 1), i % 2 ? '#e8d9b8' : '#c9a4dc', { at: [sin((0.8 + i * 0.09) * 2.2) * 0.09, 0.82 + i * 0.09, 0], scale: [1, 1.5, 1] })].map((g) => g.rotateY(i * TURN))),
);

// One material for everything that grows. Each instance carries its luck: 1 is gold, 2 is rainbow.
export function cropMaterial(sway) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float luck;\nvarying float vLuck;\nvarying vec3 vSpot;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLuck = luck;
        vSpot = position + instanceMatrix[3].xyz;
        ${sway ? 'transformed.x += sin(uTime * 1.7 + instanceMatrix[3].x + instanceMatrix[3].z * 0.6) * 0.035 * position.y * position.y;' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLuck;\nvarying vec3 vSpot;\nuniform float uTime;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bright = dot(diffuseColor.rgb, vec3(0.35, 0.5, 0.15));
        vec3 gold = mix(vec3(0.78, 0.36, 0.03), vec3(1.0, 0.66, 0.1), smoothstep(0.02, 0.6, bright));
        vec3 bow = 0.52 + 0.48 * cos(6.283 * (vSpot.y * 1.6 + vSpot.x * 0.9 + uTime * 0.35 + vec3(0.0, 0.33, 0.67)));
        diffuseColor.rgb = vLuck > 1.5 ? bow * (0.5 + bright) : vLuck > 0.5 ? gold : diffuseColor.rgb;`)
      .replace('#include <opaque_fragment>', `
        if (vLuck > 0.5) {
          vec3 eye = normalize(vViewPosition);
          float shine = pow(max(dot(reflect(-directionalLights[0].direction, normalize(normal)), eye), 0.0), 12.0);
          float glint = pow(0.5 + 0.5 * sin(uTime * 2.6 + vSpot.y * 9.0 + vSpot.x * 5.0), 14.0);
          outgoingLight += diffuseColor.rgb * 0.15 + vec3(1.0, 0.85, 0.5) * (shine * 0.6 + glint * 0.25);
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `crop-${sway}`;
  return material;
}

// Room for `count` of one shape, each with its own luck.
export function cropMesh(geometry, count, material) {
  const own = new THREE.BufferGeometry();
  own.setIndex(geometry.index);
  for (const name of ['position', 'normal', 'color']) own.setAttribute(name, geometry.attributes[name]);
  own.setAttribute('luck', new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
  const mesh = new THREE.InstancedMesh(own, material, count);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.setLuck = (i, value) => own.attributes.luck.setX(i, value);
  mesh.done = (n) => {
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = own.attributes.luck.needsUpdate = true;
  };
  return mesh;
}
