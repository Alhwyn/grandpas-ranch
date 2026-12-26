// The fields: what is planted where, how far along it is, and drawing it all.
import * as THREE from 'three';
import { PLOTS, FIELDS, LANDS, CLUMPS, FIELD, ROWS, plotX, plotY, plotZ, plotField, clumpAt, random } from './place.js';
import { BEDS, CROPS, SPRINKLED, WATERED, jarred, bears, roll, rollSize, swellTime, touch, bedPrice, addMark, weathered, look, RARE_MARKS } from './economy.js';
import { items, plants, soil, weed, cropMesh, cropMaterial } from './produce.js';
import { skinMaterial } from './models.js';
import { art } from './art.js';
import { tune } from './tuning.js';

export const EMPTY = 'empty';
export const GROWING = 'growing';
export const RIPE = 'ripe';
const WEEDS = 26; // to a wild field
const TUFTS = 6; // to a clump at a neighbor's
const SPECIAL_WAIT = 75; // seconds a picker leaves a special one for you
const TUGS = 3; // to pull up a giant
// How a giant stands: its size and how deep it sits.
const GIANTS = { carrot: [4.6, -0.75], strawberry: [7.5, -0.15], corn: [4, -0.1], tomato: [7, -0.12], pumpkin: [3.1, -0.05], sunflower: [3.6, 0.25], watermelon: [3.2, -0.05], cloudberry: [7.5, -0.2],
  blueberry: [7.5, -0.05], lemon: [6.4, -0.1], apple: [7, -0.1], banana: [5.6, -0.05], pineapple: [4.6, -0.05], grapes: [5.4, -0.05], mango: [6, -0.1], dragonfruit: [5.6, -0.1], starfruit: [5.8, -0.1],
  raspberry: [7.5, -0.05], orange: [7.5, -0.1], pear: [5.8, -0.1], cherry: [5.6, -0.05], peach: [7.2, -0.1], kiwi: [6.8, -0.05], coconut: [5.8, -0.1], papaya: [4.8, -0.1], pomegranate: [6.6, -0.1] };
