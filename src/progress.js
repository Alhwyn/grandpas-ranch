import { CROPS, hired } from './economy.js';
import { ACRES, opened } from './acres.js';

const ONCE = {
  tree_woken: (g) => g.woke,
  first_harvest: (g) => g.picked > 0,
  first_sale: (g) => g.earned > 0,
  stand_built: (g) => g.stand,
  bill_received: (g) => g.debt.heard > 0,
  bill_paid: (g) => g.debt.done,
  ending_reached: (g) => g.flown,
};
const DUG = [4, 8, 12, 16];
const EARNED = [1e3, 1e5, 1e7, 1e9];
const passed = (steps, now) => steps.filter((step) => now >= step).at(-1) ?? 0;
const COUNTED = {
  beds_dug: (g) => passed(DUG, g.beds),
  money_earned: (g) => passed(EARNED, g.earned),
  seed_unlocked: (g) => g.seeds,
  field_cleared: (g) => g.fields,
  helper_hired: hired,
  neighbor_farm_opened: (g) => g.lands.filter((land) => land.open).length,
  animal_hatched: (g) => g.animals.length,
  barn_upgraded: (g) => g.barn,
  robot_built: (g) => g.robots,
  balloon_part_bought: (g) => g.parts,
};
const MORE = {
  seed_unlocked: (g) => ({ crop: CROPS[g.seeds - 1].id }),
  animal_hatched: (g) => ({ animal: g.animals.at(-1) }),
};

const STEPS = [
  ['unlocked', opened],
  ['visited', (g, i) => g.told[`acre${i}`] > 0],
  ['driving', (g, i) => g.acres[i].paid > 0],
  ['harvested', (g, i) => g.acres[i].turn > 0],
  ['seeds_bought', (g, i) => sows(i) && g.acres[i].turn > 1],
  ['sown', (g, i) => sows(i) && g.acres[i].turn > 2],
  ['harvested_again', (g, i) => sows(i) && g.acres[i].turn > 4],
];
const sows = (i) => ACRES[i].verb !== 'bloom';
const reached = (game, i) => (opened(game, i) ? STEPS.findLastIndex(([, of]) => of(game, i)) + 1 : 0);

export const track = (name, props) => window.patch?.track?.(name, props);
const read = (game) => ({
  time: game.time,
  once: Object.fromEntries(Object.entries(ONCE).map(([name, of]) => [name, Boolean(of(game))])),
  farms: ACRES.map((acre, i) => reached(game, i)),
  counted: Object.fromEntries(Object.entries(COUNTED).map(([name, of]) => [name, of(game)])),
});
const farmed = (i, step, more) => track('long_field', { farm: ACRES[i].id, step, reached: STEPS[step - 1][0], ...more });

let was = null;
let open = false;
let telling = false;

export function follow(game, started, playing) {
  if (!was) track('game_loaded', { seconds: Math.round(performance.now() / 1000), new_farm: !game.woke });
  const now = read(game);
  if (!was || now.time < was.time) {
    was = now;
    open = false;
  }
  if (started && !open) {
    telling = !game.woke;
    track('farm_opened', { new_farm: telling });
    was.farms.forEach((step, i) => { if (step) farmed(i, step, { from_before: true }); });
  }
  open = started;
  if (telling && playing) {
    telling = false;
    track('story_finished');
  }
  const minute = Math.floor(game.time / 60);
  for (const name in ONCE) if (now.once[name] && !was.once[name]) track(name, { minute });
  for (const name in COUNTED) if (now.counted[name] > was.counted[name]) track(name, { count: now.counted[name], minute, ...MORE[name]?.(game) });
  now.farms.forEach((step, i) => { if (step > was.farms[i]) farmed(i, step, { from_before: false, minute }); });
  was = now;
}
