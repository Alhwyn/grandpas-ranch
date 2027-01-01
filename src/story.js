import { TALES, GIFT } from './tales.js';
import { FARMS, CLUMPS, ROWS } from './place.js';
import { CROPS, favorOf, STAND_PRICE, ready, crew, freed, BILL, offers, advise, bedPrice } from './economy.js';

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

export const TAKEN = ['Then the tax men came. They took everything that was not nailed down.', 'They never even looked at the seed.'];

export const CLOSING = { scene: 'turn', lines: ['So I signed it. One billion dollars, and one seed to start with.', 'Grandpa took care of everyone. Now it\'s your turn. Help his farm grow again.'] };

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

export const NOTES = {
  offer: { title: 'From Grandpa', text: `Grandpa left you a crate, and a small present for every day.

Sign in to Patch to open them. It is free, and your ranch stays just as it is.` },
  welcome: { title: 'For your field', text: `Hey kiddo,

I built him the winter you learned to walk. The crows only laughed. So I painted him gold, and now they come from all over the valley just to look.

He was always meant for you.

Love,
Grandpa` },
  seeds: { title: 'A few good seeds', text: 'I kept these in a jar over the stove, where it is dry. They were waiting for somebody with a field.' },
  coins: { title: 'From the coffee tin', text: 'I dropped a coin in the tin every time you made me laugh. It got heavy, kiddo. Buy yourself something for the ranch.' },
  golden: { title: 'A little of the old magic', text: 'There was some left at the bottom of the watering can. It works best when you are not looking.' },
};
export const NEXT = { seeds: 'fruit seeds', coins: 'coins', golden: 'a golden touch' };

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

export const AFTER = [
  'The wind didn\'t go anywhere. It only went up.',
  'There you are. I kept yours warm.',
  'I had a hundred things to tell him. All that came out was, "I\'m sorry I\'m late."',
  'Late? Oh, kiddo. Some things only need somebody to wait with them.',
  'Your grandma saw the strawberries. She says they\'re finally big enough.',
  'So we sat, he and I. And down in the valley, the lights came on, one by one.',
  'Look at that. Every window.',
  'Go on, now. They need you down there. I\'ll leave the cups out.',
  'Every evening now, I set out two cups. Just in case.',
];

export const mail = (game) => (game.parts > 0 ? 3 + game.parts : crew(game) || game.jobs.keeper + game.jobs.waterer + game.jobs.picker > 0 ? 3 : game.stand ? 2 : game.beds > 3 || game.fields > 1 ? 1 : 0);

const HANDS = {
  keyboard: { move: 'Walk with W A S D and look with the mouse.', use: 'hold E', tap: 'press E', shop: 'Press Q' },
  touch: { move: 'Drag on the left to walk and on the right to look.', use: 'hold Use', tap: 'tap Use', shop: 'Tap the shop button' },
  pad: { move: 'Walk with the left stick and look with the right one.', use: 'hold A', tap: 'press A', shop: 'Press Y' },
};
const count = (list) => Object.values(list).reduce((a, b) => a + b, 0);

