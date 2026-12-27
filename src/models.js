// All models are built here in code: smooth, chunky shapes with a soft
// dark-to-light gradient from bottom to top.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LOOK, noiseGLSL } from './look.js';
import { art } from './art.js';
import { gpu } from './gpu.js';

const { PI, sin, cos } = Math;
const v = (x, y, z) => new THREE.Vector3(x, y, z);

// Places and colours a piece. `color` is one colour, or [bottom, top].
// `leaf` marks what takes a tree's own tint.
export function part(geometry, color, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], leaf = 0 } = {}) {
  let g = geometry;
  g.deleteAttribute('uv');
  if (!g.index) g = mergeVertices(g);
  const [low, high] = (Array.isArray(color) ? color : [color, color]).map((hex) => new THREE.Color(hex));
  g.applyMatrix4(new THREE.Matrix4().compose(v(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), v(...scale)));
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const { position } = g.attributes;
  const colors = new Float32Array(position.count * 3);
  const mixed = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    mixed.lerpColors(low, high, (position.getY(i) - min.y) / (max.y - min.y || 1)).toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('leaf', new THREE.BufferAttribute(new Float32Array(position.count).fill(leaf), 1));
  return g;
}

export const join = (...parts) => mergeGeometries(parts.flat(Infinity));
export const cylinder = (top, bottom, h, sides = 16) => new THREE.CylinderGeometry(top, bottom, h, sides);
export const ball = (r, detail = 3) => new THREE.SphereGeometry(r, 6 + detail * 4, 4 + detail * 3);
// Thin pieces get by with a single step round their edges.
export const box = (x, y, z, r = 0.03) => new RoundedBoxGeometry(x, y, z, Math.min(x, y, z) < 0.4 ? 1 : 2, Math.min(r, x / 2.01, y / 2.01, z / 2.01));
export const pill = (r, h) => new THREE.CapsuleGeometry(r, h, 4, 12);
export const ring = (r, tube, arc = PI * 2) => new THREE.TorusGeometry(r, tube, 8, 24, arc);
export const each = (n, make) => Array.from({ length: n }, (_, i) => make(i, i / n * PI * 2));

// Moves every point through `shape`, then smooths the surface again.
export function sculpt(geometry, shape) {
  geometry.deleteAttribute('uv');
  geometry.deleteAttribute('normal');
  const g = mergeVertices(geometry);
  const { position } = g.attributes;
  const p = v(0, 0, 0);
  for (let i = 0; i < position.count; i++) {
    shape(p.fromBufferAttribute(position, i));
    position.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

// ---- Trees ----

const LEAF = ['#b9adb4', '#fffdf0']; // shaded violet below, warm light on top

// A lumpy cloud of leaves.
export const puff = (r, detail, seed = 0) => sculpt(new THREE.IcosahedronGeometry(r, detail), (p) => {
  const lump = sin(p.x / r * 4.2 + seed) * sin(p.y / r * 4.6 + seed * 2) * sin(p.z / r * 4.4 - seed);
  p.multiplyScalar(1 + lump * 0.13);
  if (p.y < 0) p.y *= 0.78;
});

// One drooping, scalloped tier of a pine.
function skirt(radius, h, sides, rows, seed = 0) {
  const outline = [[0, 1], [0.22, 0.84], [0.52, 0.48], [0.96, 0.03], [0.97, -0.06], [0.3, 0.06]];
  const points = rows > 4 ? outline : [outline[0], outline[2], outline[4]];
  const g = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x * radius, y * h)), sides);
  return sculpt(g, (p) => {
    const a = Math.atan2(p.z, p.x);
    const out = Math.hypot(p.x, p.z) / radius;
    const wave = sides > 9 ? cos(a * 6 + seed) * 0.07 * out : 0;
    p.x *= 1 + wave;
    p.z *= 1 + wave;
    p.y -= wave * h * 0.7;
  });
}

