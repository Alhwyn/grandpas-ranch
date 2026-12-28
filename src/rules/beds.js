import { PLOTS, FIELDS, ROWS, plotX, plotZ, plotField } from '../place.js';
import { BEDS, CROPS, SPRINKLED, WATERED, jarred, bears, roll, rollSize, swellTime, touch, bedPrice, addMark, weathered, isFruit, useSeed, usable, note, RARE_MARKS } from '../economy.js';
import { tune } from './tune.js';

export const EMPTY = 'empty';
export const GROWING = 'growing';
export const RIPE = 'ripe';
const SPECIAL_WAIT = 75;
const TUGS = 3;
const NEARLY = 0.9999;

export class Beds {
  plots = Array.from({ length: PLOTS }, () => ({ crop: -1, age: 0, wet: false, luck: 0, marks: 0, size: 1, left: 1, over: 0, wait: 0, part: -1, tug: 0, busy: null }));
  raining = false;
  rainbow = false;
  touching = 0;

  constructor(game) { this.game = game; }

  bounce() {}

  opened(i) { return i >= BEDS.length || this.game.fields > 1 || BEDS.indexOf(i) < this.game.beds; }
  get next() { return bedPrice(this.game) === null ? -1 : BEDS[this.game.beds]; }

  #lists = {};
  in(land) {
    const { fields, lands } = this.game;
    const key = `${fields} ${lands.map((one) => Number(one.open)).join('')}`;
    if (this.#lists.key !== key) this.#lists = { key };
    return this.#lists[land] ??= Array.from({ length: PLOTS }, (_, i) => i).filter((i) => {
      const field = plotField(i) - FIELDS.length;
      if (field < 0) return land === undefined || land === null ? plotField(i) < fields : false;
      return lands[field].open && (land === null || land === field);
    });
  }

  state(i) {
    const plot = this.plots[i];
    return plot.crop < 0 ? EMPTY : plot.age >= 1 ? RIPE : GROWING;
  }

  at(x, z, reach) {
    let best = -1;
    let near = reach;
    for (const i of this.in(null)) {
      if (!this.opened(i)) continue;
      const d = Math.hypot(plotX(i) - x, plotZ(i) - z);
      if (d < near) { near = d; best = i; }
    }
    return best;
  }

  around(index, reach) {
    if (!reach) return [index];
    const list = [];
    for (const i of this.in(null)) if (this.opened(i) && Math.hypot(plotX(i) - plotX(index), plotZ(i) - plotZ(index)) <= reach) list.push(i);
    return list;
  }

  find(x, z, wanted, land) {
    let best = -1;
    let near = Infinity;
    for (const i of this.in(land)) {
      if (!this.opened(i) || this.plots[i].busy || !wanted(i, this.plots[i])) continue;
      const d = Math.hypot(plotX(i) - x, plotZ(i) - z);
      if (d < near) { near = d; best = i; }
    }
    return best;
  }

  #squares(i) {
    const column = i % ROWS;
    const row = Math.floor(i / ROWS) % ROWS;
    const list = [];
    for (const dx of [-1, 0]) for (const dz of [-1, 0]) {
      if (column + dx < 0 || column + dx > ROWS - 2 || row + dz < 0 || row + dz > ROWS - 2) continue;
      const first = i + dx + dz * ROWS;
      list.push([first, first + 1, first + ROWS, first + ROWS + 1]);
    }
    return list;
  }

  hope(i) {
    const { crop } = this.plots[i];
    if (crop < 0 || this.plots[i].part >= 0) return null;
    return this.#squares(i).find((four) => four.every((k) => this.plots[k].crop === crop && this.plots[k].part < 0) && four.some((k) => this.plots[k].luck)) ?? null;
  }

  left(i, pace) {
    const { crop, age, wet } = this.plots[i];
    const sprinkled = plotField(i) < this.game.machines.sprinkler ? SPRINKLED : 1;
    return (1 - age) * CROPS[crop].time / (tune.grow * pace * (wet ? WATERED : 1) * sprinkled);
  }

  isGiant(i) { return this.plots[i].part >= 0; }
  center(i) {
    const { part } = this.plots[i];
    return part < 0 ? [plotX(i), plotZ(i)] : [(plotX(part) + plotX(part + 1)) / 2, (plotZ(part) + plotZ(part + ROWS)) / 2];
  }

  #join(i) {
    const { crop } = this.plots[i];
    const four = this.#squares(i).find((list) => list.every((k) => { const p = this.plots[k]; return p.crop === crop && p.part < 0 && p.over >= 1; }));
    if (!four) return false;
    const luck = Math.max(...four.map((k) => this.plots[k].luck));
    const marks = four.reduce((all, k) => { for (const bit of [1, 2, 4, 8, 16]) if (this.plots[k].marks & bit) all = addMark(all, bit); return all; }, 0);
    for (const k of four) Object.assign(this.plots[k], { part: four[0], luck, marks, wait: 0, tug: 0 });
    for (const k of four) this.bounce(k, 1);
    return true;
  }

  spare(i, waits = SPECIAL_WAIT) {
    const plot = this.plots[i];
    if (plot.crop < 0 || plot.over < 1) return false;
    return plot.wait > (plot.luck || plot.marks & RARE_MARKS || plot.part >= 0 || this.hope(i) ? waits : 3);
  }

  plain(i) {
    const plot = this.plots[i];
    return plot.crop >= 0 && plot.age >= 1 && plot.over > 0.4 && !plot.luck && !(plot.marks & RARE_MARKS) && plot.part < 0 && !this.hope(i);
  }

  tug(i) {
    const { part } = this.plots[i];
    this.bounce(part, 1);
    return ++this.plots[part].tug >= TUGS;
  }

  plant(i, crop) {
    Object.assign(this.plots[i], { crop, age: 0, wet: this.raining, luck: 0, marks: 0, size: rollSize(), left: bears(crop), over: 0, wait: 0, part: -1, tug: 0 });
  }

  water(i) { this.plots[i].wet = true; }

  item(i) {
    const { crop, luck, marks, size, over, part } = this.plots[i];
    return part < 0 ? { crop, luck, marks, size, grown: over } : { crop, luck, marks, size: 1.1, grown: 1, giant: true };
  }

  pick(i) {
    const item = this.item(i);
    const { part } = this.plots[i];
    for (const k of part < 0 ? [i] : [part, part + 1, part + ROWS, part + ROWS + 1]) {
      const plot = this.plots[k];
      Object.assign(plot, { left: plot.left - 1, luck: 0, marks: 0, wet: this.raining, over: 0, wait: 0, part: -1, tug: 0 });
      this.bounce(k, 1);
      if (plot.left > 0) {
        plot.age = 1 - CROPS[plot.crop].again / CROPS[plot.crop].time;
        plot.size = rollSize();
      } else plot.crop = -1;
    }
    return item;
  }

  skip(seconds) {
    let ripened = 0;
    for (const plot of this.plots) {
      if (plot.crop < 0) continue;
      let left = seconds;
      if (plot.age < 1) {
        const need = (1 - plot.age) * CROPS[plot.crop].time;
        plot.age = Math.min(1, plot.age + seconds / CROPS[plot.crop].time);
        if (plot.age < 1) continue;
        left -= need;
        ripened++;
        plot.luck = roll(this.game, false);
      }
      plot.over = Math.min(1, plot.over + left / swellTime(plot.crop));
    }
    return ripened;
  }

  mark(i, bit) {
    const { part, crop, age, marks } = this.plots[i];
    const next = addMark(marks, bit);
    if (crop < 0 || next === marks) return false;
    for (const k of part < 0 ? [i] : [part, part + 1, part + ROWS, part + ROWS + 1]) { this.plots[k].marks = next; this.bounce(k, 1); }
    if (age < 1) { this.plots[i].age = 1; this.plots[i].luck = roll(this.game, false); }
    return true;
  }

  #older(i, dt) {
    const plot = this.plots[i];
    const sprinkled = plotField(i) < this.game.machines.sprinkler;
    if (this.raining || sprinkled || jarred(this.game, plotField(i))) plot.wet = true;
    return plot.age + dt * tune.grow * (plot.wet ? WATERED : 1) * (sprinkled ? SPRINKLED : 1) / CROPS[plot.crop].time;
  }
  #fuller(plot, dt) { return plot.over + dt * tune.grow / swellTime(plot.crop); }

  follow(dt) {
    for (const i of this.in(null)) {
      const plot = this.plots[i];
      if (plot.crop < 0) continue;
      if (plot.age < 1) plot.age = Math.min(NEARLY, this.#older(i, dt));
      else if (plot.over < 1) plot.over = Math.min(NEARLY, this.#fuller(plot, dt));
    }
  }

  grow(dt, on) {
    for (const i of this.in(null)) {
      const plot = this.plots[i];
      if (plot.crop < 0) continue;
      if (plot.age < 1) {
        plot.age = Math.min(1, this.#older(i, dt));
        if (plot.age < 1) continue;
        plot.luck = roll(this.game, this.rainbow);
        this.bounce(i, 1);
        on.ripe(i);
        if (plot.luck) on.lucky(i, plot);
        continue;
      }
      if (plot.part < 0 && Math.random() < dt * touch(this.game, plot.luck, this.raining, this.rainbow)) {
        plot.luck++;
        this.bounce(i, 1);
        on.lucky(i, plot);
      }
      if (this.touching && Math.random() < dt * weathered() && this.mark(i, this.touching)) on.marked(i, plot);
      if (plot.over < 1) {
        plot.over = Math.min(1, this.#fuller(plot, dt));
        if (plot.over >= 1) { this.bounce(i, 0.7); on.full(i); }
      } else plot.wait += dt;
      if (plot.over >= 1 && plot.luck && plot.part < 0 && this.#join(i)) on.giant(i, plot);
    }
  }

  dig() {
    this.game.money -= bedPrice(this.game);
    this.game.beds++;
  }

  sow(i, seed) {
    const { game } = this;
    if (this.state(i) !== EMPTY || !useSeed(game, seed)) return false;
    if (isFruit(seed)) game.fruited++;
    this.plant(i, seed);
    const land = game.lands[plotField(i) - FIELDS.length];
    if (land) land.sown = true;
    return true;
  }

  resow(i) {
    const crop = usable(this.game);
    useSeed(this.game, crop);
    this.plant(i, crop);
  }

  gather(i) {
    const { game } = this;
    const item = this.pick(i);
    const { id } = CROPS[item.crop];
    if (isFruit(item.crop) && !game.grown.includes(id)) game.grown.push(id);
    game.picked++;
    const land = game.lands[plotField(i) - FIELDS.length];
    if (land) land.grown++;
    return { item, fresh: note(game, item) };
  }

  save() { return this.plots.map(({ crop, age, wet, luck, size, left, over, part, marks }) => [crop, Math.round(age * 1000) / 1000, Number(wet), luck, Math.round(size * 100) / 100, left, Math.round(over * 100) / 100, part, marks]); }
  load(list) { list.forEach(([crop, age, wet, luck, size, left, over = 0, part = -1, marks = 0], i) => { if (this.plots[i]) Object.assign(this.plots[i], { crop, age, wet: Boolean(wet), luck, size, left, over, part, marks }); }); }
}
