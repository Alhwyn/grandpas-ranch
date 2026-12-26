// The farm animals: the nest where their eggs hatch, how they move, and the small thing each does to help.
import * as THREE from 'three';
import { FIELDS, NEST, STAND, plotX, plotZ, height } from './place.js';
import { ANIMALS, CROPS, HATCH, isFruit } from './economy.js';
import { art } from './art.js';
import { sculpture, mesh, part, join, ball, cylinder } from './models.js';
import { Beast } from './beast.js';
import { walk } from './people.js';
import { GROWING, RIPE } from './garden.js';

const { PI, sin, cos, abs, min, max, hypot, random } = Math;

// Size, pace, steps, and seconds between two good deeds, or until there is more wool or milk.
const BUILD = {
  hen: { size: 1.5, pace: 1.3, beat: 11, rest: 80 },
  duck: { size: 1.5, pace: 1.25, beat: 10, rest: 3 },
  rabbit: { size: 1.45, pace: 2.6, beat: 10, rest: 7 },
  pig: { size: 1.3, pace: 1.2, beat: 7.5, rest: 55 },
  sheep: { size: 1.25, pace: 1.0, beat: 6.5, rest: 1e9, gives: 95 },
  cow: { size: 1.3, pace: 1.0, beat: 5, rest: 1e9, gives: 110 },
  dragon: { size: 1.35, pace: 2.4, beat: 7, rest: 45 },
  cat: { size: 1.35, pace: 1.3, beat: 8.5, rest: 1e9 },
  rooster: { size: 1.45, pace: 1.3, beat: 10, rest: 75 },
  dog: { size: 1.4, pace: 2.6, beat: 10, rest: 45 },
  goat: { size: 1.3, pace: 1.3, beat: 7.5, rest: 14 },
  horse: { size: 1.55, pace: 1.5, beat: 5.5, rest: 1e9 },
};
// Where they like to be when there is nothing to do: mostly on the paths, where the grass does not hide them.
const SPOTS = [[-3, -8.6], [-9, -8.0], [-13, -7.8], [0.3, -4], [0, 1], [2, 6.6], [6, 6.4], [0, -13], [0.2, -19.5], [6, -8.2], [-11.6, 0.4], [-2, 11], [-3, 14.6], [10.5, -7.6]];
// The cat stays near the people.
const PORCH = [[-4.2, 3.6], [-4.6, -0.6], [-3.4, 5.4], [-6, 1.6]].map(([x, z]) => [STAND.x + x, STAND.z + z]);
// How a dog or a cat folds itself to sit.
const SIT = { root: 0.58, leg: 0.64, shin: 1.05, foot: 0.45, arm: 0.58, neck: 0.42, drop: 0.105 };
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SITS = { dog: 1, cat: 1 };
const SIDES = [['L', 1], ['R', -1]];

export class Animal extends THREE.Group {
  swing = 0; // 1 at a full walk
  phase = random() * 6;
  time = random() * 9;
  bow = 0; // 1 with its head down
  cheer = 0;
  sit = 0; // 1 sitting on its haunches, for those that do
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