const LEVEL = ['grapes', 'kiwi']; // stand in line with the rows
const SPHERE = new THREE.Sphere();
const SPARE = Array.from({ length: PLOTS * 2 }, () => new THREE.Matrix4());
const DRY = new THREE.Color('#ffffff');
const WET = new THREE.Color('#8d7468');
const DROP = [0.42, 0.6]; // when the seed falls, out of the whole of planting it
const TINT = new THREE.Color();
const STAGES = 5; // from a sprout to a full plant
// Plants grow in spurts: a rest, then a stretch. Goes from 0 to 1 as `v` does.
const spurts = (v) => { const at = Math.min(STAGES - 0.001, Math.max(0, v) * STAGES); const f = at % 1; return (Math.floor(at) + ease(0.55, 1, f)) / STAGES; };
const stretch = (v) => { const f = (Math.max(0, v) * STAGES) % 1; return v > 0 && v < 1 && f > 0.55 ? Math.sin((f - 0.55) / 0.45 * Math.PI) : 0; };
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Garden {
  // Each plot: crop (-1 for none), age from 0 to 1, water, luck, size, times left to pick.
  // Once ripe, `over` runs from 0 to 1 as it grows on to full size, and `wait` counts the seconds after that.
  // `part` is the first plot of the giant it has joined, or -1.
  plots = Array.from({ length: PLOTS }, () => ({ crop: -1, age: 0, wet: false, luck: 0, marks: 0, size: 1, left: 1, over: 0, wait: 0, part: -1, tug: 0, pop: 0, busy: null, pull: 0, hole: 0, damp: 0 }));
  raining = false;
  rainbow = false;
  touching = 0; // the mark that the weather is leaving now
  digging = { i: -1, far: 0 }; // the bed you are digging now
  staked = -1; // the bed marked out to be dug next
  near = 9; // metres from the eye within which plants are drawn in full
  shown = 1; // fields cleared, sliding up to the real number as weeds go
  landShown = LANDS.map(() => 0); // the same for each neighbor's field, from 0 to 1
  clumps = []; // weeds there that still stand, and how far each is out of the ground: [clump, far]
  dug = BEDS.map(() => 0); // how far each bed of the first field has come out of the grass
  #dummy = new THREE.Object3D();
  #time = 0;

  constructor(scene, game) {
    this.game = game;
    const leafy = cropMaterial(true);
    const firm = cropMaterial(false);
    this.kinds = CROPS.map(({ id }) => {
      const kind = { plant: plants[id].plant.map((g) => cropMesh(g, PLOTS, leafy)), giant: cropMesh(items[id], PLOTS / 4, firm), fruit: plants[id].fruit.map((g) => cropMesh(g, PLOTS, id === 'pumpkin' || id === 'watermelon' ? firm : leafy)) };
      kind.plant[0].castShadow = kind.fruit[0].castShadow = false; // the light ones cast every shadow
      scene.add(...kind.plant, ...kind.fruit, kind.giant);
      return kind;
    });
    const earth = skinMaterial();
    this.beds = [soil, art['soil-far']].map((g) => {
      const mesh = new THREE.InstancedMesh(g, earth, PLOTS);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.setColorAt(0, DRY);
      return mesh;
    });
    this.weeds = cropMesh(weed, WEEDS * FIELDS.length + LANDS.length * CLUMPS.length * TUFTS, leafy);
    // What comes before there is a plant to see: a hole, a seed on its way into it, the soil patted down, and a sprout.
    this.young = Object.fromEntries([['hole', firm], ['seed', firm], ['mound', firm], ['sprout', leafy], ['jar', firm]].map(([name, material]) => {
      const mesh = cropMesh(art[name], PLOTS, material);
      mesh.castShadow = name === 'sprout' || name === 'jar';
      return [name, mesh];
    }));
    scene.add(...this.beds, this.weeds, ...Object.values(this.young));
  }

  // The first field opens bed by bed, the others all at once.
  opened(i) { return i >= BEDS.length || this.game.fields > 1 || BEDS.indexOf(i) < this.game.beds; }
  get next() { return bedPrice(this.game) === null ? -1 : BEDS[this.game.beds]; }

  // Every plot there is, on the ranch or, with `land`, in that neighbor's field. Null gives them all.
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

  // The cleared plot closest to a point, or -1.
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

  // The closest plot a worker could deal with, that nobody else is heading for. Your own people stay on the ranch.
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

  // The other corners of every square of four that holds this plot, inside its own field.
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

  // The four plots that could still become a giant with this one, or null.
  hope(i) {
    const { crop } = this.plots[i];
    if (crop < 0 || this.plots[i].part >= 0) return null;
    return this.#squares(i).find((four) => four.every((k) => this.plots[k].crop === crop && this.plots[k].part < 0) && four.some((k) => this.plots[k].luck)) ?? null;
  }

  // Seconds until it is ripe, `pace` times as fast as usual.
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
    for (const k of four) Object.assign(this.plots[k], { part: four[0], luck, marks, wait: 0, pop: 1, tug: 0 });
    return true;
  }

  // What a picker may take: plain ones once full grown, special ones only after you had your chance.
  // Robots do not wait long, and clear everything.
  spare(i, waits = SPECIAL_WAIT) {
    const plot = this.plots[i];
    if (plot.crop < 0 || plot.over < 1) return false;
    return plot.wait > (plot.luck || plot.marks & RARE_MARKS || plot.part >= 0 || this.hope(i) ? waits : 3);
  }

  // Ripe, for a while already, and nothing special.
  plain(i) {
    const plot = this.plots[i];
    return plot.crop >= 0 && plot.age >= 1 && plot.over > 0.4 && !plot.luck && !(plot.marks & RARE_MARKS) && plot.part < 0 && !this.hope(i);
  }

  // One pull at a giant. True once it lets go.
  tug(i) {
    const plot = this.plots[this.plots[i].part];
    plot.pop = 1;
    return ++plot.tug >= TUGS;
  }

  plant(i, crop) {
    Object.assign(this.plots[i], { crop, age: 0, wet: this.raining, luck: 0, marks: 0, size: rollSize(), left: bears(crop), over: 0, wait: 0, part: -1, tug: 0, pop: 0, hole: 0 });
  }

  water(i) { this.plots[i].wet = true; this.plots[i].pop = Math.max(this.plots[i].pop, 0.25); }

  // What picking it now would give.
  item(i) {
    const { crop, luck, marks, size, over, part } = this.plots[i];
    return part < 0 ? { crop, luck, marks, size, grown: over } : { crop, luck, marks, size: 1.1, grown: 1, giant: true };
  }

  // Takes what is ripe and returns it. A giant leaves all four of its plots.
  pick(i) {
    const item = this.item(i);
    const { part } = this.plots[i];
    for (const k of part < 0 ? [i] : [part, part + 1, part + ROWS, part + ROWS + 1]) {
      const plot = this.plots[k];
      Object.assign(plot, { left: plot.left - 1, luck: 0, marks: 0, wet: this.raining, pop: 1, over: 0, wait: 0, part: -1, tug: 0 });
      if (plot.left > 0) {
        plot.age = 1 - CROPS[plot.crop].again / CROPS[plot.crop].time;
        plot.size = rollSize();
      } else plot.crop = -1;
    }
    return item;
  }

  // Lets time pass while nobody is looking. Returns how many ripened.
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

  // The weather leaves its mark on a crop, on all four plots of a giant. One still growing is ripe at once. True if it is new to it.
  mark(i, bit) {
    const { part, crop, age, marks } = this.plots[i];
    const next = addMark(marks, bit);
    if (crop < 0 || next === marks) return false;
    for (const k of part < 0 ? [i] : [part, part + 1, part + ROWS, part + ROWS + 1]) Object.assign(this.plots[k], { marks: next, pop: 1 });
    if (age < 1) { this.plots[i].age = 1; this.plots[i].luck = roll(this.game, false); }
    return true;
  }

  // `on` hears of what happens: ripe(i), lucky(i, plot), marked(i, plot), full(i), giant(i, plot).
  grow(dt, on) {
    for (const i of this.in(null)) {
      const plot = this.plots[i];
      if (plot.crop < 0) continue;
      if (plot.age < 1) {
        const sprinkled = plotField(i) < this.game.machines.sprinkler;
        if (this.raining || sprinkled || jarred(this.game, plotField(i))) plot.wet = true;
        plot.age = Math.min(1, plot.age + dt * tune.grow * (plot.wet ? WATERED : 1) * (sprinkled ? SPRINKLED : 1) / CROPS[plot.crop].time);
        if (plot.age < 1) continue;
        plot.luck = roll(this.game, this.rainbow);
        plot.pop = 1;
        on.ripe(i);
        if (plot.luck) on.lucky(i, plot);
        continue;
      }
      if (plot.part < 0 && Math.random() < dt * touch(this.game, plot.luck, this.raining, this.rainbow)) {
        plot.luck++;
        plot.pop = 1;
        on.lucky(i, plot);
      }
      if (this.touching && Math.random() < dt * weathered() && this.mark(i, this.touching)) on.marked(i, plot);
      if (plot.over < 1) {
        plot.over = Math.min(1, plot.over + dt * tune.grow / swellTime(plot.crop));
        if (plot.over >= 1) { plot.pop = 0.7; on.full(i); }
      } else plot.wait += dt;
      if (plot.over >= 1 && plot.luck && plot.part < 0 && this.#join(i)) on.giant(i, plot);
    }
  }

  // `eye` is where it is looked at from, and `frustum` what can be seen from there.
  draw(dt, eye, frustum) {
    this.#time += dt;
    this.shown += Math.max(-0.5, Math.min(dt * 0.7, this.game.fields - this.shown));
    const d = this.#dummy;
    const used = this.kinds.map(() => ({ plant: [0, 0], fruit: [0, 0], giant: 0, rest: [] }));
    const beds = [0, 0];
    const young = { hole: 0, seed: 0, mound: 0, sprout: 0, jar: 0 };
    const put = (name, x, y, z, sx, sy = sx, turn = 0) => {
      d.position.set(x, y, z);
      d.rotation.set(0, turn, 0);
      d.scale.set(sx, sy, sx);
      d.updateMatrix();
      this.young[name].setMatrixAt(young[name]++, d.matrix);
    };
    BEDS.forEach((i) => { this.dug[i] = this.opened(i) ? Math.min(1, this.dug[i] + dt * 2.2) : i === this.digging.i ? 0.45 * this.digging.far : 0; });
    this.landShown.forEach((far, i) => { this.landShown[i] = this.game.lands[i].open ? Math.min(1, far + dt * 0.7) : 0; });
    for (const i of this.in(null)) {
      if (!this.opened(i) && i !== this.digging.i) continue;
      const plot = this.plots[i];
      const x = plotX(i);
      const z = plotZ(i);
      const y = plotY(i);
      const turn = random(i, 3) * 6.28;
      const fresh = i < BEDS.length ? ease(0.1, 0.9, this.dug[i]) : plotField(i) >= FIELDS.length ? ease(0.5, 1, this.landShown[plotField(i) - FIELDS.length]) : plotField(i) < Math.floor(this.shown + 0.001) ? 1 : ease(0.5, 1, this.shown % 1);
      d.position.set(x, y, z);
      d.rotation.set(0, turn, 0);
      d.scale.setScalar(Math.max(0.001, fresh * (plot.crop < 0 ? 0.92 : 1)));
      d.updateMatrix();
      SPHERE.center.set(x, y + 0.9, z);
      SPHERE.radius = plot.part >= 0 ? 3.4 : 1.6;
      const seen = frustum.intersectsSphere(SPHERE);
      const off = Math.hypot(eye.x - x, eye.y - y, eye.z - z);
      if (seen) {
        const bed = Number(off > this.near * 0.8);
        this.beds[bed].setMatrixAt(beds[bed], d.matrix);
        this.beds[bed].setColorAt(beds[bed]++, TINT.lerpColors(DRY, WET, plot.damp));
      }
      plot.damp += ((plot.wet && plot.crop >= 0 ? 1 : 0) - plot.damp) * Math.min(1, dt * 2.5);
      if (seen) {
        // Up to the moment it is planted `hole` says how far that has got, then the plant's own age takes over.
        const { hole } = plot;
        const sown = plot.crop >= 0 && (plot.left === bears(plot.crop) || plot.age < 0.1);
        if (plot.crop < 0 && hole > 0.03) {
          const open = ease(0.06, 0.4, hole) * (1 - ease(0.68, 0.86, hole));
          if (open > 0.02) put('hole', x, y + 0.185, z, open, open, turn);
          if (hole > DROP[0] - 0.06 && hole < 0.75) { const fall = Math.min(1, Math.max(0, (hole - DROP[0]) / (DROP[1] - DROP[0]))); put('seed', x, y + 0.72 - 0.50 * fall * fall, z, 1.25, 1.25, turn + fall * 5); }
        }
        const heap = plot.crop < 0 ? ease(0.62, 0.9, hole) : sown ? 1 - ease(0.06, 0.34, plot.age) : 0;
        if (heap > 0.02) put('mound', x, y + 0.155, z, 0.5 + 0.5 * heap, heap * (1 + (plot.crop < 0 ? 0.35 * Math.abs(Math.sin(hole * 28)) * (1 - ease(0.9, 1, hole)) : 0)), turn);
        const shoot = sown && plot.part < 0 ? ease(0.05, 0.15, plot.age) * (1 - ease(0.26, 0.36, plot.age)) : 0;
        if (shoot > 0.02) { const up = 0.55 + 0.75 * ease(0.08, 0.3, plot.age); put('sprout', x, y + 0.19, z, up * shoot * 1.25, up * shoot * (1.25 + 0.2 * Math.sin(plot.age * 60) * (1 - ease(0.1, 0.2, plot.age))), turn); }
        if (jarred(this.game, plotField(i)) && fresh > 0.9) put('jar', x + 0.56, 0.05, z + 0.52, 1);
      }
      plot.hole = Math.max(0, plot.hole - dt * 0.7);
      plot.pop = Math.max(0, plot.pop - dt * 2.4);
      if (plot.crop < 0) continue;
      const kind = this.kinds[plot.crop];
      const n = used[plot.crop];
      const spring = 1 + Math.sin(plot.pop * 11) * plot.pop * 0.28 * tune.bounce;
      if (plot.part >= 0) {
        if (plot.part !== i) continue;
        const { id } = CROPS[plot.crop];
        const [size, deep] = GIANTS[id];
        const [gx, gz] = this.center(i);
        const shake = Math.sin(plot.pop * 40) * plot.pop * 0.07 * tune.bounce;
        d.position.set(gx, y + deep + plot.tug * 0.16, gz);
        d.rotation.set(id === 'sunflower' ? 0.9 : shake, id === 'sunflower' ? 0 : turn, id === 'carrot' ? 0.16 + shake : shake);
        d.scale.set(size / Math.sqrt(spring), size * spring, size / Math.sqrt(spring)).multiplyScalar(1 + Math.sin(this.#time * 2 + i) * 0.012);
        d.updateMatrix();
        kind.giant.setLuck(n.giant, look(plot));
        kind.giant.setMatrixAt(n.giant++, d.matrix);
        continue;
      }
      const big = (1 + (plot.size - 1) * 0.55) * (1 + 0.62 * plot.over);
      const grown = plot.left < bears(plot.crop) ? 1 : (plot.age - 0.26) / 0.56; // one that bears again keeps its leaves
      const leap = stretch(grown) * tune.bounce;
      const body = (0.24 + 0.76 * spurts(grown)) * ease(0.24, 0.34, plot.age) * (0.92 + random(i, 5) * 0.16) * (1 + 0.16 * plot.over);
      const facing = CROPS[plot.crop].id === 'sunflower' ? (random(i, 3) - 0.5) * 0.7 : LEVEL.includes(CROPS[plot.crop].id) ? (i % 2) * Math.PI : turn;
      // A hand is at it: it shakes, and gives a little.
      const heave = plot.pull * plot.pull;
      const shiver = Math.sin(this.#time * 38) * Math.sin(this.#time * 9) * plot.pull * 0.10;
      plot.pull = Math.max(0, plot.pull - dt * 3.5);
      d.position.set(x, y + 0.09 + heave * 0.17, z);
      d.rotation.set(shiver, facing, shiver * 0.8 + plot.pull * 0.05);
      if (body < 0.02) continue;
      d.scale.set(body / Math.sqrt(spring) * (1 - leap * 0.05), body * spring * (1 + leap * 0.13), body / Math.sqrt(spring) * (1 - leap * 0.05));
      d.updateMatrix();
      const far = Number(off > this.near);
      if (seen) {
        kind.plant[far].setLuck(n.plant[far], 0);
        kind.plant[far].setMatrixAt(n.plant[far]++, d.matrix);
      }
      // Near ones, and ones out of sight but not far off, still cast a shadow.
      const shade = (seen && far) || off > 45 ? null : { plant: SPARE[i * 2].copy(d.matrix), fruit: null };
      if (shade) n.rest.push(shade);
      const fruit = ease(0.62, 0.94, plot.age);
      if (fruit < 0.02) continue;
      const ripe = plot.age >= 1;
      const breathe = ripe ? 1 + Math.sin(this.#time * 3.2 + i) * 0.025 : 1;
      const tall = plants[CROPS[plot.crop].id].tall > 0.6;
      const s = (tall ? body : 1) * fruit * breathe * (tall ? 1 + (big - 1) * 0.5 : big);
      d.scale.set(s, s * spring, s);
      if (!tall) d.position.y = y + 0.09 + heave * 0.17 + (ripe && plot.luck ? Math.abs(Math.sin(this.#time * 2 + i)) * 0.05 : 0);
      d.updateMatrix();
      if (shade) shade.fruit = SPARE[i * 2 + 1].copy(d.matrix);
      if (!seen) continue;
      kind.fruit[far].setLuck(n.fruit[far], ripe ? look(plot) : -(1 - ease(0.78, 1, plot.age)));
      kind.fruit[far].setMatrixAt(n.fruit[far]++, d.matrix);
    }
    this.beds.forEach((mesh, k) => { mesh.count = beds[k]; mesh.visible = beds[k] > 0; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; });
    this.kinds.forEach((kind, k) => {
      const { plant, fruit, giant, rest } = used[k];
      for (const part of ['plant', 'fruit']) {
        const shown = used[k][part][1];
        let all = shown;
        for (const shade of rest) if (shade[part]) kind[part][1].setMatrixAt(all++, shade[part]);
        kind[part][0].done(part === 'plant' ? plant[0] : fruit[0]);
        kind[part][1].done(shown, all);
      }
      kind.giant.done(giant);
    });

    for (const [name, mesh] of Object.entries(this.young)) mesh.done(young[name]);

    let wild = 0;
    FIELDS.forEach(([fx, fz], f) => {
      const clear = f ? 1 - ease(0, 0.75, this.shown - f) : Number(this.next >= 0);
      if (clear <= 0) return;
      for (let i = 0; i < WEEDS; i++) {
        const n = f * 100 + i;
        d.position.set(fx + (random(n, 21) - 0.5) * FIELD * 1.9, -0.02, fz + (random(n, 22) - 0.5) * FIELD * 1.9);
        const left = f ? clear : 1 - this.#dugAt(d.position.x, d.position.z);
        if (left <= 0.01) continue;
        d.rotation.set(0, random(n, 23) * 6, 0);
        d.scale.setScalar(left * (0.75 + random(n, 24) * 0.6));
        d.updateMatrix();
        this.weeds.setMatrixAt(wild++, d.matrix);
      }
    });
    for (const [n, far] of this.clumps) {
      const [cx, cz] = clumpAt(n);
      const y = plotY((FIELDS.length + Math.floor(n / CLUMPS.length)) * ROWS * ROWS);
      const shiver = Math.sin(this.#time * 38) * Math.sin(this.#time * 9) * far * 0.12;
      for (let i = 0; i < TUFTS; i++) {
        const a = i / TUFTS * 6.28 + n;
        const out = i ? 0.34 : 0;
        d.position.set(cx + Math.cos(a) * out, y - 0.02 + far * far * 0.28, cz + Math.sin(a) * out);
        d.rotation.set(Math.sin(a) * out + shiver, a * 3, -Math.cos(a) * out + shiver);
        d.scale.setScalar(0.8 + random(n * 10 + i, 31) * 0.5);
        d.updateMatrix();
        this.weeds.setMatrixAt(wild++, d.matrix);
      }
    }
    this.weeds.done(wild);
  }

  // How far the nearest bed of the first field is dug.
  #dugAt(x, z) {
    let best = 0;
    let near = Infinity;
    for (const i of BEDS) { const d = Math.hypot(plotX(i) - x, plotZ(i) - z); if (d < near) { near = d; best = i; } }
    return best === this.staked ? 1 : this.dug[best];
  }

  save() { return this.plots.map(({ crop, age, wet, luck, size, left, over, part, marks }) => [crop, Math.round(age * 1000) / 1000, Number(wet), luck, Math.round(size * 100) / 100, left, Math.round(over * 100) / 100, part, marks]); }
  load(list) { list.forEach(([crop, age, wet, luck, size, left, over = 0, part = -1, marks = 0], i) => { if (this.plots[i]) Object.assign(this.plots[i], { crop, age, wet: Boolean(wet), luck, size, left, over, part, marks }); }); }
}
