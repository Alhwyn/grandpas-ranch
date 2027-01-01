import { mkdirSync } from 'node:fs';
import { open } from './lib.mjs';
const out = process.argv[2] ?? '/tmp/field';
const which = (process.argv[3] ?? '0,1,2,3,4,5').split(',').map(Number);
const [w, h] = (process.argv[4] ?? '1280x720').split('x').map(Number);
mkdirSync(out, { recursive: true });
let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };
const { b, p } = await open(w, h);
p.on('pageerror', (e) => check('no page error', false, e.message));
const picture = async (name) => { await p.evaluate(() => { __game.render(); }); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 85, timeout: 120000 }); };
const tick = (n, dt = 0.05) => p.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) __game.tick(dt); }, [n, dt]);
const acre = (i) => p.evaluate((i) => ({ ...__game.game.acres[i], money: __game.game.money }), i);
const lanes = (share = 1) => p.evaluate((share) => {
  const { outing } = __game;
  const { phase } = outing.acre;
  const { state, tool } = outing.view;
  const all = Math.round(150 / tool.wide);
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
  for (let k = 0; k < all * share && outing.acre.phase === phase; k++) {
    Object.assign(state, { x: -75 + tool.wide * (k + 0.5), z: 11, yaw: 0, speed: 0, steer: 0 });
    outing.lift();
    for (let i = 0; i < 700 && state.z > -340 && outing.acre.phase === phase; i++) __game.tick(0.05);
  }
  dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
}, share);
const press = async () => { await p.waitForFunction(() => !document.querySelector('#acre-sign').hidden, null, { timeout: 20000 }); await p.click('#acre-sign button'); };
const go = async (i) => {
  await p.evaluate((i) => { __game.outing.openMap(); __game.outing.go(i); }, i);
  await p.waitForFunction((i) => __game.outing.on && __game.outing.i === i && __game.playing, i, { timeout: 100000 });
  await tick(3);
};

await p.evaluate(() => {
  const { game, tree, play, player } = __game;
  Object.assign(game, { woke: true, stand: true, earned: 5000, money: 2e8, beds: 12, picked: 40, seeds: 8, known: 5, step: 24, parts: 0 });
  Object.assign(game.debt, { heard: 1, won: 5, done: true });
  game.machines.tractor = 1;
  game.told.crowd = 1;
  tree.settle(game);
  play();
  player.position.set(20.5, 0, 12);
});
await tick(2);
check('the sign by the road offers the fields', (await p.evaluate(() => __game.look()?.kind)) === 'out');
for (const i of which) {
  if (i) await p.evaluate((i) => { const { game } = __game; game.acres[i].open = true; }, i);
  await go(i);
  if (i === which[0]) check('the ranch hides behind the field', await p.evaluate(() => document.querySelector('#hud').hidden && !document.querySelector('#acre').hidden));
  await p.evaluate(() => { __game.outing.view.state.note = false; });
  await lanes(0.45);
  await picture(`${i}-a-work`);
  const { money } = await acre(i);
  await lanes();
  let now = await acre(i);
  check(`field ${i}: the first harvest is done`, now.turn === 1 && now.phase === { 1: 'grow', 5: 'done' }[i] || now.phase === 'bare', `${now.phase} $${now.money - money}`);
  await tick(100);
  await picture(`${i}-b-after`);
  if (i === 1 || i === 5) {
    if (i === 1) {
      await tick(620);
      check('the berries come back', (await acre(1)).phase === 'stand');
      await press();
      await lanes(0.4);
      await picture('1-c-again');
    } else { await p.waitForTimeout(5600); await press(); await tick(2); check('the plane flies again', (await acre(5)).phase === 'stand'); }
    continue;
  }
  await p.waitForTimeout(i === 4 ? 6600 : 2300);
  await picture(`${i}-c-sign`);
  await press();
  await p.waitForTimeout(200);
  await picture(`${i}-d-store`);
  const crop = i ? 0 : 2;
  await p.click(`#loads .offer:nth-child(${crop + 1})`);
  await tick(4);
  check(`field ${i}: a load of seed`, (await acre(i)).phase === 'sow');
  await lanes(0.6);
  await picture(`${i}-e-sowing`);
  await lanes();
  check(`field ${i}: sown, now it grows`, (await acre(i)).phase === 'grow');
  await tick(240);
  await picture(`${i}-f-growing`);
  await tick(400);
  check(`field ${i}: ripe again`, (await acre(i)).phase === 'stand');
}
await p.click('#acre-home');
await tick(2);
check('back on the ranch', await p.evaluate(() => !document.querySelector('#hud').hidden && document.querySelector('#acre').hidden && __game.playing));
await picture('home');
if (process.argv[5]) {
  const kept = await p.evaluate(() => { __game.outing.save(); return JSON.stringify([__game.game.acres, __game.game.turf.cells]); });
  await p.reload();
  await p.waitForFunction('window.__game', null, { timeout: 100000 });
  const [acres, cells] = JSON.parse(kept);
  check('the fields are saved', await p.evaluate(([turns, cells]) => __game.game.acres.map(({ turn }) => turn).join() === turns && __game.game.turf.cells.join() === cells, [acres.map(({ turn }) => turn).join(), cells.join()]));
  await p.evaluate(() => { const old = JSON.parse(localStorage.getItem('ranch')); delete old.game.acres; delete old.game.turf; old.version = 1; window.__game.outing.save = () => {}; localStorage.setItem('old', JSON.stringify(old)); });
  await p.addInitScript(() => { const old = localStorage.getItem('old'); if (old) localStorage.setItem('ranch', old); });
  await p.reload();
  await p.waitForFunction('window.__game', null, { timeout: 100000 });
  check('an older save gets fresh fields', await p.evaluate(() => { const { game } = __game; return game.machines.tractor === 1 && game.money > 1e8 && game.acres.length === 6 && game.acres.every(({ phase, turn }) => phase === 'stand' && !turn) && game.turf.cells.length === 6; }));
}
await b.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
