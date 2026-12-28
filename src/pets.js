import * as THREE from 'three';
import { NEST, height } from './place.js';
import { ANIMALS, HATCH } from './economy.js';
import { art } from './art.js';
import { sculpture, mesh, part, join, ball, cylinder } from './models.js';
import { Beast } from './beast.js';
import { BUILD, Herd, SITS, sits } from './rules/herd.js';

const { PI, sin, cos, abs, min, max, hypot, random } = Math;

const SIT = { root: 0.58, leg: 0.64, shin: 1.05, foot: 0.45, arm: 0.58, neck: 0.42, drop: 0.105 };
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SIDES = [['L', 1], ['R', -1]];

export class Animal extends THREE.Group {
  swing = 0;
  phase = random() * 6;
  time = random() * 9;
  bow = 0;
  cheer = 0;
  sit = 0;
  grown = 1;

  constructor(id) {
    super();
    Object.assign(this, { who: id, build: BUILD[id], beast: new Beast(id) });
    this.whole = new THREE.Group();
    this.whole.add(this.beast);
    this.add(this.whole, this.beast.ground);
    this.scale.setScalar(this.build.size);
  }

  face(dx, dz, dt) {
    const aim = Math.atan2(dx, dz);
    this.rotation.y += Math.atan2(sin(aim - this.rotation.y), cos(aim - this.rotation.y)) * min(1, dt * 6);
  }

