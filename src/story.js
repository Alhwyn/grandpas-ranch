// Grandpa's letters, and what to do next.
import { STAND_PRICE, ready, crew, freed, BILL, PARTS, JOBS } from './economy.js';

// The pages of the book, told by you. Each line is one click; `scene` names what stands on the page (src/intro.js).
// A line's recording is named after it: gold-1, gold-2, bloom-1 and so on.
export const TALE = [
  { scene: 'gold', lines: [
    'When I was small, my grandpa had a farm that was a little bit magic. When it rained, the pumpkins turned to gold.',
    'I asked him how he did it. "Good soil," he said, and he winked.',
  ] },
  { scene: 'bloom', lines: [
    'One summer I found a dead seed, and I cried over it. He put it back in my hand. "Some things only need somebody to wait with them."',
    'So we waited, he and I. And it bloomed.',
  ] },
  { scene: 'dry', lines: [
    'Then came the year without rain. Five families were about to lose their homes.',
    'Grandpa signed his name for every one of them. He never told me. He never told anyone.',
    'It took all the magic he had. The color went out of the farm, and it fell asleep.',
  ] },
  { scene: 'porch', lines: [
    'I grew up. I moved to the city. I always meant to come back and visit.',
    'Every evening he set out two cups. Just in case.',
    'Then one day a letter came. It was not from him.',
  ] },
  { scene: 'gifts', lines: [
    'He left me the ranch, and a balloon he never got to finish. And one last seed.',
    'There was a note tied to it. "Wait with this one for me."',
  ] },
];

// What you say once the desk has landed on the book: as he starts, and when there is nothing left to take.
export const TAKEN = ['Then the tax men came. They took everything that was not nailed down.', 'They never even looked at the seed.'];

export const LETTERS = [
  { title: 'The ranch is yours', text: `Hey kiddo,

If you are reading this, the seed took. I had a feeling it would, for you.

The fields went wild, and nobody has stopped by in years. I expect the tax men came for the tractor, the stand and the good chairs. They never once take the weeds. Start with carrots. Carrots forgive you.

The farm will wake up as you go, and the neighbors' farms after it. Let it.

And there is something up on the hill I never got around to finishing. Go and look when you have a minute. I never seemed to.

Love,
Grandpa

P.S. Sorry about the bill. I would do it again.` },
  { title: 'About the stand', text: `Your grandma and I met at that stand. She said my strawberries were too small. She came back the next day with her sister, and the day after that with half the choir.

That is how it works out here, kiddo. Be kind to one person and you will meet all their friends.` },
  { title: 'About asking for help', text: `I did it all myself for forty years. The planting, the picking, the selling. I was proud of that.

I had it wrong. The best years were the ones when the yard was full of people.

So ask them. They want to help.` },
  { title: 'The thing on the hill', text: `You found it, then.

It is a balloon. I have lived in this valley all my life and I have never once seen the whole of it. I thought, one day I will go up and look.

But there was always one more chore.` },
  { title: 'Three ropes', text: `I tied three ropes the summer you were born. Then you came to visit, and I had better things to do than knots.

I am not sorry about that.` },
  { title: 'The burner', text: `The man in town said, "What do you need a thing like that for? You have a ranch to run."

I went home and fixed a fence. I think about that fence more than I should.` },
  { title: 'Nearly there', text: `If the cloth is up, then you did what I could not.

One last thing. Do not go until the ranch can run without you. Not because it needs you. So that you can look down and not count the chores.` },
];

// Said one at a time on the way up.
export const SKY = [
  'Well, look at that.',
  'There is the porch. I set out two cups every evening, you know.',
  'All those people. You did that.',
  'I always thought the work was what I would leave you.',
  'It was never the work, kiddo.',
  'It was this.',
  'Nothing left to do today.',
  'Go and see where the wind goes.',
];

// Which letters have arrived.
export const mail = (game) => (game.parts > 0 ? 3 + game.parts : crew(game) || game.jobs.keeper + game.jobs.waterer + game.jobs.picker + game.jobs.planter > 0 ? 3 : game.stand ? 2 : game.beds > 3 || game.fields > 1 ? 1 : 0);

