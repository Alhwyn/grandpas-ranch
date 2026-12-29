import { BLOOM, CLUMPS, FARMS, height } from '../place.js';
import { JOBS, ROOM, has, worth } from '../economy.js';
import { EMPTY, GROWING } from './beds.js';
import { Crew, Visitors } from './people.js';
import { Robots } from './robots.js';
import { Stove } from './stove.js';
import { BUILD, Herd } from './herd.js';
import { Hosts } from './hosts.js';
import { Sky } from './sky.js';
import { Moments, starts } from './moments.js';

const NOBODY = { x: 1e6, z: 1e6 };
const TIRES = 2.2;
const TURN = Math.PI * 2;
const HEAD = 3;
const EACH = 7;
const FULL = 145;
const CROWED = 30;
const AWAY = 6;
const HUSH = 40;

class Body {
  position = { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } };
  rotation = { y: 0 };
  hello = 0;
  cheer = 0;
  reach = 0;
  bored = 0;
  doing = null;
  gift = false;
  want = null;

  constructor(kind, look) { Object.assign(this, { kind, look }); }

  face(dx, dz, dt) {
    const aim = Math.atan2(dx, dz) - this.rotation.y;
    this.rotation.y += Math.atan2(Math.sin(aim), Math.cos(aim)) * Math.min(1, dt * 7);
  }
  animate(dt) {
    this.reach = Math.max(0, this.reach - dt * TIRES);
    this.cheer = Math.max(0, this.cheer - dt);
    this.hello = Math.max(0, this.hello - dt);
  }
  bring(load) { this.gift = Boolean(load); }
  pack() {}
}

class Pet extends Body {
  scale = { setScalar() {} };
  time = 0;
  bow = 0;
  grown = 1;
  work = 0;

  constructor(who) { super('pet', who); Object.assign(this, { who, build: BUILD[who] }); }

  animate(dt) { super.animate(dt); this.time += dt; }
}

const tenth = (v) => Math.round(v * 10) / 10;

export function packPlaces(all, now) {
  const list = all.slice(0, FULL);
  const view = new DataView(new ArrayBuffer(HEAD + list.length * EACH));
  view.setUint8(0, 2);
  view.setUint16(1, Math.round(now) % 65536);
  list.forEach(({ id, position, rotation }, k) => {
    const at = HEAD + k * EACH;
    view.setUint16(at, id);
    view.setInt16(at + 2, Math.round(position.x * 200));
    view.setInt16(at + 4, Math.round(position.z * 200));
    view.setUint8(at + 6, Math.round(((rotation.y % TURN) + TURN) % TURN / TURN * 256) % 256);
  });
  return new Uint8Array(view.buffer);
}

export function unpackPlaces(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < HEAD || (bytes.byteLength - HEAD) % EACH || view.getUint8(0) !== 2) return null;
  const places = new Map();
  for (let at = HEAD; at < bytes.byteLength; at += EACH) places.set(view.getUint16(at), { x: view.getInt16(at + 2) / 200, z: view.getInt16(at + 4) / 200, yaw: view.getUint8(at + 6) / 256 * TURN });
  return { sent: view.getUint16(1), places };
}

export class Staff {
  all = new Map();
  events = [];
  crates = new Set();
  jumped = new Set();
  here = new Map();
  #crowed = 0;
  #next = 1;
  #told = new Map();
  #crowd = 100;
  #fresh = true;

