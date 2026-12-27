// Every crop and fruit: the plant, what it bears, and one of them picked.
// They are modelled in Blender by art/crops.py and art/fruits.py; only the weeds are built here.
import * as THREE from 'three';
import { LOOK } from './look.js';
import { part, sculpt, join, ball, each, wind, skinMaterial, shadowOnly } from './models.js';
import { art } from './art.js';
import { CROPS } from './economy.js';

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

// One of each, standing at the origin and about as big as life.
export const items = Object.fromEntries(CROPS.map(({ id }) => [id, art[id]]));

// Lighter ones, for the crates and for things in the air: [close by, further off].
export const light = Object.fromEntries(CROPS.map(({ id }) => { const small = art[`${id}-small`] ? `${id}-small` : id; return [id, [art[small === id ? `${id}-far` : small] ?? art[id], art[`${small}-far`]]]; }));

const bear = (item, list) => join(list.map(({ at, turn = [0, 0, 0], s = 1 }) => {
  const g = item.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(s, s, s)));
  return g;
}));
const around = (n, r, y, more = {}) => Array.from({ length: n }, (_, i) => ({ at: [cos(i * TURN) * r, typeof y === 'function' ? y(i) : y, sin(i * TURN) * r], turn: [0, i * 2, 0], ...more }));

// Hanging by the stem from the crown of a tree in art/fruits.py. `long` is how far the fruit reaches below it.
const hanging = (n, long, s = 1, high = 1.18, wide = 0.56, deep = 0.5) => Array.from({ length: n }, (_, i) => {
  const h = 0.42 - 1.15 * ((i + 0.5) / n);
  const r = Math.sqrt(1 - h * h) * wide * 0.9;
  const a = i * TURN + 0.5;
  return { at: [cos(a) * r, high + h * deep - long * s, sin(a) * r], turn: [0, i * 2.1, 0], s, twig: { a, r, high, top: high + h * deep } };
});
// The twig that holds it: out of the middle of the crown, over, and down to the stem.
const BARK = new THREE.Color('#6d7a34');
function twig({ a, r, high, top }, sides) {
  const at = (k, y) => new THREE.Vector3(cos(a) * r * k, y, sin(a) * r * k);
  const path = new THREE.CatmullRomCurve3([at(0.45, top * 0.7 + high * 0.3 + 0.06), at(0.8, top + 0.075), at(0.97, top + 0.05), at(1, top - 0.02)]);
  const g = new THREE.TubeGeometry(path, sides * 2, 0.0085, sides);
  const n = g.attributes.position.count;
  const fill = (list, Kind) => new THREE.BufferAttribute(new Kind(Array.from({ length: n * 3 }, (_, i) => list[i % 3])), 3, Kind !== Float32Array);
  g.deleteAttribute('uv');
  g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(g.attributes.normal.array, (v) => Math.round(v * 127)), 3, true));
  g.setAttribute('color', fill(BARK.toArray(), Float32Array));
  g.setAttribute('skin', fill([50, 80, 40], Uint8Array));
  return g;
}

