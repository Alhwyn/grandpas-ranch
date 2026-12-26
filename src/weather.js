// The weather: what comes when, what it does to the crops, and the things that fall out of the sky.
import * as THREE from 'three';
import { MARKS, WEATHER, has, dusk } from './economy.js';
import { FIELDS, FIELD, HILL, plotX, plotZ } from './place.js';

const BOLTS = 3;
const METEORS = 5;
const FALL = 1.1; // seconds a meteor takes
const any = (list) => list[Math.floor(Math.random() * list.length)];
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, fog: false, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });

// A jagged stroke from the clouds to the ground, with a few branches. One unit is a metre.
function boltShape() {
  const points = [];
  const line = (from, to, wide, steps) => {
    let a = from;
    for (let i = 1; i <= steps; i++) {
      const b = from.clone().lerp(to, i / steps);
      if (i < steps) b.x += (Math.random() - 0.5) * 2.6, b.z += (Math.random() - 0.5) * 2.6;
      const thin = wide * (1 - 0.5 * i / steps);
      for (const [dx, dz] of [[thin, 0], [0, thin]]) {
        const side = new THREE.Vector3(dx, 0, dz);
        const [p, q, r, s] = [a.clone().sub(side), a.clone().add(side), b.clone().add(side), b.clone().sub(side)];
        points.push(p, q, r, p, r, s);
      }
      if (steps > 6 && i > 4 && i < steps - 2 && Math.random() < 0.3) line(b, b.clone().add(new THREE.Vector3((Math.random() - 0.5) * 12, -5 - Math.random() * 4, (Math.random() - 0.5) * 12)), thin * 0.5, 4);
      a = b;
    }
  };
  line(new THREE.Vector3(5, 46, -4), new THREE.Vector3(), 0.13, 20);
  return new THREE.BufferGeometry().setFromPoints(points);
}

export class Weather {
  kind = 'sun';
  left = 140;
  #next = 0; // until the next bolt or meteor
  #flash = 0;
  #spot = new THREE.Vector3();

