import server from '../server/room.js';
import { honest } from './honest.mjs';
import { BEDS, CROPS, newGame } from '../src/economy.js';
import { Beds } from '../src/rules/beds.js';
import { itemOf, rowOf } from '../src/rules/farm.js';
import { unpackPlaces } from '../src/rules/staff.js';

let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };
const carrot = [0, 0, 0, 1, 1, 0, 1];
const names = ['ann', 'ben'];
const open = (change, { basket = [], crates = [], ripe = [], sky, code }) => {
  let time = 1e6;
  let sent = [];
  let streams = [];
  let last = null;
  const places = () => (last ? unpackPlaces(last).places : null);
  let biggest = 0;
  const room = {
    code, memory: {}, players: names.map((id) => ({ id })), now: () => time,
    send(message, { to } = {}) { const text = JSON.stringify(message); biggest = Math.max(biggest, text.length); if (text.length > 16384) throw new Error('too big'); sent.push({ to, ...JSON.parse(text) }); },
    stream(bytes) { if (bytes.byteLength > 1024) throw new Error('too big'); streams.push(bytes); last = bytes; },
  };
  const game = { ...newGame(), woke: true, stand: true, ...change };
  const beds = new Beds(game);
  for (const i of ripe) Object.assign(beds.plots[i], { crop: 0, age: 1, over: 1, left: 1 });
  const say = (id, message) => { sent = []; server.message(room, { id }, honest(room.memory.farm, id, JSON.parse(JSON.stringify(message)), places())); return sent; };
  say('ann', { t: 'lay', rows: ripe.map((i) => rowOf(beds.plots[i], i)) });
  say('ann', { t: 'lay', crates });
  const first = say('ann', { t: 'open', game, basket, sky });
  const wait = (seconds) => { sent = []; streams = []; for (let k = 0; k < seconds * 30; k++) { time += 1000 / 30; server.tick(room); } return { sent, streams }; };
  const restart = () => { room.memory = { ...JSON.parse(JSON.stringify(room.memory)), turn: -1 }; };
  return { room, first, say, wait, restart, get farm() { return room.memory.farm; }, get biggest() { return biggest; } };
};
const events = (sent, id, what) => sent.filter(({ to }) => to === id).flatMap(({ events: all = [] }) => all).filter(([name]) => name === what);
const looks = (sent, id) => {
  const people = new Map();
  for (const message of sent) {
    if (message.to !== id || !message.people) continue;
    const { rows = message.people, gone = [] } = message.people;
    for (const row of rows) people.set(row[0], row);
    for (const one of gone) people.delete(one);
  }
  return people;
};
const own = (sent, id, key) => sent.filter((message) => message.to === id && message[key] !== undefined).map((message) => message[key]);
const heard = (sent, what) => names.every((id) => events(sent, id, what).length === 1);

