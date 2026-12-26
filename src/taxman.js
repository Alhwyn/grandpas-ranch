// Mr. Pinch of the Tax Department, his desk on your lawn, and what grandpa owed: one bill, paid once.
// Nothing you grow or own is ever taken, and he never hurries you.
import { GATE, ROAD, FARMS, height } from './place.js';
import { BILL, freed } from './economy.js';
import { Person } from './ranch.js';
import { sculpture } from './models.js';
import { art } from './art.js';
import { walk } from './people.js';

const SEAT = 1.12; // his belly needs the room
const money = (n) => `$${Math.floor(n).toLocaleString('en-US')}`;

// What he says: once as he arrives, once after each farm wakes up, and once when he has been paid. `answer` is yours.
export const VISITS = [
  { title: 'Mr. Pinch, Tax Department', text: () => `You signed. Good. We already took everything that was not nailed down: the tractor, the stand, the pumpkins, the good chairs. It came to nothing. It always does.

So there is ${money(BILL)} left. One payment. Not parts, not promises. All of it, here, on this desk.

I can see your pockets from here. I will wait. I do not get tired, or bored, or anything else.`, answer: 'He did the right thing' },
  { title: 'Mr. Pinch has a question', text: () => `Nora's farm has been grey on my map for nine years. This morning it is green. I cleaned my monocle. It is still green.

Did you do that? There is no form for that.`, answer: 'Get used to it' },
  { title: 'Mr. Pinch waved', text: () => `Kofi waved at me this morning. I waved back before I could stop myself. I have reported it.

Is that smell carrots?`, answer: 'Take one. It is free' },
  { title: 'Mr. Pinch ate the carrot', text: () => `I ate the carrot. I have declared it as income.

You should know that head office expected you to give up by now. There was a sweepstake.`, answer: 'What did you bet?' },
  { title: 'Mr. Pinch made a bet', text: () => `I bet on you. It is against the rules.

Thirty-one years I have sat at this desk, on one lawn after another. Nobody ever signed for somebody else before. Your grandfather did, for five of them. And now you.

One billion. You are closer than you think.`, answer: 'Nearly there' },
  { title: 'Paid in full', text: () => `That is it. Zero. I have checked it four times, because I did not have anything else to do.

Something is wrong with my eyes. They are wet. Is that normal?

The ranch is yours. Really yours. Nobody can send a man with a desk ever again.

I saw the color go over the hills just now. I will not be writing that down.

I also saw what is up on the hill. I have never taken a day off, you know. I would not know where to go.`, answer: 'Thank you, Mr. Pinch' },
];

// What people say as a farm wakes up.
export const HOME = [
  'Nora\'s farm is awake. The first light in that window in nine years.',
  'Kofi\'s farm is awake. He says the corn can hear you if you sing.',
  'Edith\'s farm is awake. She is baking for the whole road.',
  'Omar\'s farm is awake. His kids have already lost a ball on the roof.',
  'The whole valley is in color again.',
];

export const started = (game) => game.debt.heard > 0;

export class TaxMan {
  // `on` hears of: sat().
  constructor(scene, game, on) {
    Object.assign(this, { game, on });
    this.person = new Person(1, 'taxman');
    this.desk = sculpture(art.desk, art['desk-far']);
    this.desk.position.set(GATE.x, height(GATE.x, GATE.z), GATE.z);
    this.block = { x: GATE.x, z: GATE.z, r: 0 }; // stands in the way only while he is here
    scene.add(this.person, this.desk);
    this.clear();
  }

  clear() {
    this.state = 'away'; // coming, here, or leaving
    this.wait = 1.5;
    this.person.visible = this.desk.visible = false;
    this.block.r = 0;
  }

  // Straight to his chair, as after loading.
  settle() {
    this.clear();
    const { debt, flown } = this.game;
    if (freed(this.game)) this.person.thaw();
    else this.person.chill();
    if (!debt.heard || flown || debt.heard > FARMS.length) return;
    this.#sit();
    this.person.position.set(GATE.x, this.desk.position.y, GATE.z + SEAT);
  }

  #sit() {
    this.state = 'here';
    this.person.visible = this.desk.visible = true;
    this.block.r = 1.05;
  }

  // He has something to say.
  get waiting() { return this.state === 'here' && this.game.debt.heard <= this.game.debt.won; }
  get visit() { return VISITS[this.game.debt.heard]; }

  heard() {
    const { debt } = this.game;
    debt.heard++;
    if (debt.heard > FARMS.length) { this.state = 'leaving'; this.desk.visible = false; this.block.r = 0; }
  }

  // Takes the whole billion. Whatever else he meant to say no longer matters.
  pay() {
    const { game } = this;
    if (this.state !== 'here' || freed(game) || !game.debt.heard || game.money < BILL) return false;
    game.money -= BILL;
    Object.assign(game.debt, { done: true, heard: FARMS.length });
    this.person.reach = 1;
    this.person.thaw();
    return true;
  }

  update(dt, player) {
    const { person, game } = this;
    const { debt } = game;
    if (this.state === 'away') {
      // Not before there is a stand and something new to grow: one thing at a time.
      if (game.flown || debt.heard || !game.stand || (game.seeds < 2 && game.earned < 1000) || (this.wait -= dt) > 0) return;
      this.state = 'coming';
      person.position.set(ROAD, 0, 30);
      person.visible = true;
    } else if (this.state === 'coming') {
      const onRoad = person.position.z > GATE.z + 1.6;
      if (walk(person, onRoad ? ROAD - 1 : GATE.x, GATE.z + SEAT, 5.5, dt) && !onRoad) { this.#sit(); this.on.sat(); }
    } else if (this.state === 'here') {
      person.face(player.x - person.position.x, Math.min(-0.4, player.z - person.position.z), dt);
      person.animate(dt, 0);
    } else if (this.state === 'leaving') {
      const onRoad = person.position.x > ROAD - 1.4;
      if (walk(person, onRoad ? person.position.x : ROAD - 1, onRoad ? 48 : GATE.z + SEAT, 3, dt) && onRoad) { this.state = 'gone'; person.visible = false; }
    }
  }
}