  animate(dt, speed) {
    const { who: id, build, whole, beast, bow } = this;
    this.time += dt;
    this.swing += (min(1, speed / build.pace) - this.swing) * min(1, dt * 8);
    this.phase += dt * build.beat * max(0.2, speed / build.pace);
    this.cheer = max(0, this.cheer - dt);
    const { swing, phase, time, cheer } = this;
    const look = sin(time * 0.7) * sin(time * 0.31) * (1 - swing) * (1 - bow);
    const breath = sin(time * 2.1);
    const flick = (at) => max(0, sin(time * 0.83 + at)) ** 40 * sin(time * 30);
    whole.position.y = 0;
    whole.rotation.set(0, 0, 0);
    beast.blink(cheer ? 0.55 : max(0, 1 - abs((time % 3.7) - 0.09) / 0.09));

    if (id === 'hen' || id === 'duck' || id === 'rooster') {
      const step = sin(phase) * swing;
      for (const [k, s] of SIDES) {
        const lift = max(0, cos(phase) * -s) * swing;
        beast.turn(`leg${k}`, step * s * 0.55 - lift * 0.35);
        beast.turn(`foot${k}`, lift * 1.05 - min(0, step * s) * -0.25);
        beast.turn(`wing${k}`, 0, 0, s * (0.02 + swing * 0.03 + (cheer ? 0.55 + sin(cheer * 34) * 0.5 : 0) + max(0, -bow) * (0.35 + sin(time * 26) * 0.25)));
      }
      whole.rotation.z = step * (id === 'duck' ? 0.13 : 0.06);
      whole.position.y = abs(cos(phase)) * 0.008 * swing;
      const peck = bow > 0.6 ? sin(time * 9) * 0.14 : 0;
      const bob = sin(phase * 2) * 0.20 * swing;
      beast.turn('root', bow * 0.42);
      beast.turn('neck', bow * 1.05 + bob + peck, look * 0.5);
      beast.turn('head', bow * 0.35 - bob, look * 0.8, look * 0.15 + flick(1) * 0.1);
      beast.turn('tail', breath * 0.02 - bow * 0.2, id === 'duck' ? flick(3) * 0.25 : 0);
    } else if (id === 'rabbit') {
      const hop = max(0, sin(phase)), fall = cos(phase);
      whole.position.y = hop * 0.15 * swing;
      whole.rotation.x = -fall * 0.24 * swing * (hop > 0 ? 1 : 0.3);
      for (const [k] of SIDES) {
        beast.turn(`leg${k}`, swing * (hop * 0.9 * fall + hop * 0.35));
        beast.turn(`foot${k}`, swing * hop * 0.7);
        beast.turn(`arm${k}`, -swing * hop * (0.55 + 0.5 * fall));
      }
      beast.turn('chest', -swing * hop * 0.12 + bow * 0.10);
      beast.turn('neck', bow * 0.55, look * 0.4);
      beast.turn('head', bow * 0.45 + (bow > 0.6 ? sin(time * 14) * 0.03 : sin(time * 11) * 0.008), look * 0.6, look * 0.15);
      beast.turn('earL', -0.55 * swing + flick(0) * 0.25 - bow * 0.15, 0, look * 0.12);
      beast.turn('earR', -0.55 * swing + flick(2) * 0.25 - bow * 0.15, 0, look * 0.12);
      beast.turn('tail', flick(4) * 0.4);
    } else if (id === 'dragon') {
      const air = swing;
      whole.position.y = air * (0.26 + sin(time * 3.2) * 0.03);
      whole.rotation.x = air * 0.42;
      for (const [k, s] of SIDES) {
        const flap = sin(time * 13) * air;
        beast.turn(`leg${k}`, air * 0.75);
        beast.turn(`foot${k}`, air * 0.4);
        beast.turn(`arm${k}`, air * 0.35 + breath * 0.03 - (cheer ? 0.9 + sin(cheer * 18) * 0.3 : 0));
        beast.turn(`wing${k}`, 0, s * (0.55 * (1 - air) - 0.1), s * (flap * 0.75 + air * 0.1 + breath * 0.03 + (cheer ? sin(cheer * 24) * 0.35 : 0)));
        beast.turn(`web${k}`, 0, s * 0.35 * (1 - air), s * sin(time * 13 - 0.9) * air * 0.45);
        beast.turn(`ear${k}`, 0, s * (0.15 + flick(s) * 0.2 + air * 0.4));
      }
      const wag = sin(time * (1.6 + (cheer ? 7 : 0)));
      beast.turn('tail', air * 0.55, wag * 0.16);
      beast.turn('tip', air * 0.2 + 0.05, wag * 0.28);
      beast.turn('fin', 0.1, wag * 0.3);
      beast.turn('chest', bow * 0.2 + breath * 0.012);
      beast.turn('neck', bow * 0.4 - air * 0.2, look * 0.3);
      beast.turn('head', bow * 0.4 - air * 0.25, look * 0.6, look * 0.14);
      beast.turn('jaw', bow * 0.3 + (cheer ? 0.22 : 0));
    } else {
      const reach = { pig: 0.42, goat: 0.42, dog: 0.55, cat: 0.48, horse: 0.42 }[id] ?? 0.36;
      const trot = id === 'dog' || id === 'cat' ? 1 : id === 'horse' ? smooth(3, 6, speed) : 0;
      const sit = this.sit = SITS[id] ? this.sit + ((swing < 0.1 && !cheer && this.sitting ? 1 : 0) - this.sit) * min(1, dt * 5) : 0;
      for (const [k, s] of SIDES) {
        const back = phase + (s > 0 ? 0 : PI), front = back + PI / 2 * (1 + trot);
        const up = max(0, -cos(back)) * swing, high = max(0, -cos(front)) * swing;
        beast.turn(`leg${k}`, sin(back) * reach * swing - up * 0.22 - sit * SIT.leg);
        beast.turn(`shin${k}`, up * 0.55 + sit * SIT.shin);
        beast.turn(`foot${k}`, up * 0.35 - sit * SIT.foot);
        beast.turn(`arm${k}`, sin(front) * reach * swing - high * 0.25 + sit * SIT.arm);
        beast.turn(`fore${k}`, high * 0.95);
        beast.turn(`hand${k}`, high * 0.45);
        beast.turn(`ear${k}`, 0, flick(s * 2) * 0.2, s * (flick(s) * 0.35 - bow * 0.15));
      }
      whole.position.y = abs(sin(phase)) * 0.010 * swing;
      whole.rotation.z = sin(phase) * 0.022 * swing;
      const down = { cow: [1.15, 0.05], sheep: [1.05, 0.15], pig: [0.62, 0.25], goat: [1.15, 0.15], horse: [1.2, 0.1], dog: [0.55, 0.3], cat: [0.75, 0.25] }[id];
      const chew = bow > 0.6 ? sin(time * 5) * 0.05 : 0;
      beast.turn('root', -sit * SIT.root);
      whole.position.y -= sit * SIT.drop * (id === 'cat' ? 0.66 : 1);
      beast.turn('chest', breath * 0.006);
      beast.turn('neck', bow * down[0] + sit * SIT.neck + chew + sin(phase * 2) * 0.035 * swing, look * 0.45);
      beast.turn('head', bow * down[1] - chew * 0.5, look * 0.5, look * 0.12);
      if (id === 'dog') beast.turn('tail', sit * 0.5 - swing * 0.3, sin(time * (cheer ? 19 : 9)) * (0.25 + 0.2 * flick(1) + (cheer ? 0.4 : 0)));
      else if (id === 'cat') beast.turn('tail', sit * 0.7 + sin(time * 0.9) * 0.10, 0, sin(time * 1.3) * 0.22);
      else beast.turn('tail', id === 'horse' ? -swing * trot * 0.4 : 0, 0, sin(time * 1.4) * (id === 'horse' ? 0.12 : 0.22) + flick(5) * 0.5);
    }
    if (cheer) { whole.position.y += abs(sin(cheer * 9)) * 0.08; whole.rotation.y = sin(cheer * 9) * 0.22; }
    beast.ground.material.opacity = 1 / (1 + max(0, whole.position.y) * 9);
  }
}

