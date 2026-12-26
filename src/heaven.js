// The ending: the balloon goes up through the clouds, and grandpa is on his porch up there with two cups.
// It stands in the same world as the ranch, high above the hill, so that the valley you woke lies below.
import * as THREE from 'three';
import { LOOK } from './look.js';
import { part, join, box, cloud, cylinder, ball, cabin, mesh, trees, props, leafMaterial } from './models.js';
import { plants, cropMaterial, cropMesh } from './produce.js';
import { Person } from './ranch.js';
import { glow } from './tree.js';
import { FARMS, HOUSE, BARN, STAND, MILL, GATE, height, random } from './place.js';
import { POSE, act, walk, between } from './acting.js';
import { AFTER } from './story.js';

const { PI, sin, cos, min, max } = Math;
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const BASE = new THREE.Vector3(4, 50, -128); // the middle of the porch floor. The valley lies towards z.
const YOU = 5; // the number of the child in ranch.js, grown up here as in the book
const SEATS = { grandpa: [0.95, 0.35], you: [-0.95, 0.35] };
const DOCK = [-7.2, -0.15, 5.4]; // where the balloon ties up

// Hands and backs, sitting down.
const seat = (more) => (u) => ({ sit: 1, left: [-0.62, 0.1, -0.85], right: [-0.62, 0.1, -0.85], lean: -0.02, nod: 0.02, eyes: 0.18, ...(typeof more === 'function' ? more(u) : more) });
const hug = (u) => ({ left: [-1.28, 0.2, -0.75], right: [-1.28, 0.2, -0.75], lean: 0.1, nod: 0.2, tilt: 0.1 + 0.025 * sin(u * 1.6), eyes: smooth(0, 0.6, u) });

// Two cups and a round table, up there and later on your own porch.
export function cups() {
  const cup = (x, color, turn) => [
    part(new THREE.LatheGeometry([[0, 0], [0.10, 0], [0.13, 0.03], [0.15, 0.22], [0.135, 0.22], [0.12, 0.05], [0, 0.04]].map(([a, b]) => new THREE.Vector2(a, b)), 32), color, { at: [x, 0.74, 0], scale: [0.8, 0.8, 0.8] }),
    part(new THREE.TorusGeometry(0.052, 0.016, 12, 24), color, { at: [x + 0.145 * cos(turn), 0.835, -0.145 * sin(turn)], turn: [0, turn, 0] }),
    part(cylinder(0.104, 0.104, 0.01, 24), '#6b3a1c', { at: [x, 0.885, 0] })];
  return mesh(join(
    part(cylinder(0.46, 0.46, 0.06, 48), LOOK.wood, { at: [0, 0.71, 0] }), part(cylinder(0.05, 0.07, 0.68, 20), LOOK.wood, { at: [0, 0.35, 0] }), part(cylinder(0.24, 0.29, 0.06, 32), LOOK.wood, { at: [0, 0.03, 0] }),
    cup(-0.2, '#d8452f', PI), cup(0.2, '#f4e3bd', 0)));
}
const chair = () => mesh(join(
  part(box(0.56, 0.07, 0.52, 0.03), LOOK.wood, { at: [0, 0.27, 0] }),
  part(box(0.46, 0.05, 0.42, 0.024), LOOK.red, { at: [0, 0.315, 0.01] }),
  ...[-1, 1].flatMap((s) => [
    part(cylinder(0.028, 0.032, 1.12, 12), LOOK.wood, { at: [s * 0.25, 0.56, -0.27], turn: [-0.1, 0, 0] }),
    part(cylinder(0.028, 0.032, 0.52, 12), LOOK.wood, { at: [s * 0.27, 0.26, 0.23] }),
    part(box(0.07, 0.045, 0.56, 0.02), LOOK.wood, { at: [s * 0.29, 0.54, -0.02] }),
  ]),
  ...[0.55, 0.74, 0.93].map((y) => part(box(0.5, 0.11, 0.035, 0.016), LOOK.wood, { at: [0, y, -0.265 - (y - 0.5) * 0.1], turn: [-0.1, 0, 0] })),
));

