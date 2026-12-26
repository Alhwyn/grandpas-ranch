// The buildings, the truck, the balloon and the people, built from the same soft shapes.
import * as THREE from 'three';
import { LOOK } from './look.js';
import { part, sculpt, join, cylinder, ball, box, pill, ring, each, puff, mesh, foliage, sculpture } from './models.js';
import { art } from './art.js';

const { PI, sin, cos } = Math;
const BLUE = ['#3f7a86', '#7fb9b8'];
const WHITE = ['#d9c9ae', '#fff6e2'];

export function barn() {
  const wall = new THREE.Shape([[-3.6, 0], [3.6, 0], [3.6, 3.2], [2.5, 5.2], [0, 6.4], [-2.5, 5.2], [-3.6, 3.2]].map(([x, y]) => new THREE.Vector2(x, y)));
  const body = new THREE.ExtrudeGeometry(wall, { depth: 9, bevelEnabled: false }).translate(0, 0, -4.5);
  const roof = [[3.95, 2.85, 2.45, 5.3], [2.6, 5.2, -0.05, 6.55]].flatMap(([ax, ay, bx, by]) => [-1, 1].map((s) => {
    const length = Math.hypot(ax - bx, ay - by) + 0.15;
    return part(box(length, 0.22, 9.9, 0.08), LOOK.roof, { at: [s * (ax + bx) / 2, (ay + by) / 2 + 0.1, 0], turn: [0, 0, s * Math.atan2(ay - by, ax - bx) + (s < 0 ? PI : 0)] });
  }));
  const planks = [-1, 1].flatMap((s) => each(15, (i) => part(box(0.05, 3.1, 0.07, 0.02), LOOK.red, { at: [s * 3.62, 1.6, -4.2 + i * 0.6] })));
  const front = 4.55;
  const beam = (x, y, w, h, turn = 0) => part(box(w, h, 0.12, 0.04), WHITE, { at: [x, y, front], turn: [0, 0, turn] });
  return mesh(join(
    part(body, LOOK.red), roof, planks,
    part(box(3, 3.1, 0.1, 0.03), LOOK.red, { at: [0, 1.55, front - 0.02] }),
    beam(0, 3.15, 3.4, 0.2), beam(-1.6, 1.55, 0.2, 3.2), beam(1.6, 1.55, 0.2, 3.2), beam(0, 1.55, 0.14, 3.1),
    ...[-0.78, 0.78].flatMap((x) => [beam(x, 1.55, 0.14, 3.35, 0.45), beam(x, 1.55, 0.14, 3.35, -0.45)]),
    part(cylinder(0.62, 0.62, 0.14, 24), WHITE, { at: [0, 4.7, front], turn: [PI / 2, 0, 0] }),
    part(cylinder(0.48, 0.48, 0.18, 24), LOOK.glow, { at: [0, 4.7, front], turn: [PI / 2, 0, 0] }),
    part(box(0.08, 1, 0.2, 0.02), WHITE, { at: [0, 4.7, front] }), part(box(1, 0.08, 0.2, 0.02), WHITE, { at: [0, 4.7, front] }),
    // Hay by the door.
    ...[[-2.6, 0.45, 5.6, 0.2], [-2.5, 1.25, 5.6, 0.5], [-3.7, 0.45, 5.5, -0.1]].map(([x, y, z, a]) => part(box(1.25, 0.8, 0.85, 0.12), ['#c89a3c', '#f0d078'], { at: [x, y, z], turn: [0, a, 0] })),
  ));
}

export function windmill() {
  const group = new THREE.Group();
  group.add(mesh(join(
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => part(cylinder(0.07, 0.1, 8.1, 8), LOOK.wood, { at: [x * 0.72, 4, z * 0.72], turn: [z * -0.1, 0, x * 0.1] })),
    ...[1.4, 3.2, 5, 6.6].flatMap((y) => { const w = 1.15 - y * 0.1; return [0, 1, 2, 3].map((k) => part(box(w * 2, 0.09, 0.09, 0.02), LOOK.wood, { at: [cos(k * PI / 2) * w, y, sin(k * PI / 2) * w], turn: [0, PI / 2 - k * PI / 2, 0] })); }),
    part(box(1.1, 0.14, 1.1, 0.04), LOOK.wood, { at: [0, 7.9, 0] }),
    part(box(0.35, 0.4, 0.9, 0.1), LOOK.steel, { at: [0, 8.3, 0] }),
    part(box(0.06, 0.95, 1.2, 0.02), LOOK.red, { at: [0, 8.35, -1.35] }), part(cylinder(0.04, 0.04, 1.2, 6), LOOK.dark, { at: [0, 8.3, -0.7], turn: [PI / 2, 0, 0] }),
  )));
  const spin = mesh(join(
    part(ring(0.75, 0.03), LOOK.steel), part(ring(1.5, 0.03), LOOK.steel), part(ball(0.16, 2), LOOK.red),
    ...each(14, (i, a) => part(box(0.34, 1.25, 0.03, 0.01), WHITE, { at: [cos(a) * 1.1, sin(a) * 1.1, 0], turn: [0, 0.5, a - PI / 2] })),
  ));
  spin.position.set(0, 8.3, 0.6);
  group.add(spin);
  group.userData.spin = spin;
  return group;
}

