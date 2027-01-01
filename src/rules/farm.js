import { CLUMPS, PARK, PLOTS, clumpAt, plotX, plotZ } from '../place.js';
import { CROPS, RUN, bedPrice, buy, count, isFruit, newGame, offers, pace, supply, worth } from '../economy.js';
import { Beds, RIPE } from './beds.js';
import { Staff } from './staff.js';
import { starts } from './moments.js';
import { Fair } from './fair.js';
import { Acres, freshTurf } from './acres.js';

const BIN = 100;
const SKIES = ['sun', 'rain', 'storm', 'snow', 'bow', 'stars'];
export const OWN = ['seed', 'plain', 'belt', 'told', 'read', 'time', 'step', 'guide'];
const CHUNK = 150;
const MOST = 60;
const STEP = 0.1;
const SHELVES = 6;
const CLOSE = 6.5;
const HEARS = 26;
const QUIET = { ripe() {}, lucky() {}, marked() {}, full() {}, giant() {} };
const short = (part) => (part >= 1 ? 1 : Math.floor(part * 1000) / 1000);

export const rowOf = (plot, i) => [i, plot.crop, short(plot.age), Number(plot.wet), plot.luck, Math.round(plot.size * 1000) / 1000, plot.left, short(plot.over), plot.part, plot.marks, plot.tug];
export const plotOf = ([, crop, age, wet, luck, size, left, over, part, marks, tug]) => ({ crop, age, wet: Boolean(wet), luck, size, left, over, part, marks, tug });
export const flat = ({ crop, luck, marks, size, grown, giant, more }) => [crop, luck, marks, Math.round(size * 1000) / 1000, Math.round((grown ?? 0) * 1000) / 1000, Number(Boolean(giant)), Math.round((more ?? 1) * 100) / 100];
export const itemOf = ([crop, luck, marks, size, grown, giant, more]) => ({ crop, luck, marks, size, grown, more, ...(giant ? { giant: true } : {}) });
export const shared = (game) => Object.fromEntries(Object.entries(game).filter(([key]) => key !== 'turf' && !OWN.includes(key)));
export const turfs = (turf) => turf.cells.flatMap((text, i) => (text ? [{ i, text }] : []));
export const chunks = (rows) => Array.from({ length: Math.ceil(rows.length / CHUNK) }, (_, k) => rows.slice(k * CHUNK, (k + 1) * CHUNK));
export const crates = (stock, which = stock.keys()) => { const list = [...which].map((k) => [k, stock[k].map(flat)]); return Array.from({ length: Math.ceil(list.length / SHELVES) }, (_, k) => list.slice(k * SHELVES, (k + 1) * SHELVES)); };

const looksOf = ({ crop, age, wet, luck, size, left, over, part, marks, tug }) => ({ crop, age, wet, luck, size, left, part, marks, tug, full: over >= 1 });
const changed = (was, plot) => was.crop !== plot.crop || (plot.crop >= 0 && (plot.age < was.age || (plot.age >= 1 && was.age < 1) || was.wet !== plot.wet || was.luck !== plot.luck || was.size !== plot.size
  || was.left !== plot.left || was.part !== plot.part || was.marks !== plot.marks || was.tug !== plot.tug || was.full !== plot.over >= 1));

const plain = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const filled = (base, value) => (value === undefined ? base : plain(base) && plain(value) ? { ...base, ...value } : value);
export function renewed(kept) {
  const base = { ...shared(newGame()), plain: 0 };
  const game = { ...kept.game, ...Object.fromEntries(Object.entries(base).map(([key, value]) => [key, filled(value, kept.game[key])])) };
  game.lands = base.lands.map((land, i) => ({ ...land, ...kept.game.lands?.[i] }));
  const { plots } = new Beds(newGame());
  return {
    loads: [], sky: { kind: 'sun', left: 60 }, hands: {}, ...kept, game,
    plots: plots.map((plot, i) => ({ ...plot, ...kept.plots[i] })),
    stock: CROPS.map((_, k) => kept.stock?.[k] ?? []),
    seats: { tractor: null, horse: null, ...kept.seats },
    turf: { ...freshTurf(), ...kept.turf },
  };
}

export class Farm {
  #looks;
  #game;
  #world;

