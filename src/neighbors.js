// The five neighbors at home. Once grandpa's magic has woken a farm you can help out there: bring what they ask for,
// clear the weeds together, and the field is yours to plant too. From then on they look after it.
import { FARMS, LANDS, FIELD, CLUMPS, clumpAt, plotX, plotZ, height } from './place.js';
import { CROPS, favorOf } from './economy.js';
import { Person, basketShape } from './ranch.js';
import { join, mesh } from './models.js';
import { walk, TASK, DEED } from './people.js';
import { GROWING, RIPE } from './garden.js';
import { TALES, GIFT, said, taleLines } from './tales.js';

const FULL = 10; // crops they carry at once
const WAIT = 14; // seconds they leave a full-grown crop for you
const PULL = 2.6; // seconds they need for one clump

export class Neighbors {
  all = [];
  crates = [];
  tugs = Array(FARMS.length * CLUMPS.length).fill(0); // how far each clump of weeds is out of the ground

  // `on` carries out the farm work, like that of a helper, and hears: speak(person, text), say(person, lines), pulled(clump), opened(land).
  constructor(scene, game, garden, on) { Object.assign(this, { scene, game, garden, on }); }

  // Everyone whose farm is awake.
  sync() {
    for (let i = 0; i < this.game.debt.won; i++) {
      if (this.all[i]) continue;
      const { who, name, x } = FARMS[i];
      const [lx, lz] = LANDS[i];
      const person = new Person(who);
      const toward = Math.sign(3 - x);
      Object.assign(person, { job: 'neighbor', name, land: i, load: [], target: -1, rest: 0, line: 0, talking: 0, home: [lx + toward * (FIELD + 1.6), lz - 2.2] });
      person.position.set(person.home[0], height(...person.home), person.home[1]);
      person.rotation.y = Math.atan2(3 - lx, -5 - lz);
      this.all[i] = person;
      // Where the crops for your stand are put down.
      const crate = mesh(join(basketShape().scale(1.7, 1.7, 1.7).translate(0, 0.17, 0), basketShape().scale(1.45, 1.45, 1.45).translate(0.72, 0.145, 0.3)));
      const [cx, cz] = [lx + toward * (FIELD + 1.3), lz + 1.4];
      crate.position.set(cx, height(cx, cz), cz);
      this.crates[i] = crate;
      this.scene.add(person, crate);
    }
  }

  clear() {
    for (const thing of [...this.all, ...this.crates]) if (thing) this.scene.remove(thing);
    this.all.length = this.crates.length = 0;
    this.tugs.fill(0);
  }

  near({ x, z }) { return this.all.find((p) => Math.hypot(p.position.x - x, p.position.z - z) < 2.6); }
  // The basket by a field you share, if you stand at it.
  crate({ x, z }) { const i = this.crates.findIndex((c, k) => this.game.lands[k].open && Math.hypot(c.position.x - x, c.position.z - z) < 2.3); return i < 0 ? null : this.all[i]; }

  // Weeds still standing at farm `i`.
  left(i) { return CLUMPS.map((_, k) => i * CLUMPS.length + k).filter((n) => !(this.game.lands[i].pulled >> (n % CLUMPS.length) & 1)); }
  // Whether you two are at the weeds.
  weeding(i) { const land = this.game.lands[i]; return Boolean(this.all[i]) && land.met && land.gave && !land.open; }
  // The clump closest to a point, or -1.
  clump(x, z, reach) {
    let best = -1;
    let near = reach;
    for (const p of this.all) {
      if (!this.weeding(p.land)) continue;
      for (const n of this.left(p.land)) { const [cx, cz] = clumpAt(n); const d = Math.hypot(cx - x, cz - z); if (d < near) { near = d; best = n; } }
    }
    return best;
  }
  pull(n) {
    const i = Math.floor(n / CLUMPS.length);
    const land = this.game.lands[i];
    land.pulled |= 1 << n % CLUMPS.length;
    this.tugs[n] = 0;
    this.on.pulled(n);
    if (this.left(i).length) return;
    land.open = true;
    const person = this.all[i];
    this.#drop(person);
    person.cheer = 2.2;
    this.on.say(person, said(i, 'open-1', 'open-2'));
    this.on.opened(i);
  }

  favor(person) { return favorOf(this.game, person.land); }
  // What they are waiting for before the next thing they remember: [so far, all of it, 'grow' or 'bring'], or null once both are told.
  waiting(i) {
    const land = this.game.lands[i];
    return !land.open || land.told > 1 ? null : land.told ? [land.brought, GIFT, 'bring'] : [land.grown, TALES[i].grow, 'grow'];
  }
  // Says hello, takes what was asked for, remembers something, or passes the time. `take(crop, many)` hands over what you have of it and says how many that was.
  talk(person, take) {
    const i = person.land;
    const land = this.game.lands[i];
    const say = (...names) => this.on.say(person, said(i, ...names));
    const favor = this.favor(person);
    const wait = this.waiting(i);
    const thank = (left) => { person.reach = 1; this.on.speak(person, `Thank you! ${left} more would do it.`); };
    const remember = () => { land.told++; person.cheer = 0.6; this.on.told(i); };
    if (!land.met) {
      land.met = true;
      land.crop = this.game.plain;
      if (!favor) land.gave = true;
      person.hello = 1.4;
      say('ask');
    } else if (favor) {
      const got = take(favor.crop, favor.many);
      land.given += got;
      if (got === favor.many) { land.gave = true; person.cheer = 1.6; say('clear'); } else if (got) thank(favor.many - got); else say('ask');
    } else if (!land.open) say('clear');
    else if (wait?.[2] === 'grow' && wait[0] >= wait[1]) { this.on.say(person, [...taleLines(i, 0), ...said(i, 'want')]); remember(); }
    else if (wait?.[2] === 'bring') {
      const got = take(CROPS.findIndex(({ id }) => id === FARMS[i].crop), wait[1] - wait[0]);
      land.brought += got;
      if (land.brought >= GIFT) { this.on.say(person, taleLines(i, 1)); remember(); } else if (got) thank(GIFT - land.brought); else say('want');
    } else say(`chat-${person.line++ % 3 + 1}`);
  }