export function truck() {
  const wheel = (x, z) => [
    part(ring(0.3, 0.13), LOOK.dark, { at: [x, 0.42, z], turn: [0, PI / 2, 0] }),
    part(cylinder(0.22, 0.22, 0.16, 18), WHITE, { at: [x, 0.42, z], turn: [0, 0, PI / 2] }),
    part(ball(0.07, 1), LOOK.steel, { at: [x + Math.sign(x) * 0.09, 0.42, z] }),
  ];
  return mesh(join(
    part(box(1.55, 0.5, 4.3, 0.16), BLUE, { at: [0, 0.75, 0] }),
    part(box(1.3, 0.55, 1.3, 0.24), BLUE, { at: [0, 1.05, 1.5] }),
    part(box(1.6, 0.95, 1.25, 0.26), BLUE, { at: [0, 1.4, 0.35] }),
    part(box(1.72, 0.1, 1.4, 0.05), WHITE, { at: [0, 1.88, 0.35] }),
    part(box(1.34, 0.46, 0.06, 0.03), LOOK.glass, { at: [0, 1.55, 0.98], turn: [-0.08, 0, 0] }),
    ...[-1, 1].map((x) => part(box(0.05, 0.44, 0.8, 0.02), LOOK.glass, { at: [x * 0.79, 1.55, 0.35] })),
    ...[-1, 1].map((x) => part(ball(0.15, 2), LOOK.glow, { at: [x * 0.52, 1.0, 2.14], scale: [1, 1, 0.5] })),
    ...each(5, (i) => part(box(0.5, 0.04, 0.06, 0.02), LOOK.steel, { at: [0, 0.86 + i * 0.08, 2.17] })),
    part(box(1.75, 0.14, 0.14, 0.06), LOOK.steel, { at: [0, 0.55, 2.2] }),
    ...[-1, 1].flatMap((x) => [part(sculpt(pill(0.24, 0.7), (p) => { p.y = Math.max(p.y, -0.8); }), BLUE, { at: [x * 0.74, 0.74, 1.3], turn: [PI / 2, 0, 0], scale: [0.8, 1, 0.9] }), part(sculpt(pill(0.24, 0.7), () => {}), BLUE, { at: [x * 0.74, 0.74, -1.35], turn: [PI / 2, 0, 0], scale: [0.8, 1, 0.9] })]),
    // The wooden bed.
    part(box(1.5, 0.08, 2, 0.02), LOOK.wood, { at: [0, 1.02, -1.25] }),
    ...[0, 1, 2].flatMap((i) => [...[-1, 1].map((x) => part(box(0.06, 0.16, 2.05, 0.02), LOOK.wood, { at: [x * 0.78, 1.14 + i * 0.22, -1.25] })), part(box(1.5, 0.16, 0.06, 0.02), LOOK.wood, { at: [0, 1.14 + i * 0.22, -2.26] })]),
    ...[[-0.4, -0.8], [0.35, -0.9], [-0.35, -1.7], [0.4, -1.75]].map(([x, z], i) => part(box(0.62, 0.42, 0.62, 0.05), i % 2 ? LOOK.wood : ['#7d5434', '#b98350'], { at: [x, 1.28, z], turn: [0, i * 0.2 - 0.2, 0] })),
    wheel(-0.78, 1.3), wheel(0.78, 1.3), wheel(-0.78, -1.35), wheel(0.78, -1.35),
  ));
}

export const mailbox = () => mesh(join(
  part(box(0.12, 1.05, 0.12, 0.03), LOOK.wood, { at: [0, 0.52, 0] }),
  part(sculpt(new THREE.CylinderGeometry(0.2, 0.2, 0.62, 22, 1), (p) => { if (p.z > 0.06) p.z = 0.14; p.z = -p.z; p.x = -p.x; }), LOOK.red, { at: [0, 1.18, 0], turn: [PI / 2, 0, 0] }),
  part(box(0.04, 0.34, 0.05, 0.01), LOOK.gold, { at: [0.23, 1.36, 0.1] }), part(box(0.04, 0.13, 0.18, 0.01), LOOK.gold, { at: [0.23, 1.48, 0.16] }),
));

// The roadside stand. People come to its front, +z, and whoever serves stands behind it.
export const CRATES = Array.from({ length: 8 }, (_, i) => [-1.96 + i * 0.56, 1.05, 0.62]);
// A fruit table stands at each end of the stand, three steps of three baskets; see art/machines.py.
export const TABLES = [-3.95, 3.95];
const DEEP = 0.42;
for (const at of TABLES) for (const [y, z] of [[0.62, 0.5], [0.9, 0.1], [1.18, -0.3]]) for (const x of [-0.6, 0, 0.6]) CRATES.push([at + x, y + 0.02, DEEP + z]);
// Loose leaves come out pale, to be tinted by the trees. Here they get their green directly.
function green(leaves) {
  const tint = new THREE.Color(LOOK.leaf[1]);
  const { color } = leaves.attributes;
  for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * tint.r, color.getY(i) * tint.g, color.getZ(i) * tint.b);
  return leaves;
}