  static fresh(game, rows, basket, id, shelves = [], sky = [], turf = []) {
    const { plots } = new Beds(newGame());
    for (const row of rows) if (plots[row[0]]) Object.assign(plots[row[0]], plotOf(row));
    const stock = CROPS.map(() => []);
    for (const [crop, items] of shelves) stock[crop]?.push(...items.map(itemOf));
    return { game: { ...shared(newGame()), ...shared(game), plain: game.plain ?? 0 }, plots, stock, loads: [], sky: { kind: SKIES.includes(sky[0]) ? sky[0] : 'sun', left: Math.min(300, Math.max(0, Number(sky[1]) || 60)) }, turf: freshTurf(turf), seats: { tractor: null, horse: null }, moments: starts(), hands: { [id]: { basket: basket.map(itemOf), run: 0, at: 0 } } };
  }

  constructor(kept) {
    this.kept = kept;
    kept.moments ??= starts();
    kept.fair ??= {};
    this.fair = new Fair(kept.game, kept.seats, kept.fair);
    this.game = kept.game;
    this.beds = new Beds(kept.game);
    for (const plot of kept.plots) Object.defineProperty(plot, 'busy', { value: null, writable: true, enumerable: false });
    this.beds.plots = kept.plots;
    this.staff = new Staff(kept.game, this.beds, kept.stock, kept);
    kept.turf ??= freshTurf();
    this.acres = new Acres(kept.game, () => kept.turf, { turned: (i) => this.staff.events.push(['acre', i]) });
    this.#looks = kept.plots.map(looksOf);
    this.#game = this.#written();
  }

  #written() { return Object.fromEntries(Object.entries(shared(this.game)).map(([key, value]) => [key, JSON.stringify(value)])); }
  #open(i) { return Number.isInteger(i) && i >= 0 && i < PLOTS && this.beds.opened(i) && this.beds.in(null).includes(i); }

  get world() { return { sky: this.staff.sky.kind, ...this.kept.seats, flight: this.staff.moments.flight }; }

  hand(id) { return this.kept.hands[id] ??= { basket: [], run: 0, at: 0 }; }

  move(from, to) {
    const { hands } = this.kept;
    if (from === to || !hands[from]) return;
    hands[to] = hands[from];
    delete hands[from];
  }

  close(owner) {
    count(this.game);
    for (const id of Object.keys(this.kept.hands)) this.left(id);
    const others = Object.entries(this.kept.hands).filter(([id]) => id !== owner);
    this.staff.put([...others.flatMap(([, hand]) => hand.basket.splice(0)), ...this.staff.loads.flatMap((load) => load.splice(0))], true);
  }

  rows(which = () => true) { return this.kept.plots.flatMap((plot, i) => (plot.crop >= 0 && which(plot) ? [rowOf(plot, i)] : [])); }

