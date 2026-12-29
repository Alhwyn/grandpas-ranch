import server from '../server/room.js';
import { honest } from './honest.mjs';
import { BEDS, CROPS, newGame, supply } from '../src/economy.js';
import { itemOf, rowOf } from '../src/rules/farm.js';
import { Beds } from '../src/rules/beds.js';

let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };
const open = ({ change = {}, basket = [], ripe = [], names = ['ann', 'ben'], code = 'TEST' } = {}) => {
  let time = 1e6;
  const sent = [];
  const streams = [];
  const room = {
    code, memory: {}, players: names.map((id) => ({ id })), now: () => time,
    send(message, { to } = {}) {
      const text = JSON.stringify(message);
      if (text.length > 16384) throw new Error('too big');
      sent.push({ to, ...JSON.parse(text) });
    },
    stream(bytes) { if (bytes.byteLength > 1024) throw new Error('too big'); streams.push(bytes); },
  };
  const game = { ...newGame(), ...change };
  const beds = new Beds(game);
  for (const i of ripe) Object.assign(beds.plots[i], { crop: 0, age: 1, over: 1, left: 1 });
  const say = (id, message) => { sent.length = 0; server.message(room, { id }, honest(room.memory.farm, id, JSON.parse(JSON.stringify(message)))); return [...sent]; };
  say('ann', { t: 'lay', rows: beds.plots.flatMap((plot, i) => (plot.crop >= 0 ? [rowOf(plot, i)] : [])) });
  const first = say('ann', { t: 'open', game, basket });
  const wait = (seconds) => { sent.length = 0; for (let t = 0; t < seconds * 30; t++) { time += 1000 / 30; server.tick(room); } return [...sent]; };
  const restart = () => { room.memory = { ...JSON.parse(JSON.stringify(room.memory)), turn: -1 }; };
  return { room, streams, say, wait, restart, first, get farm() { return room.memory.farm; } };
};
const got = (sent, id) => sent.filter(({ to, got }) => to === id && got).flatMap((m) => m.got);
const [a, b, c] = BEDS;