export function stand() {
  const fixed = new THREE.Group();
  fixed.add(sculpture(art.stand, art['stand-far'], 16));
  // What each step of SHOPS adds, and where its till stands.
  const steps = [
    [['stand-till', [2.28, 1.035, 0.34]]],
    [['stand-sides', [0, 0, 0]], ['stand-till', [-2.28, 1.035, 0.34]]],
    [['stand-kiosk', [-5.6, 0, 1.0]], ['stand-till', [-5.6, 1.0, 1.15]]],
    [['stand-hall', [0, 0, 0]], ['stand-kiosk', [5.6, 0, 1.0]], ['stand-till', [5.6, 1.0, 1.15]]],
  ].map((list) => { const step = new THREE.Group(); for (const [name, at] of list) { const m = sculpture(art[name], art[`${name}-far`], name === 'stand-till' ? 9 : 16); m.position.set(...at); step.add(m); } fixed.add(step); return step; });
  const tables = TABLES.map((x) => { const table = sculpture(art.table, art['table-far']); table.position.set(x, 0, DEEP); return table; });
  fixed.add(...tables);
  const broken = mesh(join(
    ...[-2.5, 2.5].map((x) => part(box(0.16, 2.4, 0.16, 0.04), LOOK.wood, { at: [x, 1.1, 1.1], turn: [0.1, 0, x * 0.06] })),
    part(box(0.16, 2.8, 0.16, 0.04), LOOK.wood, { at: [-2.5, 1.35, -1], turn: [-0.1, 0, 0.08] }),
    part(box(3.2, 0.12, 0.95, 0.05), ['#6f5747', '#a58c70'], { at: [-0.9, 0.8, 0.62], turn: [0, 0, 0.13] }),
    ...each(8, (i) => part(box(0.3, 0.06, 1.9 + (i % 3) * 0.4, 0.02), ['#6f5747', '#a58c70'], { at: [-1.8 + i * 0.52, 0.08 + (i % 3) * 0.05, 0.1 + (i % 2) * 0.5], turn: [0, i * 0.7, 0.04] })),
    ...each(5, (i) => part(box(0.47, 0.7 - (i % 2) * 0.2, 0.07, 0.02), BLUE, { at: [-2.2 + i * 0.6, 0.3, 1.02], turn: [0, 0, (i % 3 - 1) * 0.12] })),
    ...[-1.6, 0.5, 1.9].flatMap((x, i) => [part(puff(0.32, 1, i), LOOK.weeds, { at: [x, 0.2, 1.4] }), green(foliage(0.32, 60, [x, 0.2, 1.4], [1, 1, 1], 0.2))]).flat().map((g) => { g.deleteAttribute('leaf'); g.setAttribute('leaf', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; }),
  ));
  const group = new THREE.Group();
  group.add(fixed, broken);
  // Shows it as it is after `level` steps.
  const show = (level) => steps.forEach((step, i) => { step.visible = i <= level; });
  show(0);
  group.userData = { fixed, broken, tables, show };
  return group;
}

export const fence = join(
  part(box(0.16, 1.15, 0.16, 0.04), LOOK.wood, { at: [0, 0.55, 0] }),
  ...[0.45, 0.88].map((y, i) => part(box(3, 0.13, 0.07, 0.03), LOOK.wood, { at: [1.5, y, 0.04], turn: [0, 0, i ? 0.02 : -0.02] })),
);

export const cottage = join(
  part(box(6, 3, 5, 0.1), WHITE, { at: [0, 1.5, 0] }),
  part(new THREE.CylinderGeometry(0.1, 4.6, 2.8, 4, 1), LOOK.roof, { at: [0, 4.3, 0], turn: [0, PI / 4, 0], scale: [1.12, 1, 0.95] }),
  part(box(0.8, 1.8, 0.8, 0.05), LOOK.rock, { at: [1.6, 4.8, 0.4] }),
  ...[-1.7, 1.7].map((x) => part(box(1, 1, 0.1, 0.03), LOOK.glow, { at: [x, 1.7, 2.5] })), part(box(1, 2, 0.1, 0.03), LOOK.red, { at: [0, 1, 2.5] }),
);

// ---- The balloon ----

export const RIM = 1.12; // height of the basket
export function balloon() {
  const group = new THREE.Group();
  const weave = (h, r, color) => sculpt(new THREE.CylinderGeometry(r, r * 0.9, h, 48, 10, true), (p) => {
    const a = Math.atan2(p.z, p.x);
    const k = 1 + 0.018 * sin(a * 24) * (Math.round(p.y / h * 10) % 2 ? 1 : -1);
    const square = 1 / Math.max(Math.abs(cos(a)), Math.abs(sin(a))) ** 0.35;
    p.x *= k * square; p.z *= k * square;
  });
  const basket = mesh(join(
    part(weave(1.05, 1.0), ['#8a5a30', '#d9a866'], { at: [0, 0.56, 0] }), part(weave(1.05, 0.95), ['#7a4d2a', '#c08d52'], { at: [0, 0.56, 0] }),
    part(sculpt(new THREE.TorusGeometry(1.0, 0.075, 10, 48), (p) => { const a = Math.atan2(p.y, p.x); const q = 1 / Math.max(Math.abs(cos(a)), Math.abs(sin(a))) ** 0.35; p.x *= q; p.y *= q; }), ['#6b3a24', '#a5613c'], { at: [0, RIM, 0], turn: [PI / 2, 0, 0] }),
    part(cylinder(1.02, 0.95, 0.1, 32), LOOK.wood, { at: [0, 0.06, 0] }),
    ...each(6, (i, a) => part(pill(0.13, 0.26), LOOK.cream, { at: [cos(a + 0.4) * 1.14, 0.72, sin(a + 0.4) * 1.14] })),
  ));
  basket.material = basket.material.clone();
  basket.material.side = THREE.DoubleSide;
  const ropes = mesh(join(
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => part(cylinder(0.035, 0.035, 2, 8), LOOK.wood, { at: [x * 0.78, 2.05, z * 0.78] })),
    part(ring(0.55, 0.04), LOOK.steel, { at: [0, 3.02, 0], turn: [PI / 2, 0, 0] }),
    ...[0, PI / 2].map((a) => part(box(2.25, 0.07, 0.07, 0.02), LOOK.steel, { at: [0, 3.02, 0], turn: [0, PI / 4 + a, 0] })),
    ...each(16, (i, a) => part(cylinder(0.014, 0.014, 3.05, 5), LOOK.cream, { at: [0, 0, 0] })
      .applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.24)).applyMatrix4(new THREE.Matrix4().makeTranslation(1.46, 4.5, 0)).applyMatrix4(new THREE.Matrix4().makeRotationY(a))),
  ));
  const burner = mesh(join(
    part(cylinder(0.2, 0.26, 0.42, 20), LOOK.gold, { at: [0, 3.1, 0] }), part(ring(0.24, 0.035), LOOK.gold, { at: [0, 3.32, 0], turn: [PI / 2, 0, 0] }),
    part(ring(0.3, 0.025), LOOK.steel, { at: [0, 3.0, 0], turn: [PI / 2, 0, 0] }), ...each(4, (i, a) => part(cylinder(0.02, 0.02, 0.5, 6), LOOK.gold, { at: [cos(a) * 0.26, 3.05, sin(a) * 0.26] })),
  ));
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.7, 14, 6, true).translate(0, 0.85, 0),
    new THREE.MeshBasicMaterial({ color: '#ffc45c', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  flame.position.y = 3.35;
  flame.visible = false;

  // Pumpkin-lobed cloth in bold stripes, with a zigzag band.
  const profile = [[1.75, 5.8], [2.5, 6.9], [3.9, 8.7], [5.3, 10.7], [6.3, 12.9], [6.7, 15], [6.4, 17.1], [5.4, 19], [3.9, 20.4], [2.1, 21.2], [0.02, 21.5]].map(([x, y]) => new THREE.Vector2(x, y));
  const GORES = 24;
  const cloth = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(40), GORES * 6).toNonIndexed();
  cloth.deleteAttribute('uv');
  const { position } = cloth.attributes;
  const paints = [LOOK.red[1], '#fff3d9', LOOK.gold[1], '#fff3d9', '#4f93a0', '#fff3d9'].map((h) => new THREE.Color(h));
  const colors = new Float32Array(position.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 3) {
    p.set(0, 0, 0);
    for (let k = 0; k < 3; k++) { p.x += position.getX(i + k) / 3; p.y += position.getY(i + k) / 3; p.z += position.getZ(i + k) / 3; }
    const gore = (Math.atan2(p.z, p.x) / (PI * 2) + 1) * GORES;
    const tooth = Math.abs(gore % 1 - 0.5) * 1.6;
    const banded = p.y > 13.2 + tooth && p.y < 15 + tooth;
    const paint = paints[(Math.floor(gore) + (banded ? 1 : 0)) % 6];
    for (let k = 0; k < 3; k++) paint.toArray(colors, (i + k) * 3);
  }
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const k = 0.965 + 0.05 * Math.abs(sin(Math.atan2(p.z, p.x) * GORES / 2));
    position.setXYZ(i, p.x * k, p.y, p.z * k);
  }
  cloth.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  cloth.computeVertexNormals();
  const envelope = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, emissive: '#ff9d45', emissiveIntensity: 0 }));
  envelope.castShadow = true;

  // What grandpa left: a platform, a hoop and three ropes.
  const start = mesh(join(
    part(cylinder(2.7, 2.8, 0.22, 40), LOOK.wood, { at: [0, 0, 0] }),
    ...each(8, (i, a) => part(cylinder(0.1, 0.12, 0.8, 10), LOOK.wood, { at: [cos(a) * 2.5, 0.35, sin(a) * 2.5] })),
  ));
  const frame = mesh(join(
    part(ring(0.95, 0.05), LOOK.wood, { at: [0, 0.2, 0], turn: [PI / 2, 0, 0] }), part(ring(1.0, 0.05), LOOK.wood, { at: [0, 0.75, 0], turn: [PI / 2 + 0.06, 0, 0] }),
    ...each(12, (i, a) => (i % 4 === 3 ? [] : [part(cylinder(0.025, 0.03, 0.95, 6), LOOK.wood, { at: [cos(a), 0.55, sin(a)] })])),
    ...each(3, (i) => part(ring(0.22, 0.03), LOOK.cream, { at: [1.5, 0.16 + i * 0.05, 0.9], turn: [PI / 2, 0, 0] })),
  ));
  const flying = new THREE.Group();
  flying.position.y = 0.12;
  flying.add(basket, ropes, burner, flame, envelope);
  group.add(start, frame, flying);
  group.userData = { flying, frame, flame, envelope, pieces: [basket, ropes, burner, envelope] };
  return group;
}

