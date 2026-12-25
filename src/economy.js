// Every crop, price and job. All game numbers live here.
import { FARMS } from './place.js';
import { tune } from './tuning.js';

// packet: to unlock. seed: each planting. pays: at the truck; the stand pays STAND times as much.
// time: seconds to grow. again: seconds until it bears once more, for plants that are picked TIMES times.
export const CROPS = [
  { id: 'carrot', name: 'Carrot', many: 'carrots', packet: 0, seed: 0, pays: 5, time: 11 },
  { id: 'strawberry', name: 'Strawberry', many: 'strawberries', packet: 80, seed: 12, pays: 11, time: 18, again: 9 },
  { id: 'corn', name: 'Corn', many: 'corn', packet: 600, seed: 14, pays: 42, time: 22 },
  { id: 'tomato', name: 'Tomato', many: 'tomatoes', packet: 7500, seed: 130, pays: 105, time: 26, again: 12 },
  { id: 'pumpkin', name: 'Pumpkin', many: 'pumpkins', packet: 110000, seed: 400, pays: 1150, time: 32 },
  { id: 'sunflower', name: 'Sunflower', many: 'sunflowers', packet: 1000000, seed: 2500, pays: 6500, time: 38 },
  { id: 'watermelon', name: 'Watermelon', many: 'watermelons', packet: 13000000, seed: 22000, pays: 62000, time: 45 },
  { id: 'cloudberry', name: 'Cloudberry', many: 'cloudberries', packet: 180000000, seed: 400000, pays: 330000, time: 54, again: 15 },
];
export const TIMES = 5;
export const STAND = 2;
export const LUCK = [{ name: '', worth: 1 }, { name: 'Golden', worth: 6 }, { name: 'Rainbow', worth: 20 }];

// A ripe crop left standing goes on growing until it is worth FULL times as much.
export const FULL = 3;
const SWELL = 1.2; // how long that takes, in times of its growing time
export const swellTime = (crop) => (CROPS[crop].again ?? CROPS[crop].time) * SWELL;
// Four full-grown neighbours of one kind, one of them golden, join into a giant. All four turn golden with it.
export const GIANT = 2.2; // times one golden one
export const FOND = 1.5; // times the price, for a favourite
export const RUN = { each: 0.02, most: 0.5, time: 1.5 }; // more for every pick in a row

export const FIELD_PRICES = [0, 300, 13000, 270000, 4000000, 52000000];
export const STAND_PRICE = 150;

export const JOBS = [
  { id: 'keeper', name: 'Shopkeeper', about: 'Serves people at the stand.', price: 1000, more: 20, most: 2, who: ['Marge', 'Otis'], look: [2, 9] },
  { id: 'waterer', name: 'Waterer', about: 'Waters everything that is growing.', price: 2500, more: 38, most: 3, who: ['Benny', 'Lou', 'Fern'], look: [5, 11, 12] },
  { id: 'picker', name: 'Picker', about: 'Picks what is full grown. Leaves the special ones for you.', price: 15000, more: 40, most: 3, who: ['Rosa', 'Hank', 'Junie'], look: [8, 15, 22] },
  { id: 'planter', name: 'Planter', about: 'Plants whichever seed you have chosen.', price: 30000, more: 40, most: 3, who: ['Walt', 'Ida', 'Percy'], look: [13, 20, 27] },
];

export const SUPPLIES = [
  { id: 'boots', name: 'Quick boots', about: 'Walk and run faster.', prices: [150, 20000], values: [1, 1.2, 1.4] },
  { id: 'reach', name: 'Wide tools', about: 'Plant, water and pick the plants around it too.', prices: [2400, 480000], values: [0, 1.8, 2.5] },
  { id: 'soil', name: 'Rich soil', about: 'More golden and rainbow crops.', prices: [3800, 320000, 13000000], values: [1, 1.5, 2, 2.5] },
];

export const PARTS = [
  { id: 'basket', name: 'The basket', about: 'Willow, big enough for one more.', price: 480000 },
  { id: 'ropes', name: 'The ropes', about: 'Forty of them. Grandpa had tied three.', price: 11000000 },
  { id: 'burner', name: 'The burner', about: 'Polished brass. It roars.', price: 60000000 },
  { id: 'cloth', name: 'The cloth', about: 'Sewn by half the valley.', price: 700000000 },
];

// Grandpa's debt, one part for each neighbor he signed for. A billion dollars in all, interest included.
export const NOTES = [400, 20000, 600000, 25000000, 974379600];
export const VALLEY = 100; // people to get to know

export const newGame = () => ({
  money: 20, earned: 0, time: 0, picked: 0, served: 0, lucky: 0, known: 0, visits: 0,
  seeds: 1, seed: 0, fields: 1, stand: false, jobs: { keeper: 0, waterer: 0, picker: 0, planter: 0 },
  supplies: { boots: 0, reach: 0, soil: 0 }, parts: 0, read: [], flown: false, step: 0,
  ripened: 0, full: 0, giants: 0, bestRun: 0, wishes: 0, wish: null,
  // What grandpa owed: parts settled, paid towards the next, and how things stand with the tax man.
  debt: { won: 0, paid: 0, fees: 0, heard: 0, due: 0, recent: 0, tags: 0, joined: null },
});