{
  const { say, first, farm, room } = open({ change: { beds: 3, money: 50, earned: 50, woke: true }, ripe: [a, b] });
  check('both get the farm when it opens', ['ann', 'ben'].every((id) => first.some(({ to, t }) => to === id && t === 'farm')));
  check('what is each player\'s own stays home', !('seed' in farm.game) && !('belt' in farm.game) && !('read' in farm.game));
  const one = say('ann', { t: 'pick', at: [a] });
  const two = say('ben', { t: 'pick', at: [a] });
  check('only one of two gets the same carrot', got(one, 'ann').length === 1 && got(two, 'ben').length === 0 && farm.game.picked === 1);
  check('the other sees it go', one.some(({ to, rows }) => to === 'ben' && rows.some(([i, crop]) => i === a && crop < 0)));
  check('and does not get the item', !one.some(({ to, got: g }) => to === 'ben' && g));
  say('ben', { t: 'pick', at: [b] });
  const before = farm.game.money;
  const sale = say('ben', { t: 'sell' });
  const paid = sale.find(({ to }) => to === 'ann');
  check('a sale pays into one pot, on both screens', farm.game.money > before && ['ann', 'ben'].every((id) => sale.find(({ to }) => to === id).game.money === farm.game.money), `$${before} to $${farm.game.money}`);
  check('both are told what it brought', paid.sold === farm.game.money - before && farm.game.earned === 50 + paid.sold);
  check('an empty basket sells for nothing', !say('ben', { t: 'sell' }).some(({ sold }) => sold));
  check('the other basket is untouched', farm.hands.ann.basket.length === 1);
  const planted = say('ann', { t: 'plant', at: [c], seed: 0 });
  check('a seed goes in for both', planted.filter(({ rows }) => rows.some(([i, crop]) => i === c && crop === 0)).length === 2);
  check('not twice', say('ben', { t: 'plant', at: [c], seed: 0 }).every(({ rows }) => !rows.length));
  check('water shows for both', say('ben', { t: 'water', at: [c] }).every(({ rows }) => rows.some(([i, , , wet]) => i === c && wet === 1)));
  check('no seeds, no planting', (say('ann', { t: 'plant', at: [a], seed: 3 }), farm.plots[a].crop < 0));
  farm.game.bag[CROPS[3].id] = 1;
  say('ann', { t: 'plant', at: [a, b], seed: 3 });
  check('one shared seed fills one bed', [a, b].filter((i) => farm.plots[i].crop === 3).length === 1 && farm.game.bag[CROPS[3].id] === 0);
  const { money } = farm.game;
  say('ann', { t: 'dig', at: [BEDS[3]] });
  say('ben', { t: 'dig', at: [BEDS[3]] });
  check('two dig the same bed, one pays', farm.game.beds === 4 && farm.game.money < money);
  farm.game.money = 0;
  say('ben', { t: 'dig', at: [BEDS[4]] });
  check('no money, no bed', farm.game.beds === 4);
  room.players.push({ id: 'cy' });
  const late = say('cy', { t: 'hello' });
  check('who comes late gets the farm as it is', late.every(({ to }) => to === 'cy') && late.at(-1).game.beds === 4 && late.filter(({ t }) => t === 'lay').flatMap(({ rows = [] }) => rows).length === farm.plots.filter(({ crop }) => crop >= 0).length);
  check('nobody can open it again', (say('ben', { t: 'open', game: newGame(), basket: [] }), room.memory.farm.game.beds === 4));
  for (const odd of [null, {}, { t: 'pick' }, { t: 'pick', at: 'x' }, { t: 'pick', at: [-1, 1e9, 'a', null, 1.5] }, { t: 'plant', at: [a], seed: 'x' }, { t: 'dig', at: [] }, { t: 'lay' }, { t: 'constructor' }]) say('ben', odd);
  check('odd messages do no harm', room.memory.farm.game.beds === 4);
}
{
  const { say, wait, restart, room } = open({ change: { beds: 2, earned: 5 }, code: 'GROW' });
  say('ann', { t: 'plant', at: [a], seed: 0 });
  const early = wait(CROPS[0].time / 2);
  check('nothing is ripe at half time', room.memory.farm.plots[a].age < 1 && early.every(({ rows }) => rows.length));
  restart();
  const news = wait(CROPS[0].time / 2 + 1);
  check('it ripens on time, also after a restart', ['ann', 'ben'].every((id) => news.some(({ to, rows }) => to === id && rows.some(([i, , age]) => i === a && age === 1))));
  check('few messages while growing', early.length < CROPS[0].time, `${early.length} in ${CROPS[0].time / 2} seconds`);
  restart();
  check('a basket outlives a restart', (say('ben', { t: 'pick', at: [a] }), restart(), room.memory.farm.hands.ben.basket.length === 1));
  check('coming back gives the basket back', say('ben', { t: 'hello' }).at(-1).basket.length === 1);
}
{
  const full = supply(newGame(), 'carry');
  const basket = Array.from({ length: full }, () => [0, 0, 0, 1, 1, 0, 1]);
  const { say, farm } = open({ change: { beds: 2, earned: 5 }, basket, ripe: [a], code: 'FULL' });
  check('a full basket takes no more', !got(say('ann', { t: 'pick', at: [a] }), 'ann').length && farm.plots[a].crop === 0, `${full} crops`);
  check('the basket comes along', itemOf(basket[0]).grown === 1 && farm.hands.ann.basket.length === full);
}
{
  const all = Array.from({ length: 96 }, (_, i) => i);
  const names = ['ann', 'ben', 'cy', 'di'];
  const { say, wait, farm, room } = open({ change: { beds: 16, fields: 6, earned: 1e6, money: 1e6, jobs: { keeper: 2, waterer: 3, picker: 3 } }, ripe: all, names, code: 'BIG' });
  let bag = 0;
  const helped = (sent) => sent.filter(({ to }) => to === 'ann').flatMap(({ events = [] }) => events).filter(([what]) => what === 'took').length;
  for (let k = 0; k < 400; k++) {
    const id = names[k % 4];
    const field = Math.floor(Math.random() * 6) * 16;
    const list = Array.from({ length: 6 }, () => field + Math.floor(Math.random() * 16));
    bag += got(say(id, { t: 'pick', at: list }), id).length;
    say(names[(k + 1) % 4], { t: 'plant', at: list, seed: 0 });
    if (k % 9 === 0) say(id, { t: 'sell' });
    if (k % 20 === 0) bag += helped(wait(3));
  }
  check('four players: every crop is picked once', farm.game.picked === bag, `${bag} crops`);
  const start = performance.now();
  wait(60);
  const cost = (performance.now() - start) / 60;
  check('a full farm is cheap to run', cost < 25, `${cost.toFixed(2)} ms a second`);
  check('and small to keep', JSON.stringify(room.memory).length < 100000, `${Math.round(JSON.stringify(room.memory).length / 1000)} KB`);
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