const wool = () => join([[0, 0, 0, 0.17], [0.13, 0.03, 0.04, 0.12], [-0.13, 0.02, -0.03, 0.125], [0.03, 0.12, -0.05, 0.115], [-0.03, -0.09, 0.08, 0.12], [0.04, 0.02, 0.13, 0.11], [0, 0.03, -0.13, 0.115]].map(([x, y, z, r]) => part(ball(r, 2), ['#e2d3bd', '#fffaf0'], { at: [x, y, z] })));
const milk = () => join(part(cylinder(0.1, 0.115, 0.26, 24), ['#efe9da', '#ffffff']), part(cylinder(0.052, 0.1, 0.08, 24), '#ffffff', { at: [0, 0.17, 0] }), part(cylinder(0.055, 0.052, 0.07, 24), '#ffffff', { at: [0, 0.24, 0] }), part(cylinder(0.064, 0.064, 0.035, 24), '#c4452f', { at: [0, 0.285, 0] }));
export class Pets extends Herd {
  #time = 0;
  #signs = new Map();

  constructor(scene, game, garden, on) {
    super({ animal: (id) => new Animal(id), add: (pet) => scene.add(pet), remove: (pet) => { scene.remove(pet); this.#unsign(pet); } }, game, garden, on);
    this.scene = scene;
    this.nest = new THREE.Group();
    this.nest.position.set(NEST.x, height(NEST.x, NEST.z) + 0.02, NEST.z);
    this.nest.scale.setScalar(1.7);
    this.nest.add(sculpture(art.nest, art['nest-far'], 14));
    this.eggs = Object.fromEntries(['speckled', 'striped', 'golden'].map((kind) => { const m = sculpture(art[`egg-${kind}`], art[`egg-${kind}-far`], 12); m.position.y = 0.05; this.nest.add(m); return [`egg-${kind}`, m]; }));
    scene.add(this.nest);
  }

  #unsign(pet) {
    if (this.#signs.has(pet)) this.scene.remove(this.#signs.get(pet));
    this.#signs.delete(pet);
  }

  sign(pet) {
    if (!pet.full && !this.#signs.has(pet)) return;
    if (!this.#signs.has(pet)) {
      const one = mesh(pet.who === 'sheep' ? wool() : milk());
      this.scene.add(one);
      this.#signs.set(pet, one);
    }
    const sign = this.#signs.get(pet);
    sign.visible = pet.full && pet !== this.ridden;
    sign.position.set(pet.position.x, pet.position.y + pet.build.size * 1.12 + sin(this.#time * 2.4) * 0.06, pet.position.z);
    sign.rotation.y = this.#time * 1.3;
  }

  #rock(dt) {
    this.#time += dt;
    const { nest } = this.game;
    this.nest.visible = this.game.stand;
    for (const [id, egg] of Object.entries(this.eggs)) egg.visible = nest?.egg === id;
    if (!nest) return;
    const near = max(0, 1 - (nest.left - dt) / HATCH);
    const rock = sin(this.#time * 22) * max(0, sin(this.#time * (1.4 + near * 3))) ** 3 * (0.05 + 0.13 * near);
    this.eggs[nest.egg].rotation.set(rock * 0.6, 0.4, rock);
  }

  adopt(pet) { Object.assign(pet, { grown: 1, work: 0, mood: '' }); this.all.push(pet); }
  release(pet) { this.all = this.all.filter((one) => one !== pet); this.#unsign(pet); }

  show(dt, player) {
    const { nest } = this.game;
    this.#rock(dt);
    if (nest) nest.left = max(0.05, nest.left - dt);
    for (const pet of this.all) {
      if (pet !== this.ridden && !pet.held) {
        const far = hypot(player.x - pet.position.x, player.z - pet.position.z);
        if (pet.mood === 'work') pet.work = max(0.01, pet.work - dt);
        pet.sitting = sits(pet, far);
        this.swell(pet, dt);
        this.bend(pet, dt);
      }
      if (pet.build.gives) this.sign(pet);
    }
  }

  update(dt, near) {
    this.#rock(dt);
    super.update(dt, near);
  }
}
export const petName = (id) => ANIMALS.find((one) => one.id === id).name;
