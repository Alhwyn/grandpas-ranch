// Plays the real game with synthetic key presses, from the first seed to the ending.
import { open, shot } from './lib.mjs';
const { b, p } = await open(640, 360);
await p.evaluate(async (policy) => {
  const E = await import('/src/economy.js'); window.PL = await import('/src/place.js');
  const { CROPS, BILL } = E;
  const g = __game;
  const key = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c, bubbles: true }));
  const down = {};
  const set = (c, v) => { if (Boolean(down[c]) !== v) { down[c] = v; key(v ? 'keydown' : 'keyup', c); } };
  document.querySelector('#play').click();
  g.endStory(); await new Promise((r) => setTimeout(r, 1000));
  const log = window.log = [];
  const T = () => (g.game.time / 60).toFixed(1);
  const F = [[7, -3], [-7, -3], [7, -14], [-7, -14], [7, -25], [-7, -25]];
  const px = (i) => F[i >> 4][0] + (i % 4 - 1.5) * 1.7;
  const pz = (i) => F[i >> 4][1] + ((i >> 2) % 4 - 1.5) * 1.7;
  let mode = 'tend';
  window.sales = {}; const was = g.visitors.on.served; g.visitors.on.served = (x) => { const m = Math.floor(g.game.time / 60); const r = window.sales[m] ??= { n: 0, sum: 0, dish: 0, gold: 0, marks: 0, giant: 0, top: 0, what: '' }; r.n++; r.sum += x.price; if (x.dish) r.dish += x.price; else for (const i of x.items) { const w = g.worth(i) * 2; if (i.luck) r.gold += w; if (i.marks) r.marks += w; if (i.giant) r.giant += w; } if (x.price > r.top) { r.top = x.price; r.what = x.dish ? x.dish.id : JSON.stringify(x.items[0]); } return was(x); };
  let last = 0;
  let lastStep = -1;
  const go = (x, z, stop) => {
    const P = g.player.position;
    const d = Math.hypot(x - P.x, z - P.z);
    if (g.tick && (go.n = (go.n ?? 0) + 1) % 25 === 0) { if (go.was && d > stop && Math.hypot(P.x - go.was[0], P.z - go.was[1]) < 0.5) { go.dodge = 22; go.side = -(go.side ?? 1); } go.was = [P.x, P.z]; }
    go.dodge = Math.max(0, (go.dodge ?? 0) - 1);
    g.player.yaw = Math.atan2(-(x - P.x), -(z - P.z)) + (go.dodge ? 1.5 * go.side : 0);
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
        { const top = Math.min(8, G.seeds) - 1; if (top > 0 && E.owned(G, top) < 6 && G.money > E.packOf(G) * CROPS[top].seed * 1.3) { if (g.buy('more-' + CROPS[top].id)) log.packs = (log.packs ?? 0) + 1; } let s = top; while (s > 0 && !E.owned(G, s)) s--; g.choose(s); }
        const tip = E.offers(G).find((o) => o.id === g.goal().buy) ?? (G.stand && !g.goal().money ? E.advise(G) : null);
        if (tip && !tip.locked && G.money >= tip.price && g.buy(tip.id)) log.push(`${T()}     bought ${tip.name} $${tip.price}`);
        if (g.goal().at === 'stand' && !G.stand && G.money >= E.STAND_PRICE && g.buy('stand')) log.push(`${T()}     stand`);
        if (g.goal().at === 'cart') for (const o of g.offers(G).filter((o) => o.page === 'cart' && !o.locked && o.price <= G.money)) { g.buy(o.id); break; }
        const held = CROPS.map((c, i) => i).filter((i) => G.bag[CROPS[i].id] > 0).pop();
        if (window.want !== undefined && E.owned(G, window.want) > 0) g.choose(window.want); else if (held !== undefined) g.choose(held);
        if (g.goal().at === 'hill' && g.goal().text.startsWith('See')) g.seen.hill = true;
        if (G.barn > 1 && g.kitchen.left > 0) { const { DISHES, brew, fill } = E; const all = [...g.basket, ...g.stock.flat()]; const best = DISHES.map((d) => [d.id, fill(d.id, all)]).filter(([, i]) => i).sort((x, y) => (G.cooked[x[0]] ? 1 : 0) - (G.cooked[y[0]] ? 1 : 0) || brew(G, ...y).pays - brew(G, ...x).pays)[0]; if (best && k % 60 === 0) { g.cook(best[0]); } }
        if (G.step !== lastStep) { lastStep = G.step; log.push(`${T()}   goal ${G.step} ${g.goal().text} | $${Math.round(G.money)} beds ${G.beds} can buy ${document.querySelector('#can').hidden ? '-' : document.querySelector('#can span').textContent}`); }
      }
      if (g.shot) { set('KeyE', false); g.tick(0.066); continue; }
      if (G.debt.won !== window.won) { window.won = G.debt.won; log.push(`${T()} *** farms ${G.debt.won} picked ${G.picked}`); }
      if (!G.woke) { if (go(3.6, 2.9, 3)) set('KeyE', k % 60 > 0); g.tick(0.066); continue; }
      const pays = G.debt.heard && !G.debt.done && G.money >= BILL;
      if ((!G.debt.heard && g.goal().at === 'mail') || pays) { g.player.pitch = 0; if (go(2.6, 9.5, 1.9)) set('KeyE', k % 60 > 0); else set('KeyE', false); g.tick(0.066); continue; }
      if (G.debt.done && !window.paidAt) { window.paidAt = 1; log.push(`${T()} PAID`); }
      const farm = /^farm(\d)/.exec(g.goal().at ?? '')?.[1];
      if (farm !== undefined) {
        const n = g.neighbors.all[farm]; const land = G.lands[farm];
        if (g.goal().text !== window.job) { window.job = g.goal().text; log.push(`${T()} ~~~ ${window.job}`); }
        const { clumpAt } = window.PL; const { crop, many } = E.favorOf(G, +farm) ?? {};
        if (n && (!land.met || (!land.gave && [...g.basket, ...g.stock.flat()].filter((x) => x.crop === crop).length > 0))) { g.player.pitch = 0.1; if (go(n.position.x, n.position.z, 2.1)) set('KeyE', k % 20 > 10); else set('KeyE', false); g.tick(0.066); continue; }
        if (land.gave && !land.open) { const c = g.neighbors.left(+farm).find((q) => q !== n.target); if (c !== undefined) { const [cx, cz] = clumpAt(c); if (go(cx, cz, 1.9)) { g.player.pitch = -Math.atan2(1.35, Math.hypot(cx - P.x, cz - P.z)); set('KeyE', k % 60 > 0); } else set('KeyE', false); } else { set('KeyE', false); set('KeyW', false); } g.tick(0.066); continue; }
        const said = g.goal().text; const ask = CROPS.findIndex((c) => c.id === window.PL.FARMS[farm].crop);
        const visit = land.sown && ((said.startsWith('Hear')) || (said.startsWith('Bring') && [...g.basket, ...g.stock.flat()].filter((x) => x.crop === ask).length >= Math.min(10 - land.brought, 5)));
        if (said.startsWith('Bring')) { window.want = ask; if (E.owned(G, ask) < 2) g.buy('more-' + CROPS[ask].id); } else window.want = undefined;
        if (visit) { g.player.pitch = 0.1; if (go(n.position.x, n.position.z, 2.1)) set('KeyE', k % 20 > 10); else set('KeyE', false); g.tick(0.066); continue; }
        if (said.startsWith('Grow') && land.sown) { const i = g.garden.in(+farm).find((q) => g.garden.state(q) === 'empty'); if (i !== undefined) { const [cx, cz] = [window.PL.plotX(i), window.PL.plotZ(i)]; if (go(cx, cz, 1.7)) { g.player.pitch = -Math.atan2(1.35, Math.hypot(cx - P.x, cz - P.z)); set('KeyE', k % 60 > 0); } else set('KeyE', false); g.tick(0.066); continue; } }
        if (land.open && !land.sown) { const i = g.garden.in(+farm)[5]; const [cx, cz] = [window.PL.plotX(i), window.PL.plotZ(i)]; if (go(cx, cz, 1.7)) { g.player.pitch = -Math.atan2(1.35, Math.hypot(cx - P.x, cz - P.z)); set('KeyE', k % 60 > 0); } else set('KeyE', false); g.tick(0.066); continue; }
      }
      if (g.ready(G)) { if (go(0, -52, 5.5) && k % 6 === 0) set('KeyE', !down.KeyE); g.tick(0.066); continue; }
      const nx = g.garden.next;
      if (nx >= 0 && G.earned && G.money >= g.bedPrice(G) && g.goal().at === 'next') {
        if (go(px(nx), pz(nx), 2.4)) { g.player.pitch = -Math.atan2(1.35, Math.hypot(px(nx) - P.x, pz(nx) - P.z)); set('KeyE', k % 60 > 0); } else set('KeyE', false);
        const was = G.beds; g.tick(0.066); if (G.beds !== was) log.push(`${T()}   beds ${G.beds}`); continue;
      }
      let best = -1;
      let bd = 1e9;
      for (let i = 0; i < G.fields * 16; i++) {
        if (!g.garden.opened(i)) continue;
        const s = g.garden.state(i);
        const plot = g.garden.plots[i];
        if (plot.busy || (s === 'growing' && (plot.wet || (G.beds < 2)))) continue;
        if (plot.part >= 0 && plot.part !== i) continue;
        if (s === 'ripe' && plot.part < 0 && (g.garden.hope(i) || (plot.over < 1 && ((policy !== 'hasty' && G.beds > 3) || plot.luck)))) continue;
        const d = Math.hypot(px(i) - P.x, pz(i) - P.z) + (s === 'ripe' ? -1.5 : 0) + (s === 'growing' ? 1 : 0);
        if (d < bd) { bd = d; best = i; }
      }
      if (mode === 'tend' && (g.basket.length >= Math.min(E.supply(G, 'carry'), G.stand ? 24 : Math.max(1, G.beds)) || (best < 0 && g.basket.length))) mode = 'sell';
      if (mode === 'tend' && best < 0 && G.stand && !G.jobs.keeper) mode = 'sell';
      if (mode === 'sell') {
        if (!G.stand) {
          if (go(15.6, -5, 3.4)) { set('KeyE', k % 60 > 0); if (!g.basket.length) mode = 'tend'; } else set('KeyE', false);
        } else if (go(15.6, 3.2, 1.2)) {
          set('KeyE', true);
          last += 0.066;
          if (last > (G.jobs.keeper ? 0.5 : best < 0 ? 10 : 14)) { mode = 'tend'; last = 0; }
        } else set('KeyE', false);
      } else if (best >= 0) {
        const close = go(px(best), pz(best), 2.6);
        g.player.pitch = -Math.atan2(1.35, Math.hypot(px(best) - P.x, pz(best) - P.z));
        set('KeyE', close);
      } else { set('KeyW', false); set('KeyE', false); }
      g.tick(0.066);
    }
    return 'more';
  };
}, process.argv[2] ?? 'patient');
const start = Date.now();
let r = 'more';
const upTo = +(process.argv[3] ?? 12);
for (let i = 0; r === 'more' && Date.now() - start < +(process.argv[4] ?? 160) * 1000 && await p.evaluate(() => __game.game.time) < upTo * 60; i++) r = await p.evaluate(() => step(300));
console.log(await p.evaluate(() => log.join('\n') + `\npacks ${log.packs} fruit seeds bought ${log.fruit}, planted ${__game.game.fruited}, kinds ${__game.game.grown.join(' ')}`), '\n', r, await p.evaluate(() => JSON.stringify({ ...__game.game, stock: __game.stock.map((s) => s.length), basket: __game.basket.length, pos: __game.player.position })), (Date.now() - start) / 1000);
if (r === 'end') await shot(p, 'end');
console.log(await p.evaluate(() => Object.entries(window.sales).map(([m, r]) => `sales ${m}: ${r.n} people, ${(r.sum / 1e6).toFixed(2)}M, dishes ${(r.dish / r.sum * 100).toFixed(0)}%, gold ${(r.gold / r.sum * 100).toFixed(0)}%, marks ${(r.marks / r.sum * 100).toFixed(0)}%, giants ${(r.giant / r.sum * 100).toFixed(0)}%, top ${(r.top / 1e6).toFixed(2)}M ${r.what}`).join('\n')));
await b.close();
