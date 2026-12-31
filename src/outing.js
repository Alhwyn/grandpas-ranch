import { ACRES, awake, opened } from './acres.js';
import { Acres, DONE, cropOf, loadOf, outside, seedsFor, toolOf, working, worthOf } from './rules/acres.js';
import { Menu } from './menu.js';

const NEAR = 1.2;
const TELL = 0.25;
const DOUBT = 2;
const HINT = 9;
const DOES = { plow: 'Harvest and plow', pick: 'Start picking', cut: 'Cut it down', load: 'Start the train', float: 'Let the water in' };
const AFTER = { pick: 'These vines are done. Now set young ones in the rows.', cut: 'Sow right into the stubble.', float: 'The water drains, and the mud is ready for seed.' };
const many = (id) => { const { many: word } = cropOf(id); return word[0].toUpperCase() + word.slice(1); };
const make = (tag, more, ...inside) => { const one = Object.assign(document.createElement(tag), more); one.append(...inside); return one; };

export class Outing {
  i = -1;
  on = false;
  #view = null;
  #coming = null;
  #mark = null;
  #path = [];
  #since = 0;
  #doubt = 0;
  #signed = 0;
  #next = null;
  #hint = 0;
  #shown = '';
  #last = 0;
  #ripe = {};
  #paid = null;
  #clock = null;
  #took = '';
  #golden = 0;

