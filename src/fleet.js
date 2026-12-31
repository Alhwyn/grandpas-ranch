import * as THREE from 'three';
import { part, join, box, cylinder, mesh, sculpture } from './models.js';
import { art } from './art.js';
import { Person } from './ranch.js';
import { ACRES, SEEDER, VINES } from './acres.js';

const { sin, cos, PI, floor, min, max } = Math;
const rand = (n, s = 0) => { const v = sin(n * 127.1 + s * 311.7) * 43758.5453; return v - floor(v); };
const DARK = ['#2b2730', '#4c4652'];
const STEEL = ['#7d8a94', '#e8eef0'];
const CREAM = ['#e6d5ae', '#fff3d2'];
const WOOD = ['#7a4a26', '#c98d52'];
const RED = ['#a83227', '#e0523a'];
const GOLD = ['#c9912c', '#ffd277'];

function hops(geometry, size, many) {
  const m = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), many);
  m.castShadow = true;
  m.frustumCulled = false;
  m.count = 0;
  const all = Array.from({ length: many }, () => ({ t: 1 }));
  const dummy = new THREE.Object3D();
  let next = 0;
  return {
    m,
    toss(from, to, high, long, land) { Object.assign(all[next = (next + 1) % many], { t: 0, from, to, high, long, land, spin: Math.random() * 6 }); },
    update(dt) {
      m.count = 0;
      for (const c of all) {
        if (c.t >= 1) continue;
        c.t = min(1, c.t + dt / c.long);
        if (c.t === 1) { c.land?.(); continue; }
        dummy.position.set(...c.from.map((v, k) => v + (c.to[k] - v) * c.t));
        dummy.position.y += sin(c.t * PI) * c.high;
        dummy.rotation.set(c.spin + c.t * 7, c.spin, c.t * 5);
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        m.setMatrixAt(m.count++, dummy.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

function pile(geometry, spots, size) {
  const m = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach((p, i) => {
    dummy.position.set(...p);
    dummy.rotation.set(rand(i, 4) * 6, rand(i, 5) * 6, rand(i, 6) * 6);
    dummy.scale.setScalar(size * (0.85 + rand(i, 7) * 0.3));
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  });
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.count = 0;
  return m;
}

const FAR = 85;
const cast = (name) => sculpture(art[`fleet-${name}`], art[`fleet-${name}-far`], FAR);
const tyre = (tone, r, wide, s = 1) => {
  const hub = new THREE.Group();
  const one = cast(`wheel-${tone}`);
  one.scale.set(s * wide / 0.6, r, r);
  hub.add(one);
  return hub;
};

const TUNNELS = Array.from({ length: 8 }, (_, k) => (k - 3.5) * VINES);

function grapeHarvester() {
  const group = new THREE.Group();
  const tubs = TUNNELS.filter((x) => Math.abs(x) > 2);
  group.add(cast('vineyard'), cast('cab'));
  const rods = [1, -1].map((s) => { const one = cast('rods'); one.scale.x = s; group.add(one); return { one, s }; });
  const wheels = [-15, -7.5, 7.5, 15].flatMap((x) => [1.45, -1.45].map((z) => { const w = tyre('gold', 1.0, 0.62); w.position.set(x, 1.0, z); group.add(w); return w; }));
  const bunch = art['greengrapes-small-far'];
  const heap = pile(bunch, Array.from({ length: 330 }, (_, i) => {
    const layer = floor(i / 66);
    const r = Math.sqrt(rand(i, 2)) * (layer === 4 ? 0.8 : 1.1);
    const a = rand(i) * PI * 2;
    return [tubs[i % 6] + cos(a) * r * 1.08, 3.62 + layer * 0.24 + (layer === 4 ? 0.12 : 0), sin(a) * r];
  }), 2.1);
  const single = part(new THREE.SphereGeometry(1, 8, 6), ['#8fbd2e', '#e4f79a']);
  const falling = hops(single, 0.13, 420);
  const flying = hops(bunch, 1.9, 140);
  const MANY = 10;
  const pail = new THREE.InstancedMesh(join(
    part(box(0.62, 0.08, 0.34, 0.03), GOLD, { at: [0, 0, 0] }), part(box(0.62, 0.30, 0.07, 0.03), GOLD, { at: [0, 0.14, -0.15] }), part(box(0.62, 0.22, 0.07, 0.03), GOLD, { at: [0, 0.10, 0.15] }),
  ), new THREE.MeshLambertMaterial({ vertexColors: true }), MANY * 8);
  const fill = new THREE.InstancedMesh(single, new THREE.MeshLambertMaterial({ vertexColors: true }), MANY * 8);
  pail.frustumCulled = fill.frustumCulled = false;
  pail.castShadow = true;
  group.add(heap, falling.m, flying.m, pail, fill);
  const dummy = new THREE.Object3D();
  let belt = 0;
  let shake = 0;
  let power = 0;
  let full = 0;
  return {
    group, seat: { at: [0, 3.82, 0.05], size: 1.45 }, pipe: null, straw: -2.8, long: 15.5,
    step(dt, { speed, busy, share, hear }) {
      power += (Number(busy) - power) * min(1, dt * 5);
      full += (Number(busy) - full) * min(1, dt * 1.6);
      for (const w of wheels) w.rotation.x += speed * dt;
      shake += dt * (8 + power * 22);
      for (const { one, s } of rods) one.position.x = sin(shake) * (0.02 + power * 0.16) + s * 0.02;
      belt = (belt + dt * (0.05 + power * 0.42)) % 1;
      for (let k = 0; k < 8; k++) for (let n = 0; n < MANY; n++) {
        const u = (n / MANY + belt) % 1;
        const up = u < 0.5;
        const y = 0.7 + (up ? u : 1 - u) * 2 * 4.1;
        const i = k * MANY + n;
        dummy.position.set(TUNNELS[k] + 1.1, y, up ? -2.72 : -3.06);
        dummy.rotation.set(up ? 0 : PI, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        pail.setMatrixAt(i, dummy.matrix);
        dummy.position.y += 0.16;
        dummy.scale.set(0.27, 0.17, 0.15).multiplyScalar(up ? max(0.001, full) : 0.001);
        dummy.updateMatrix();
        fill.setMatrixAt(i, dummy.matrix);
      }
      pail.instanceMatrix.needsUpdate = fill.instanceMatrix.needsUpdate = true;
      heap.count = floor(330 * min(1, share * 1.15 + min(share * 4, 0.2)));
      if (busy) {
        for (let n = floor(speed * dt * 26 + Math.random()); n > 0; n--) {
          const x = TUNNELS[floor(Math.random() * 8)];
          const s = Math.random() < 0.5 ? -1 : 1;
          const z = 2.2 - Math.random() * 3;
          falling.toss([x + s * 0.4, 1 + Math.random() * 0.8, z], [x + s * (0.7 + Math.random() * 0.6), 0.7, z - 0.8], 0.25, 0.3 + Math.random() * 0.2, () => hear('berry', 0.6));
        }
        for (let n = floor(speed * dt * 4 + Math.random()); n > 0; n--) {
          const x = TUNNELS[floor(Math.random() * 8)] + 1.1;
          const to = tubs.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
          flying.toss([x, 4.9, -2.7], [to + Math.random() - 0.5, 4.3, Math.random() * 1.2 - 0.6], 0.9 + Math.random() * 0.6, 0.55 + Math.abs(to - x) * 0.05, () => hear('berry'));
        }
      }
      falling.update(dt);
      flying.update(dt);
    },
  };
}

function combine() {
  const SPAN = ACRES[2].tool.wide;
  const group = new THREE.Group();
  const ORANGE = ['#b8431c', '#f08030'];
  group.add(cast('combine'));
  const big = [-1, 1].map((s) => { const w = tyre('gold', 1.55, 1.15, s); w.position.set(s * 2.95, 1.55, 1.2); group.add(w); return w; });
  const little = [-1, 1].map((s) => { const hub = new THREE.Group(); const w = tyre('gold', 0.85, 0.7, s); hub.position.set(s * 2.2, 0.85, -4.6); hub.add(w); group.add(hub); return { hub, w }; });
  const head = new THREE.Group();
  head.add(cast('head'));
  const screw = mesh(join(
    part(cylinder(0.28, 0.28, SPAN - 0.6, 16), STEEL, { turn: [0, 0, PI / 2] }),
    ...Array.from({ length: 84 }, (_, i) => { const x = (i - 41.5) * 0.29; const a = i * 0.75 * (x < 0 ? 1 : -1); return part(box(0.1, 0.5, 0.34, 0.03), GOLD, { at: [x, cos(a) * 0.42, sin(a) * 0.42], turn: [a, 0, 0] }); }),
  ));
  screw.position.set(0, 0.95, -0.15);
  const reel = mesh(join(
    part(cylinder(0.09, 0.09, SPAN - 0.5, 10), STEEL, { turn: [0, 0, PI / 2] }),
    ...Array.from({ length: 6 }, (_, k) => { const a = k / 6 * PI * 2; return [
      part(box(SPAN - 0.6, 0.12, 0.2, 0.03), CREAM, { at: [0, cos(a) * 1.15, sin(a) * 1.15], turn: [a, 0, 0] }),
      ...[-12, -6, 0, 6, 12].map((x) => part(box(0.1, 1.15, 0.1, 0.03), ORANGE, { at: [x, cos(a) * 0.58, sin(a) * 0.58], turn: [a, 0, 0] })),
    ]; }).flat(),
  ));
  reel.position.set(0, 2.5, 0.75);
  head.add(screw, reel);
  head.position.set(0, 0, 6.6);
  group.add(head);
  const cob = art['corn-small-far'];
  const spots = Array.from({ length: 560 }, (_, i) => { const u = rand(i) - 0.5; const v = rand(i, 2) - 0.5; const layer = floor(i / 140); return [u * 3.9, 4.05 + layer * 0.3 + (layer === 3 ? (0.3 - u * u - v * v) * 1.6 : 0), -2 + v * 4.5]; });
  const heap = pile(cob, spots, 1.5);
  const flying = hops(cob, 1.7, 200);
  group.add(heap, flying.m);
  return {
    group, seat: { at: [0, 3.45, 2.5], size: 1.45 }, pipe: [0.8, 6.5, -5.4], straw: -7.2,
    step(dt, { speed, busy, share, steer, down, hear }) {
      for (const w of big) w.rotation.x += speed * dt / 1.55;
      for (const { hub, w } of little) { w.rotation.x += speed * dt / 0.85; hub.rotation.y = -steer; }
      head.position.y = (1 - down) * 0.8;
      reel.rotation.x += (speed * 0.42 + (busy ? 1.2 : 0)) * dt;
      screw.rotation.x += (speed * 0.8 + (busy ? 5 : 0)) * dt;
      heap.count = floor(560 * min(1, share));
      if (busy) for (let n = floor(speed * dt * 9 + Math.random()); n > 0; n--) {
        const x = (Math.random() - 0.5) * SPAN * 0.9;
        flying.toss([x, 1.4, 7], [(Math.random() - 0.5) * 3, 5.0, -2 + (Math.random() - 0.5) * 3.4], 2.6 + Math.random() * 1.6, 0.8 + max(0, Math.abs(x) * 0.03), () => hear('cob'));
      }
      flying.update(dt);
    },
  };
}

const round = (g) => { g.computeBoundingSphere(); return g.boundingSphere.radius; };

function pumpkinTrain() {
  const SPAN = ACRES[3].tool.wide;
  const group = new THREE.Group();
  const tail = new THREE.Group();
  const MANY = 8;
  const GAP = 5.7;
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshLambertMaterial({ color: '#000000', emissive: '#ffd94a' }));
  glow.scale.set(1.34, 1.34, 1.18);
  glow.position.set(0, 2.85, 3.2);
  group.add(cast('loco'), cast('arms'), glow);
  const wheels = [[1.05, -2.6], [1.05, 0], [0.8, 2.3]].flatMap(([r, z], n) => [-1, 1].map((s) => { const w = new THREE.Group(); const one = cast('spoked'); one.scale.set(s * (n === 2 ? 0.9 : 1.15), r, r); w.add(one); w.position.set(s * (n === 2 ? 1.3 : 1.95), r, z); w.r = r; group.add(w); return w; }));
  const rods = [-1, 1].map((s) => {
    const bar = (long, tone) => mesh(join(part(box(0.1, 0.2, long, 0.04), tone), ...[-1, 1].map((k) => part(cylinder(0.2, 0.2, 0.16, 18), GOLD, { at: [0, 0, k * long / 2], turn: [0, 0, PI / 2] }))));
    const side = bar(2.6, STEEL);
    const main = bar(1.5, ['#a83227', '#e0523a']);
    side.position.x = s * 2.26;
    main.position.x = s * 2.4;
    group.add(side, main);
    return { side, main };
  });
  const slats = Array.from({ length: 18 }, () => { const m = mesh(part(box(1.9, 0.14, 0.2, 0.04), DARK)); group.add(m); return m; });
  const rollers = [-1, 1].map((s) => { const m = mesh(join(part(cylinder(0.32, 0.32, 9.6, 16), CREAM, { turn: [PI / 2, 0, 0] }), ...Array.from({ length: 30 }, (_, i) => part(box(0.2, 0.2, 0.2, 0.05), GOLD, { at: [cos(i * 1.1) * 0.34, sin(i * 1.1) * 0.34, (i - 14.5) * 0.31] })))); const arm = new THREE.Group(); arm.add(m); arm.position.set(s * 6.2, 0.6, 6.5); arm.rotation.y = s * 1.16; group.add(arm); return m; });
  const fruit = art['pumpkin-far'];
  const r = round(fruit);
  const flying = hops(fruit, 0.5 / r, 160);
  group.add(flying.m);
  const wagons = Array.from({ length: MANY }, (_, n) => {
    const g = new THREE.Group();
    g.add(cast(`wagon-${'abc'[n % 3]}`));
    const turning = [-1, 1].flatMap((s) => [-1.5, 1.5].map((z) => { const w = new THREE.Group(); const one = cast('spoked'); one.scale.set(s, 0.62, 0.62); w.add(one); w.position.set(s * 1.72, 0.62, z); g.add(w); return w; }));
    const load = pile(fruit, Array.from({ length: 60 }, (_, i) => { const k = floor(i / 20); const u = (i % 4 - 1.5) / 4; const v = (floor(i / 4) % 5 - 2) / 5; return [u * 3.4 + (rand(i, n) - 0.5) * 0.3, 1.6 + k * 0.52 + (k === 2 ? 0.45 - (u * u + v * v) * 2 : 0), v * 4.2 + (rand(i, n + 9) - 0.5) * 0.3]; }), 0.52 / r);
    g.add(load);
    g.visible = false;
    tail.add(g);
    return { g, turning, load, size: 0 };
  });
  let trail = [];
  let belt = 0;
  let flame = 0;
  let had = 1;
  const spot = new THREE.Vector3();
  const follow = (far) => {
    let left = far;
    for (let i = trail.length - 1; i > 0; i--) {
      const [a, b] = [trail[i], trail[i - 1]];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d >= left) { const k = left / (d || 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
      left -= d;
    }
    return trail[0];
  };
  return {
    group, tail, seat: { at: [0, 2.8, -2.35], size: 1.45 }, pipe: [0, 5.8, 1.75], long: 14.5,
    step(dt, { speed, busy, share, hear, at }) {
      for (const w of wheels) w.rotation.x += speed * dt / w.r;
      flame += dt;
      glow.material.emissive.setRGB(1.5, 0.80 + sin(flame * 7) * 0.05 + sin(flame * 17) * 0.04, 0.10);
      const turn = wheels[0].rotation.x;
      rods.forEach(({ side, main }, k) => {
        const y = 1.05 + cos(turn + k * PI / 2) * 0.48;
        const z = sin(turn + k * PI / 2) * 0.48;
        side.position.y = y; side.position.z = z - 1.3;
        const rise = y - 1.15;
        const reach = Math.sqrt(1.5 * 1.5 - rise * rise);
        main.position.y = (y + 1.15) / 2; main.position.z = z + reach / 2;
        main.rotation.x = Math.atan2(rise, reach);
      });
      for (const m of rollers) m.rotation.z += (speed * 0.5 + (busy ? 4 : 0)) * dt;
      belt = (belt + (speed * 0.05 + (busy ? 0.35 : 0)) * dt) % 1;
      slats.forEach((m, i) => { const k = (i / 18 + belt) % 1; m.position.set(2.75, 1.1 + k * 4.3, 4.4 - k * 8.4); m.rotation.x = 0.48; });
      const head = trail.at(-1);
      if (!head || Math.hypot(head[0] - at.x, head[1] - at.z) > 6) trail = [[at.x + sin(at.yaw) * 70, at.z + cos(at.yaw) * 70], [at.x, at.z]];
      else if (Math.hypot(head[0] - at.x, head[1] - at.z) > 0.25 && speed > 0) { trail.push([at.x, at.z]); if (trail.length > 420) trail.splice(1, 1); }
      const need = min(MANY, floor(share * MANY) + 1);
      if (need > had) hear('whistle');
      had = need;
      wagons.forEach((w, n) => {
        w.size += ((n < need ? 1 : 0) - w.size) * min(1, dt * 5);
        w.g.visible = w.size > 0.02;
        if (!w.g.visible) return;
        const front = follow(7.2 + n * GAP);
        const back = follow(7.2 + n * GAP + 3.4);
        w.g.position.set((front[0] + back[0]) / 2, 0, (front[1] + back[1]) / 2);
        w.g.rotation.y = Math.atan2(front[0] - back[0], front[1] - back[1]);
        w.g.scale.setScalar(w.size);
        for (const t of w.turning) t.rotation.x += speed * dt / 0.62;
        w.load.count = floor(60 * min(1, max(0, share * MANY - n)));
      });
      if (busy) for (let n = floor(speed * dt * 0.75 + Math.random()); n > 0; n--) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const x = side * (2 + Math.random() * 10);
        flying.toss([x, 0.6, 9], [2.75, 1.4, 4.2], 1.1, 0.55 + Math.abs(x) * 0.03, () => flying.toss([2.75, 1.4, 4.2], [2.75, 5.7, -4.2], 0, 1.0, () => {
          group.worldToLocal(spot.copy(wagons[need - 1].g.position));
          flying.toss([2.75, 5.7, -4.2], [spot.x + Math.random() * 2 - 1, 2.4, spot.z + Math.random() * 3 - 1.5], 1.6 + need * 0.45, 0.6 + need * 0.12, () => hear('thump'));
        }));
      }
      flying.update(dt);
    },
  };
}

function melonReel() {
  const SPAN = ACRES[4].tool.wide;
  const group = new THREE.Group();
  group.add(cast('boat'), cast('boom'));
  const shade = cast('parasol');
  shade.position.set(0, 7.15, -1.75);
  shade.rotation.x = 0.1;
  group.add(shade);
  const fan = cast('prop');
  fan.scale.setScalar(0.78);
  fan.position.set(0, 5.75, -4.95);
  group.add(fan);
  const wheels = [-1, 1].flatMap((s) => [-3.0, 1.0].map((z) => { const w = tyre('melon', 1.5, 0.7, s); w.position.set(s * 3.05, 1.5, z); group.add(w); return w; }));
  const reels = Array.from({ length: 5 }, (_, n) => {
    const m = cast('paddles');
    m.position.set((n - 2) * 6, 1.15, 4.6);
    m.rotation.x = n * 0.4;
    group.add(m);
    return m;
  });
  const melon = art['watermelon-small-far'];
  const r = round(melon);
  const flying = hops(melon, 0.55 / r, 90);
  group.add(flying.m);
  return {
    group, seat: { at: [0, 3.68, -0.62], size: 1.45 }, pipe: [0.4, 4.5, -5.7], long: 15, sink: 0.35,
    step(dt, { speed, busy, hear }) {
      for (const w of wheels) w.rotation.x += speed * dt / 1.5;
      fan.rotation.z -= (5 + speed * 1.2) * dt;
      for (const m of reels) m.rotation.x += (speed * 0.45 + (busy ? 3.5 : 0)) * dt;
      if (busy) for (let n = floor(speed * dt * 1.6 + Math.random()); n > 0; n--) {
        const x = (Math.random() - 0.5) * SPAN * 0.96;
        flying.toss([x, -0.3, 4.4], [x + Math.random() - 0.5, 0.1, 0.5 - Math.random() * 4], 1.6 + Math.random() * 1.8, 0.7 + Math.random() * 0.3, () => hear('plop'));
      }
      flying.update(dt);
    },
  };
}

function seedPlane() {
  const group = new THREE.Group();
  group.add(cast('plane'));
  const wheels = [-1, 1].map((s) => { const w = tyre('gold', 0.55, 0.36, s); w.position.set(s * 1.75, -2.12, 1.55); group.add(w); return w; });
  const prop = cast('prop');
  prop.position.set(0, 0, 3.45);
  group.add(prop);
  const lean = new THREE.Group();
  lean.add(...group.children);
  group.add(lean);
  return {
    group, lean, seat: { at: [0, 0.35, -0.5], size: 1.35 }, pipe: null, long: 14,
    step(dt, { speed, steer, down }) {
      prop.rotation.z += (14 + speed) * dt;
      lean.rotation.z += (-steer * 1.5 - lean.rotation.z) * min(1, dt * 4);
      lean.rotation.x += ((down - 0.5) * 0.12 - lean.rotation.x) * min(1, dt * 3);
      for (const w of wheels) w.rotation.x += speed * dt * 0.4;
    },
  };
}

const MAKERS = { picker: grapeHarvester, combine, train: pumpkinTrain, reel: melonReel, plane: seedPlane };

function steelPlow() {
  const group = new THREE.Group();
  const steel = cast('plow');
  steel.scale.x = ACRES[0].tool.wide / 15;
  group.add(steel);
  const casters = [-1, 1].map((s) => {
    const wheel = mesh(join(part(cylinder(0.46, 0.46, 0.3, 22), DARK, { turn: [0, 0, PI / 2] }), part(cylinder(0.24, 0.24, 0.34, 16), GOLD, { turn: [0, 0, PI / 2] })));
    wheel.position.set(s * ACRES[0].tool.wide * 0.4, 0.46, 0.8);
    group.add(wheel);
    return wheel;
  });
  return { group, roll(far) { for (const w of casters) w.rotation.x += far / 0.46; } };
}

function seedBox() {
  const group = new THREE.Group();
  const reach = SEEDER.wide / 2;
  const bits = [
    part(box(SEEDER.wide, 0.22, 0.24, 0.05), RED, { at: [0, 0.8, 0.5] }),
    part(box(SEEDER.wide, 0.18, 0.2, 0.05), RED, { at: [0, 0.8, -0.9] }),
    ...[-1, 1].map((k) => part(box(0.16, 0.16, 4.0, 0.04), RED, { at: [k, 0.9, 2.0], turn: [0, -k * 0.48, 0] })),
  ];
  for (const x of [-10.1, 0, 10.1]) bits.push(
    part(box(9.7, 1.0, 0.14, 0.04), WOOD, { at: [x, 1.5, 0.75] }),
    part(box(9.7, 1.0, 0.14, 0.04), WOOD, { at: [x, 1.5, -0.95] }),
    part(box(9.7, 0.14, 1.7, 0.04), WOOD, { at: [x, 1.0, -0.1] }),
    ...[-4.8, 4.8].map((k) => part(box(0.14, 1.0, 1.7, 0.04), WOOD, { at: [x + k, 1.5, -0.1] })),
    ...[-3.2, 0, 3.2].map((k) => part(box(0.2, 1.08, 1.94, 0.04), DARK, { at: [x + k, 1.46, -0.1] })),
  );
  for (let i = 0; i < 30; i++) {
    const x = -reach + i + 0.5;
    bits.push(part(cylinder(0.05, 0.07, 0.85, 8), DARK, { at: [x, 0.5, -0.9] }), part(cylinder(0.3, 0.3, 0.07, 18), STEEL, { at: [x, 0.3, -0.62], turn: [0, 0, PI / 2] }));
  }
  group.add(mesh(join(...bits)));
  const many = 2100;
  const seeds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 8, 6).scale(0.75, 0.5, 1.15), new THREE.MeshLambertMaterial(), many);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < many; i++) {
    const v = rand(i, 2) * 2 - 1;
    dummy.position.set((i % 3 - 1) * 10.1 + (rand(i) - 0.5) * 9.3, 1.86 + (1 - v * v) * 0.34 + rand(i, 3) * 0.06, -0.1 + v * 0.72);
    dummy.rotation.set(rand(i, 4) * 1.2 - 0.6, rand(i, 5) * 6, rand(i, 6) * 1.2 - 0.6);
    dummy.updateMatrix();
    seeds.setMatrixAt(i, dummy.matrix);
  }
  seeds.castShadow = seeds.receiveShadow = true;
  const bed = mesh(join(...[-10.1, 0, 10.1].map((x) => part(box(9.5, 0.3, 1.5, 0.12), ['#ffffff', '#ffffff'], { at: [x, 1.78, -0.1] }))));
  bed.material = new THREE.MeshLambertMaterial();
  const all = new THREE.Group();
  all.add(seeds, bed);
  group.add(all);
  const tint = new THREE.Color();
  return {
    group,
    fill([a, b]) { for (let i = 0; i < many; i++) seeds.setColorAt(i, tint.set(rand(i, 7) < 0.3 ? b : a).multiplyScalar(0.82 + rand(i, 8) * 0.3)); seeds.instanceColor.needsUpdate = true; bed.material.color.set(a).multiplyScalar(0.6); },
    level(k) { all.position.y = (k - 1) * 0.86; },
  };
}

function vinePlanter() {
  const group = new THREE.Group();
  group.add(cast('planter'));
  const young = join(
    part(cylinder(0.035, 0.045, 0.62, 7), ['#5a3b22', '#a87a48'], { at: [0, 0.31, 0] }),
    part(cylinder(0.05, 0.05, 0.16, 7), ['#a8242e', '#e8505a'], { at: [0, 0.5, 0] }),
    ...[0, 1, 2, 3].map((i) => part(new THREE.SphereGeometry(1, 7, 5), ['#4f8f2c', '#a9d64a'], { at: [cos(i * 1.6) * 0.12, 0.66 + (i % 2) * 0.09, sin(i * 1.6) * 0.12], turn: [0.4 * sin(i), i, 0.4], scale: [0.14, 0.035, 0.10] })),
  );
  const vines = (many) => { const m = new THREE.InstancedMesh(young, new THREE.MeshLambertMaterial({ vertexColors: true }), many); m.castShadow = true; m.frustumCulled = false; group.add(m); return m; };
  const EACH = 48;
  const racks = vines(EACH * 8);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < EACH * 8; i++) {
    const n = floor(i / 8);
    dummy.position.set(TUNNELS[i % 8] - 1.1 + (n % 12) * 0.2, 2.02, -0.7 + floor(n / 12) * 0.36);
    dummy.rotation.set((rand(i) - 0.5) * 0.25, rand(i, 2) * 6, (rand(i, 3) - 0.5) * 0.25);
    dummy.scale.setScalar(1.05);
    dummy.updateMatrix();
    racks.setMatrixAt(i, dummy.matrix);
  }
  const SPOKES = 6;
  const stars = vines(SPOKES * 8);
  const hubs = TUNNELS.map((x) => { const m = mesh(join(part(cylinder(0.5, 0.5, 0.12, 24), STEEL, { turn: [0, 0, PI / 2] }), part(cylinder(0.16, 0.16, 1.1, 12), GOLD, { turn: [0, 0, PI / 2] }), ...Array.from({ length: SPOKES }, (_, i) => part(box(0.16, 0.34, 0.16, 0.04), RED, { at: [0, cos(i / SPOKES * PI * 2) * 0.55, sin(i / SPOKES * PI * 2) * 0.55], turn: [i / SPOKES * PI * 2, 0, 0] })))); m.position.set(x, 1.12, -0.25); group.add(m); return m; });
  let turn = 0;
  return {
    group, fill() {},
    level(k) { racks.count = floor(EACH * 8 * max(0, min(1, k))); },
    roll(far) {
      turn += far / 1.1;
      for (const hub of hubs) hub.rotation.x = -turn;
      for (let k = 0; k < 8; k++) for (let i = 0; i < SPOKES; i++) {
        const a = i / SPOKES * PI * 2 - turn;
        dummy.position.set(TUNNELS[k], 1.12 + cos(a) * 0.6, -0.25 + sin(a) * 0.6);
        dummy.rotation.set(a, 0, 0);
        dummy.scale.setScalar(0.75);
        dummy.updateMatrix();
        stars.setMatrixAt(k * SPOKES + i, dummy.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
    },
  };
}

function tractor(kind) {
  const group = new THREE.Group();
  const rig = new THREE.Group();
  const lean = new THREE.Group();
  lean.add(sculpture(art.tractor, art['tractor-far'], 30));
  rig.add(lean);
  const wheels = [['wheel-back', 0.76, 0.74, -0.72], ['wheel-front', 0.66, 0.42, 1.15]].flatMap(([name, x, r, z]) => [-1, 1].map((s) => {
    const hub = new THREE.Group();
    const wheel = sculpture(art[name], art[`${name}-far`], 30);
    if (s < 0) wheel.scale.x = -1;
    hub.position.set(s * x, r, z);
    hub.add(wheel);
    Object.assign(hub, { r, wheel, steers: name === 'wheel-front' });
    rig.add(hub);
    return hub;
  }));
  rig.scale.setScalar(BIG);
  const tool = kind === 'seeder' ? seedBox() : kind === 'planter' ? vinePlanter() : steelPlow();
  tool.group.position.z = -SEEDER.back;
  group.add(rig, tool.group);
  let beat = 0;
  return {
    group, lean, seat: { at: [0, 0.44, -0.66], size: 1 }, pipe: [0, 3.3, 1.25], long: 9, fill: tool.fill,
    step(dt, { speed, steer, down, share, rolled }) {
      const move = min(1, Math.abs(speed) / 4);
      beat += dt;
      lean.position.y = sin(beat * 46) * 0.005 + sin(rolled * 1.7) * 0.018 * move;
      lean.rotation.x = -down * move * 0.018 + sin(rolled * 1.1) * 0.006 * move;
      lean.rotation.z = sin(rolled * 1.3) * 0.012 * move + steer * speed * 0.004;
      for (const hub of wheels) { hub.wheel.rotation.x += speed * dt / hub.r / BIG; if (hub.steers) hub.rotation.y = steer; }
      tool.group.position.y = (1 - down) * 0.5 - down * 0.1 + sin(rolled * 2.3) * 0.015 * move;
      tool.roll?.(speed * dt);
      tool.level?.(1 - share);
    },
  };
}
const BIG = 1.45;

export class Outfit {
  constructor(kind, look = 1) {
    this.kind = kind;
    this.machine = MAKERS[kind]?.() ?? tractor(kind);
    const { group, lean = group, seat, tail } = this.machine;
    this.own = !MAKERS[kind];
    this.driver = new Person(look, 'driver');
    this.driver.position.set(...seat.at);
    this.driver.scale.setScalar(seat.size * 1.04);
    this.driver.legs.forEach((leg, i) => leg.rotation.set(-1.12, 0, i ? 0.16 : -0.16));
    this.driver.arms.forEach((arm, i) => arm.rotation.set(-1.02, 0, i ? -0.1 : 0.1));
    lean.add(this.driver);
    this.parts = tail ? [group, tail] : [group];
  }

  set visible(on) { for (const one of this.parts) one.visible = on; }

  pose(dt, now, time, hear = () => {}) {
    const { machine, driver, own } = this;
    const { x, z, yaw, speed, steer, down, rolled, high = 0 } = now;
    const bob = high ? high + (1 - down) * 5 + sin(time * 1.1) * 0.25 : own ? 0 : sin(rolled * 1.7) * 0.02 * min(1, Math.abs(speed) / 4) - (machine.sink ?? 0) * down;
    machine.group.position.set(x, bob, z);
    machine.group.rotation.y = yaw + PI;
    machine.step(dt, { ...now, hear, at: now });
    driver.top.rotation.z = -steer * 0.12;
  }
}
