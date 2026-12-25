// Mr. Pinch of the Tax Department, his desk on your lawn, and what grandpa owed.
// Paying late costs a small fee and some dignity. Nothing you grow or own is ever taken.
import * as THREE from 'three';
import { FARMS, GATE, ROAD, TRUCK, MAILBOX, MILL, BARN, height } from './place.js';
import { VALLEY, NOTES, owed, short } from './economy.js';
import { Person } from './ranch.js';
import { LOOK } from './look.js';
import { part, join, box, cylinder, mesh, each } from './models.js';
import { walk } from './people.js';

export const DAY = 180; // seconds between collections
const SHARE = 0.1; // of the part you are paying, for him to be content until the next
const FEE = 0.04;
const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

// What he says: once as he arrives and once after each part is paid. `answer` is yours.
export const VISITS = [
  { title: 'Mr. Pinch, Tax Department', text: (have) => `My condolences. Also, your grandfather owed ${money(NOTES.reduce((a, b) => a + b))}.

In the dry year he signed for five of his neighbors, so they could keep their farms. He never paid it back, so we took the farms. Nora's, Kofi's, Edith's, Omar's and Pearl's. The ranch is next.

You have ${money(have)}, I see. I will wait. I have brought my own desk.

Pay a part and its farm goes home. I collect every three minutes. I am never late.`, answer: 'He did the right thing' },
  { title: 'Receipt no. 1', text: () => `Paid. In coins. Some of them had soil on them.

Nora has her keys back. She hugged me. There is no form for that.

Kofi's farm is next: ${money(NOTES[1])}.`, answer: 'Get used to it' },
  { title: 'Receipt no. 2', text: () => `Kofi waved at me this morning. I waved back before I could stop myself. I have reported it.

Edith's farm: ${money(NOTES[2])}. Is that smell carrots?`, answer: 'Take one. It is free' },
  { title: 'Receipt no. 3', text: () => `I ate the carrot. I have declared it as income.

You should know that head office expected you to give up by now. There was a sweepstake.

Omar's farm: ${money(NOTES[3])}.`, answer: 'What did you bet?' },
  { title: 'Receipt no. 4', text: () => `I bet on you. It is against the rules.

Thirty-one years I have sat at this desk, on one lawn after another. Nobody ever paid for somebody else before. Your grandfather did. And now you.

Pearl's farm is the last: ${money(NOTES[4])}.`, answer: 'Nearly there' },
  { title: 'Paid in full', text: () => `That is it. Zero. I have checked it four times, because I did not have anything else to do.

The ranch is yours. Really yours. Nobody can send a man with a desk ever again.

I saw what is on the hill. I have never taken a day off, you know. I would not know where to go.`, answer: 'Thank you, Mr. Pinch' },
];

// What people say as a farm comes back.
export const HOME = [
  'Nora is home. The first light in that window in nine years.',
  'Kofi is home. He says the corn can hear you if you sing.',
  'Edith is home. She is baking for the whole road.',
  'Omar is home. His kids have already lost a ball on the roof.',
  'Pearl is home. The whole valley is in color again.',
];

// What he tags when a payment is late, one thing each time.
const TAGS = [
  { note: 'He has tagged your mailbox', lines: ['SEIZED', 'one (1) mailbox'], at: [MAILBOX.x - 0.1, 1.72, MAILBOX.z + 0.1], turn: Math.PI - 0.4, size: 0.55 },
  { note: 'He has tagged the truck. It does not even run', lines: ['SEIZED', 'does not run'], at: [TRUCK.x - 1.02, 1.45, TRUCK.z + 0.1], turn: -Math.PI / 2 + 0.35, size: 0.8 },
  { note: 'He has tagged the windmill, and it stopped out of respect', lines: ['SEIZED', 'the wind also'], at: [MILL.x + 0.7, 2.4, MILL.z + 1.05], turn: 0.7, size: 1 },
  { note: 'He has tagged the barn. He has run out of tags', lines: ['SEIZED', 'smells of hay'], at: [BARN.x + 4.72, 2.1, BARN.z + 0.95], turn: Math.PI / 2 - 0.2, size: 1.8 },
];

function tag({ lines, at, turn, size }) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 360;
  const g = c.getContext('2d');
  g.fillStyle = '#fff3d9';
  g.fillRect(0, 0, 512, 360);
  g.strokeStyle = g.fillStyle = '#b8322a';
  g.lineWidth = 16;
  g.strokeRect(20, 20, 472, 320);
  g.textAlign = 'center';
  g.font = '900 122px "Fraunces Variable", serif';
  g.fillText(lines[0], 256, 180, 430);
  g.font = '700 54px "Fraunces Variable", serif';
  g.fillText(lines[1], 256, 270, 430);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.42 * size, size), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
  m.position.set(...at);
  m.rotation.set(0, turn, -0.09);
  m.visible = false;
  return m;
}

