// Everyone on the ranch: neighbours who come to buy, and the people you hire.
import * as THREE from 'three';
import { STAND, ROAD, HILL, plotX, plotZ, height, random } from './place.js';
import { JOBS, known, VALLEY, FOND, worth, arrivalGap, orderSize, tills, bustle, charm, STAND as MARKUP } from './economy.js';
import { Person, satchel } from './ranch.js';
import { mesh } from './models.js';
import { GROWING } from './garden.js';

// Even places wear dresses and buns, odd ones beards; see `parts` in ranch.js.
const NAMES = 'Rosie,Theo,Mabel,Gus,Nora,Felix,Dot,Amir,Clara,Hugo,Wren,Silas,Priya,Ned,Opal,Jonah,Tilly,Marco,Edith,Kofi,Hazel,Bo,Lena,Arlo,Mina,Roy,Pearl,Idris,Flora,Dale,Suki,Emmett,Bea,Rafa,Ginny,Omar,Nell,Cyrus,Ada,Linus,Goldie,Tomas,Birdie,Ezra,Lupe,Vern,Inez,Moss,Dora,Kit'.split(',');
export const nameOf = (n) => NAMES[n % NAMES.length];

// Everyone has one crop they like best, out of those you have grown.
export const favorite = (game, n) => known(game).reduce((best, i) => (random(n, 80 + i) > random(n, 80 + best) ? i : best), 0);

const COUNTER = { x: STAND.x + 2.4, z: STAND.z - 2.1 }; // by the till
const LINE = 9;
const CROWD_LINE = 12;
// Where people stand at each till. The keeper is a step behind it, at its place in WAY.
export const TILLS = [2.3, -2.3, -5.6, 5.6].map((x, i) => ({ x: STAND.x + 2.4, z: i ? STAND.z - x : COUNTER.z }));
// The way along behind the counter, from one end of the stand to the other: between the counter and the shelves, and
// round the back of the fruit tables and their posts. Each is [along, how far back]; WAY_TO is where each till is on it.
const WAY = [[-5.6, -0.25], [-5.5, -1.1], [-3.35, -1.1], [-2.85, -0.55], [-2.3, -0.34], [2.3, -0.34], [2.85, -0.55], [3.35, -1.1], [5.5, -1.1], [5.6, -0.25]].map(([x, z]) => ({ x: STAND.x + z, z: STAND.z - x }));
const WAY_TO = [5, 4, 0, 9];
// With more than one till the rest wait in a winding line a few steps back.
const queueSpot = (j) => { const row = Math.floor(j / 7); const k = j % 7; return { x: STAND.x + 4.1 + row * 1.25, z: COUNTER.z - 0.4 + (row % 2 ? 6 - k : k) * 1.05 }; };
const lineSpot = (i) => (i < 6 ? { x: COUNTER.x + (i ? 0.35 : 0), z: COUNTER.z + i * 1.05 } : { x: COUNTER.x + 1.7, z: COUNTER.z + (11 - i) * 1.05 });
const PATIENCE = 30;
// What was bought goes home in a little sack.
const sack = () => { const one = mesh(satchel); one.scale.setScalar(0.62); one.position.set(0, -0.56, 0.03); one.castShadow = false; return one; };

export function walk(person, x, z, speed, dt) {
  const dx = x - person.position.x;
  const dz = z - person.position.z;
  const d = Math.hypot(dx, dz);
  const step = Math.min(d, speed * dt);
  if (d > 0.02) {
    person.position.x += dx / d * step;
    person.position.z += dz / d * step;
    if (d > 0.1) person.face(dx, dz, dt);
  }
  person.position.y = height(person.position.x, person.position.z);
  person.animate(dt, d > 0.05 ? speed : 0);
  return d - step < 0.08;
}

export class Visitors {
  line = [];
  #leaving = [];
  #wait = 1.5;
  #due = []; // friends on their way
  #crowd = 0; // still to come from a crowd
  #spare = new Map();

  // `on.want(person, text)` draws the bubble; `on.served(sale)` and `on.invited(from, to)` tell the game.
  constructor(scene, game, stock, on) { Object.assign(this, { scene, game, stock, on }); }

