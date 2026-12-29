import { MARKS, WEATHER, has } from '../economy.js';
import { FIELDS, FIELD, HILL, plotX, plotZ } from '../place.js';

export const FALL = 1.1;
const any = (list) => list[Math.floor(Math.random() * list.length)];

export class Sky {
  kind = 'sun';
  left = 140;
  led = false;
  #next = 0;
  #falling = [];

  constructor(game, garden, on) { Object.assign(this, { game, garden, on }); }

  bolt() {}
  star() {}

  set(kind, left) { this.kind = kind; this.left = left; this.#next = 2.5; }

  #turn() {
    const { game } = this;
    if (this.kind === 'rain' || this.kind === 'storm') { this.set('bow', WEATHER.bow.time); this.on.change('bow'); return; }
    if (this.kind !== 'sun') { this.set('sun', (80 + Math.random() * 60) * (has(game, 'gale') ? 0.4 : 1)); return; }
    const kinds = ['rain', 'snow', 'storm', 'stars'];
    const fresh = kinds.find((kind) => !game.skies.includes(kind));
    const pool = kinds.flatMap((kind) => (kind === game.skies.at(-1) ? [] : Array(WEATHER[kind].often).fill(kind)));
    const kind = fresh ?? any(pool);
    game.skies = [...game.skies.filter((k) => k !== kind), kind];
    this.set(kind, WEATHER[kind].time);
    this.on.change(kind);
  }

  update(dt, away) {
    if (!this.led) {
      this.left -= dt;
      if (this.left <= 0) { if (away) this.set('sun', 100); else this.#turn(); }
    }
    const { garden, kind } = this;
    garden.raining = kind === 'rain' || kind === 'storm';
    garden.rainbow = kind === 'bow';
    garden.touching = { rain: 1, storm: 1, snow: 2 }[kind] ?? 0;
    if (!this.led && (kind === 'storm' || kind === 'stars')) {
      this.#next -= dt;
      if (this.#next <= 0 && this.left > 1.5) {
        if (kind === 'storm') { this.#next = 3 + Math.random() * 2.5; this.strike(); } else { this.#next = 2.2 + Math.random() * 2; this.fall(); }
      }
    }
    for (const one of this.#falling) one.time += dt;
    while (this.#falling[0]?.time >= FALL) {
      const { i, x, z } = this.#falling.shift();
      if (i >= 0 && this.garden.plots[i].crop >= 0) this.mark(i, MARKS.starlit.bit);
      this.on.landed(x, z);
    }
  }

  #target() {
    const planted = [];
    for (const i of this.garden.in()) if (this.garden.plots[i].crop >= 0) planted.push(i);
    return planted.length && Math.random() < 0.8 ? any(planted) : -1;
  }

  #place(i) {
    if (i >= 0) return [plotX(i), 0.7, plotZ(i)];
    const [x, z] = any([...FIELDS.slice(this.game.fields), [HILL.x + 14, HILL.z + 22], [-16, -14]]);
    return [x + (Math.random() - 0.5) * FIELD * 2, 0, z + (Math.random() - 0.5) * FIELD * 2];
  }

  mark(i, mark) {
    const before = this.garden.plots[i].marks;
    if (this.garden.mark(i, mark)) this.on.marked(i, mark, before);
  }

  strike(i = this.#target(), [x, y, z] = this.#place(i)) {
    this.bolt(x, y, z);
    if (i >= 0 && !this.led) this.mark(i, MARKS.shocked.bit);
    this.on.struck(x, z, y);
  }

  fall(i = this.#target(), [x, y, z] = this.#place(i)) {
    this.star(x, y, z);
    this.#falling.push({ i: this.led ? -1 : i, x, z, time: 0 });
    this.on.falling(x, z, y);
  }
}