export class Heaven {
  playing = false;
  early = false; // watched from the menu, before it was earned
  gold = 0;
  dusk = 0;

  // `on.say(text, id)` puts up a line, `on.end()` when it is over.
  constructor(scene, sound, balloon, times, on) {
    Object.assign(this, { scene, sound, balloon, times, on });
  }

  #build() {
    const set = this.set = new THREE.Group();
    set.position.copy(BASE);
    const home = cabin();
    home.rotation.y = PI;
    home.position.set(0, -0.12, -3.9);
    set.add(home);
    // The floor, its posts, and one step down into the clouds.
    set.add(mesh(join(
      ...Array.from({ length: 11 }, (_, i) => part(box(0.62, 0.12, 4.3, 0.03), LOOK.wood, { at: [-3.2 + i * 0.64, -0.06, 0.45] })),
      ...[-3.35, 3.35].flatMap((x) => [part(cylinder(0.09, 0.11, 2.9, 14), LOOK.wood, { at: [x, 1.45, 2.35] }), part(ball(0.15, 2), LOOK.red, { at: [x, 2.98, 2.35] })]),
      ...[-3.35, 3.35].flatMap((x) => [0.5, 0.95].map((y) => part(cylinder(0.05, 0.05, 4, 10), LOOK.wood, { at: [x, y, 0.4], turn: [PI / 2, 0, 0] }))),
      part(box(1.7, 0.2, 0.6, 0.06), LOOK.wood, { at: [-1.9, -0.24, 2.85] }),
    )));
    this.lamps = [];
    const lantern = (x, y, z, size) => { const g = glow(size, '#ffb24d', 0); g.position.set(x, y, z); set.add(g); this.lamps.push(g); };
    for (const x of [-3.35, 3.35]) {
      set.add(mesh(join(part(cylinder(0.1, 0.12, 0.26, 12), LOOK.glow, { at: [x, 2.45, 2.6] }), part(cylinder(0.05, 0.14, 0.09, 12), LOOK.red, { at: [x, 2.62, 2.6] }))));
      lantern(x, 2.45, 2.75, 3);
    }
    [[-2, 1.63], [1.7, 1.63]].forEach(([x, y]) => lantern(x, y, -1.5, 3.4));
    // Chairs, the table and what is on it.
    for (const [x, z] of Object.values(SEATS)) { const one = chair(); one.position.set(x, 0, z); one.rotation.y = -x * 0.22; set.add(one); }
    const table = this.table = cups();
    table.position.set(0, 0, 0.55);
    set.add(table);
    this.steam = [-0.2, 0.2, -0.2, 0.2].map((x) => { const g = glow(0.3, '#ffe9c8', 0.3); g.position.set(x, 1, 0.55); set.add(g); return g; });
    // Her strawberries, in a pot by his chair.
    const pot = mesh(join(part(new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.29, 0.3], [0.33, 0.3], [0.33, 0.37], [0.27, 0.37], [0.26, 0.3], [0, 0.3]].map(([a, b]) => new THREE.Vector2(a, b)), 32), '#c9683c'), part(cylinder(0.265, 0.265, 0.02, 24), '#5a3523', { at: [0, 0.32, 0] })));
    pot.position.set(2.25, 0, 0.95);
    set.add(pot);
    const fruit = cropMaterial(false);
    for (const g of [plants.strawberry.plant[0], plants.strawberry.fruit[0]]) {
      const m = cropMesh(g, 1, fruit);
      m.setMatrixAt(0, new THREE.Matrix4().makeScale(1.15, 1.15, 1.15));
      m.setLuck?.(0, 0);
      m.done?.(1);
      m.position.set(2.25, 0.33, 0.95);
      m.frustumCulled = false;
      set.add(m);
    }
    // A tree in blossom, and flowers that grow out of the cloud.
    const leafy = leafMaterial(false);
    const green = (geometry, x, y, z, s, color) => { const m = new THREE.InstancedMesh(geometry, leafy, 1); m.setMatrixAt(0, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), x), new THREE.Vector3(s, s, s))); m.setColorAt(0, new THREE.Color(color)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; set.add(m); };
    green(trees.round.near, 6.4, -0.8, -2.6, 0.95, '#ffb7c9');
    green(trees.round.near, -6.6, -0.9, -4.4, 0.8, '#ffd9e2');
    [[4.3, 1.9, '#fff3d9'], [4.7, 0.4, '#c9a4dc'], [-4.2, -0.6, '#fff3d9'], [4.2, 3.4, '#ffc0cf'], [-4.4, 1.0, '#ffd27a']].forEach(([x, z, c], i) => green(props.flower ?? props.bush, x, -0.35, z, 1.5 + i % 2 * 0.4, c));
    // The clouds: a floor all round, open in front so that you see down.
    const spots = [];
    for (let i = 0; i < 230; i++) {
      const a = i * 2.39996;
      const r = 5.2 + Math.sqrt(i) * 3.9;
      const [x, z] = [cos(a) * r, sin(a) * r - 2];
      const s = 1.5 + random(i, 3) * 1.6 + r * 0.045;
      if (z > 3 && Math.abs(x + 1.5) < 3.5 + z * 1.05 && !(z < 9 && x < -4.2)) continue;
      if (Math.hypot(x - DOCK[0], z - DOCK[2]) < 2.6 + s * 0.7) continue;
      spots.push([x, -0.75 - s * 0.62 - random(i, 5) * 0.5, z, s, i]);
    }
    for (let i = 0; i < 26; i++) spots.push([-4.6 + (i % 9) * 1.2, -1.45 - random(i, 8) * 0.3, 2.6 + Math.floor(i / 9) * 0.7, 0.85 + random(i, 9) * 0.35, i]);
    for (let i = 0; i < 16; i++) { const a = i * 2.4; const r = 0.4 + Math.sqrt(i) * 0.75; spots.push([DOCK[0] + cos(a) * r, -1.25 - random(i, 14) * 0.25, DOCK[2] + sin(a) * r, 0.95, i]); } // where it ties up
    for (let i = 0; i < 30; i++) { const side = i < 15 ? -1 : 1; spots.push([side * (4.5 + random(i, 11) * 0.8), -1.35 - random(i, 12) * 0.3, 2.8 - (i % 15) * 0.6, 0.9 + random(i, 13) * 0.35, i]); }
    for (let i = 0; i < 20; i++) spots.push([-4 + (i % 10) * 0.9, -1.25, -1.9 - Math.floor(i / 10) * 3.4, 1.1, i]); // under the house
    this.fluff = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#ffe9d6', emissiveIntensity: 0.2 });
    const floor = new THREE.InstancedMesh(cloud, this.fluff, spots.length);
    const m = new THREE.Object3D();
    spots.forEach(([x, y, z, s, i], n) => { m.position.set(x, y, z); m.rotation.set(0, i * 1.7, 0); m.scale.set(s, s * 0.8, s); m.updateMatrix(); floor.setMatrixAt(n, m.matrix); });
    floor.receiveShadow = true;
    floor.frustumCulled = false;
    set.add(floor);
    // Specks of light that drift up.
    this.motes = Array.from({ length: 36 }, (_, i) => { const g = glow(0.09 + (i % 4) * 0.03, i % 3 ? '#ffe6a8' : '#fff', 0.8); set.add(g); return g; });
    this.stars = Array.from({ length: 70 }, (_, i) => { const a = -0.3 + (i * 61 % 100) / 100 * (PI + 0.6); const g = glow(1.6 + (i * 7 % 5) * 0.5, i % 4 ? '#fff3d6' : '#bcd4ff', 0); g.position.set(cos(a) * 190, 24 + (i * 37 % 100) * 1.1, sin(a) * 190); set.add(g); return g; });
    // Windows in the valley, nearest first.
    const homes = [HOUSE, STAND, BARN, GATE, MILL, ...FARMS, ...[[98, 74], [-95, -30], [-80, 75], [130, -110], [150, 20], [-160, 40], [20, 140], [95, 170], [-60, -140], [40, -130]].map(([x, z]) => ({ x, z }))];
    const lights = homes.flatMap((h, i) => (i < 10 ? [[h.x, h.z, 1], [h.x + 5, h.z + 3, 0.55], [h.x - 4, h.z + 6, 0.5]] : [[h.x, h.z, 0.9]]));
    this.windows = lights.map(([x, z, s], i) => { const g = glow(1, i % 3 ? '#ff9a35' : '#ffb84d', 0); g.position.set(x, height(x, z) + 2.6, z); g.userData = { s: s * 15, at: Math.floor(i / 3) * 0.34 + (i % 3) * 0.12 }; this.scene.add(g); return g; });
    // The two of you.
    this.people = {};
    for (const [name, one, s] of [['grandpa', new Person(1, 'grandpa'), 1], ['you', new Person(YOU), 1]]) {
      const holder = new THREE.Group();
      holder.userData.s = s;
      holder.add(one.blinks());
      one.calm = true;
      one.young = false;
      if (name === 'you') one.scale.setScalar(1.0);
      one.part = {};
      one.animate(0, 0);
      set.add(holder);
      this.people[name] = one;
    }
    this.scene.add(set);
  }

  start(early) {
    if (!this.set) this.#build();
    Object.assign(this, { playing: true, early, beat: -1, time: 0, all: 0, dusk: 0, gold: 0, lit: 0 });
    this.set.visible = true;
    this.windows.forEach((g) => { g.visible = true; });
    this.sound.scene('heaven');
    this.#next();
  }
  stop() {
    this.playing = false;
    if (this.set) this.set.visible = false;
    this.windows?.forEach((g) => { g.visible = false; });
    this.sound.scene(null);
  }

  #next() {
    if (this.people) this.people.you.parent.position.y = 0;
    this.beat++;
    this.time = 0;
    this.spoken = false;
    for (const one of Object.values(this.people)) one.placed = false;
    if (this.beat >= BEATS.length) { this.beat = BEATS.length - 1; this.time = 1e3; this.on.end(); }
  }
  // On to the next moment, once this one has said its line.
  go() { if (this.spoken && this.time > BEATS[this.beat].at + 1.2) { this.on.say(''); this.#next(); } }

  update(dt, camera) {
    this.time += dt;
    this.all += dt;
    let now = BEATS[this.beat];
    const id = `heaven-${this.beat + 1}`;
    if (!this.spoken && this.time > now.at) { this.spoken = true; this.on.say(AFTER[this.beat], id); }
    const long = (this.times[id]?.at(-1) ?? AFTER[this.beat].length * 0.06) + 1;
    if (this.time > now.at + long + now.after) {
      this.#next();
      now = BEATS[this.beat];
      if (!this.playing || this.time > 900) return;
    }
    const t = this.time;
    const { grandpa, you } = this.people;
    now.play(this, t, dt, grandpa, you);
    for (const one of [grandpa, you]) one.animate(dt, one.speed ?? 0);
    // The camera, by the shot that is on.
    let shot = now.shots[0];
    for (const s of now.shots) if (t >= s.from) shot = s;
    const k = smooth(0, 1, (t - shot.from) / shot.lasts) * 0.6 + min(1, (t - shot.from) / shot.lasts) * 0.4;
    const mix = (a, b, out) => out.set(...a.map((v, i) => v + (b[i] - v) * k)).add(BASE);
    const narrow = shot.inside ? 1 : max(1, 1.25 / camera.aspect); // further back on a phone held upright
    mix(shot.eye[0], shot.eye[1] ?? shot.eye[0], camera.position);
    mix(shot.look[0], shot.look[1] ?? shot.look[0], this.aim ??= new THREE.Vector3());
    camera.position.sub(this.aim).multiplyScalar(narrow).add(this.aim);
    camera.fov = shot.inside && camera.aspect < 1 ? 68 : shot.fov ?? 38;
    camera.lookAt(this.aim);
    camera.updateProjectionMatrix();
    this.#air(t, dt);
  }

  #air(t, dt) {
    const n = this.beat;
    const late = n < 5 ? 0 : n === 5 ? smooth(0.3, 6.5, t) : 1;
    this.dusk += ((n === 5 ? 0.97 : 0.8) * late - this.dusk) * min(1, dt * 3);
    this.gold = 1 - this.dusk * 0.55;
    this.fluff.emissiveIntensity = 0.2 - 0.1 * this.dusk;
    this.fluff.emissive.set('#ffe0c8').lerp(new THREE.Color('#b58ad0'), this.dusk);
    if (n === 5) this.lit = max(this.lit, t - 2.2); else if (n > 5) this.lit = 99; // from "the lights came on"
    this.windows.forEach((g) => { const u = smooth(0, 0.7, this.lit - g.userData.at); g.material.opacity = u * (0.86 + 0.08 * sin(this.all * 3 + g.userData.at * 9)); g.scale.setScalar(max(0.01, g.userData.s * (u + 0.5 * between(0, 0.3, this.lit - g.userData.at) * between(0.9, 0.3, this.lit - g.userData.at)))); });
    this.lamps.forEach((g, i) => { g.material.opacity = (0.14 + 0.62 * this.dusk) * (0.95 + 0.05 * sin(this.all * 6 + i * 2)); });
    this.stars.forEach((g, i) => { g.material.opacity = smooth(0.35, 0.8, this.dusk) * (0.35 + 0.5 * sin(this.all * 1.3 + i * 2.3) ** 2); });
    this.steam.forEach((g, i) => { const u = (this.all * 0.3 + i * 0.27) % 1; g.position.y = 0.92 + u * 0.55; g.position.x = (i % 2 ? 0.2 : -0.2) + 0.04 * sin(u * 7 + i); g.material.opacity = 0.34 * sin(u * PI); g.scale.setScalar(0.16 + u * 0.28); });
    this.motes.forEach((g, i) => { const u = (this.all * (0.03 + (i % 5) * 0.008) + i * 0.137) % 1; g.position.set(sin(i * 2.4) * (2 + i % 7) + 0.3 * sin(this.all * 0.7 + i), -0.6 + u * 5, cos(i * 1.9) * 3.5 + 1.5); g.material.opacity = 0.8 * sin(u * PI); });
  }

  // The balloon is the real one, lent for the occasion. `up` is 0 at the porch.
  float(x, y, z, fire) {
    const { flying, flame } = this.balloon;
    flying.position.set(BASE.x + x, BASE.y + y, BASE.z + z).sub(this.balloon.home);
    flying.rotation.z = sin(this.all * 0.8) * 0.015;
    flame.visible = fire;
    flame.scale.set(1, 0.8 + Math.random() * 0.45, 1);
  }
}