  arrive(n) {
    const person = this.#spare.get(n) ?? new Person(n);
    this.#spare.delete(n);
    person.number = n;
    const north = Math.random() < 0.5;
    person.position.set(ROAD + (Math.random() - 0.5) * 2, 0, (north ? -1 : 1) * (42 + Math.random() * 6));
    person.greeted = false;
    person.pace = 2.3 + Math.random() * 0.7;
    person.waited = 0;
    person.crop = null;
    person.dish = null;
    person.wave = person.bored = 0;
    person.bring(null);
    person.route = 'road';
    person.till = -1;
    person.keeper = null;
    this.scene.add(person);
    this.line.push(person);
  }

  // Brings `n` people down the road at once.
  crowd(n) { this.#crowd = n; this.#wait = 0; }

  get here() { return new Set([...this.line, ...this.#leaving].map((p) => p.number)); }

  update(dt, open) {
    if (!open) return;
    this.#wait -= dt;
    if (this.#wait <= 0 && this.line.length < (this.#crowd ? CROWD_LINE : LINE) + this.game.shop * 3) {
      this.#wait = this.#crowd ? 0.35 + Math.random() * 0.5 : arrivalGap(this.game) * (0.6 + Math.random() * 0.8);
      const here = this.here;
      const friend = this.#due.shift();
      const n = friend ?? Math.floor(Math.random() * this.game.known);
      if (!here.has(n)) { this.arrive(n); this.#crowd = Math.max(0, this.#crowd - 1); }
    }
    const open_ = tills(this.game);
    for (let t = 0; t < open_; t++) if (!this.line.some((p) => p.till === t)) { const next = this.line.find((p) => p.till < 0 && p.route === 'line'); if (next) next.till = t; }
    let behind = 0;
    [...this.line].forEach((person) => {
      if (person.route === 'road') {
        const goal = Math.sign(person.position.z - STAND.z) * 3 + STAND.z;
        if (walk(person, ROAD - 1, goal, person.pace, dt)) person.route = 'line';
        return;
      }
      const i = person.till < 0 ? ++behind : 0;
      const spot = person.till >= 0 ? TILLS[person.till] : open_ > 1 ? queueSpot(i - 1) : lineSpot(i);
      const there = walk(person, spot.x, spot.z, person.pace, dt);
      if (there) person.face(-1, i ? -0.4 : 0, dt);
      if (there && !person.greeted) { person.greeted = true; person.hello = 1.3; this.on.hello?.(person); }
      person.ready = there && person.till >= 0;
      person.bored = person.waited > 9 ? 1 : 0;
      if (person.ready && !this.#choose(person)) {
        person.waited += dt;
        if (person.waited > PATIENCE) this.#leave(person, false);
      }
      this.on.want(person, person.ready ? (person.dish ? `dish-${person.dish.id}` : person.crop) : null, person.many, person.fond);
    });
    this.#leaving = this.#leaving.filter((person) => {
      if (person.cheer > 0.4) { person.animate(dt, 0); return true; }
      const goal = person.away > 0 ? 50 : -50;
      const x = ROAD + 0.9 * person.away;
      const onRoad = Math.abs(person.position.x - x) < 0.3;
      if (!walk(person, x, onRoad ? goal : STAND.z + person.away * 5, person.pace, dt)) return true;
      if (!onRoad) return true;
      this.scene.remove(person);
      this.#spare.set(person.number, person);
      return false;
    });
  }

  // Settles on something there is, or keeps waiting.
  #choose(person) {
    if (person.dish) return true;
    if (person.crop === null || !this.stock[person.crop].length) {
      // Something cooked is hard to walk past.
      const dish = Math.random() < 0.7 && this.game.dishes.find((d) => !this.line.some((p) => p.dish === d));
      if (dish) { person.dish = dish; person.many = 1; person.fond = false; return true; }
    }
    if (person.crop !== null && this.stock[person.crop].length) return true;
    const best = favorite(this.game, person.number);
    person.fond = this.stock[best].length > 0 && Math.random() < 0.6;
    if (person.fond) {
      person.crop = best;
      person.many = orderSize(this.game);
      return true;
    }
    const have = this.stock.map((list, i) => [i, list.length ? 1 + Math.sqrt(list.length) : 0]);
    let pick = Math.random() * have.reduce((sum, [, w]) => sum + w, 0);
    person.crop = null;
    for (const [i, w] of have) { if (w && (pick -= w) <= 0) { person.crop = i; break; } }
    person.many = person.crop === null ? 0 : orderSize(this.game);
    return person.crop !== null;
  }

  // Whoever has stood ready at a till, first come first served.
  get ready() { return this.line.filter((p) => p.ready && (p.dish || p.crop !== null)); }
  get waiting() { return this.ready[0] ?? null; }

  serve(person = this.waiting) {
    if (!person?.ready || (person.crop === null && !person.dish)) return false;
    if (person.dish) {
      const { dish } = person;
      this.game.dishes.splice(this.game.dishes.indexOf(dish), 1);
      person.dish = null;
      this.on.served({ person, items: [dish], price: Math.round(dish.pays * MARKUP * charm(this.game)), lucky: true, dish });
      this.#leave(person, true, true);
      return true;
    }
    const list = this.stock[person.crop];
    // The special ones go first: everyone wants those.
    list.sort((a, b) => worth(b) - worth(a));
    const items = list.splice(0, person.many);
    const lucky = items.some((item) => item.luck);
    const { fond } = person;
    const price = Math.round(items.reduce((sum, item) => sum + worth(item) * MARKUP, 0) * (fond ? FOND : 1) * charm(this.game));
    this.on.served({ person, items, price, lucky, fond });
    this.#leave(person, true, lucky || fond);
    if (this.game.known < VALLEY && Math.random() < (lucky ? 1 : fond ? 0.4 : 0.25)) {
      const friend = this.game.known++;
      this.#due.push(friend);
      this.#wait = Math.min(this.#wait, 0.8);
      this.on.invited(person.number, friend);
    }
    return true;
  }

  #leave(person, happy, lucky) {
    this.line.splice(this.line.indexOf(person), 1);
    person.ready = false;
    person.away = Math.random() < 0.5 ? 1 : -1;
    person.cheer = happy ? (lucky ? 1.6 : 0.9) : 0;
    person.bored = 0;
    if (happy) person.bring(sack());
    this.on.want(person, null);
    this.#leaving.push(person);
  }

  clear() {
    for (const person of [...this.line, ...this.#leaving]) { this.on.want(person, null); this.scene.remove(person); }
    this.line.length = this.#leaving.length = this.#due.length = this.#crowd = 0;
  }
}

// Seconds a helper needs for one bed.
export const TASK = { planter: 1.9, picker: 1.35, waterer: 1.3 };
export const DEED = { waterer: 'water', picker: 'pick', planter: 'plant' };
const HOME = { waterer: [2, 3], picker: [12, 2] };
const LOAD = 14;

export class Crew {
  workers = [];

  // `on` carries out the work: serve, water, pick, unload.
  constructor(scene, game, garden, on) { Object.assign(this, { scene, game, garden, on }); }

  // Brings in anyone newly hired.
  sync(quiet) {
    JOBS.forEach(({ id, who, look }) => {
      while (this.workers.filter((w) => w.job === id).length < this.game.jobs[id]) {
        const n = this.workers.filter((w) => w.job === id).length;
        const person = new Person(look[n], id);
        Object.assign(person, { job: id, name: who[n], load: [], target: -1, rest: 0.5 + n * 0.4, n });
        let x, z;
        if (id === 'keeper') { person.at = person.from = WAY_TO[n]; ({ x, z } = WAY[person.at]); } // behind the counter from the start
        else { x = HOME[id][0] + n * 0.9; z = HOME[id][1] + n * 1.4; }
        person.position.set(x, height(x, z), z);
        this.scene.add(person);
        this.workers.push(person);
        // Glad to be here.
        if (!quiet) { person.cheer = 1.6; person.hello = 3.4; person.rest = 3; person.face(1, 1, 1); this.on.joined?.(person); }
      }
    });
  }

  clear() {
    for (const w of this.workers) this.scene.remove(w);
    this.workers.length = 0;
  }

  update(dt) {
    for (const w of this.workers) {
      w.rest -= dt;
      if (w.hello || (w.cheer && !w.doing)) { w.animate(dt, 0); continue; }
      if (w.job === 'keeper') this.#keep(w, dt);
      else this.tend(w, dt, HOME[w.job]);
    }
  }

  #keep(w, dt) {
    // Each keeper looks after one buyer at a time, whichever till they are at.
    if (!this.on.buyers().includes(w.buyer)) w.buyer = this.on.buyers().find((p) => !p.keeper?.buyer || p.keeper.buyer !== p || p.keeper === w) ?? null;
    if (w.buyer) w.buyer.keeper = w;
    if (w.buyer) w.post = WAY_TO[w.buyer.till];
    const post = w.post ?? WAY_TO[w.n];
    // From one point of the way to the next, turning back at once if the next buyer is behind them.
    if (w.at !== w.from && Math.sign(post - w.at) === Math.sign(w.from - w.at)) [w.at, w.from] = [w.from, w.at];
    const there = walk(w, WAY[w.at].x, WAY[w.at].z, 2.6 * bustle(this.game), dt);
    if (there) { w.from = w.at; w.at += Math.sign(post - w.at); }
    if (!there || w.from !== post) return;
    w.face(1, 0, dt);
    if (w.rest <= 0 && w.buyer && this.on.serve(w.buyer)) { w.rest = 1.5 / bustle(this.game); w.reach = 1; w.buyer = null; }
  }

  // Waters and picks. Each has a favorite of the two, and does the other when there is none of that to do. Planting is yours.
  tend(w, dt, home) {
    const { garden } = this;
    const wants = {
      waterer: (i, plot) => !plot.wet && garden.state(i) === GROWING,
      picker: (i) => garden.spare(i),
    };
    if (w.target >= 0 && !wants[w.task](w.target, garden.plots[w.target])) this.#drop(w);
    if (w.target < 0) {
      // With an armful it is more to pick, or off to the stand.
      const { length } = w.load;
      for (const task of length >= LOAD ? [] : length ? ['picker'] : w.job === 'picker' ? ['picker', 'waterer'] : ['waterer', 'picker']) {
        w.target = garden.find(w.position.x, w.position.z, wants[task]);
        w.task = task;
        if (w.target >= 0) { garden.plots[w.target].busy = w; break; }
      }
    }
    if (w.target < 0) {
      w.doing = null;
      if (w.load.length) {
        if (walk(w, STAND.x - 1.6, STAND.z + 1.2 + w.n * 0.8, 3.4, dt)) { this.on.unload(w); w.load = []; w.reach = 1; w.rest = 0.4; }
      } else if (walk(w, home[0] + w.n * 1.1, home[1] + w.n * 0.5, 2, dt)) w.face(Math.sin(w.n + 0.5), 1, dt);
      return;
    }
    const x = plotX(w.target);
    const z = plotZ(w.target);
    const dx = w.position.x - x || 0.01;
    const dz = w.position.z - z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 0.78) { w.doing = null; walk(w, x + dx / d * 0.68, z + dz / d * 0.68, 3.2, dt); return; }
    w.face(-dx, -dz, dt);
    w.position.y = height(w.position.x, w.position.z);
    // Down to the bed, the work itself, and up again.
    const i = w.target;
    if (!w.doing) { w.doing = w.task; w.done = 0; this.on.starts?.(w); }
    const before = w.done;
    w.done = Math.min(1, w.done + dt / TASK[w.doing]);
    if (before < 0.84 && w.done >= 0.84) this.on.ends?.(w);
    w.animate(dt, 0);
    if (w.doing === 'waterer') this.on.pouring(i, w);
    else garden.plots[i].pull = Math.min(1, w.done * 1.2);
    if (w.done < 1) return;
    this.on[DEED[w.doing]](i, w);
    this.#drop(w);
  }

  #drop(w) {
    if (this.garden.plots[w.target]?.busy === w) this.garden.plots[w.target].busy = null;
    w.target = -1;
    w.doing = null;
  }
}

