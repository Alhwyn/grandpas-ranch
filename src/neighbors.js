// The five neighbors at home. Once grandpa's magic has woken a farm you can help out there: bring what they ask for,
// clear the weeds together, and the field is yours to plant too. From then on they look after it.
import { FARMS, LANDS, FIELD, CLUMPS, clumpAt, plotX, plotZ, height } from './place.js';
import { CROPS, favorOf } from './economy.js';
import { Person, basketShape } from './ranch.js';
import { join, mesh } from './models.js';
import { walk, TASK, DEED } from './people.js';
import { EMPTY, GROWING, RIPE } from './garden.js';

const FULL = 10; // crops they carry at once
const WAIT = 14; // seconds they leave a full-grown crop for you
const PULL = 2.6; // seconds they need for one clump

const SAYS = {
  Nora: {
    ask: 'You woke my farm! But look at this field. Nothing but weeds. Would you give me a hand?',
    clear: 'Hold on tight and pull. I will take the other end.',
    open: 'Look at that soil! It is yours to plant too. I will water it, and bring the crops to your stand.',
    chat: ['Your grandpa once fixed my roof in the rain. He said he liked rain.', 'I water, you plant. That is the deal.', 'The first strawberry always goes to the birds. The second one is mine.'],
  },
  Kofi: {
    ask: 'I have not had a proper meal since the dry year. Bring me CROPS, and I will find my gloves.',
    clear: 'Now that is what I call breakfast! Right. Weeds.',
    open: 'My land is your land. Plant what you like, I will keep an eye on it.',
    chat: ['The corn was taller than me once. I was shorter then.', 'I sold a hat to a scarecrow. He never paid.', 'Quiet, is it not? I missed this kind of quiet.'],
  },
  Edith: {
    ask: 'Soup first, dear, then weeds. I need CROPS for the pot.',
    clear: 'The soup is on. Now, let us see about these weeds.',
    open: 'There. Good as it ever was. Plant away, dear, I will do the watering.',
    chat: ['Your grandpa had two bowls. Always two.', 'Soup is only a garden that gave up.', 'I talk to the pumpkins. They are good listeners.'],
  },
  Omar: {
    ask: 'My goats ate the fence, the gate and the calendar. CROPS would calm them down.',
    clear: 'Peace at last. Quick, before they finish chewing!',
    open: 'A clean field! Do not tell the goats. Plant what you want, I will guard it.',
    chat: ['What day is it? They ate the calendar.', 'I have nine goats. I bought two.', 'The gate was delicious, apparently.'],
  },
  Pearl: {
    ask: 'You paid it? All of it? Then we are having a feast. Bring me CROPS and I will set the table.',
    clear: 'Oh, they are lovely. Come, one last field to clear.',
    open: 'I never thought I would see this field again. It is yours as much as mine.',
    chat: ['I can see your balloon from my kitchen.', 'Your grandpa would have danced. Badly.', 'Every one of us still has his letter.'],
  },
};

export class Neighbors {
  all = [];
  crates = [];
  tugs = Array(FARMS.length * CLUMPS.length).fill(0); // how far each clump of weeds is out of the ground

  // `on` carries out the farm work, like that of a helper, and hears: speak(person, text), pulled(clump), opened(land).
  constructor(scene, game, garden, on) { Object.assign(this, { scene, game, garden, on }); }

  // Everyone whose farm is awake.
  sync() {
    for (let i = 0; i < this.game.debt.won; i++) {
      if (this.all[i]) continue;
      const { who, name, x } = FARMS[i];
      const [lx, lz] = LANDS[i];
      const person = new Person(who);
      const toward = Math.sign(3 - x);
      Object.assign(person, { job: 'neighbor', name, land: i, load: [], target: -1, rest: 0, line: 0, home: [lx + toward * (FIELD + 1.6), lz - 2.2] });
      person.position.set(person.home[0], height(...person.home), person.home[1]);
      person.rotation.y = Math.atan2(3 - lx, -5 - lz);
      this.all[i] = person;
      // Where the crops for your stand are put down.
      const crate = mesh(join(basketShape().scale(1.7, 1.7, 1.7).translate(0, 0.17, 0), basketShape().scale(1.45, 1.45, 1.45).translate(0.72, 0.145, 0.3)));
      const [cx, cz] = [lx + toward * (FIELD + 1.3), lz + 1.4];
      crate.position.set(cx, height(cx, cz), cz);
      this.crates[i] = crate;
      this.scene.add(person, crate);
    }
  }

