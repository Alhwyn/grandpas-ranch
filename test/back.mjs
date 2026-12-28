import server from '../server/room.js';
import { newGame } from '../src/economy.js';

let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };
const KEY = '3f0c4a52-7d1e-4a1b-9a57-0d2f4be1c001';
const stored = new Map();
let time = 1e6;
const shared = {
  down: false,
  async get(name) { if (this.down) throw new Error('down'); return structuredClone(stored.get(name) ?? null); },
  async set(name, value) { if (this.down) throw new Error('down'); stored.set(name, JSON.parse(JSON.stringify(value))); },
  async delete(name) { stored.delete(name); },
};
const open = (code) => {
  const sent = [];
  const room = {
    code, shared, max: 4, memory: {}, players: [], now: () => time,
    send(message, { to } = {}) { sent.push({ to, ...JSON.parse(JSON.stringify(message)) }); },
    stream() {},
    remove({ id }, why) { room.players = room.players.filter((one) => one.id !== id); sent.push({ to: id, removed: why }); },
  };
  const take = async (work) => { sent.length = 0; await work(); return [...sent]; };
  return {
    room,
    get farm() { return room.memory.farm; },
    come: (id) => take(() => { room.players.push({ id }); return server.join(room, { id }); }),
    go: (id) => take(() => { room.players = room.players.filter((one) => one.id !== id); return server.leave(room, { id }); }),
    say: (id, message) => take(() => server.message(room, { id }, JSON.parse(JSON.stringify(message)))),
    wait: (seconds) => take(async () => { for (let t = 0; t < seconds * 30; t++) { time += 1000 / 30; await server.tick(room); } }),
  };
};
const start = async (code, change = {}, more = {}) => {
  const one = open(code);
  await one.come('ann');
  await one.say('ann', { t: 'open', key: KEY, game: { ...newGame(), woke: true, beds: 6, money: 100, earned: 100, ...change }, basket: [], ...more });
  return one;
};
const farmFor = (sent, id) => sent.find((m) => m.t === 'farm' && (!m.to || m.to === id));

{
  const a = await start('AAA111', { stand: true });
  await a.come('ben');
  await a.say('ben', { t: 'hello' });
  await a.go('ann');
  await a.wait(5);
  a.farm.game.money += 500;
  await a.wait(130);
  check('a farm in use is stored now and then', stored.get(`farm-${KEY}`)?.farm.game.money === a.farm.game.money && stored.get(`farm-${KEY}`).room === 'AAA111', `${JSON.stringify([...stored.values()][0]).length} bytes`);
  await a.go('ben');
  a.farm.game.money += 1;
  await a.come('ben');
  await a.go('ben');
  check('and when the last one leaves', stored.get(`farm-${KEY}`).farm.game.money === a.farm.game.money);
  const { money } = a.farm.game;
  await a.come('ann');
  const back = farmFor(await a.say('ann', { t: 'open', key: KEY, game: { ...newGame(), money: 1 }, basket: [] }), 'ann');
  check('the owner comes back to the newer farm', back.game.money === money && back.owner === 'ann', `$${back.game.money}`);
  await a.go('ann');
  time += 48 * 3600000;
  const b = await start('BBB222', { money: 1 }, { back: true });
  check('a day later a new room opens with the same farm', b.farm.game.money === money && b.farm.game.stand, `$${b.farm.game.money}`);
  check('and it is the new room\'s now', stored.get(`farm-${KEY}`).room === 'BBB222');
  await a.come('ben');
  const moved = await a.wait(130);
  check('the old room closes', moved.some(({ t, why }) => t === 'over' && why === 'moved') && a.room.memory.over === 'moved');
  check('who comes to it later hears so', (await a.say('ben', { t: 'hello' })).some(({ t, why, to }) => t === 'over' && why === 'moved' && to === 'ben'));
  check('and it can\'t write over the new one', stored.get(`farm-${KEY}`).room === 'BBB222');
  await b.come('ben');
  b.room.memory.farm.hands.ben = { basket: [{ crop: 0, luck: 0, marks: 0, size: 1, grown: 1, more: 1 }], run: 0, at: 0 };
  b.room.memory.turn = -1;
  const crates = b.farm.stock[0].length;
  check('a friend can\'t take the farm home', !(await b.say('ben', { t: 'home' })).length && !(await b.say('ben', { t: 'home', key: 'x'.repeat(36) })).length && !b.room.memory.over);
  const home = await b.say('ann', { t: 'home', key: KEY });
  check('the owner can', farmFor(home, 'ann')?.home === true && home.some(({ t, to, why }) => t === 'over' && to === 'ben' && why === 'home'));
  check('what a friend carried goes to the stand', b.farm.stock[0].length === crates + 1, `${b.farm.stock[0].length} in the crate`);
  check('nothing is left behind', stored.size === 0);
  const { money: last } = b.farm.game;
  await b.wait(20);
  await b.say('ben', { t: 'sell' });
  check('a closed farm stands still', b.farm.game.money === last);
  check('a lost answer can be asked for again', farmFor(await b.say('ann', { t: 'open', key: KEY, game: newGame(), basket: [] }), 'ann')?.home === true);
}
{
  const a = await start('CCC333');
  for (const id of ['ben', 'cy', 'dee']) await a.come(id);
  check('four fit', a.room.players.length === 4);
  await a.go('ann');
  const sent = await a.come('eve');
  check('the owner\'s place stays free', sent.some(({ to, removed }) => to === 'eve' && removed === 'full') && a.room.players.length === 3);
  await a.come('ann');
  check('so the owner always gets in', a.room.players.length === 4);
}
{
  const a = await start('DDD444');
  a.room.memory.farm.hands.ann = { basket: [{ crop: 0, luck: 0, marks: 0, size: 1, grown: 1, more: 1 }], run: 0, at: 0 };
  a.room.memory.turn = -1;
  await a.go('ann');
  await a.come('ann-on-a-phone');
  const back = farmFor(await a.say('ann-on-a-phone', { t: 'hello', key: KEY }), 'ann-on-a-phone');
  check('an owner with another id keeps the basket', back.basket.length === 1 && back.owner === 'ann-on-a-phone');
  shared.down = true;
  await a.wait(130);
  await a.go('ann-on-a-phone');
  check('a failing store doesn\'t stop the farm', !a.room.memory.over && Boolean(a.farm));
  shared.down = false;
}
{
  const a = open('EEE555');
  await a.come('ann');
  await a.say('ann', { t: 'open', game: newGame(), basket: [] });
  await a.wait(130);
  await a.go('ann');
  check('without a key nothing is stored', ![...stored.values()].some(({ room }) => room === 'EEE555') && Boolean(a.farm));
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