{
  const { say, wait, farm } = open({ beds: 16, stand: true, earned: 100, money: 1000, known: 5 }, { code: 'SHOP' });
  const sent = say('ann', { t: 'buy', what: 'strawberry' });
  check('one buys a seed packet, both hear it', heard(sent, 'bought') && farm.game.seeds === 2 && farm.game.bag.strawberry === 16 && farm.game.money === 940, `$${farm.game.money}`);
  check('the same packet is not sold twice', own(say('ben', { t: 'buy', what: 'strawberry' }), 'ben', 'refused').length === 1 && farm.game.money === 940);
  farm.game.money = 10;
  const both = [say('ann', { t: 'buy', what: 'field' }), say('ben', { t: 'buy', what: 'field' })];
  check('what is too dear stays in the shop', both.every((all) => events(all, 'ann', 'bought').length === 0) && farm.game.fields === 1);
  farm.game.money = 1e6;
  const { goods } = farm.game.cart;
  const day = wait(1).sent;
  check('the seed store has fruit for both', farm.game.cart.goods.length > 0 && names.every((id) => own(day, id, 'game').some(({ cart }) => cart?.goods.length) || goods.length));
  const [fruit] = farm.game.cart.goods;
  const { left } = fruit;
  for (let i = 0; i <= left; i++) say(names[i % 2], { t: 'buy', what: fruit.id });
  check('the last fruit seed is sold once', fruit.left === 0 && farm.game.bag[fruit.id] === left, `${left} sold`);
  say('ann', { t: 'buy', what: 'picker' });
  check('a hired helper comes to work', farm.game.jobs.picker === 1 && [...looks(wait(1).sent, 'ben').values()].some(([, kind]) => kind === 'picker'));
  say('ben', { t: 'buy', what: 'barn' });
  check('the barn brings its robot', farm.game.barn === 1 && [...looks(wait(1).sent, 'ann').values()].some(([, kind]) => kind === 'robot'));
  farm.game.money = 1e8;
  say('ann', { t: 'buy', what: 'egg-speckled' });
  check('one egg fits in the nest', Boolean(farm.game.nest) && own(say('ben', { t: 'buy', what: 'egg-speckled' }), 'ben', 'refused').length === 1);
  check('odd asks buy nothing', [undefined, 'mud', 'constructor', 7, null, {}].every((what) => own(say('ben', { t: 'buy', what }), 'ben', 'refused').length === 1));
  farm.game.clock = 299;
  const { day: today } = farm.game.cart;
  check('new seeds come in the morning', events(wait(3).sent, 'ben', 'shelves').length >= 1 && farm.game.cart.day === today + 1);
}
{
  const { say, wait, farm, restart } = open({ stand: true, earned: 900, money: 500, seeds: 2, known: 9, served: 30 }, { basket: Array.from({ length: 30 }, () => carrot), code: 'WISH' });
  check('someone makes a wish', heard(wait(8).sent, 'wished') && farm.game.wish.of === 6, JSON.stringify(farm.game.wish));
  farm.game.wish.crop = 0;
  const { money, known } = farm.game;
  const { pays } = farm.game.wish;
  const made = say('ann', { t: 'stock' });
  check('one brings it, both hear the thanks', heard(made, 'granted') && farm.game.wishes === 1 && !farm.game.wish && farm.game.money === money + pays && farm.game.known === known + 1);
  check('the rest goes to the crates', farm.stock[0].length === 24 && farm.hands.ann.basket.length === 0);
  check('no farm wakes before the bill is read', farm.game.debt.won === 0 && (farm.game.earned = 2000) && events(wait(2).sent, 'ann', 'awake').length === 0);
  check('one reads the bill for both', heard(say('ben', { t: 'heard' }), 'heard') && farm.game.debt.heard === 1 && events(say('ann', { t: 'heard' }), 'ann', 'heard').length === 0);
  farm.game.earned = 100000;
  const woke = wait(15).sent;
  check('farms wake one after the other', names.every((id) => events(woke, id, 'awake').map(([, i]) => i).join() === '0,1') && farm.game.debt.won === 2);
  check('their people come', [...looks(woke, 'ben').values()].filter(([, kind]) => kind === 'neighbor').length === 2);
  check('the bill waits for the money', own(say('ann', { t: 'pay' }), 'ann', 'refused').length === 1 && !farm.game.debt.done);
  restart();
  wait(1);
}
{
  const jobs = { keeper: 1, waterer: 1, picker: 1 };
  const world = open({ beds: 16, fields: 3, stand: true, earned: 2e9, money: 1e9 + 5, known: 40, parts: 3, jobs, debt: { won: 4, heard: 1, done: false } }, { ripe: BEDS.slice(0, 16), code: 'BILL' });
  const { say, wait, restart } = world;
  const paid = say('ann', { t: 'pay' });
  check('one pays, both see it', heard(paid, 'paid') && world.farm.game.debt.done && world.farm.game.money === 5);
  check('it is paid once', own(say('ben', { t: 'pay' }), 'ben', 'refused').length === 1 && world.farm.game.money === 5);
  wait(2);
  restart();
  wait(9);
  const { game } = world.farm;
  check('the color comes back, also over a restart', game.debt.won === 5 && world.farm.sky.kind === 'bow' && world.farm.plots.slice(0, 16).filter(({ crop }) => crop >= 0).every(({ luck }) => luck === 2));
  check('nobody flies in half a balloon', (say('ann', { t: 'board' }), !world.farm.moments.flight));
  game.money = 2e6;
  say('ben', { t: 'buy', what: 'cloth' });
  for (const id of names) say(id, { t: 'here', at: [0, 8, 0], weed: -1 });
  const up = heard(say('ann', { t: 'board' }), 'boarded');
  wait(5);
  check('the balloon waits for the other', up && world.farm.moments.flight.wait > 10);
  say('ben', { t: 'board' });
  const rose = wait(3).sent;
  check('with everyone aboard it lifts', names.every((id) => own(rose, id, 'world').some(({ flight }) => flight?.up && flight.aboard.join() === 'ann,ben')));
  say('ann', { t: 'land', what: 'ended' });
  check('the first one home has seen the ending', world.farm.game.flown && world.farm.moments.flight.aboard.join() === ',ben');
  world.room.players = [{ id: 'ann' }];
  server.leave(world.room, { id: 'ben' });
  check('who leaves is not up there any more', !world.room.memory.farm.moments.flight);
  say('ann', { t: 'board' });
  say('ann', { t: 'land' });
  check('climbing out keeps it on the ground', !world.farm.moments.flight);
  check('odd asks do no harm', [{ t: 'land' }, { t: 'land', what: 'ended' }, { t: 'heard' }, { t: 'pay' }].every((ask) => { try { say('ann', ask); return true; } catch { return false; } }));
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
