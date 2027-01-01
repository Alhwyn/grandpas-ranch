import { CROPS } from '../economy.js';
import { ACRES, DRIVE, FLOW, KINDS, LONG, SEEDER, SIDE, WHEAT, WIDE, awake, growsOf, newTurf, opened } from '../acres.js';

const { sin, cos, min, max, floor, ceil, abs, hypot } = Math;
export const CELL = 2.5;
export const COLUMNS = WIDE / CELL;
export const LINES = LONG / CELL;
export const ALL = COLUMNS * LINES;
export const DONE = 0.985;
const NEARLY = 0.94;
export const outside = (z) => z > 6 || z < -LONG - 6;
const TICKS = 20;
const LOAD = 48;
const HARVEST = 120;
const LEAP = 12;
const EASY = 1.15;
const SAVED = 3;
const GOLDS = 4;
const GOLDEN = 0.04;
const POINTS = 40;
const HEX = /^[0-9a-f]*$/;
const LETTERS = ALL / 4;

export const cropOf = (id) => (id === WHEAT.id ? WHEAT : CROPS.find((crop) => crop.id === id));
export const loadOf = (id, i = 0) => ACRES[i].load ?? cropOf(id).load ?? cropOf(id).seed * LOAD;
export const worthOf = ({ crop, old }, i) => (i || old ? ACRES[i].worth : cropOf(crop).pays * HARVEST);
export const seedsFor = (game, i) => (i ? [ACRES[i].crop] : KINDS.filter((id) => CROPS.findIndex((crop) => crop.id === id) < game.seeds));
const luck = (n) => { const v = sin(n * 12.9898) * 43758.5453; return v - floor(v); };
export const goldsOf = (i, { phase, turn }) => (phase !== 'stand' || !ACRES[i].worth ? [] : Array.from({ length: GOLDS }, (_, n) => {
  const own = i * 71 + turn * 13 + n * 5 + 3;
  const c = 3 + floor(luck(own) * (COLUMNS - 6));
  const l = floor((n + 0.2 + luck(own + 0.5) * 0.6) * LINES / GOLDS);
  return { k: l * COLUMNS + c, x: (c + 0.5) * CELL - SIDE, z: -(l + 0.5) * CELL };
}));
export const goldWorth = (acre, i) => Math.round(worthOf(acre, i) * GOLDEN);
export const wholeOf = (acre, i) => worthOf(acre, i) + GOLDS * goldWorth(acre, i);
export const toolOf = (i, phase) => (phase === 'sow' ? SEEDER : ACRES[i].tool);
export const working = (phase) => phase === 'stand' || phase === 'sow';

export function blade({ back, wide }, { x, z, yaw }) {
  const [fx, fz] = [-sin(yaw), -cos(yaw)];
  const [cx, cz] = [x - fx * back, z - fz * back];
  const [rx, rz] = [cos(yaw), -sin(yaw)];
  const half = wide / 2;
  return { cx, cz, fx, fz, rx, rz, l: [cx - rx * half, cz - rz * half], r: [cx + rx * half, cz + rz * half] };
}

function unpack(text) {
  const cells = new Uint8Array(ALL);
  for (let k = 0; k < text.length; k++) { const four = parseInt(text[k], 16); for (let bit = 0; bit < 4; bit++) cells[k * 4 + bit] = four >> bit & 1; }
  return cells;
}
function pack(cells) {
  let text = '';
  for (let k = 0; k < ALL; k += 4) text += (cells[k] | cells[k + 1] << 1 | cells[k + 2] << 2 | cells[k + 3] << 3).toString(16);
  return text;
}
export const sound = (text) => typeof text === 'string' && (text.length === LETTERS || !text) && HEX.test(text);

export class Acres {
  #known = [];

  constructor(game, turf, on = {}) { Object.assign(this, { game, turf, on }); this.mend(); }
  mend() { this.game.acres.forEach((acre, i) => { if (i || acre.old) acre.crop = ACRES[i].crop; }); }

