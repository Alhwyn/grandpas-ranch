// Grandpa's letters, and what to do next.
import { ready, crew, freed, owed, NOTES, PARTS, JOBS } from './economy.js';

export const LETTERS = [
  { title: 'The ranch is yours', text: `Hey kiddo,

If you are reading this, the ranch is yours now. I know. It looks like a mess. The fields went wild, the stand lost its roof, and nobody has stopped by in years.

But the soil is good. Start with carrots. Carrots forgive you.

And there is something up on the hill I never got around to finishing. Go and look when you have a minute. I never seemed to.

Love,
Grandpa

P.S. A man may come by about some money. In the dry year I signed for the neighbors. I would do it again.` },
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
  'There is the house. There is the stand.',
  'All those people. You did that.',
  'I always thought the work was what I would leave you.',
  'It was never the work, kiddo.',
  'It was this.',
  'Nothing left to do today.',
  'Go and see where the wind goes.',
];

// The same, with Mr. Pinch along.
export const SKY_BOTH = [...SKY.slice(0, 5), 'It was this. And whoever is standing next to you.', 'Is that the tax man? Well. There is room.', SKY[7]];

// Which letters have arrived.
export const mail = (game) => (game.parts > 0 ? 3 + game.parts : crew(game) || game.jobs.keeper + game.jobs.waterer + game.jobs.picker + game.jobs.planter > 0 ? 3 : game.stand ? 2 : 1);

// The first minutes, one thing at a time. `at` points the way.
const FIRST = [
  { text: 'Plant carrots in the soil', of: 6, done: (g, s) => s.planted, at: 'field' },
  { text: 'Water them so they grow faster', of: 6, done: (g, s) => s.watered, at: 'field' },
  { text: 'Pick the ripe carrots', of: 6, done: (g) => g.picked, at: 'field' },
  { text: 'Sell them at the old truck', of: 1, done: (g) => Number(g.earned > 0), at: 'truck' },
  { text: 'See what the man with the desk wants', of: 1, done: (g) => g.debt.heard, at: 'gate' },
  { text: 'Leave a ripe one until it is full grown, then pick it', of: 1, done: (g) => g.full, at: 'field' },
  { text: 'Save up to fix the roadside stand', of: 1, done: (g) => Number(g.stand), at: 'stand' },
  { text: 'Fill the stand with your crops', of: 1, done: (g, s) => Number(s.stocked > 0 || g.served > 0), at: 'stand' },
  { text: 'Serve your first neighbors', of: 5, done: (g) => g.served, at: 'stand' },
  { text: 'Pay Mr. Pinch and win back Nora\'s farm', of: 1, done: (g) => g.debt.won, at: 'gate' },
  { text: 'Buy a new kind of seed', of: 1, done: (g) => g.seeds - 1 },
  { text: 'Plant a fruit from the seed cart', of: 1, done: (g) => g.fruited, at: 'cart' },
  { text: 'Hire someone to help you', of: 1, done: (g) => Object.values(g.jobs).reduce((a, b) => a + b, 0) },
  { text: 'See what is on the hill', of: 1, done: (g, s) => Number(s.hill || g.parts > 0), at: 'hill' },
];

export function goal(game, seen) {
  while (game.step < FIRST.length && FIRST[game.step].done(game, seen) >= FIRST[game.step].of) game.step++;
  const first = FIRST[game.step];
  if (first) return { text: first.text, have: Math.min(first.of, first.done(game, seen)), of: first.of, at: first.at };
  if (game.flown) return { text: 'Nothing you have to do', have: 1, of: 1 };
  if (ready(game)) return { text: 'Your balloon is waiting on the hill', have: 1, of: 1, at: 'hill' };
  const part = PARTS[game.parts];
  if (part) return { text: `Balloon: ${part.name.toLowerCase()}`, have: game.money, of: part.price, money: true };
  if (crew(game) && !freed(game)) return { text: 'Pay off the last of grandpa\'s debt', have: game.debt.paid, of: NOTES[game.debt.won] + game.debt.fees, money: true };
  const missing = JOBS.find((job) => !game.jobs[job.id]);
  return { text: `Hire a ${missing.name.toLowerCase()} so the ranch can run without you`, have: game.money, of: missing.price, money: true };
}
