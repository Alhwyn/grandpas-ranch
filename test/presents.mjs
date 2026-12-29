import { CROPS, buy, newGame, roll } from '../src/economy.js';
import { coinsFor, dayName, give, isDue, presentOf, taken } from '../src/rules/presents.js';

let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };

const farm = (more) => Object.assign(newGame(), { stand: true, woke: true, beds: 16 }, more);

let record = null;
check('a new account is due a present', isDue(record, '2026-12-29'));
record = taken(record, 'daily', '2026-12-29', 'a');
check('the first day counts one', record.count === 1 && record.token === 'a');
check('the same day gives nothing more', taken(record, 'daily', '2026-12-29', 'b') === undefined);
record = taken(record, 'welcome', '2026-12-29', 'c');
check('the crate leaves the daily present as it was', record.count === 1 && record.day === '2026-12-29');
check('the crate comes once', taken(record, 'welcome', '2027-01-04', 'd') === undefined);
check('a week away loses nothing', taken(record, 'daily', '2027-01-05', 'e').count === 2);
check('presents take turns', [0, 1, 2, 3].map(presentOf).join() === 'seeds,coins,golden,seeds');
check('a day has the date of the player\'s clock', dayName(new Date(2026, 0, 5, 23, 59)) === '2026-01-05' && dayName(new Date(2026, 0, 6, 0, 1)) === '2026-01-06');

for (let seeds = 1; seeds <= 8; seeds++) {
  const game = farm({ seeds });
  const { picture, many } = give(game, 'seeds');
  const crop = CROPS.find(({ id }) => id === picture);
  check(`with ${seeds} kinds of seed: ${many} ${crop.name}`, game.bag[picture] === 3 && (seeds === 8 ? crop.id === 'starfruit' : crop.from === seeds + 1));
}

for (const [name, more] of Object.entries({
  'just after the stand': { earned: 200, money: 20 },
  'at three fields': { earned: 60000, fields: 3, seeds: 4, tools: { glove: 3, sow: 3, pour: 3 } },
  'close to the bill': { earned: 9e8, fields: 6, seeds: 8, tools: { glove: 3, sow: 3, pour: 3 } },
  'after the bill': { earned: 2e9, fields: 6, seeds: 8, debt: { won: 5, heard: 1, done: true } },
})) {
  const game = farm(more);
  const coins = coinsFor(game);
  const { money, earned } = game;
  give(game, 'coins');
  check(`coins ${name}: $${coins.toLocaleString('en-US')}`, coins >= 20 && coins <= 1e7 && game.money === money + coins && game.earned === earned);
}

const golden = farm({ ripened: 100 });
give(golden, 'golden');
const real = Math.random;
Math.random = () => 0.99;
const luck = Array.from({ length: 8 }, () => roll(golden, false));
Math.random = real;
check('the next five crops turn golden, then no more', luck.join() === '1,1,1,1,1,0,0,0' && golden.touched === 0);
check('an early fruit can be bought as before', !buy(farm({ money: 1e6 }), 'lemon'));

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