  // `on` hears: change(kind), struck(x, z), landed(x, z), marked(i, mark, before).
  constructor(scene, game, garden, world, on) {
    Object.assign(this, { game, garden, world, on });
    this.bolts = Array.from({ length: BOLTS }, () => {
      const group = new THREE.Group();
      const shape = boltShape();
      group.add(new THREE.Mesh(shape, glow('#ffffff')), new THREE.Mesh(shape, glow('#8fb4ff', 0.5)));
      group.children[1].scale.set(1.04, 1, 1.04);
      for (const m of group.children) { m.material.side = THREE.DoubleSide; m.frustumCulled = false; }
      group.visible = false;
      group.life = 0;
      scene.add(group);
      return group;
    });
    const head = new THREE.IcosahedronGeometry(0.34, 2);
    // A tail that fades out behind.
    const tail = new THREE.ConeGeometry(0.40, 15, 14, 8, true).translate(0, 7.5, 0);
    const { position } = tail.attributes;
    tail.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: position.count }, (_, i) => Array(3).fill((1 - position.getY(i) / 15) ** 2)).flat(), 3));
    this.meteors = Array.from({ length: METEORS }, () => {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(head, glow('#fff6d8')), new THREE.Mesh(tail, glow('#ff9ad8', 0.6)), new THREE.Mesh(tail, glow('#9ad0ff', 0.5)));
      for (const m of group.children.slice(1)) m.material.vertexColors = true;
      group.children[2].scale.set(0.55, 0.7, 0.55);
      group.visible = false;
      group.time = -1;
      scene.add(group);
      return group;
    });
  }

  set(kind, left) { this.kind = kind; this.left = left; this.#next = 2.5; }

  // What comes after what: a rainbow after rain, sun in between, and each kind shows itself once before it is up to chance.
  #turn() {
    const { game } = this;
    if (this.kind === 'rain' || this.kind === 'storm') { this.set('bow', WEATHER.bow.time); this.on.change('bow'); return; }
    if (this.kind !== 'sun') { this.set('sun', (80 + Math.random() * 60) * (has(game, 'gale') ? 0.4 : 1)); return; }
    const kinds = ['rain', 'snow', 'storm', 'stars'];
    const fresh = kinds.find((kind) => !game.skies.includes(kind));
    const pool = kinds.flatMap((kind) => (kind === game.skies.at(-1) ? [] : Array(WEATHER[kind].often).fill(kind)));
    const kind = fresh ?? any(pool);
    game.skies = [...game.skies.filter((k) => k !== kind), kind];
    this.set(kind, WEATHER[kind].time);
    this.on.change(kind);
  }

  update(dt, away) {
    this.left -= dt;
    if (this.left <= 0) { if (away) this.set('sun', 100); else this.#turn(); }
    const { garden, world, kind } = this;
    garden.raining = kind === 'rain' || kind === 'storm';
    garden.rainbow = kind === 'bow';
    garden.touching = { rain: 1, storm: 1, snow: 2 }[kind] ?? 0;
    if (kind === 'storm' || kind === 'stars') {
      this.#next -= dt;
      if (this.#next <= 0 && this.left > 1.5) {
        if (kind === 'storm') { this.#next = 3 + Math.random() * 2.5; this.strike(); } else { this.#next = 2.2 + Math.random() * 2; this.fall(); }
      }
    }
    this.#show(dt);
    const step = (from, to, rate) => from + Math.max(-rate * dt, Math.min(rate * dt, to - from));
    const aim = { grey: { rain: 1, storm: 1.25, snow: 0.72 }[kind] ?? 0, bow: kind === 'bow' ? 1 : 0, snow: kind === 'snow' ? 1 : 0, dusk: Math.max(kind === 'stars' ? 1 : 0, dusk(this.game)) };
    let moved = away;
    for (const [name, to] of Object.entries(aim)) {
      const now = step(world[name], to, name === 'snow' && !to ? 0.05 : 0.28);
      if (now !== world[name]) { world[name] = now; moved = true; }
    }
    this.#flash = Math.max(0, this.#flash - dt * 3.4);
    const flash = this.#flash * (0.6 + 0.4 * Math.sin(this.#flash * 40));
    if (flash !== world.flash) { world.flash = flash; moved = true; }
    if (moved) world.relight();
  }

  // Somewhere worth hitting: mostly a plant in the fields.
  #target() {
    const planted = [];
    for (const i of this.garden.in()) if (this.garden.plots[i].crop >= 0) planted.push(i);
    return planted.length && Math.random() < 0.8 ? any(planted) : -1;
  }
  #place(i, spot) {
    if (i >= 0) return spot.set(plotX(i), 0.7, plotZ(i));
    const [x, z] = any([...FIELDS.slice(this.game.fields), [HILL.x + 14, HILL.z + 22], [-16, -14]]);
    return spot.set(x + (Math.random() - 0.5) * FIELD * 2, 0, z + (Math.random() - 0.5) * FIELD * 2);
  }

  // Leaves a mark on a crop. One that was still growing is ripe at once.
  mark(i, mark) {
    const before = this.garden.plots[i].marks;
    if (this.garden.mark(i, mark)) this.on.marked(i, mark, before);
  }

  strike(i = this.#target()) {
    const at = this.#place(i, this.#spot);
    const bolt = this.bolts.find((b) => b.life <= 0) ?? this.bolts[0];
    bolt.position.copy(at);
    bolt.rotation.y = Math.random() * 6.28;
    bolt.life = 0.42;
    this.#flash = 1;
    if (i >= 0) this.mark(i, MARKS.shocked.bit);
    this.on.struck(at.x, at.z);
  }

  fall(i = this.#target()) {
    const meteor = this.meteors.find((m) => m.time < 0);
    if (!meteor) return;
    this.#place(i, meteor.to = new THREE.Vector3());
    const a = -1.9 + (Math.random() - 0.5) * 0.7; // out of the north, over the hill
    meteor.from = meteor.to.clone().add(new THREE.Vector3(Math.cos(a) * 34, 44, Math.sin(a) * 34));
    meteor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), meteor.from.clone().sub(meteor.to).normalize());
    meteor.plot = i;
    meteor.time = 0;
    this.on.falling(meteor.to.x, meteor.to.z);
  }

  #show(dt) {
    for (const bolt of this.bolts) {
      bolt.life = Math.max(0, bolt.life - dt);
      bolt.visible = bolt.life > 0;
      const lit = (bolt.life / 0.42) * (Math.sin(bolt.life * 90) > -0.5 ? 1 : 0.25);
      bolt.children[0].material.opacity = lit;
      bolt.children[1].material.opacity = lit * 0.5;
    }
    for (const meteor of this.meteors) {
      if (meteor.time < 0) continue;
      meteor.time += dt;
      const t = Math.min(1, meteor.time / FALL);
      meteor.visible = t < 1;
      meteor.position.lerpVectors(meteor.from, meteor.to, t * t * 0.35 + t * 0.65);
      meteor.children[0].rotation.y += dt * 9;
      if (t < 1) continue;
      meteor.time = -1;
      if (meteor.plot >= 0 && this.garden.plots[meteor.plot].crop >= 0) this.mark(meteor.plot, MARKS.starlit.bit);
      this.on.landed(meteor.to.x, meteor.to.z);
    }
  }
}