// The first minutes, one thing at a time. `at` points the way.
const FIRST = [
  { text: 'Plant one carrot', of: 1, done: (g, s) => s.planted, at: 'bed' },
  { text: 'Your carrot is growing', of: 1, done: (g, s) => (g.picked ? 1 : s.grown), at: 'bed', bar: true },
  { text: 'It is ready. Pull it up!', of: 1, done: (g) => g.picked, at: 'bed' },
  { text: 'Sell it at the old truck', of: 1, done: (g) => Number(g.earned > 0), at: 'truck' },
  { text: 'Dig a second bed', of: 2, done: (g) => g.beds, at: 'next' },
  { text: 'Plant more and water it, so it grows faster', of: 1, done: (g, s) => s.watered, at: 'bed' },
  { text: 'Grow, sell, and dig more beds', of: 4, done: (g) => g.beds, at: 'next' },
  { text: 'Buy a tool, and your work goes twice as fast', of: 1, done: (g) => Object.values(g.tools).reduce((a, b) => a + b, 0) },
  { text: 'Leave a ripe carrot until it is huge. It sells for three times as much', of: 1, done: (g) => g.full },
  { text: 'Save up to fix the roadside stand', of: 1, done: (g) => Number(g.stand), at: 'stand', price: STAND_PRICE },
  { text: 'Fill the stand with your crops', of: 1, done: (g, s) => Number(s.stocked > 0 || g.served > 0), at: 'stand' },
  { text: 'Serve your first neighbors', of: 5, done: (g) => g.served, at: 'stand' },
  { text: 'Buy a new kind of seed', of: 1, done: (g) => g.seeds - 1 },
  { text: 'Hire someone to plant the empty beds again', of: 1, done: (g) => Object.values(g.jobs).reduce((a, b) => a + b, 0) },
  { text: 'Open the letter from the Tax Department', of: 1, done: (g) => g.debt.heard, at: 'mail' },
  { text: 'Earn $1,000 in all, and Nora\'s farm wakes up', of: 1, done: (g) => g.debt.won },
  { text: 'Plant a fruit from the seed cart', of: 1, done: (g) => g.fruited, at: 'cart' },
  { text: 'See what is on the hill', of: 1, done: (g, s) => Number(s.hill || g.parts > 0), at: 'hill' },
];

export function goal(game, seen) {
  if (!game.woke) return { text: 'Plant grandpa\'s last seed', have: 0, of: 1, at: 'tree' };
  if (game.money >= BILL && !freed(game) && game.debt.heard) return { text: 'You have a billion dollars. Pay grandpa\'s bill at the mailbox', have: 1, of: 1, at: 'mail' };
  while (game.step < FIRST.length && FIRST[game.step].done(game, seen) >= FIRST[game.step].of) game.step++;
  const first = FIRST[game.step];
  if (first?.price) return { text: first.text, have: game.money, of: first.price, money: true, at: first.at };
  if (first) return { text: first.text, have: Math.min(first.of, first.done(game, seen)), of: first.of, at: first.at, bar: first.bar };
  if (game.flown) return { text: 'Nothing you have to do', have: 1, of: 1 };
  if (ready(game)) return { text: 'Your balloon is waiting on the hill', have: 1, of: 1, at: 'hill' };
  const part = PARTS[game.parts];
  if (part?.after && !freed(game)) return { text: 'Save up for grandpa\'s bill', have: game.money, of: BILL, money: true };
  if (part) return { text: `Balloon: ${part.name.toLowerCase()}`, have: game.money, of: part.price, money: true };
  if (crew(game) && !freed(game)) return { text: 'Save up for grandpa\'s bill', have: game.money, of: BILL, money: true };
  const missing = JOBS.find((job) => !game.jobs[job.id]);
  return { text: `Hire a ${missing.name.toLowerCase()} so the ranch can run without you`, have: game.money, of: missing.price, money: true };
}
