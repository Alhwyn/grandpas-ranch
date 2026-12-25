// The special helpers. Each turns up once you have done something they heard about, and waits to be hired.
import * as THREE from 'three';
import { STAND, FIELDS, plotX, plotZ, height } from './place.js';
import { KETTLE, fromBarn } from './barn.js';
import { FOLK } from './economy.js';
import { Person } from './ranch.js';
import { walk } from './people.js';

const { sin, max } = Math;
function cookAt() {
  const here = fromBarn(KETTLE.x + 1.5, 0, KETTLE.z + 0.25);
  const pot = fromBarn(KETTLE.x, 0, KETTLE.z);
  return [here.x, here.z, Math.atan2(pot.x - here.x, pot.z - here.z) / 1.57];
}
const POSTS = { crier: [STAND.x + 4.9, STAND.z - 6.6, 1], bloom: [-1.9, 1.6, 0.6], gale: [-13.6, -20.6, 0.9], pepper: cookAt() }; // x, z and which way they look

// What they say, one line at a time. The first is said before they are hired.
const LINES = {
  crier: ['Hear ye! I am looking for something worth shouting about.', 'HEAR YE! Oh. Sorry. You are right here.', 'I once announced a cloud. Good crowd.', 'My mother says I was a quiet baby. My mother says it loudly.', 'Fresh fruit! Fresh fruit! It never gets old. Well, the fruit does.'],
  bloom: ['Four giants in one field! May I stay and take notes?', 'I sang to this one. It leaned away.', 'Golden is not a color. It is an opinion the plant has.', 'I have written nine books on soil. Nobody has finished one.', 'Do not tell the carrots they are my second favorite.'],
  gale: ['You get good weather here. By good I mean terrible. I want in.', 'Smell that? Snow by supper. Or it is the barn.', 'I have been hit by lightning twice. The first time was an accident.', 'My umbrella and I no longer speak.', 'Stars will fall tonight. Leave something ripe outside.'],
  pepper: ['Is that pot empty? That is the saddest thing I have ever seen. Hire me.', 'Secret ingredient? More of it.', 'The drone does not tip. I have asked.', 'If it is golden, it is cake. That is my whole school of cooking.', 'I tasted the stew. Then I tasted it again, for science.'],
};
export const CHAT = {
  keeper: ['Next, please!', 'That one asked if we are open. We have no door.', 'I gave them the big one. They looked sad.'],
  waterer: ['I name them as I go. That is Steve.', 'My boots have been wet since Tuesday.', 'Drink up, little ones.'],
  picker: ['It came off with a pop! I love the pop.', 'I only ate one.', 'My grandma could pick two at a time.'],
  planter: ['Green side up. That is the whole trick.', 'I tuck them in.', 'Every row wants to be straight. I help.'],
};
export const BEEPS = { false: ['Beep. Good soil.', 'I was a milk churn. This is better.', 'Hat status: excellent.', 'My knee is a wheel. Ask me about my wheel.'], true: ['I have counted the leaves. All of them.', 'Hovering is just falling, politely.', 'Task complete. Joy level: rising.', 'Rusty taught me everything. Slowly.'] };

export class Folk {
  all = [];
  #time = 0;

  // `on.speak(person, text)` shows a line over a head; `on.came(folk)` and `on.rang()` tell the game.
  constructor(scene, game, on) { Object.assign(this, { scene, game, on }); }

  // Everyone who has heard of you by now.
  sync(quiet) {
    for (const one of FOLK) {
      if (!LINES[one.id] || this.all.some((p) => p.who === one.id) || !(this.game.folk.includes(one.id) || one.met(this.game))) continue;
      const person = new Person(1, one.id);
      const [x, z] = POSTS[one.id];
      Object.assign(person, { who: one.id, line: 0, wait: 3, ring: 0, goal: null });
      person.position.set(x, height(x, z), z);
      this.scene.add(person);
      this.all.push(person);
      if (!quiet && !this.game.folk.includes(one.id)) this.on.came(one);
    }
  }

  clear() { for (const p of this.all) this.scene.remove(p); this.all.length = 0; }

  hired(person) { return this.game.folk.includes(person.who); }
  near({ x, z }) { return this.all.find((p) => Math.hypot(p.position.x - x, p.position.z - z) < 2.6); }
  talk(person) {
    const lines = LINES[person.who];
    if (!this.hired(person)) { this.on.speak(person, lines[0]); return; }
    person.line = person.line % (lines.length - 1) + 1;
    this.on.speak(person, lines[person.line]);
    person.cheer = 0.5;
  }

  update(dt, player) {
    this.#time += dt;
    for (const person of this.all) {
      const dx = player.x - person.position.x;
      const dz = player.z - person.position.z;
      const close = Math.hypot(dx, dz) < 5;
      person.wait -= dt;
      if (close && !person.greeted) { person.greeted = true; this.talk(person); }
      if (Math.hypot(dx, dz) > 12) person.greeted = false;
      const [x, z, turn] = POSTS[person.who];
      const arm = person.arms[1];
      if (person.who === 'bloom' && this.hired(person)) this.#stroll(person, dt, close, dx, dz);
      else {
        walk(person, x, z, 2, dt);
        if (close) person.face(dx, dz, dt); else person.face(sin(turn * 1.57), Math.cos(turn * 1.57), dt);
        person.wave = close && !this.hired(person) ? 1 : 0;
      }
      if (person.who === 'crier' && !person.cheer) {
        if (person.wait < 0) { person.wait = close ? 5 : 3.2; person.ring = 1.1; if (Math.hypot(dx, dz) < 16) this.on.rang(); }
        person.ring = max(0, person.ring - dt);
        arm.rotation.x = person.ring ? -2.3 + sin(person.ring * 22) * 0.45 : -0.55;
      } else if (person.who === 'gale' && !person.cheer) {
        // Spyglass up to one eye, sweeping the sky.
        if (!close) { arm.rotation.set(-1.95, 0, -0.42); person.top.rotation.y = sin(this.#time * 0.5) * 0.5; } else { person.top.rotation.y *= 0.9; arm.rotation.x = -0.5; }
      } else if (person.who === 'pepper' && !person.cheer) {
        if (this.hired(person) && !close) arm.rotation.set(-1.25 + sin(this.#time * 3.4) * 0.16, 0, Math.cos(this.#time * 3.4) * 0.22); else { arm.rotation.x = -0.6; arm.rotation.z = 0; }
      } else if (person.who === 'bloom') arm.rotation.x = -1.0 - (person.bend ?? 0) * 0.5;
    }
  }

  // From plant to plant, having a good look at each.
  #stroll(person, dt, close, dx, dz) {
    if (close) { walk(person, person.position.x, person.position.z, 1, dt); person.face(dx, dz, dt); return; }
    if (!person.goal || person.wait < 0) {
      const i = Math.floor(Math.random() * Math.min(this.game.fields, FIELDS.length) * 16);
      person.goal = [plotX(i) + 0.85, plotZ(i) + 0.85];
      person.wait = 7 + Math.random() * 6;
    }
    const there = walk(person, ...person.goal, 1.6, dt);
    person.bend = there ? 0.5 + 0.5 * sin(this.#time * 1.4) : 0;
    if (there) { person.face(-1, -1, dt); person.top.rotation.x = 0.16 + 0.26 * person.bend; }
  }
}
