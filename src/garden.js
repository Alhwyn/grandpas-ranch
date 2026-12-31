import * as THREE from 'three';
import { PLOTS, FIELDS, LANDS, CLUMPS, FIELD, ROWS, plotX, plotY, plotZ, plotField, clumpAt, random } from './place.js';
import { Beds } from './rules/beds.js';
import { BEDS, CROPS, jarred, bears, look } from './economy.js';
import { items, plants, soil, weed, cropMesh, cropMaterial } from './produce.js';
import { skinMaterial } from './models.js';
import { art } from './art.js';
import { tune } from './rules/tune.js';

const WEEDS = 26;
const TUFTS = 6;
const GIANTS = { carrot: [4.6, -0.75], strawberry: [7.5, -0.15], corn: [4, -0.1], tomato: [7, -0.12], pumpkin: [3.1, -0.05], sunflower: [3.6, 0.25], watermelon: [3.2, -0.05], cloudberry: [7.5, -0.2],
  blueberry: [7.5, -0.05], lemon: [6.4, -0.1], apple: [7, -0.1], banana: [5.6, -0.05], pineapple: [4.6, -0.05], grapes: [5.4, -0.05], greengrapes: [5.4, -0.05], mango: [6, -0.1], dragonfruit: [5.6, -0.1], starfruit: [5.8, -0.1],
  raspberry: [7.5, -0.05], orange: [7.5, -0.1], pear: [5.8, -0.1], cherry: [5.6, -0.05], peach: [7.2, -0.1], kiwi: [6.8, -0.05], coconut: [5.8, -0.1], papaya: [4.8, -0.1], pomegranate: [6.6, -0.1] };
const LEVEL = ['grapes', 'greengrapes', 'kiwi'];
const SPHERE = new THREE.Sphere();
const SPARE = Array.from({ length: PLOTS * 2 }, () => new THREE.Matrix4());
const DRY = new THREE.Color('#ffffff');
const WET = new THREE.Color('#8d7468');
const DROP = [0.42, 0.6];
const TINT = new THREE.Color();
const STAGES = 5;
const spurts = (v) => { const at = Math.min(STAGES - 0.001, Math.max(0, v) * STAGES); const f = at % 1; return (Math.floor(at) + ease(0.55, 1, f)) / STAGES; };
const stretch = (v) => { const f = (Math.max(0, v) * STAGES) % 1; return v > 0 && v < 1 && f > 0.55 ? Math.sin((f - 0.55) / 0.45 * Math.PI) : 0; };
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Garden extends Beds {
  digging = { i: -1, far: 0 };
  staked = -1;
  near = 9;
  shown = 1;
  landShown = LANDS.map(() => 0);
  clumps = [];
  dug = BEDS.map(() => 0);
  #dummy = new THREE.Object3D();
  #time = 0;

  constructor(scene, game) {
    super(game);
    for (const plot of this.plots) Object.assign(plot, { pop: 0, pull: 0, hole: 0, damp: 0 });
    const leafy = cropMaterial(true);
    const firm = cropMaterial(false);
    this.kinds = CROPS.map(({ id }) => {
      const kind = { plant: plants[id].plant.map((g) => cropMesh(g, PLOTS, leafy)), giant: cropMesh(items[id], PLOTS / 4, firm), fruit: plants[id].fruit.map((g) => cropMesh(g, PLOTS, id === 'pumpkin' || id === 'watermelon' ? firm : leafy)) };
      kind.plant[0].castShadow = kind.fruit[0].castShadow = false;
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
    this.young = Object.fromEntries([['hole', firm], ['seed', firm], ['mound', firm], ['sprout', leafy], ['jar', firm]].map(([name, material]) => {
      const mesh = cropMesh(art[name], PLOTS, material);
      mesh.castShadow = name === 'sprout' || name === 'jar';
      return [name, mesh];
    }));
    scene.add(...this.beds, this.weeds, ...Object.values(this.young));
  }

  bounce(i, far) { this.plots[i].pop = far; }

  plant(i, crop) {
    super.plant(i, crop);
    Object.assign(this.plots[i], { pop: 0, hole: 0 });
  }

  water(i) {
    super.water(i);
    this.bounce(i, Math.max(this.plots[i].pop, 0.25));
  }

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
      const grown = plot.left < bears(plot.crop) ? 1 : (plot.age - 0.26) / 0.56;
      const leap = stretch(grown) * tune.bounce;
      const body = (0.24 + 0.76 * spurts(grown)) * ease(0.24, 0.34, plot.age) * (0.92 + random(i, 5) * 0.16) * (1 + 0.16 * plot.over);
      const facing = CROPS[plot.crop].id === 'sunflower' ? (random(i, 3) - 0.5) * 0.7 : LEVEL.includes(CROPS[plot.crop].id) ? (i % 2) * Math.PI : turn;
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

  #dugAt(x, z) {
    let best = 0;
    let near = Infinity;
    for (const i of BEDS) { const d = Math.hypot(plotX(i) - x, plotZ(i) - z); if (d < near) { near = d; best = i; } }
    return best === this.staked ? 1 : this.dug[best];
  }
}
