import { Beds, EMPTY, GROWING, RIPE } from '../src/rules/beds.js';
import { CROPS, BEDS, newGame, worth } from '../src/economy.js';

let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };
const quiet = { ripe() {}, lucky() {}, marked() {}, full() {}, giant() {} };
const farm = (change = {}) => { const game = Object.assign(newGame(), change); return { game, beds: new Beds(game) }; };
const wait = (beds, seconds, on = quiet) => { for (let t = 0; t < seconds; t += 0.1) beds.grow(0.1, on); };

check('runs without a browser', typeof window === 'undefined' && typeof document === 'undefined');
{
  const { game, beds } = farm({ money: 10 });
  const [first, second] = BEDS;
  check('one bed is open at the start', beds.opened(first) && !beds.opened(second) && beds.next === second);
  beds.dig();
  check('digging costs money and opens the next bed', game.money === 7 && beds.opened(second));
  check('a carrot goes in once', beds.sow(first, 0) && !beds.sow(first, 0) && beds.state(first) === GROWING && beds.state(second) === EMPTY);
  wait(beds, CROPS[0].time / 2);
  check('it is not ripe at half time', beds.state(first) === GROWING);
  wait(beds, CROPS[0].time / 2 + 1);
  check('it is ripe on time', beds.state(first) === RIPE);
  const small = worth(beds.item(first));
  wait(beds, CROPS[0].time);
  check('it is worth more full grown', worth(beds.item(first)) > small * 2, `$${small}, then $${worth(beds.item(first))}`);
  const { item, fresh } = beds.gather(first);
  check('picking empties the bed and counts', item.crop === 0 && fresh.length > 0 && game.picked === 1 && beds.state(first) === EMPTY);
}
{
  const { beds } = farm();
  const [i] = BEDS;
  beds.sow(i, 0);
  beds.water(i);
  wait(beds, CROPS[0].time / 1.6 + 0.5);
  check('water makes it grow faster', beds.state(i) === RIPE);
}
{
  const { game, beds } = farm({ seeds: 2, bag: { strawberry: 1 } });
  const [i] = BEDS;
  check('a seed is used up', beds.sow(i, 1) && game.bag.strawberry === 0);
  let picked = 0;
  while (beds.state(i) !== EMPTY && picked < 9) { wait(beds, CROPS[1].time + 1); beds.gather(i); picked++; }
  check('a strawberry bears five times', picked === 5, String(picked));
}
{
  const { beds } = farm({ fields: 2 });
  const four = [0, 1, 4, 5];
  for (const i of four) { beds.plant(i, 0); Object.assign(beds.plots[i], { age: 1, over: 1 }); }
  beds.plots[0].luck = 1;
  let giants = 0;
  wait(beds, 0.2, { ...quiet, giant() { giants++; } });
  check('four full grown with one golden join into a giant', giants === 1 && four.every((i) => beds.isGiant(i)));
  check('a giant takes three pulls', !beds.tug(5) && !beds.tug(5) && beds.tug(5));
  check('a giant leaves four empty beds', beds.gather(5).item.giant && four.every((i) => beds.state(i) === EMPTY));
}
{
  const { beds } = farm({ fields: 2 });
  beds.plant(3, 2);
  wait(beds, 20);
  const copy = farm({ fields: 2 }).beds;
  copy.load(JSON.parse(JSON.stringify(beds.save())));
  check('a saved farm loads the same', JSON.stringify(copy.save()) === JSON.stringify(beds.save()));
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