// ---- People ----

const SKINS = ['#eda878', '#c07c4a', '#8f5633', '#f2b98d', '#744529', '#d6935f'];
const HAIRS = ['#3a2219', '#6b3c20', '#a8622a', '#e2ae4e', '#b9b3ae', '#8f3520', '#221c22'];
const TOPS = ['#d2452f', '#2f8f9c', '#f0a52a', '#6fa63a', '#8f5fa8', '#f0dcae', '#e0708a', '#3a72b8', '#d9743a'];
const LEGS = ['#3f6396', '#7a5638', '#4a4460', '#8f7a4c'];
const CREW = { keeper: '#f3e2b8', waterer: '#2f8f9c', picker: '#d2452f', planter: '#f0a52a' };
const at = (list, n) => list[Math.floor(n) % list.length];
const LOOKS = 50; // as many as there are names
const small = (n) => n % LOOKS % 11 === 5; // the children
const made = new Map();

// A piece from art/people.py in one colour.
function piece(name, hex, end = '') {
  const g = art[name + end].clone();
  if (!hex) return g;
  const tint = new THREE.Color(hex);
  const { color } = g.attributes;
  for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * tint.r, color.getY(i) * tint.g, color.getZ(i) * tint.b);
  return g;
}

// Several pieces as one, each [name, tint].
export const dressed = (list, end = '') => join(list.map(([name, hex]) => piece(name, hex, end)));