// `tall` is where the fruit sits, for the sparkle and the pick.
// Each comes as [near, far]: the far ones have about a quarter of the triangles.
// `shares` names the crop whose plant it grows on.
const grown = (id, tall, list, shares = id) => {
  const small = art[`${id}-small`] ? `${id}-small` : id;
  const tiny = art[`${small}-tiny`];
  const twigs = (sides) => list.flatMap((one) => (one.twig ? [twig(one.twig, sides)] : []));
  return { plant: [art[`${shares}-plant`], art[`${shares}-plant-far`]], fruit: [art[small], art[`${small}-far`]].map((g, i) => join(bear(g, list), twigs(i ? 3 : 5))), tall,
    tiny: tiny && [art[`${shares}-plant-tiny`], bear(tiny, list)] }; // for the neighboring farms
};
export const plants = {
  carrot: grown('carrot', 0.35, [{ at: [0, -0.23, 0], s: 1.25 }]),
  strawberry: grown('strawberry', 0.3, around(7, 0.36, 0.0, { s: 1.15 })),
  corn: grown('corn', 1.1, [{ at: [0.05, 0.85, 0.02], turn: [0, 0, -0.42], s: 1.1 }, { at: [-0.05, 1.05, -0.02], turn: [0, 1, 0.42], s: 1.1 }, { at: [0, 0.65, 0.05], turn: [0.45, 0, 0] }]),
  tomato: grown('tomato', 0.7, around(8, 0.2, (i) => 0.24 + i * 0.105)),
  pumpkin: grown('pumpkin', 0.5, [{ at: [0, -0.035, 0], s: 1.25 }]),
  sunflower: grown('sunflower', 1.7, [{ at: [0, 1.72, 0.04], turn: [1.15, 0, 0], s: 1.35 }]),
  watermelon: grown('watermelon', 0.5, [{ at: [0, -0.02, 0], turn: [0, 0.4, 0], s: 1.3 }]),
  cloudberry: grown('cloudberry', 0.5, around(9, 0.31, (i) => 0.18 + (i % 4) * 0.13, { s: 1.2 })),
  blueberry: grown('blueberry', 0.5, Array.from({ length: 16 }, (_, i) => { const k = i % 5; const r = 0.34 - k * 0.045; return { at: [cos(i * TURN) * r, 0.28 + k * 0.105, sin(i * TURN) * r], turn: [0.5 * sin(i * 3), i * 2, 0.3 * cos(i * 5)], s: 0.62 }; })),
  lemon: grown('lemon', 1, hanging(9, 0.24, 1.05)),
  apple: grown('apple', 1, hanging(9, 0.2, 1)),
  banana: grown('banana', 0.95, [0, 1, 2, 3, 4, 5].map((i) => ({ at: [0.318 + cos(i * 2.1) * 0.035, 0.88 - i * 0.075, 0.075 + sin(i * 2.1) * 0.035], turn: [0, i * 2.1, 0.12], s: 1 - i * 0.045 }))),
  pineapple: grown('pineapple', 0.6, [{ at: [0, 0.3, 0], s: 1.2 }]),
  grapes: grown('grapes', 0.95, [[-0.44, 0.60, 0.1], [-0.12, 0.56, 0.12], [0.24, 0.62, 0.1], [0.48, 0.57, 0.08], [-0.3, 1.02, -0.02], [0.08, 1.03, 0.1], [0.4, 1.0, -0.03], [-0.02, 0.6, -0.12], [0.36, 0.58, -0.12], [-0.38, 0.55, -0.1]].map(([x, y, z], i) => ({ at: [x, y, z], turn: [0, i * 1.7, 0], s: 1.05 }))),
  mango: grown('mango', 1, hanging(8, 0.3, 1.05, 1.18, 0.54)),
  dragonfruit: grown('dragonfruit', 0.95, around(7, 0.45, (i) => 0.86 + (i % 3) * 0.1, { s: 0.95 })),
  starfruit: grown('starfruit', 1, hanging(9, 0.3, 0.95, 1.18, 0.55)),
  raspberry: grown('raspberry', 0.6, Array.from({ length: 13 }, (_, i) => { const k = i % 5; const r = 0.36 - k * 0.04; return { at: [cos(i * TURN) * r, 0.3 + k * 0.13, sin(i * TURN) * r], turn: [0.3 * sin(i * 3), i * 2, 0.3 * cos(i * 5)], s: 0.95 }; })),
  orange: grown('orange', 1, hanging(10, 0.2, 1), 'lemon'),
  pear: grown('pear', 1, hanging(9, 0.3, 0.92), 'apple'),
  cherry: grown('cherry', 1, hanging(12, 0.32, 0.85, 1.18, 0.56), 'starfruit'),
  peach: grown('peach', 1, hanging(9, 0.2, 1, 1.18, 0.56), 'mango'),
  kiwi: grown('kiwi', 0.95, Array.from({ length: 14 }, (_, i) => ({ at: [-0.5 + (i % 7) * 0.165, (i < 7 ? 0.66 : 1.08) - (i * 5 % 3) * 0.05, (i % 2 ? 0.1 : -0.1)], turn: [0, i, 0], s: 0.95 })), 'grapes'),
  coconut: grown('coconut', 1.2, Array.from({ length: 6 }, (_, i) => ({ at: [0.1 + cos(i * TURN) * 0.19, 1.02 - (i % 3) * 0.1, 0.01 + sin(i * TURN) * 0.19], turn: [0, i, 0], s: 0.82 }))),
  papaya: grown('papaya', 1, Array.from({ length: 8 }, (_, i) => ({ at: [cos(i * TURN) * 0.125, 0.78 - Math.floor(i / 3) * 0.17, sin(i * TURN) * 0.125], turn: [0.12 * sin(i * TURN), i, -0.12 * cos(i * TURN)], s: 0.85 }))),
  pomegranate: grown('pomegranate', 1, hanging(8, 0.05, 1, 1.0), 'apple'),
};