// `from` is where the trunk starts: 0 when standing, the cut when it has been felled.
// With enough sides it gets roots that grip the ground and long ridges of bark.
const BARK = -1; // marks bark for the tree shader, which cuts the finer grooves
function trunk(top, r0, r1, sides, from, color = LOOK.bark, bend = 0, rough = true) {
  const rows = sides > 12 ? 22 : sides > 6 ? 7 : 1;
  const g = sculpt(new THREE.CylinderGeometry(r1, r0, top - from, sides, rows).translate(0, (top + from) / 2, 0), (p) => {
    const a = Math.atan2(p.z, p.x);
    const low = sides > 6 ? Math.exp(-p.y / 0.3) : p.y < 0.3 ? 0.35 : 0;
    const roots = 1 + low * (0.42 + (sides > 6 ? 0.5 * Math.max(0, cos(a * 5 + 0.6)) ** 1.5 : 0));
    const ridge = sides > 12 && rough ? 1 + 0.045 * sin(a * 9 + sin(p.y * 1.7) * 1.4) + 0.03 * sin(a * 4 - p.y * 0.9) : 1;
    p.x = p.x * roots * ridge + sin(p.y * 0.8) * bend;
    p.z *= roots * ridge;
  });
  const pieces = [part(g, color, { leaf: rough ? BARK : 0 })];
  if (from) pieces.push(part(cylinder(r0 * 0.95, r0 * 0.95, 0.03, Math.max(sides, 8)), LOOK.cut, { at: [sin(from * 0.8) * bend, from - 0.01, 0] }));
  return pieces;
}

// A limb that leaves the trunk and curves up into the crown.
export function limb(from, to, r, detail) {
  const [rows, sides] = detail > 2 ? [8, 8] : [3, 5];
  const a = v(...from);
  const b = v(...to);
  const middle = a.clone().lerp(b, 0.5).add(v((b.x - a.x) * 0.22, -0.12, (b.z - a.z) * 0.22));
  const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, middle, b), rows, r, sides);
  const { position } = g.attributes;
  const p = v(0, 0, 0);
  for (let i = 0; i < position.count; i++) { // thinner towards the tip
    const t = Math.floor(i / (sides + 1)) / rows;
    p.fromBufferAttribute(position, i);
    const core = new THREE.QuadraticBezierCurve3(a, middle, b).getPoint(t);
    p.sub(core).multiplyScalar(1.25 - t * 0.75).add(core);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  return part(g, LOOK.bark, { leaf: BARK });
}

// Single leaves standing off a puff, so its outline is leafy rather than smooth.
export function foliage(r, count, at, scale = [1, 1, 1], size = 0.36) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (i + 0.5) / count * 1.96;
    const a = i * 2.39996;
    const out = v(Math.sqrt(Math.max(0, 1 - y * y)) * cos(a), y, Math.sqrt(Math.max(0, 1 - y * y)) * sin(a));
    const spin = -PI / 2 + sin(i * 1.7) * 1.1; // leaves hang, tips down
    const s = size * (0.7 + (i * 7 % 10) / 16);
    const across = v(0, 1, 0).cross(out).normalize();
    const along = out.clone().cross(across);
    const tip = across.clone().multiplyScalar(cos(spin)).addScaledVector(along, sin(spin)).addScaledVector(out, 0.55).normalize();
    const wide = tip.clone().cross(out).normalize();
    const base = out.clone().multiplyScalar(r * 0.97);
    if (out.y < 0) base.y *= 0.8;
    // Each leaf catches the light a little differently, but still as part of the crown.
    const lit = tip.clone().cross(wide).multiplyScalar(-0.75).add(out).normalize();
    list.push({ base, tip, wide, lit, s });
  }
  return leafy(list, 0.27, at, scale);
}