// One geometry, or a [near, far] pair that changes with the distance.
export function figure(geometry, far = 7.5) {
  if (!Array.isArray(geometry)) return sculpture(geometry);
  const lod = new THREE.LOD();
  geometry.forEach((g, i) => lod.addLevel(sculpture(g), i * far, 0.1));
  return lod;
}

// The special helpers, each in a coat of their own.
const SPECIAL = {
  crier: { face: 'broad', skin: '#8f5633', eyes: 'brown', hair: ['short', '#3a2219'], more: [['moustache', '#3a2219'], ['hat-tricorn']], coat: '#d2452f', legs: '#efe3c6', hold: 'bell' },
  bloom: { face: 'long', skin: '#f2b98d', eyes: 'blue', hair: ['wild', '#f3f0f2'], more: [['moustache', '#f3f0f2'], ['goggles']], coat: '#f6f1e6', legs: '#4a4460', hold: 'flask' },
  gale: { face: 'round', skin: '#eda878', eyes: 'green', hair: ['braids', '#b8502a'], more: [['hat-rain']], coat: '#f2b21f', legs: '#3f6396', hold: 'spyglass' },
  grandpa: { face: 'broad', skin: '#e9a578', eyes: 'blue', hair: ['ring', '#f4f1ee'], more: [['beard', '#f4f1ee'], ['glasses'], ['hat-straw'], ['hat-band', '#d2452f'], ['overalls', '#3f6aa6'], ['studs']], coat: '#d2452f', wear: 'shirt-plaid', legs: '#3f6aa6' },
  pepper: { face: 'round', skin: '#6f4128', eyes: 'brown', hair: ['curly', '#2a1a16'], more: [['hat-cook'], ['apron', '#fff6e6']], coat: '#3a9a94', wear: 'dress', legs: '#8a4a6a', hold: 'spoon' },
};