const FIRST = [
  { text: 'Plant a carrot', of: 1, done: (g, s) => g.picked || s.planted, at: 'bed', how: (h) => `Go to the orange arrow, look at the soil and ${h.use}.` },
  { text: 'Your carrot is growing', of: 1, done: (g, s) => (g.picked ? 1 : s.grown), at: 'bed', bar: true, how: () => 'Watch it come up. It only takes a moment.' },
  { text: 'It is ready. Pull it up!', of: 1, done: (g) => g.picked, at: 'bed', how: (h) => `Look at it and ${h.use} until it comes out.` },
  { text: 'Sell it at the blue truck', of: 1, done: (g) => Number(g.earned > 0), at: 'truck', how: (h) => `Follow the compass, then ${h.use} at the truck.` },
  { text: 'Dig a second bed', of: 2, done: (g) => g.beds, at: 'next', how: (h) => `Look at the stakes with the price on them and ${h.use}.` },
  { text: 'Plant a carrot in both beds', of: 2, done: (g, s) => (g.beds > 2 ? 2 : s.sown), at: 'bed', how: (h) => `Two carrots earn twice as much. Look at the soil and ${h.use}.` },
  { text: 'Water a carrot', of: 1, done: (g, s) => (g.beds > 4 ? 1 : s.watered), at: 'bed', how: (h) => `Look at a growing one and ${h.use}. In wet soil it grows much faster.` },
  { text: 'Dig two more beds', of: 4, done: (g) => g.beds, at: 'next', how: () => 'Pull up, sell, plant again, and dig with what you earn.' },
  { buy: 'glove', of: 1, done: (g) => g.tools.glove },
  { text: 'Grow to eight beds', of: 8, done: (g) => g.beds, at: 'next', how: () => 'The more beds you have, the faster the money comes in.' },
  { buy: 'sow', of: 1, done: (g) => g.tools.sow },
  { buy: 'pour', of: 1, done: (g) => g.tools.pour },
  { text: 'Fix the roadside stand', of: 1, done: (g) => Number(g.stand), at: 'stand', price: STAND_PRICE, how: () => 'Save up for it. People there pay twice what the truck does.' },
  { text: 'Fill the stand with crops', of: 1, done: (g, s) => Number(s.stocked > 0 || g.served > 0), at: 'stand', how: () => 'Pull up a few and walk to the stand. They go into the crates by themselves.' },
  { text: 'Serve your neighbors', of: 3, done: (g) => g.served, at: 'stand', how: (h) => `When somebody waits at the counter, ${h.use}.` },
  { buy: 'strawberry', of: 1, done: (g) => g.seeds - 1 },
  { buy: 'carry', of: 1, done: (g) => g.supplies.carry },
  { text: 'Read the letter from the Tax Department', of: 1, done: (g) => g.debt.heard, at: 'mail', how: () => 'It is in the mailbox. Follow the compass.' },
  { text: 'Grow to twelve beds', of: 12, done: (g) => g.beds, at: 'next', how: () => 'You will want room for what comes next.' },
  { text: 'Plant a fruit', of: 1, done: (g) => g.fruited, at: 'cart', how: () => 'Buy a seed at the seed store by day. One plant bears many times.' },
  { buy: 'waterer', of: 1, done: (g) => count(g.jobs) },
  { text: 'Let one crop grow huge', of: 1, done: (g) => g.full, how: () => 'Leave a ripe one in the ground a little longer. It sells for three times as much.' },
  { text: 'Earn $1,000 in all', of: 1000, done: (g) => (g.debt.won ? 1000 : g.earned), dollars: true, at: 'stand', how: () => 'Then grandpa\'s magic reaches the farm next door, and it wakes up.' },
  { text: 'See what is on the hill', of: 1, done: (g, s) => Number(s.hill || g.parts > 0 || g.debt.won > 1), at: 'hill', how: () => 'Follow the compass. It is something grandpa started.' },
];
export const learning = (game) => game.step < FIRST.length;

