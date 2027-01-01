import { STAMPS, count } from './economy.js';
import { newTurf } from './acres.js';
import { chunks, crates, flat, itemOf, plotOf, rowOf, shared, turfs } from './rules/farm.js';

const PATIENCE = 1.5;
const STEP = 0.4;
const SOON = 0.25;
const LATEST = 3;
const BATCH = 0.08;

export class Shared {
  on = false;
  #laid = [];
  #asked = new Map();
  #shelved = [];
  #turf = newTurf();
  #walked = { at: [0, 0, 0], weed: -1, since: LATEST };
  #field = { mow: new Set(), plant: new Set(), wait: 0 };

  constructor(game, garden, stock, cast, room, me, on) { Object.assign(this, { game, garden, stock, cast, room, me, tell: on }); }

  open(basket, sky, tie) {
    const rows = this.garden.plots.flatMap((plot, i) => (plot.crop >= 0 ? [rowOf(plot, i)] : []));
    for (const part of chunks(rows)) this.#send({ t: 'lay', rows: part });
    for (const part of crates(this.stock)) this.#send({ t: 'lay', crates: part });
    for (const turf of turfs(this.game.turf)) this.#send({ t: 'lay', turf });
    this.#send({ t: 'open', game: { ...shared(this.game), plain: this.game.plain }, basket: basket.map(flat), sky, ...tie });
  }