  constructor(tools) {
    Object.assign(this, tools);
    this.acres = new Acres(this.game, () => this.game.turf, { turned: (i) => this.turned(i), owns: () => !this.farm.on, struck: (i, gold, sum) => this.#struck(i, gold, sum) });
    this.root = document.querySelector('#acre');
    this.map = new Menu(document.querySelector('#farms'));
    this.store = new Menu(document.querySelector('#loads'));
    const press = (id, then) => document.querySelector(id).addEventListener('click', (e) => { e.currentTarget.blur(); then(); });
    press('#acre-home', () => this.home());
    press('#acre-map', () => this.openMap());
    press('#acre-shop', () => this.openStore());
    press('#acre-eye', () => this.#turnCamera());
    press('#acre-sign button', () => this.#next?.());
    for (const { root } of [this.map, this.store]) root.querySelector('.close').addEventListener('click', () => this.play());
    addEventListener('resize', () => { if (this.on) this.#view.size(); });
  }

  #part(selector) { return this.root.querySelector(selector); }
  get acre() { return this.game.acres[this.i]; }
  get #slot() { return [this.me() ?? '', ...this.friends().map(({ id }) => id)].sort().indexOf(this.me() ?? ''); }

  load() {
    return this.#coming ??= Promise.all([import('./longfield.js'), import('./art.js').then(({ fetchMachines }) => fetchMachines())])
      .then(([{ openLongField }]) => openLongField({ canvas: this.#part('canvas'), sound: this.sound, small: this.small, tag: this.tag, cheered: (many) => this.#pop(many > 1 ? `${many} rows in a row!` : 'Full row!', true), revived: () => this.#again() }))
      .then((view) => { this.#view = view; if (this.map.open) this.#fillMap(); return view; })
      .catch((error) => { this.#coming = null; throw error; });
  }

  openMap() {
    this.stop();
    this.#fillMap();
    this.map.show();
    this.load().catch(() => {});
  }

  #fillMap() {
    const { game, map, cash } = this;
    map.root.querySelector('.money b').textContent = cash(game.money);
    map.root.querySelector('.close').textContent = this.on ? 'Back to the field' : 'Back to the ranch';
    map.root.querySelector('.cards').replaceChildren(...ACRES.map((farm, i) => {
      const acre = game.acres[i];
      const mine = opened(game, i);
      const up = awake(game, i);
      const picture = make('img', { alt: '', src: this.#view?.portraits[farm.uses] ?? this.pictures[farm.crop] ?? this.pictures.tractor });
      const state = !mine ? farm.about : { stand: `${many(acre.crop)} are ready.`, bare: farm.sows ? 'The rows wait for young vines.' : 'The soil waits for seed.', sow: farm.sows ? 'Half planted.' : 'Half sown.', grow: `${many(acre.crop)} are growing.`, done: 'In full bloom.' }[acre.phase].replace(/^(Corn|Wheat) are/, '$1 is');
      const here = this.on && i === this.i;
      const button = make('button', { className: `item${mine || (up && game.money >= farm.price) ? ' primary' : ''}` });
      if (here) button.textContent = 'You are here';
      else if (mine) button.textContent = 'Drive there';
      else if (!up) button.textContent = i === ACRES.length - 1 ? 'After the bill is paid' : 'Still asleep';
      else button.textContent = farm.price ? `Unlock for $${this.short(farm.price)}` : 'Climb in';
      button.disabled = here || !(mine || (up && game.money >= farm.price));
      button.addEventListener('click', () => (mine ? this.go(i) : this.#unlock(i)));
      return make('div', { className: `farm${up || mine ? '' : ' shut'}` }, picture, make('small', { textContent: i ? `${farm.name}'s field` : 'Grandpa\'s long field' }), make('strong', { textContent: farm.machine }), make('p', { textContent: state }), button);
    }));
    map.refocus();
  }

  #unlock(i) {
    if (this.farm.on) { this.farm.ask('acre', [], { what: i }); this.wanted = i; return; }
    if (!this.acres.open(i)) return;
    this.sound.bought();
    this.go(i);
    this.save();
  }
  farmed(i, own) {
    if (own && this.wanted === i) { this.wanted = null; this.sound.bought(); this.go(i); } else if (this.map.open) this.#fillMap();
  }

  openStore() {
    this.stop();
    this.#fillStore();
    this.store.show();
  }
  #fillStore() {
    const { game, store, i, acre, cash } = this;
    const { sows, times = 1 } = ACRES[i];
    const ready = acre.phase === 'bare';
    store.root.querySelector('.money b').textContent = cash(game.money);
    store.root.querySelector('h1').textContent = sows ? 'Young vines' : 'Seed by the load';
    store.root.querySelector('.text').textContent = ready ? (sows ? 'One load fills the planter and sets the whole vineyard.' : 'One load fills the seeder and sows the whole field.')
      : acre.phase !== 'stand' ? (sows ? 'These rows are already planted.' : 'This field is already sown.')
      : sows ? 'Pick the whole vineyard first. Then one load of young vines fills all the rows.' : 'Clear the whole field first. Then one load of seed sows all of it.';
    store.root.querySelector('.cards').replaceChildren(...[...seedsFor(game, i)].sort((a, b) => Number(b === 'wheat') - Number(a === 'wheat') || loadOf(a, i) - loadOf(b, i)).map((id) => {
      const load = loadOf(id, i);
      const lacks = load - game.money;
      const pays = worthOf({ crop: id }, i) * times;
      const button = make('button', { className: 'item offer', disabled: !ready || lacks > 0 },
        make('img', { alt: '', src: this.#view?.portraits[id] ?? this.pictures[id] }),
        make('strong', { textContent: cropOf(id).name }),
        make('small', { textContent: `${times > 1 ? 'Five pickings pay' : 'The harvest pays'} ${cash(pays)}` }),
        make('em', { textContent: ready && lacks > 0 ? `${cash(lacks)} short` : load ? cash(load) : 'Free' }));
      button.classList.toggle('poor', button.disabled);
      button.addEventListener('click', () => this.#buy(id));
      return button;
    }));
    store.refocus();
  }
  #buy(id) {
    if (this.farm.on) { this.farm.ask('load', [], { what: id }); this.play(); return; }
    if (!this.acres.buy(this.i, id)) return;
    this.play();
    this.save();
  }

  async go(i) {
    if (this.leaving) return;
    this.leaving = true;
    const wash = document.querySelector('#wash');
    wash.classList.add('on');
    const rest = new Promise((done) => { setTimeout(done, 700); });
    try { await this.load(); } catch (error) {
      console.warn('The long field could not be opened', error);
      this.leaving = false;
      wash.classList.remove('on');
      this.say('The long field didn\'t load. Try again in a moment');
      this.play();
      return;
    }
    await rest;
    this.leaving = false;
    wash.classList.remove('on');
    if (!opened(this.game, i) || !this.free()) { if (this.map.open) this.play(); return; }
    this.#enter(i);
    this.play();
  }

  #enter(i) {
    const first = !this.on;
    this.on = true;
    this.i = i;
    if (first) this.left();
    this.root.hidden = false;
    this.#view.size();
    const { acre } = this;
    this.#path = [];
    this.#mark = null;
    this.#since = 0;
    if (this.farm.on) this.farm.ask('out', [], { what: i });
    const grown = this.#ripe[i] ? Math.max(0, (this.#ripe[i] - performance.now()) / 1000) : 30;
    const { cells } = this.acres.cells(i);
    this.#view.show(i, acre, cells, this.farm.on ? grown : this.game.turf.left[i], !acre.picks);
    this.#hint = HINT;
    this.#took = '';
    this.#golden = 0;
    this.#clock = acre.phase === 'stand' && !this.acres.share(i) ? 0 : null;
    this.#sign(null);
    const met = `acre${i}`;
    if (working(acre.phase)) {
      const fresh = !this.game.told[met];
      this.#view.begin(this.#slot, fresh);
      if (fresh) {
        this.game.told[met] = 1;
        this.#sign([i ? ACRES[i].name : 'Grandpa\'s long field', ACRES[i].note, 'Climb in', () => { this.#view.state.note = false; this.#sign(null); }]);
      }
    } else this.#tellPhase(0.8);
    this.#label();
  }

  #tellPhase(wait) {
    const { acre, i } = this;
    const { did, verb } = ACRES[i];
    const crop = many(acre.crop);
    const corn = acre.crop === 'corn' || acre.crop === 'wheat';
    if (acre.phase === 'bare') this.#sign([`Field ${did}`, `${crop} sold for ${this.cash(this.sold ?? worthOf(acre, i))}. ${AFTER[verb] ?? 'Now the soil needs seed.'}${this.#took}`, ACRES[i].sows ? 'Buy young vines' : 'Buy a load of seed', () => this.openStore()], wait);
    else if (acre.phase === 'done') this.#sign(['The valley is gold', `Every farm can see it from the road.${this.#took}`, 'Fly again', () => { if (this.farm.on) this.farm.ask('again'); else this.acres.again(i); this.#start(); }], wait);
    else if (acre.phase === 'stand') {
      const text = verb === 'bloom' ? 'The soil is ready for another flight.' : verb === 'pick' ? 'Drive over the rows and shake them loose.' : verb === 'float' ? 'Flood the field and float them.' : `Harvest ${corn ? 'it' : 'them'} and sell the lot.`;
      this.#sign([verb === 'bloom' ? 'Ready to fly' : `${crop} ${corn ? 'is' : 'are'} ripe`, text, DOES[verb] ?? 'Take off', () => this.#start()], wait);
    }
  }
  #start() {
    this.#sign(null);
    if (!working(this.acre.phase) || this.#view.state.moving) return;
    this.#view.begin(this.#slot);
    this.#mark = null;
  }

  #sign(what, wait = 0) {
    const root = this.#part('#acre-sign');
    clearTimeout(this.#signed);
    root.hidden = true;
    this.#next = null;
    if (!what) return;
    const [title, text, press, then] = what;
    this.#signed = setTimeout(() => {
      root.querySelector('h1').textContent = title;
      root.querySelector('p').textContent = text;
      root.querySelector('button').textContent = press;
      this.#next = then;
      root.hidden = false;
    }, wait * 1000);
  }

  turned(i) {
    const acre = this.game.acres[i];
    this.acres.wipe(i);
    if (acre.phase === 'grow') this.#ripe[i] = performance.now() + 30000;
    if (this.store.open && i === this.i) this.#fillStore();
    if (this.map.open) this.#fillMap();
    if (!this.on || i !== this.i) return;
    const { state } = this.#view;
    const was = state.phase;
    if (was === 'stand') { this.sold = this.was + this.#golden; this.#timed(); }
    if (acre.phase === 'stand') this.#clock = this.#golden = 0;
    this.#view.turned(acre, !acre.picks);
    this.#mark = null;
    this.#path = [];
    if (acre.phase === 'sow') { this.#sign(null); this.#view.begin(this.#slot); }
    else if (acre.phase === 'stand' && was === 'done') this.#start();
    else if (acre.phase === 'grow') this.#sign(null);
    else this.#tellPhase({ stand: 0.9, done: 5.2 }[acre.phase] ?? (ACRES[i].verb === 'float' ? 6.5 : 3.6));
    this.#label();
  }

  heard({ i, text }) {
    if (this.game.turf.cells[i] === text) return;
    this.game.turf.cells[i] = text;
    if (this.on && i === this.i && working(this.acre.phase)) this.#view.repaint(this.acres.cells(i).cells);
  }

  #pop(text, big = false) {
    const one = make('b', { className: big ? 'big' : '', textContent: text });
    const all = this.#part('#acre-pops');
    all.append(one);
    while (all.childElementCount > 4) all.firstElementChild.remove();
    setTimeout(() => one.remove(), 1500);
  }
  #struck(i, gold, sum) {
    if (!this.on || i !== this.i) return;
    this.#golden += sum;
    this.#view.struck(gold);
    this.#pop(`Golden ${cropOf(this.acre.crop).many.replace('green ', '')}! +${this.cash(sum)}`, true);
  }
  #timed() {
    this.#took = '';
    if (this.#clock === null) return;
    const { told } = this.game;
    const key = `best${this.i}`;
    const [now, best] = [Math.round(this.#clock), told[key]];
    this.#clock = null;
    if (now < 1) return;
    const said = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    this.#took = !best ? ` It took you ${said(now)}.` : now < best ? ` ${said(now)} is your best time yet!` : ` It took you ${said(now)}. Your best is ${said(best)}.`;
    told[key] = Math.min(best || Infinity, now);
  }
  #earned() {
    const { paid, phase, turn } = this.acre;
    const was = this.#paid;
    this.#paid = { paid, phase, turn, i: this.i };
    if (was?.i !== this.i || was.phase !== 'stand') return;
    const share = was.turn === turn ? paid - was.paid : 1 - was.paid;
    const sum = Math.round(this.was * share);
    if (sum <= 0) return;
    this.#pop(`+${this.cash(sum)}`);
    this.#view.ear.hit('coin');
  }
  #again() {
    if (!this.on) return;
    const { acre } = this;
    this.#view.revive(acre, this.acres.cells(this.i).cells, this.game.turf.left[this.i], !acre.picks);
  }

  #turnCamera() { this.#view.turnCamera(); this.#label(); }
  #label() {
    this.#part('#acre-eye').textContent = `Camera: ${this.#view.view}`;
    this.#part('#acre-shop').hidden = ACRES[this.i].verb === 'bloom';
  }

  home() {
    if (!this.on) return;
    this.on = false;
    this.#sign(null);
    this.#view.quiet();
    this.root.hidden = true;
    this.#flush();
    if (this.farm.on) this.farm.ask('back');
    this.i = -1;
    this.back();
  }

  #cover = (from, to) => this.acres.cover(this.i, toolOf(this.i, this.acre.phase), from, to);

  #work(dt) {
    const { state } = this.#view;
    if (!state.moving || !working(this.acre.phase)) return;
    if (this.#clock !== null && state.drove) this.#clock += dt;
    const { x, z, yaw } = state;
    const mark = this.#mark;
    if (!mark || Math.hypot(x - mark.x, z - mark.z) > NEAR) {
      if (mark && state.speed > 0 && this.#cover(mark, { x, z, yaw })) this.#view.fresh();
      this.#mark = { x, z, yaw };
      if (this.farm.on) this.#path.push([Math.round(x * 100) / 100, Math.round(z * 100) / 100, Math.round(yaw * 1000) / 1000]);
      else if (mark) this.acres.settle(this.i, outside(z));
    }
    if (!this.farm.on) return;
    this.#since += dt;
    if (this.#since > TELL) this.#flush();
    this.#doubt = this.acres.done(this.i) ? this.#doubt + dt : 0;
    if (this.#doubt > DOUBT) { this.#doubt = 0; this.farm.ask('turf'); }
  }
  #flush() {
    this.#since = 0;
    if (!this.farm.on || !this.#path.length) return;
    this.farm.ask('till', this.#path.splice(0), { what: this.#view.state.turn });
  }

  where() { return { acre: this.i + 1, y: 0, ...this.#view.where() }; }

  get view() { return this.#view; }
  lift() { this.#mark = null; this.#view.lift(); }
  rest() { this.#view.quiet(); }

  update(dt) {
    const { input, game } = this;
    const view = this.#view;
    const { acre } = this;
    view.state.turn = acre.turn;
    this.was = worthOf(acre, this.i);
    if (input.pressed('camera') || input.pressed('jump')) this.#turnCamera();
    if (input.pressed('use') || input.pressed('pad0')) this.#next?.();
    if (input.pressed('shop') && !this.#part('#acre-shop').hidden) { this.openStore(); return; }
    if (input.pressed('bag') || input.pressed('book')) { this.openMap(); return; }
    view.zoom(Number(input.pressed('next')) - Number(input.pressed('previous')));
    let { x, y } = input.move;
    if (input.device === 'touch' && y > -0.5) y = Math.min(1, Math.hypot(x, y));
    if (view.state.note && y) this.#sign(null);
    const friends = this.friends().filter(({ now }) => now?.acre === this.i + 1);
    view.update(dt, { go: y > 0 ? Math.min(1, y * 1.3) : y * 0.5, turn: x }, { share: this.acres.share(this.i), friends, cover: this.#cover });
    this.#work(dt);
    this.#earned();
    const now = performance.now();
    view.pace((now - this.#last) / 1000);
    this.#last = now;
    this.#hint -= dt;
    const share = Math.min(1, this.acres.share(this.i) / DONE);
    const all = { stand: share, sow: share, grow: view.grown() }[this.acre.phase] ?? 1;
    const percent = `${Math.min(working(this.acre.phase) ? 99 : 100, Math.floor(all * 100))}%`;
    const shown = `${percent}${this.acre.phase}${Math.floor(game.money)}${this.i}${input.device}${this.#hint > 0 && view.state.moving}`;
    if (shown === this.#shown) return;
    this.#shown = shown;
    this.#part('#acre-top b').textContent = percent;
    this.#part('#acre-top i').style.width = percent;
    this.#part('#acre-top span').textContent = { sow: ACRES[this.i].sows ? 'planted' : 'sown', grow: 'grown' }[this.acre.phase] ?? ACRES[this.i].did;
    this.#part('.money b').textContent = this.cash(game.money);
    const keys = this.#part('#acre-keys');
    keys.textContent = { keyboard: 'W to drive, A and D to steer, C for the camera, wheel to zoom', touch: 'Drag up to drive, sideways to steer', pad: 'Left stick to drive and steer, X for the camera' }[input.device];
    keys.classList.toggle('gone', this.#hint <= 0 || !view.state.moving);
  }

  draw() { this.#view.draw(); }
}