  cells(i) {
    const text = this.turf().cells[i];
    const known = this.#known[i];
    if (known?.text === text) return known;
    const cells = unpack(text);
    return this.#known[i] = { text, cells, count: cells.reduce((sum, one) => sum + one, 0) };
  }
  share(i) { return this.cells(i).count / ALL; }
  #golds(i) { const { cells } = this.cells(i); return goldsOf(i, this.game.acres[i]).filter(({ k }) => !cells[k]); }
  done(i) { return this.share(i) >= DONE && !this.#golds(i).length; }
  #keep(i) { const known = this.cells(i); this.turf().cells[i] = known.text = known.count ? pack(known.cells) : ''; }
  wipe(i) { this.turf().cells[i] = ''; this.#known[i] = null; }

  cover(i, tool, from, to, keep = true) {
    const [a, b] = [blade(tool, from), blade(tool, to)];
    const go = (b.cx - a.cx) * b.fx + (b.cz - a.cz) * b.fz;
    if (!(go > 0) || go > LEAP) return 0;
    const known = this.cells(i);
    const xs = [a.l[0], a.r[0], b.l[0], b.r[0]];
    const zs = [a.l[1], a.r[1], b.l[1], b.r[1]];
    const golds = this.#golds(i);
    let fresh = 0;
    for (let c = max(0, floor((min(...xs) + SIDE) / CELL)); c < min(COLUMNS, ceil((max(...xs) + SIDE) / CELL)); c++) {
      for (let l = max(0, floor(-max(...zs) / CELL)); l < min(LINES, ceil(-min(...zs) / CELL)); l++) {
        const k = l * COLUMNS + c;
        if (known.cells[k]) continue;
        const dx = (c + 0.5) * CELL - SIDE - b.cx;
        const dz = -(l + 0.5) * CELL - b.cz;
        const along = dx * b.fx + dz * b.fz;
        if (abs(dx * b.rx + dz * b.rz) > tool.wide / 2 + 0.2 || along > CELL / 2 || along < -go - CELL / 2) continue;
        known.cells[k] = 1;
        known.count++;
        fresh++;
      }
    }
    if (fresh && keep) this.#keep(i);
    for (const gold of golds) if (known.cells[gold.k]) this.#strike(i, gold);
    return fresh;
  }
  store(i) { this.#keep(i); }
  #strike(i, gold) {
    const { game } = this;
    const sum = goldWorth(game.acres[i], i);
    if (this.on.owns?.() ?? true) { game.money += sum; game.earned += sum; }
    this.on.struck?.(i, gold, sum);
  }

  #earn(i, share) {
    const { game } = this;
    const acre = game.acres[i];
    const all = worthOf(acre, i);
    const sum = Math.round(all * share) - Math.round(all * acre.paid);
    acre.paid = share;
    game.money += sum;
    game.earned += sum;
  }

  settle(i, out = false) {
    const acre = this.game.acres[i];
    if (!working(acre.phase)) return;
    const share = this.share(i);
    if (this.done(i) || (out && share >= NEARLY)) { this.#finish(i); return; }
    const step = floor(share * TICKS) / TICKS;
    if (acre.phase === 'stand' && step > acre.paid) this.#earn(i, step);
  }

  #finish(i) {
    const acre = this.game.acres[i];
    const { verb, times = 1 } = ACRES[i];
    for (const gold of this.#golds(i)) this.#strike(i, gold);
    this.wipe(i);
    acre.turn++;
    if (acre.phase === 'sow') acre.phase = 'grow';
    else {
      this.#earn(i, 1);
      acre.paid = 0;
      if (verb === 'bloom') acre.phase = 'done';
      else if (verb === 'pick' && ++acre.picks < times) acre.phase = 'grow';
      else acre.phase = 'bare';
    }
    this.turf().left[i] = acre.phase === 'grow' ? growsOf(i) : 0;
    this.on.turned?.(i);
  }

  grow(seconds) {
    this.game.acres.forEach((acre, i) => {
      if (acre.phase !== 'grow') return;
      const { left } = this.turf();
      left[i] = (left[i] > 0 ? left[i] : growsOf(i)) - seconds;
      if (left[i] > 0) return;
      left[i] = 0;
      acre.phase = 'stand';
      acre.turn++;
      this.on.turned?.(i);
    });
  }

  open(i) {
    const { game } = this;
    if (!Number.isInteger(i) || !ACRES[i] || opened(game, i) || !awake(game, i) || game.money < ACRES[i].price) return false;
    game.money -= ACRES[i].price;
    game.acres[i].open = true;
    return true;
  }

  buy(i, crop) {
    const { game } = this;
    const acre = game.acres[i];
    if (!acre || !opened(game, i) || acre.phase !== 'bare' || !seedsFor(game, i).includes(crop) || game.money < loadOf(crop, i)) return false;
    game.money -= loadOf(crop, i);
    Object.assign(acre, { crop, phase: 'sow', picks: 0, paid: 0, old: false, turn: acre.turn + 1 });
    this.wipe(i);
    this.on.turned?.(i);
    return true;
  }

  again(i) {
    const acre = this.game.acres[i];
    if (acre?.phase !== 'done') return false;
    acre.phase = 'stand';
    acre.turn++;
    this.wipe(i);
    this.on.turned?.(i);
    return true;
  }

  enter(id, i, now) {
    if (!Number.isInteger(i) || !ACRES[i] || !opened(this.game, i)) return false;
    this.turf().out[id] = { i, x: null, z: null, yaw: 0, turn: this.game.acres[i].turn, at: now, stride: 0 };
    return true;
  }
  home(id) { delete this.turf().out[id]; }
  where(id) { return this.turf().out[id]?.i ?? -1; }

  work(id, { turn, path }, now) {
    const one = this.turf().out[id];
    if (!one || !Array.isArray(path)) return false;
    const { i } = one;
    const acre = this.game.acres[i];
    if (acre.turn !== turn || !working(acre.phase)) return false;
    if (one.turn !== turn) Object.assign(one, { turn, x: null, z: null });
    const tool = toolOf(i, acre.phase);
    const top = DRIVE * (tool.quick ?? 1) * (EASY + FLOW);
    const passed = max(0, now - one.at) / 1000;
    one.stride = min(max(SAVED, passed) * top, one.stride + passed * top);
    one.at = now;
    let fresh = 0;
    for (const point of path.slice(0, POINTS)) {
      if (!Array.isArray(point) || point.length !== 3 || !point.every(Number.isFinite)) break;
      const to = { x: max(-SIDE - 12, min(SIDE + 12, point[0])), z: max(-LONG - 30, min(34, point[1])), yaw: point[2] };
      if (one.x !== null) {
        const far = hypot(to.x - one.x, to.z - one.z);
        if (far > one.stride) one.stride = 0;
        else {
          one.stride -= far;
          fresh += this.cover(i, tool, one, to, false);
        }
      }
      Object.assign(one, to);
    }
    if (fresh) this.store(i);
    if (fresh || outside(one.z)) this.settle(i, outside(one.z));
    return fresh > 0;
  }
}

export const freshTurf = (cells) => {
  const turf = newTurf();
  if (Array.isArray(cells)) turf.cells = turf.cells.map((none, i) => (sound(cells[i]) ? cells[i] : none));
  return turf;
};
