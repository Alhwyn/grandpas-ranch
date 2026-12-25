// The farm animals: the nest where their eggs hatch, how they move, and the small thing each does to help.
import * as THREE from 'three';
import { FIELDS, NEST, plotX, plotZ, height } from './place.js';
import { ANIMALS, CROPS, HATCH, isFruit } from './economy.js';
import { art } from './art.js';
import { sculpture } from './models.js';
import { Beast } from './beast.js';
import { walk } from './people.js';
import { GROWING, RIPE } from './garden.js';

const { PI, sin, cos, abs, min, max, hypot, random } = Math;

// Size, pace, steps, and seconds between two good deeds.
const BUILD = {
  hen: { size: 1.5, pace: 1.3, beat: 11, rest: 80 },
  duck: { size: 1.5, pace: 1.25, beat: 10, rest: 3 },
  rabbit: { size: 1.45, pace: 2.6, beat: 10, rest: 7 },
  pig: { size: 1.3, pace: 1.2, beat: 7.5, rest: 55 },
  sheep: { size: 1.25, pace: 1.0, beat: 6.5, rest: 1e9 },
  cow: { size: 1.3, pace: 1.0, beat: 5, rest: 1e9 },
  dragon: { size: 1.35, pace: 2.4, beat: 7, rest: 45 },
};
// Where they like to be when there is nothing to do: mostly on the paths, where the grass does not hide them.
const SPOTS = [[-3, -8.6], [-9, -8.0], [-13, -7.8], [0.3, -4], [0, 1], [2, 6.6], [6, 6.4], [0, -13], [0.2, -19.5], [6, -8.2], [-11.6, 0.4], [-2, 11], [-3, 14.6], [10.5, -7.6]];
const SIDES = [['L', 1], ['R', -1]];

export class Animal extends THREE.Group {
  swing = 0; // 1 at a full walk
  phase = random() * 6;
  time = random() * 9;
  bow = 0; // 1 with its head down
  cheer = 0;
  grown = 1;

  constructor(id) {
    super();
    Object.assign(this, { who: id, build: BUILD[id], beast: new Beast(id) });
    this.whole = new THREE.Group();
    this.whole.add(this.beast);
    this.add(this.whole, this.beast.ground); // its shadow stays on the ground when it hops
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
    const flick = (at) => max(0, sin(time * 0.83 + at)) ** 40 * sin(time * 30); // an ear, now and then
    whole.position.y = 0;
    whole.rotation.set(0, 0, 0);
    // A blink every few seconds, slow when it is being loved.
    beast.blink(cheer ? 0.55 : max(0, 1 - abs((time % 3.7) - 0.09) / 0.09));

    if (id === 'hen' || id === 'duck') {
      const step = sin(phase) * swing;
      for (const [k, s] of SIDES) {
        const lift = max(0, cos(phase) * -s) * swing;
        beast.turn(`leg${k}`, step * s * 0.55 - lift * 0.35);
        beast.turn(`foot${k}`, lift * 1.05 - min(0, step * s) * -0.25);
        // Wings lift a little for balance, and flap for joy.
        beast.turn(`wing${k}`, 0, 0, s * (0.02 + swing * 0.03 + (cheer ? 0.55 + sin(cheer * 34) * 0.5 : 0)));
      }
      whole.rotation.z = step * (id === 'duck' ? 0.13 : 0.06);
      whole.position.y = abs(cos(phase)) * 0.008 * swing;
      const peck = bow > 0.6 ? sin(time * 9) * 0.14 : 0;
      // The head waits, then catches up, as birds' heads do.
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
        // Folded back when it stands, wide open in the air.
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
      // Four legs, one after the other: back left, front left, back right, front right.
      const reach = id === 'pig' ? 0.42 : 0.36;
      for (const [k, s] of SIDES) {
        const back = phase + (s > 0 ? 0 : PI), front = back + PI / 2;
        const up = max(0, -cos(back)) * swing, high = max(0, -cos(front)) * swing;
        beast.turn(`leg${k}`, sin(back) * reach * swing - up * 0.22);
        beast.turn(`shin${k}`, up * 0.55);
        beast.turn(`foot${k}`, up * 0.35);
        beast.turn(`arm${k}`, sin(front) * reach * swing - high * 0.25);
        beast.turn(`fore${k}`, high * 0.95);
        beast.turn(`hand${k}`, high * 0.45);
        beast.turn(`ear${k}`, 0, flick(s * 2) * 0.2, s * (flick(s) * 0.35 - bow * 0.15));
      }
      whole.position.y = abs(sin(phase)) * 0.010 * swing;
      whole.rotation.z = sin(phase) * 0.022 * swing;
      const down = { cow: [1.15, 0.05], sheep: [1.05, 0.15], pig: [0.62, 0.25] }[id];
      const chew = bow > 0.6 ? sin(time * 5) * 0.05 : 0;
      beast.turn('chest', breath * 0.006);
      beast.turn('neck', bow * down[0] + chew + sin(phase * 2) * 0.035 * swing, look * 0.45);
      beast.turn('head', bow * down[1] - chew * 0.5, look * 0.5, look * 0.12);
      beast.turn('tail', 0, 0, sin(time * 1.4) * 0.22 + flick(5) * 0.5);
    }
    if (cheer) { whole.position.y += abs(sin(cheer * 9)) * 0.08; whole.rotation.y = sin(cheer * 9) * 0.22; }
    beast.ground.material.opacity = 1 / (1 + whole.position.y * 9);
  }
}

