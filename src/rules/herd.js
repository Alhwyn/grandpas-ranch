import { FIELDS, NEST, STAND, plotX, plotZ, height } from '../place.js';
import { CROPS, isFruit } from '../economy.js';
import { walk } from './people.js';
import { GROWING, RIPE } from './beds.js';

const { PI, sin, abs, min, max, hypot, random } = Math;

export const BUILD = {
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
const SPOTS = [[-3, -8.6], [-9, -8.0], [-13, -7.8], [0.3, -4], [0, 1], [2, 6.6], [6, 6.4], [0, -13], [0.2, -19.5], [6, -8.2], [-11.6, 0.4], [-2, 11], [-3, 14.6], [10.5, -7.6]];
const PORCH = [[-4.2, 3.6], [-4.6, -0.6], [-3.4, 5.4], [-6, 1.6]].map(([x, z]) => [STAND.x + x, STAND.z + z]);
export const SITS = { dog: 1, cat: 1 };

export const sits = (pet, far) => !pet.cheer && pet.work <= 0 && (far < 2.6 || sin(pet.time * 0.23) > -0.3);
function bows(pet) {
  if (pet.mood === 'work') return { dragon: 0.25, rooster: -1, dog: sin(pet.work * 12) > 0.3 ? -0.35 : 0.1, goat: 0.4 + 0.6 * abs(sin(pet.work * 5)) }[pet.who] ?? 1;
  return pet.mood === 'idle' && pet.who !== 'dragon' && !SITS[pet.who] && sin(pet.time * 0.9) > 0.1 ? 1 : 0;
}

export class Herd {
  ridden = null;
  all = [];

  constructor(bodies, game, garden, on) { Object.assign(this, { bodies, game, garden, on }); }

  sign() {}

  sync() {
    for (const id of this.game.animals) if (!this.all.some((pet) => pet.who === id)) this.#add(id, SPOTS[this.all.length * 5 % SPOTS.length]);
  }

  #add(id, [x, z]) {
    const pet = this.bodies.animal(id);
    pet.position.set(x, height(x, z), z);
    Object.assign(pet, { rest: pet.build.rest * 0.4 + 2, idle: 1 + random() * 3, goal: null, target: -1, work: 0, loved: 0, milk: 25, full: false });
    this.bodies.add(pet);
    this.all.push(pet);
    return pet;
  }

  clear() {
    for (const pet of this.all) { this.#drop(pet); this.bodies.remove(pet); }
    this.all.length = 0;
    this.ridden = null;
  }

  near({ x, z }) { return this.all.find((pet) => pet !== this.ridden && !pet.held && hypot(pet.position.x - x, pet.position.z - z) < 1.9); }

  worth() { return Math.round(CROPS[Math.max(0, this.game.seeds - 1)].pays * 14); }
  sold() {
    const cat = this.all.find((pet) => pet.who === 'cat');
    if (cat && cat.loved < 0 && hypot(cat.position.x - STAND.x, cat.position.z - STAND.z) < 9) { cat.cheer = 1; cat.loved = 14; this.on.petted(cat); }
  }

  pat(pet) {
    pet.cheer = 1.2;
    if (pet.full) { pet.full = false; pet.milk = pet.build.gives; const pays = this.worth(); this.game.money += pays; this.game.earned += pays; this.on.gave(pet, pays); }
    pet.idle = 1.6;
    if (pet.loved <= 0) { pet.loved = 40; pet.rest = min(pet.rest, 2.5); }
    this.on.petted(pet);
  }

  update(dt, near) {
    const { nest } = this.game;
    if (nest) {
      nest.left -= dt;
      if (nest.left <= 0) {
        this.game.nest = null;
        this.game.animals.push(nest.id);
        const pet = this.#add(nest.id, [NEST.x, NEST.z]);
        Object.assign(pet, { grown: 0.25, cheer: 2, idle: 4 });
        pet.rotation.y = Math.atan2(near(pet).x - NEST.x, near(pet).z - NEST.z);
        this.on.hatched(nest.id, nest.egg);
      }
    }
    for (const pet of this.all) if (pet !== this.ridden) this.#live(pet, dt, near(pet));
  }

  bend(pet, dt) { pet.bow += (bows(pet) - pet.bow) * min(1, dt * 7); }

  swell(pet, dt) {
    if (pet.grown >= 1) return;
    pet.grown = min(1, pet.grown + dt * 0.7);
    pet.scale.setScalar(pet.build.size * (pet.grown + sin(pet.grown * PI) * 0.25));
  }

  #live(pet, dt, player) {
    pet.rest -= dt;
    pet.idle -= dt;
    pet.loved -= dt;
    if (pet.build.gives) { pet.full ||= (pet.milk -= dt) < 0; this.sign(pet); }
    this.swell(pet, dt);
    const dx = player.x - pet.position.x;
    const dz = player.z - pet.position.z;
    pet.mood = '';
    pet.sitting = sits(pet, hypot(dx, dz));
    if (pet.cheer) { pet.face(dx, dz, dt); this.#stand(pet, dt); } else if (pet.work > 0) {
      pet.work -= dt;
      pet.mood = 'work';
      this.#stand(pet, dt);
      if (pet.work <= 0) this.#deed(pet);
    } else if (pet.rest <= 0 && this.#seek(pet)) {
      const [x, z] = this.#place(pet);
      const far = hypot(x - pet.position.x, z - pet.position.z);
      if (far > 0.75) walk(pet, x, z, pet.build.pace * 1.35, dt);
      else { pet.face(x - pet.position.x, z - pet.position.z, dt); this.#stand(pet, dt); pet.work = pet.who === 'duck' ? 0.35 : pet.who === 'rabbit' ? 0.7 : 1.5; }
    } else if (pet.idle > 0) {
      this.#stand(pet, dt);
      if (hypot(dx, dz) < 2.6) pet.face(dx, dz, dt); else pet.mood = 'idle';
    } else {
      const spots = pet.who === 'cat' ? PORCH : SPOTS;
      pet.goal ??= spots[Math.floor(random() * spots.length)].map((v) => v + (random() - 0.5) * 1.8);
      if (walk(pet, ...pet.goal, pet.build.pace, dt)) { pet.goal = null; pet.idle = (SITS[pet.who] ? 8 : 3) + random() * 6; }
    }
    this.bend(pet, dt);
  }

  #stand(pet, dt) {
    pet.position.y = height(pet.position.x, pet.position.z);
    pet.animate(dt, 0);
  }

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
    else if (pet.who === 'pig') {
      const found = Math.round(CROPS[this.game.seeds - 1].pays * (6 + Math.random() * 6));
      this.game.money += found;
      this.game.earned += found;
      this.on.coins(pet, found);
    }
    else {
      const could = CROPS.map((_, k) => k).filter((k) => isFruit(k) && CROPS[k].from <= this.game.seeds);
      if (!could.length) return;
      const crop = could[Math.floor(random() ** 0.8 * could.length)];
      this.game.bag[CROPS[crop].id] = (this.game.bag[CROPS[crop].id] ?? 0) + 1;
      this.on.seed(pet, crop);
    }
  }
}
