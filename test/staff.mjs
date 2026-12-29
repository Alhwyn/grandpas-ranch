import server from '../server/room.js';
import { BEDS, CROPS, newGame } from '../src/economy.js';
import { Beds } from '../src/rules/beds.js';
import { itemOf, rowOf } from '../src/rules/farm.js';
import { unpackPlaces } from '../src/rules/staff.js';

let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };
const carrot = [0, 0, 0, 1, 1, 0, 1];
const names = ['ann', 'ben'];
const open = (change, { basket = [], crates = [], ripe = [], code }) => {
  let time = 1e6;
  let sent = [];
  let streams = [];
  let biggest = 0;
  const room = {
    code, memory: {}, players: names.map((id) => ({ id })), now: () => time,
    send(message, { to } = {}) { const text = JSON.stringify(message); biggest = Math.max(biggest, text.length); if (text.length > 16384) throw new Error('too big'); sent.push({ to, ...JSON.parse(text) }); },
    stream(bytes) { if (bytes.byteLength > 1024) throw new Error('too big'); streams.push(bytes); },
  };
  const game = { ...newGame(), woke: true, stand: true, ...change };
  const beds = new Beds(game);
  for (const i of ripe) Object.assign(beds.plots[i], { crop: 0, age: 1, over: 1, left: 1 });
  const say = (id, message) => { sent = []; server.message(room, { id }, JSON.parse(JSON.stringify(message))); return sent; };
  say('ann', { t: 'lay', rows: ripe.map((i) => rowOf(beds.plots[i], i)) });
  say('ann', { t: 'lay', crates });
  const first = say('ann', { t: 'open', game, basket });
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

{
  const { say, wait, farm } = open({ served: 3 }, { basket: Array.from({ length: 8 }, () => carrot), code: 'STAND' });
  const answer = say('ann', { t: 'stock' });
  const [mine, other] = names.map((id) => answer.filter(({ to }) => to === id));
  check('one fills the stand from their basket', mine.some(({ stocked, basket }) => stocked === 8 && !basket.length));
  check('both see the crate fill', [mine, other].every((all) => all.some(({ crates }) => crates?.[0][1].length === 8)));
  check('the other is not told about that basket', other.every(({ basket }) => !basket));
  const { sent, streams } = wait(60);
  check('both see the same people', JSON.stringify([...looks(sent, 'ann')]) === JSON.stringify([...looks(sent, 'ben')]) && looks(sent, 'ann').size > 0, `${looks(sent, 'ann').size} people`);
  const buyer = [...looks(sent, 'ann').values()].find((row) => row[5]);
  check('a customer asks for a carrot', buyer?.[5][0] === 0, JSON.stringify(buyer));
  check('people walk in about ten updates a second', streams.length > 300 && streams.length <= 600, `${(streams.length / 60).toFixed(1)}`);
  check('places are readable', unpackPlaces(streams.at(-1)).places.has(buyer[0]));
  const { money } = farm.game;
  const twice = [say('ann', { t: 'serve', who: buyer[0] }), say('ben', { t: 'serve', who: buyer[0] })];
  const sales = twice.map((all) => events(all, 'ann', 'served').length);
  check('two serve the same customer, one sale', sales[0] === 1 && sales[1] === 0 && farm.game.money > money, `$${money} to $${farm.game.money}`);
  check('both see that sale', events(twice[0], 'ben', 'served').length === 1);
  check('the crate has fewer', farm.stock[0].length === 8 - buyer[5][1], `${farm.stock[0].length} left`);
  check('odd asks do no harm', [{ t: 'serve' }, { t: 'serve', who: 'x' }, { t: 'cook', dish: 'mud' }, { t: 'cook' }, { t: 'stock' }].every((ask) => { try { say('ben', ask); return true; } catch { return false; } }));
}
{
  const ripe = BEDS.slice(0, 16);
  const world = open({ beds: 16, earned: 100, known: 20, served: 20, jobs: { keeper: 1, waterer: 1, picker: 1 }, robots: 2, barn: 2 }, { ripe, code: 'HELP' });
  const kinds = [...looks(world.first, 'ben').values()].map(([, kind]) => kind).sort();
  check('helpers and robots are there for both', kinds.join() === 'keeper,picker,robot,robot,waterer', kinds.join());
  const { sent } = world.wait(240);
  const took = events(sent, 'ben', 'took').length;
  const served = events(sent, 'ben', 'served');
  check('helpers pick, water and fill the crates', took > 10 && events(sent, 'ben', 'unload').length > 2, `${took} picked`);
  check('the keeper serves alone', served.length > 5, `${served.length} sales`);
  check('money is what the sales brought', world.farm.game.money === served.reduce((sum, [, , price]) => sum + price, 0), `$${world.farm.game.money}`);
  check('every crop is accounted for', world.farm.game.picked === took && took === served.reduce((sum, [, , , many]) => sum + many, 0) + world.farm.stock.flat().length + world.farm.loads.flat().length, `${took}`);
  const held = world.farm.loads.flat().length;
  world.restart();
  const told = world.wait(1).sent;
  check('after a restart everyone is told anew who is there', names.every((id) => told.some(({ to, people }) => to === id && people?.fresh) && [...looks(told, id).values()].filter(([, kind]) => kind !== 'guest').length === 5));
  check('what helpers carry outlives a restart', world.farm.loads.length === 5, `${held} carried`);
  check('messages stay small', world.biggest < 12000, `${world.biggest} bytes`);
}
{
  const crates = [[0, Array.from({ length: 20 }, () => carrot)], [1, Array.from({ length: 20 }, () => [1, ...carrot.slice(1)])], [2, Array.from({ length: 20 }, () => [2, ...carrot.slice(1)])]];
  const { say, wait, farm } = open({ barn: 2, known: 6 }, { crates, code: 'COOK' });
  check('crates come along', farm.stock.slice(0, 3).every((list) => list.length === 20) && itemOf(crates[0][1][0]).crop === 0);
  const { DISHES } = await import('../src/economy.js');
  const dish = DISHES.find(({ id }) => say('ann', { t: 'cook', dish: id }).some(({ cooked }) => cooked));
  check('one cooks a dish from the crates', Boolean(dish) && farm.game.pot.length === 1 && farm.stock.flat().length === 57, dish?.id);
  const { sent } = wait(40);
  check('both see it cooked and landed', names.every((id) => events(sent, id, 'cooked').length === 1 && events(sent, id, 'landed').length === 1));
  check('the dish is on the table', farm.game.dishes.length + events(sent, 'ann', 'served').length >= 1 && farm.game.pot.length === 0);
}
{
  const world = open({ beds: 16, fields: 6, earned: 1e6, money: 0, known: 60, served: 30, jobs: { keeper: 4, waterer: 4, picker: 4 }, robots: 5, barn: 2, shop: 3, folk: ['bloom', 'pepper', 'crier'] }, { ripe: Array.from({ length: 96 }, (_, i) => i), code: 'BUSY' });
  world.wait(60);
  const start = performance.now();
  const { sent, streams } = world.wait(300);
  const cost = (performance.now() - start) / 300;
  check('a full farm with everyone is cheap to run', cost < 25, `${cost.toFixed(2)} ms a second`);
  const bytes = sent.filter(({ to }) => to === 'ben').reduce((sum, message) => sum + JSON.stringify(message).length, 0) / 300;
  check('and light to send', bytes < 15000, `${(bytes / 1000).toFixed(1)} KB of messages a second, places up to ${Math.max(...streams.map((one) => one.length))} bytes`);
  check('and small to keep', JSON.stringify(world.room.memory).length < 250000, `${Math.round(JSON.stringify(world.room.memory).length / 1000)} KB`);
  check('its messages stay small', world.biggest < 16000, `${world.biggest} bytes`);
  check('crops known', CROPS.length === world.farm.stock.length);
}
{
  const world = open({ beds: 16, jobs: { keeper: 1, waterer: 1, picker: 1 } }, { code: 'ORDER' });
  world.wait(1);
  world.farm.game.jobs.waterer = 2;
  world.wait(1);
  world.farm.loads.forEach((load) => { load.length = 0; });
  world.farm.loads[3].push(itemOf(carrot));
  world.restart();
  world.wait(60);
  check('a restart gives each helper their own load back', world.farm.loads.every((load) => !load.length) && world.farm.stock[0].length + world.farm.game.served > 0, `${world.farm.stock[0].length} in the crate`);
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
