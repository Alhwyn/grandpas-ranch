import { newGame } from '../src/economy.js';
import { GROW } from '../src/acres.js';
import { ALL, Acres } from '../src/rules/acres.js';

const sent = [];
globalThis.window = { patch: { track: (name, props) => sent.push({ name, ...props }) } };
const { follow } = await import('../src/progress.js');

let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : more); };
const base = newGame();
const game = { ...base, woke: true, stand: true, seeds: 8, money: 1e9, told: {}, machines: { ...base.machines } };
const turf = { cells: game.acres.map(() => ''), left: game.acres.map(() => 0), out: {} };
const acres = new Acres(game, () => turf);
const look = () => { sent.length = 0; game.time += 60; follow(game, true, true); return sent.filter(({ name }) => name === 'long_field'); };
const says = (what, step, reached, farm = 'grandpa') => {
  const told = look();
  check(what, told.length === 1 && told[0].step === step && told[0].reached === reached && told[0].farm === farm && !told[0].from_before && Number.isFinite(told[0].minute), JSON.stringify(told));
  check(`${what}, only once`, look().length === 0);
};
const work = (i, share) => { turf.cells[i] = 'f'.repeat(Math.round(ALL / 4 * share)).padEnd(ALL / 4, '0'); acres.settle(i); };

check('a farm without the tractor says nothing about the long fields', look().length === 0);
game.machines.tractor = 1;
says('buying the tractor', 1, 'unlocked');
game.told.acre0 = 1;
says('driving out there', 2, 'visited');
work(0, 0.2);
says('the first strip', 3, 'driving');
work(0, 1);
says('the first harvest', 4, 'harvested');
acres.buy(0, 'wheat');
says('a load of seed', 5, 'seeds_bought');
work(0, 1);
says('sowing it all', 6, 'sown');
acres.grow(GROW + 1);
check('growing says nothing', look().length === 0);
work(0, 1);
says('the second harvest', 7, 'harvested_again');

game.debt.won = 1;
check('a neighbor waiting says nothing', look().length === 0);
check('the vineyard opens', acres.open(1));
says('opening the vineyard', 1, 'unlocked', 'nora');

game.debt.done = true;
check('the sunflowers open', acres.open(5));
look();
work(5, 1);
says('the sunflowers in bloom', 4, 'harvested', 'pearl');
acres.again(5);
work(5, 1);
check('sunflowers again say nothing new', look().length === 0);

follow(game, false, false);
const back = look();
check('coming back tells where every open farm is', back.length === 3 && back.every((one) => one.from_before) && back[0].step === 7, JSON.stringify(back));
Object.assign(game, { time: -60, acres: newGame().acres, told: {}, machines: { ...base.machines } });
check('starting over says nothing old', look().length === 0);
console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);
