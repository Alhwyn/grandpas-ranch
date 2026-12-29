import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const out = process.argv[2] ?? '/tmp/gifts';
const only = process.argv[3];
mkdirSync(out, { recursive: true });
let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, more); };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const script = (name) => ({ path: fileURLToPath(new URL(name, import.meta.url)) });
async function visit({ patch = true, rooms = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  if (rooms) await context.addInitScript(script('./rooms.js'));
  if (patch) await context.addInitScript(script('./account.js'));
  const page = await context.newPage();
  page.on('pageerror', (e) => check('no page error', false, e.message));
  await page.goto(`http://localhost:5199/${rooms ? '?player=dee' : ''}`);
  await ready(page);
  return page;
}
async function ready(page) {
  await page.waitForFunction('window.__game', null, { timeout: 180000 });
  await page.evaluate(() => __game.hold());
}
const settle = (page, more = {}) => page.evaluate((more) => {
  const { game, player, play, tree } = __game;
  Object.assign(game, { woke: true, stand: true, beds: 6, step: 99, money: 300, earned: 700, picked: 40, known: 3, served: 9 }, more);
  game.debt.heard = 1;
  game.read = [0, 1];
  tree.settle(game);
  player.position.set(2.6, 0, 11.3);
  player.yaw = 0;
  __game.tick(0.01);
  play();
}, more);
const tick = (page, n, dt = 0.05) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) __game.tick(dt); }, [n, dt]);
const picture = async (page, name) => { await page.evaluate(() => __game.draw()); await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88, timeout: 180000 }); };
const stand = (page, x, z, yaw, pitch = -0.1) => page.evaluate(([x, z, yaw, pitch]) => { const { player } = __game; player.position.set(x, 0, z); player.velocity.set(0, 0, 0); player.yaw = yaw; player.pitch = pitch; }, [x, z, yaw, pitch]);
const state = (page) => page.evaluate(() => ({ crate: __game.gifts.crate.visible, parcel: __game.gifts.parcel.visible, scarecrow: __game.gifts.scarecrow.visible, owed: __game.account.owed, aimed: __game.aimed?.kind, text: document.querySelector('#prompt').innerText, title: document.querySelector('#paper').hidden ? null : document.querySelector('#paper h1').textContent, body: document.querySelector('#paper .text').textContent, bag: { ...__game.game.bag }, money: __game.game.money, touched: __game.game.touched, playing: __game.playing, asked: window.asked, tracked: (window.tracked ?? []).map(([name]) => name) }));
async function use(page) {
  await page.keyboard.down('e');
  await tick(page, 3);
  await page.keyboard.up('e');
  await page.waitForTimeout(60);
  await tick(page, 3);
}
const press = (page, label) => page.click(`#paper button:has-text("${label}")`);
const DAILY = [2.0, 11.6, 0];
const CRATE = [1.2, 7.2, 0];

