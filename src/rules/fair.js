import { alone, span, supply, width } from '../economy.js';
import { HILL, MAILBOX, OUT, STAND, TREE, TRUCK } from '../place.js';
import { defaults } from './tune.js';

const EASY = 1.15;
const SAVED = 3;
const WORKED = 3;
const ASKS = 5;
const EDGE = 75;
const ARM = 6.6;
const REEL = 7;
const LATER = 12;
const WHISTLE = 0.08;
const POUCH = 0.02;
const SLACK = 2.5;
const HORSE = 1.65;
const TRACTOR = 11.5;
const SPOTS = { sell: [TRUCK, 3.8], stock: [STAND, 4.6], serve: [STAND, 4.6], wake: [TREE, 4.4], heard: [MAILBOX, 2.6], pay: [MAILBOX, 2.6], board: [HILL, 6.5], out: [OUT, 4.6] };
const within = (v) => Math.min(EDGE, Math.max(-EDGE, v));

export class Fair {
  constructor(game, seats, kept) { Object.assign(this, { game, seats, kept }); }

  of(id, now) {
    const one = this.kept[id] ??= { x: null, z: null, at: now, stride: 0, hands: WORKED, tools: WORKED, asks: ASKS };
    const passed = Math.max(0, now - one.at) / 1000;
    const top = this.#top(id) * EASY;
    one.at = now;
    one.stride = Math.min(Math.max(SAVED, passed) * top, one.stride + passed * top);
    one.hands = Math.min(WORKED, one.hands + passed * EASY);
    one.tools = Math.min(WORKED, one.tools + passed * EASY);
    one.asks = Math.min(ASKS, one.asks + passed);
    return one;
  }

  #top(id) {
    if (this.seats.tractor === id) return TRACTOR;
    return defaults.runSpeed * supply(this.game, 'boots') * (this.seats.horse === id ? HORSE : 1);
  }

  forget(id) { delete this.kept[id]; }
  lift(id) { if (this.kept[id]) this.kept[id].x = null; }

  walk(id, toX, toZ, now) {
    const one = this.of(id, now);
    const [x, z] = [within(toX), within(toZ)];
    if (one.x === null) return Object.assign(one, { x, z });
    const far = Math.hypot(x - one.x, z - one.z);
    const part = far > one.stride ? one.stride / far : 1;
    one.stride -= far * part;
    one.x += (x - one.x) * part;
    one.z += (z - one.z) * part;
    return one;
  }

  near(id, { x, z }, far) {
    const one = this.kept[id];
    return Boolean(one) && one.x !== null && Math.hypot(one.x - x, one.z - z) <= far;
  }
  at(id, t) { return !SPOTS[t] || this.near(id, SPOTS[t][0], SPOTS[t][1] + SLACK); }

  reach(id, t) {
    if (t === 'mow' || (t === 'plant' && this.seats.tractor === id)) return REEL;
    return ARM + width(this.game, t) + (t === 'plant' && alone(this.game, t) ? LATER : 0);
  }

  together(id, t, spots) {
    if (t === 'mow' || (t === 'plant' && this.seats.tractor === id)) return spots;
    const wide = width(this.game, t) * (t === 'plant' ? 2 : 1) + 0.01;
    return spots.filter(({ x, z }) => Math.hypot(x - spots[0].x, z - spots[0].z) <= wide);
  }

  spend(id, from, cost, now) {
    const one = this.of(id, now);
    if (one[from] < cost) return false;
    one[from] -= cost;
    return true;
  }

  works(id, t, now, many = 1, giant = false) {
    const { game } = this;
    if (t === 'plant' && (alone(game, t) || this.seats.tractor === id)) return this.spend(id, 'tools', POUCH * many, now);
    if (t === 'pick' && many === 1 && !giant && alone(game, t)) return this.spend(id, 'tools', WHISTLE, now);
    return this.spend(id, 'hands', span(game, giant ? 'giant' : t), now);
  }
}