// Sprays of needles lying down a pine's skirt and hanging over its rim.
function needles(radius, h, count, at, size) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const rim = i % 4 === 0;
    const x = rim ? 0.9 + (i * 7 % 10) / 130 : Math.sqrt((i + 0.5) / count) * 0.95;
    const a = i * 2.39996;
    const out = v(cos(a), 0, sin(a));
    const base = out.clone().multiplyScalar(x * radius).setY((1 - x) * h * 0.94);
    const side = v(-sin(a), 0, cos(a)).multiplyScalar(sin(i * 1.7) * 0.4);
    const tip = out.clone().multiplyScalar(rim ? 0.6 : 0.8).setY(rim ? -0.85 : -0.62).add(side).normalize();
    const face = out.clone().multiplyScalar(0.8).setY(0.6);
    const wide = tip.clone().cross(face).normalize();
    const lit = tip.clone().cross(wide).multiplyScalar(-0.5).add(face).normalize();
    list.push({ base, tip, wide, lit, s: size * (0.7 + (i * 7 % 10) / 16) });
  }
  return leafy(list, 0.17, at);
}

function leafy(list, width, at, scale) {
  const points = [];
  const normals = [];
  for (const { base, tip, wide, lit, s } of list) {
    const corner = (t, w) => base.clone().addScaledVector(tip, t * s).addScaledVector(wide, w * s);
    const [a0, b0, c0, d0] = [corner(0, 0), corner(0.4, width), corner(1, 0), corner(0.4, -width)];
    for (const p of [a0, b0, c0, a0, c0, d0]) {
      points.push(...p);
      normals.push(...lit);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex([...Array(points.length / 3).keys()]);
  const made = part(g, ['#b8aca8', '#ffffff'], { at, scale, leaf: 1 });
  const { color } = made.attributes;
  for (let i = 0; i < color.array.length; i++) color.array[i] *= 0.8 + (Math.floor(i / 18) * 13 % 17) / 17 * 0.62;
  return made;
}

// Under real leaves the crown itself is only the shade between them.
const DEEP = ['#7f7480', '#cfc9b4'];
const crown = (detail, geometry, at, scale) => part(geometry, detail === 3 ? DEEP : LEAF, { at, scale, leaf: 1 });
const leaves = (geometry, at, scale = [1, 1, 1], turn) => part(geometry, LEAF, { at, scale, turn, leaf: 1 });

const builders = {
  pine(detail, from = 0) {
    const sides = [6, 7, 14, 30][detail];
    const rows = detail > 1 ? 8 : 4;
    if (detail === 0) return join(leaves(new THREE.ConeGeometry(2, 4.2, 5, 1, true), [0, 4.8, 0]), leaves(new THREE.ConeGeometry(1.35, 4.2, 5, 1, true), [0, 7.4, 0]));
    return join(
      trunk(4.4, 0.34, 0.16, [0, 5, 10, 32][detail], from),
      crown(detail, skirt(2.05, 2.7, sides, rows), [0, 2.8, 0]),
      crown(detail, skirt(1.7, 2.5, sides, rows, 2), [0, 4.35, 0]),
      crown(detail, skirt(1.3, 2.3, sides, rows, 4), [0, 5.8, 0]),
      crown(detail, skirt(0.85, 2.3, sides, rows, 1), [0, 7.15, 0]),
      detail > 1 ? [[2.05, 2.7, 2.8, 1], [1.7, 2.5, 4.35, 0.75], [1.3, 2.3, 5.8, 0.5], [0.85, 2.3, 7.15, 0.3]].map(([r, h, y, part]) =>
        needles(r, h, Math.round((detail === 3 ? 900 : 84) * part), [0, y, 0], detail === 3 ? 0.42 : 0.75)) : [],
    );
  },
  round(detail, from = 0) {
    if (detail === 0) return join(leaves(puff(2.15, 0), [0, 4.9, 0]));
    const d = [0, [1, 1, 0], [1, 1, 1], [4, 3, 3]][detail];
    return join(
      trunk(4.7, 0.36, 0.15, [0, 5, 10, 32][detail], from, LOOK.bark, 0.12),
      detail > 1 ? [limb([0.05, 2.35, 0], [1.3, 3.95, 0.5], 0.13, detail), limb([0.05, 2.7, 0], [-1.15, 4.1, -0.5], 0.11, detail)] : [],
      detail === 3 ? [limb([0.05, 3, 0], [0.35, 4.3, -1.1], 0.09, detail), limb([0.05, 2.9, 0], [-0.25, 4.3, 1.1], 0.09, detail)] : [],
      crown(detail, puff(1.85, d[0], 1), [0, 4.7, 0]),
      crown(detail, puff(1.25, d[1], 2), [1.35, 4.1, 0.5]),
      crown(detail, puff(1.2, d[1], 3), [-1.2, 4.3, -0.6]),
      crown(detail, puff(1.15, d[2], 4), [0.1, 5.9, 0.1]),
      detail === 3 ? [foliage(1.85, 1150, [0, 4.7, 0]), foliage(1.25, 620, [1.35, 4.1, 0.5]), foliage(1.2, 580, [-1.2, 4.3, -0.6]), foliage(1.15, 480, [0.1, 5.9, 0.1])]
        : detail === 2 ? [foliage(1.85, 110, [0, 4.7, 0], [1, 1, 1], 0.7), foliage(1.25, 60, [1.35, 4.1, 0.5], [1, 1, 1], 0.6), foliage(1.2, 60, [-1.2, 4.3, -0.6], [1, 1, 1], 0.6), foliage(1.15, 50, [0.1, 5.9, 0.1], [1, 1, 1], 0.6)]
          : [foliage(1.85, 34, [0, 4.7, 0], [1, 1, 1], 1), foliage(1.25, 18, [1.35, 4.1, 0.5], [1, 1, 1], 0.9), foliage(1.2, 18, [-1.2, 4.3, -0.6], [1, 1, 1], 0.9), foliage(1.15, 14, [0.1, 5.9, 0.1], [1, 1, 1], 0.9)],
    );
  },
  birch(detail, from = 0) {
    if (detail === 0) return join(leaves(puff(1.6, 0), [0, 5.4, 0], [0.95, 1.7, 0.95]));
    const d = [0, [1, 0], [1, 1], [4, 3]][detail];
    const marks = detail > 1 ? each(7, (i, a) => part(new THREE.BoxGeometry(0.2, 0.05, 0.08), LOOK.dark, {
      at: [cos(a * 3) * 0.17, 0.8 + i * 0.33, sin(a * 3) * 0.17], turn: [0, -a * 3 + PI / 2, 0] })) : [];
    return join(
      trunk(5, 0.24, 0.12, [0, 5, 10, 24][detail], from, LOOK.birch, 0.05, false), marks,
      crown(detail, puff(1.35, d[0], 5), [0, 5, 0], [1, 1.5, 1]),
      crown(detail, puff(0.95, d[1], 6), [0.35, 6.7, 0.1], [0.9, 1.25, 0.9]),
      detail === 3 ? [foliage(1.35, 950, [0, 5, 0], [1, 1.5, 1], 0.3), foliage(0.95, 460, [0.35, 6.7, 0.1], [0.9, 1.25, 0.9], 0.3)]
        : detail === 2 ? [foliage(1.35, 110, [0, 5, 0], [1, 1.5, 1], 0.5), foliage(0.95, 60, [0.35, 6.7, 0.1], [0.9, 1.25, 0.9], 0.5)] : [],
    );
  },
};

export const trees = Object.fromEntries(Object.entries(builders).map(([kind, build]) => [kind, { far: build(0), mid: build(1), near: build(2) }]));

export const wind = { value: 0 }; // seconds of wind so far, shared by everything that sways

export function leafMaterial(sway = true) {
  if (gpu) return gpu.leafMaterial(sway, wind);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float leaf;\nuniform float uTime;\nvarying float vLeaf;\nvarying vec3 vSpot;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        vLeaf = leaf;
        vSpot = position;
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb = color.rgb * mix(vec3(1.0), instanceColor.rgb, max(leaf, 0.0));
        #endif
        #ifdef USE_INSTANCING
          // No two trunks are quite the same brown.
          float tone = fract(sin(dot(floor(instanceMatrix[3].xz * 7.0), vec2(12.99, 78.23))) * 43758.5);
          if (leaf < -0.5) vColor.rgb *= mix(vec3(0.72, 0.7, 0.72), vec3(1.22, 1.12, 0.98), tone);
        #endif`);
    // Dabs of lighter and darker leaves, and sun glowing through the edges.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vLeaf;\nvarying vec3 vSpot;\n${noiseGLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float near = 1.0 - smoothstep(30.0, 90.0, length(vViewPosition));
        vec2 dabAt = vec2(atan(vSpot.z, vSpot.x) * 3.2, vSpot.y * 2.6);
        float dab = noise2(dabAt * 2.2) * 0.6 + noise2(dabAt * 5.0 + vSpot.xz) * 0.4;
        diffuseColor.rgb *= 1.0 + (dab - 0.5) * mix(0.35, 0.75, max(vLeaf, 0.0)) * near;
        if (vLeaf < -0.5) {
          // Bark: long, broken grooves, dark at the bottom, with worn ridges between.
          vec2 grain = vec2(atan(vSpot.z, vSpot.x) * 4.6, vSpot.y * 1.15);
          grain.x += (noise2(vSpot.xy * 1.6) - 0.5) * 1.3;
          float groove = abs(noise2(grain) - 0.5) * 2.0;
          float fine = noise2(grain * vec2(3.1, 5.0));
          diffuseColor.rgb *= mix(1.0, mix(0.42, 1.18, smoothstep(0.02, 0.3, groove)) * (0.82 + fine * 0.36), near);
          // Moss climbs a little way up from the roots.
          float moss = smoothstep(0.75, 0.1, vSpot.y + noise2(grain * 1.7) * 0.5) * 0.55;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.2, 0.05), moss * near);
          // Into the shade of the crown.
          diffuseColor.rgb *= mix(1.0, 0.24, smoothstep(2.1, 3.5, vSpot.y + length(vSpot.xz) * 0.5));
        }`)
      .replace('#include <opaque_fragment>', `
        vec3 toEye = normalize(vViewPosition);
        vec3 toSun = directionalLights[0].direction;
        float edge = pow(1.0 - clamp(dot(normalize(normal), toEye), 0.0, 1.0), 2.6);
        float through = pow(clamp(dot(-toEye, toSun), 0.0, 1.0), 2.0);
        outgoingLight += diffuseColor.rgb * vec3(1.0, 0.82, 0.5) * edge * max(vLeaf, 0.0) * (0.28 + through * 1.5);
        #include <opaque_fragment>`);
    if (sway) shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          transformed.x += sin(uTime * 1.4 + instanceMatrix[3].x * 0.12 + instanceMatrix[3].z * 0.07) * 0.0032 * position.y * position.y;
        #endif`);
  };
  material.customProgramCacheKey = () => `leaf-${sway}`;
  return material;
}

