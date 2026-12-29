import server from '../server/room.js';
import { BEDS, CROPS, newGame, span } from '../src/economy.js';
import { STAND, TRUCK, plotX, plotZ } from '../src/place.js';
import { Beds } from '../src/rules/beds.js';
import { rowOf } from '../src/rules/farm.js';

let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };
const carrot = [0, 0, 0, 1, 1, 0, 1];
const open = (code, change = {}, { ripe = [], basket = [], first = 'ann' } = {}) => {
  let time = 1e6;
  let sent = [];
  const room = {
    code, memory: {}, players: [{ id: 'ann' }, { id: 'eve' }], now: () => time,
    send(message, { to } = {}) { sent.push({ to, ...JSON.parse(JSON.stringify(message)) }); },
    stream() {},
  };
  const game = { ...newGame(), woke: true, ...change };
  const beds = new Beds(game);
  for (const i of ripe) Object.assign(beds.plots[i], { crop: 0, age: 1, over: 1, left: 1 });
  const say = (id, message) => { sent = []; server.message(room, { id }, JSON.parse(JSON.stringify(message))); return sent; };
  const wait = (seconds, each) => { for (let k = 0; k < Math.round(seconds * 30); k++) { time += 1000 / 30; each?.(k); server.tick(room); } };
  say(first, { t: 'lay', rows: ripe.map((i) => rowOf(beds.plots[i], i)) });
  say(first, { t: 'open', game, basket });
  return { room, say, wait, get farm() { return room.memory.farm; } };
};
const at = (i) => [plotX(i), plotZ(i), 0];
const field = (n) => Array.from({ length: 16 }, (_, i) => n * 16 + i);
const everything = field(0).concat(field(1), field(2), field(3), field(4), field(5));
const rich = { fields: 6, beds: 16, earned: 1e6, stand: true };