const LOWER = /^(?!Grandpa|Rusty|Bucket|Pixel|Nova|Comet)/;
function purchase(game, offer, hands, quiet) {
  const name = LOWER.test(offer.name) ? offer.name[0].toLowerCase() + offer.name.slice(1) : offer.name;
  const text = { help: `Hire ${offer.name}`, seeds: `Buy ${name} seeds`, balloon: `Balloon: ${name}` }[offer.page] ?? (['barn', 'field'].includes(offer.id) ? offer.name : `Buy ${name}`);
  if (offer.page === 'seeds') return { text, how: offer.locked && offer.why ? `The seed store: ${offer.why[0].toLowerCase()}${offer.why.slice(1)}.` : `At the seed store by the path. ${offer.about}`, have: 0, of: offer.price, money: true, buy: offer.id, picture: offer.id, at: game.money >= offer.price ? 'cart' : undefined, ready: offer.locked ? '' : `Walk to the seed store and ${hands.tap}`, quiet };
  return { text, how: offer.locked && offer.why ? `${offer.why}.` : offer.about, have: 0, of: offer.price, money: true, buy: offer.id, picture: offer.picture ?? offer.id, ready: offer.locked ? '' : `${hands.shop} to buy it`, quiet };
}
export function goal(game, seen, device = 'keyboard') {
  const hands = HANDS[device];
  const next = plain(game, seen, hands);
  if (next.money) next.have = game.money;
  if (next.have < next.of || !next.money) next.ready = '';
  return next;
}
function errand(game, seen, hands) {
  const open = game.lands.map((_, k) => k).filter((k) => k < game.debt.won && !(game.lands[k].open && game.lands[k].sown));
  if (!open.length) return memory(game, hands);
  const i = open.find((k) => { const favor = game.lands[k].met && favorOf(game, k); return !favor || seen.held?.[favor.crop]; }) ?? open[0];
  const land = game.lands[i];
  const { name } = FARMS[i];
  const at = `farm${i}`;
  if (!land.met) return { text: `Say hello to ${name}`, have: 0, of: 1, at, picture: 'friend', how: `Grandpa's magic woke the farm. Follow the compass, and ${hands.tap} next to ${name}.` };
  if (!land.gave) { const { crop, many, all } = favorOf(game, i); const { many: called } = CROPS[crop]; return { text: `Bring ${name} ${all} ${called}`, have: all - many, of: all, at, quiet: true, picture: CROPS[crop].id, how: 'From your basket or your stand, it does not matter.' }; }
  if (!land.open) return { text: `Clear the weeds with ${name}`, have: CLUMPS.filter((_, k) => land.pulled >> k & 1).length, of: CLUMPS.length, at, quiet: true, picture: 'glove1', how: `Look at a clump and ${hands.use}. Then there is room for ${ROWS * ROWS} more plants.` };
  return { text: `Plant something at ${name}'s`, have: 0, of: 1, at, quiet: true, picture: 'sow1', how: `${name} waters it, picks it and brings the crops to your stand.` };
}
function memory(game, hands) {
  const canGrow = (k) => CROPS.findIndex(({ id }) => id === FARMS[k].crop) < game.seeds;
  const i = game.lands.findIndex((land, k) => k < game.debt.won && (!land.told || (land.told === 1 && canGrow(k))));
  if (i < 0) return null;
  const { name, crop } = FARMS[i];
  const { told, grown, brought } = game.lands[i];
  const { grow, tales } = TALES[i];
  const at = `farm${i}`;
  if (!told && grown < grow) return { text: `Grow ${grow} crops in ${name}'s field`, have: grown, of: grow, at, quiet: true, picture: CROPS[game.plain].id, how: `Keep it planted. ${name} has a story about grandpa for you when it is done.` };
  if (!told) return { text: `Hear ${name}'s story`, have: 0, of: 1, at, picture: 'letter', how: `${tales[0][0]}. Follow the compass and ${hands.tap} next to ${name}.` };
  return { text: `Bring ${name} ${GIFT} ${CROPS.find(({ id }) => id === crop).many}`, have: brought, of: GIFT, at, quiet: true, picture: crop, how: `Then you hear the rest of it: ${tales[1][0][0].toLowerCase()}${tales[1][0].slice(1)}.` };
}
export function chapter(game) {
  if (game.flown) return 'The end, and after';
  if (!game.stand) return 'Chapter 1: One last seed';
  const { won } = game.debt;
  return won ? `Chapter ${won + 2}: ${TALES[won - 1].chapter}` : 'Chapter 2: The roadside stand';
}
function plain(game, seen, hands) {
  if (!game.woke) return { text: 'Plant grandpa\'s last seed', have: 0, of: 1, at: 'tree', how: `${hands.move} At the bare soil, ${hands.use}.` };
  if (game.money >= BILL && !freed(game) && game.debt.heard) return { text: 'Pay grandpa\'s bill at the mailbox', have: 1, of: 1, at: 'mail', how: 'You have a billion dollars.' };
  while (game.step < FIRST.length && FIRST[game.step].done(game, seen) >= FIRST[game.step].of) game.step++;
  if (game.machines.tractor && !game.acres[0].turn) return { text: 'Plow grandpa\'s long field', have: game.acres[0].paid, of: 1, bar: true, at: 'out', picture: 'tractor', how: `It is past the road, with his last pumpkins on it. Follow the compass to the sign and ${hands.tap}.` };
  const first = FIRST[game.step];
  const bed = bedPrice(game);
  const dig = { text: 'Dig another bed', of: bed, money: true, at: 'next', quiet: true, how: 'More room for more crops.', ready: `Go there and ${hands.use}` };
  if ((!first || first.at === 'hill') && !ready(game) && !game.flown) {
    if (bed !== null && game.money >= bed) return dig;
    const job = errand(game, seen, hands);
    if (job) return job;
  }
  if (first?.buy) {
    const offer = offers(game).find((o) => o.id === first.buy);
    if (offer && offer.price !== null) return purchase(game, offer, hands);
  }
  if (first) {
    const how = first.how(hands);
    if (first.price) return { text: first.text, of: first.price, money: true, at: first.at, how, ready: `Go there and ${hands.use}` };
    return { text: first.text, have: Math.min(first.of, first.done(game, seen)), of: first.of, at: first.at, bar: first.bar, dollars: first.dollars, how };
  }
  if (game.flown) return { text: 'Nothing you have to do', have: 1, of: 1 };
  if (ready(game)) return { text: 'Your balloon is waiting on the hill', have: 1, of: 1, at: 'hill' };
  const offer = advise(game);
  if (bed !== null && (!offer || bed <= offer.price)) return dig;
  if (offer) return purchase(game, offer, hands, true);
  if (!freed(game)) return { text: 'Save up for grandpa\'s bill', of: BILL, money: true, quiet: true, how: 'One payment, and the whole valley is free.', ready: 'Pay it at the mailbox' };
  return { text: 'Enjoy the ranch', have: 1, of: 1 };
}