// ---- Small things on the ground ----

export const props = {
  bush: join(
    ...[[0.5, 0, 0.32, 0, 230], [0.36, 0.42, 0.22, 0.1, 130], [0.32, -0.36, 0.2, 0.2, 110]].flatMap(([r, x, y, z, n]) => [
      part(puff(r, 1, x), ['#39452a', '#6d7a38'], { at: [x, y, z] }), foliage(r, n, [x, y, z], [1, 1, 1], 0.2)]),
  ),
  rock: join(
    part(puff(0.42, 1, 2), LOOK.rock, { at: [0, 0.12, 0], scale: [1.2, 0.8, 1] }),
    part(puff(0.22, 1, 4), LOOK.rock, { at: [0.45, 0.06, 0.15] }),
  ),
  mushroom: join([[0, 0, 1], [0.22, 0.12, 0.65], [-0.12, 0.2, 0.5]].flatMap(([x, z, s]) => [
    part(cylinder(0.035 * s, 0.055 * s, 0.2 * s, 10), LOOK.cream, { at: [x, 0.1 * s, z] }),
    part(sculpt(new THREE.SphereGeometry(0.13 * s, 14, 6, 0, PI * 2, 0, PI / 2), (p) => { p.y *= 0.8; }), LOOK.red, { at: [x, 0.17 * s, z] }),
    ...each(4, (i, a) => part(ball(0.02 * s, 0), LOOK.cream[1], { at: [x + cos(a) * 0.075 * s, 0.25 * s, z + sin(a) * 0.075 * s] })),
  ])),
  flower: join([[0, 0, 0.34], [0.16, 0.1, 0.26], [-0.14, 0.12, 0.3]].flatMap(([x, z, h]) => [
    part(cylinder(0.008, 0.012, h, 5), LOOK.sprout, { at: [x, h / 2, z] }),
    ...each(5, (i, a) => part(ball(0.035, 0), '#ffffff', { at: [x + cos(a) * 0.045, h, z + sin(a) * 0.045], scale: [1, 0.5, 1], leaf: 1 })),
    part(ball(0.028, 1), LOOK.gold, { at: [x, h + 0.012, z] }),
  ])),
};