  constructor(game, beds, stock, { loads = [], sky, seats, moments = starts() }) {
    Object.assign(this, { game, beds, stock, seats });
    const bodies = {
      person: (n, job) => new Body(job ?? 'guest', n),
      robot: (sleek) => Object.assign(new Body('robot', Number(sleek)), { sleek }),
      sack: () => true,
      add: (one) => { one.id = this.#next; this.#next = this.#next % 65535 + 1; this.all.set(one.id, one); },
      remove: (one) => { this.all.delete(one.id); },
    };
    this.visitors = new Visitors(bodies, game, stock, {
      want: (person, crop, many, fond) => { person.want = crop === null ? null : [crop, many, Number(Boolean(fond))]; },
      invited() {},
      served: ({ person, items, price, lucky, fond, dish }) => {
        game.money += price;
        game.earned += price;
        game.served++;
        game.visits += items.length;
        if (!dish) this.crates.add(items[0].crop);
        this.events.push(['served', person.id, price, items.length, Number(Boolean(lucky)), Number(Boolean(fond))]);
        this.herd.sold();
      },
    });
    const on = {
      serve: (person) => this.serve(person),
      buyers: () => this.visitors.ready,
      canPlant: () => true,
      pouring() {},
      water: (i) => beds.water(i),
      plant: (i) => beds.resow(i),
      pick: (i, w) => {
        const { item } = beds.gather(i);
        w.load.push(item);
        this.events.push(['took', w.id, i, item.crop, Math.round(item.size * 100) / 100, Number(Boolean(item.luck || item.giant))]);
      },
      unload: (w) => {
        this.put(w.load, true);
        this.events.push(['unload', w.id]);
      },
    };
    this.crew = new Crew(bodies, game, beds, on);
    this.robots = new Robots(bodies, game, beds, on);
    this.bodies = bodies;
    this.sky = new Sky(game, beds, {
      change() {},
      struck: (x, z, y) => this.events.push(['struck', ...[x, y, z].map(tenth)]),
      falling: (x, z, y) => this.events.push(['falling', ...[x, y, z].map(tenth)]),
      landed() {},
      marked() {},
    });
    this.sky.set(sky.kind, sky.left);
    const pet = (what) => (one, value) => this.events.push(['pet', what, one.id, value ?? 0]);
    const jump = (what) => (one, i) => { this.jumped.add(i); pet(what)(one, i); };
    this.herd = new Herd({ ...bodies, animal: (who) => new Pet(who) }, game, beds, {
      hatched: (who, egg) => this.events.push(['hatched', who, egg]),
      water: (i) => { beds.water(i); this.events.push(['sprayed', i]); },
      gave: pet('gave'),
      grow: jump('grow'),
      gold: jump('gold'),
      butt: jump('butt'),
      coins: pet('coins'),
      seed: pet('seed'),
      crow: (one) => { if (this.crew.workers.length) this.#crowed = CROWED; pet('crow')(one); },
      fetch: (one) => { if (game.stand) this.visitors.crowd(3); pet('fetch')(one); },
      petted: pet('petted'),
    });
    const land = (what) => (one, value) => this.events.push([what, one.land, value]);
    this.hosts = new Hosts({
      ...bodies,
      person: (who) => new Body('neighbor', FARMS.findIndex((farm) => farm.who === who)),
      crate: (x, y, z) => ({ position: { x, y, z } }),
    }, game, beds, {
      ...on,
      starts() {},
      ends() {},
      speak: land('speak'),
      say: land('say'),
      told: (i) => this.events.push(['told', i]),
      pulled: (n) => this.events.push(['pulled', n]),
      opened: (i) => this.events.push(['opened', i]),
    });
    this.stove = new Stove(game, stock, {
      took: (crop) => this.crates.add(crop),
      done: ({ id, tint }) => this.events.push(['cooked', id, tint]),
      landed: () => this.events.push(['landed']),
    });
    this.moments = new Moments(game, beds, stock, this.sky, moments, {
      took: (crop) => this.crates.add(crop),
      stocked: () => this.events.push(['shelves']),
      awake: (i) => this.events.push(['awake', i]),
      wished: () => this.events.push(['wished']),
      granted: (who, pays) => this.events.push(['granted', who, pays]),
      heard: () => this.events.push(['heard']),
      paid: () => this.events.push(['paid']),
      boarded: (left) => this.events.push(['boarded', left]),
    });
    this.#hire();
    this.#workers().forEach((w, k) => { w.load = loads[k] ?? []; });
  }

  #workers() { return [...JOBS.flatMap(({ id }) => this.crew.workers.filter(({ job }) => job === id)), ...this.robots.all, ...this.hosts.all, ...(this.bloom ? [this.bloom] : [])]; }
  get loads() { return this.#workers().map(({ load }) => load); }

  #hire() {
    this.crew.sync(true);
    this.robots.sync(true);
    this.herd.sync();
    this.hosts.sync();
    if (this.bloom || !has(this.game, 'bloom')) return;
    this.bloom = Object.assign(new Body('bloom', 1), { load: [], target: -1, rest: 0, n: 0 });
    this.bloom.position.set(BLOOM[0], height(...BLOOM), BLOOM[1]);
    this.bodies.add(this.bloom);
  }

  near = ({ position }) => {
    let best = NOBODY;
    let far = Infinity;
    for (const one of this.here.values()) {
      const d = Math.hypot(one.x - position.x, one.z - position.z);
      if (d < far) { far = d; best = one; }
    }
    return best;
  };

  get horse() { return this.herd.all.find(({ who }) => who === 'horse'); }

  walked(id, x, z, yaw, weed) {
    this.here.set(id, { x, z, yaw, weed });
    if (this.seats.tractor === id) this.game.tractor = { x, z, yaw };
    if (this.seats.horse !== id || !this.horse) return;
    this.horse.position.set(x, height(x, z), z);
    this.horse.rotation.y = yaw + Math.PI;
  }

  ride(id, what) {
    if (this.seats.tractor === id || this.seats.horse === id || this.seats[what]) return;
    if (what === 'tractor' ? !this.game.machines.tractor : what !== 'horse' || !(this.horse?.grown >= 1)) return;
    this.seats[what] = id;
  }

  rise(id) {
    for (const what of ['tractor', 'horse']) if (this.seats[what] === id) this.seats[what] = null;
    if (!this.seats.horse && this.herd.ridden) { this.herd.ridden.idle = AWAY; this.herd.ridden = null; }
  }

  empty(ids) { for (const id of [...this.here.keys(), ...Object.values(this.seats), ...(this.moments.flight?.aboard ?? [])]) if (id && !ids.includes(id)) this.left(id); }
  left(id) { this.here.delete(id); this.rise(id); this.moments.land(id); }

  host(land) { return Number.isInteger(land) ? this.hosts.all[land] : undefined; }
  talk(land, take) { const host = this.host(land); if (host) this.hosts.talk(host, take); }
  hush(land, left) { const host = this.host(land); if (host) host.talking = Math.min(HUSH, Math.max(0, left)); }
  weed(n) { if (Number.isInteger(n) && this.hosts.weeding(Math.floor(n / CLUMPS.length)) && this.hosts.left(Math.floor(n / CLUMPS.length)).includes(n)) this.hosts.pull(n); }
  pat(who) { const pet = this.all.get(who); if (pet instanceof Pet && pet !== this.herd.ridden && !pet.cheer) this.herd.pat(pet); }

  serve(person) { return Boolean(person?.dish || this.stock[person?.crop]?.length) && this.visitors.serve(person); }

  put(items, sells = false) {
    const kept = [];
    for (const item of items) {
      if (this.stock[item.crop].length < ROOM) { this.stock[item.crop].push(item); this.crates.add(item.crop); } else kept.push(item);
    }
    if (!sells || !kept.length) return kept;
    const extra = kept.reduce((sum, item) => sum + worth(item), 0);
    this.game.money += extra;
    this.game.earned += extra;
    return [];
  }

  update(dt) {
    const { game } = this;
    this.#hire();
    this.visitors.update(dt, game.stand);
    this.#crowed -= dt;
    this.crew.update(this.#crowed > 0 ? dt * 2 : dt);
    this.robots.update(dt, this.near);
    this.herd.ridden = this.seats.horse ? this.horse ?? null : null;
    this.herd.update(dt, this.near);
    this.hosts.update(dt, this.near, [...this.here.values()].map(({ weed }) => weed));
    if (game.stand) this.sky.update(dt, false);
    if (this.bloom) { this.bloom.rest -= dt; this.crew.tend(this.bloom, dt, BLOOM); }
    this.stove.update(dt);
    this.moments.update(dt, this.here.keys());
    if (!game.stand || game.served < 16 || (this.#crowd -= dt) > 0) return;
    this.#crowd = (110 + Math.random() * 80) * (has(game, 'crier') ? 0.5 : 1);
    this.visitors.crowd(Math.min(12, 5 + Math.floor(game.known / 8)));
    this.events.push(['crowd']);
  }

  #doing(one) {
    if (one.kind === 'pet') return one === this.herd.ridden ? '' : one.mood ?? '';
    if (one.kind === 'neighbor') return one.doing ? (this.game.lands[one.land].open ? one.doing : 'weeder') : '';
    if (one.kind !== 'robot') return one.doing ?? '';
    if (!one.done || one.target < 0) return '';
    const state = this.beds.state(one.target);
    return state === EMPTY ? 'planter' : state === GROWING ? 'waterer' : 'picker';
  }

  row(one) {
    const doing = this.#doing(one);
    const [busy, full] = one.kind === 'neighbor' ? [Number(one.chatting ?? 0), one.wave] : one.kind === 'pet' ? [0, Number(one.full)] : [one.bored, Number(one.gift)];
    return [one.id, one.kind, one.look, doing, doing ? one.target : -1, one.want, busy, full, one.kind === 'robot' ? one.load.slice(-5).map(({ crop, size }) => [crop, Math.round(size * 100) / 100]) : 0];
  }

  rows() { return [...this.all.values()].map((one) => this.row(one)); }

  changes() {
    const rows = [];
    const cues = [];
    const gone = [...this.#told.keys()].filter((id) => !this.all.has(id));
    for (const id of gone) this.#told.delete(id);
    for (const one of this.all.values()) {
      const was = this.#told.get(one.id) ?? { hello: 0, cheer: 0, reach: 0 };
      const row = this.row(one);
      const text = JSON.stringify(row);
      if (text !== was.text) rows.push(row);
      if (one.hello > was.hello || one.cheer > was.cheer || (one.reach > was.reach && one.kind !== 'robot')) cues.push([one.id, ...[one.hello, one.cheer, one.reach].map((v) => Math.round(v * 100) / 100)]);
      this.#told.set(one.id, { text, hello: one.hello, cheer: one.cheer, reach: one.reach });
    }
    const { events } = this;
    const crates = [...this.crates];
    const jumped = [...this.jumped];
    this.events = [];
    this.crates.clear();
    this.jumped.clear();
    const fresh = this.#fresh;
    this.#fresh = false;
    return { rows, gone, cues, events, crates, jumped, ...(fresh ? { fresh } : {}) };
  }
}