  here(id, { at, weed }, now) {
    if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isFinite) || this.#flies(id)) return;
    const { x, z } = this.fair.walk(id, at[0], at[1], now);
    this.staff.walked(id, x, z, at[2], Number.isInteger(weed) ? weed : this.staff.here.get(id)?.weed ?? -1);
  }

  left(id) {
    this.staff.left(id);
    this.acres.home(id);
    this.fair.forget(id);
  }

  hush(id, who, left) {
    const host = this.staff.host(who);
    if (host && this.fair.near(id, host.position, HEARS)) this.staff.hush(who, Number(left) || 0);
  }

  #flies(id) { const { flight } = this.staff.moments; return Boolean(flight?.up && flight.aboard.includes(id)); }

  #beside(id, t, who, what) {
    const { fair, game, staff } = this;
    const by = (one, far = CLOSE) => Boolean(one) && fair.near(id, one, far);
    if (t === 'meet') return by(staff.host(who)?.position);
    if (t === 'leave') return by(staff.host(who) && staff.hosts.crates[who]?.position);
    if (t === 'pat') return by(staff.all.get(who)?.position);
    if (t === 'weed') return Number.isInteger(who) && Boolean(staff.host(Math.floor(who / CLUMPS.length))) && by({ x: clumpAt(who)[0], z: clumpAt(who)[1] }, fair.reach(id, t));
    if (t === 'out' && this.acres.where(id) >= 0) return true;
    if (t === 'ride') return by(what === 'tractor' ? game.tractor ?? PARK : what === 'horse' ? staff.horse?.position : null);
    return fair.at(id, t);
  }

  #holds(id) { return supply(this.game, 'carry') + (this.kept.seats.tractor === id && this.game.machines.harvester ? BIN : 0); }

  #take(id) {
    const hand = this.hand(id);
    return (crop, many) => {
      const held = [...hand.basket, ...this.kept.stock[crop] ?? []].filter((item) => item.crop === crop).sort((a, b) => worth(a) - worth(b)).slice(0, many);
      for (const item of held) {
        const mine = hand.basket.includes(item);
        const list = mine ? hand.basket : this.kept.stock[crop];
        list.splice(list.indexOf(item), 1);
        if (!mine) this.staff.crates.add(crop);
      }
      return held.length;
    };
  }

  act(id, { t, at, from, seed, dish, who, what }, now) {
    const { beds, game, fair } = this;
    this.here(id, { at: t === 'rise' ? at : from }, now);
    if (!this.#beside(id, t, who, what)) return null;
    const spot = (i) => ({ i, x: plotX(i), z: plotZ(i) });
    const close = (i) => fair.near(id, spot(i), fair.reach(id, t));
    const asked = Array.isArray(at) && ['plant', 'water', 'pick', 'mow'].includes(t) ? [...new Set(at.slice(0, MOST))].filter((i) => this.#open(i) && close(i)) : [];
    const list = fair.together(id, t, asked.map(spot)).map(({ i }) => i);
    if (t === 'plant') {
      if (!Number.isInteger(seed) || !CROPS[seed] || !list.length || !fair.works(id, t, now, list.length)) return null;
      if (!isFruit(seed)) game.plain = seed;
      for (const i of list) beds.sow(i, seed);
    } else if (t === 'water') { if (list.length && fair.works(id, t, now)) for (const i of list) if (beds.plots[i].crop >= 0 && beds.plots[i].age < 1) beds.water(i); }
    else if (t === 'pick') return this.#pick(id, list, now);
    else if (t === 'mow') return this.kept.seats.tractor === id ? this.#mow(id, list, now) : null;
    else if (t === 'dig') { if (game.earned && beds.next >= 0 && beds.next === at?.[0] && close(beds.next) && game.money >= bedPrice(game) && fair.works(id, t, now)) beds.dig(); }
    else if (t === 'sell') return this.hand(id).basket.length && fair.works(id, t, now) ? this.#sell(id) : null;
    else if (t === 'wake') game.woke = true;
    else if (t === 'serve') { const one = this.staff.all.get(who); count(game); if (one?.want && fair.works(id, t, now)) this.staff.serve(one); }
    else if (t === 'pat') this.staff.pat(who);
    else if (t === 'weed') { if (fair.works(id, t, now)) this.staff.weed(who); }
    else if (t === 'buy') return this.#buy(what);
    else if (t === 'acre') { if (!this.acres.open(what)) return { refused: true }; this.staff.events.push(['farmed', what]); }
    else if (t === 'out') { if (this.acres.enter(id, what, now)) return this.#turf(what); }
    else if (t === 'turf') { const i = this.acres.where(id); if (i >= 0 && fair.spend(id, 'asks', 1, now)) return this.#turf(i); }
    else if (t === 'till') this.acres.work(id, { turn: what, path: at }, now);
    else if (t === 'load') { if (!this.acres.buy(this.acres.where(id), what)) return { refused: true }; }
    else if (t === 'again') this.acres.again(this.acres.where(id));
    else if (t === 'back') this.acres.home(id);
    else if (t === 'heard') this.staff.moments.hear();
    else if (t === 'pay') return this.staff.moments.pay() ? null : { refused: true };
    else if (t === 'board') this.staff.moments.board(id);
    else if (t === 'land') {
      if (this.#flies(id)) fair.lift(id);
      this.staff.moments.land(id, what === 'ended');
    }
    else if (t === 'ride') this.staff.ride(id, what);
    else if (t === 'rise') this.staff.rise(id);
    else if (t === 'meet') {
      count(game);
      const { basket } = this.hand(id);
      const many = basket.length;
      this.staff.talk(who, this.#take(id));
      return basket.length === many ? null : { gave: true, basket: basket.map(flat) };
    } else if (t === 'leave') {
      const host = this.staff.host(who);
      const hand = this.hand(id);
      if (!host || !game.lands[who].open || !hand.basket.length) return null;
      count(game);
      this.staff.put(hand.basket, true);
      hand.basket = [];
      host.hello = 0.8;
      return { left: who, basket: [] };
    } else if (t === 'stock' && game.stand) {
      const hand = this.hand(id);
      const many = hand.basket.length;
      count(game);
      this.staff.moments.grant(hand.basket);
      hand.basket = this.staff.put(hand.basket);
      return { stocked: many - hand.basket.length, basket: hand.basket.map(flat) };
    } else if (t === 'cook') {
      count(game);
      const { basket } = this.hand(id);
      return { cooked: this.staff.stove.cook(dish, basket), basket: basket.map(flat) };
    }
    return null;
  }

  #turf(i) { return { turf: { i, text: this.kept.turf.cells[i] } }; }

  #buy(what) {
    const { game } = this;
    const name = offers(game).find((offer) => offer.id === what)?.name;
    if (!buy(game, what)) return { refused: true };
    this.staff.events.push(['bought', what, name]);
    return null;
  }

  #pick(id, list, now) {
    const { beds, game } = this;
    const hand = this.hand(id);
    if (now - hand.at > RUN.time * 1000) hand.run = 0;
    const ripe = list.filter((i) => beds.state(i) === RIPE);
    const pulls = ripe.length > 0 && beds.isGiant(ripe[0]);
    const mine = pulls ? ripe.slice(0, 1) : ripe.filter((i) => !beds.isGiant(i));
    if (!mine.length || hand.basket.length >= this.#holds(id) || !this.fair.works(id, 'pick', now, mine.length, pulls)) return null;
    const got = [];
    for (const i of mine) {
      if (hand.basket.length >= this.#holds(id)) break;
      const giant = beds.isGiant(i);
      if (giant && !beds.tug(i)) continue;
      const at = giant ? beds.plots[i].part : i;
      const { item, fresh } = beds.gather(i);
      if (!giant) {
        item.more = 1 + Math.min(RUN.most, hand.run++ * RUN.each);
        hand.at = now;
        game.bestRun = Math.max(game.bestRun, hand.run);
      }
      if (giant) game.giants++;
      if (item.grown >= 1 && !giant) game.full++;
      if (item.luck) game.lucky++;
      hand.basket.push(item);
      got.push([at, flat(item), fresh.map(({ bit }) => bit)]);
    }
    return got.length ? { got, run: hand.run } : null;
  }

  #mow(id, list, now) {
    const { beds, game } = this;
    const hand = this.hand(id);
    count(game);
    if (now - hand.at > RUN.time * 1000) hand.run = 0;
    const got = [];
    for (const i of list) {
      if (beds.state(i) !== RIPE) continue;
      const giant = beds.isGiant(i);
      const at = giant ? beds.plots[i].part : i;
      const { item, fresh } = beds.gather(i);
      item.more = 1 + Math.min(RUN.most, hand.run++ * RUN.each);
      hand.at = now;
      game.bestRun = Math.max(game.bestRun, hand.run);
      if (giant) game.giants++;
      if (item.grown >= 1) game.full++;
      if (item.luck) game.lucky++;
      const kept = hand.basket.length < this.#holds(id);
      if (kept) hand.basket.push(item); else this.staff.put([item], true);
      got.push([at, flat(item), fresh.map(({ bit }) => bit), Number(kept)]);
    }
    return got.length ? { mown: got, run: hand.run } : null;
  }

  #sell(id) {
    const { game } = this;
    const hand = this.hand(id);
    if (!hand.basket.length) return null;
    count(game);
    const sold = hand.basket.reduce((sum, item) => sum + worth(item), 0);
    hand.basket = [];
    game.money += sold;
    game.earned += sold;
    return { sold };
  }

  grow(seconds) {
    count(this.game);
    if (seconds > 5) this.beds.skip(seconds);
    else for (let left = seconds; left > 1e-6; left -= STEP) {
      this.beds.grow(Math.min(STEP, left) * pace(this.game), QUIET);
      this.staff.update(Math.min(STEP, left));
    }
    this.acres.grow(seconds);
    this.kept.loads = this.staff.loads;
    this.kept.sky = { kind: this.staff.sky.kind, left: this.staff.sky.left };
    if (this.game.stand) this.game.clock += seconds;
  }

  changes(asked = false) {
    const { crates, events, jumped, ...people } = this.staff.changes();
    const rows = [];
    this.kept.plots.forEach((plot, i) => {
      if (!changed(this.#looks[i], plot) && !jumped.includes(i)) return;
      this.#looks[i] = looksOf(plot);
      rows.push(rowOf(plot, i));
    });
    const world = JSON.stringify(this.world);
    const turned = world === this.#world ? {} : { world: this.world };
    this.#world = world;
    const moved = Number(Boolean(people.fresh)) + people.rows.length + people.gone.length + people.cues.length > 0;
    if (!rows.length && !asked && !crates.length && !events.length && !turned.world) return moved ? { rows, crates, people } : null;
    const now = this.#written();
    const game = Object.fromEntries(Object.keys(now).filter((key) => now[key] !== this.#game[key]).map((key) => [key, this.game[key]]));
    this.#game = now;
    return { rows, game, crates, events, ...turned, ...(moved ? { people } : {}) };
  }
}