export const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.08, envMapIntensity: 0.7 });
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const shiny = new Set([solid]);
let surroundings = null;
export const reflect = (map) => { surroundings = map; for (const m of shiny) m.envMap = map; };

// The material for sculpted things. Its `skin` attribute says, point by point, how
// glossy it is, how strong its grain is (pores, streaks) and how much sun comes through.
// `patch` lets a kind of thing add its own lines to the shader. `kind` says the same to src/webgpu/index.js.
export function skinMaterial({ patch, key = 'skin', kind, ...settings } = {}) {
  if (gpu) {
    const made = gpu.skinMaterial({ envMap: surroundings, wind, ...kind, ...settings });
    shiny.add(made);
    return made;
  }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, envMap: surroundings, envMapIntensity: 0.4, ...settings });
  shiny.add(material);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 skin;\nvarying vec3 vSkin;\nvarying vec3 vOwn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = skin;\nvOwn = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vSkin;
varying vec3 vOwn;
float hash31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float skinClose; // 1 close up, 0 where the grain would only shimmer
float skinHeight;
float grainAt(vec3 p) {
  float pores = smoothstep(0.62, 0.86, noise3(p * 210.0));
  return noise3(p * vec3(95.0, 34.0, 95.0)) * 0.55 + noise3(p * 40.0) * 0.6 - pores * 0.5;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        skinClose = 1.0 - smoothstep(1.5, 7.0, length(vViewPosition));
        skinHeight = skinClose > 0.0 && vSkin.y > 0.0 ? grainAt(vOwn) : 0.5;
        diffuseColor.rgb *= 1.0 + (skinHeight - 0.5) * 0.26 * vSkin.y * skinClose;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(mix(0.95, 0.22, vSkin.x) + (0.5 - skinHeight) * 0.22 * vSkin.y * skinClose, 0.12, 1.0);`)
      .replace('#include <normal_fragment_maps>', `
        if (skinClose > 0.0 && vSkin.y > 0.0) {
          // The surface tilts with the grain, as measured across the screen.
          vec3 across = dFdx(-vViewPosition), up = dFdy(-vViewPosition);
          vec2 slope = vec2(dFdx(skinHeight), dFdy(skinHeight)) * 0.0011 * vSkin.y * skinClose;
          vec3 r1 = cross(up, normal), r2 = cross(normal, across);
          float area = dot(across, r1);
          normal = normalize(abs(area) * normal - sign(area) * (slope.x * r1 + slope.y * r2));
        }`)
      .replace('#include <opaque_fragment>', `
        {
          vec3 toEye = normalize(vViewPosition);
          vec3 toSun = directionalLights[0].direction;
          // Sun through a leaf, and the soft glow just past the edge of the light.
          float behind = max(dot(-normalize(normal), toSun), 0.0);
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * vSkin.z * (behind * 0.16 + pow(max(dot(-toEye, toSun), 0.0), 3.0) * 0.12);
          float rim = pow(1.0 - clamp(dot(normalize(normal), toEye), 0.0, 1.0), 3.0);
          outgoingLight += (diffuseColor.rgb + 0.12 * vSkin.x) * rim * 0.45 * vSkin.x;
        }
        #include <opaque_fragment>`);
    patch?.(shader);
  };
  material.customProgramCacheKey = () => key;
  return material;
}
export const mesh = (geometry) => {
  const m = new THREE.Mesh(geometry, solid);
  m.castShadow = m.receiveShadow = true;
  return m;
};