  hello(key) { this.#send({ t: 'hello', key }); }

  close() {
    this.on = false;
    this.#laid = [];
    this.#shelved = [];
    this.#turf = newTurf();
    this.cast.clear();
    for (const i of this.#asked.keys()) this.#free(i);
  }

  #send(message) { this.room()?.send(message); }
  #free(i) {
    this.#asked.delete(i);
    if (this.garden.plots[i].busy === 'asked') this.garden.plots[i].busy = null;
  }

  ask(t, at = [], more = {}) {
    for (const i of ['plant', 'pick', 'mow'].includes(t) ? at : []) {
      this.garden.plots[i].busy = 'asked';
      this.#asked.set(i, PATIENCE);
    }
    this.#send({ t, at, from: this.tell.place(), ...more });
  }

  walk(dt, at, weed) {
    if (!this.on) return;
    const last = this.#walked;
    last.since += dt;
    const moved = weed !== last.weed || Math.hypot(at[0] - last.at[0], at[1] - last.at[1]) > STEP;
    if (last.since < (moved ? SOON : LATEST)) return;
    this.#walked = { at, weed, since: 0 };
    this.#send({ t: 'here', at, weed });
  }
  hush(who, left) { if (this.on) this.#send({ t: 'hush', who, left }); }

  over(t, i) { if (!this.#asked.has(i)) this.#field[t].add(i); }
  work(dt, seed) {
    const field = this.#field;
    if ((field.wait -= dt) > 0) return;
    field.wait = BATCH;
    if (field.mow.size) this.ask('mow', [...field.mow]);
    if (field.plant.size) this.ask('plant', [...field.plant], { seed });
    field.mow.clear();
    field.plant.clear();
  }

  hear(message) {
    if (message.t === 'lay') { this.#laid.push(...message.rows ?? []); this.#shelved.push(...message.crates ?? []); if (message.turf) this.#turf.cells[message.turf.i] = message.turf.text; }
    else if (message.t === 'farm') this.#start(message);
    else if (message.t === 'over') this.tell.over(message.why);
    else if (message.t === 'new' && this.on) this.#news(message);
  }

  #shelve(list) { for (const [crop, items] of list) this.stock[crop].splice(0, this.stock[crop].length, ...items.map(itemOf)); }

  #start({ game, basket, people, world, owner, home }) {
    const first = !this.on;
    this.on = true;
    if (first) this.tell.started();
    Object.assign(this.game, game, { turf: this.#turf });
    this.#turf = newTurf();
    const laid = new Map(this.#laid.map((row) => [row[0], row]));
    this.#laid = [];
    this.garden.plots.forEach((plot, i) => Object.assign(plot, { over: 0, wait: 0, busy: null, tug: 0, marks: 0, luck: 0, part: -1, age: 0, wet: false }, laid.has(i) ? plotOf(laid.get(i)) : { crop: -1 }));
    this.#asked.clear();
    this.#shelve(this.stock.map((_, k) => [k, []]));
    this.#shelve(this.#shelved);
    this.#shelved = [];
    count(this.game);
    this.cast.show(people);
    this.tell.ready(basket.map(itemOf), first, owner);
    this.tell.world(world, true);
    if (home) this.tell.home();
  }

  #news({ rows, game, by, got, run, sold, crates: shelves, people, events = [], stocked, cooked, basket, world, mown, gave, left, refused, turf }) {
    const { plots } = this.garden;
    const was = game ? { woke: this.game.woke, beds: this.game.beds, dishes: this.game.dishes } : null;
    const helped = new Set(events.filter(([what]) => what === 'took').map(([, , i]) => i));
    if (game) { Object.assign(this.game, game); count(this.game); }
    const seen = rows.map((row) => {
      const plot = plots[row[0]];
      const old = { ...plot };
      Object.assign(plot, plotOf(row));
      if (!by && old.crop === plot.crop && old.age < 1 && plot.age < 1) return null;
      return [row[0], old, plot];
    });
    for (const one of seen) if (one) this.#notice(...one, by, helped.has(one[0]));
    if (by && by === this.me()) for (const i of [...this.#asked.keys()]) if (rows.some((row) => row[0] === i) || !rows.length) this.#free(i);
    if (was && !was.woke && this.game.woke) this.tell.woke();
    if (was && this.game.beds > was.beds) this.tell.dug(was.beds, by);
    if (got) this.tell.got(got.map(([i, item, bits]) => ({ i, item: itemOf(item), fresh: STAMPS.filter(({ bit }) => bits.includes(bit)) })), run);
    if (turf) this.tell.turf(turf);
    if (sold) this.tell.sold(sold, by);
    if (shelves) { this.#shelve(shelves); this.tell.stock(); }
    if (people) this.cast.hear(people);
    for (const [what, ...more] of events) this.tell[what](...more, by);
    if (game) this.tell.changed();
    if (refused) this.tell.refused();
    if (was && was.dishes !== this.game.dishes) this.tell.table();
    if (stocked !== undefined) this.tell.stocked(basket.map(itemOf));
    if (world) this.tell.world(world, false);
    if (mown) this.tell.mown(mown.map(([i, item, bits, kept]) => ({ i, item: itemOf(item), kept, fresh: STAMPS.filter(({ bit }) => bits.includes(bit)) })), run);
    if (gave) this.tell.gave(basket.map(itemOf));
    if (left !== undefined) this.tell.leaves(left);
    if (cooked !== undefined) this.tell.brewed(cooked, basket.map(itemOf));
  }

  #notice(i, old, plot, by, helped) {
    const { garden, tell } = this;
    const mine = by === this.me();
    if (old.crop >= 0 && old.age >= 1 && (plot.crop < 0 || plot.left < old.left)) {
      garden.bounce(i, 1);
      if (!mine && !helped) tell.gone(i, old);
      return;
    }
    if (plot.crop < 0) return;
    if (old.crop < 0) {
      plot.pop = plot.hole = 0;
      if (!mine) tell.sown(i);
      return;
    }
    if (plot.wet && !old.wet && !mine && by) tell.watered(i);
    if (plot.tug > old.tug) garden.bounce(i, 1);
    if (plot.marks !== old.marks) { garden.bounce(i, 1); if (plot.part < 0 || plot.part === i) tell.marked(i, plot); }
    if (old.age < 1 && plot.age >= 1) { garden.bounce(i, 1); tell.grew.ripe(i); }
    if (plot.luck > old.luck && plot.part === old.part) { garden.bounce(i, 1); tell.grew.lucky(i, plot); }
    if (plot.part >= 0 && old.part < 0) { garden.bounce(i, 1); if (plot.part === i) tell.grew.giant(i, plot); }
    else if (plot.over >= 1 && old.over < 1) { garden.bounce(i, 0.7); tell.grew.full(i); }
  }

  update(dt, pace) {
    if (!this.on) return;
    this.garden.follow(dt * pace);
    for (const [i, left] of this.#asked) if (left > dt) this.#asked.set(i, left - dt); else this.#free(i);
  }
}