// A folding desk with a lamp, a stamp and far too much paper.
const desk = () => join(
  part(box(1.7, 0.07, 0.8, 0.03), ['#5a4a44', '#8a7266'], { at: [0, 0.82, 0] }),
  ...[-0.75, 0.75].flatMap((x) => [-0.32, 0.32].map((z) => part(box(0.06, 0.82, 0.06, 0.02), LOOK.dark, { at: [x, 0.41, z] }))),
  part(box(1.55, 0.42, 0.04, 0.02), ['#5a4a44', '#7a655a'], { at: [0, 0.6, -0.36] }),
  ...each(14, (i) => part(box(0.32, 0.03, 0.42, 0.005), i % 3 ? LOOK.cream : ['#d8b9b0', '#f1d9cf'], { at: [-0.55 + (i % 2) * 0.03, 0.87 + i * 0.032, 0.02], turn: [0, Math.sin(i * 3) * 0.16, 0] })),
  ...each(6, (i) => part(box(0.32, 0.03, 0.42, 0.005), LOOK.cream, { at: [0.12, 0.87 + i * 0.032, 0.06], turn: [0, Math.sin(i * 2 + 1) * 0.2, 0] })),
  part(cylinder(0.11, 0.13, 0.04), LOOK.gold, { at: [0.62, 0.87, 0.12] }), part(cylinder(0.018, 0.018, 0.4, 8), LOOK.gold, { at: [0.62, 1.07, 0.12] }),
  part(cylinder(0.05, 0.15, 0.15, 18), ['#3f6b4f', '#6d9a72'], { at: [0.62, 1.3, 0.08] }),
  part(cylinder(0.06, 0.07, 0.05), LOOK.dark, { at: [0.36, 0.88, -0.18] }), part(cylinder(0.022, 0.035, 0.12, 10), LOOK.red, { at: [0.36, 0.96, -0.18] }),
);

export const started = (game) => game.debt.heard > 0;

export class TaxMan {
  // `on` hears of: sat(), home(farm), late(text), content().
  constructor(scene, game, on) {
    Object.assign(this, { game, on });
    this.person = new Person(1, 'taxman');
    this.desk = mesh(desk());
    this.desk.position.set(GATE.x, height(GATE.x, GATE.z), GATE.z);
    this.tags = TAGS.map(tag);
    this.block = { x: GATE.x, z: GATE.z, r: 0 }; // stands in the way only while he is here
    scene.add(this.person, this.desk, ...this.tags);
    this.clear();
  }

  clear() {
    this.state = 'away'; // coming, here, or leaving
    this.wait = 1.5;
    this.person.visible = this.desk.visible = false;
    this.block.r = 0;
    this.#show();
  }

  // Straight to his chair, as after loading.
  settle() {
    this.clear();
    const { debt, flown } = this.game;
    if (!debt.heard || flown || debt.heard > FARMS.length) return;
    this.#sit();
    this.person.position.set(GATE.x, this.desk.position.y, GATE.z + 0.75);
  }

  #sit() {
    this.state = 'here';
    this.person.visible = this.desk.visible = true;
    this.block.r = 1.05;
  }

  #show() { this.tags.forEach((t, i) => { t.visible = i < this.game.debt.tags; }); }

  // He has something to say before he takes any more money.
  get waiting() { return this.state === 'here' && this.game.debt.heard <= this.game.debt.won; }
  get collecting() { return this.state === 'here' && !this.waiting && this.game.debt.won < FARMS.length; }
  get visit() { return VISITS[this.game.debt.heard]; }
  get calm() { return !this.tags[2].visible; } // the windmill may turn

  heard() {
    const { debt } = this.game;
    debt.heard++;
    debt.due = DAY;
    debt.recent = 0;
    if (debt.heard > FARMS.length) { this.state = 'leaving'; this.desk.visible = false; this.block.r = 0; }
  }

  // Hands over some of what you have. Returns how much he took.
  pay() {
    const { game } = this;
    const { debt } = game;
    const left = owed(game);
    const amount = Math.min(left, Math.floor(game.money), Math.max(5, Math.ceil(NOTES[debt.won] * 0.04)));
    if (amount <= 0) return 0;
    game.money -= amount;
    debt.paid += amount;
    debt.recent += amount;
    this.person.reach = 1;
    if (debt.tags && debt.recent >= NOTES[debt.won] * SHARE) { debt.tags = 0; this.#show(); }
    if (amount < left) return amount;
    const farm = debt.won;
    Object.assign(debt, { won: farm + 1, paid: 0, fees: 0, recent: 0, tags: 0, due: DAY });
    this.#show();
    game.known = Math.min(VALLEY, game.known + 4);
    this.on.home(farm);
    return amount;
  }

  update(dt, player) {
    const { person, game } = this;
    const { debt } = game;
    if (this.state === 'away') {
      if (game.flown || debt.heard || !game.earned || (this.wait -= dt) > 0) return;
      this.state = 'coming';
      person.position.set(ROAD, 0, 30);
      person.visible = true;
    } else if (this.state === 'coming') {
      const onRoad = person.position.z > GATE.z + 1.6;
      if (walk(person, onRoad ? ROAD - 1 : GATE.x, GATE.z + 0.75, 5.5, dt) && !onRoad) { this.#sit(); this.on.sat(); }
    } else if (this.state === 'here') {
      person.face(player.x - person.position.x, Math.min(-0.4, player.z - person.position.z), dt);
      person.animate(dt, 0);
      if (!this.collecting) return;
      debt.due -= dt;
      if (debt.due > 0) return;
      debt.due = DAY;
      const late = debt.recent < NOTES[debt.won] * SHARE;
      debt.recent = 0;
      if (!late) { this.on.content(); return; }
      if (debt.tags >= TAGS.length) return;
      const fee = Math.ceil(NOTES[debt.won] * FEE);
      debt.fees += fee;
      debt.tags++;
      this.#show();
      this.on.late(`${TAGS[debt.tags - 1].note}. Late fee: $${short(fee)}`);
    } else if (this.state === 'leaving') {
      const onRoad = person.position.x > ROAD - 1.4;
      if (walk(person, onRoad ? person.position.x : ROAD - 1, onRoad ? 48 : GATE.z + 0.75, 3, dt) && onRoad) { this.state = 'gone'; person.visible = false; }
    }
  }
}
