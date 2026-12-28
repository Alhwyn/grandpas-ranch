import { BILL, VALLEY, WAKES, PARTS, freed, ready, stockUp } from '../economy.js';
import { due, started } from '../bill.js';
import { granted, handsOver, hopeful, newWish } from '../wishes.js';
import { FARMS, TREE, plotX, plotZ } from '../place.js';

const REST = 14;
const CALM = 9;
const COLOR = 4;
const SPREAD = 6;
const SLEEPS = 62;
const VALLEYS = 420;
const BOARD = 20;
const SOON = 1.5;
const LONGEST = 900;

export const starts = () => ({ wish: 6, calm: 0, color: null, flight: null });
export const stirs = ({ debt, earned }) => Boolean(debt.heard) && debt.won < WAKES.length && earned >= WAKES[debt.won];
export function stir(game) {
  game.known = Math.min(VALLEY, game.known + 4);
  return game.debt.won++;
}
export const canPay = (game) => started(game) && !freed(game) && game.money >= BILL;
export function settleBill(game) {
  game.money -= BILL;
  game.debt.done = true;
}
export function bloomed(game) {
  game.debt.won = FARMS.length;
  game.known = Math.min(VALLEY, game.known + 4);
}
export const spread = (t) => (t < 0 ? 0 : VALLEYS * (Math.min(t, SPREAD) / SPREAD) ** 1.9);

export class Moments {
  constructor(game, beds, stock, sky, kept, on) {
    Object.assign(this, { game, beds, stock, sky, kept, on });
    if (freed(game) && game.debt.won < FARMS.length) kept.color ??= 0;
  }

  get flight() {
    const { flight } = this.kept;
    return flight && { aboard: flight.aboard, up: flight.wait <= 0 };
  }

  update(dt, here) {
    const { game, kept } = this;
    if (stockUp(game)) this.on.stocked();
    this.#wishes(dt);
    kept.calm -= dt;
    if (kept.calm <= 0 && stirs(game)) { kept.calm = CALM; this.on.awake(stir(game)); }
    if (kept.color !== null) this.#color(dt);
    if (kept.flight) this.#fly(dt, here);
  }

  #wishes(dt) {
    const { game, kept } = this;
    if (game.wish || !game.stand || game.served < 12 || (kept.wish -= dt) > 0) return;
    game.wish = newWish(game, hopeful(this.beds.plots));
    this.on.wished();
  }

  grant(basket) {
    const { game } = this;
    const { wish } = game;
    if (!wish) return;
    for (const list of [basket, this.stock[wish.crop]]) while (handsOver(wish, list)) if (list !== basket) this.on.took(wish.crop);
    if (wish.have < wish.of) return;
    game.money += wish.pays;
    game.earned += wish.pays;
    granted(game);
    this.kept.wish = REST;
    this.on.granted(wish.who, wish.pays);
  }

  hear() {
    if (!due(this.game)) return;
    this.game.debt.heard = 1;
    this.on.heard();
  }

  pay() {
    if (!canPay(this.game)) return false;
    settleBill(this.game);
    this.kept.color = 0;
    this.on.paid();
    return true;
  }

  #color(dt) {
    const { game, beds, kept } = this;
    const before = kept.color;
    kept.color += dt;
    if (kept.color < COLOR) return;
    if (before < COLOR) { bloomed(game); this.sky.set('bow', 60); }
    const reach = Math.max(SLEEPS, spread(kept.color - COLOR));
    for (const i of beds.in(null)) {
      const plot = beds.plots[i];
      if (plot.crop >= 0 && plot.luck !== 2 && Math.hypot(plotX(i) - TREE.x, plotZ(i) - TREE.z) <= reach) Object.assign(plot, { age: 1, luck: 2 });
    }
    if (kept.color > COLOR + SPREAD) kept.color = null;
  }

  board(id) {
    const { game, kept } = this;
    if (!ready(game) || game.parts < PARTS.length) return;
    kept.flight ??= { aboard: [], wait: BOARD, time: 0 };
    const { aboard, wait } = kept.flight;
    if (wait <= 0 || aboard.includes(id)) return;
    const free = aboard.indexOf(null);
    aboard[free < 0 ? aboard.length : free] = id;
    this.on.boarded(Math.round(wait));
  }

  land(id, ended) {
    const { flight } = this.kept;
    if (ended && this.kept.flew?.includes(id)) this.game.flown = true;
    if (!flight?.aboard.includes(id)) return;
    flight.aboard = flight.aboard.map((one) => (one === id ? null : one));
    if (!flight.aboard.some(Boolean)) this.kept.flight = null;
  }

  #fly(dt, here) {
    const { flight } = this.kept;
    if (flight.wait <= 0) {
      if ((flight.time += dt) > LONGEST) this.kept.flight = null;
      return;
    }
    if ([...here].every((id) => flight.aboard.includes(id))) flight.wait = Math.min(flight.wait, SOON);
    flight.wait -= dt;
    if (flight.wait > 0) return;
    this.kept.flew = [...new Set([...this.kept.flew ?? [], ...flight.aboard.filter(Boolean)])];
    this.sky.set('sun', 200);
  }
}