// How a fruit lies in a basket: long ones on their side, round ones on their base. `thick` is half its height that way.
const lying = {};
function rest(id) {
  if (lying[id]) return lying[id];
  const { position } = light[id][0].attributes;
  const out = [];
  const up = [];
  for (let i = 0; i < position.count; i++) { out.push(Math.hypot(position.getX(i), position.getZ(i))); up.push(position.getY(i)); }
  // Without the odd leaf or stem that sticks out.
  const [round, low, high] = [[out, 0.85], [up, 0.05], [up, 0.9]].map(([list, k]) => list.sort((a, b) => a - b)[Math.floor(k * list.length)]);
  const flat = high - low > round * 2.3;
  return lying[id] = { flat, thick: flat ? round : (high - low) / 2, middle: (low + high) / 2 };
}
const leaning = new THREE.Vector3();
// Puts fruit `i` down in a basket whose floor is at `at`, `dx`, `dz` from its middle, or in the hollows of the layer below.
export function lay(dummy, id, size, i, [x, floor, z], [dx, dz], layer = 0) {
  const { flat, thick, middle } = rest(id);
  dummy.rotation.set(flat ? 1.42 + 0.12 * sin(i * 2.3) : 0.22 * sin(i * 2.3), (flat ? Math.atan2(-dx, -dz) + 0.5 * sin(i * 2.9) : i * 2.2), 0.14 * cos(i * 1.9), 'YXZ');
  dummy.scale.setScalar(size);
  leaning.set(0, middle * size, 0).applyEuler(dummy.rotation);
  dummy.position.set(x + dx, floor + thick * size * (0.96 + layer * 1.5), z + dz).sub(leaning);
  dummy.updateMatrix();
}

export const { soil } = art;
export const weed = join(
  tuft(15, 0.95, 0.045, { rise: 1.5, droop: 0.95 }, LOOK.weeds, 0.12),
  each(4, (i) => [stem(0.012, 0.8 + i * 0.09, LOOK.weeds, 0.09), part(ball(0.05, 1), i % 2 ? '#e8d9b8' : '#c9a4dc', { at: [sin((0.8 + i * 0.09) * 2.2) * 0.09, 0.82 + i * 0.09, 0], scale: [1, 1.5, 1] })].map((g) => g.rotateY(i * TURN))),
);