// The same for a model from Blender.
let sculpted = null;
// With `far`, a lighter model takes its place beyond that many `metres`.
export const sculpture = (geometry, far, metres = 12) => {
  if (far) {
    const lod = new THREE.LOD();
    lod.addLevel(sculpture(geometry), 0, 0.1).addLevel(sculpture(far), metres, 0.1);
    return lod;
  }
  const m = new THREE.Mesh(geometry, sculpted ??= skinMaterial());
  m.castShadow = m.receiveShadow = true;
  return m;
};

// A hand closed round something that runs along y.
export function hand(side) {
  const made = new THREE.Mesh(art[side], cloth);
  made.castShadow = made.receiveShadow = false;
  return made;
}

// ---- The house ----

export function cabin() {
  const logs = [];
  for (let i = 0; i < 7; i++) {
    const y = 0.35 + i * 0.4;
    for (const z of [-2, 2]) logs.push(part(cylinder(0.23, 0.23, 6.6, 14), LOOK.wood, { at: [0, y, z], turn: [0, 0, PI / 2] }));
    for (const x of [-2.9, 2.9]) logs.push(part(cylinder(0.23, 0.23, 4.8, 14), LOOK.wood, { at: [x, y + 0.2, 0], turn: [PI / 2, 0, 0] }));
  }
  const pitch = 0.72;
  const gable = new THREE.Shape([[-2.2, 0], [2.2, 0], [0, 1.95]].map(([x, y]) => new THREE.Vector2(x, y)));
  const slope = (side) => each(5, (i) => part(box(7.6, 0.16, 0.86, 0.08), LOOK.roof, {
    at: [0, 5.05 - i * 0.47 + 0.0, side * (0.3 + i * 0.555)], turn: [side * pitch, 0, 0] }));
  return mesh(join(
    logs,
    part(box(6, 3, 3.9, 0.05), LOOK.dark, { at: [0, 1.5, 0] }),
    ...[-2.85, 2.7].map((x) => part(new THREE.ExtrudeGeometry(gable, { depth: 0.15, bevelEnabled: false }), LOOK.wood, { at: [x, 3.05, 0], turn: [0, PI / 2, 0] })),
    slope(1), slope(-1),
    part(cylinder(0.14, 0.14, 7.7, 12), LOOK.roof, { at: [0, 5.24, 0], turn: [0, 0, PI / 2] }),
    // Door and windows, on the side that faces the forest.
    part(box(1.25, 2.2, 0.16, 0.08), LOOK.cream, { at: [0.3, 1.25, -2.2] }),
    part(box(1, 2, 0.2, 0.06), LOOK.red, { at: [0.3, 1.2, -2.23] }),
    part(ball(0.06, 1), LOOK.gold, { at: [-0.05, 1.2, -2.36] }),
    ...[-1.7, 2].flatMap((x) => [
      part(box(1.15, 1.1, 0.14, 0.06), LOOK.cream, { at: [x, 1.75, -2.2] }),
      part(box(0.92, 0.87, 0.18, 0.04), LOOK.glow, { at: [x, 1.75, -2.21] }),
      part(box(0.07, 0.9, 0.2, 0.02), LOOK.cream, { at: [x, 1.75, -2.22] }),
      part(box(0.95, 0.07, 0.2, 0.02), LOOK.cream, { at: [x, 1.75, -2.22] }),
      part(box(1.2, 0.24, 0.34, 0.07), LOOK.wood, { at: [x, 1.1, -2.38] }),
      ...each(4, (i) => part(puff(0.15, 1, i), i % 2 ? LOOK.red : LOOK.sprout, { at: [x - 0.42 + i * 0.28, 1.27, -2.4] })),
    ]),
    // Porch step and stone chimney.
    part(box(2.2, 0.24, 1.1, 0.08), LOOK.wood, { at: [0.3, 0.12, -2.9] }),
    ...each(16, (i) => part(puff(0.36, 1, i), LOOK.rock, { at: [-2 + (i % 2) * 0.42, 3.8 + Math.floor(i / 4) * 0.5, 0.75 + (i % 4 > 1 ? 0.45 : 0)] })),
    part(box(1.25, 0.2, 1.25, 0.08), LOOK.rock, { at: [-1.79, 5.7, 0.97] }),
  ));
}

