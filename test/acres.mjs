import server from '../server/room.js';
import { newGame } from '../src/economy.js';
import { ACRES, GROW, LONG, SIDE, growsOf } from '../src/acres.js';
import { Acres, goldWorth, goldsOf, loadOf, outside, toolOf, worthOf, seedsFor } from '../src/rules/acres.js';
import { OUT } from '../src/place.js';

let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };
const open = (change = {}, turf = []) => {
  let time = 1e6;
  let sent = [];
  let biggest = 0;
  const room = {
    code: `F${Math.random()}`, memory: {}, players: [{ id: 'ann' }, { id: 'eve' }], now: () => time,
    send(message, { to } = {}) { const text = JSON.stringify(message); biggest = Math.max(biggest, text.length); sent.push({ to, ...JSON.parse(text) }); },
    stream() {},
  };
  const base = newGame();
  const game = { ...base, woke: true, stand: true, earned: 1e6, seeds: 8, machines: { ...base.machines, tractor: 1 }, ...change };
  const say = (id, message) => { sent = []; server.message(room, { id }, JSON.parse(JSON.stringify(message))); return sent; };
  const wait = (seconds) => { for (let k = 0; k < Math.round(seconds * 30); k++) { time += 1000 / 30; server.tick(room); } };
  for (const one of turf) say('ann', { t: 'lay', turf: one });
  const { turf: none, ...rest } = game;
  say('ann', { t: 'open', game: rest, basket: [] });
  return { room, say, wait, get farm() { return room.memory.farm; }, get biggest() { return biggest; } };
};
const full = (acre, i) => worthOf(acre, i) + 4 * goldWorth(acre, i);
const gate = [OUT.x, OUT.z, 0];
function drive(world, id, i, { lanes, speed = 15, tell = 0.25 } = {}) {
  const { say, wait, farm } = world;
  const { turn, phase } = farm.game.acres[i];
  const { wide, quick = 1 } = toolOf(i, phase);
  const pace = speed * quick;
  const all = Math.ceil((SIDE * 2) / wide);
  let took = 0;
  for (const lane of lanes ?? Array.from({ length: all }, (_, k) => k)) {
    const x = -SIDE + wide * (lane + 0.5);
    const back = lane % 2;
    const [from, to] = back ? [-LONG - 12, 12] : [12, -LONG - 12];
    const yaw = back ? Math.PI : 0;
    const steps = Math.ceil(Math.abs(to - from) / (pace * tell));
    if (lane) { wait(4); took += 4; }
    for (let k = 0; k < steps; k++) {
      const path = [0, 0.5, 1].map((f) => [x, from + (to - from) * (k + f) / steps, yaw]);
      wait(tell);
      took += tell;
      say(id, { t: 'till', what: turn, at: path, from: gate });
    }
  }
  return took;
}