const scenes = {
  async guest() {
    const page = await visit();
    check('no offer in the menu of a new farm', !(await page.isVisible('#gift')));
    await page.waitForFunction(() => __game.account.known);
    await page.evaluate(() => { __game.play(); __game.endStory(); });
    await page.waitForFunction(() => __game.playing, null, { timeout: 20000 });
    await tick(page, 20);
    let first = await state(page);
    check('the crate stands by the start of a new farm, the parcel comes later', first.crate && !first.parcel);
    await picture(page, '0-start');
    await stand(page, -0.6, 6.2, -0.9);
    await tick(page, 5);
    first = await state(page);
    check('the last seed comes first', first.aimed === 'none', first.text);
    await stand(page, 2.6, 11.3, 0);
    await tick(page, 2);
    await page.evaluate(() => { Object.assign(__game.game, { woke: true, stand: true }); });
    await tick(page, 3);
    check('no parcel pops up in front of the player', !(await state(page)).parcel);
    await stand(page, 2.6, 11.3, Math.PI);
    await tick(page, 3);
    check('it is there after looking away', (await state(page)).parcel);
    await settle(page);
    await tick(page, 10);
    let now = await state(page);
    check('a guest sees the crate and the parcel, no scarecrow', now.crate && now.parcel && !now.scarecrow);
    await stand(page, 3.2, 15.4, 0, -0.12);
    await tick(page, 30);
    await picture(page, '1-mailbox');
    await stand(page, ...DAILY);
    await tick(page, 5);
    now = await state(page);
    check('the parcel can be opened', now.aimed === 'gift', now.text);
    await use(page);
    now = await state(page);
    check('a guest is offered the sign-in', now.title === 'From Grandpa' && !now.playing);
    await picture(page, '2-offer');
    await press(page, 'Not now');
    now = await state(page);
    check('no is fine: back in the game, never asked by Patch', now.playing && !now.asked.length);
    await tick(page, 12);
    await use(page);
    await press(page, 'Sign in for free');
    await page.waitForTimeout(200);
    now = await state(page);
    check('saying no to Patch changes nothing', now.asked.join() === 'mailbox_gift' && now.money === 300 && now.parcel);
    await press(page, 'Not now');
    await page.keyboard.press('Escape');
    await tick(page, 2);
    check('the pause menu has the offer', await page.isVisible('#gift'), await page.textContent('#gift'));
    await page.waitForTimeout(900);
    await picture(page, '3-menu');

    await page.evaluate(() => { __game.garden.plots[12].crop = 0; __game.garden.plots[12].age = 0.5; localStorage.setItem('answer', 'yes'); });
    await Promise.all([page.waitForNavigation(), page.click('#gift')]);
    await ready(page);
    await page.waitForFunction(() => __game.account.known);
    check('the farm is the same after signing in', await page.evaluate(() => __game.game.money === 300 && __game.game.stand && __game.game.beds === 6 && __game.garden.plots[12].crop === 0));
    check('a player who is signed in is not asked again', !(await page.isVisible('#gift')));
    await page.evaluate(() => { __game.tick(0.01); __game.play(); });
    await stand(page, ...CRATE);
    await tick(page, 5);
    await use(page);
    check('the crate opens', await page.evaluate(() => Boolean(__game.shot?.gift)));
    await tick(page, 28);
    await picture(page, '4-crate-open');
    await tick(page, 62);
    await picture(page, '5-scarecrow');
    await tick(page, 45);
    now = await state(page);
    check('grandpa\'s note about the scarecrow', now.title === 'For your field' && now.scarecrow && !now.crate, now.title);
    await picture(page, '6-note');
    await press(page, 'Back to the ranch');
    await stand(page, ...DAILY);
    await tick(page, 12);
    await use(page);
    now = await state(page);
    check('the first present is seeds', now.title === 'A few good seeds' && now.bag.lemon === 3, now.body);
    await picture(page, '7-seeds');
    await press(page, 'Thank you');
    await tick(page, 5);
    now = await state(page);
    check('one present a day', !now.parcel && now.aimed !== 'gift' && now.tracked.includes('gift_opened'));

    await page.reload();
    await ready(page);
    await page.waitForFunction(() => __game.account.known);
    await page.evaluate(() => { __game.tick(0.01); __game.play(); });
    await tick(page, 5);
    now = await state(page);
    check('loading again gives nothing twice', !now.parcel && !now.crate && now.scarecrow && now.bag.lemon === 3 && !now.owed);

    for (const [day, test] of [[1, (one) => one.title === 'From the coffee tin' && one.money > 300], [5, (one) => one.touched === 5]]) {
      await page.evaluate((day) => localStorage.setItem('days', day), day);
      await page.reload();
      await ready(page);
      await page.waitForFunction(() => __game.account.known);
      await page.evaluate(() => { __game.game.told.gift = 1; __game.tick(0.01); __game.play(); });
      await tick(page, 5);
      if (day === 1) await picture(page, '8-next-day');
      await stand(page, ...DAILY);
      await tick(page, 5);
      const before = await state(page);
      await use(page);
      now = await state(page);
      check(`day ${day} brings the next present`, before.parcel && test(now), now.body);
      await press(page, 'Thank you');
    }

    await page.evaluate(() => { localStorage.removeItem('ranch'); });
    await page.reload();
    await ready(page);
    await page.waitForFunction(() => __game.account.known);
    await settle(page);
    await tick(page, 5);
    now = await state(page);
    check('a new farm gets the scarecrow back, but no second present today', now.scarecrow && !now.crate && !now.parcel);
  },

  async cut() {
    const page = await visit();
    await page.evaluate(() => { localStorage.setItem('who', '{"id":"ben","name":"Ben"}'); });
    await page.reload();
    await ready(page);
    await settle(page);
    await page.waitForFunction(() => __game.account.known);
    await stand(page, ...DAILY);
    await tick(page, 5);
    await page.evaluate(() => { window.offline = true; });
    await use(page);
    let now = await state(page);
    check('without the internet the parcel stays', now.parcel && !now.title && now.playing);
    await page.evaluate(() => { window.offline = false; window.cut = true; });
    await tick(page, 12);
    await use(page);
    now = await state(page);
    check('a lost answer gives nothing yet', !now.bag.lemon);
    await page.keyboard.press('Escape');
    await tick(page, 2);
    await page.reload();
    await ready(page);
    await page.waitForFunction(() => __game.account.known);
    check('the lost present is remembered', (await state(page)).owed === 'seeds');
    await page.evaluate(() => { __game.tick(0.01); __game.play(); });
    await tick(page, 3);
    now = await state(page);
    check('and handed over once', now.bag.lemon === 3 && !now.owed && !now.parcel, now.title);
  },

  async midnight() {
    const page = await visit();
    await page.evaluate(() => { localStorage.setItem('who', '{"id":"cat","name":"Cat"}'); localStorage.setItem('cloud-cat', JSON.stringify({ gifts: { v: 1, welcome: 'x', day: 'x', count: 3 } })); });
    await page.reload();
    await ready(page);
    await settle(page);
    await page.waitForFunction(() => __game.account.known);
    await page.evaluate(() => { const now = new Date(); const of = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); __game.account.record.day = of(now); });
    await tick(page, 3);
    check('nothing more today', !(await state(page)).parcel);
    await page.evaluate(() => { const Now = Date; window.Date = class extends Now { constructor(...all) { super(...(all.length ? all : [Now.now() + 864e5])); } }; });
    await stand(page, 2.6, 11.3, Math.PI);
    await tick(page, 3);
    check('a parcel comes while playing past midnight', (await state(page)).parcel);
  },

  async coop() {
    const page = await visit({ rooms: true });
    await page.evaluate(() => { localStorage.setItem('who', '{"id":"dee","name":"Dee"}'); localStorage.setItem('cloud-dee', JSON.stringify({ gifts: { v: 1, welcome: 'x', day: 'x', count: 3 } })); });
    await page.reload();
    await ready(page);
    await settle(page);
    await page.waitForFunction(() => __game.account.known);
    await tick(page, 3);
    check('alone the parcel and the scarecrow are there', await page.evaluate(() => __game.gifts.parcel.visible && __game.game.scarecrow));
    await page.keyboard.press('Escape');
    await tick(page, 2);
    await page.evaluate(() => { __game.account.owed = 'seeds'; });
    await page.click('#invite');
    await page.waitForFunction(() => __game.farm.on);
    await page.click('#play');
    await page.waitForFunction(() => __game.playing);
    await tick(page, 5);
    let now = await state(page);
    check('together the presents wait, the scarecrow stays', !now.parcel && !now.crate && now.scarecrow && now.owed === 'seeds' && !now.title);
    check('and no sign-in button', !(await page.isVisible('#gift')));
    await page.keyboard.press('Escape');
    await tick(page, 2);
    check('not in the menu either', !(await page.isVisible('#gift')));
  },

  async off() {
    const page = await visit({ patch: false });
    await settle(page);
    await tick(page, 5);
    const now = await state(page);
    check('off Patch there is no parcel, crate or scarecrow', !now.crate && !now.parcel && !now.scarecrow);
    await page.keyboard.press('Escape');
    await tick(page, 2);
    check('and no button', !(await page.isVisible('#gift')));
  },
};
await Promise.all(Object.entries(scenes).filter(([name]) => !only || name === only).map(async ([name, run]) => { try { await run(); } catch (error) { check(`${name} ran to the end`, false, error.message.slice(0, 500)); } }));
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