// A board on two posts. Its face is drawn by the game, so it can count.
export function sign(texture) {
  const group = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.15), new THREE.MeshLambertMaterial({ map: texture }));
  face.position.set(0, 2, 0.115);
  face.receiveShadow = true;
  group.add(mesh(join(
    ...[-1.35, 1.35].flatMap((x) => [
      part(cylinder(0.09, 0.11, 2.6, 12), LOOK.wood, { at: [x, 1.2, -0.06] }),
      part(ball(0.13, 2), LOOK.red, { at: [x, 2.72, -0.06] }),
    ]),
    part(box(3.45, 1.45, 0.16, 0.08), LOOK.wood, { at: [0, 2, 0.02] }),
  )), face);
  return group;
}

export const cloud = join([[0, 0, 1], [1.1, -0.1, 0.8], [-1.15, -0.12, 0.75], [0.45, 0.45, 0.75], [-0.5, 0.4, 0.65], [2, -0.25, 0.5], [-2, -0.27, 0.45]]
  .map(([x, y, r], i) => part(sculpt(new THREE.IcosahedronGeometry(r, 3), (p) => { p.multiplyScalar(1 + Math.sin(p.x * 5) * Math.sin(p.y * 5 + 1) * Math.sin(p.z * 5) * 0.12); if (p.y < 0) p.y *= 0.3; }), LOOK.cloud, { at: [x, y * 1.4, (i % 3) * 0.3], scale: [1, 1.25, 1] })));