const stay = (one, [x, z], face, dt, t) => walk(one, [[0, x, z]], t, face, dt);
const sitting = (one, at, turn, dt, t) => stay(one, [at[0], at[1] - 0.02], turn, dt, t);
// In the basket.
function ride(h, one, x, y, z, face, dt, t) {
  stay(one, [x, z], face, dt, t);
  one.parent.position.y = y + 0.1;
}
const docked = (h) => h.float(DOCK[0], DOCK[1] + 0.06 * sin(h.all * 0.9), DOCK[2], false);

// One for each line of AFTER. `at`: when it is spoken. `after`: how long it is quiet once it has been said.
const BEATS = [
  { at: 1.6, after: 1.4, // up through the clouds
    shots: [{ from: 0, lasts: 8, fov: 42, eye: [[7.5, 5.2, 17], [6.2, 3.6, 15]], look: [[-3.5, 1.2, 2], [-2.6, 2.6, 0]] }],
    play(h, t, dt, grandpa, you) {
      const up = 1 - smooth(-1.5, 6.4, t);
      h.float(DOCK[0] - up * 1.5, DOCK[1] - 13 * up, DOCK[2] + up * 2, t < 3.4);
      ride(h, you, DOCK[0] - up * 1.5, DOCK[1] - 13 * up, DOCK[2] + up * 2, 1.9, dt, t);
      act(you, [[0, { nod: -0.1 }]], t);
      sitting(grandpa, SEATS.grandpa, -0.2, dt, t);
      act(grandpa, [[0, seat({ look: -0.2, nod: 0.12 })]], t);
    } },
  { at: 3.6, after: 1.1, // he looks up
    shots: [{ from: 0, lasts: 3.4, fov: 40, eye: [[-6.6, 2.3, 5.6], [-5.6, 2.1, 5.2]], look: [[0.2, 0.9, 0.4]] }, { from: 3.2, lasts: 4.5, fov: 27, eye: [[-1.7, 1.45, 3.6], [-1.45, 1.4, 3.35]], look: [[0.9, 1.05, 0.35]] }],
    play(h, t, dt, grandpa, you) {
      docked(h);
      walk(you, [[0, -5.0, 4.0], [3.1, -2.6, 2.3]], t, 2.2, dt);
      act(you, [[0, {}], [3.1, { nod: -0.04 }]], t);
      sitting(grandpa, SEATS.grandpa, -0.45, dt, t);
      act(grandpa, [[0, seat({ look: 0.1, nod: 0.2 })], [2.2, seat((u) => ({ look: -0.55 * smooth(0, 0.6, u), nod: -0.05 }))], [4.6, seat((u) => ({ look: -0.5, nod: -0.02 + 0.05 * sin(u * 3), right: [-0.62, 0.1, -0.85], left: [-1.0, 0.25, -0.75], tilt: -0.05 }))]], t);
    } },
  { at: 0.9, after: 1.7, // everything you had to tell him
    shots: [{ from: 0, lasts: 6.8, fov: 28, eye: [[0.5, 1.5, 4.4], [0.0, 1.45, 4.0]], look: [[-2.4, 1.2, 1.9]] }],
    play(h, t, dt, grandpa, you) {
      docked(h);
      stay(you, [-2.4, 2.0], 0.95, dt, t);
      act(you, [[0, { nod: 0 }], [1.2, POSE.heart], [4.4, (u) => ({ right: [-0.72, -0.3, -1.75], left: [-0.15, 0.14, -0.3], lean: 0.16, nod: 0.36 * smooth(0, 0.8, u), eyes: 0.75 * smooth(0.2, 0.9, u), bounce: 0.008 * sin(u * 9) })]], t);
      sitting(grandpa, SEATS.grandpa, -0.45, dt, t);
      act(grandpa, [[0, seat({ look: -0.5 })]], t);
    } },
  { at: 1.5, after: 1.6, // he gets up, and holds you
    shots: [{ from: 0, lasts: 10.5, fov: 34, eye: [[1.9, 1.75, 5.6], [-3.6, 1.55, 5.5]], look: [[-0.8, 1.05, 1.7], [-0.95, 1.12, 1.6]] }],
    play(h, t, dt, grandpa, you) {
      docked(h);
      walk(you, [[0.3, -2.2, 1.9], [1.7, -1.17, 1.62]], t, PI / 2 - 0.15, dt);
      walk(grandpa, [[0, 0.7, 1.1], [1.7, -0.69, 1.55]], t, -PI / 2 - 0.05, dt);
      act(you, [[0, { nod: 0.2 }], [1.2, hug]], t);
      act(grandpa, [[0, { left: [-0.9, 0.75, -0.5], right: [-0.9, 0.75, -0.5] }], [1.3, (u) => { const pat = max(0, sin(u * 4.4)) * smooth(1.5, 2.5, u); return { ...hug(u), left: [-1.28 - 0.1 * pat, 0.2, -0.75 - 0.18 * pat], tilt: 0.12, nod: 0.12 }; }]], t);
    } },
  { at: 1.0, after: 1.3, // her strawberries
    shots: [{ from: 0, lasts: 7, fov: 32, eye: [[0.9, 1.35, 6.3], [1.3, 1.3, 5.8]], look: [[0.45, 0.78, 0.5], [0.75, 0.76, 0.5]] }],
    play(h, t, dt, grandpa, you) {
      docked(h);
      sitting(you, SEATS.you, 0.2, dt, t);
      sitting(grandpa, SEATS.grandpa, -0.2, dt, t);
      act(you, [[0, seat({ look: 0.55 })], [4, seat((u) => ({ look: 0.6, nod: -0.08, bounce: 0.012 * Math.abs(sin(u * 8)) * between(1.6, 0.2, u) }))]], t);
      act(grandpa, [[0, seat({ look: -0.35 })], [0.9, seat({ look: 0.75, nod: 0.18, left: [-0.62, 0.1, -0.85], right: [-0.62, 0.1, -0.85] })], [3.4, seat((u) => ({ look: -0.45, nod: 0.05 * sin(u * 4), tilt: -0.04 }))]], t);
    } },
  { at: 0.9, after: 3.6, // the lights come on
    shots: [{ from: 0, lasts: 10.5, fov: 46, inside: true, eye: [[0.1, 2.0, -1.5], [0.0, 2.55, -1.6]], look: [[0, 1.05, 2.5], [0, 1.0, 2.5]] }],
    play(h, t, dt, grandpa, you) {
      docked(h);
      sitting(you, SEATS.you, 0.1, dt, t);
      sitting(grandpa, SEATS.grandpa, -0.1, dt, t);
      act(you, [[0, seat({ look: 0.1, nod: 0.12 })]], t);
      act(grandpa, [[0, seat({ look: -0.05, nod: 0.12 })]], t);
    } },
  { at: 0.5, after: 1.9, // every window
    shots: [{ from: 0, lasts: 5.5, fov: 26, eye: [[-0.9, 1.25, 6.0], [-0.5, 1.2, 5.7]], look: [[0.12, 0.92, 0.4]] }],
    play(h, t, dt, grandpa, you) {
      docked(h);
      sitting(you, SEATS.you, 0.1, dt, t);
      sitting(grandpa, SEATS.grandpa, -0.1, dt, t);
      act(you, [[0, seat({ nod: 0.1 })], [3, seat({ look: 0.6, nod: 0 })]], t);
      act(grandpa, [[0, seat({ nod: 0.1, right: [-1.45, -0.05, -0.2], look: -0.05 })], [2.4, seat((u) => ({ nod: 0.06 * sin(u * 3), look: -0.35 }))]], t);
    } },
  { at: 1.0, after: 4.6, // go on, now
    shots: [{ from: 0, lasts: 5.2, fov: 31, eye: [[1.6, 1.55, 6.1], [1.2, 1.5, 5.8]], look: [[-1.0, 1.05, 1.9]] }, { from: 5.0, lasts: 5, fov: 40, eye: [[-10.6, 2.6, 10.2], [-13.5, 0.2, 14.5]], look: [[-2.2, 1.0, 1.6], [-3.0, 1.6, 1.6]] }],
    play(h, t, dt, grandpa, you) {
      if (t < 5) docked(h); else h.float(DOCK[0], DOCK[1] - 2.2 * smooth(6, 11, t), DOCK[2], false);
      if (t < 5) walk(you, [[0, -1.35, 1.9]], t, 1.2, dt); else { ride(h, you, DOCK[0], DOCK[1] - 2.2 * smooth(6, 11, t), DOCK[2], 2.0, dt, t); }
      walk(grandpa, t < 5 ? [[0, -0.6, 1.8]] : [[5, -1.2, 2.1]], t, t < 5 ? -1.25 : -0.75, dt);
      act(you, [[0, { nod: -0.04 }], [2.6, (u) => ({ nod: 0.1 * sin(min(PI * 2, u * 6)), left: [-0.05, 0.14, -0.2] })], [4.95, POSE.byeLeft]], t);
      act(grandpa, [[0, { right: [-1.52, -0.1, -0.12], nod: 0.06, eyes: 0.18 }], [4.95, POSE.byeRight]], t);
    } },
  { at: 2.2, after: 2.6, // your own porch, that evening. The camera is set by the game, see `porch` in main.js.
    shots: [{ from: 0, lasts: 9, fov: 34, eye: [[0, 0, 0]], look: [[0, 0, 1]] }], porch: true,
    play(h, t, dt, grandpa, you) { h.float(0, -400, 0, false); stay(you, [-40, 0], 0, dt, t); stay(grandpa, [-42, 0], 0, dt, t); } },
];
export const atHome = (heaven) => heaven.playing && Boolean(BEATS[heaven.beat].porch);
export { BASE };