export class Pets {
  all = [];
  #time = 0;

  // `on`: hatched(id), seed(pet, crop), water(i), grow(pet, i), coins(pet), gold(pet, i), petted(pet).
  constructor(scene, game, garden, on) {
    Object.assign(this, { scene, game, garden, on });
    this.nest = new THREE.Group();
    this.nest.position.set(NEST.x, height(NEST.x, NEST.z) + 0.02, NEST.z);
    this.nest.scale.setScalar(1.7);
    this.nest.add(sculpture(art.nest, art['nest-far'], 14));
    this.eggs = Object.fromEntries(['speckled', 'striped', 'golden'].map((kind) => { const m = sculpture(art[`egg-${kind}`], art[`egg-${kind}-far`], 12); m.position.y = 0.05; this.nest.add(m); return [`egg-${kind}`, m]; }));
    scene.add(this.nest);
  }

  sync() {
    for (const id of this.game.animals) if (!this.all.some((pet) => pet.who === id)) this.#add(id, SPOTS[this.all.length * 5 % SPOTS.length]);
  }

  #add(id, [x, z]) {
    const pet = new Animal(id);
    pet.position.set(x, height(x, z), z);
    Object.assign(pet, { rest: pet.build.rest * 0.4 + 2, idle: 1 + random() * 3, goal: null, target: -1, work: 0, loved: 0 });
    this.scene.add(pet);
    this.all.push(pet);
    return pet;
  }

  clear() {
    for (const pet of this.all) { this.#drop(pet); this.scene.remove(pet); }
    this.all.length = 0;
  }

  near({ x, z }) { return this.all.find((pet) => hypot(pet.position.x - x, pet.position.z - z) < 1.9); }

  // A pat makes it happy, and it gets on with its good deed sooner.
  pat(pet) {
    pet.cheer = 1.2;
    pet.idle = 1.6;
    if (pet.loved <= 0) { pet.loved = 40; pet.rest = min(pet.rest, 2.5); }
    this.on.petted(pet);
  }

  update(dt, player) {
    this.#time += dt;
    const { nest } = this.game;
    this.nest.visible = this.game.stand;
    for (const [id, egg] of Object.entries(this.eggs)) egg.visible = nest?.egg === id;
    if (nest) {
      nest.left -= dt;
      // It rocks now and then, and harder towards the end.
      const near = max(0, 1 - nest.left / HATCH);
      const rock = sin(this.#time * 22) * max(0, sin(this.#time * (1.4 + near * 3))) ** 3 * (0.05 + 0.13 * near);
      this.eggs[nest.egg].rotation.set(rock * 0.6, 0.4, rock);
      if (nest.left <= 0) {
        this.game.nest = null;
        this.game.animals.push(nest.id);
        const pet = this.#add(nest.id, [NEST.x, NEST.z]);
        Object.assign(pet, { grown: 0.25, cheer: 2, idle: 4 });
        pet.rotation.y = Math.atan2(player.x - NEST.x, player.z - NEST.z);
        this.on.hatched(nest.id, nest.egg);
      }
    }
    for (const pet of this.all) this.#live(pet, dt, player);
  }

  #live(pet, dt, player) {
    pet.rest -= dt;
    pet.idle -= dt;
    pet.loved -= dt;
    if (pet.grown < 1) { pet.grown = min(1, pet.grown + dt * 0.7); pet.scale.setScalar(pet.build.size * (pet.grown + sin(pet.grown * PI) * 0.25)); }
    const dx = player.x - pet.position.x;
    const dz = player.z - pet.position.z;
    let down = 0;
    if (pet.cheer) { pet.face(dx, dz, dt); this.#stand(pet, dt); } else if (pet.work > 0) {
      // In the middle of its deed.
      pet.work -= dt;
      down = pet.who === 'dragon' ? 0.25 : 1;
      this.#stand(pet, dt);
      if (pet.work <= 0) this.#deed(pet);
    } else if (pet.rest <= 0 && this.#seek(pet)) {
      const [x, z] = this.#place(pet);
      const far = hypot(x - pet.position.x, z - pet.position.z);
      if (far > 0.75) walk(pet, x, z, pet.build.pace * 1.35, dt);
      else { pet.face(x - pet.position.x, z - pet.position.z, dt); this.#stand(pet, dt); pet.work = pet.who === 'duck' ? 0.35 : pet.who === 'rabbit' ? 0.7 : 1.5; }
    } else if (pet.idle > 0) {
      this.#stand(pet, dt);
      if (hypot(dx, dz) < 2.6) pet.face(dx, dz, dt); else if (pet.who !== 'dragon') down = sin(pet.time * 0.9) > 0.1 ? 1 : 0; // a bite to eat
    } else {
      pet.goal ??= SPOTS[Math.floor(random() * SPOTS.length)].map((v) => v + (random() - 0.5) * 1.8);
      if (walk(pet, ...pet.goal, pet.build.pace, dt)) { pet.goal = null; pet.idle = 3 + random() * 6; }
    }
    pet.bow += (down - pet.bow) * min(1, dt * 7);
  }

  #stand(pet, dt) {
    pet.position.y = height(pet.position.x, pet.position.z);
    pet.animate(dt, 0);
  }

  // Finds a plant for its deed, or a bare bit of path. False if there is nothing for it to do.
  #seek(pet) {
    const { garden } = this;
    const wants = {
      duck: (i, plot) => !plot.wet && garden.state(i) === GROWING,
      rabbit: (i, plot) => garden.state(i) === GROWING && plot.age < 0.8,
      dragon: (i, plot) => garden.state(i) === RIPE && !plot.luck && plot.part < 0,
    }[pet.who];
    if (!wants) { if (pet.who === 'sheep' || pet.who === 'cow') return false; pet.dig ??= this.#ground(); return true; }
    if (pet.target >= 0 && !wants(pet.target, garden.plots[pet.target])) this.#drop(pet);
    if (pet.target < 0) {
      pet.target = garden.find(pet.position.x, pet.position.z, wants);
      if (pet.target < 0) { pet.rest = 2; return false; }
      if (pet.who !== 'dragon') garden.plots[pet.target].busy = pet;
    }
    return true;
  }

  #ground() {
    const [x, z] = FIELDS[Math.floor(random() * this.game.fields)];
    return [x + (random() < 0.5 ? -4.4 : 4.4), z + (random() - 0.5) * 6];
  }

  #place(pet) { return pet.target >= 0 ? [plotX(pet.target), plotZ(pet.target)] : pet.dig; }

  #drop(pet) {
    if (this.garden.plots[pet.target]?.busy === pet) this.garden.plots[pet.target].busy = null;
    pet.target = -1;
  }

  #deed(pet) {
    const i = pet.target;
    pet.rest = pet.build.rest * (0.85 + random() * 0.3);
    pet.dig = null;
    this.#drop(pet);
    if (pet.who === 'duck') this.on.water(i);
    else if (pet.who === 'rabbit') { this.garden.plots[i].age = min(1 - 1e-4, this.garden.plots[i].age + 0.35); this.garden.plots[i].pop = 1; this.on.grow(pet, i); }
    else if (pet.who === 'dragon') { Object.assign(this.garden.plots[i], { luck: 1, pop: 1 }); this.on.gold(pet, i); }
    else if (pet.who === 'pig') this.on.coins(pet);
    else {
      const could = CROPS.map((_, k) => k).filter((k) => isFruit(k) && CROPS[k].from <= this.game.seeds);
      if (could.length) this.on.seed(pet, could[Math.floor(random() ** 0.8 * could.length)]);
    }
  }
}
export const petName = (id) => ANIMALS.find((one) => one.id === id).name;
