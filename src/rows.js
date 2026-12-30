import * as THREE from 'three';
import { join } from './models.js';
import { art } from './art.js';
import { KINDS as ORDER } from './acres.js';

const { sin, cos } = Math;
const TURN = 2.39996;

const bear = (item, list) => list.map(({ at, turn = [0, 0, 0], s = 1 }) => {
  const g = item.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(s, s, s)));
  return g;
});
const around = (n, r, y, more = {}) => Array.from({ length: n }, (_, i) => ({ at: [cos(i * TURN) * r, typeof y === 'function' ? y(i) : y, sin(i * TURN) * r], turn: [0, i * 2, 0], ...more }));

function coarse(g, cell) {
  const { position, normal, color, skin } = g.attributes;
  const found = new Map();
  const of = new Uint32Array(position.count);
  const sums = [];
  for (let i = 0; i < position.count; i++) {
    const at = [position.getX(i), position.getY(i), position.getZ(i)];
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    const key = `${at.map((v) => Math.round(v / cell)).join()},${n[1] > 0},${n[0] > 0},${n[2] > 0}`;
    let k = found.get(key);
    if (k === undefined) { found.set(key, k = sums.length); sums.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); }
    of[i] = k;
    [...at, ...n, color.getX(i), color.getY(i), color.getZ(i), skin.getX(i), skin.getY(i), skin.getZ(i), 1].forEach((v, m) => { sums[k][m] += v; });
  }
  const index = [];
  const seen = new Set();
  for (let i = 0; i < g.index.count; i += 3) {
    const t = [0, 1, 2].map((k) => of[g.index.getX(i + k)]);
    const key = [...t].sort((a, b) => a - b).join();
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2] || seen.has(key)) continue;
    seen.add(key);
    index.push(...t);
  }
  const made = new THREE.BufferGeometry();
  const pick = (from) => new THREE.Float32BufferAttribute(sums.flatMap((s) => [0, 1, 2].map((k) => s[from + k] / s[12])), 3);
  made.setIndex(index);
  made.setAttribute('position', pick(0));
  made.setAttribute('normal', pick(3));
  made.setAttribute('color', pick(6));
  made.setAttribute('skin', pick(9));
  made.normalizeNormals();
  return made;
}
const plain = (g) => {
  const made = new THREE.BufferGeometry();
  made.setIndex(g.index);
  for (const name of ['position', 'normal', 'color', 'skin']) {
    const from = g.attributes[name];
    const to = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i++) { to[i * 3] = from.getX(i); to[i * 3 + 1] = from.getY(i); to[i * 3 + 2] = from.getZ(i); }
    made.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  return made;
};

const KINDS = {
  pumpkin: ['Pumpkins', [{ at: [0, -0.035, 0], s: 1.25 }], 1.5],
  corn: ['Corn', [{ at: [0.05, 0.85, 0.02], turn: [0, 0, -0.42], s: 1.1 }, { at: [-0.05, 1.05, -0.02], turn: [0, 1, 0.42], s: 1.1 }, { at: [0, 0.65, 0.05], turn: [0.45, 0, 0] }], 1.3],
  carrot: ['Carrots', [{ at: [0, -0.23, 0], s: 1.25 }], 1.75],
  strawberry: ['Strawberries', around(7, 0.36, 0.0, { s: 1.15 }), 2],
  tomato: ['Tomatoes', around(8, 0.2, (i) => 0.24 + i * 0.105), 1.45],
  sunflower: ['Sunflowers', [{ at: [0, 1.72, 0.04], turn: [1.15, 0, 0], s: 1.35 }], 1.3],
  watermelon: ['Watermelons', [{ at: [0, -0.02, 0], turn: [0, 0.4, 0], s: 1.3 }], 1.5],
};
export const crops = ORDER.map((id) => {
  const [name, list, size] = KINDS[id];
  let made = null;
  return {
    id, name, size,
    get near() { return (made ??= build(id, list)); },
  };
});
function borne(leaves, fruit) {
  const all = join(leaves, fruit);
  const from = leaves.attributes.position.count;
  all.setAttribute('borne', new THREE.BufferAttribute(Float32Array.from({ length: all.attributes.position.count }, (_, i) => Number(i >= from)), 1));
  return all;
}
function build(id, list) {
  const fruit = art[`${id}-small-tiny`] ?? art[`${id}-tiny`] ?? art[`${id}-small-far`];
  const leaves = art[`${id}-plant-far`];
  const thin = art[`${id}-plant-tiny`];
  fruit.computeBoundingSphere();
  const r = fruit.boundingSphere.radius;
  const wide = leaves.index.count > 5000 || !thin || thin.index.count > 1500;
  const far = id === 'strawberry' ? list.map((one) => ({ ...one, s: one.s * 1.4 })) : list;
  const tall = id === 'corn' || id === 'sunflower';
  const whole = art[`${id}-small`] ?? art[id];
  const less = art[`${id}-small-far`] ?? art[`${id}-far`];
  const levels = [
    borne(plain(art[`${id}-plant`]), bear(plain(whole), list)),
    borne(plain(leaves), bear(plain(less), list)),
    borne(plain(leaves), bear(plain(fruit), list)),
    borne(wide ? coarse(plain(thin ?? leaves), id === 'carrot' || id === 'tomato' ? 0.17 : 0.12) : plain(thin), bear(id === 'sunflower' ? plain(fruit) : coarse(plain(fruit), r * (id === 'tomato' ? 0.8 : 0.42)), far)),
    borne(coarse(plain(thin ?? leaves), tall ? 0.24 : 0.22), bear(coarse(plain(fruit), r * (id === 'tomato' ? 1 : 0.75)), far)),
  ];
  for (const g of levels) g.setAttribute('luck', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  return levels;
}