// Many of one thing, of which only those in sight are drawn. `shade` is a lighter shape that casts everybody's shadow.
export class Scatter {
  #shown = '';
  #sphere = new THREE.Sphere();

  // `places` are { matrix, color }. `reach` is how far off they still show.
  constructor(scene, geometry, material, places, { shade, reach = Infinity } = {}) {
    Object.assign(this, { places, reach });
    geometry.computeBoundingSphere();
    this.spheres = places.map(({ matrix }) => geometry.boundingSphere.clone().applyMatrix4(matrix));
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, places.length));
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    if (places[0]?.color) this.mesh.setColorAt(0, places[0].color);
    scene.add(this.mesh);
    if (!shade) return;
    const cast = shadowOnly(new THREE.InstancedMesh(shade, material, Math.max(1, places.length)));
    places.forEach(({ matrix }, i) => cast.setMatrixAt(i, matrix));
    if (this.mesh.instanceColor) places.forEach(({ color }, i) => cast.setColorAt(i, color));
    cast.frustumCulled = false;
    scene.add(cast);
  }

  update(frustum, eye) {
    const seen = [];
    for (let i = 0; i < this.places.length; i++) {
      const s = this.spheres[i];
      if (s.center.distanceTo(eye) - s.radius < this.reach && frustum.intersectsSphere(s)) seen.push(i);
    }
    this.mesh.visible = seen.length > 0;
    const key = seen.join();
    if (key === this.#shown) return;
    this.#shown = key;
    seen.forEach((i, n) => { this.mesh.setMatrixAt(n, this.places[i].matrix); if (this.places[i].color) this.mesh.setColorAt(n, this.places[i].color); });
    this.mesh.count = seen.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// Instances that are left out of the picture and only darken the ground: the first `shown` are drawn, all of them cast.
export function shadowOnly(mesh, shown = 0) {
  mesh.all = mesh.count;
  mesh.shown = shown;
  mesh.castShadow = true;
  let casting = false; // WebGPU calls onBeforeRender for shadows as well
  mesh.onBeforeRender = () => { if (!casting) mesh.count = mesh.shown; };
  mesh.onBeforeShadow = () => { casting = true; mesh.count = mesh.all; };
  mesh.onAfterShadow = () => { casting = false; };
  return mesh;
}