{
  const world = open({ money: 0 });
  const { say, farm } = world;
  say('ann', { t: 'here', at: [0, 13, 0] });
  say('ann', { t: 'out', what: 0 });
  check('nobody drives out from the middle of the yard', !farm.turf.out.ann);
  world.wait(8);
  const [first] = say('ann', { t: 'out', what: 0, from: gate }).filter(({ to }) => to === 'ann');
  check('at the sign the field opens', farm.turf.out.ann?.i === 0 && first.turf?.i === 0);
  say('ann', { t: 'out', what: 1, from: gate });
  check('a field that is not unlocked stays shut', farm.turf.out.ann.i === 0);
  drive(world, 'ann', 0, { lanes: [0, 1] });
  const lucky = goldsOf(0, farm.game.acres[0]).filter(({ x }) => x < SIDE / -2).length;
  check('two of eight lanes pay a quarter, and golden wheat on top', farm.game.money === worthOf(farm.game.acres[0], 0) * 0.25 + lucky * goldWorth(farm.game.acres[0], 0), `$${farm.game.money}`);
  const stored = structuredClone(farm.turf.cells[0]);
  check('what is plowed is kept', stored.length > 100);
  check('the other friend sees no field in the small news', world.biggest < 9000, `${world.biggest} bytes`);
  drive(world, 'ann', 0, { lanes: [2, 3, 4, 5, 6, 7] });
  check('a plowed field is bare and paid once', farm.game.acres[0].phase === 'bare' && farm.game.money === 696, `${farm.game.acres[0].phase} $${farm.game.money}`);
  say('ann', { t: 'load', what: 'cloudberry', from: gate });
  say('ann', { t: 'load', what: 'watermelon', from: gate });
  check('seed that costs too much is not sold', farm.game.acres[0].phase === 'bare');
  check('wheat is always in the store', seedsFor(farm.game, 0)[0] === 'wheat' && loadOf('wheat') === 100 && worthOf({ crop: 'wheat' }, 0) === 900);
  say('ann', { t: 'load', what: 'strawberry', from: gate });
  check('a load of seed fills the seeder', farm.game.acres[0].phase === 'sow' && farm.game.money === 696 - loadOf('strawberry'));
  drive(world, 'ann', 0);
  check('a sown field grows', farm.game.acres[0].phase === 'grow', farm.game.acres[0].phase);
  world.wait(GROW + 1);
  check('and stands again', farm.game.acres[0].phase === 'stand');
  const had = farm.game.money;
  drive(world, 'ann', 0);
  check('the new crop pays by its price', farm.game.money - had === full({ crop: 'strawberry' }, 0), `$${farm.game.money - had}`);
}
{
  const world = open({ money: 5000, debt: { won: 1, heard: 1, done: false } });
  const { say, farm } = world;
  say('eve', { t: 'here', at: gate });
  say('eve', { t: 'acre', what: 2, from: gate });
  check('a farm that still sleeps can\'t be unlocked', !farm.game.acres[2].open && farm.game.money === 5000);
  say('eve', { t: 'acre', what: 1, from: gate });
  check('Nora\'s picker is unlocked once', farm.game.acres[1].open && farm.game.money === 1000);
  say('ann', { t: 'acre', what: 1, from: gate });
  check('and not sold twice', farm.game.money === 1000);
  say('eve', { t: 'out', what: 1, from: gate });
  drive(world, 'eve', 1);
  check('the vines are picked once, then the field is bare', farm.game.acres[1].phase === 'bare' && farm.game.money === 1000 + full({}, 1), `${farm.game.acres[1].phase} $${farm.game.money}`);
  say('eve', { t: 'load', what: 'greengrapes', from: gate });
  check('a load of young vines is paid', farm.game.acres[1].phase === 'sow' && farm.game.money === 1000 + full({}, 1) - ACRES[1].load, `${farm.game.acres[1].phase} $${farm.game.money}`);
  drive(world, 'eve', 1);
  check('the planter sets the whole vineyard', farm.game.acres[1].phase === 'grow', farm.game.acres[1].phase);
  world.wait(growsOf(1) - 20);
  check('vines take their time', growsOf(1) === 90 && farm.game.acres[1].phase === 'grow');
  world.wait(21);
  check('the young vines grow grapes', farm.game.acres[1].phase === 'stand' && farm.game.acres[1].crop === 'greengrapes', JSON.stringify(farm.game.acres[1]));
}
{
  const acres = newGame().acres.map((acre) => ({ ...acre, open: true }));
  Object.assign(acres[1], { crop: 'strawberry', picks: 3 });
  acres[0].crop = 'pumpkin';
  const { farm } = open({ money: 10, stock: Array.from({ length: 26 }, () => []), acres });
  check('grandpa\'s field starts with wheat, in older saves too', farm.game.acres[0].crop === 'wheat' && newGame().acres[0].crop === 'wheat');
  check('an older save keeps its place and gets the vines', farm.game.acres[1].crop === 'greengrapes' && farm.game.acres[1].open && farm.game.money === 10, JSON.stringify(farm.game.acres[1]));
}
{
  const world = open({ money: 0, debt: { won: 4, heard: 1, done: false }, acres: newGame().acres.map((acre) => ({ ...acre, open: true })) });
  const { say, wait, farm } = world;
  say('eve', { t: 'here', at: gate });
  say('eve', { t: 'out', what: 4, from: gate });
  const { turn } = farm.game.acres[4];
  for (let k = 0; k < 40; k++) { wait(0.1); say('eve', { t: 'till', what: turn, from: gate, at: Array.from({ length: 40 }, (_, n) => [-60 + (k % 5) * 30, (k * 7 + n * 8) * -1 % LONG, 0]) }); }
  check('racing over the melons is no faster than driving', farm.game.money <= ACRES[4].worth * 0.25, `$${farm.game.money}`);
  wait(8);
  const before = farm.game.money;
  const [x] = [ACRES[4].tool.wide / 2];
  for (let z = -20; z > -300; z -= 3) { wait(0.25); say('eve', { t: 'till', what: turn, from: gate, at: [[x, z, 0], [x, z - 3, 0]] }); }
  check('after a leap honest driving counts again', farm.game.money >= before + ACRES[4].worth * 0.1, `$${farm.game.money - before}`);
  const { turn: later } = farm.game.acres[4];
  check('still the same harvest', later === turn);
  for (const at of ['x', [['a', 1, 2]], [[1, 2]], [[NaN, 0, 0]], [null]]) say('eve', { t: 'till', what: turn, at, from: gate });
  say('eve', { t: 'load', what: { id: 1 }, from: gate });
  say('eve', { t: 'out', what: '__proto__', from: gate });
  say('eve', { t: 'again', from: gate });
  check('nonsense changes nothing', farm.game.acres[4].phase === 'stand' && farm.turf.out.eve.i === 4);
}
{
  const half = 'f'.repeat(960) + '0'.repeat(960);
  const { farm } = open({}, [{ i: 0, text: half }, { i: 1, text: 'zz' }, { i: 9, text: half }]);
  check('a half plowed field comes along to the room', farm.turf.cells[0] === half && farm.turf.cells[1] === '' && farm.turf.cells.length === 6);
}
{
  const world = open({ money: 0 });
  const { say } = world;
  for (const id of ['ann', 'eve']) { say(id, { t: 'here', at: gate }); say(id, { t: 'out', what: 0, from: gate }); }
  drive(world, 'ann', 0, { lanes: [0, 1, 2, 3] });
  drive(world, 'eve', 0, { lanes: [4, 5, 6, 7] });
  check('two friends plow one field together', world.farm.game.acres[0].phase === 'bare' && world.farm.game.money === 696);
}
for (const i of [0, 1, 2, 3, 4]) {
  const { wide } = ACRES[i].tool;
  const all = Math.ceil((SIDE * 2) / wide);
  const short = [];
  for (let turn = 0; turn < 40; turn++) for (const flip of [0, 1]) for (const far of [0, 1]) {
    const game = newGame();
    game.acres[i].turn = turn;
    const pays = full(game.acres[i], i);
    let found = 0;
    const acres = new Acres(game, () => game.turf, { struck() { found++; } });
    for (let k = 0; k < all && game.acres[i].phase === 'stand'; k++) {
      const x = -SIDE + wide * ((flip ? all - 1 - k : k) + 0.5);
      const up = (k + far) % 2;
      const yaw = up ? Math.PI : 0;
      for (let step = 0; step < 300 && game.acres[i].phase === 'stand'; step++) {
        const at = (n) => (up ? -LONG - 12 + n * 1.3 : 12 - n * 1.3);
        acres.cover(i, ACRES[i].tool, { x, z: at(step), yaw }, { x, z: at(step + 1), yaw });
        acres.settle(i, outside(at(step + 1)));
      }
    }
    if (found !== 4 || game.money !== pays || game.acres[i].phase !== 'bare') short.push([turn, flip, far, found, game.money, game.acres[i].phase]);
  }
  check(`field ${i}: all four golden patches pay before it ends, from either side`, !short.length, `${short.length} of 160 ${JSON.stringify(short.slice(0, 2))}`);
}
console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);