// The look of person number `n`. A `job` dresses them for work.
function parts(n, job) {
  const key = `${n % LOOKS}-${job ?? ''}`;
  if (made.has(key)) return made.get(key);
  let set;
  if (job === 'taxman' || job === 'paid' || job === 'guest') { // Mr. Pinch, see art/pinch.py. Once he is paid there is somebody in there. A guest has taken his hat off.
    const both = (...names) => ['', '-far'].map((end) => join(names.map((name) => art[name + end])));
    set = { body: { taxman: both('pinch-body', 'pinch-cold', 'pinch-hat'), paid: both('pinch-body', 'pinch-warm', 'pinch-hat'), guest: both('pinch-body', 'pinch-warm') }[job], leg: both('pinch-leg'), arm: both('pinch-arm'), wide: 0.385, splay: 0.62 };
  } else if (job === 'eater') { // The same Mr. Pinch without a head, for the book: his mouth opens, see `gape` in src/intro.js.
    set = { body: art['pinch-trunk'], leg: art['pinch-leg'], arm: art['pinch-arm'], wide: 0.385, splay: 0.62 };
  } else if (SPECIAL[job]) {
    const { face, skin, eyes, hair: [style, hair], more, coat, legs, wear = 'coat' } = SPECIAL[job];
    const both = (list) => ['', '-far'].map((end) => join(list.map(([name, hex]) => piece(name, hex, end))));
    set = {
      body: both([[`face-${face}`, skin], [`eyes-${eyes}`], ['brows', hair], [`hair-${style}`, hair], ...more, ['trousers', legs], [wear, coat]]),
      leg: both([['leg', legs], ['boot']]), arm: both([['sleeve', coat], ['forearm', skin]]), wide: 0.255,
    };
  } else {
    const k = n % LOOKS;
    const i = Math.floor(k / 2); // counts within each half of the names
    const soft = k % 2 === 0;
    const tone = i * 5 + k % 2 * 2 + i / 6;
    const skin = at(SKINS, tone);
    const top = CREW[job] ?? at(TOPS, i * 2 + k % 2 * 4);
    const denim = job ? '#3f6aa6' : at(LEGS, i * 3 + k % 2);
    const dress = !job && soft && i % 5 < 3;
    const old = i % 8 === 4;
    const straw = job ? job !== 'keeper' : i % 4 === 3;
    // What fits under a hat, and what does not.
    const style = at(soft ? (straw ? ['braids', 'bob', 'long'] : ['bun', 'curly', 'bob', 'long', 'braids']) : (straw ? ['short', 'ring'] : ['short', 'curly', 'short', 'ring']), i);
    const dark = Math.floor(tone) % SKINS.length;
    const hair = old || (style === 'ring' && i % 2) ? '#d5d2d6' : at(dark === 2 || dark === 4 ? ['#221c22', '#3a2219', '#4a2a1c'] : HAIRS, i * 3 + k % 2);
    const beard = soft || (small(n) && !job) ? null : [null, 'beard', 'moustache', null, 'beard'][(i + (style === 'ring')) % 5];
    const overalls = job ? job !== 'keeper' : !dress && i % 3 === 1;
    const body = [[`face-${at(['round', 'long', 'broad'], i + k % 2)}`, skin], [`eyes-${at(['brown', 'green', 'brown', 'blue'], i + k % 2 * 2)}`], ['brows', hair], [`hair-${style}`, hair]];
    if (beard) body.push([beard, hair]);
    if (i % 6 === 2) body.push(['glasses']);
    if (straw) body.push(['hat-straw'], ['hat-band', top]);
    if (dress) body.push(['dress', top]);
    else body.push([`shirt-${job ? { picker: 'plaid', planter: 'striped' }[job] ?? 'plain' : at(['plaid', 'plain', 'striped'], i + k % 2)}`, top]);
    if (overalls) body.push(['overalls', denim], ['studs']);
    else if (!dress) body.push(['trousers', denim], ['belt']);
    if (job === 'keeper') body.push(['apron', '#d2452f']);
    const both = (list) => ['', '-far'].map((end) => join(list.map(([name, hex]) => piece(name, hex, end))));
    set = {
      body: both(body),
      leg: both(dress ? [['leg-bare', skin], ['shoe']] : [['leg', denim], ['boot']]),
      arm: both([['sleeve', top], ['forearm', skin]]),
      wide: 0.245,
    };
  }
  made.set(key, set);
  return set;
}

const carried = {
  waterer: () => can().rotateY(PI).scale(0.75, 0.75, 0.75),
  picker: () => basketShape().scale(0.95, 0.95, 0.95),
  planter: () => join(part(sculpt(pill(0.12, 0.1), () => {}), ['#a78355', '#dcbf8a'], { at: [0, 0, 0] }), part(ring(0.09, 0.015), LOOK.red, { at: [0, 0.1, 0], turn: [PI / 2, 0, 0] })),
};

export class Person extends THREE.Group {
  phase = Math.random() * 6;
  swing = 0; // how hard the arms and legs are going
  reach = 0; // 1 just after doing something with the hands
  wave = 0; // 1 while waving
  cheer = 0; // seconds of happy hopping left
  doing = null; // the job at the bed in front: planter, picker or waterer
  done = 0; // how far along that is, from 0 to 1
  #down = 0; // how far down on one knee