  clear() {
    for (const thing of [...this.all, ...this.crates]) if (thing) this.scene.remove(thing);
    this.all.length = this.crates.length = 0;
    this.tugs.fill(0);
  }

  near({ x, z }) { return this.all.find((p) => Math.hypot(p.position.x - x, p.position.z - z) < 2.6); }
  // The basket by a field you share, if you stand at it.
  crate({ x, z }) { const i = this.crates.findIndex((c, k) => this.game.lands[k].open && Math.hypot(c.position.x - x, c.position.z - z) < 2.3); return i < 0 ? null : this.all[i]; }

  // Weeds still standing at farm `i`.
  left(i) { return CLUMPS.map((_, k) => i * CLUMPS.length + k).filter((n) => !(this.game.lands[i].pulled >> (n % CLUMPS.length) & 1)); }
  // Whether you two are at the weeds.
  weeding(i) { const land = this.game.lands[i]; return Boolean(this.all[i]) && land.met && land.gave && !land.open; }
  // The clump closest to a point, or -1.
  clump(x, z, reach) {
    let best = -1;
    let near = reach;
    for (const p of this.all) {
      if (!this.weeding(p.land)) continue;
      for (const n of this.left(p.land)) { const [cx, cz] = clumpAt(n); const d = Math.hypot(cx - x, cz - z); if (d < near) { near = d; best = n; } }
    }
    return best;
  }
  pull(n) {
    const i = Math.floor(n / CLUMPS.length);
    const land = this.game.lands[i];
    land.pulled |= 1 << n % CLUMPS.length;
    this.tugs[n] = 0;
    this.on.pulled(n);
    if (this.left(i).length) return;
    land.open = true;
    const person = this.all[i];
    this.#drop(person);
    person.cheer = 2.2;
    this.on.speak(person, SAYS[person.name].open);
    this.on.opened(i);
  }

  favor(person) { return favorOf(this.game, person.land); }
  // Says hello, takes what was asked for, or passes the time. `take(crop, many)` hands over what you have of it and says how many that was.
  talk(person, take) {
    const land = this.game.lands[person.land];
    const says = SAYS[person.name];
    const favor = this.favor(person);
    const ask = () => this.on.speak(person, says.ask.replace('CROPS', favor ? `${favor.many} ${CROPS[favor.crop].many}` : ''));
    if (!land.met) {
      land.met = true;
      land.crop = this.game.plain;
      if (!favor) land.gave = true;
      person.hello = 1.4;
      ask();
    } else if (favor) {
      const got = take(favor.crop, favor.many);
      land.given += got;
      if (got === favor.many) { land.gave = true; person.cheer = 1.6; this.on.speak(person, says.clear); } else if (got) { person.reach = 1; this.on.speak(person, `Thank you! ${favor.many - got} more would do it.`); } else ask();
    } else if (!land.open) this.on.speak(person, says.clear);
    else { this.on.speak(person, says.chat[person.line++ % says.chat.length]); person.hello = 0.8; }
  }

  update(dt, player, held) {
    this.sync();
    for (const p of this.all) {
      const land = this.game.lands[p.land];
      const far = Math.hypot(p.position.x - player.x, p.position.z - player.z);
      p.rest -= dt;
      p.wave = 0;
      if (p.cheer || p.hello) p.animate(dt, 0);
      else if (land.open && land.sown) this.#tend(p, dt);
      else if (this.weeding(p.land) && (far < 22 || this.left(p.land).length === 1)) this.#weed(p, dt, held);
      else {
        p.doing = null;
        if (walk(p, ...p.home, 2.2, dt)) p.face(player.x - p.position.x, player.z - p.position.z, dt);
        p.wave = !land.met && far > 3.5 && far < 40 ? 1 : 0;
      }
    }
  }

