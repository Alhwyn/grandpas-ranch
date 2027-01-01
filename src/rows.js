import * as THREE from 'three';
import { join } from './models.js';
import { art } from './art.js';
import { KINDS as ORDER } from './acres.js';

const { sin, cos, floor, abs, min, max } = Math;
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
  corn: ['Corn', Array.from({ length: 5 }, (_, i) => ({ at: [cos(i * TURN) * 0.1, 0.72 + i * 0.17, sin(i * TURN) * 0.1], turn: [0, -i * TURN, -0.95], s: 1.75 - i * 0.08 })), 1.36],
  carrot: ['Carrots', [{ at: [0, -0.23, 0], s: 1.25 }], 1.75],
  strawberry: ['Strawberries', around(7, 0.36, 0.0, { s: 1.15 }), 2],
  tomato: ['Tomatoes', around(8, 0.2, (i) => 0.24 + i * 0.105), 1.45],
  sunflower: ['Sunflowers', [{ at: [0, 1.72, 0.04], turn: [1.15, 0, 0], s: 1.35 }], 1.3],
  watermelon: ['Watermelons', [{ at: [0, -0.02, 0], turn: [0, 0.4, 0], s: 1.3 }], 1.5],
  greengrapes: ['Green grapes', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((i) => ({ at: i < 10 ? [-0.5 + floor(i / 2) * 0.25, 0.5 + (i * 3 % 5) * 0.13, (i % 2 ? 0.27 : -0.27)] : [-0.42 + (i - 10) * 0.28, 1.17, (i % 2 ? 0.17 : -0.17)], turn: [0, i * 1.7, 0], s: 1.5 })), 1.48, 'grapes'],
};
export const crops = [...ORDER, 'greengrapes'].map((id) => {
  const [name, list, size, shares = id] = KINDS[id] ?? ['Wheat', null, 1.02];
  let made = null;
  return {
    id, name, size,
    get near() { return (made ??= list ? build(id, list, shares) : wheat()); },
  };
});
function borne(leaves, fruit) {
  const all = join(leaves, fruit);
  const from = leaves.attributes.position.count;
  all.setAttribute('borne', new THREE.BufferAttribute(Float32Array.from({ length: all.attributes.position.count }, (_, i) => Number(i >= from)), 1));
  return all;
}
function trellis(plant) {
  const { position } = plant.attributes;
  const { index } = plant;
  const roots = new Map();
  const of = Array.from({ length: position.count }, (_, i) => {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 2000)).join();
    if (!roots.has(key)) roots.set(key, i);
    return roots.get(key);
  });
  const top = (i) => { while (of[i] !== i) i = of[i] = of[of[i]]; return i; };
  for (let i = 0; i < index.count; i += 3) { const a = top(index.getX(i)); for (const k of [1, 2]) of[top(index.getX(i + k))] = a; }
  const boxes = new Map();
  for (let i = 0; i < position.count; i++) {
    const root = top(i);
    const box = boxes.get(root) ?? boxes.set(root, [9, -9, 9, -9]).get(root);
    box[0] = min(box[0], position.getX(i)); box[1] = max(box[1], position.getX(i)); box[2] = min(box[2], position.getY(i)); box[3] = max(box[3], position.getY(i));
  }
  const stiff = (i) => { const [a, b, c, d] = boxes.get(top(i)); return (b - a < 0.12 && d - c > 1.2) || (b - a > 1.1 && d - c < 0.06); };
  const some = (want) => { const made = plant.clone(); made.setIndex(Array.from({ length: index.count / 3 }, (_, t) => t * 3).filter((t) => stiff(index.getX(t)) === want).flatMap((t) => [0, 1, 2].map((k) => index.getX(t + k)))); return made; };
  const vine = some(false);
  for (let i = 0; i < position.count; i++) { const z = vine.attributes.position.getZ(i); vine.attributes.position.setZ(i, z * (abs(z) > 0.03 ? 2.1 : 1)); }
  return { vine, posts: some(true) };
}
function vineyard(levels, plants) {
  return levels.map((g, i) => {
    const posts = coarse(plants[i], i > 2 ? 0.09 : 0.01);
    posts.setAttribute('borne', new THREE.BufferAttribute(new Float32Array(posts.attributes.position.count).fill(2), 1));
    return join(g, posts);
  });
}
const spread = (across) => Array.from({ length: across * across }, (_, i) => {
  const wild = (k) => abs(sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
  const step = 1.66 / across;
  return { at: [(i % across + 0.2 + wild(1) * 0.6) * step - 0.83, 0, (floor(i / across) + 0.2 + wild(2) * 0.6) * step - 0.83], turn: [(wild(3) - 0.5) * 0.22, wild(4) * 1.6 - 0.8, (wild(5) - 0.5) * 0.22], s: 0.88 + wild(6) * 0.26 };
});
function mean(g, top) {
  const { position, color, skin } = g.attributes;
  const sum = [0, 0, 0, 0, 0, 0];
  let many = 0;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < top[0] || position.getY(i) > top[1]) continue;
    [color.getX(i), color.getY(i), color.getZ(i), skin.getX(i), skin.getY(i), skin.getZ(i)].forEach((v, k) => { sum[k] += v; });
    many++;
  }
  return sum.map((v) => v / many);
}
function spindle(rows, sides, tint) {
  const all = { position: [], normal: [], color: [], skin: [] };
  const index = [];
  rows.forEach(([x, y, r], j) => {
    for (let k = 0; k < sides; k++) {
      const a = k / sides * Math.PI * 2;
      all.position.push(x + cos(a) * r, y, sin(a) * r);
      all.normal.push(cos(a) * 0.8, 0.6, sin(a) * 0.8);
      const some = tint[min(j, tint.length - 1)];
      all.color.push(...some.slice(0, 3));
      all.skin.push(...some.slice(3));
      const [p, q] = [(j - 1) * sides + k, (j - 1) * sides + (k + 1) % sides];
      if (j) index.push(p, p + sides, q, q, p + sides, q + sides);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  for (const [name, list] of Object.entries(all)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return g;
}
export const ear = () => join(...bear(plain(art['fleet-wheat-stalk']), SHEAF), ...bear(plain(art['fleet-wheat-ear']), SHEAF).map((g) => g.translate(0, 0, 0.02)));
const SHEAF = [-3, -2, -1, 0, 1, 2, 3].map((k) => ({ at: [k * 0.022, abs(k) * -0.03, (k % 2) * 0.03], turn: [0, k < 0 ? Math.PI : 0, -abs(k) * 0.1], s: 1 }));
function wheat() {
  const [stalk, far, head, less] = ['stalk', 'stalk-far', 'ear', 'ear-far'].map((name) => plain(art[`fleet-wheat-${name}`]));
  const [low, high, gold] = [mean(stalk, [0, 0.3]), mean(stalk, [0.5, 1]), mean(head, [0, 2])];
  const stem = (r) => spindle([[0, 0, r], [0.03, 0.95, r * 0.6]], 3, [low, high]);
  const grain = (r) => spindle([[0.03, 0.86, r * 0.3], [0.07, 1.0, r], [0.13, 1.16, r * 0.1]], 3, [gold]);
  const field = (a, b, across) => borne(join(...bear(a, spread(across))), join(...bear(b, spread(across))));
  const levels = [field(stalk, head, 6), field(far, less, 6), field(stem(0.03), less, 6), field(stem(0.05), grain(0.085), 5), field(stem(0.075), grain(0.13), 4), field(stem(0.1), grain(0.17), 3)];
  for (const g of levels) g.setAttribute('luck', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  return levels;
}
const TASSEL = new THREE.Color('#f2b632');
const golden = (g) => { const { color } = g.attributes; for (let i = 0; i < color.count; i++) if (color.getY(i) < color.getX(i) * 1.15) color.setXYZ(i, min(1, color.getX(i) * 1.25), color.getY(i) * 1.25, color.getZ(i)); return g; };
function facing(g, k) {
  const { position, color, borne: kind } = g.attributes;
  const big = [1.15, 1.4, 1.6][k];
  for (let i = 0; i < position.count; i++) {
    if (!kind.getX(i)) continue;
    position.setXYZ(i, position.getX(i) * big, 1.74 + (position.getY(i) - 1.72) * big, 0.04 + (position.getZ(i) - 0.04) * big);
    const petal = [0, 0.45, 0.75][k];
    color.setXYZ(i, color.getX(i) + (PETAL.r - color.getX(i)) * petal, color.getY(i) + (PETAL.g - color.getY(i)) * petal, color.getZ(i) + (PETAL.b - color.getZ(i)) * petal);
  }
}
const PETAL = new THREE.Color('#ffc928');
function tasseled(g) {
  const { position, color } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const k = min(1, max(0, (position.getY(i) - 1.66) / 0.08));
    if (!k) continue;
    position.setXYZ(i, position.getX(i) * (1 + k * 1.1), position.getY(i) + k * 0.06, position.getZ(i) * (1 + k * 1.1));
    color.setXYZ(i, color.getX(i) + (TASSEL.r - color.getX(i)) * k, color.getY(i) + (TASSEL.g - color.getY(i)) * k, color.getZ(i) + (TASSEL.b - color.getZ(i)) * k);
  }
  return g;
}
function build(id, list, shares) {
  const fruit = art[`${id}-small-tiny`] ?? art[`${id}-tiny`] ?? art[`${id}-small-far`];
  const parted = shares === id ? null : [art[`${shares}-plant`], art[`${shares}-plant-far`]].map((g) => trellis(plain(g)));
  const leafy = (g) => (g && id === 'corn' ? tasseled(plain(g)) : g);
  const near = parted?.[0].vine ?? leafy(art[`${id}-plant`]);
  const leaves = parted?.[1].vine ?? leafy(art[`${id}-plant-far`]);
  const thin = leafy(art[`${id}-plant-tiny`]);
  fruit.computeBoundingSphere();
  const r = fruit.boundingSphere.radius;
  const wide = leaves.index.count > 5000 || !thin || thin.index.count > 1500;
  const far = id === 'strawberry' ? list.map((one) => ({ ...one, s: one.s * 1.4 })) : id === 'corn' ? list.map(({ at: [x, y, z], turn, s }) => ({ at: [x * 1.6, y + 0.32, z * 1.6], turn, s: s * 1.3 })) : parted ? list.map(({ at: [x, y, z], turn, s }) => ({ at: [x, y + 0.2, z * 1.7], turn, s: s * 1.45 })) : list;
  const few = parted ? far.filter((_, i) => i > 9 || i % 2 === 0).map((one) => ({ ...one, s: one.s * 1.15 })) : far;
  const least = parted ? few.filter((_, i) => i > 4 || i % 2 === 0).map((one) => ({ ...one, s: one.s * 1.1 })) : few.length > 4 ? few.filter((_, i) => i % 3 !== 1).map((one) => ({ ...one, s: one.s * 1.15 })) : few;
  const tall = id === 'corn' || id === 'sunflower';
  const whole = art[`${id}-small`] ?? art[id];
  const less = art[`${id}-small-far`] ?? art[`${id}-far`];
  const levels = [
    borne(plain(near), bear(plain(whole), list)),
    borne(plain(leaves), bear(plain(less), list)),
    borne(plain(leaves), bear(plain(fruit), list)),
    borne(wide ? coarse(plain(thin ?? leaves), parted ? 0.26 : id === 'carrot' || id === 'tomato' ? 0.17 : 0.12) : plain(thin), bear(id === 'sunflower' ? plain(fruit) : coarse(plain(fruit), r * (parted ? 1.3 : id === 'tomato' ? 0.8 : 0.42)), far)),
    borne(coarse(plain(thin ?? leaves), parted ? 0.4 : tall ? 0.3 : 0.27), bear(coarse(plain(fruit), r * (parted ? 2.3 : 1)), few)),
    borne(coarse(plain(thin ?? leaves), parted ? 0.85 : tall ? 0.4 : 0.36), bear(coarse(plain(fruit), r * (parted ? 3.4 : 1.15)), least)),
  ];
  if (id === 'corn') levels.forEach(golden);
  if (id === 'sunflower') levels.slice(3).forEach(facing);
  if (parted) for (const g of levels.slice(3)) { const { color, borne: kind } = g.attributes; for (let i = 0; i < color.count; i++) if (kind.getX(i)) color.setXYZ(i, min(1, color.getX(i) * 1.7), min(1, color.getY(i) * 1.45), color.getZ(i) * 1.5); }
  const done = parted ? vineyard(levels, [0, 1, 1, 1, 1, 1].map((k) => parted[k].posts)) : levels;
  for (const g of done) g.setAttribute('luck', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  return done;
}