  constructor(n, job) {
    super();
    const { body, leg, arm, wide, splay = 0.16 } = parts(n, job);
    this.splay = splay; // how far the arms stand off, to get round a belly
    this.body = figure(body);
    this.legs = [-1, 1].map((s) => { const m = figure(leg); m.position.set(s * 0.115, 0.62, 0); return m; });
    this.arms = [-1, 1].map((s) => { const m = figure(arm); m.position.set(s * wide, 1.12, 0); return m; });
    for (const m of [this.arms[0], this.legs[0]]) m.scale.x = -1; // the left is the right, mirrored
    this.top = new THREE.Group();
    this.top.add(this.body, ...this.arms);
    this.add(this.top, ...this.legs);
    if (SPECIAL[job]?.hold) {
      const held = sculpture(art[`hold-${SPECIAL[job].hold}`], art[`hold-${SPECIAL[job].hold}-far`], 9);
      held.position.set(0, -0.45, 0.035);
      this.arms[1].add(held);
      this.load = this.carry = held;
    }
    if (carried[job]) {
      const load = mesh(carried[job]());
      load.position.set(0, -0.62, 0.08);
      this.arms[1].add(load);
      this.load = this.carry = load;
    }
    this.scale.setScalar((job === 'taxman' || job === 'eater' ? 1.24 : job === 'guest' ? 0.9 : job ? 1.04 : 0.9 + (n * 37 % 20) / 100) * (small(n) && !job ? 0.76 : 1));
  }

  // Mr. Pinch, with the light back on behind his eyes.
  thaw() {
    parts(1, 'paid').body.forEach((g, i) => { this.body.levels[i].object.geometry = g; });
  }
  chill() {
    parts(1, 'taxman').body.forEach((g, i) => { this.body.levels[i].object.geometry = g; });
  }

  // Turns to face a direction, a little at a time.
  face(dx, dz, dt) {
    const aim = Math.atan2(dx, dz);
    this.rotation.y += Math.atan2(sin(aim - this.rotation.y), cos(aim - this.rotation.y)) * Math.min(1, dt * 9);
  }

  animate(dt, speed) {
    this.swing += (Math.min(1, speed / 1.6) - this.swing) * Math.min(1, dt * 10);
    this.phase += dt * (2.2 + speed * 2.9);
    this.reach = Math.max(0, this.reach - dt * 2.6);
    this.cheer = Math.max(0, this.cheer - dt);
    const step = sin(this.phase) * 0.75 * this.swing;
    this.legs[0].rotation.x = step;
    this.legs[1].rotation.x = -step;
    const bend = sin(Math.min(1, this.reach) * PI);
    // Down on one knee by the bed, up again as the work ends.
    const { doing, done } = this;
    const low = doing === 'waterer' ? 0.22 : doing ? 1 : 0;
    this.#down += ((done > 0.86 ? 0.35 : 1) * low - this.#down) * Math.min(1, dt * 9);
    const knee = this.#down;
    let near = 0; // how the free arm swings on top of hanging down
    let side = 0;
    let other = 0; // and the one that carries something
    let twist = 0;
    if (doing === 'planter') {
      // Digs with two scoops, drops the seed, and pats the soil down.
      if (done < 0.42) { near = -0.55 + sin(done * 30) * 0.45; side = 0.12 * sin(done * 30 + 1.5); } else if (done < 0.62) near = -0.95; else near = -0.45 - Math.abs(sin(done * 28)) * 0.35;
      twist = 0.22;
    } else if (doing === 'picker') {
      near = done < 0.8 ? -0.5 + sin(done * 46) * 0.07 : -0.5 - (done - 0.8) * 7;
      twist = 0.2 + sin(done * 46) * 0.03;
    } else if (doing === 'waterer') {
      other = -1.15 + sin(done * 14) * 0.08;
      twist = -0.12 + sin(done * 7) * 0.16;
    }
    this.arms.forEach((arm, i) => {
      const s = i ? 1 : -1;
      if (doing && !this.cheer) {
        // Arms hang straight down whatever the back does.
        const at = (i ? other : near) - knee * 0.62;
        arm.rotation.x += (at - arm.rotation.x) * Math.min(1, dt * 22);
        arm.rotation.y = 0;
        arm.rotation.z += (s * this.splay * (i ? 1 : 0.2) + (i ? 0 : side) - arm.rotation.z) * Math.min(1, dt * 14);
        return;
      }
      const up = this.wave && i === 0 ? 2.75 + sin(this.phase * 3.4) * 0.35 : 0;
      arm.rotation.set((i ? step : -step) * 0.8 - bend * 1.3 - (this.cheer && !up ? 2.7 : 0), 0, s * (this.splay + (this.cheer ? 0.25 : 0)) - up);
    });
    const hop = this.cheer ? Math.abs(sin(this.cheer * 9)) * 0.16 : 0;
    this.top.position.y = Math.abs(cos(this.phase)) * 0.045 * this.swing + sin(this.phase * 0.7) * 0.008 + hop;
    this.legs.forEach((leg, i) => {
      leg.position.y = 0.62 + hop - knee * 0.25;
      leg.rotation.x += (i ? -0.95 : 1.0) * knee;
    });
    // The back bends at the hips, not at the feet.
    const lean = bend * 0.45 + knee * 0.95;
    this.top.rotation.x = lean;
    this.top.rotation.y = twist * Math.min(1, knee * 2);
    this.top.position.y += 0.62 * (1 - cos(lean)) - knee * 0.25;
    this.top.position.z = -0.62 * sin(lean);
    this.top.rotation.z = sin(this.phase) * 0.04 * this.swing;
    if (this.carry) this.carry.rotation.x += ((doing === 'waterer' ? 1.0 + 0.75 * Math.min(1, done * 5) : knee * 0.6) - this.carry.rotation.x) * Math.min(1, dt * 12);
  }
}