// One material for everything that grows. Each instance carries `look` from economy.js: its luck (1 is gold, 2 is
// rainbow) and four times the marks the weather left on it (1 wet, 2 chilled, 4 frozen, 8 shocked, 16 starlit).
export function cropMaterial(sway) {
  const patch = (shader) => {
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
        vec3 gold = mix(vec3(0.62, 0.24, 0.01), vec3(0.95, 0.5, 0.03), smoothstep(0.02, 0.6, bright));
        vec3 bow = 0.52 + 0.48 * cos(6.283 * (vSpot.y * 1.6 + vSpot.x * 0.9 + uTime * 0.35 + vec3(0.0, 0.33, 0.67)));
        float code = floor(max(vLuck, 0.0) + 0.5);
        float green = clamp(-vLuck, 0.0, 1.0); // not ripe yet
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.16, 0.30, 0.04), vec3(0.50, 0.68, 0.22), smoothstep(0.02, 0.6, bright)), green * 0.85);
        float luckOf = mod(code, 4.0);
        float marks = floor(code / 4.0);
        float wetOf = mod(marks, 2.0), chillOf = mod(floor(marks / 2.0), 2.0), iceOf = mod(floor(marks / 4.0), 2.0), shockOf = mod(floor(marks / 8.0), 2.0), starOf = floor(marks / 16.0);
        diffuseColor.rgb = luckOf > 1.5 ? bow * (0.5 + bright) : luckOf > 0.5 ? gold : diffuseColor.rgb;
        float frost = 0.0, drops = 0.0;
        if (marks > 0.5) {
          vec3 upward = inverseTransformDirection(normalize(vNormal), viewMatrix);
          float rough = noise3(vOwn * 38.0);
          // The rarest shows strongest where several meet.
          if (iceOf > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.55, 0.85, 1.0), vec3(0.10, 0.50, 0.92), 0.55 + 0.2 * rough);
          if (shockOf > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.72, 0.02), 0.62);
          if (starOf > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.04, 0.02, 0.30), vec3(0.40, 0.04, 0.50), noise3(vOwn * 14.0 + uTime * 0.12)), 0.78);
          frost = max(chillOf, iceOf * 0.62) * smoothstep(0.2, 0.8, upward.y * 0.75 + rough * 0.75 - 0.15) * (1.0 - 0.6 * max(shockOf, starOf));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.94, 1.0), frost * 0.9);
          drops = wetOf * smoothstep(0.70, 0.76, noise3(vOwn * 62.0));
          diffuseColor.rgb *= 1.0 - wetOf * 0.22 + drops * 0.30;
        }`)
      .replace('#include <opaque_fragment>', `
        if (luckOf > 0.5) {
          vec3 eye = normalize(vViewPosition);
          float shine = pow(max(dot(reflect(-directionalLights[0].direction, normalize(normal)), eye), 0.0), 12.0);
          float glint = pow(0.5 + 0.5 * sin(uTime * 2.6 + vSpot.y * 9.0 + vSpot.x * 5.0), 14.0);
          outgoingLight += diffuseColor.rgb * 0.1 + vec3(1.0, 0.8, 0.4) * (shine * 0.6 + glint * 0.25);
        }
        if (marks > 0.5) {
          vec3 eye = normalize(vViewPosition);
          vec3 bent = normalize(normal);
          float gleam = max(dot(reflect(-directionalLights[0].direction, bent), eye), 0.0);
          float edge = pow(1.0 - clamp(dot(bent, eye), 0.0, 1.0), 2.5);
          outgoingLight += wetOf * vec3(0.9, 0.97, 1.0) * (pow(gleam, 60.0) * 0.9 + drops * pow(gleam, 6.0) * 0.4 + edge * 0.12);
          outgoingLight += frost * vec3(0.7, 0.85, 1.0) * step(0.93, noise3(vOwn * 130.0 + floor(uTime * 2.0) * 0.31)) * 0.8;
          outgoingLight += iceOf * vec3(0.45, 0.80, 1.0) * (edge * 0.30 + pow(gleam, 30.0) * 0.8);
          if (shockOf > 0.5) { // sparks crawl over it
            float tick = floor(uTime * 11.0);
            float arc = smoothstep(0.05, 0.0, abs(noise3(vOwn * 19.0 + tick * 1.7) - 0.5)) * step(0.2, fract(sin(tick * 12.9) * 43.7)) + 0.7 * smoothstep(0.035, 0.0, abs(noise3(vOwn * 31.0 - floor(uTime * 7.0) * 2.3) - 0.5));
            outgoingLight += vec3(0.45, 0.80, 1.0) * arc * 1.8 + vec3(0.35, 0.70, 1.0) * edge * 0.7;
          }
          if (starOf > 0.5) { // small stars, each blinking in its own time
            vec3 cell = floor(vOwn * 46.0);
            float own = hash31(cell + 0.5);
            float star = step(0.90, own) * smoothstep(0.42, 0.05, length(fract(vOwn * 46.0) - 0.5)) * (0.35 + 0.65 * sin(uTime * 3.0 + own * 400.0));
            outgoingLight += vec3(1.0, 0.95, 0.8) * max(star, 0.0) * 2.2 + mix(vec3(1.0, 0.25, 0.85), vec3(0.3, 0.6, 1.0), 0.5 + 0.5 * sin(uTime + vSpot.x)) * (edge * 0.9 + 0.05);
          }
        }
        #include <opaque_fragment>`);
  };
  return skinMaterial({ patch, key: `crop-${sway}`, kind: { crop: { sway } }, side: sway ? THREE.DoubleSide : THREE.FrontSide });
}

// Room for `count` of one shape, each with its own luck.
export function cropMesh(geometry, count, material) {
  const own = new THREE.BufferGeometry();
  own.setIndex(geometry.index);
  for (const name of ['position', 'normal', 'color']) own.setAttribute(name, geometry.attributes[name]);
  own.setAttribute('skin', geometry.attributes.skin ?? new THREE.BufferAttribute(new Uint8Array(geometry.attributes.position.count * 3).fill(70), 3, true));
  own.setAttribute('luck', new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
  const mesh = new THREE.InstancedMesh(own, material, count);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.setLuck = (i, value) => own.attributes.luck.setX(i, value);
  shadowOnly(mesh);
  // The first `n` are drawn, and all of them cast shadows.
  mesh.done = (n, all = n) => {
    mesh.shown = n;
    mesh.all = mesh.count = all;
    mesh.visible = all > 0;
    if (!all) return;
    mesh.instanceMatrix.needsUpdate = own.attributes.luck.needsUpdate = true;
  };
  return mesh;
}
