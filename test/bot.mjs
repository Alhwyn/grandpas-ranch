// Plays the real game with synthetic key presses, from the first seed to the ending.
import { open, shot } from './lib.mjs';
const { b, p } = await open(640, 360);
await p.evaluate(async (policy) => {
  const { CROPS, NOTES } = await import('/src/economy.js');
  const g = __game;
  const key = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c, bubbles: true }));
  const down = {};
  const set = (c, v) => { if (Boolean(down[c]) !== v) { down[c] = v; key(v ? 'keydown' : 'keyup', c); } };
  document.querySelector('#play').click();
  document.querySelector('#paper .primary').click();
  const log = window.log = [];
  const T = () => (g.game.time / 60).toFixed(1);
  const F = [[7, -3], [-7, -3], [7, -14], [-7, -14], [7, -25], [-7, -25]];
  const px = (i) => F[i >> 4][0] + (i % 4 - 1.5) * 1.7;
  const pz = (i) => F[i >> 4][1] + ((i >> 2) % 4 - 1.5) * 1.7;
  let mode = 'tend';
  let last = 0;
  let lastStep = -1;
  const go = (x, z, stop) => {
    const P = g.player.position;
    const d = Math.hypot(x - P.x, z - P.z);
    g.player.yaw = Math.atan2(-(x - P.x), -(z - P.z));
    set('KeyW', d > stop);
    set('ShiftLeft', d > 6);
    return d <= stop;
  };
  window.step = (n) => {
    for (let k = 0; k < n; k++) {
      if (!g.playing) {
        if (g.game.flown) return 'end';
        (document.querySelector('#paper:not([hidden]) .primary') || document.querySelector('#menu:not([hidden]) #play'))?.click();
        set('KeyE', false);
        set('KeyW', false);
      }
      const G = g.game;
      const P = g.player.position;
      if (g.flight) { set('KeyW', false); set('KeyE', false); g.tick(0.066); continue; }
      if (k % 15 === 0) {
        g.choose(G.money < CROPS[G.seeds - 1].seed * 4 ? 0 : G.seeds - 1);
        const all = g.offers(G).filter((o) => o.price !== null && !o.locked && !['tractor', 'harvester'].includes(o.id) && o.page !== 'cart');
        // Fruit: whatever the cart has that costs little next to the purse, and that beats the best plain crop.
        for (const o of g.offers(G).filter((o) => o.page === 'cart' && !o.locked && o.price < G.money * 0.15 && CROPS.find((c) => c.id === o.id).from >= G.seeds - 2)) { g.buy(o.id); log.fruit = (log.fruit ?? 0) + 1; }
        const held = CROPS.map((c, i) => i).filter((i) => G.bag[CROPS[i].id] > 0).pop();
        if (held !== undefined) g.choose(held);
        const o = all.filter((v) => v.page !== 'balloon').sort((x, y) => x.price - y.price);
        const part = all.find((v) => v.page === 'balloon');
        let want = o[0];
        if (part && (!want || part.price <= want.price)) want = part;
        if (want && G.money >= want.price && g.buy(want.id)) {
          log.push(`${T()} ${want.name} $${want.price} | known ${G.known} served ${G.served} giants ${G.giants} lucky ${G.lucky} wishes ${G.wishes} run ${G.bestRun}`);
          
        }
        if (G.step !== lastStep) { lastStep = G.step; log.push(`${T()}   goal ${G.step}`); }
      }
      if (g.shot) { set('KeyE', false); g.tick(0.066); continue; }
      if (G.debt.won !== window.won) { window.won = G.debt.won; log.push(`${T()} *** farms ${G.debt.won} picked ${G.picked}`); }
      if (G.debt.tags !== window.tags) { window.tags = G.debt.tags; log.push(`${T()} tags ${G.debt.tags} fees ${G.debt.fees}`); }
      const NOTE = NOTES[G.debt.won];
      // Pays a whole part once it is affordable; a dutiful player also pays each collection.
      const pays = g.taxman.collecting && (G.money >= NOTE + G.debt.fees - G.debt.paid + 60 || (policy === 'patient' && G.debt.due < 25 && G.debt.recent < NOTE * 0.1 && G.money > NOTE * 0.12));
      if (g.taxman.waiting || pays) { g.player.pitch = 0; if (go(10, 9.8, 2.6)) set('KeyE', pays || k % 6 < 3); else set('KeyE', false); g.tick(0.066); continue; }
      if (g.ready(G)) { if (go(0, -52, 5.5) && k % 6 === 0) set('KeyE', !down.KeyE); g.tick(0.066); continue; }
      let best = -1;
      let bd = 1e9;
      for (let i = 0; i < G.fields * 16; i++) {
        const s = g.garden.state(i);
        const plot = g.garden.plots[i];
        if (plot.busy || (s === 'growing' && plot.wet)) continue;
        if (plot.part >= 0 && plot.part !== i) continue;
        if (s === 'ripe' && plot.part < 0 && (g.garden.hope(i) || (plot.over < 1 && (policy === 'patient' || plot.luck)))) continue;
        const d = Math.hypot(px(i) - P.x, pz(i) - P.z) + (s === 'ripe' ? -1.5 : 0) + (s === 'growing' ? 1 : 0);
        if (d < bd) { bd = d; best = i; }
      }
      if (mode === 'tend' && (g.basket.length >= (G.stand ? 24 : 16) || (best < 0 && g.basket.length))) mode = 'sell';
      if (mode === 'tend' && best < 0 && G.stand && !G.jobs.keeper) mode = 'sell';
      if (mode === 'sell') {
        if (!G.stand) {
          if (go(15.6, -5, 3.4)) { set('KeyE', k % 6 < 3); if (!g.basket.length) mode = 'tend'; } else set('KeyE', false);
        } else if (go(15.6, 3.2, 1.2)) {
          set('KeyE', true);
          last += 0.066;
          if (last > (G.jobs.keeper ? 0.5 : best < 0 ? 10 : 14)) { mode = 'tend'; last = 0; }
        } else set('KeyE', false);
      } else if (best >= 0) {
        const close = go(px(best), pz(best), 2.6);
        g.player.pitch = -Math.atan2(1.35, Math.hypot(px(best) - P.x, pz(best) - P.z));
        set('KeyE', close && !(g.garden.state(best) === 'ripe' && g.garden.plots[best].over < 1 && k % 4 === 0));
      } else { set('KeyW', false); set('KeyE', false); }
      g.tick(0.066);
    }
    return 'more';
  };
}, process.argv[2] ?? 'patient');
const start = Date.now();
let r = 'more';
for (let i = 0; r === 'more' && Date.now() - start < 420000 && i < 90; i++) r = await p.evaluate(() => step(1000));
console.log(await p.evaluate(() => log.join('\n') + `\nfruit seeds bought ${log.fruit}, planted ${__game.game.fruited}, kinds ${__game.game.grown.join(' ')}`), '\n', r, await p.evaluate(() => JSON.stringify({ ...__game.game, stock: __game.stock.map((s) => s.length), basket: __game.basket.length, pos: __game.player.position })), (Date.now() - start) / 1000);
if (r === 'end') await shot(p, 'end');
await b.close();
