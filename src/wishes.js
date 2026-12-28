import { CROPS, LUCK, FULL, GIANT, VALLEY, isFruit, short, worth } from './economy.js';
import { nameOf } from './rules/people.js';

const KINDS = {
  any: { of: [6, 10, 14], worth: 1, fits: () => true, why: ['is making soup for the whole road', 'is feeding a barn full of cousins', 'promised the school a harvest lunch', 'is trying grandma\'s old recipe'] },
  big: { of: [3, 5, 8], worth: FULL, fits: (item) => item.grown >= 1, word: 'full-grown', why: ['wants to win a bet at the fair', 'is painting them, life size', 'is baking the birthday pie', 'is showing the city cousins what real ones look like'] },
  golden: { of: [1, 2, 3], worth: LUCK[1].worth * 2, fits: (item) => item.luck > 0, word: 'golden', why: ['is asking someone to marry them', 'wants something shiny for the mantel', 'has a wedding on Sunday'] },
  giant: { of: [1, 1, 1], worth: LUCK[1].worth * GIANT * FULL, fits: (item) => Boolean(item.giant), word: 'giant', why: ['told everyone they once saw one. Nobody believes it', 'is building a float for the parade'] },
};
const PAYS = 5;

const any = (list) => list[Math.floor(Math.random() * list.length)];

export function newWish(game, growing) {
  const kinds = ['any', 'big', 'big'];
  if (game.lucky) kinds.push('golden');
  if (game.giants) kinds.push('giant');
  const last = game.wish?.kind;
  const kind = game.wishes === 0 ? 'any' : any(kinds.filter((k) => k !== last || k === 'big'));
  const crop = growing.length && kind === 'any' && Math.random() < 0.6 ? any(growing) : Math.max(0, game.seeds - 1 - Math.floor(Math.random() * Math.min(3, game.seeds)));
  const of = KINDS[kind].of[Math.min(2, Math.floor(game.wishes / 4))];
  return { kind, crop, of, have: 0, who: Math.floor(Math.random() * game.known), why: any(KINDS[kind].why), pays: Math.round(CROPS[crop].pays * of * KINDS[kind].worth * PAYS) };
}

export const hopeful = (plots) => [...new Set(plots.filter((plot) => plot.left > 3 && isFruit(plot.crop)).map((plot) => plot.crop))];
export const fits = (wish, item) => item.crop === wish.crop && KINDS[wish.kind].fits(item);
export function handsOver(wish, list) {
  if (wish.have >= wish.of) return null;
  const best = list.filter((item) => fits(wish, item)).sort((a, b) => worth(a) - worth(b))[0];
  if (!best) return null;
  list.splice(list.indexOf(best), 1);
  wish.have++;
  return best;
}
export function granted(game) {
  game.wishes++;
  game.known = Math.min(VALLEY, game.known + 1);
  game.wish = null;
}
export function wishText({ kind, crop, of }) {
  const { name, many } = CROPS[crop];
  return `${of} ${KINDS[kind].word ? `${KINDS[kind].word} ` : ''}${of > 1 ? many : name.toLowerCase()}`;
}
export const wishStory = (wish) => `${nameOf(wish.who)} ${wish.why}, and hopes for ${wishText(wish)}. It pays $${short(wish.pays)}.`;