  // Goes from clump to clump, and leaves yours to you.
  #weed(p, dt, held) {
    if (p.target < 0 || p.target === held || !this.left(p.land).includes(p.target)) {
      if (p.target >= 0) this.tugs[p.target] = p.target === held ? this.tugs[p.target] : 0;
      p.doing = null;
      const free = this.left(p.land).filter((n) => n !== held);
      const from = (n) => { const [x, z] = clumpAt(n); return Math.hypot(x - p.position.x, z - p.position.z); };
      p.target = free.sort((a, b) => from(a) - from(b))[0] ?? -1;
    }
    if (p.target < 0) { walk(p, p.position.x, p.position.z, 1, dt); return; }
    if (!this.#reach(p, ...clumpAt(p.target), dt)) return;
    if (p.rest > 0) { p.animate(dt, 0); return; }
    if (!p.doing) { p.doing = 'picker'; p.done = 0; this.on.starts(p); }
    p.done = Math.min(1, p.done + dt / PULL);
    this.tugs[p.target] = p.done;
    p.animate(dt, 0);
    if (p.done < 1) return;
    const n = p.target;
    p.target = -1;
    p.doing = null;
    p.rest = 1.6;
    this.on.ends(p);
    this.pull(n);
  }

  // Up to arm's length of a spot. True once there.
  #reach(p, x, z, dt) {
    const dx = p.position.x - x || 0.01;
    const dz = p.position.z - z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 0.8) { p.doing = null; walk(p, x + dx / d * 0.68, z + dz / d * 0.68, 2.6, dt); return false; }
    p.face(-dx, -dz, dt);
    p.position.y = height(p.position.x, p.position.z);
    return true;
  }

  // Waters at once, and picks and plants again whatever you leave.
  #tend(p, dt) {
    const { garden } = this;
    const job = (i, plot) => {
      const state = garden.state(i);
      if (state === GROWING) return plot.wet ? null : 'waterer';
      if (state === EMPTY) return this.on.canPlant() ? 'planter' : null;
      return state === RIPE && garden.spare(i) && plot.wait > WAIT && p.load.length < FULL ? 'picker' : null;
    };
    if (p.target >= 0 && !job(p.target, garden.plots[p.target])) this.#drop(p);
    if (p.target < 0 && p.rest <= 0) {
      p.target = garden.find(p.position.x, p.position.z, job, p.land);
      if (p.target >= 0) garden.plots[p.target].busy = p; else p.rest = 0.5;
    }
    if (p.target < 0) {
      p.doing = null;
      if (p.load.length) {
        const { x, z } = this.crates[p.land].position;
        if (walk(p, x + (x > FARMS[p.land].x ? -0.9 : 0.9), z, 2.8, dt)) { this.on.unload(p); p.load = []; p.reach = 1; p.rest = 0.8; }
      } else walk(p, ...p.home, 2, dt);
      return;
    }
    const i = p.target;
    if (!this.#reach(p, plotX(i), plotZ(i), dt)) return;
    if (!p.doing) { p.doing = job(i, garden.plots[i]); p.done = 0; this.on.starts(p); }
    p.done = Math.min(1, p.done + dt / (TASK[p.doing] * 1.25));
    p.animate(dt, 0);
    if (p.doing === 'waterer') this.on.pouring(i, p); else if (p.doing === 'picker') garden.plots[i].pull = p.done; else garden.plots[i].hole = p.done;
    if (p.done < 1) return;
    this.on.ends(p);
    this.on[DEED[p.doing]](i, p);
    this.#drop(p);
  }

  #drop(p) {
    if (p.target >= 0 && this.garden.plots[p.target]?.busy === p) this.garden.plots[p.target].busy = null;
    p.target = -1;
    p.doing = null;
  }
}
