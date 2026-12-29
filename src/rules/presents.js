import { BILL, CROPS, advise, isFruit, offers } from '../economy.js';

export const PRESENTS = ['seeds', 'coins', 'golden'];
const SEEDS = 3;
const TOUCHED = 5;
const SHARE = 4;
const LEAST = 500;

export const dayName = (date = new Date()) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
export const presentOf = (count) => PRESENTS[count % PRESENTS.length];
export const isDue = (record, day) => record?.day !== day;

export function taken(record, gift, day, token) {
  if (gift === 'welcome') return record?.welcome ? undefined : { count: 0, ...record, v: 1, welcome: day, token };
  return isDue(record, day) ? { ...record, v: 1, day, count: (record?.count ?? 0) + 1, token } : undefined;
}

function nextFruit(game) {
  const fruits = CROPS.filter((_, i) => isFruit(i));
  const later = fruits.filter(({ from }) => from > game.seeds).sort((a, b) => a.from - b.from);
  return later[0] ?? fruits.sort((a, b) => b.pays - a.pays)[0];
}

function rounded(amount) {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(amount)) - 1);
  return Math.round(amount / step) * step;
}

export function coinsFor(game) {
  const open = offers(game).filter(({ price, locked, hidden }) => price && !locked && !hidden).map(({ price }) => price);
  const next = advise(game)?.price ?? Math.min(...open, BILL / 100);
  return rounded(Math.max(20, next / SHARE, Math.min(game.earned, BILL) / LEAST));
}

export function give(game, present) {
  if (present === 'seeds') {
    const { id, name } = nextFruit(game);
    game.bag[id] = (game.bag[id] ?? 0) + SEEDS;
    return { picture: id, many: SEEDS, name: name.toLowerCase() };
  }
  if (present === 'coins') {
    const coins = coinsFor(game);
    game.money += coins;
    return { picture: 'coin', many: coins };
  }
  game.touched += TOUCHED;
  return { picture: 'golden', many: game.touched };
}