  update(dt, player, held) {
    this.sync();
    for (const p of this.all) {
      const land = this.game.lands[p.land];
      const far = Math.hypot(p.position.x - player.x, p.position.z - player.z);
      p.rest -= dt;
      p.wave = 0;
      p.chatting = p.talking > 0;
      if (p.cheer || p.hello) p.animate(dt, 0);
      else if (p.chatting) { p.talking -= dt; p.doing = null; p.face(player.x - p.position.x, player.z - p.position.z, dt); p.animate(dt, 0); }
      else if (land.open && land.sown) this.#tend(p, dt);
      else if (this.weeding(p.land) && (far < 22 || this.left(p.land).length === 1)) this.#weed(p, dt, held);
      else {
        p.doing = null;
        if (walk(p, ...p.home, 2.2, dt)) p.face(player.x - p.position.x, player.z - p.position.z, dt);
        p.wave = !land.met && far > 3.5 && far < 40 ? 1 : 0;
      }
    }
  }

  // Goes from clump to clump, and leaves yours to you.
  #weed(p, dt, held) {
    if (p.target < 0 || p.target === held || !this.left(p.land).includes(p.target)) {
      if (p.target >= 0) this.tugs[p.target] = p.target === held ? this.tugs[p.target] : 0;
      p.doing = null;
      const free = this.left(p.land).filter((n) => n !== held);
      const from = (n) => { const [x, z] = clumpAt(n); return Math.hypot(x - p.position.x, z - p.position.z); };
      p.target = free.sort((a, b) => from(a) - from(b))[0] ?? -1;
    }
    if (p.target < 0) { walk(p, p.position.x, p.position.z, 1, dt); return; }
    if (!this.#reach(p, ...clumpAt(p.target), dt)) return;
    if (p.rest > 0) { p.animate(dt, 0); return; }
    if (!p.doing) { p.doing = 'picker'; p.done = 0; this.on.starts(p); }
    p.done = Math.min(1, p.done + dt / PULL);
    this.tugs[p.target] = p.done;
    p.animate(dt, 0);
    if (p.done < 1) return;
    const n = p.target;
    p.target = -1;
    p.doing = null;
    p.rest = 1.6;
    this.on.ends(p);
    this.pull(n);
  }

  // Up to arm's length of a spot. True once there.
  #reach(p, x, z, dt) {
    const dx = p.position.x - x || 0.01;
    const dz = p.position.z - z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 0.8) { p.doing = null; walk(p, x + dx / d * 0.68, z + dz / d * 0.68, 2.6, dt); return false; }
    p.face(-dx, -dz, dt);
    p.position.y = height(p.position.x, p.position.z);
    return true;
  }

  // Waters at once, and picks whatever you leave. Planting is yours.
  #tend(p, dt) {
    const { garden } = this;
    const job = (i, plot) => {
      const state = garden.state(i);
      if (state === GROWING) return plot.wet ? null : 'waterer';
      return state === RIPE && garden.spare(i) && plot.wait > WAIT && p.load.length < FULL ? 'picker' : null;
    };
    if (p.target >= 0 && !job(p.target, garden.plots[p.target])) this.#drop(p);
    if (p.target < 0 && p.rest <= 0) {
      p.target = garden.find(p.position.x, p.position.z, job, p.land);
      if (p.target >= 0) garden.plots[p.target].busy = p; else p.rest = 0.5;
    }
    if (p.target < 0) {
      p.doing = null;
      if (p.load.length) {
        const { x, z } = this.crates[p.land].position;
        if (walk(p, x + (x > FARMS[p.land].x ? -0.9 : 0.9), z, 2.8, dt)) { this.on.unload(p); p.load = []; p.reach = 1; p.rest = 0.8; }
      } else walk(p, ...p.home, 2, dt);
      return;
    }
    const i = p.target;
    if (!this.#reach(p, plotX(i), plotZ(i), dt)) return;
    if (!p.doing) { p.doing = job(i, garden.plots[i]); p.done = 0; this.on.starts(p); }
    p.done = Math.min(1, p.done + dt / (TASK[p.doing] * 1.25));
    p.animate(dt, 0);
    if (p.doing === 'waterer') this.on.pouring(i, p); else garden.plots[i].pull = p.done;
    if (p.done < 1) return;
    this.on.ends(p);
    this.on[DEED[p.doing]](i, p);
    this.#drop(p);
  }

  #drop(p) {
    if (p.target >= 0 && this.garden.plots[p.target]?.busy === p) this.garden.plots[p.target].busy = null;
    p.target = -1;
    p.doing = null;
  }
}