// Everyone gathers on the hill to wave goodbye.
export class Crowd {
  people = [];

  constructor(scene) { this.scene = scene; }

  gather(known, crew) {
    this.clear();
    const count = Math.min(46, Math.max(8, known));
    for (let i = 0; i < count + crew.length; i++) {
      const w = i < crew.length ? crew[i] : null;
      const person = w ? new Person(JOBS.find((j) => j.id === w.job).look[w.n], w.job) : new Person(i - crew.length);
      const a = Math.PI / 2 + (random(i, 61) - 0.5) * 4.6;
      const r = (w ? 4.4 : 5.6) + random(i, 62) * (w ? 1 : 6);
      person.place = { x: HILL.x + Math.cos(a) * r, z: HILL.z + Math.sin(a) * r };
      person.position.set(person.place.x * 1.4, 0, person.place.z + 12);
      person.wave = 0;
      this.scene.add(person);
      this.people.push(person);
    }
  }

  update(dt, balloon, waving) {
    this.people.forEach((person, i) => {
      const there = walk(person, person.place.x, person.place.z, 3, dt);
      if (there) person.face(balloon.x - person.position.x, balloon.z - person.position.z, dt);
      person.wave = waving && there ? 1 : 0;
      if (waving && Math.random() < dt * 0.12) person.cheer = 1 + random(i, 9);
    });
  }

  clear() {
    for (const person of this.people) this.scene.remove(person);
    this.people.length = 0;
  }
}