export const supply = (game, id) => SUPPLIES.find((s) => s.id === id).values[game.supplies[id]];
export const crew = (game) => JOBS.every((job) => game.jobs[job.id] > 0);
export const freed = (game) => game.debt.won === FARMS.length;
export const owed = (game) => (freed(game) ? 0 : NOTES[game.debt.won] + game.debt.fees - game.debt.paid);
export const owedInAll = (game) => owed(game) + NOTES.slice(game.debt.won + 1).reduce((a, b) => a + b, 0);
export const ready = (game) => game.parts === PARTS.length && crew(game) && (freed(game) || game.flown);
// Every family that comes home shares its seed: crops grow this much faster.
export const pace = (game) => 1 + 0.08 * game.debt.won;

// Everything for sale, in the order the catalogue shows it. `price` is null once there is no more to buy.
export function offers(game) {
  const list = [];
  CROPS.forEach((crop, i) => {
    if (i > 0) list.push({ page: 'seeds', id: crop.id, name: crop.name, price: i < game.seeds ? null : crop.packet, hidden: i > game.seeds + 1, locked: i > game.seeds,
      about: `${crop.again ? `Pick it ${TIMES} times. ` : ''}Seed $${short(crop.seed)}, sells for $${short(crop.pays)}.` });
  });
  for (const job of JOBS) {
    const n = game.jobs[job.id];
    list.push({ page: 'help', id: job.id, name: n < job.most ? `${job.who[n]}, ${job.name.toLowerCase()}` : job.name, about: job.about, count: n, most: job.most,
      price: n < job.most ? job.price * job.more ** n : null, locked: !game.stand, why: 'Fix the stand first' });
  }
  list.push({ page: 'ranch', id: 'stand', name: 'Roadside stand', about: `People pay ${STAND} times what the truck does.`, price: game.stand ? null : STAND_PRICE });
  list.push({ page: 'ranch', id: 'field', name: 'Clear a field', about: 'Room for 16 more plants.', count: game.fields, most: FIELD_PRICES.length, price: FIELD_PRICES[game.fields] ?? null });
  for (const s of SUPPLIES) list.push({ page: 'ranch', id: s.id, name: s.name, about: s.about, count: game.supplies[s.id], most: s.prices.length, price: s.prices[game.supplies[s.id]] ?? null });
  PARTS.forEach((part, i) => list.push({ page: 'balloon', id: part.id, name: part.name, about: part.about, price: i < game.parts ? null : part.price, locked: i > game.parts, why: 'One piece at a time' }));
  return list;
}

export function buy(game, id) {
  const offer = offers(game).find((o) => o.id === id);
  if (!offer || offer.price === null || offer.locked || game.money < offer.price) return false;
  game.money -= offer.price;
  if (offer.page === 'seeds') game.seed = game.seeds++;
  else if (offer.page === 'help') game.jobs[id]++;
  else if (offer.page === 'balloon') game.parts++;
  else if (id === 'stand') { game.stand = true; game.known = 3; } else if (id === 'field') game.fields++;
  else game.supplies[id]++;
  return true;
}

// One picked thing. `size` is 1 for an ordinary one.
export function roll(game, rainbow) {
  if (++game.ripened === 24) return 1; // the first golden one is a promise
  const lucky = tune.luck * supply(game, 'soil');
  const pick = Math.random();
  const chance = (rainbow ? 0.06 : 0.002) * lucky;
  return pick < chance ? 2 : pick < chance + 0.015 * lucky ? 1 : 0;
}
export const rollSize = () => 0.85 + Math.random() * 0.35;
// Rain can turn a waiting crop golden, and a rainbow can turn a golden one. The chance each second.
export const touch = (game, luck, raining, rainbow) => tune.luck * Math.sqrt(supply(game, 'soil')) * (luck === 0 && raining ? 0.003 : luck === 1 && rainbow ? 0.007 : 0);
export const worth = (item) => Math.max(1, Math.round(CROPS[item.crop].pays * item.size * LUCK[item.luck].worth * (1 + (FULL - 1) * (item.grown ?? 0)) * (item.giant ? GIANT : 1) * (item.more ?? 1)));

export const arrivalGap = (game) => Math.max(1.1, 9 / (1 + game.known / 7)) / tune.visitors;
export const orderSize = (game) => 1 + Math.floor(Math.random() * (2.5 + game.known / 14));

export function short(n) {
  if (n < 10000) return Math.floor(n).toLocaleString('en-US');
  const [size, unit] = n < 1e6 ? [1e3, 'K'] : n < 1e9 ? [1e6, 'M'] : [1e9, 'B'];
  const v = Math.floor(n / size * 100) / 100;
  return `${v >= 100 ? Math.floor(v) : v >= 10 ? Math.floor(v * 10) / 10 : v}${unit}`;
}