    if (id === 'hen' || id === 'duck' || id === 'rooster') {
      const step = sin(phase) * swing;
      for (const [k, s] of SIDES) {
        const lift = max(0, cos(phase) * -s) * swing;
        beast.turn(`leg${k}`, step * s * 0.55 - lift * 0.35);
        beast.turn(`foot${k}`, lift * 1.05 - min(0, step * s) * -0.25);
        // Wings lift a little for balance, and flap for joy.
        beast.turn(`wing${k}`, 0, 0, s * (0.02 + swing * 0.03 + (cheer ? 0.55 + sin(cheer * 34) * 0.5 : 0) + max(0, -bow) * (0.35 + sin(time * 26) * 0.25)));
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
      const reach = { pig: 0.42, goat: 0.42, dog: 0.55, cat: 0.48, horse: 0.42 }[id] ?? 0.36;
      // Quick ones trot, with opposite feet together.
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
export class Pets {
  ridden = null; // the horse, while you are on it
  all = [];
  #time = 0;

  // `on`: hatched(id), crow(pet), fetch(pet), butt(pet, i), seed(pet, crop), water(i), grow(pet, i), coins(pet), gold(pet, i), petted(pet), gave(pet).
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
    Object.assign(pet, { rest: pet.build.rest * 0.4 + 2, idle: 1 + random() * 3, goal: null, target: -1, work: 0, loved: 0, milk: 25, full: false });
    this.scene.add(pet);
    this.all.push(pet);
    return pet;
  }

  clear() {
    for (const pet of this.all) { this.#drop(pet); this.scene.remove(pet); if (pet.sign) this.scene.remove(pet.sign); }
    this.all.length = 0;
    this.ridden = null;
  }

  near({ x, z }) { return this.all.find((pet) => pet !== this.ridden && hypot(pet.position.x - x, pet.position.z - z) < 1.9); }

  // What the wool or the milk sells for: a little more than a good armful of crops.
  worth() { return Math.round(CROPS[Math.max(0, this.game.seeds - 1)].pays * 14); }
  // A ball of wool or a bottle of milk, floating over an animal that has some to give.
  #sign(pet) {
    if (!pet.sign) {
      pet.sign = mesh(pet.who === 'sheep' ? wool() : milk());
      this.scene.add(pet.sign);
    }
    pet.sign.visible = pet.full && pet !== this.ridden;
    pet.sign.position.set(pet.position.x, pet.position.y + pet.build.size * 1.12 + sin(this.#time * 2.4) * 0.06, pet.position.z);
    pet.sign.rotation.y = this.#time * 1.3;
  }
  // Now and then somebody at the stand goes to stroke the cat, and she likes that.
  sold() {
    const cat = this.all.find((pet) => pet.who === 'cat');
    if (cat && cat.loved < 0 && hypot(cat.position.x - STAND.x, cat.position.z - STAND.z) < 9) { cat.cheer = 1; cat.loved = 14; this.on.petted(cat); }
  }

  // A pat makes it happy, and it gets on with its good deed sooner.
  pat(pet) {
    pet.cheer = 1.2;
    if (pet.full) { pet.full = false; pet.milk = pet.build.gives; this.on.gave(pet); }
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
    for (const pet of this.all) if (pet !== this.ridden) this.#live(pet, dt, player);
  }

  #live(pet, dt, player) {
    pet.rest -= dt;
    pet.idle -= dt;
    pet.loved -= dt;
    if (pet.build.gives) { pet.full ||= (pet.milk -= dt) < 0; if (pet.full || pet.sign) this.#sign(pet); }
    if (pet.grown < 1) { pet.grown = min(1, pet.grown + dt * 0.7); pet.scale.setScalar(pet.build.size * (pet.grown + sin(pet.grown * PI) * 0.25)); }
    const dx = player.x - pet.position.x;
    const dz = player.z - pet.position.z;
    let down = 0;
    pet.sitting = !pet.cheer && pet.work <= 0 && (hypot(dx, dz) < 2.6 || sin(pet.time * 0.23) > -0.3);
    if (pet.cheer) { pet.face(dx, dz, dt); this.#stand(pet, dt); } else if (pet.work > 0) {
      // In the middle of its deed.
      pet.work -= dt;
      // A rooster stretches up to crow, a dog barks, a goat butts.
      down = { dragon: 0.25, rooster: -1, dog: sin(pet.work * 12) > 0.3 ? -0.35 : 0.1, goat: 0.4 + 0.6 * abs(sin(pet.work * 5)) }[pet.who] ?? 1;
      this.#stand(pet, dt);
      if (pet.work <= 0) this.#deed(pet);
    } else if (pet.rest <= 0 && this.#seek(pet)) {
      const [x, z] = this.#place(pet);
      const far = hypot(x - pet.position.x, z - pet.position.z);
      if (far > 0.75) walk(pet, x, z, pet.build.pace * 1.35, dt);
      else { pet.face(x - pet.position.x, z - pet.position.z, dt); this.#stand(pet, dt); pet.work = pet.who === 'duck' ? 0.35 : pet.who === 'rabbit' ? 0.7 : 1.5; }
    } else if (pet.idle > 0) {
      this.#stand(pet, dt);
      if (hypot(dx, dz) < 2.6) pet.face(dx, dz, dt); else if (pet.who !== 'dragon' && !SITS[pet.who]) down = sin(pet.time * 0.9) > 0.1 ? 1 : 0; // a bite to eat
    } else {
      const spots = pet.who === 'cat' ? PORCH : SPOTS;
      pet.goal ??= spots[Math.floor(random() * spots.length)].map((v) => v + (random() - 0.5) * 1.8);
      if (walk(pet, ...pet.goal, pet.build.pace, dt)) { pet.goal = null; pet.idle = (SITS[pet.who] ? 8 : 3) + random() * 6; }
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
      goat: (i, plot) => garden.state(i) === GROWING && plot.size < 1.3,
      dragon: (i, plot) => garden.state(i) === RIPE && !plot.luck && plot.part < 0,
    }[pet.who];
    if (!wants) { if (pet.build.rest === 1e9) return false; pet.dig ??= pet.who === 'dog' ? [STAND.x - 3.4, STAND.z + 6.5] : this.#ground(); return true; }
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
    else if (pet.who === 'rooster') this.on.crow(pet);
    else if (pet.who === 'dog') this.on.fetch(pet);
    else if (pet.who === 'goat') { Object.assign(this.garden.plots[i], { size: 1.6, pop: 1 }); this.on.butt(pet, i); }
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