// ---- Held things ----

export function can() {
  return join(
    part(sculpt(new THREE.CylinderGeometry(0.15, 0.17, 0.28, 28, 4), (p) => { if (Math.abs(p.y) < 0.05) { p.x *= 1.03; p.z *= 1.03; } }), BLUE, { at: [0, 0, 0] }),
    part(ring(0.155, 0.014), LOOK.gold, { at: [0, 0.14, 0], turn: [PI / 2, 0, 0] }), part(ring(0.172, 0.014), LOOK.gold, { at: [0, -0.13, 0], turn: [PI / 2, 0, 0] }),
    part(cylinder(0.022, 0.042, 0.42, 14), BLUE, { at: [0, 0.06, -0.31], turn: [-0.95, 0, 0] }),
    part(cylinder(0.075, 0.03, 0.07, 18), LOOK.gold, { at: [0, 0.2, -0.5], turn: [-0.95, 0, 0] }),
    part(ring(0.15, 0.02, PI), LOOK.gold, { at: [0, 0.14, 0], turn: [0, PI / 2, 0] }),
  );
}
export function basketShape() {
  return join(
    part(sculpt(new THREE.CylinderGeometry(0.24, 0.17, 0.2, 40, 8, true), (p) => { const a = Math.atan2(p.z, p.x); const k = 1 + 0.03 * sin(a * 20) * (Math.round(p.y * 40) % 2 ? 1 : -1); p.x *= k; p.z *= k; }), ['#8a5a30', '#d9a866']),
    part(cylinder(0.225, 0.17, 0.16, 30), ['#5d3a20', '#7a4d2a'], { at: [0, -0.02, 0] }),
    part(ring(0.24, 0.022), ['#a5743f', '#e2b878'], { at: [0, 0.1, 0], turn: [PI / 2, 0, 0] }),
    part(ring(0.23, 0.016, PI), ['#a5743f', '#e2b878'], { at: [0, 0.1, 0], turn: [0, PI / 2, 0] }),
  );
}
export const trowel = () => join(
  part(cylinder(0.024, 0.03, 0.17, 14), LOOK.wood, { at: [0, 0, 0] }), part(ball(0.033, 1), LOOK.red, { at: [0, -0.09, 0] }), part(cylinder(0.011, 0.011, 0.11, 8), LOOK.steel, { at: [0, 0.13, 0] }),
  part(sculpt(new THREE.SphereGeometry(0.1, 18, 14), (p) => { p.x *= 0.58; p.z = p.z * 0.12 + p.x * p.x * 4.5; p.y *= p.y > 0 ? 1.45 : 0.7; }), LOOK.steel, { at: [0, 0.23, 0], scale: [0.85, 0.85, 1] }),
);
export const coin = join(part(cylinder(0.12, 0.12, 0.03, 20), LOOK.gold), part(ring(0.11, 0.018), '#ffe6a6', { turn: [PI / 2, 0, 0] }));
export const satchel = join(part(sculpt(pill(0.2, 0.18), () => {}), ['#a78355', '#dcbf8a'], { at: [0, 0.2, 0] }), part(ring(0.14, 0.022), LOOK.red, { at: [0, 0.4, 0], turn: [PI / 2, 0, 0] }), part(puff(0.12, 1, 2), ['#a78355', '#dcbf8a'], { at: [0, 0.48, 0] }));
export const bootShape = join(
  part(sculpt(cylinder(0.32, 0.27, 0.8, 24), (p) => { p.z *= 1.1; }), LOOK.red, { at: [0, 0.75, 0] }), part(ring(0.32, 0.07), LOOK.cream, { at: [0, 1.15, 0], turn: [PI / 2, 0, 0] }),
  part(sculpt(new THREE.SphereGeometry(0.34, 24, 14), (p) => { p.x *= 1.6; if (p.y < -0.12) p.y = -0.12; }), LOOK.red, { at: [0.25, 0.3, 0] }), part(box(1.12, 0.16, 0.64, 0.08), LOOK.dark, { at: [0.25, 0.1, 0] }),
);
export { BLUE };
