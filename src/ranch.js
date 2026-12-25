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
// Loose leaves come out pale, to be tinted by the trees. Here they get their green directly.
function green(leaves) {
  const tint = new THREE.Color(LOOK.leaf[1]);
  const { color } = leaves.attributes;
  for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * tint.r, color.getY(i) * tint.g, color.getZ(i) * tint.b);
  return leaves;
}

export function stand() {
  const fixed = new THREE.Group();
  const stripes = each(11, (i) => part(sculpt(new THREE.BoxGeometry(0.505, 0.06, 2.7, 1, 1, 8), (p) => { p.y -= (p.z / 1.35) ** 2 * 0.16; }), i % 2 ? WHITE : LOOK.red, { at: [-2.5 + i * 0.5, 2.72, 0.15], turn: [0.16, 0, 0] }));
  const frill = each(11, (i) => part(sculpt(cylinder(0.25, 0.25, 0.05, 16), (p) => { if (p.z < 0) p.z *= 0.3; }), i % 2 ? WHITE : LOOK.red, { at: [-2.5 + i * 0.5, 2.37, 1.49], turn: [PI / 2, 0, 0] }));
  fixed.add(mesh(join(
    ...[-2.5, 2.5].flatMap((x) => [part(box(0.16, 2.4, 0.16, 0.04), LOOK.wood, { at: [x, 1.2, 1.1] }), part(box(0.16, 2.8, 0.16, 0.04), LOOK.wood, { at: [x, 1.4, -1] })]),
    stripes, frill,
    part(box(5.1, 0.12, 0.95, 0.05), LOOK.wood, { at: [0, 0.98, 0.62] }),
    ...each(10, (i) => part(box(0.47, 0.88, 0.07, 0.02), i % 2 ? LOOK.cream : BLUE, { at: [-2.2 + i * 0.49, 0.46, 1.02] })),
    ...CRATES.map(([x, y, z]) => [part(box(0.52, 0.05, 0.62, 0.02), LOOK.wood, { at: [x, y + 0.02, z] }), ...[-0.25, 0.25].map((d) => part(box(0.04, 0.16, 0.64, 0.02), LOOK.wood, { at: [x + d, y + 0.07, z] })), part(box(0.52, 0.16, 0.04, 0.02), LOOK.wood, { at: [x, y + 0.07, z + 0.31] })]),
    // The till.
    part(box(0.42, 0.26, 0.4, 0.05), LOOK.gold, { at: [2.3, 1.2, 0.5] }), part(box(0.34, 0.2, 0.1, 0.03), LOOK.dark, { at: [2.3, 1.42, 0.62], turn: [-0.4, 0, 0] }),
    ...[-2.7, 2.75].map((x, i) => [part(cylinder(0.3, 0.22, 0.42, 16), ['#a3563a', '#d58a5e'], { at: [x, 0.21, 1.5] }), part(puff(0.34, 1, i), LOOK.leaf, { at: [x, 0.6, 1.5] }), ...each(7, (k, a) => part(ball(0.06, 1), k % 2 ? LOOK.berry : LOOK.cream, { at: [x + cos(a) * 0.28, 0.68 + (k % 3) * 0.08, 1.5 + sin(a) * 0.28] }))]),
  )));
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
  group.userData = { fixed, broken };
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

const SKINS = [['#c98d68', '#f0c19a'], ['#a86f4c', '#d39a72'], ['#6f4531', '#97654a'], ['#d39b7c', '#f7d3b8'], ['#54342a', '#7b5142']];
const HAIRS = ['#3a2620', '#6d4128', '#b5702f', '#e0b45c', '#c9c2bb', '#8f3b2a', '#26222b'];
const TOPS = ['#c4553f', '#5d8a93', '#d99a35', '#7f9a4a', '#8d6a94', '#e8d3a8', '#c9727a', '#4f6d8f', '#b9744a'];
const LEGS = ['#4a5b74', '#6b5140', '#3f3b4a', '#7a6a4f'];
const tone = (hex, k) => { const c = new THREE.Color(hex); return [`#${c.clone().multiplyScalar(k).getHexString()}`, hex]; };
const at = (list, n) => list[Math.floor(n) % list.length];

const skinned = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const thing = (geometry) => { const m = new THREE.Mesh(geometry, skinned); m.castShadow = m.receiveShadow = true; return m; };
const made = new Map();

// The look of person number `n`. A `job` dresses them for work.
function parts(n, job) {
  const taxed = job === 'taxman' || job === 'guest'; // a guest has taken his hat off
  const key = `${n % 40}-${job ?? ''}`;
  if (made.has(key)) return made.get(key);
  if (taxed) { // Mr. Pinch is sculpted, see art/pinch.py
    const set = { body: job === 'guest' ? art['pinch-body'] : join(art['pinch-body'], art['pinch-hat']), leg: art['pinch-leg'], arm: art['pinch-arm'], sculpted: true };
    made.set(key, set);
    return set;
  }
  const k = n % 40;
  const skin = at(SKINS, k * 3 + k / 7);
  const hair = tone(at(HAIRS, k * 5 + k / 3), 0.7);
  const top = tone(job ? { keeper: '#e8d3a8', waterer: '#5d8a93', picker: '#c4553f', planter: '#d99a35' }[job] : at(TOPS, k * 7 + 2), 0.72);
  const trousers = tone(job ? '#4f6d8f' : at(LEGS, k * 3 + 1), 0.72);
  const dress = !job && k % 3 === 1;
  const style = k % 5;
  const head = [
    part(sculpt(ball(0.27, 4), (p) => { p.y *= 1.04; p.x *= 0.98; if (p.y < 0) { p.x *= 1 + p.y * 0.25; p.z *= 1 + p.y * 0.2; } }), skin, { at: [0, 1.42, 0] }),
    part(ball(0.045, 1), skin, { at: [0, 1.39, 0.275] }),
    ...[-1, 1].flatMap((s) => [
      part(ball(0.034, 1), '#2b1d22', { at: [s * 0.095, 1.455, 0.247], scale: [1, 1.35, 0.6] }), part(ball(0.011, 0), '#ffffff', { at: [s * 0.095 + 0.01, 1.475, 0.27] }),
      part(ball(0.05, 1), '#e98f78', { at: [s * 0.155, 1.365, 0.213], scale: [1, 0.7, 0.4] }), part(ball(0.055, 1), skin, { at: [s * 0.268, 1.41, 0], scale: [0.5, 1, 1] }),
      part(box(0.075, 0.018, 0.02, 0.008), hair, { at: [s * 0.095, 1.535, 0.246], turn: [-0.3, 0, s * -0.12] }),
    ]),
    part(ring(0.06, 0.011, PI), '#8f4438', { at: [0, 1.345, 0.25], turn: [0.15, 0, PI] }),
  ];
  const cap = part(sculpt(new THREE.SphereGeometry(0.295, 26, 18), (p) => { if (p.y < 0.05 && p.z > 0.02) { p.z = 0.02; p.multiplyScalar(0.9); } if (p.y < -0.12) p.y = -0.12 + (p.y + 0.12) * 0.3; }), hair, { at: [0, 1.445, -0.025] });
  const hairs = [
    [cap, part(puff(0.13, 2, 1), hair, { at: [0.07, 1.66, 0.12] })],
    [cap, part(ball(0.13, 2), hair, { at: [0, 1.74, -0.12] })],
    [cap, part(sculpt(pill(0.24, 0.22), (p) => { p.z *= 0.6; }), hair, { at: [0, 1.24, -0.16] })],
    [part(puff(0.33, 3, 2), hair, { at: [0, 1.56, -0.06], scale: [1, 0.85, 0.95] })],
    [cap, ...[-1, 1].map((s) => part(ball(0.11, 2), hair, { at: [s * 0.29, 1.36, -0.08], scale: [0.8, 1.5, 0.8] }))],
  ][style];
  const straw = job ? job !== 'keeper' : k % 4 === 2;
  const hat = straw ? [
    part(sculpt(cylinder(0.5, 0.5, 0.03, 36), (p) => { p.y += 0.05 * cos(Math.atan2(p.z, p.x) * 2) * (Math.hypot(p.x, p.z) / 0.5); }), ['#c99a48', '#f2d68e'], { at: [0, 1.6, -0.01] }),
    part(sculpt(new THREE.SphereGeometry(0.27, 24, 10, 0, PI * 2, 0, PI / 2), (p) => { p.y *= 0.95; }), ['#c99a48', '#f2d68e'], { at: [0, 1.6, -0.01] }),
    part(cylinder(0.275, 0.28, 0.07, 24), top, { at: [0, 1.645, -0.01] }),
  ] : [];
  const torso = [
    part(sculpt(new THREE.CapsuleGeometry(0.225, 0.34, 6, 22), (p) => { p.z *= 0.86; if (p.y < -0.1) p.y = -0.1 + (p.y + 0.1) * 0.7; }), top, { at: [0, 0.94, 0] }),
    part(cylinder(0.09, 0.1, 0.12, 12), skin, { at: [0, 1.2, 0] }),
    dress ? part(sculpt(cylinder(0.23, 0.38, 0.42, 26), (p) => { const a = Math.atan2(p.z, p.x); const r = 1 + 0.05 * cos(a * 8) * (0.21 - p.y); p.x *= r; p.z *= r; }), top, { at: [0, 0.6, 0] })
      : part(sculpt(new THREE.CapsuleGeometry(0.236, 0.1, 6, 22), (p) => { p.z *= 0.9; if (p.y > 0.1) p.y = 0.1; }), trousers, { at: [0, 0.72, 0] }),
  ];
  if (job) torso.push(part(box(0.3, job === 'keeper' ? 0.52 : 0.3, 0.05, 0.02), job === 'keeper' ? LOOK.red : trousers, { at: [0, job === 'keeper' ? 0.84 : 1.0, 0.195] }), ...[-1, 1].map((s) => part(box(0.05, 0.34, 0.45, 0.02), job === 'keeper' ? LOOK.red : trousers, { at: [s * 0.12, 1.1, 0.0], turn: [0, 0, s * 0.05] })));
  const leg = join(part(pill(0.085, 0.36), dress ? skin : trousers, { at: [0, -0.26, 0] }), part(sculpt(ball(0.115, 2), (p) => { p.z *= 1.45; if (p.y < -0.05) p.y = -0.05; }), LOOK.dark, { at: [0, -0.53, 0.04] }));
  const arm = join(part(pill(0.068, 0.3), top, { at: [0, -0.18, 0] }), part(ball(0.082, 2), skin, { at: [0, -0.41, 0] }));
  const set = { body: join(torso, head, hairs, hat), leg, arm };
  made.set(key, set);
  return set;
}

const carried = {
  waterer: () => can().scale(0.75, 0.75, 0.75),
  picker: () => basketShape().scale(0.95, 0.95, 0.95),
  planter: () => join(part(sculpt(pill(0.12, 0.1), () => {}), ['#a78355', '#dcbf8a'], { at: [0, 0, 0] }), part(ring(0.09, 0.015), LOOK.red, { at: [0, 0.1, 0], turn: [PI / 2, 0, 0] })),
};

export class Person extends THREE.Group {
  phase = Math.random() * 6;
  swing = 0; // how hard the arms and legs are going
  reach = 0; // 1 just after doing something with the hands
  wave = 0; // 1 while waving
  cheer = 0; // seconds of happy hopping left

  constructor(n, job) {
    super();
    const { body, leg, arm, sculpted } = parts(n, job);
    const make = sculpted ? sculpture : thing;
    this.body = make(body);
    this.legs = [-1, 1].map((s) => { const m = make(leg); m.position.set(s * 0.115, 0.62, 0); return m; });
    this.arms = [-1, 1].map((s) => { const m = make(arm); m.position.set(s * (sculpted ? 0.235 : 0.27), 1.12, 0); return m; });
    if (sculpted) for (const m of [this.arms[0], this.legs[0]]) m.scale.x = -1; // the left is the right, mirrored
    this.top = new THREE.Group();
    this.top.add(this.body, ...this.arms);
    this.add(this.top, ...this.legs);
    if (carried[job]) {
      const load = mesh(carried[job]());
      load.position.set(0, -0.62, 0.08);
      this.arms[1].add(load);
      this.load = load;
    }
    this.scale.setScalar((job ? 1.04 : 0.9 + (n * 37 % 20) / 100) * (n % 11 === 5 ? 0.76 : 1));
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
    this.arms.forEach((arm, i) => {
      const s = i ? 1 : -1;
      const up = this.wave && i === 0 ? 2.75 + sin(this.phase * 3.4) * 0.35 : 0;
      arm.rotation.set((i ? step : -step) * 0.8 - bend * 1.3 - (this.cheer && !up ? 2.7 : 0), 0, s * (0.16 + (this.cheer ? 0.25 : 0)) - up);
    });
    const hop = this.cheer ? Math.abs(sin(this.cheer * 9)) * 0.16 : 0;
    this.top.position.y = Math.abs(cos(this.phase)) * 0.045 * this.swing + sin(this.phase * 0.7) * 0.008 + hop;
    this.legs.forEach((leg) => { leg.position.y = 0.62 + hop; });
    this.top.rotation.x = bend * 0.45;
    this.top.rotation.z = sin(this.phase) * 0.04 * this.swing;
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
