import { PLOTS } from '../place.js';
import { CROPS, RUN, bedPrice, count, isFruit, newGame, pace, supply, worth } from '../economy.js';
import { Beds, RIPE } from './beds.js';
import { Staff } from './staff.js';

export const OWN = ['seed', 'plain', 'belt', 'told', 'read', 'time', 'step', 'guide'];
const CHUNK = 150;
const MOST = 60;
const STEP = 0.1;
const SHELVES = 6;
const QUIET = { ripe() {}, lucky() {}, marked() {}, full() {}, giant() {} };
const short = (part) => (part >= 1 ? 1 : Math.floor(part * 1000) / 1000);

export const rowOf = (plot, i) => [i, plot.crop, short(plot.age), Number(plot.wet), plot.luck, Math.round(plot.size * 1000) / 1000, plot.left, short(plot.over), plot.part, plot.marks, plot.tug];
export const plotOf = ([, crop, age, wet, luck, size, left, over, part, marks, tug]) => ({ crop, age, wet: Boolean(wet), luck, size, left, over, part, marks, tug });
export const flat = ({ crop, luck, marks, size, grown, giant, more }) => [crop, luck, marks, Math.round(size * 1000) / 1000, Math.round((grown ?? 0) * 1000) / 1000, Number(Boolean(giant)), Math.round((more ?? 1) * 100) / 100];
export const itemOf = ([crop, luck, marks, size, grown, giant, more]) => ({ crop, luck, marks, size, grown, more, ...(giant ? { giant: true } : {}) });
export const shared = (game) => Object.fromEntries(Object.entries(game).filter(([key]) => !OWN.includes(key)));
export const chunks = (rows) => Array.from({ length: Math.ceil(rows.length / CHUNK) }, (_, k) => rows.slice(k * CHUNK, (k + 1) * CHUNK));
export const crates = (stock, which = stock.keys()) => { const list = [...which].map((k) => [k, stock[k].map(flat)]); return Array.from({ length: Math.ceil(list.length / SHELVES) }, (_, k) => list.slice(k * SHELVES, (k + 1) * SHELVES)); };

const looksOf = ({ crop, age, wet, luck, size, left, over, part, marks, tug }) => ({ crop, age, wet, luck, size, left, part, marks, tug, full: over >= 1 });
const changed = (was, plot) => was.crop !== plot.crop || (plot.crop >= 0 && (plot.age < was.age || (plot.age >= 1 && was.age < 1) || was.wet !== plot.wet || was.luck !== plot.luck || was.size !== plot.size
  || was.left !== plot.left || was.part !== plot.part || was.marks !== plot.marks || was.tug !== plot.tug || was.full !== plot.over >= 1));

export class Farm {
  #looks;
  #game;

  static fresh(game, rows, basket, id, shelves = []) {
    const { plots } = new Beds(newGame());
    for (const row of rows) if (plots[row[0]]) Object.assign(plots[row[0]], plotOf(row));
    const stock = CROPS.map(() => []);
    for (const [crop, items] of shelves) stock[crop]?.push(...items.map(itemOf));
    return { game: { ...shared(newGame()), ...shared(game), plain: game.plain ?? 0 }, plots, stock, loads: [], hands: { [id]: { basket: basket.map(itemOf), run: 0, at: 0 } } };
  }

  constructor(kept) {
    this.kept = kept;
    this.game = kept.game;
    this.beds = new Beds(kept.game);
    for (const plot of kept.plots) Object.defineProperty(plot, 'busy', { value: null, writable: true, enumerable: false });
    this.beds.plots = kept.plots;
    this.staff = new Staff(kept.game, this.beds, kept.stock, kept.loads);
    this.#looks = kept.plots.map(looksOf);
    this.#game = this.#written();
  }

  #written() { return Object.fromEntries(Object.entries(shared(this.game)).map(([key, value]) => [key, JSON.stringify(value)])); }
  #open(i) { return Number.isInteger(i) && i >= 0 && i < PLOTS && this.beds.opened(i) && this.beds.in(null).includes(i); }

  hand(id) { return this.kept.hands[id] ??= { basket: [], run: 0, at: 0 }; }

  rows(which = () => true) { return this.kept.plots.flatMap((plot, i) => (plot.crop >= 0 && which(plot) ? [rowOf(plot, i)] : [])); }

  act(id, { t, at, seed, dish, who }, now) {
    const { beds, game } = this;
    const list = Array.isArray(at) ? at.slice(0, MOST).filter((i) => this.#open(i)) : [];
    if (t === 'plant') {
      if (!CROPS[seed]) return null;
      if (!isFruit(seed)) game.plain = seed;
      for (const i of list) beds.sow(i, seed);
    } else if (t === 'water') { for (const i of list) if (beds.plots[i].crop >= 0 && beds.plots[i].age < 1) beds.water(i); }
    else if (t === 'pick') return this.#pick(id, list, now);
    else if (t === 'dig') { if (game.earned && beds.next >= 0 && beds.next === at?.[0] && game.money >= bedPrice(game)) beds.dig(); }
    else if (t === 'sell') return this.#sell(id);
    else if (t === 'wake') game.woke = true;
    else if (t === 'serve') { count(game); this.staff.serve(this.staff.all.get(who)); }
    else if (t === 'stock' && game.stand) {
      const hand = this.hand(id);
      const many = hand.basket.length;
      hand.basket = this.staff.put(hand.basket);
      return { stocked: many - hand.basket.length, basket: hand.basket.map(flat) };
    } else if (t === 'cook') {
      count(game);
      const { basket } = this.hand(id);
      return { cooked: this.staff.stove.cook(dish, basket), basket: basket.map(flat) };
    }
    return null;
  }

  #pick(id, list, now) {
    const { beds, game } = this;
    const hand = this.hand(id);
    if (now - hand.at > RUN.time * 1000) hand.run = 0;
    const got = [];
    for (const i of list) {
      if (beds.state(i) !== RIPE || hand.basket.length >= supply(game, 'carry')) continue;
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
    this.kept.loads = this.staff.loads;
    if (this.game.stand) this.game.clock += seconds;
  }

  changes(asked = false) {
    const rows = [];
    this.kept.plots.forEach((plot, i) => {
      if (!changed(this.#looks[i], plot)) return;
      this.#looks[i] = looksOf(plot);
      rows.push(rowOf(plot, i));
    });
    const { crates, events, ...people } = this.staff.changes();
    const moved = Number(Boolean(people.fresh)) + people.rows.length + people.gone.length + people.cues.length > 0;
    if (!rows.length && !asked && !crates.length && !events.length) return moved ? { rows, crates, people } : null;
    const now = this.#written();
    const game = Object.fromEntries(Object.keys(now).filter((key) => now[key] !== this.#game[key]).map((key) => [key, this.game[key]]));
    this.#game = now;
    return { rows, game, crates, events, ...(moved ? { people } : {}) };
  }
}
