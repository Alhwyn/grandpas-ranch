// The farm animals: the nest where their eggs hatch, how they move, and the small thing each does to help.
import * as THREE from 'three';
import { FIELDS, NEST, plotX, plotZ, height } from './place.js';
import { ANIMALS, CROPS, HATCH, isFruit } from './economy.js';
import { art } from './art.js';
import { sculpture } from './models.js';
import { figure } from './ranch.js';
import { walk } from './people.js';
import { GROWING, RIPE } from './garden.js';

const { PI, sin, cos, abs, min, max, hypot, random } = Math;

// How each is put together: neck, hips [x, y, z], size, pace, and seconds between two good deeds.
const BUILD = {
  hen: { neck: [0, 0.330, 0.105], hips: [[0.055, 0.13, 0.01]], size: 1.5, pace: 1.3, rest: 80 },
  duck: { neck: [0, 0.300, 0.110], hips: [[0.05, 0.105, 0]], size: 1.5, pace: 1.25, rest: 3 },
  rabbit: { neck: [0, 0.265, 0.120], hips: [[0.04, 0.13, 0.12]], size: 1.45, pace: 2.6, rest: 7 },
  pig: { neck: [0, 0.330, 0.215], hips: [[0.10, 0.17, 0.15], [0.10, 0.17, -0.17]], size: 1.3, pace: 1.2, rest: 55 },
  sheep: { neck: [0, 0.440, 0.230], hips: [[0.09, 0.24, 0.14], [0.09, 0.24, -0.16]], size: 1.25, pace: 1.0, rest: 1e9 },
  cow: { neck: [0, 0.640, 0.330], hips: [[0.12, 0.40, 0.22], [0.12, 0.40, -0.29]], size: 1.25, pace: 1.0, rest: 1e9 },
  dragon: { neck: [0, 0.330, 0.105], hips: [[0.07, 0.115, 0.02]], size: 1.7, pace: 2.4, rest: 45, wings: true },
};
// Where they like to be when there is nothing to do: mostly on the paths, where the grass does not hide them.
const SPOTS = [[-3, -8.6], [-9, -8.0], [-13, -7.8], [0.3, -4], [0, 1], [2, 6.6], [6, 6.4], [0, -13], [0.2, -19.5], [6, -8.2], [-11.6, 0.4], [-2, 11], [-3, 14.6], [10.5, -7.6]];
const plain = (id, piece) => figure([art[`${id}-${piece}`], art[`${id}-${piece}-far`]], 8);

export class Animal extends THREE.Group {
  swing = 0;
  phase = random() * 6;
  time = random() * 9;
  bow = 0; // 1 with its head down
  cheer = 0;
  grown = 1;

  constructor(id) {
    super();
    const build = BUILD[id];
    Object.assign(this, { who: id, build });
    this.whole = new THREE.Group();
    this.head = new THREE.Group();
    this.head.position.set(...build.neck);
    this.head.add(plain(id, 'head'));
    this.legs = build.hips.flatMap(([x, y, z], i) => [-1, 1].map((s) => { const leg = plain(id, 'leg'); leg.position.set(s * x, y, z); leg.step = (i % 2 ? -1 : 1) * s; return leg; }));
    this.whole.add(plain(id, 'body'), this.head, ...this.legs);
    if (build.wings) {
      this.wings = [-1, 1].map((s) => { const wing = new THREE.Group(); wing.position.set(s * 0.06, 0.32, -0.04); const web = plain(id, 'wing'); web.scale.x = s; wing.add(web); wing.side = s; this.whole.add(wing); return wing; });
    }
    this.add(this.whole);
    this.scale.setScalar(build.size);
  }

  face(dx, dz, dt) {
    const aim = Math.atan2(dx, dz);
    this.rotation.y += Math.atan2(sin(aim - this.rotation.y), cos(aim - this.rotation.y)) * min(1, dt * 6);
  }

  animate(dt, speed) {
    const { who: id, build, whole, head } = this;
    this.time += dt;
    this.swing += (min(1, speed / build.pace) - this.swing) * min(1, dt * 8);
    this.phase += dt * (build.hips.length > 1 ? 6.5 : 11) * max(0.2, speed / build.pace);
    this.cheer = max(0, this.cheer - dt);
    const step = sin(this.phase) * this.swing;
    const look = sin(this.time * 0.7) * sin(this.time * 0.31) * (1 - this.swing);
    for (const leg of this.legs) leg.rotation.x = step * leg.step * (build.hips.length > 1 ? 0.5 : 0.75);
    head.rotation.set(this.bow * (id === 'cow' ? 0.75 : id === 'sheep' ? 0.7 : 0.95) + (this.bow > 0.6 ? sin(this.time * 9) * 0.10 : 0), look * 0.6, look * 0.12);
    whole.position.y = abs(cos(this.phase)) * 0.012 * this.swing;
    whole.rotation.set(0, 0, 0);
    if (id === 'hen' || id === 'duck') {
      // Waddling, the head staying behind and catching up.
      whole.rotation.z = step * (id === 'duck' ? 0.15 : 0.08);
      whole.rotation.x = this.bow * 0.38;
      head.position.z = build.neck[2] + sin(this.phase * 2) * 0.016 * this.swing;
    } else if (id === 'rabbit') {
      const hop = max(0, sin(this.phase));
      whole.position.y = hop * 0.16 * this.swing;
      whole.rotation.x = -cos(this.phase) * 0.22 * this.swing * (hop > 0 ? 1 : 0.2) + this.bow * 0.12;
      for (const leg of this.legs) leg.rotation.x = -hop * 0.8 * this.swing;
    } else if (id === 'dragon') {
      const air = 0.16 + 0.5 * this.swing;
      whole.position.y = air * 0.5 + sin(this.time * 3) * 0.03;
      whole.rotation.x = this.swing * 0.28;
      for (const leg of this.legs) leg.rotation.x = this.swing * 0.7;
      for (const wing of this.wings) wing.rotation.set(0, wing.side * 0.35, wing.side * (0.15 + sin(this.time * (9 + 5 * this.swing)) * 0.62));
    }
    if (this.cheer) { whole.position.y += abs(sin(this.cheer * 9)) * 0.10; whole.rotation.y = sin(this.cheer * 9) * 0.25; }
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