{
  const { say, farm } = open('FAR', rich, { ripe: everything });
  say('eve', { t: 'pick', at: [0] });
  check('nothing is picked by someone who never said where they are', farm.game.picked === 0);
  say('eve', { t: 'here', at: [0, 13, 0] });
  say('eve', { t: 'pick', at: field(5) });
  check('nothing is picked from across the farm', farm.game.picked === 0);
  say('eve', { t: 'pick', at: field(5), from: at(80) });
  check('saying you are there at once does not help', farm.game.picked === 0, `picked ${farm.game.picked}`);
}
{
  const { say, wait, farm } = open('RUN', rich);
  say('eve', { t: 'here', at: [0, 13, 0] });
  wait(1);
  let far = 0;
  let was = { ...farm.fair.eve };
  const start = { ...was };
  for (let k = 0; k < 40; k++) { wait(0.1); say('eve', { t: 'here', at: [k % 2 ? 70 : -70, 13, 0] }); far += Math.hypot(farm.fair.eve.x - was.x, farm.fair.eve.z - was.z); was = { ...farm.fair.eve }; }
  check('jumping about is no faster than running', far < 8.5 * 1.15 * 5.1, `${far.toFixed(1)} in 5 seconds`);
  check('and she did move', start.x !== was.x);
}
{
  const { say, wait, farm } = open('LOST', rich);
  say('ann', { t: 'here', at: [0, 13, 0] });
  wait(12);
  say('ann', { t: 'here', at: [0, -60, 0] });
  check('who was offline for a while is where they ran to', farm.fair.ann.z === -60);
}
{
  const { say, wait, farm } = open('FAST', { ...rich, supplies: { ...newGame().supplies, carry: 4 } }, { ripe: field(0) });
  say('eve', { t: 'here', at: at(5) });
  let plucked = 0;
  wait(10, (k) => { const i = k % 16; Object.assign(farm.plots[i], { crop: 0, age: 1, over: 1, left: 1 }); say('eve', { t: 'pick', at: [i] }); plucked = farm.game.picked; });
  const most = Math.ceil((10 * 1.15 + 4) / span(farm.game, 'pick'));
  check('picking takes the time it takes', plucked > 9 && plucked <= most, `${plucked} in 10 seconds, at most ${most}`);
}
{
  const { say, farm } = open('ONCE', rich, { ripe: field(0) });
  Object.assign(farm.plots[0], { part: 0, luck: 1 });
  for (const i of [1, 4, 5]) Object.assign(farm.plots[i], { part: 0, luck: 1 });
  say('eve', { t: 'pick', at: [0, 0, 0, 1, 4, 5], from: at(5) });
  check('one pull is one pull at a giant', farm.game.giants === 0 && farm.plots[0].tug === 1);
}
{
  const { say, farm } = open('WIDE', { ...rich, supplies: { ...newGame().supplies, carry: 4 } }, { ripe: field(0) });
  say('eve', { t: 'pick', at: field(0), from: [7, -3, 0] });
  check('bare hands take one crop at a time', farm.game.picked === 1, `${farm.game.picked}`);
  farm.game.tools.glove = 2;
  say('ann', { t: 'pick', at: [5, ...field(0)], from: at(5) });
  check('better gloves take the ones beside it', farm.game.picked > 3 && farm.game.picked < 7, `${farm.game.picked - 1}`);
}
{
  const { say, farm } = open('SELL', rich);
  farm.hands.eve = { basket: [{ crop: 0, luck: 0, marks: 0, size: 1, grown: 1, more: 1 }], run: 0, at: 0 };
  say('eve', { t: 'here', at: [-40, -40, 0] });
  for (const t of ['sell', 'stock']) say('eve', { t });
  check('no selling from the other end of the farm', farm.game.money === 0 && farm.hands.eve.basket.length === 1);
  const other = open('SOLD', rich, { basket: [carrot] });
  other.say('ann', { t: 'sell', from: [TRUCK.x, TRUCK.z, 0] });
  check('selling at the truck works', other.farm.game.money > 0);
}
{
  const { say, farm, room } = open('ODD', { beds: 6, earned: 10, money: 10 });
  say('eve', { t: 'here', at: at(BEDS[0]) });
  for (const seed of ['map', 'length', 'constructor', '0', 1.5, -1, null, [0], {}]) say('eve', { t: 'plant', at: [BEDS[0]], seed });
  check('only real seeds go in the ground', farm.plots[BEDS[0]].crop === -1 && farm.game.plain === 0, JSON.stringify(farm.game.plain));
  const before = JSON.stringify(farm.game);
  const wish = { money: 1e12, touched: 999, scarecrow: true, seeds: 8, debt: { done: true } };
  for (const t of ['open', 'farm', 'new', 'lay', 'game', 'set', 'here', 'hello', 'buy', 'stock', 'land', 'kept', 'home']) say('eve', { t, ...wish, game: { ...newGame(), ...wish }, basket: [], rows: [[0, 7, 1, 1, 2, 1, 1, 1, -1, 0, 0]], key: 'x'.repeat(36) });
  check('a friend can\'t write money, luck or the scarecrow', JSON.stringify(farm.game) === before && room.memory.owner === 'ann');
}
{
  const { room } = open('FIRST', { money: 5 }, { first: 'eve' });
  check('only who made the room brings the farm', !room.memory.farm && !room.memory.laid);
}
{
  const { say } = open('ASK', rich, { ripe: everything });
  let answers = 0;
  for (let k = 0; k < 30; k++) if (say('eve', { t: 'hello' }).some(({ t }) => t === 'farm')) answers++;
  check('asking for the whole farm over and over is not answered', answers > 0 && answers <= 5, `${answers} of 30`);
}
{
  const { say, wait, farm } = open('FAIR', { ...rich, tools: { glove: 0, sow: 0, pour: 0 } });
  say('ann', { t: 'here', at: [0, 13, 0] });
  const place = { x: 0, z: 13 };
  const go = (x, z, near) => wait(30, () => { const far = Math.hypot(x - place.x, z - place.z); if (far <= near) return; const step = Math.min(far, 8.5 / 30); place.x += (x - place.x) / far * step; place.z += (z - place.z) / far * step; say('ann', { t: 'here', at: [place.x, place.z, 0] }); });
  const does = (message, seconds) => { wait(seconds); say('ann', { ...message, from: [place.x, place.z, 0] }); };
  go(plotX(5), plotZ(5), 3);
  for (const i of field(0)) does({ t: 'plant', at: [i], seed: 0 }, 1.3);
  check('an honest player plants a field', field(0).every((i) => farm.plots[i].crop === 0));
  for (const i of field(0)) does({ t: 'water', at: [i] }, 1);
  const { random } = Math;
  Math.random = () => 0.5;
  wait(CROPS[0].time * 2);
  Math.random = random;
  for (const i of field(0).slice(0, 10)) does({ t: 'pick', at: [i] }, 1.05);
  check('picks a basket full', farm.hands.ann.basket.length === 10, `${farm.hands.ann.basket.length}`);
  go(STAND.x, STAND.z, 4);
  does({ t: 'stock' }, 0);
  check('and brings it to the stand', farm.hands.ann.basket.length === 0);
}
{
  const { say, wait, farm } = open('TOOLS', { ...rich, supplies: { ...newGame().supplies, boots: 2, reach: 2, carry: 4 }, tools: { glove: 3, sow: 3, pour: 3 } }, { ripe: everything });
  const place = { x: 0, z: -3 };
  let asked = 0;
  let whistle = 0;
  const pouch = [];
  say('ann', { t: 'here', at: [place.x, place.z, 0] });
  wait(12, (k) => {
    place.z = -3 - 22 * (0.5 - 0.5 * Math.cos(k / 30 * 0.9));
    const from = [place.x + 5, place.z, 0];
    const i = everything.find((n) => farm.plots[n].age >= 1 && farm.plots[n].over >= 1 && farm.plots[n].part < 0 && Math.hypot(plotX(n) - from[0], plotZ(n) - from[1]) < 2.9);
    if (i !== undefined && (whistle -= 1 / 30) <= 0 && farm.hands.ann.basket.length < 160) { whistle = 0.11; asked++; say('ann', { t: 'pick', at: [i], from }); pouch.push([k + 27, i]); }
    while (pouch[0]?.[0] <= k) say('ann', { t: 'plant', at: [pouch.shift()[1]], seed: 0, from });
  });
  check('the whistle and the pouch keep up with a runner', asked > 20 && farm.game.picked === asked, `${farm.game.picked} of ${asked}`);
}
{
  const { say, wait, farm } = open('DRIVE', { ...rich, supplies: { ...newGame().supplies, carry: 4 }, machines: { sprinkler: 0, tractor: 1, harvester: 1 } }, { ripe: everything });
  let z = 4.6;
  say('ann', { t: 'ride', what: 'tractor', from: [0.2, 4.6, 0] });
  wait(1);
  const near = () => everything.filter((i) => Math.abs(plotX(i) - 7) < 3 && plotZ(i) - z < 1.8 && plotZ(i) - z > -2.7);
  let x = 0.2;
  wait(6, (k) => { if (x < 7) x += 11 / 30; else z -= 11 / 30; if (k % 3 === 0 && near().length) { say('ann', { t: 'mow', at: near(), from: [x, z, 0] }); say('ann', { t: 'plant', at: near().filter((i) => farm.plots[i].crop < 0), seed: 0, from: [x, z, 0] }); } });
  check('the harvester takes three fields in one drive', farm.game.picked === 48, `${farm.game.picked}`);
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
