import * as THREE from 'three';
import { OUT, pathDistance, HOUSE, STAND, TRUCK, MAILBOX, HILL, TREE, NEST, CART, GIFTS, FIELDS, FARMS, LANDS, CLUMPS, clumpAt, plotX, plotY, plotZ, height } from './place.js';
import { Neighbors } from './neighbors.js';
import { TIPS } from './tips.js';
import { owns, sendHome, owned, usable, HAND, packOf, stow, tidy, stockUp, isNight, untilTurn, dayOf, shelfSlots, SHELF_AT, room, hired, SUPPLIES, CROPS, BASIC, RARITY, isFruit, bears, choices, JOBS, PARTS, ROBOTS, FOLK, SHOPS, DISHES, TODAY, STAND as MARKUP, fill, brew, nextToday, ANIMALS, EGGS, count, stamps, has, turnedUp, bedPrice, BEDS, STAND_PRICE, VALLEY, LUCK, RUN, newGame, supply, WORK, TOOLS, skill, span, width, ROOM, alone, crew as hasCrew, ready, pace, freed, BILL, WAKES, progress, carryOver, offers, advise, buy, worth, short, times, special, look as looks, MARKS, RARE_MARKS } from './economy.js';
import { DEMAND, RECEIPT, HOME, due, started as called } from './bill.js';
import { Story } from './intro.js';
import { Tree, glow, lastSeed } from './tree.js';
import { wake, paintWake } from './wake.js';
import { art } from './art.js';
import { LETTERS, NEXT, NOTES, SKY, mail, goal, learning, chapter } from './story.js';
import { WORDS, TALES, taleLines } from './tales.js';
import { Garden } from './garden.js';
import { EMPTY, GROWING, RIPE } from './rules/beds.js';
import { Visitors, Crew, nameOf } from './rules/people.js';
import { Crowd, bodiesIn } from './people.js';
import { Cast } from './cast.js';
import { Folk, CHAT, BEEPS } from './folk.js';
import { Busy } from './busy.js';
import { SeedCart, SHOWN } from './cart.js';
import { Sprinklers, Tractor } from './machines.js';
import { Weather } from './weather.js';
import { Robot } from './robot.js';
import { Robots } from './rules/robots.js';
import { fromBarn, KETTLE } from './barn.js';
import { Pets, petName } from './pets.js';
import { fur } from './beast.js';
import { Book } from './book.js';
import { Kitchen } from './kitchen.js';
import { newWish, fits, granted, handsOver, hopeful, wishText } from './wishes.js';
import { bloomed, canPay, settleBill, spread, stir, stirs } from './rules/moments.js';
import { lay, items, light, cropMesh, cropMaterial } from './produce.js';
import { Pace } from './pace.js';
import { follow, track } from './progress.js';
import { CRATES, Person, coin } from './ranch.js';
import { mesh, sculpture } from './models.js';
import { Player } from './player.js';
import { Account } from './account.js';
import { Gifts } from './gifts.js';
import { PRESENTS, dayName, give } from './rules/presents.js';
import { CLOSED, KEEP, MOST, Together, sorry } from './net.js';
import { OWN } from './rules/farm.js';
import { Shared } from './shared.js';
import { Friends } from './friends.js';
import { Bits, Pickups } from './effects.js';
import { Sound, Music, wordTimes } from './sound.js';
import { Heaven, BASE, atHome, cups } from './heaven.js';
import { ACRES } from './acres.js';
import { World } from './world.js';
import { Outing } from './outing.js';
import { board } from './valley.js';
import { gpu, gpuRenderer, able, BROKEN } from './gpu.js';
import { warm } from './warm.js';
import { takePictures } from './pictures.js';
import { LOOK } from './look.js';
import { TuningPanel } from './tuning.js';
import { tune } from './rules/tune.js';
import { Input } from './input.js';
import { Menu } from './menu.js';
import { settings, saveSettings } from './settings.js';
import * as store from './save.js';
import sheetPicture from './gui/sheet.webp';
import coinPicture from './gui/coin.webp';
import letterPicture from './gui/letter.webp';

const DOOR = fromBarn(0, 0, 6.6);
const POT = fromBarn(KETTLE.x, 0, KETTLE.z);
const REACH = 4.6;

const $ = (selector) => document.querySelector(selector);
const canvas = $('#view');
const quality = () => window.patch?.quality ?? (matchMedia('(pointer: coarse)').matches ? 'medium' : 'high');
await Promise.all(['700', '900'].map((w) => document.fonts.load(`${w} 40px "Fraunces Variable"`))).catch(() => {});

const antialias = quality() !== 'low';
const renderer = gpu ? await gpuRenderer({ canvas, antialias }, () => save()) : new THREE.WebGLRenderer({ canvas, alpha: true, antialias, powerPreference: 'high-performance' });
if (!gpu) renderer.toneMapping = THREE.NeutralToneMapping;
const freshShadows = () => { if (gpu) renderer.shadowsDue = true; else renderer.shadowMap.needsUpdate = true; };
const pictures = takePictures(renderer);
renderer.setClearColor('#d3e6ef', 1);
const notepaper = Object.assign(new Image(), { src: sheetPicture });
await notepaper.decode().catch(() => {});
const sheetPattern = (g) => { const p = g.createPattern(notepaper, 'repeat'); p.setTransform(new DOMMatrix().translate(-60, -60)); return p; };
const pictureURL = { ...Object.fromEntries(Object.entries(pictures).map(([id, c]) => [id, c.toDataURL('image/webp', 0.92)])), coin: coinPicture, letter: letterPicture };
const scene = new THREE.Scene();
const world = new World(scene, renderer, quality());
const camera = new THREE.PerspectiveCamera(tune.view, 1, 0.06, 1800);
scene.add(camera);

const game = newGame();
const basket = [];
let coming = 0;
const BIN = 100;
const holds = () => supply(game, 'carry') + (tractor.riding && game.machines.harvester ? BIN : 0);
const space = () => holds() - basket.length - coming - Number(Boolean(prize));
const stock = CROPS.map(() => []);
const seen = { planted: 0, sown: 0, watered: 0, stocked: 0, hill: false, grown: 0 };
const player = new Player();
player.onStep = () => sound.step(pathDistance(player.position.x, player.position.z) < 1.3);
player.obstacles.push(...world.obstacles);
const input = new Input(canvas, $('#touch'));
const sound = new Sound();
const music = new Music();
const bits = new Bits(scene, 500, new THREE.OctahedronGeometry(1).scale(1, 0.6, 0.8));
const puffs = new Bits(scene, 160, new THREE.IcosahedronGeometry(1, 2), true);
const firm = cropMaterial(false);
const COIN = CROPS.length;
const drops = new Bits(scene, 420, new THREE.IcosahedronGeometry(1, 1).scale(1, 1.5, 1));
const pickups = new Pickups(scene, [...CROPS.map(({ id }) => light[id][0]), coin], new THREE.MeshLambertMaterial({ vertexColors: true }));
const garden = new Garden(scene, game);

const number = (n) => Math.floor(n).toLocaleString('en-US');
const colors = Object.fromEntries(Object.entries({ soil: LOOK.soil[1], water: '#bfe6f0', leaf: LOOK.leaf[1], gold: '#ffd76a', dust: '#e6c999', smoke: '#f3e6da', bow: '#f7a8d0', spark: '#fff2a0', star: '#d59bff', heart: '#ff6f7d' }).map(([k, c]) => [k, new THREE.Color(c)]));
const spot = new THREE.Vector3();
const eye = new THREE.Vector3();
const direction = new THREE.Vector3();

let playing = false;
let started = false;
let pausedAt = 0;
let titleTime = 0;
let wait = 0;
let run = { count: 0, time: 0 };
let sweepAll = false;
let wishWait = 6;
let crowdWait = 100;
let flight = null;
let shot = null;
let inflated = 0;
let sinceSave = 0;
let nextBird = 3;
let nextSmoke = 0;
let hudWait = 0;
let shownMoney = 0;
let aimed = null;

const HELD = 0.42;
const tools = {};
{
  const held = (geometry) => { const m = sculpture(geometry); m.castShadow = m.receiveShadow = false; return m; };
  const right = (thing, pose = {}) => {
    const group = new THREE.Group();
    const fist = held(art.arm);
    fist.position.set(...(pose.at ?? [0, 0, 0]));
    fist.rotation.set(...(pose.turn ?? [0, 0, 0]));
    group.add(thing, fist);
    group.visible = false;
    camera.add(group);
    return group;
  };
  tools.plant = ['held-trowel', 'held-stick', 'held-drill'].map((name) => right(held(art[name])));
  tools.water = [right(held(art['held-can']), { at: [0, 0.2, 0.205], turn: [-0.6, 0, 0] }), right(held(art['held-hose']))];
  tools.seed = right(lastSeed(0.11), { at: [0, -0.055, 0.02] });
  tools.pull = right(new THREE.Group());
  const longer = (arm) => {
  const long = arm.clone();
  const { position } = long.attributes;
  const [wx, wy, wz, ax, ay, az] = [0.062, -0.012, 0.118, 0.398, -0.418, 0.816];
  for (let i = 0; i < position.count; i++) {
    const past = Math.max(0, (position.getX(i) - wx) * ax + (position.getY(i) - wy) * ay + (position.getZ(i) - wz) * az - 0.1) * 1.3;
    position.setXYZ(i, position.getX(i) + ax * past, position.getY(i) + ay * past, position.getZ(i) + az * past);
  }
  return long;
  };
  const sleeves = [art.arm, art['arm-glove'], art['arm-magic']];
  const reaching = sleeves.map(longer);
  let worn = 0;
  tools.wear = (n) => {
    if (n === worn) return;
    worn = n;
    for (const one of tools.water) one.children[1].geometry = sleeves[n];
    for (const one of [...tools.plant, tools.pull]) one.children[1].geometry = reaching[n];
    left.geometry = reaching[n];
  };
  for (const one of [...tools.plant, tools.pull]) one.children[1].geometry = reaching[0];
  tools.pull.prize = CROPS.map(({ id }) => {
    const m = cropMesh(items[id], 1, firm);
    m.castShadow = m.receiveShadow = false;
    items[id].computeBoundingBox();
    const { min, max } = items[id].boundingBox;
    m.scale.setScalar(HELD / Math.max(max.y - min.y, (max.x - min.x) * 1.2));
    m.position.set(0, -max.y * m.scale.y + (id === 'carrot' ? 0.05 : 0.0), 0);
    tools.pull.add(m);
    return m;
  });
  tools.basket = new THREE.Group();
  const left = held(art.arm);
  left.position.set(-0.03, 0.33, 0);
  left.geometry = reaching[0];
  left.scale.x = -1;
  left.rotation.z = -Math.PI / 2;
  tools.basket.add(held(art['held-basket']), left);
  tools.load = CROPS.map(({ id }) => { const m = cropMesh(items[id], 12, firm); m.castShadow = m.receiveShadow = false; tools.basket.add(m); return m; });
  camera.add(tools.basket);
}
let holding = 'plant';
let bump = 0;
let gesture = 0;

const LOAD = Array.from({ length: 12 }, (_, i) => { const a = i * 2.4; const r = 0.045 + 0.105 * Math.sqrt((i % 6) / 6); return [Math.cos(a) * r, 0.02 + Math.floor(i / 6) * 0.08, Math.sin(a) * r, a]; });
const SIZES = { carrot: 0.62, strawberry: 0.8, corn: 0.6, tomato: 0.62, pumpkin: 0.3, sunflower: 0.42, watermelon: 0.3, cloudberry: 0.72, ...SHOWN };
const dummy = new THREE.Object3D();

function drawLoad() {
  const counts = CROPS.map(() => 0);
  basket.slice(-12).forEach((item, i) => {
    const [x, y, z, a] = LOAD[i];
    dummy.position.set(x, y, z);
    dummy.rotation.set(Math.sin(a) * 0.8, a, Math.cos(a) * 0.8);
    dummy.scale.setScalar(SIZES[CROPS[item.crop].id] * Math.min(1.7, item.size * (1 + 0.5 * (item.grown ?? 0)) * (item.giant ? 1.5 : 1)));
    dummy.updateMatrix();
    tools.load[item.crop].setMatrixAt(counts[item.crop], dummy.matrix);
    tools.load[item.crop].setLuck(counts[item.crop]++, looks(item));
  });
  tools.load.forEach((m, i) => m.done(counts[i]));
}

const shelves = CROPS.map(({ id }) => light[id].map((g) => { const m = cropMesh(g, 9, firm); m.castShadow = false; scene.add(m); return m; }));
function drawStock() {
  world.stand.updateMatrixWorld();
  stock.forEach((list, k) => {
    const count = Math.min(9, list.length);
    const [cx, cy, cz] = CRATES[k];
    for (let i = 0; i < count; i++) {
      if (isFruit(k)) {
        const top = i > 5;
        lay(dummy, CROPS[k].id, SIZES[CROPS[k].id] * 0.92, i + k, [cx, cy + (count > 5 ? 0.04 : 0), cz], top ? [[-0.065, 0.02], [0.07, -0.02], [0, 0.05]][i - 6] : [((i % 3) - 1) * 0.12, i < 3 ? -0.062 : 0.062], Number(top));
        dummy.matrix.premultiply(world.stand.matrixWorld);
        for (const m of shelves[k]) { m.setMatrixAt(i, dummy.matrix); m.setLuck(i, looks(list[i])); }
        continue;
      }
      const wide = ['pumpkin', 'watermelon', 'sunflower'].includes(CROPS[k].id);
      spot.set(cx + ((i % 3) - 1) * (wide ? 0.14 : 0.13), cy + 0.05 + Math.floor(i / 6) * 0.07, cz - 0.16 + (Math.floor(i / 3) % 2) * 0.24).applyMatrix4(world.stand.matrixWorld);
      dummy.position.copy(spot);
      dummy.rotation.set(0.25 * Math.sin(i * 2), i * 1.9, wide ? 0 : 0.9 + Math.sin(i) * 0.3);
      dummy.scale.setScalar(SIZES[CROPS[k].id] * 0.92);
      dummy.updateMatrix();
      for (const m of shelves[k]) { m.setMatrixAt(i, dummy.matrix); m.setLuck(i, looks(list[i])); }
    }
    for (const m of shelves[k]) m.done(game.stand ? count : 0);
  });
}

function toast(text, kind = '', seconds = 4.2) {
  const line = document.createElement('div');
  line.textContent = text;
  line.className = kind;
  line.style.animationDuration = `${seconds}s`;
  $('#toasts').append(line);
  while ($('#toasts').children.length > 1) $('#toasts').firstChild.remove();
  setTimeout(() => line.remove(), seconds * 1000);
}

const NOTE_GAP = 90;
let lastNote = -Infinity;
function learn(id) {
  game.told[id] ??= 0;
  if (game.told[id] || !TIPS[id].note || !playing || learning(game) || game.time - lastNote < NOTE_GAP) return;
  game.told[id] = 1;
  lastNote = game.time;
  toast(TIPS[id].note);
}

function shout(big, small) {
  const label = $('#shout');
  label.querySelector('b').textContent = big;
  label.querySelector('span').textContent = small;
  label.classList.remove('on');
  void label.offsetWidth;
  label.classList.add('on');
}

let floats = 0;
function float(text, at, kind = '') {
  if (floats > 8 || !playing || flight) return;
  spot.copy(at).project(camera);
  if (spot.z > 1 || Math.abs(spot.x) > 1 || Math.abs(spot.y) > 1) return;
  const tag = document.createElement('div');
  tag.className = `float ${kind}`;
  tag.textContent = text;
  tag.style.left = `${(spot.x + 1) * 50}%`;
  tag.style.top = `${(1 - spot.y) * 50}%`;
  $('#hud').append(tag);
  floats++;
  setTimeout(() => { tag.remove(); floats--; }, 1000);
}

const bubbles = new Map();
function bubbleFor(crop, many, fond) {
  const key = `${crop}-${many}-${Boolean(fond)}`;
  if (!bubbles.has(key)) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 200;
    const g = c.getContext('2d');
    g.fillStyle = sheetPattern(g);
    g.strokeStyle = '#8f5b32';
    g.lineWidth = 7;
    g.beginPath(); g.roundRect(8, 8, 240, 150, 26); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(108, 154); g.lineTo(128, 192); g.lineTo(150, 154); g.fill();
    const dish = typeof crop === 'string';
    g.drawImage(pictures[dish ? crop : CROPS[crop].id], dish ? 52 : 14, dish ? 4 : 8, 152, 152);
    g.fillStyle = '#3d2734';
    g.font = '900 78px "Fraunces Variable", serif';
    g.textAlign = 'center';
    if (!dish) g.fillText(many, 194, 112);
    if (fond) {
      g.fillStyle = '#d9503c';
      g.beginPath();
      g.moveTo(222, 66);
      g.bezierCurveTo(176, 34, 196, 2, 222, 24);
      g.bezierCurveTo(248, 2, 268, 34, 222, 66);
      g.fill();
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    bubbles.set(key, new THREE.SpriteMaterial({ map, fog: false, toneMapped: false }));
  }
  return bubbles.get(key);
}
function want(person, crop, many, fond) {
  if (crop === null) { if (person.bubble) person.bubble.visible = false; return; }
  if (!person.bubble) {
    person.bubble = new THREE.Sprite(bubbleFor(crop, many, fond));
    person.bubble.scale.set(0.82, 0.64, 1);
    person.bubble.position.y = 2.35;
    person.add(person.bubble);
  }
  person.bubble.visible = true;
  person.bubble.material = bubbleFor(crop, many, fond);
}

function nameTag(name) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.font = '800 44px "Nunito Variable", sans-serif';
  let text = name;
  while (g.measureText(text).width > 430) text = `${text.replace(/\u2026$/, '').slice(0, -1)}\u2026`;
  const wide = g.measureText(text).width + 56;
  g.fillStyle = sheetPattern(g);
  g.beginPath(); g.roundRect(256 - wide / 2, 10, wide, 72, 18); g.fill();
  g.fillStyle = '#3d2734';
  g.textAlign = 'center';
  g.fillText(text, 256, 61);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false, toneMapped: false }));
  tag.scale.set(1.7, 1.7 * 96 / 512, 1);
  return tag;
}
const friends = new Friends(scene, nameTag);
const together = new Together({
  entered() { expect(); if (together.guest) farm.hello(); else if (farm.on && !(lost && !together.back)) farm.hello(store.tied('own')?.key); else shareFarm(); },
  heard: (message) => farm.hear(message),
  joined({ name }) { toast(`${name} came to the farm`, 'friend'); },
  left({ name }) { toast(`${name} went home`, 'friend'); },
  moved: (id, state) => friends.moved(id, state),
  walked: (bytes) => cast.moved(bytes),
  closed(why) {
    if (why === 'left') goHome();
    else if (why === 'removed') { toast(sorry({ code: 'room_full' }), 'bad', 9); goHome(); }
    else lose(why);
  },
  change() { friends.sync(together.others); showParty(); },
});
const bodies = bodiesIn(scene);
const cast = new Cast(bodies, game, garden, {
  want,
  hello: (person) => noise.say('hello', person),
  starts: (one) => team.on.starts(one),
  ends: (one) => team.on.ends(one),
  pouring: (i, one) => team.on.pouring(i, one),
  watered: drip,
  bloom: (person) => folk.adopt(person, 'bloom'),
  left(one) { want(one, null); hush(one); if (one.beast) pets.release(one); },
  pet(one) { pets.adopt(one); },
  neighbor(one, land) { neighbors.settle(one, land); },
  tugged(n, far) { neighbors.tugs[n] = far; },
});
const farm = new Shared(game, garden, stock, cast, () => together.room, () => together.me, {
  started: startSharing,
  place: () => place(),
  home() { if (left) left.homed = true; else takeHome(); },
  over,
  ready(items, first, owner) {
    for (const item of arriving) item.sold = true;
    prize = null;
    basket.splice(0, basket.length, ...items);
    if (first) settle();
    else {
      buying = null;

      showStand();
      world.barn.show(game.barn);
      kitchen.draw();
      drawLoad();
    }
    welcome(first, owner);
    showParty();
  },
  woke() { sprout = 0; },
  dug(from, by) { for (const i of BEDS.slice(from, game.beds)) dugUp(i, by === together.me); },
  got: received,
  sold(total, by) { sold(total, by === together.me); },
  sown(i) { bits.burst(plotX(i), plotY(i) + 0.25, plotZ(i), 7, { color: colors.soil, size: 0.05, speed: 3.2, lift: 1.1 }); },
  watered: splash,
  gone(i, plot) {
    bits.burst(plotX(i), plotY(i) + 0.4, plotZ(i), 10, { color: plot.luck ? colors.gold : colors.leaf, size: 0.05, speed: 3, float: 0.4 });
    if (near({ x: plotX(i), z: plotZ(i) }, 14) && sound.free()) sound.pick(CROPS[plot.crop].id === 'carrot', plot.over);
  },
  get grew() { return performance.now() < blooming ? quiet : grew; },
  stock: drawStock,
  table() { kitchen.draw(); },
  served(id, price, many, lucky, fond) { const person = cast.body(id); if (person) thanked(person, price, many, lucky, fond); },
  took(id, i, crop, size, lucky) { const one = cast.body(id); if (one) carried(one, i, { crop, size, luck: lucky }); },
  unload(id) { const one = cast.body(id); if (!one) return; one.reach = 1; noise.work('unload', one); },
  crowd() { learn('crowd'); sound.till(); },
  cooked(id, tint) { kitchen.serveUp({ id, tint }); kitchen.on.done({ id }); },
  landed() { kitchen.landed(); },
  stocked,
  brewed,
  marked(i, plot) { if (plot.marks & (MARKS.shocked.bit | MARKS.starlit.bit)) announce(i); else grew.marked(i, plot); },
  world: turned,
  struck(...at) { weather.strike(-1, at); },
  falling(...at) { weather.fall(-1, at); },
  sprayed(i) { drip(i); deed(i, 'Watered'); },
  hatched(who, egg) {
    const pet = pets.all.find((one) => one.who === who);
    if (pet) pet.grown = 0.25;
    pets.on.hatched(who, egg);
  },
  pet(what, id, value, by) {
    const pet = cast.body(id);
    if (!pet) return;
    if (what === 'grow' || what === 'gold' || what === 'butt') garden.bounce(value, 1);
    const mine = by === together.me;
    if (what === 'gave' ? mine : what !== 'petted' || mine || near(pet.position, 25)) pets.on[what](pet, value);
  },
  speak(land, text, by) { if (heeds(land, by)) neighbors.on.speak(neighbors.all[land], text); },
  say(land, lines, by) { if (heeds(land, by)) neighbors.on.say(neighbors.all[land], lines); },
  told() { neighbors.on.told(); },
  pulled(n) { neighbors.tugs[n] = 0; neighbors.on.pulled(n); },
  opened(i) { neighbors.on.opened(i); },
  gave(items) { if (handed(items).length) noise.say('thanks', neighbors.near(player.position) ?? {}, true); },
  changed: restock,
  refused() { sound.no(); if (shop.open) fillShop(); },
  bought(id, name, by) {
    const own = by === together.me;
    if (own) sound.bought();
    arrived(id, own);
    const crop = CROPS.findIndex((one) => one.id === id);
    if (own && crop >= 0) { game.seed = crop; if (!isFruit(crop)) game.plain = crop; }
    if (!own && crop < 0 && !id.startsWith('more-')) toast(`${calls(by)} bought: ${name}`, 'friend');
    if (own && buying && shop.open) settled(buying);
    if (own) buying = null;
    restock();
  },
  shelves() { cart.draw(); learn('cart'); },
  awake(land) { views.push({ land }); },
  wished() { learn('wish'); sound.page(); },
  granted: thankful,
  heard(by) { if (by !== together.me) toast(`${calls(by)} opened the bill from the Tax Department: $${number(BILL)}`, 'bad', 7); },
  paid(by) { blooming = performance.now() + BLOOMS; views.push({ paid: true }); if (by !== together.me) toast(`${calls(by)} paid grandpa's bill!`, 'gold', 7); },
  acre: (i) => outing.turned(i),
  farmed(i, by) {
    outing.farmed(i, by === together.me);
    if (by !== together.me) toast(`${calls(by)} unlocked ${ACRES[i].name}'s ${ACRES[i].machine.toLowerCase()}`, 'friend');
  },
  turf: (one) => outing.heard(one),
  boarded(left, by) {
    boards = performance.now() + left * 1000;
    if (by !== together.me) toast(`${calls(by)} is in the balloon. Climb in on the hill, it lifts off in ${left} seconds`, 'gold', 8);
  },
  leaves(land) {
    for (const item of arriving) item.sold = true;
    prize = null;
    emptied(neighbors.all[land]);
  },
  mown(got, count) {
    run.count = count;
    run.time = RUN.time;
    for (const { i, item, fresh, kept } of got) { if (fresh.length) stamped(item, fresh); mown(i, item, kept); }
  },
});
const calls = (id) => together.others.find((one) => one.id === id)?.name ?? 'A friend';
const BLOOMS = 14000;
const quiet = {
  ripe() {}, marked() {}, full() {}, giant() {},
  lucky(i) { if (Math.random() < 0.6) bits.burst(plotX(i), plotY(i) + 0.8, plotZ(i), 5, { color: colors.bow, size: 0.07, speed: 4, lift: 1.7, float: 0.5, span: 1.2 }); },
};
const views = [];
let blooming = 0;
let buying = null;
let boards = 0;
let voyage = null;
let back = false;
let berth = 0;
const mineAboard = () => Boolean(farm.on && voyage?.aboard.includes(together.me));
const boarded = () => mineAboard() && !voyage.up && !flight;
function nextView() {
  if (shot || flight || left || tractor.riding || !views.length) return;
  const { land, paid: whole } = views.shift();
  task = null;
  if (whole) { shot = { time: 0, paid: true }; sound.bought(); return; }
  shot = { time: 0, farm: land };
  say(HOME[land]);
  sound.home();
}
const SPOTS = [[-0.42, 0.24], [0.42, 0.24], [-0.42, -0.36], [0.42, -0.36]];
const FLOOR = 0.18;
const HIGH = 140;
const GONE = 160;
function seated(id) {
  const [x, z] = SPOTS[Math.max(0, voyage?.aboard.indexOf(id) ?? 0) % SPOTS.length];
  return [HILL.x + flying.position.x + x, hillTop + flying.position.y + FLOOR, HILL.z + flying.position.z + z];
}
function shareBalloon(dt) {
  const riders = [...friends.all].filter(([id, friend]) => friend.seat === 'balloon' && voyage?.aboard.includes(id));
  if (!flight && !left) {
    const pilot = voyage?.up ? riders[0]?.[1] : null;
    if (pilot) {
      const { x, y, z } = pilot.person.position;
      const [sx, sz] = SPOTS[voyage.aboard.indexOf(riders[0][0]) % SPOTS.length];
      const closer = Math.min(1, dt * 0.8);
      if (y < HIGH) { flying.position.x = x - sx - HILL.x; flying.position.z = z - sz - HILL.z; }
      flying.position.y += (y - FLOOR - hillTop - flying.position.y) * closer;
      flame.visible = Math.sin(performance.now() / 900) > 0.4;
    } else if (!voyage?.up) { flying.position.set(0, 0.12, 0); flame.visible = false; }
    flying.visible = !voyage?.up || flying.position.y + hillTop < HIGH - 5;
  }
  for (const { label, seat } of friends.all.values()) label.visible = !(seat === 'balloon' && mineAboard());
  for (const [id, { person }] of riders) {
    person.visible = flying.visible && !left && person.position.y < HIGH;
    person.position.set(...seated(id));
  }
  if (!boarded()) return;
  player.position.set(...seated(together.me));
  player.velocity.set(0, 0, 0);
}
const heeds = (land, by) => Boolean(neighbors.all[land]) && (by ? by === together.me : near(neighbors.all[land].position, 22));
let seats = { tractor: null, horse: null };
let asked = null;
function turned(world, first) {
  const me = together.me;
  const was = weather.kind;
  weather.set(world.sky, Infinity);
  if (!first && was !== world.sky && world.sky !== 'sun') weather.on.change(world.sky);
  seats = { tractor: world.tractor, horse: world.horse };
  const waited = mineAboard() && !voyage.up;
  voyage = world.flight ?? null;
  if (mineAboard()) berth = voyage.aboard.indexOf(me);
  if (waited && !mineAboard() && !flight && !left) stepOut();
  if (first && voyage) boards = performance.now();
  if (!mineAboard()) back = false;
  if (mineAboard() && voyage.up && !flight && !left && !back) takeOff();
  if (!seats.tractor && !tractor.riding) { tractor.led = null; tractor.park(); }
  if (seats.tractor === me && !tractor.riding) { if (asked === 'tractor') climb(); else farm.ask('rise', place()); }
  if (seats.horse === me && !pets.ridden) { const horse = pets.all.find(({ who }) => who === 'horse'); if (asked === 'horse' && horse) ride(horse); else farm.ask('rise', place()); }
  if (tractor.riding && seats.tractor !== me) hop();
  if (pets.ridden && seats.horse !== me) dismount();
  if (seats[asked]) asked = null;
}
const place = () => [player.position.x, player.position.z, tractor.riding ? tractor.yaw : player.yaw];
function mount(what) {
  if (seats[what]) return;
  asked = what;
  wait = 0.5;
  farm.ask('ride', [], { what });
}
function escort(dt) {
  const at = (what) => friends.all.get(seats[what] === together.me ? null : seats[what]);
  const driver = at('tractor');
  if (driver?.seat === 'tractor') { tractor.follow(driver.person, dt); tractor.led = driver; } else if (tractor.led) { tractor.led = null; tractor.park(); }
  shareBalloon(dt);
  const horse = pets.all.find(({ who }) => who === 'horse');
  if (!horse) return;
  const rider = at('horse');
  horse.held = rider?.seat === 'horse' || pets.ridden === horse;
  if (rider?.seat !== 'horse') return;
  const { position, rotation } = rider.person;
  horse.position.set(position.x + Math.sin(rotation.y) * 0.09, height(position.x, position.z), position.z + Math.cos(rotation.y) * 0.09);
  horse.rotation.y = rotation.y;
  horse.visible = true;
  horse.bow += (0 - horse.bow) * Math.min(1, dt * 7);
  horse.animate(dt, Math.min(4.2, rider.speed * 0.38));
}
let mine = null;
function shareFarm() {
  if (flight) land();
  if (tractor.riding) hop();
  if (pets.ridden) dismount();
  farm.open([...basket, ...arriving, ...(prize ? [prize.item] : [])], [weather.kind, weather.left], { key: store.tied('own')?.key, back: Boolean(store.tied('own')?.again) });
}
let lost = null;
let host = null;
let homing = 0;
let earnedThen = 0;
const TRIES = [0, 1, 2, 4, 8];
const habits = () => Object.fromEntries(OWN.filter((key) => key in game).map((key) => [key, game[key]]));
const visited = () => { const last = store.tied('visit'); return last && Date.now() - last.at < KEEP * 60000 ? last : null; };
function remember() {
  if (!together.room || !together.guest) return;
  store.tie('visit', structuredClone({ code: together.room.code, name: host, at: Date.now(), own: habits(), seen }));
}
function takeHome() {
  lost = null;
  save();
  farm.ask('kept', [], { key: store.tied('own')?.key });
  store.tie('own', null);
  together.leave();
}
let expected = null;
function expect() {
  const asked = expected = {};
  setTimeout(() => {
    if (expected !== asked || !together.room) return;
    together.forget();
    lose('silent');
  }, 10000);
}
function welcome(first, owner) {
  expected = null;
  const found = lost;
  lost = null;
  if (left) left.lost = false;
  if (together.guest) {
    const last = visited();
    if (first && last?.code === together.room.code) { Object.assign(game, structuredClone(last.own)); Object.assign(seen, last.seen); }
    host = together.others.find(({ id }) => id === owner)?.name ?? (last?.code === together.room.code ? last.name : null);
    remember();
  } else if (first && found && game.earned > earnedThen) toast(`While you were away, your friends earned $${number(game.earned - earnedThen)}`, 'gold', 9);
  if (found && !first) toast('You are back on the farm', 'friend');
  if (store.tied('ended') !== together.code) return;
  if (game.flown) store.tie('ended', null); else farm.ask('land', [], { what: 'ended' });
}
function lose(why) {
  homing = 0;
  expected = null;
  outing.home();
  if (!left) {
    if (flight) land();
    if (tractor.riding) hop();
    if (pets.ridden) dismount();
    if (playing) stop();
    asking = false;
    for (const screen of [shop, sheet, album, satchel, outing.map, outing.store]) screen.hide();
  }
  lost = { why, trying: false };
  if (!left && !story.playing) showMenu();
  if (why === 'lost') find();
}
async function find() {
  const search = lost;
  if (!search || search.trying) return;
  search.trying = true;
  for (const wait of TRIES) {
    showParty();
    if (wait) await new Promise((then) => { setTimeout(then, wait * 1000); });
    if (lost !== search) return;
    try {
      if (together.guest) await together.visit(together.code); else await together.open();
      return;
    } catch (error) {
      if (lost !== search) return;
      if (together.guest && CLOSED.includes(error?.code)) {
        toast(sorry(error), 'bad', 9);
        store.tie('visit', null);
        giveUp();
        return;
      }
      search.why = error?.code;
      if (error?.code === 'room_full') break;
    }
  }
  search.trying = false;
  if (left || story.playing || menu.open || sheet.open) { showParty(); return; }
  if (playing) stop();
  showMenu();
}
function giveUp() {
  if (!together.guest) store.tie('own', null);
  together.forget();
  if (!farm.on) showMenu();
  goHome();
  showParty();
}
function over(why) {
  if (!together.guest) {
    const { code } = together.room;
    const own = store.tied('own');
    if (why === 'older') store.tie('own', together.before ?? { ...own, code: null, again: true });
    else if (why === 'moved' && own?.code === code) store.tie('own', { ...own, code: null, again: true });
    together.forget();
    lose(why);
    return;
  }
  store.tie('visit', null);
  toast(why === 'home' ? `${host ?? 'Your friend'} took the farm home` : 'The farm has moved. Ask your friend for a new invite link', 'bad', 9);
  together.leave();
}
function bringHome() {
  const asks = homing = performance.now();
  farm.ask('home', [], { key: store.tied('own')?.key });
  showParty();
  setTimeout(() => {
    if (homing !== asks) return;
    homing = 0;
    toast('The farm can\'t be reached right now. Try again in a moment.', 'bad');
    showParty();
  }, 8000);
}
function leaveFarm() {
  if (lost && together.guest) giveUp();
  else if (lost) {
    menu.hide();
    paper('Play alone?', 'You go on from how you last saw the farm. What your friends did since then stays behind, and you can\'t get it back later.', [['No, wait for the farm', stay], ['Yes, play alone', () => { stay(); giveUp(); }]]);
    asking = true;
  } else if (!farm.on) {
    const { guest } = together;
    if (guest) together.leave(); else { together.forget(); lose('silent'); }
  } else if (together.guest) { remember(); together.leave(); }
  else if (together.others.length) {
    menu.hide();
    paper('Take the farm home?', `${together.others.map(({ name }) => name).join(' and ')} can't go on without you if you do. To let your friends keep farming, close the game instead. You get everything they did when you come back.`, [['No, leave it open', stay], ['Yes, take it home', () => { stay(); bringHome(); }]]);
    asking = true;
  } else bringHome();
}
function returned() {
  if (!together.guest) return;
  together.guest = false;
  findOwn();
}
function findOwn() {
  if (!store.tied('own') || !together.able) return;
  together.guest = false;
  earnedThen = game.earned;
  lost = { why: 'lost', trying: false };
  find();
}
async function arrive() {
  if (store.tied('own') && together.able) lost = { why: 'lost', trying: true };
  showParty();
  const code = await together.launched().catch(() => null);
  lost = null;
  if (code && code !== store.tied('own')?.code) {
    try { await together.visit(code); return; } catch (error) {
      together.forget();
      together.guest = false;
      toast(sorry(error), 'bad', 9);
    }
  }
  findOwn();
}
function startSharing() {
  if (together.guest) mine = structuredClone({ game, seen, basket: [...basket, ...arriving, ...(prize ? [prize.item] : [])], stock, plots: garden.save(), at: Date.now(), place: { x: player.position.x, z: player.position.z, yaw: player.yaw } });
  shot = task = buying = voyage = null;
  views.length = pouch.length = 0;
  hearOut(null);
  for (const group of [visitors, team, robots, folk, neighbors, pets, crowd, kitchen]) group.clear();
  kitchen.shared = true;
  stocking = 0;
  garden.clumps = [];
  weather.led = true;
  tuning.share(true);
}
function goHome() {
  homing = 0;
  lost = null;
  if (!farm.on) { returned(); return; }
  hearOut(null);
  outing.home();
  farm.close();
  tuning.share(false);
  if (flight && !left) land();
  if (voyage && !left) flying.position.set(0, 0.12, 0);
  flying.visible = true;
  voyage = buying = null;
  views.length = 0;
  if (tractor.riding) hop();
  if (pets.ridden) dismount();
  seats = { tractor: null, horse: null };
  asked = tractor.led = null;
  for (const group of [neighbors, pets]) group.clear();
  folk.clear();
  kitchen.clear();
  kitchen.shared = false;
  weather.led = false;
  weather.set('sun', 100);
  if (!mine && game.debt.done && game.debt.won < FARMS.length && !shot?.paid) bloomed(game);
  if (mine) {
    shot = task = null;
    rubber.visible = false;
    $('#paid').hidden = true;
    $('#sky').classList.remove('on');
    for (const item of arriving) item.sold = true;
    prize = null;
    Object.assign(game, mine.game);
    Object.assign(seen, mine.seen);
    basket.splice(0, basket.length, ...mine.basket);
    stock.forEach((list, k) => list.splice(0, list.length, ...mine.stock[k]));
    garden.plots.forEach((plot) => Object.assign(plot, { wait: 0, tug: 0, busy: null }));
    garden.load(mine.plots);
    garden.skip((Date.now() - mine.at) / 1000);
    outing.acres.mend();
    outing.acres.grow((Date.now() - mine.at) / 1000);
    const { x, z, yaw } = mine.place;
    player.position.set(x, height(x, z), z);
    player.yaw = yaw;
    mine = null;
    if (playing) stop();
    started = false;
    if (left) Object.assign(left, { lost: true, at: player.position.clone(), yaw }); else showMenu();
  }
  settle();
  save();
  returned();
}
function settle() {
  garden.shown = game.fields;
  garden.landShown = game.lands.map((land) => Number(land.open));
  garden.dug.forEach((_, i) => { garden.dug[i] = Number(garden.opened(i)); });
  count(game);
  shownMoney = game.money;
  inflated = Number(game.parts === PARTS.length);
  tree.settle(game);
  world.valley.settle(game.debt.won);
  world.barn.show(game.barn);
  porch.table.visible = Boolean(game.flown);
  tractor.park();
  cart.draw();
  showStand();
  drawLoad();
  folk.sync(true);
  kitchen.draw();
  if (farm.on) return;
  team.sync(true);
  robots.sync(true);
  pets.sync();
}
function showParty() {
  const { able, room, guest, others } = together;
  const busy = together.busy || Boolean(homing);
  const last = visited();
  $('#invite').hidden = !able || Boolean(lost) || $('#options').hidden;
  $('#invite').disabled = busy;
  $('#invite').textContent = busy ? 'Opening the farm gate...' : room ? 'Copy invite link' : 'Co-op';
  $('#visit').hidden = !able || Boolean(room || lost || busy || !last) || started || $('#options').hidden;
  $('#visit').textContent = `Back to ${last?.name ? `${last.name}'s` : 'your friend\'s'} farm`;
  $('#part').hidden = !(lost ? !lost.trying && (guest || lost.why !== 'joined_again') : room) || $('#options').hidden;
  $('#part').disabled = busy;
  $('#part').textContent = lost ? guest ? 'Go home to your ranch' : 'Play alone' : guest ? 'Leave co-op' : others.length ? 'Take the farm home' : 'Play alone';
  $('#tell').hidden = Boolean(room || lost) || fresh();
  $('#gift').hidden = !account.guest || !game.stand || Boolean(room || lost || busy) || $('#options').hidden;
  $('#party').hidden = !room;
  if (room) $('#party').textContent = others.length ? `On the farm with you: ${others.map(({ name }) => name).join(', ')}` : guest ? 'Nobody else is here right now.' : together.back ? 'None of your friends are here right now. They can come back with the same link.' : 'Nobody has come yet. Send a friend the link.';
  $('#play').textContent = playName();
  $('#play').disabled = lost ? lost.trying : busy || Boolean(room) && !farm.on;
  $('#restart').hidden = fresh() || Boolean(room || lost);
  if (!left) $('#menu .text').textContent = lost ? missing() : mine ? 'You are on a friend\'s farm. Your own ranch is safe and waits for you.' : room ? 'Your friends can keep farming while you are away. You find it all here when you come back.' : started || !fresh() ? SAVED : TITLE;
  if (menu.open) menu.refocus();
}
const account = new Account();
async function signIn(reason) {
  $('#gift').disabled = true;
  save();
  try { if (await account.ask(reason)) await account.look(); } catch { toast('Signing in didn\'t work. Try again in a moment.', 'bad'); }
  $('#gift').disabled = false;
  showParty();
}
function missing() {
  if (lost.trying) return together.guest ? 'You lost touch with the farm. Looking for it...' : 'Your farm is open to your friends. Looking for it...';
  if (lost.why === 'joined_again') return 'You opened this farm in another tab. Play there, or come back to it here.';
  if (lost.why === 'older') return 'This page runs an older version of the game. Reload it to get back to your farm.';
  if (lost.why === 'moved') return 'This farm is open somewhere else now.';
  if (lost.why === 'room_full') return `The farm is full right now. ${MOST} people can share one.`;
  return together.guest ? 'The farm can\'t be reached right now. Your own ranch is safe and waits for you.' : 'Your farm can\'t be reached right now. If you play alone, you go on from how you last saw it, without what your friends do from here.';
}
function playName() {
  const { able, room, guest } = together;
  if (lost?.why === 'older') return 'Reload the page';
  if (lost) return lost.trying ? 'Looking for the farm...' : 'Back to the farm';
  if (homing) return 'Bringing the farm home...';
  if (room && !farm.on) return 'Opening the farm gate...';
  if (started) return 'Resume';
  if (room) return guest ? 'Join the farm' : 'Start playing';
  if (able) return 'Single player';
  return fresh() ? 'Open the book' : 'Back to the ranch';
}
async function inviteFriends() {
  try {
    const asked = await together.invite();
    if (!asked) return;
    if (asked.copied) toast('Link copied. Send it to a friend', 'friend');
    else $('#party').textContent = `Send a friend this link: ${asked.link}`;
  } catch (error) { toast(sorry(error), 'bad', 7); }
}
function follows(dt, now) {
  if (!together.room) return;
  if (outing.on) {
    together.send(dt, { seat: null, doing: null, done: 0, ...outing.where(), away: !playing }, now);
    friends.update(dt);
    if (farm.on) { cast.update(dt); escort(dt); farm.walk(dt, place(), -1); }
    farm.update(dt, pace(game));
    return;
  }
  const { x, y, z } = player.position;
  const doing = playing && task ? { water: 'water', plant: 'plant', pick: 'pick', weed: 'pick' }[task.kind] ?? null : null;
  const seat = tractor.riding ? 'tractor' : pets.ridden ? 'horse' : mineAboard() ? 'balloon' : null;
  together.send(dt, { x: left ? left.at.x : x, y: left && seat ? GONE : left ? left.at.y : y, z: left ? left.at.z : z, seat, yaw: tractor.riding ? tractor.yaw : player.yaw, speed: playing ? Math.hypot(player.velocity.x, player.velocity.z) : 0, doing, done: doing ? task.time / task.span : 0, away: !playing }, now);
  friends.update(dt);
  if (farm.on) {
    cast.update(dt);
    escort(dt);
    farm.walk(dt, place(), task?.kind === 'weed' ? task.index : -1);
    if (tractor.riding) farm.work(dt, game.seed);
  }
  farm.update(dt, pace(game));
}

const speeches = new Set();
function speak(person, text) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 260;
  const g = c.getContext('2d');
  g.font = '800 38px "Nunito Variable", sans-serif';
  const lines = [''];
  for (const word of text.split(' ')) { if (g.measureText(`${lines.at(-1)} ${word}`).width > 540) lines.push(''); lines[lines.length - 1] += `${lines.at(-1) ? ' ' : ''}${word}`; }
  const wide = Math.max(...lines.map((line) => g.measureText(line).width)) + 64;
  const tall = lines.length * 46 + 36;
  g.fillStyle = sheetPattern(g);
  g.beginPath(); g.roundRect(320 - wide / 2, 222 - tall, wide, tall, 16); g.fill();
  g.beginPath(); g.moveTo(296, 220); g.lineTo(320, 254); g.lineTo(344, 220); g.fill();
  g.fillStyle = '#3d2734';
  g.textAlign = 'center';
  lines.forEach((line, i) => g.fillText(line, 320, 222 - tall + 54 + i * 46));
  hush(person);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const words = new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false, toneMapped: false }));
  words.scale.set(2.1, 2.1 * 260 / 640, 1);
  words.position.y = 2.55;
  person.add(words);
  person.words = words;
  person.wordsLeft = 2.2 + text.length * 0.05;
  speeches.add(person);
}
function hush(person) {
  if (!person.words) return;
  person.words.removeFromParent();
  person.words.material.map.dispose();
  person.words.material.dispose();
  person.words = null;
  speeches.delete(person);
}
let chatWait = 8;
function chatter(dt) {
  for (const person of [...speeches]) if ((person.wordsLeft -= dt) < 0) hush(person);
  chatWait -= dt;
  if (chatWait > 0 || speeches.size || flight || shot) return;
  const [people, tins] = farm.on ? [cast.workers, cast.robots] : [team.workers, robots.all];
  const all = [...people.map((w) => [w, CHAT[w.job]]), ...tins.map((r) => [r, BEEPS[r.sleek]])];
  const [person, lines] = all.find(([p]) => p !== chatter.last && Math.hypot(p.position.x - player.position.x, p.position.z - player.position.z) < 3.6) ?? [];
  if (!person) { chatWait = 0.6; return; }
  chatter.last = person;
  person.said = ((person.said ?? Math.floor(Math.random() * lines.length)) + 1) % lines.length;
  speak(person, lines[person.said]);
  if (person.job) noise.say('laugh', person, true); else noise.beep(person);
  chatWait = 16;
}

function earn(amount) { game.money += amount; game.earned += amount; }

const noise = new Busy(sound);
Person.eye = player.position;
Person.stepped = (person) => noise.work('step', person);

function thanked(person, price, many, lucky, fond) {
  spot.copy(person.position).setY(person.position.y + 1.1);
  const from = spot.clone();
  const till = new THREE.Vector3(STAND.x + 0.4, 1.3, STAND.z - 2.3);
  for (let i = 0; i < Math.min(5, many + 1); i++) pickups.add(COIN, from, till, { delay: i * 0.06, arrive: i ? undefined : near(STAND, 24, () => sound.till()) });
  float(`${fond ? '\u2665 ' : ''}+$${short(price)}`, from.setY(from.y + 1.1), lucky ? 'gold' : fond ? 'fond' : '');
  noise.say('thanks', person, true);
  pets.sold();
  if (lucky) bits.burst(person.position.x, 2, person.position.z, 14, { color: colors.gold, size: 0.05, speed: 4, lift: 1.4, float: 0.5 });
}
const visitors = new Visitors(bodies, game, stock, {
  want,
  hello: (person) => noise.say('hello', person),
  served({ person, items: sold, price, lucky, fond, dish }) {
    earn(price);
    game.served++;
    if (dish) kitchen.draw();
    game.visits += sold.length;
    drawStock();
    thanked(person, price, sold.length, lucky, fond);
  },
  invited() {},
});

function near(place, reach, then) {
  const is = !flight && Math.hypot(player.position.x - place.x, player.position.z - place.z) < reach;
  return then ? (is ? then : undefined) : is;
}

function drip(i) { bits.burst(plotX(i), plotY(i) + 0.7, plotZ(i), 5, { color: colors.water, size: 0.03, speed: 2, lift: 0.6, spread: 0.6 }); }
function carried(w, i, item) {
  if (w.job && (item.luck || item.giant)) noise.say('happy', w);
  if (!near(w.position, 26)) return;
  spot.set(plotX(i), plotY(i) + 0.4, plotZ(i));
  pickups.add(item.crop, spot, w.position.clone().setY(w.position.y + 0.75), { size: 0.8 * item.size, high: 0.7 });
  bits.burst(plotX(i), plotY(i) + 0.2, plotZ(i), 5, { color: colors.soil, size: 0.045, speed: 2.8, lift: 1.3 });
}
const team = new Crew(bodies, game, garden, {
  serve: (person) => visitors.serve(person),
  buyers: () => visitors.ready,
  joined(w) { noise.say('happy', w, true); },
  beeps(robot, hello) { noise.beep(robot, hello); },
  starts(w) {
    if (w.job && w.doing !== 'picker') noise.work(w.doing, w); else if (!w.job) noise.work(w.sleek ? 'pod' : 'tin', w);
    if (w.job && w.doing !== 'waterer' && Math.random() < 0.15) noise.say('hup', w);
  },
  ends(w) {
    if (w.doing === 'picker') noise.work('picker', w);
  },
  water(i) {
    garden.water(i);
    drip(i);
  },
  pouring(i, w) {
    const plot = garden.plots[i];
    plot.damp = Math.max(plot.damp, w.done);
    if (w.done > 0.15 && near(w.position, 26)) drops.fall(w.position.x + (plotX(i) - w.position.x) * 0.95, w.position.y + 0.62, w.position.z + (plotZ(i) - w.position.z) * 0.95, (plotX(i) - w.position.x) * 0.3, (plotZ(i) - w.position.z) * 0.3);
  },
  pick(i, w) {
    const item = gather(i);
    w.load.push(item);
    carried(w, i, item);
  },
  plant(i) {
    garden.resow(i);
    if (near({ x: plotX(i), z: plotZ(i) }, 12)) bits.burst(plotX(i), plotY(i) + 0.25, plotZ(i), 4, { color: colors.soil, size: 0.04, speed: 2.6, lift: 1 });
  },
  canPlant: () => true,
  unload(w) {
    noise.work('unload', w);
    let extra = 0;
    for (const item of w.load) if (stock[item.crop].length < ROOM) stock[item.crop].push(item); else extra += worth(item);
    if (extra) earn(extra);
    drawStock();
  },
});
const robots = new Robots(bodies, game, garden, team.on);
const neighbors = new Neighbors(scene, game, garden, {
  ...team.on,
  speak(person, text) { hearOut(null); tell(person.name, text); noise.say('hello', person, true); },
  say: (person, lines) => hearOut(person, lines),
  told() { sound.home(); setTimeout(save, 0); },
  pulled(n) {
    const [x, z] = clumpAt(n);
    const y = height(x, z);
    bits.burst(x, y + 0.5, z, 16, { color: colors.leaf, size: 0.06, speed: 4, lift: 1.5, float: 0.4, spread: 0.8 });
    bits.burst(x, y + 0.15, z, 12, { color: colors.soil, size: 0.06, speed: 3.6, lift: 1.4, spread: 0.7 });
    puffs.burst(x, y + 0.1, z, 3, { color: colors.dust, size: 0.3, speed: 2, lift: 0.8, float: 0.93, span: 0.7 });
    near({ x, z }, 20, () => sound.pick(true, 1));
  },
  opened(i) {
    const [x, z] = LANDS[i];
    for (let k = 0; k < 9; k++) puffs.burst(x + (k % 3 - 1) * 2.4, height(x, z) + 0.3, z + (Math.floor(k / 3) - 1) * 2.4, 3, { color: colors.dust, size: 0.5, speed: 3, lift: 0.8, float: 0.93, span: 1.2 });
    sound.home();
    save();
  },
});
let telling = 0;
function tell(name, text, time = 2.2 + text.length * 0.055) {
  const line = $('#words');
  line.replaceChildren(Object.assign(document.createElement('b'), { textContent: name }), text);
  line.classList.add('on');
  clearTimeout(telling);
  telling = setTimeout(() => line.classList.remove('on'), time * 1000);
}
let teller = null;
function hearOut(person, lines = []) {
  if (teller) { teller.person.talking = 0; if (farm.on) farm.hush(teller.person.land, 0); }
  teller = person && { person, lines: [...lines], left: 0 };
  noise.hushed = false;
  if (person) nextLine(); else sound.read(null);
}
function nextLine() {
  const { person, lines } = teller;
  const id = lines.shift();
  if (!id) { person.talking = 0; if (farm.on) farm.hush(person.land, 0); teller = null; noise.hushed = false; return; }
  const text = WORDS[id];
  const time = wordTimes[id] ? wordTimes[id].at(-1) + 1.5 : 2 + text.length * 0.055;
  tell(person.name, text, time);
  sound.read(id);
  if (!wordTimes[id]) noise.say('hello', person, true);
  person.talking = teller.left = time;
  if (farm.on) farm.hush(person.land, time);
  noise.hushed = Boolean(wordTimes[id]);
}
function listen(dt) {
  if (!teller) return;
  if (Math.hypot(teller.person.position.x - player.position.x, teller.person.position.z - player.position.z) > 40) { hearOut(null); $('#words').classList.remove('on'); return; }
  if ((teller.left -= dt) <= 0) nextLine();
}
function handOver(crop, many) {
  const held = pantry().filter((item) => item.crop === crop).sort((a, b) => worth(a) - worth(b)).slice(0, many);
  for (const item of held) { const list = basket.includes(item) ? basket : stock[crop]; list.splice(list.indexOf(item), 1); }
  drawStock();
  drawLoad();
  return held.length;
}
function meet(person) {
  if (teller?.person === person && teller.lines.length) { nextLine(); return; }
  if (farm.on) { farm.ask('meet', [], { who: person.land }); return; }
  const before = game.lands[person.land].gave;
  neighbors.talk(person, handOver);
  if (!before && game.lands[person.land].gave && neighbors.favor(person) === null) { noise.say('thanks', person, true); save(); }
}
function asks(host) {
  const favor = game.lands[host.land].met && neighbors.favor(host);
  const wait = neighbors.waiting(host.land);
  if (teller?.person === host && teller.lines.length) return true;
  if (favor) return basket.some((item) => item.crop === favor.crop);
  return Boolean(wait) && (wait[2] === 'grow' ? wait[0] >= wait[1] : basket.some((item) => CROPS[item.crop].id === FARMS[host.land].crop));
}
function leave(person) {
  if (farm.on) { farm.ask('leave', [], { who: person.land }); return; }
  team.on.unload({ position: person.position, load: emptied(person) });
  person.hello = 0.8;
}
function emptied(person) {
  spot.copy(neighbors.crates[person.land].position).setY(neighbors.crates[person.land].position.y + 0.4);
  basket.slice(0, 8).forEach((item, i) => pickups.add(item.crop, eye, spot.clone(), { delay: i * 0.05, size: item.size }));
  const items = basket.splice(0);
  drawLoad();
  float('To your stand', spot.setY(spot.y + 1), '');
  return items;
}
const folk = new Folk(scene, game, {
  speak,
  came() { learn('folk'); },
  rang() { sound.bell(); },
  tend(person, dt, home) { if (farm.on) return; person.rest -= dt; if (person.cheer) person.animate(dt, 0); else team.tend(person, dt, home); },
});
const kitchen = new Kitchen(scene, game, world.stand, {
  steam: ({ x, y, z }) => puffs.burst(x, y, z, 1, { color: colors.smoke, size: 0.26, speed: 0.8, lift: 2.2, float: 1.02, span: 1.8, spread: 0.5 }),
  done(dish) {
    const { name } = DISHES.find((d) => d.id === dish.id);
    count(game);
    learn('dish');
    near(POT, 16, () => sound.till());
    puffs.burst(POT.x, POT.y + 1.6, POT.z, 5, { color: colors.smoke, size: 0.4, speed: 2, lift: 1.4, float: 0.95, span: 1 });
    if (!farm.on && game.today === dish.id && ++game.fancy >= 3) nextToday(game);
  },
  landed: () => near(STAND, 14, () => sound.plop()),
});
const pantry = () => [...basket, ...stock.flat()];
function cook(id, items = fill(id, pantry())) {
  if (!items || !kitchen.open || kitchen.left < 1) return false;
  for (const item of items) {
    const list = basket.includes(item) ? basket : stock[item.crop];
    list.splice(list.indexOf(item), 1);
    if (near(POT, 20)) pickups.add(item.crop, list === basket ? eye : spot.copy(POT).setY(POT.y + 4), POT.clone().setY(POT.y + 1.45), { size: item.size });
  }
  kitchen.cook(id, items);
  drawLoad();
  drawStock();
  return true;
}
function handed(items) {
  const left = CROPS.map((_, k) => items.filter(({ crop }) => crop === k).length);
  const gone = basket.filter(({ crop }) => --left[crop] < 0);
  for (const item of arriving) item.sold = true;
  prize = null;
  basket.splice(0, basket.length, ...items);
  drawLoad();
  return gone;
}
function brewed(done, items) {
  if (!done) { sound.no(); return; }
  for (const item of handed(items)) pickups.add(item.crop, eye, POT.clone().setY(POT.y + 1.45), { size: item.size });
  sound.plop();
  if (shop.open) { fillShop(); shop.refocus(); }
}
let cookWait = 0;
function cooking(dt) {
  kitchen.update(dt);
  cookWait -= dt;
  if (!kitchen.auto || cookWait > 0) return;
  cookWait = 1.5;
  if (kitchen.left < 3) return;
  const best = kitchen.best(stock);
  if (best) cook(best.id, best.items);
}
let crowed = 0;
function deed(i, text, kind) { if (near({ x: plotX(i), z: plotZ(i) }, 16)) float(text, new THREE.Vector3(plotX(i), plotY(i) + 1.1, plotZ(i)), kind); }
const pets = new Pets(scene, game, garden, {
  hatched(id, egg) {
    const { name, kind, about } = ANIMALS.find((one) => one.id === id);
    const tint = colors[{ 'egg-golden': 'gold', 'egg-striped': 'water', 'egg-speckled': 'dust' }[egg]];
    bits.burst(NEST.x, 0.8, NEST.z, 30, { color: tint, size: 0.09, speed: 4.5, lift: 1.6, float: 0.5, span: 1.2 });
    puffs.burst(NEST.x, 0.6, NEST.z, 8, { color: colors.dust, size: 0.4, speed: 2.5, lift: 0.8, float: 0.93, span: 0.9 });
    count(game);
    sound.home();
    sound.call(id);
    toast(`This is ${name}, a ${kind}. ${about}`, '', 5);
  },
  water(i) { team.on.water(i); deed(i, 'Watered'); },
  gave(pet, pays) {
    sound.coin();
    float(`+$${short(pays)} for the ${ANIMALS.find((one) => one.id === pet.who).gives}`, pet.position.clone().setY(1.5), 'gold');
    pickups.add(COIN, pet.position.clone().setY(0.8), eye);
  },
  grow(pet, i) { deed(i, 'Jumped ahead!'); bits.burst(plotX(i), plotY(i) + 0.7, plotZ(i), 8, { color: colors.leaf, size: 0.045, speed: 2.6, lift: 1.5, float: 0.4 }); },
  gold(pet, i) {
    deed(i, 'Golden!', 'gold');
    for (let k = 0; k < 3; k++) puffs.burst(plotX(i), plotY(i) + 0.6 + k * 0.2, plotZ(i), 2, { color: colors.gold, size: 0.28, speed: 1.4, lift: 1.6, float: 0.97, span: 0.8 });
    bits.burst(plotX(i), plotY(i) + 1, plotZ(i), 16, { color: colors.gold, size: 0.05, speed: 3.4, lift: 1.5, float: 0.55, span: 1.1 });
    if (near(pet.position, 20)) sound.call('dragon');
  },
  coins(pet, found) {
    const from = pet.position.clone().setY(0.3);
    for (let k = 0; k < 5; k++) pickups.add(COIN, from, eye, { delay: k * 0.06, arrive: near(pet.position, 14) && !k ? () => sound.coin() : undefined });
    float(`+$${short(found)}`, from.setY(1.2), 'gold');
    bits.burst(pet.position.x, 0.2, pet.position.z, 9, { color: colors.soil, size: 0.05, speed: 3, lift: 1.2 });
  },
  seed(pet, crop) {
    const { id, name } = CROPS[crop];
    float(`+1 ${name.toLowerCase()} seed`, pet.position.clone().setY(1.2), 'gold');
    bits.burst(pet.position.x, 0.2, pet.position.z, 9, { color: colors.soil, size: 0.05, speed: 3, lift: 1.2 });
  },
  crow(pet) {
    if (near(pet.position, 45)) sound.call('rooster');
    const helpers = farm.on ? cast.workers : team.workers;
    if (!helpers.length) return;
    crowed = 30;
    float('Helpers twice as fast!', pet.position.clone().setY(1.6), 'gold');
    for (const w of helpers) puffs.burst(w.position.x, w.position.y + 2, w.position.z, 2, { color: colors.gold, size: 0.16, speed: 1.2, lift: 1.4, float: 0.95, span: 0.7 });
  },
  fetch(pet) {
    if (near(pet.position, 40)) sound.call('dog');
    if (!game.stand) return;
    if (!farm.on) visitors.crowd(3);
    float('Three more buyers!', pet.position.clone().setY(1.4), 'fond');
  },
  butt(pet, i) {
    deed(i, 'Bigger!');
    if (near(pet.position, 16)) { sound.call('goat'); sound.knock(); }
    bits.burst(plotX(i), plotY(i) + 0.6, plotZ(i), 10, { color: colors.leaf, size: 0.05, speed: 3.2, lift: 1.4, float: 0.4 });
  },
  petted(pet) {
    sound.call(pet.who);
    const top = pet.position.y + 0.6 * pet.build.size;
    bits.burst(pet.position.x, top, pet.position.z, 9, { color: colors.heart, size: 0.055, speed: 1.6, lift: 1.7, float: 0.75, span: 1.1 });
  },
});
const crowd = new Crowd(scene);
const cart = new SeedCart(scene, game, firm, {
  fresh() { if (!flight) sound.page(); },
});
const sprinklers = new Sprinklers(scene, game, {
  drop(x, y, z, dx, dz) { drops.spray(x, y, z, dx, dz); },
});
const tractor = new Tractor(scene, game, garden, { over: workPlot });
player.obstacles.push({ x: CART.x, z: CART.z, r: 1.5 });
const tree = new Tree(scene);
player.obstacles.push(tree.block);
const gifts = new Gifts(scene);
player.obstacles.push(...gifts.blocks);

function awaken() {
  if (shot || flight || tractor.riding || !stirs(game)) return;
  const farm = stir(game);
  shot = { time: 0, farm };
  say(HOME[farm]);
  sound.home();
  save();
}

function say(text, id) {
  sound.read(id);
  const words = $('#sky');
  words.classList.remove('on');
  void words.offsetWidth;
  words.textContent = text;
  words.classList.add('on');
}

function stamped(item, fresh) {
  const best = fresh.at(-1);
  learn('book');
  if (best.bit > 2) sound.ice();
}
function gather(i) {
  const { item, fresh } = garden.gather(i);
  if (fresh.length) stamped(item, fresh);
  return item;
}

const KEY = () => ({ keyboard: 'E', pad: 'A', touch: 'Tap Use' }[input.device]);
const HOLD = () => ({ keyboard: 'Hold E', pad: 'Hold A', touch: 'Hold Use' }[input.device]);

function look() {
  if (flight) return { kind: 'burner', text: `${KEY()}: fire the burner` };
  if (boarded()) return { kind: 'alight', text: `Lifting off in ${Math.max(0, Math.ceil((boards - performance.now()) / 1000))}. ${KEY()}: climb out` };
  if (game.machines.tractor && near(OUT, tractor.riding ? 4.2 : 2.8)) return { kind: 'out', text: `${KEY()}: drive out to the long fields` };
  if (tractor.riding) return { kind: 'hop', text: riding() };
  if (pets.ridden) {
    const there = atPlace(player.position.x, player.position.z);
    return there && !['none', 'fly', 'fix'].includes(there.kind) ? there : { kind: 'dismount', text: `${KEY()}: get off ${petName('horse')}` };
  }
  if (tractor.near(player.position)) return { kind: 'climb', text: `${KEY()}: drive the tractor` };
  camera.getWorldDirection(direction);
  const { x, z } = player.position;
  if (!game.woke) return Math.hypot(x - TREE.x, z - TREE.z) < 4.4 ? { kind: 'seed', text: `${HOLD()}: plant grandpa's last seed` } : gifts.near(player.position, inView) ? { kind: 'none', text: 'From Grandpa. Plant his last seed first, then open it' } : null;
  if (sprout < 5) return null;
  if (direction.y < -0.02) {
    const t = Math.min(REACH + 0.6, (camera.position.y - player.position.y - 0.35) / -direction.y * 1);
    const flat = Math.hypot(direction.x, direction.z);
    const far = Math.min(REACH, t * flat);
    const [ax, az] = [camera.position.x + direction.x / flat * far, camera.position.z + direction.z / flat * far];
    const index = garden.at(ax, az, 1.15);
    const clump = neighbors.clump(ax, az, 1.1);
    if (clump >= 0) return { kind: 'weed', index: clump, text: `${HOLD()}: pull up the weeds` };
    const { next } = garden;
    if (next >= 0 && game.earned) {
      const off = Math.hypot(plotX(next) - ax, plotZ(next) - az);
      const price = bedPrice(game);
      if (off < 1 && (index < 0 || off < Math.hypot(plotX(index) - ax, plotZ(index) - az))) return game.money >= price ? { kind: 'dig', index: next, text: `${HOLD()}: dig a new bed for $${price}` } : { kind: 'none', text: `A new bed costs $${price}. Sell some carrots first` };
    }
    if (index >= 0) {
      const state = garden.state(index);
      if (garden.plots[index].busy === 'asked') return { kind: 'none', index, text: '' };
      if (state === EMPTY && !owned(game, game.seed)) return { kind: 'none', index, text: `You are out of ${CROPS[game.seed].name.toLowerCase()} seeds. The seed store has more` };
      if (state === EMPTY) return { kind: 'plant', index, text: `${HOLD()}: plant ${game.seed ? CROPS[game.seed].many : 'a carrot'}${isFruit(game.seed) ? `, bears ${bears(game.seed)} times` : ''}` };
      if (state === RIPE) return space() > 0 ? { kind: 'pick', index, text: pickText(index) } : { kind: 'none', index, text: `Your basket is full. Take it to the ${toStand() ? 'stand' : 'truck'}` };
      const left = Math.ceil(garden.left(index, pace(game)));
      const ready = `ready in ${left} second${left === 1 ? '' : 's'}`;
      if (!garden.plots[index].wet && watering()) return { kind: 'water', index, text: `${HOLD()}: water, ${ready}` };
      return { kind: 'none', index, text: `Growing, ${ready}` };
    }
  }
  const host = neighbors.near(player.position);
  const drop = basket.length ? neighbors.crate(player.position) : null;
  if (drop && !(host && asks(host))) return { kind: 'leave', index: drop, text: `${KEY()}: leave your basket, ${drop.name} takes it to your stand` };
  if (host) {
    const favor = game.lands[host.land].met && neighbors.favor(host);
    const wait = neighbors.waiting(host.land);
    if (!favor && teller?.person === host && teller.lines.length) return { kind: 'meet', index: host, text: `${KEY()}: go on` };
    if (wait?.[2] === 'grow' && wait[0] >= wait[1]) return { kind: 'meet', index: host, text: `${KEY()}: hear what ${host.name} has to tell` };
    if (wait?.[2] === 'bring') {
      const crop = CROPS.findIndex(({ id }) => id === FARMS[host.land].crop);
      const many = Math.min(wait[1] - wait[0], pantry().filter((item) => item.crop === crop).length);
      if (many) return { kind: 'meet', index: host, text: `${KEY()}: give ${host.name} ${many} ${many > 1 ? CROPS[crop].many : CROPS[crop].name.toLowerCase()}` };
    }
    const have = favor && pantry().filter((item) => item.crop === favor.crop).length;
    return { kind: 'meet', index: host, text: !favor ? `${KEY()}: talk to ${host.name}` : have ? `${KEY()}: give ${host.name} ${Math.min(have, favor.many)} ${have > 1 && favor.many > 1 ? CROPS[favor.crop].many : CROPS[favor.crop].name.toLowerCase()}` : `${host.name} would love ${favor.many} ${CROPS[favor.crop].many}` };
  }
  const friend = folk.near(player.position);
  if (friend) {
    const { name, price } = FOLK.find((one) => one.id === friend.who);
    const short_ = name.split(',')[0];
    return folk.hired(friend) ? { kind: 'chat', index: friend, text: `${KEY()}: talk to ${short_}` } : { kind: 'chat', index: friend, text: game.money >= price ? `${KEY()}: hire ${short_} for $${number(price)}` : `${short_} will work for you for $${number(price)}` };
  }
  const there = atPlace(x, z);
  if (there && there.kind !== 'none') return there;
  const pet = pets.near(player.position);
  if (pet?.who === 'horse' && pet.grown >= 1) return { kind: 'ride', index: pet, text: `${KEY()}: ride ${petName('horse')}, the fastest way around` };
  if (pet?.full) return { kind: 'pat', index: pet, text: `${KEY()}: take ${petName(pet.who)}'s ${ANIMALS.find((one) => one.id === pet.who).gives}, $${short(pets.worth())}` };
  if (pet && pet.cheer <= 0) return { kind: 'pat', index: pet, text: `${KEY()}: pat ${petName(pet.who)}, who ${ANIMALS.find((one) => one.id === pet.who).use}` };
  return there;
}

function atPlace(x, z) {
  const atPot = kitchen.open && Math.hypot(x - POT.x, z - POT.z) < 3.3;
  if (turnedUp(game, 'animals') && Math.hypot(x - NEST.x, z - NEST.z) < 2.6) return game.nest ? { kind: 'none', text: 'Something is moving in there' } : game.animals.length < ANIMALS.length ? { kind: 'nest', text: `${KEY()}: find an egg for the nest` } : null;
  if (atPot) return { kind: 'kitchen', text: `${KEY()}: cook something` };
  if (Math.hypot(x - DOOR.x, z - DOOR.z) < 4.2) {
    if (game.barn) return { kind: 'workshop', text: `${KEY()}: look around the ${game.barn > 1 ? 'factory' : 'workshop'}` };
    if (turnedUp(game, 'machines')) return { kind: 'workshop', text: `${KEY()}: see what the barn could be` };
  }
  if (cart.open && Math.hypot(x - CART.x, z - CART.z) < 3.6) return { kind: 'cart', text: isNight(game) ? `${KEY()}: the seed store is closed until morning` : `${KEY()}: look through the seed store` };
  if (Math.hypot(x - STAND.x, z - STAND.z) < 4.6) {
    if (!game.stand) return { kind: 'fix', text: game.money >= STAND_PRICE ? `${HOLD()}: fix the stand for $${STAND_PRICE}` : `Fixing the stand takes $${STAND_PRICE}` };
    const buyer = farm.on ? cast.waiting?.body : visitors.waiting;
    if (buyer) return { kind: 'serve', text: `${HOLD()}: serve ${nameOf(buyer.number)}` };
    if (stock.every((list) => !list.length)) return { kind: 'none', text: 'The crates are empty. Bring something you picked.' };
    return { kind: 'none', text: '' };
  }
  if (Math.hypot(x - TRUCK.x, z - TRUCK.z) < 3.8) {
    const total = basket.reduce((sum, item) => sum + worth(item), 0);
    return basket.length ? { kind: 'sell', text: `${HOLD()}: sell your basket for $${number(total)}` } : { kind: 'none', text: 'The truck buys anything you pick' };
  }
  if (game.machines.tractor && Math.hypot(x - OUT.x, z - OUT.z) < 4.2) return { kind: 'out', text: `${KEY()}: drive out to the long fields` };
  const atMail = Math.hypot(x - MAILBOX.x, z - MAILBOX.z) < 2.6;
  if (atMail && due(game)) return { kind: 'bill', text: `${KEY()}: open the bill` };
  if (atMail && canPay(game)) return { kind: 'pay', text: `${KEY()}: pay grandpa's bill, all $${number(BILL)}` };
  if (atMail && unread() >= 0) return { kind: 'mail', text: `${KEY()}: read the new letter` };
  const gift = gifts.near(player.position, inView);
  if (gift) return { kind: 'gift', index: gift, text: `${KEY()}: open ${gift === 'welcome' ? 'the crate from Grandpa' : 'Grandpa\'s present'}` };
  if (mail(game) && atMail) return { kind: 'mail', text: `${KEY()}: read the letters again` };
  if (Math.hypot(x - HILL.x, z - HILL.z) < 6.5) {
    if (farm.on && voyage?.up) return { kind: 'none', text: `${calls(voyage.aboard.find(Boolean))} is up there, looking at the whole valley` };
    if (ready(game)) return { kind: 'fly', text: inflated > 0.98 ? `${KEY()}: climb in` : 'Filling with warm air...' };
    if (!turnedUp(game, 'balloon')) return { kind: 'none', text: 'Grandpa\'s balloon. He never got to finish it' };
    if (game.parts < PARTS.length) return { kind: 'balloon', text: `${KEY()}: see what the balloon needs` };
    const job = JOBS.find((j) => !game.jobs[j.id]);
    if (job) return { kind: 'none', text: `Hire a ${job.name.toLowerCase()} first, so the ranch can run without you` };
    return { kind: 'none', text: `Grandpa's bill comes first: $${number(BILL)}` };
  }
  return null;
}

function riding() {
  const { many } = CROPS[owned(game, game.seed) ? game.seed : usable(game)];
  return performance.now() - climbed < 9000 ? `Drive over the fields to pick what is ripe and plant ${many}. ${KEY()}: climb down` : '';
}

const watering = () => garden.next < 0 || game.beds > 1;

function pickText(index) {
  const item = garden.item(index);
  const name = special(item);
  const now = `$${short(worth(item))}${name ? ` (${name}, \u00d7${Math.round(times(item) * 10) / 10})` : ''}`;
  if (item.giant) return `${HOLD()}: pull up the giant for ${now}`;
  if (garden.hope(index)) return `Leave these four until they are full grown: they join into a giant. ${HOLD()}: pick now for ${now}`;
  if (!game.earned) return `${HOLD()}: pull up the carrot`;
  if (item.grown >= 1) return `${HOLD()}: pick for ${now}, full grown`;
  return `${HOLD()}: pick for ${now}, or wait for $${short(worth({ ...item, grown: 1 }))}`;
}

let task = null;
let clicked = false;
const BEDS_TOO = ['plant', 'water', 'pick', 'weed'];
const spanOf = ({ kind, index }) => (kind === 'pick' && garden.isGiant(index) ? span(game, 'giant') : WORK[kind] ? span(game, kind) : 0);

function use(dt) {
  work(dt);
  const { digging } = garden;
  if (task?.kind === 'dig') Object.assign(digging, { i: task.index, far: task.time / task.span }); else digging.i = -1;
}

function work(dt) {
  wait -= dt;
  if (input.pressed('use')) clicked = true;
  const held = input.held('use');
  aimed = look();
  if (task) {
    if (aimed?.kind === task.kind && aimed.index === task.index) task.aim = aimed;
    else if (onIt()) aimed = task.aim;
    else task = null;
  }
  if (!held) {
    clicked = false;
    if (task && (task.time -= dt * 2.5) <= 0) task = null;
    return;
  }
  if (!aimed || aimed.kind === 'none') return;
  const long = spanOf(aimed);
  if (!long) { if (clicked && wait <= 0) { clicked = false; act(aimed); } return; }
  if (!task) {
    if (wait > 0 || !(clicked || BEDS_TOO.includes(aimed.kind) || aimed.kind === 'serve')) return;
    if (aimed.kind === 'pick') {
      if (clicked) sweepAll = garden.plots[aimed.index].over < 1;
      else if (!sweeps(aimed.index)) return;
    } else sweepAll = false;
    if (!can(aimed)) { clicked = false; wait = 0.8; return; }
    task = { kind: aimed.kind, index: aimed.index, aim: aimed, time: 0, span: long, beat: 0 };
  }
  const before = task.time / task.span;
  task.time += dt * tune.work;
  labor(task, before, Math.min(1, task.time / task.span), dt);
  if (task.time < task.span) return;
  const { aim } = task;
  task = null;
  clicked = false;
  wait = 0.05;
  act(aim);
}

function act({ kind, index }) {
  wait = Math.max(wait, WORK[kind] ? 0.05 : 0.35);
  const deed = { plant: plantAt, water: waterAt, pick: pickAt, dig, fix: () => shopFor('stand'), serve, sell, mail: readMail, gift: openGift, bill: openBill, pay, seed: plantSeed, fly: () => { if (inflated > 0.98) climbIn(); }, alight: () => farm.ask('land'), balloon: () => openShop('balloon'), burner, meet, leave, weed: weedAt, cart: () => openShop('cart'), out: () => outing.openMap(), workshop: () => openShop('machines'), kitchen: () => openShop('kitchen'), nest: () => openShop('animals'), pat: (pet) => { if (farm.on) farm.ask('pat', [], { who: cast.who(pet) }); else pets.pat(pet); wait = 0.4; }, chat, climb: () => { if (farm.on) mount('tractor'); else climb(); }, hop: () => { if (farm.on) farm.ask('rise', place()); hop(); }, ride: (pet) => { if (farm.on) mount('horse'); else ride(pet); }, dismount: () => { if (farm.on) farm.ask('rise', place()); dismount(); } }[kind];
  deed?.(index);
}

function can({ kind }) {
  if (kind === 'fix' && game.money < STAND_PRICE) { sound.no(); return false; }
  if (kind !== 'plant' || owned(game, game.seed)) return true;
  sound.no();
  return false;
}

const toward = new THREE.Vector3();
function onIt() {
  const { kind, index } = task;
  if (kind === 'dig') return garden.next === index && facing(index);
  if (!BEDS_TOO.includes(kind)) return false;
  if (kind === 'weed') return neighbors.weeding(Math.floor(index / CLUMPS.length)) && neighbors.left(Math.floor(index / CLUMPS.length)).includes(index) && before(...clumpAt(index));
  const state = garden.state(index);
  return state === { plant: EMPTY, water: GROWING, pick: RIPE }[kind] && !(kind === 'water' && garden.plots[index].wet) && facing(index);
}
const facing = (index) => before(plotX(index), plotZ(index));
function before(x, z) {
  toward.set(x, height(x, z) + 0.3, z).sub(camera.position);
  const far = toward.length();
  return far < REACH + 1.6 && toward.dot(camera.getWorldDirection(direction)) / far > 0.9;
}

function labor({ kind, index }, before, now, dt) {
  const passed = (...at) => at.some((t) => before <= t && now > t);
  const start = before <= 0;
  holding = { plant: 'plant', water: 'water', pick: 'pull', weed: 'pull', dig: 'plant' }[kind] ?? holding;
  if (kind === 'plant') {
    const [x, y, z] = [plotX(index), plotY(index), plotZ(index)];
    for (const i of garden.around(index, width(game, 'plant'))) if (garden.state(i) === EMPTY && !garden.plots[i].busy) garden.plots[i].hole = now;
    if (start || (passed(0.22) && !skill(game, 'plant'))) { sound.scoop(); bits.burst(x, y + 0.16, z, 6, { color: colors.soil, size: 0.045, speed: 2.6, lift: 1.3 }); }
    if (passed(0.6)) { sound.seed(); bits.burst(x, y + 0.14, z, 3, { color: colors.soil, size: 0.03, speed: 1.6, lift: 0.9 }); }
    if (passed(0.7, 0.82, 0.93)) { sound.pat(); puffs.burst(x, y + 0.16, z, 1, { color: colors.dust, size: 0.12, speed: 1, lift: 0.5, float: 0.93, span: 0.5 }); }
  } else if (kind === 'water') {
    if (start) sound.water();
    for (const i of garden.around(index, width(game, 'water'))) {
      const plot = garden.plots[i];
      if (plot.crop >= 0) plot.damp = Math.max(plot.damp, now);
    }
  } else if (kind === 'pick') {
    if (start) sound.grab();
    if (passed(0.55)) sound.strain();
    if (garden.isGiant(index)) return;
    for (const i of garden.around(index, width(game, 'pick'))) if (i === index || (garden.state(i) === RIPE && !garden.isGiant(i) && sweeps(i))) garden.plots[i].pull = now;
    if (Math.random() < dt * 26 * now) bits.burst(plotX(index), plotY(index) + 0.14, plotZ(index), 1, { color: colors.soil, size: 0.045, speed: 2, lift: 1.2 });
  } else if (kind === 'weed') {
    const [x, z] = clumpAt(index);
    neighbors.tugs[index] = now;
    if (start) sound.grab();
    if (passed(0.4, 0.75)) { sound.strain(); player.kick(-0.006, 0); bits.burst(x, height(x, z) + 0.15, z, 7, { color: colors.soil, size: 0.05, speed: 2.6, lift: 1.3, spread: 0.6 }); }
  } else if (kind === 'dig') {
    if (start || passed(0.25, 0.5, 0.75)) {
      sound.scoop();
      player.kick(-0.005, 0);
      bits.burst(plotX(index) + 0.2, plotY(index) + 0.15, plotZ(index), 9, { color: colors.soil, size: 0.06, speed: 3.4, lift: 1.5, spread: 0.5 });
      bits.burst(plotX(index), plotY(index) + 0.2, plotZ(index), 4, { color: colors.leaf, size: 0.05, speed: 3, lift: 1.3, float: 0.4, spread: 0.8 });
    }
  } else if (kind === 'fix') {
    if (start || passed(0.2, 0.4, 0.6, 0.8)) {
      gesture = 1;
      sound.knock();
      puffs.burst(STAND.x + 0.6, 0.8 + Math.random(), STAND.z - 2 + Math.random() * 4, 4, { color: colors.dust, size: 0.35, speed: 3, lift: 0.8, float: 0.93, span: 0.8 });
    }
  } else if (kind === 'sell' && (start || passed(0.33, 0.66))) sound.drop(0.5);
}

function sweeps(i) {
  const plot = garden.plots[i];
  if (plot.part >= 0) return true;
  return !garden.hope(i) && (plot.over >= 1 || (sweepAll && !plot.luck && !(plot.marks & RARE_MARKS)));
}

function hold(kind) { holding = kind; gesture = 1; }

function sow(i) {
  const crop = CROPS[game.seed];
  if (!garden.sow(i, game.seed)) return false;
  seen.planted++;
  bits.burst(plotX(i), plotY(i) + 0.25, plotZ(i), 7, { color: colors.soil, size: 0.05, speed: 3.2, lift: 1.1 });
  if (isFruit(game.seed) && !game.bag[crop.id]) { game.seed = game.plain; }
  return true;
}

function chat(friend) {
  if (folk.hired(friend) || game.money < FOLK.find((one) => one.id === friend.who).price) folk.talk(friend); else shopFor(friend.id);
}

function ride(pet) {
  pets.ridden = pet;
  player.position.set(pet.position.x, player.position.y, pet.position.z);
  player.yaw = pet.rotation.y - Math.PI;
  sound.call('horse');
  sound.tug();
  wait = 0.5;
}
function dismount() {
  pets.ridden.idle = 6;
  pets.ridden = null;
  player.position.x -= Math.cos(player.yaw) * 1.2;
  player.position.z += Math.sin(player.yaw) * 1.2;
  wait = 0.5;
}
function carry(dt) {
  const { ridden: pet } = pets;
  player.lift += ((pet ? 0.46 : 0) - player.lift) * Math.min(1, dt * 9);
  if (!pet) return;
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  pet.position.set(player.position.x - sin * 0.34, player.position.y, player.position.z - cos * 0.34);
  pet.rotation.y = player.yaw + Math.PI;
  pet.bow += (0 - pet.bow) * Math.min(1, dt * 7);
  pet.animate(dt, Math.min(4.2, Math.hypot(player.velocity.x, player.velocity.z) * 0.38));
}

let climbed = 0;
function climb() {
  climbed = performance.now();
  tractor.riding = true;
  player.yaw = tractor.yaw;
  player.pitch = -0.05;
  sound.tug();
}
function hop() {
  tractor.riding = false;
  player.position.x += -Math.cos(tractor.yaw) * 1.7;
  player.position.z += Math.sin(tractor.yaw) * 1.7;
  player.velocity.set(0, 0, 0);
  wait = 0.5;
  save();
}

function drill(i) {
  if (!owned(game, game.seed)) game.seed = usable(game);
  return sow(i);
}

function workPlot(i, along) {
  if (!garden.opened(i)) return;
  if (farm.on) {
    if (garden.plots[i].busy) return;
    if (garden.state(i) === RIPE) farm.over('mow', i);
    else if (garden.state(i) === EMPTY && along < 0.2) { if (!owned(game, game.seed)) game.seed = usable(game); farm.over('plant', i); }
    return;
  }
  if (garden.state(i) === EMPTY) {
    if (along < 0.2 && !garden.plots[i].busy && drill(i) && Math.random() < 0.5) sound.plant();
    return;
  }
  if (garden.state(i) !== RIPE) return;
  mow(i);
}

function mow(i) {
  const [x, z] = garden.center(i);
  const item = gather(i);
  if (item.giant) game.giants++;
  if (item.grown >= 1) game.full++;
  if (item.luck) game.lucky++;
  run.count = run.time > 0 ? run.count + 1 : 1;
  run.time = RUN.time;
  item.more = 1 + Math.min(RUN.most, (run.count - 1) * RUN.each);
  game.bestRun = Math.max(game.bestRun, run.count);
  const kept = space() > 0;
  mown(i, item, kept, x, z);
  if (kept) return;
  if (stock[item.crop].length < ROOM) { stock[item.crop].push(item); sent = 0.6; } else earn(worth(item));
}
function mown(i, item, kept, x = plotX(i) + (item.giant ? 0.85 : 0), z = plotZ(i) + (item.giant ? 0.85 : 0)) {
  const { giant } = item;
  spot.set(x, plotY(i) + 0.7, z);
  const size = giant ? 4 : item.size * 1.8;
  if (kept) toBasket(item, spot, { size });
  else pickups.add(item.crop, spot, new THREE.Vector3(x, plotY(i) + 3.2, z), { size, high: 0.6 });
  const much = giant ? 26 : 8;
  bits.burst(x, plotY(i) + 0.5, z, much, { color: item.luck ? colors.gold : colors.leaf, size: 0.07, speed: 6, lift: 1.9, float: 0.35, spread: giant ? 1.6 : 0.7 });
  bits.burst(x, plotY(i) + 0.15, z, much / 2, { color: colors.soil, size: 0.06, speed: 4, lift: 1.4, spread: 0.7 });
  if (giant) sound.giant(); else if (sound.free()) sound.pick(CROPS[item.crop].id === 'carrot', 1);
}
let sent = 0;

function whisk(i) {
  const item = gather(i);
  replant(i);
  game.full++;
  if (item.luck) game.lucky++;
  spot.set(plotX(i), plotY(i) + 0.7, plotZ(i));
  toBasket(item, spot, { size: item.size * 1.8 });
  bits.burst(plotX(i), plotY(i) + 0.6, plotZ(i), 9, { color: item.luck ? colors.gold : colors.leaf, size: 0.06, speed: 5, lift: 1.5, float: 0.3 });
  run.count = run.time > 0 ? run.count + 1 : 1;
  run.time = RUN.time;
  item.more = 1 + Math.min(RUN.most, (run.count - 1) * RUN.each);
  game.bestRun = Math.max(game.bestRun, run.count);
  if (sound.free()) sound.pick(CROPS[item.crop].id === 'carrot', 1);
}

function plantAt(index) {
  const seed = game.seed;
  if (farm.on) {
    farm.ask('plant', garden.around(index, width(game, 'plant')).filter((i) => garden.state(i) === EMPTY && !garden.plots[i].busy), { seed });
    seen.planted++;
    sound.plant();
    bits.burst(plotX(index), plotY(index) + 0.25, plotZ(index), 7, { color: colors.soil, size: 0.05, speed: 3.2, lift: 1.1 });
    return;
  }
  let done = 0;
  for (const i of garden.around(index, width(game, 'plant'))) if (!garden.plots[i].busy && game.seed === seed && sow(i)) done++;
  if (done) sound.plant();
}

function weedAt(index) {
  hold('pull');
  if (farm.on) { farm.ask('weed', [], { who: index }); wait = 0.3; } else neighbors.pull(index);
  player.kick(-0.02, 0);
}

function splash(i) { bits.burst(plotX(i), plotY(i) + 0.35, plotZ(i), 8, { color: colors.water, size: 0.03, speed: 2.4, lift: 1, spread: 0.6, span: 0.5 }); }
function waterAt(index) {
  const wet = [];
  for (const i of garden.around(index, width(game, 'water'))) {
    if (garden.state(i) !== GROWING || garden.plots[i].wet) continue;
    garden.water(i);
    seen.watered++;
    splash(i);
    wet.push(i);
  }
  if (farm.on && wet.length) farm.ask('water', wet);
}

function dig(index) {
  if (farm.on) { farm.ask('dig', [index]); return; }
  garden.dig();
  dugUp(index, true);
}
function dugUp(index, byMe) {
  garden.dug[index] = 0.45;
  if (byMe || near({ x: plotX(index), z: plotZ(index) }, 20)) sound.dig();
  if (byMe) player.kick(-0.012, 0);
  const [x, z] = [plotX(index), plotZ(index)];
  bits.burst(x, 0.15, z, 20, { color: colors.soil, size: 0.07, speed: 4, lift: 1.4, spread: 0.8 });
  bits.burst(x, 0.2, z, 10, { color: colors.leaf, size: 0.05, speed: 3.4, lift: 1.3, float: 0.4, spread: 0.8 });
  puffs.burst(x, 0.1, z, 5, { color: colors.dust, size: 0.16, speed: 2.2, lift: 0.7, float: 0.93, span: 0.8 });
  if (game.beds === 4) { learn('letter'); sound.page(); }
  save();
}

let prize = null;
const ADMIRE = 0.5;
function pickAt(index) {
  if (garden.isGiant(index)) { pullGiant(index); return; }
  if (run.time <= 0) run.count = 0;
  const slow = skill(game, 'pick') < 2;
  comeAway(index, slow);
  if (slow) wait = ADMIRE * (skill(game, 'pick') ? 0.4 : 0.75);
}

const arriving = new Set();
function toBasket(item, from, options) {
  coming++;
  arriving.add(item);
  pickups.add(item.crop, from, eye, { ...options, arrive: () => keep(item) });
}
function keep(item) {
  coming = Math.max(0, coming - 1);
  arriving.delete(item);
  if (item.sold) return;
  basket.push(item);
  drawLoad();
  bump = 1;
  sound.drop(item.grown);
}

function bank() {
  if (!prize) return;
  tools.pull.updateWorldMatrix(true, false);
  const { item } = prize;
  prize = null;
  toBasket(item, new THREE.Vector3(0, -0.15, 0).applyMatrix4(tools.pull.matrixWorld), { size: 0.55, high: 0.18 });
}

const pouch = [];
function replant(i) {
  if (!alone(game, 'plant') || garden.state(i) !== EMPTY || garden.plots[i].busy) return;
  garden.plots[i].busy = 'pouch';
  pouch.push({ i, time: -0.15 });
}
let whistle = 0;
function magic(dt) {
  if (sent > 0 && (sent -= dt) <= 0) drawStock();
  for (let k = pouch.length - 1; k >= 0; k--) {
    const one = pouch[k];
    one.time += dt;
    garden.plots[one.i].hole = Math.max(0, one.time / 0.9);
    if (one.time < 0.9) continue;
    pouch.splice(k, 1);
    garden.plots[one.i].busy = null;
    if (farm.on) farm.ask('plant', [one.i], { seed: usable(game) }); else team.on.plant(one.i);
  }
  if (!alone(game, 'pick') || flight || shot || tractor.riding || space() < 1 || (whistle -= dt) > 0) return;
  const { x, z } = player.position;
  const i = garden.find(x, z, (k, plot) => garden.state(k) === RIPE && plot.over >= 1 && !garden.isGiant(k) && !garden.hope(k) && Math.hypot(plotX(k) - x, plotZ(k) - z) < 2.9, null);
  if (i < 0) return;
  whistle = 0.11;
  if (farm.on) farm.ask('pick', [i]); else whisk(i);
}

function comeAway(index, slow) {
  let grown = 0;
  const asked = [];
  const root = CROPS[garden.plots[index].crop].id === 'carrot';
  for (const i of garden.around(index, width(game, 'pick'))) {
    if (garden.state(i) !== RIPE || garden.isGiant(i) || space() < 1 || (i !== index && !sweeps(i))) continue;
    if (farm.on) { asked.push(i); continue; }
    const item = gather(i);
    replant(i);
    run.count++;
    item.more = 1 + Math.min(RUN.most, (run.count - 1) * RUN.each);
    grown = Math.max(grown, item.grown);
    if (item.grown >= 1) game.full++;
    if (item.luck) game.lucky++;
    came(i, item, slow && i === index);
  }
  if (farm.on) { if (asked.length) farm.ask('pick', [index, ...asked.filter((i) => i !== index)]); return; }
  game.bestRun = Math.max(game.bestRun, run.count);
  pulled(root, grown);
}
function came(i, item, admired) {
  if (admired) { bank(); prize = { item, left: ADMIRE }; }
  else {
    spot.set(plotX(i), plotY(i) + 0.5, plotZ(i));
    toBasket(item, spot, { size: item.size * (1 + item.grown) * 1.1 });
  }
  bits.burst(plotX(i), plotY(i) + 0.4, plotZ(i), 6, { color: item.luck ? colors.gold : colors.leaf, size: 0.05, speed: 3, float: 0.4 });
  bits.burst(plotX(i), plotY(i) + 0.15, plotZ(i), 4 + Math.round(item.grown * 7), { color: colors.soil, size: 0.05 + item.grown * 0.03, speed: 3 + item.grown * 2, lift: 1.3 });
  if (item.grown >= 1) puffs.burst(plotX(i), plotY(i) + 0.2, plotZ(i), 1, { color: colors.dust, size: 0.3, speed: 1.5, lift: 0.7, float: 0.93, span: 0.6 });
  if (item.luck || item.marks & RARE_MARKS) {
    celebrate(item, '');
    sound.lucky(Math.max(item.luck, Number(times(item) > 12) + 1));
  }
}
function pulled(root, grown) {
  run.time = RUN.time;
  sound.pick(root, grown);
  player.kick(-0.012 - grown * 0.01, 0);
}
function received(got, count) {
  const slow = skill(game, 'pick') < 2;
  got.forEach(({ i, item, fresh }, k) => {
    if (fresh.length) stamped(item, fresh);
    if (item.giant) { giantCame(item, ...garden.center(i).map((v) => v + 0.85)); return; }
    replant(i);
    came(i, item, slow && !k);
  });
  const picked = got.filter(({ item }) => !item.giant).map(({ item }) => item);
  if (!picked.length) return;
  run.count = count;
  pulled(CROPS[picked[0].crop].id === 'carrot', Math.max(...picked.map(({ grown }) => grown)));
}

function celebrate(item, size) {
  const words = [size, special(item), CROPS[item.crop].name.toLowerCase()].filter(Boolean).join(' ');
  shout(`${words[0].toUpperCase()}${words.slice(1)}!`, `${Math.round(times(item) * 10) / 10} times the price: $${short(worth(item))}, and twice that at the stand`);
}

function pullGiant(index) {
  const [x, z] = garden.center(index);
  holding = 'pull';
  gesture = 1;
  bits.burst(x, 0.3, z, 14, { color: colors.soil, size: 0.08, speed: 5, lift: 1.3, spread: 1.6 });
  player.kick(-0.02, 0);
  if (farm.on) { sound.tug(); farm.ask('pick', [index]); return; }
  if (!garden.tug(index)) { sound.tug(); return; }
  const item = gather(index);
  game.giants++;
  if (item.luck) game.lucky++;
  giantCame(item, x, z);
}
function giantCame(item, x, z) {
  spot.set(x, 1, z);
  toBasket(item, spot, { size: 5 });
  for (const color of [colors.gold, item.luck === 2 ? colors.bow : colors.leaf]) bits.burst(x, 1, z, 26, { color, size: 0.07, speed: 6, lift: 1.7, float: 0.45, span: 1.3, spread: 1 });
  for (let i = 0; i < 6; i++) puffs.burst(x + Math.cos(i) * 0.8, 0.3, z + Math.sin(i) * 0.8, 1, { color: colors.dust, size: 0.55, speed: 3, lift: 0.8, float: 0.93, span: 1.1 });
  celebrate(item, 'giant');
  sound.giant();
}

function sell() {
  if (farm.on) { farm.ask('sell'); return; }
  const total = basket.reduce((sum, item) => sum + worth(item), 0);
  earn(total);
  sold(total, true);
}
function sold(total, byMe) {
  const back = new THREE.Vector3(TRUCK.x - 0.4, 1.5, TRUCK.z - 1.2);
  float(`+$${number(total)}`, back.clone().setY(2.3));
  if (!byMe) { if (near(TRUCK, 24)) sound.till(); return; }
  for (const item of farm.on ? arriving : []) item.sold = true;
  if (farm.on) prize = null;
  basket.slice(-14).forEach((item, i) => pickups.add(item.crop, eye, back, { delay: i * 0.035, size: 0.9 }));
  for (let i = 0; i < 6; i++) pickups.add(COIN, back, eye, { delay: 0.35 + i * 0.05, arrive: i ? undefined : () => sound.till() });
  basket.length = 0;
  drawLoad();
  gesture = 1;
}

function grant() {
  const { wish } = game;
  if (!wish) return;
  for (const list of [basket, stock[wish.crop]]) {
    while (handsOver(wish, list)) {
      pickups.add(wish.crop, eye, new THREE.Vector3(STAND.x + 0.4, 1.3, STAND.z - 2.3), { delay: wish.have * 0.05, size: 1.3 });
      drawLoad();
      drawStock();
    }
  }
  if (wish.have < wish.of) return;
  earn(wish.pays);
  granted(game);
  wishWait = 14;
  thankful(wish.who, wish.pays);
}
function thankful(who, pays) {
  shout(`You made ${nameOf(who)}'s day!`, `They paid $${number(pays)} and told a friend`);
  sound.bought();
  bits.burst(STAND.x + 1.6, 2, STAND.z - 1.6, 30, { color: colors.gold, size: 0.06, speed: 5, lift: 1.6, float: 0.5, span: 1.2 });
}

function wishing(dt) {
  if (game.wish || !game.stand || game.served < 12 || flight) return;
  wishWait -= dt;
  if (wishWait > 0) return;
  game.wish = newWish(game, hopeful(garden.plots));
  learn('wish');
  sound.page();
}

function crowds(dt) {
  if (!game.stand || game.served < 16 || flight) return;
  crowdWait -= dt;
  if (crowdWait > 0) return;
  crowdWait = (110 + Math.random() * 80) * (has(game, 'crier') ? 0.5 : 1);
  const many = Math.min(12, 5 + Math.floor(game.known / 8));
  visitors.crowd(many);
  learn('crowd');
  sound.till();
}

let stocking = 0;
function stocked(items) {
  stocking = 0;
  const moved = handed(items);
  if (!moved.length) return;
  toCrates(moved);
  seen.stocked += moved.length;
  sound.pick(false, 1);
}
function toCrates(moved) {
  world.stand.updateMatrixWorld();
  moved.slice(0, 16).forEach((item, k) => {
    const [x, y, z] = CRATES[item.crop];
    pickups.add(item.crop, eye, new THREE.Vector3(x, y + 0.2, z).applyMatrix4(world.stand.matrixWorld), { delay: (k + 1) * 0.03 });
  });
}
function fillStand(dt) {
  if (!game.stand || !near(STAND, 4.6)) return;
  if (farm.on) {
    stocking -= dt;
    if (stocking > 0 || arriving.length || prize || !(basket.some((item) => stock[item.crop].length < ROOM) || (game.wish && pantry().some((item) => fits(game.wish, item))))) return;
    stocking = 1.5;
    farm.ask('stock');
    return;
  }
  grant();
  if (!basket.length) return;
  const kept = [];
  const moved = [];
  for (const item of basket) {
    if (stock[item.crop].length >= ROOM) { kept.push(item); continue; }
    stock[item.crop].push(item);
    moved.push(item);
  }
  if (!moved.length) return;
  toCrates(moved);
  seen.stocked += moved.length;
  basket.length = 0;
  basket.push(...kept);
  sound.pick(false, 1);
  drawLoad();
  drawStock();
}

function serve() {
  if (farm.on) {
    if (!cast.waiting) return;
    farm.ask('serve', [], { who: cast.waiting.id });
    gesture = 1;
    wait = 0.3;
    return;
  }
  if (visitors.serve()) { gesture = 1; wait = 0.15; }
}

function shopFor(id) {
  if (farm.on) {
    const offer = offers(game).find((one) => one.id === id);
    if (!offer || offer.price === null || offer.locked || game.money < offer.price) sound.no(); else farm.ask('buy', [], { what: id });
    return false;
  }
  if (!buy(game, id)) { sound.no(); return false; }
  sound.bought();
  arrived(id, true);
  team.sync();
  save();
  return true;
}
function arrived(id, own) {
  if (id === 'stand') {
    showStand();
    for (let i = 0; i < 5; i++) puffs.burst(STAND.x, 0.6, STAND.z - 2.4 + i * 1.2, 6, { color: colors.dust, size: 0.5, speed: 4, lift: 0.8, float: 0.93, span: 1.1 });
  }
  if (isFruit(CROPS.findIndex((crop) => crop.id === id))) cart.draw();
  if (id === 'tractor') {
    const { x, z } = tractor.model.position;
    for (let i = 0; i < 8; i++) puffs.burst(x + Math.cos(i) * 1.2, 0.4, z + Math.sin(i) * 1.2, 2, { color: colors.dust, size: 0.55, speed: 3, lift: 0.8, float: 0.93, span: 1.2 });
  }
  if (id === 'shop') {
    showStand();
    for (let i = 0; i < 9; i++) puffs.burst(STAND.x + 0.6, 0.8 + (i % 3), STAND.z - 6 + i * 1.5, 5, { color: colors.dust, size: 0.7, speed: 4, lift: 0.8, float: 0.93, span: 1.3 });
  }
  if (FOLK.some((one) => one.id === id)) { folk.sync(true); const one = folk.all.find((p) => p.who === id); one.cheer = 2; if (own) folk.talk(one); }
  if (id === 'barn' && own) { shot = { time: 0, barn: game.barn }; if (!playing) play(); }
  if (id === 'barn' && !own) world.barn.show(game.barn);
  if (id === 'robot' && !farm.on) robots.sync();
  if (id === 'field') {
    const [x, z] = FIELDS[game.fields - 1];
    for (let i = 0; i < 9; i++) puffs.burst(x + (i % 3 - 1) * 2.4, 0.3, z + (Math.floor(i / 3) - 1) * 2.4, 3, { color: colors.dust, size: 0.5, speed: 3, lift: 0.8, float: 0.93, span: 1.2 });
  }
  if (mail(game) > 0 && unread() >= 0 && !(own && PARTS.some((part) => part.id === id))) learn('letter');
}

function showStand() {
  world.stand.userData.fixed.visible = game.stand;
  world.stand.userData.broken.visible = !game.stand;
  world.stand.userData.show(game.shop);
  world.stalls.forEach((stall, i) => { stall.r = i === 2 ? (game.barn > 1 ? 0.75 : 0) : game.shop > 1 + i ? 0.95 : 0; });
  drawStock();
}

const unread = () => { for (let i = 0; i < mail(game); i++) if (!game.read.includes(i)) return i; return -1; };
let lastRead = -1;
function readMail() {
  const next = unread();
  letter(next >= 0 ? next : (lastRead + 1) % mail(game));
}
function letter(i) {
  lastRead = i;
  if (!game.read.includes(i)) game.read.push(i);
  sound.page();
  paper(LETTERS[i].title, LETTERS[i].text, [[game.earned || i ? 'Back to the ranch' : 'Get to work', () => { sound.read(null); play(); }]], true);
  sound.read(`letter-${i + 1}`);
}

const home = () => !farm.on && !together.room && !lost && !mine && !left;
let told = null;
let opening = false;
const inView = ({ x, z }) => {
  camera.getWorldDirection(direction);
  const [dx, dz] = [x - camera.position.x, z - camera.position.z];
  const away = Math.hypot(dx, dz);
  return away < 45 && dx * direction.x + dz * direction.z > away * 0.45 * Math.hypot(direction.x, direction.z);
};
function presents(dt) {
  const own = home();
  const here = own && !flight;
  const showing = Boolean(shot?.gift);
  const mailed = here && game.stand && account.parcel;
  if (own && account.record?.welcome && account.owed !== 'welcome' && !showing) game.scarecrow = true;
  gifts.update(dt, { crate: showing || (here && account.crate && !(game.scarecrow && !account.known)), parcel: mailed && (gifts.parcel.visible || !playing || !inView(GIFTS.parcel)), scarecrow: game.scarecrow });
  if (!here || !playing || shot || tractor.riding || !game.woke) return;
  if (account.owed && !opening) { unwrap(account.owed); return; }
  if (learning(game) || !gifts.parcel.visible) return;
  if (!game.told.gift) {
    learn('gift');
    if (game.told.gift) told = dayName();
  } else if (account.member && told !== dayName()) {
    told = dayName();
    toast('A new present from Grandpa is by the mailbox', 'gold');
  }
}
async function openGift(gift) {
  if (opening) return;
  if (account.guest) {
    sound.page();
    track('gift_offered', { gift });
    paper(NOTES.offer.title, NOTES.offer.text, [['Sign in for free', () => signIn('mailbox_gift')], ['Not now', play]], false, 'crate');
    return;
  }
  opening = true;
  sound.tug();
  try { await account.take(gift); } catch { toast('It won\'t open right now. Try again in a moment.', 'bad'); }
  opening = false;
}
function unwrap(present) {
  if (present === 'welcome') {
    game.scarecrow = true;
    gifts.raised = gifts.lifted = 0;
    shot = { time: 0, gift: true };
    save();
    account.given();
    track('crate_opened');
    return;
  }
  const { picture, many, name } = give(game, present);
  const { title, text } = NOTES[present];
  const got = { seeds: `You got ${many} ${name} seeds. They are in your bag.`, coins: `You got $${number(many)}.`, golden: `The next ${many} crops that ripen turn golden.` }[present];
  tidy(game);
  save();
  account.given();
  track('gift_opened', { present, count: account.record.count });
  if (present === 'coins') sound.bought(); else sound.lucky(1);
  bits.burst(GIFTS.parcel.x, 0.5, GIFTS.parcel.z, 24, { color: colors.gold, size: 0.05, speed: 3.6, lift: 1.6, float: 0.5, span: 1.2 });
  paper(title, `${text}\n\n${got}\n\nTomorrow: ${NEXT[PRESENTS[(PRESENTS.indexOf(present) + 1) % PRESENTS.length]]}.`, [['Thank you, Grandpa', play]], false, picture);
}
function unpack() {
  const { time: t } = shot;
  const passed = (at) => shot.last < at && t >= at;
  aimed = null;
  if (t < 2.5) {
    const { x, z } = GIFTS.crate;
    camera.position.set(x + 0.9 - t * 0.12, 1.75 + t * 0.1, z + 2.9 - t * 0.16);
    camera.lookAt(x, 0.62, z);
    gifts.lifted = Math.max(0, t - 0.7) / 1.1;
    if (passed(0.7)) { sound.knock(); sound.lucky(1); bits.burst(x, 0.8, z, 46, { color: colors.gold, size: 0.055, speed: 5, lift: 2, float: 0.5, span: 1.5, spread: 0.6 }); }
  } else {
    const { x, z } = GIFTS.scarecrow;
    const since = t - 2.5;
    camera.position.set(x - 1.5 + since * 0.14, 1.5 + since * 0.04, z + 3.7 - since * 0.16);
    camera.lookAt(x, 1.12, z);
    gifts.raised = Math.max(0, since - 0.35);
    if (passed(2.85)) {
      sound.home();
      sound.plant();
      bits.burst(x, 0.9, z, 50, { color: colors.gold, size: 0.06, speed: 5, lift: 1.7, float: 0.45, span: 1.6, spread: 0.7 });
      puffs.burst(x, 0.2, z, 5, { color: colors.dust, size: 0.4, speed: 2.6, lift: 0.7, float: 0.93, span: 1 });
    }
  }
  shot.last = t;
  if (t < 6.6 && !(t > 4 && input.pressed('use'))) return;
  shot = null;
  gifts.raised = 1;
  gifts.lifted = 0;
  wait = 0.4;
  paper(NOTES.welcome.title, NOTES.welcome.text, [['Back to the ranch', play]], true);
}

function openBill() {
  sound.page();
  sound.read('bill-1');
  paper(DEMAND.title, DEMAND.text, [[DEMAND.answer, () => { sound.read(null); if (farm.on) farm.ask('heard'); else game.debt.heard = 1; save(); play(); }]]);
}

function pay() {
  if (!canPay(game)) { sound.no(); wait = 0.8; return; }
  if (farm.on) { farm.ask('pay'); return; }
  settleBill(game);
  shot = { time: 0, paid: true };
  sound.bought();
  save();
}

let sprout = 99;
let after = null;
function narrate(text, id) {
  const root = $('#told');
  sound.read(id);
  const at = wordTimes[id];
  root.replaceChildren(...text.split(/(?<= )/).map((word, i) => { const span = document.createElement('span'); span.textContent = word; span.style.animationDelay = `${at?.[i] !== undefined ? at[i] + 0.1 : 0.25 + i * 0.075}s`; return span; }));
  $('#turn-page').classList.remove('on');
}
const story = new Story(renderer, sound, {
  say: narrate,
  bill() {
    $('#told').replaceChildren();
    $('#bill').hidden = false;
    $('#sign').textContent = 'Sign here';
  },
  end() { endStory(); },
});
function tellStory(then) {
  after = then;
  for (const screen of [menu, shop, sheet, album, satchel, outing.map, outing.store]) screen.hide();
  $('#hud').hidden = true;
  $('#vignette').hidden = true;
  $('#bill').hidden = true;
  $('#bill').classList.remove('signed');
  $('#turn-page').textContent = { keyboard: 'Click to turn the page', pad: 'A to turn the page', touch: 'Tap to turn the page' }[input.device];
  $('#story').hidden = false;
  sound.resume();
  smoothness.rest();
  story.start();
}
let leaving = false;
function endStory() {
  if (heaven.playing) { heaven.on.end(); return; }
  if (!story.playing || leaving) return;
  leaving = true;
  $('#wash').classList.add('on');
  setTimeout(() => {
    leaving = false;
    story.stop();
    sound.read(null);
    freshShadows();
    $('#story').hidden = true;
    $('#vignette').hidden = false;
    $('#wash').classList.remove('on');
    after();
  }, 850);
}
function sign() {
  if ($('#bill').classList.contains('signed')) return;
  $('#bill').classList.add('signed');
  sound.page();
  setTimeout(() => sound.stamp(), 1050);
  setTimeout(() => { if (!story.playing || leaving) return; $('#bill').hidden = true; story.close(); }, 1500);
}
const goOn = () => { if (story.playing) story.go(); else if (heaven.playing) heaven.go(); };
$('#story').addEventListener('click', goOn);
$('#skip').addEventListener('click', (e) => { e.stopPropagation(); endStory(); });
$('#sign').addEventListener('click', (e) => { e.stopPropagation(); sign(); });
$('#bill').addEventListener('click', (e) => e.stopPropagation());
addEventListener('keydown', (e) => {
  if (!(story.playing || heaven.playing) || e.repeat) return;
  if (e.code === 'Escape') endStory();
  else if (['Space', 'Enter', 'KeyE', 'ArrowRight'].includes(e.code)) { e.preventDefault(); if ($('#bill').hidden) goOn(); else sign(); }
});

function wakeUp() {
  player.position.set(1.5, height(1.5, 9.2), 9.2);
  player.yaw = Math.atan2(-(TREE.x - 1.5), -(TREE.z - 9.2));
  player.pitch = -0.2;
  play();
}
function plantSeed() {
  if (farm.on) { farm.ask('wake'); gesture = 1; sound.plant(); return; }
  game.woke = true;
  sprout = 0;
  gesture = 1;
  sound.plant();
  bits.burst(TREE.x, 0.15, TREE.z, 22, { color: colors.soil, size: 0.06, speed: 3.4, lift: 1.3 });
  save();
}
function growing(dt) {
  const before = sprout;
  if (sprout < 60) sprout += dt;
  if (!game.woke) {
    Object.assign(wake, { x: camera.position.x - Math.sin(player.yaw) * 0.6, z: camera.position.z - Math.cos(player.yaw) * 0.6, reach: 1.9, grey: 0.94, ring: 0, sky: 0.82 });
    return;
  }
  const passed = (t) => before < t && sprout >= t;
  if (passed(0.7)) { sound.home(); for (const c of [colors.gold, colors.bow, colors.spark]) bits.burst(TREE.x, 0.4, TREE.z, 22, { color: c, size: 0.06, speed: 4.5, lift: 2.2, float: 0.55, span: 1.8 }); }
  if (passed(1.4)) say('Good soil, he said.', 'bloomed');
  if (passed(3)) sound.lucky(2);
  if (sprout > 0.7) tree.update(dt, game);
  const first = 62 * smooth(0.7, 7, sprout) ** 1.5;
  const { debt } = game;
  const t = shot?.paid ? shot.time - 4 : debt.done && !views.some((one) => one.paid) ? 99 : -1;
  const far = spread(t);
  Object.assign(wake, { x: TREE.x, z: TREE.z, reach: Math.max(first, far), grey: t > 6 ? 0 : 0.94 - 0.36 * smooth(2, 7, sprout), sky: 0.82 * (1 - smooth(1.5, 6, sprout)),
    ring: t >= 0 && t < 6 ? 1.1 * (1 - smooth(4.5, 6, t)) : sprout < 7 ? 0.6 * smooth(0.7, 1.2, sprout) * (1 - smooth(4.6, 7, sprout)) : 0 });
}

const rubber = sculpture(art.stamp);
rubber.visible = false;
scene.add(rubber);
function paid(dt) {
  const before = shot.time - dt;
  const t = shot.time;
  const passed = (at) => before < at && t >= at;
  aimed = null;
  if (t < 1.9) {
    if (Math.floor(t * 30) !== Math.floor(before * 30)) {
      const a = Math.random() * 6.3;
      pickups.add(COIN, spot.set(MAILBOX.x + Math.cos(a) * 3, 5 + Math.random() * 2, MAILBOX.z - 2 + Math.sin(a) * 2), new THREE.Vector3(MAILBOX.x + (Math.random() - 0.5) * 1.2, 1, MAILBOX.z), { size: 1.6 });
      if (Math.random() < 0.5) sound.coin();
    }
  }
  rubber.visible = t > 1.5 && t < 3.6;
  const drop = Math.max(0, 1 - (t - 1.5) / 0.55);
  const lift = Math.max(0, t - 2.7) ** 2 * 16;
  rubber.position.set(MAILBOX.x, 1.42 + (t < 2.05 ? drop * drop * 11 : lift), MAILBOX.z);
  rubber.rotation.set(0, -0.12, 0);
  if (passed(2.05)) {
    sound.stamp(); sound.giant();
    $('#paid').hidden = false;
    setTimeout(() => { $('#paid').hidden = true; }, 1900);
    shot.jolt = 1;
    for (let i = 0; i < 12; i++) puffs.burst(MAILBOX.x + Math.cos(i / 2) * 1.3, 0.5, MAILBOX.z + Math.sin(i / 2), 2, { color: colors.dust, size: 0.5, speed: 4.5, lift: 0.8, float: 0.93, span: 1.1 });
    bits.burst(MAILBOX.x, 1.2, MAILBOX.z, 50, { color: colors.gold, size: 0.07, speed: 8, lift: 1.4, float: 0.35, span: 1.6 });
  }
  if (passed(4)) {
    if (!farm.on) { bloomed(game); weather.set('bow', 60); }
    sound.home(); sound.lucky(2);
    say(HOME.at(-1));
    for (const c of [colors.gold, colors.bow, colors.star, colors.spark]) bits.burst(TREE.x, 4, TREE.z, 60, { color: c, size: 0.13, speed: 11, lift: 1.6, float: 0.5, span: 2.4, spread: 2 });
  }
  if (t > 4 && !farm.on) garden.plots.forEach((plot, i) => {
    if (plot.crop < 0 || plot.luck === 2 || !garden.in(null).includes(i) || Math.hypot(plotX(i) - TREE.x, plotZ(i) - TREE.z) > wake.reach) return;
    plot.age = 1;
    plot.luck = 2;
    plot.pop = 1;
    if (Math.random() < 0.6) bits.burst(plotX(i), plotY(i) + 0.8, plotZ(i), 5, { color: colors.bow, size: 0.07, speed: 4, lift: 1.7, float: 0.5, span: 1.2 });
  });
  shot.jolt = Math.max(0, (shot.jolt ?? 0) - dt * 2);
  const shake = () => (Math.random() - 0.5) * shot.jolt * 0.14;
  if (t < 3.7) {
    camera.position.set(MAILBOX.x - 1.5 + shake(), 2.05 + shake(), MAILBOX.z - 3.1 + t * 0.08);
    camera.lookAt(MAILBOX.x, 1.4, MAILBOX.z);
  } else {
    const up = smooth(3.9, 11, t);
    camera.position.set(TREE.x - 7 - up * 27, 2.6 + up * 40, TREE.z + 11 + up * 28);
    camera.lookAt(TREE.x + up * 6, 2.6 - up * 4, TREE.z - up * 14);
  }
  if (t > 12.5 || (t > 8 && input.pressed('use'))) {
    shot = null;
    wait = 0.5;
    rubber.visible = false;
    $('#sky').classList.remove('on');
    save();
    sound.page();
    sound.read('bill-2');
    paper(RECEIPT.title, RECEIPT.text, [[RECEIPT.answer, () => { sound.read(null); play(); }]]);
  }
}

function paper(title, text, buttons, written, face) {
  stop();
  $('#face').hidden = !face;
  if (face) $('#face').src = pictureURL[face];
  const root = $('#paper');
  root.querySelector('.card').classList.toggle('written', Boolean(written));
  root.querySelector('h1').textContent = title;
  root.querySelector('.text').textContent = text;
  root.querySelector('.buttons').replaceChildren(...buttons.map(([label, then], i) => {
    const button = document.createElement('button');
    button.className = `item ${i ? '' : 'primary'}`;
    button.textContent = label;
    button.addEventListener('click', then);
    return button;
  }));
  sheet.show();
}

const { flying, frame, flame, envelope, pieces } = world.balloon.userData;
const hillTop = height(HILL.x, HILL.z);

function showBalloon(dt) {
  pieces.forEach((piece, i) => { piece.visible = i < game.parts; });
  frame.visible = game.parts === 0;
  const full = game.parts === PARTS.length;
  inflated = full ? Math.min(1, inflated + dt / 6) : 0;
  const s = inflated * inflated * (3 - 2 * inflated);
  envelope.scale.set(0.3 + 0.7 * s, 0.12 + 0.88 * s, 0.3 + 0.7 * s);
  envelope.position.y = 5.6 * (1 - envelope.scale.y);
  envelope.rotation.z = Math.sin(performance.now() / 1700) * 0.012;
}

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function climbIn() { if (farm.on) { farm.ask('board'); task = null; } else takeOff(); }
function stepOut() { const x = HILL.x + berth * 1.2; player.position.set(x, height(x, HILL.z + 6), HILL.z + 6); }
function takeOff() {
  if (farm.on) { inflated = 1; shot = task = null; } else if (inflated < 0.98) return;
  flight = { time: 0, line: -1, lift: 0, fire: 2.5, over: farm.on ? Boolean(game.told.ended) : game.flown, turned: 0 };
  player.velocity.set(0, 0, 0);
  player.yaw = Math.PI;
  player.pitch = -0.12;
  Object.assign(world.sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95 });
  world.sun.shadow.camera.updateProjectionMatrix();
  weather.set('sun', 200);
  sound.burner();
}

const AROUND = 75;
function touchDown() {
  flight.landing = true;
  $('#wash').classList.add('on');
  setTimeout(() => {
    $('#wash').classList.remove('on');
    if (!flight) return;
    land();
    stepOut();
    back = farm.on;
    if (farm.on) farm.ask('land');
  }, 900);
}
function burner() {
  flight.fire = 1.1;
  sound.burner();
}

function fly(dt) {
  const f = flight;
  f.time += dt;
  f.fire = Math.max(0, f.fire - dt);
  if (f.fire <= 0 && Math.random() < dt * 0.13) { f.fire = 1.2; sound.burner(); }
  f.lift += ((f.fire > 0 ? 7 : 0) - f.lift) * dt * 0.25;
  const t = Math.max(0, f.time - 4);
  const turned = 0.026 * Math.max(0, t - 10) * smooth(10, 24, t);
  const r = 46 - 8 * smooth(6, 30, t) + 26 * smooth(50, 120, t);
  const x = Math.sin(turned) * r;
  const z = HILL.z + 46 - Math.cos(turned) * r;
  const y = hillTop + 13 * smooth(0, 16, t) + 16 * smooth(12, 60, t) + 26 * smooth(55, 120, t) + f.lift + Math.sin(t * 0.5) * 0.3 * Math.min(1, t / 6);
  player.yaw -= turned - f.turned;
  f.turned = turned;
  flying.position.set(x - HILL.x, y - hillTop + 0.12, z - HILL.z);
  flying.rotation.z = Math.sin(t * 0.7) * 0.012;
  const lean = 0.55 * smooth(0, 3, f.time);
  if (farm.on) player.position.set(...seated(together.me)); else player.position.set(x - Math.sin(player.yaw) * lean, y + 0.3, z - Math.cos(player.yaw) * lean);
  player.velocity.set(0, 0, 0);
  flame.visible = f.fire > 0;
  flame.scale.set(1, 0.8 + Math.random() * 0.45, 1);
  envelope.material.emissiveIntensity += ((f.fire > 0 ? 0.32 : 0.05) - envelope.material.emissiveIntensity) * Math.min(1, dt * 8);
  world.far = 420 + 620 * smooth(8, 60, t);
  if (f.over) { if (farm.on && f.time > AROUND && !f.landing) touchDown(); return; }
  const line = Math.floor((f.time - 9) / 7.5);
  if (line !== f.line && line >= 0) {
    f.line = line;
    if (line < SKY.length) say(SKY[line], `sky-${line + 1}`); else $('#sky').classList.remove('on');
    if (line === SKY.length) ascend(false);
  }
}

const heaven = new Heaven(scene, sound, { flying, flame, home: world.balloon.position }, wordTimes, {
  say: narrate,
  end() { if (heaven.over) return; heaven.over = true; $('#wash').classList.add('on'); setTimeout(comeDown, 900); },
});
let left = null;
function ascend(early) {
  if (left) return;
  left = { at: player.position.clone(), yaw: player.yaw, pitch: player.pitch, far: world.far, fov: camera.fov };
  $('#sky').classList.remove('on');
  $('#wash').classList.add('on');
  setTimeout(() => {
    for (const screen of [menu, shop, sheet, album, satchel, outing.map, outing.store]) screen.hide();
    playing = false;
    if (document.pointerLockElement) document.exitPointerLock();
    $('#hud').hidden = $('#vignette').hidden = $('#bill').hidden = true;
    $('#told').replaceChildren();
    $('#turn-page').classList.remove('on');
    $('#story').classList.add('above');
    $('#story').hidden = false;
    sound.resume();
    player.position.copy(BASE);
    Object.assign(world.sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13 });
    world.sun.shadow.camera.updateProjectionMatrix();
    Object.assign(world, { grey: 0, bow: 0, snow: 0, flash: 0, far: 1300, ground: BASE.y });
    heaven.over = false;
    heaven.start(early);
    $('#wash').classList.remove('on');
  }, 850);
}
const porch = { table: cups() };
{
  const turn = Math.PI - 0.95;
  const out = (x, z) => new THREE.Vector3(HOUSE.x + x * Math.cos(turn) + z * Math.sin(turn), 0, HOUSE.z - x * Math.sin(turn) + z * Math.cos(turn));
  Object.assign(porch, { out, turn, lamp: glow(3.4, '#ffb24d', 0) });
  porch.table.position.copy(out(-1.7, -3.5)).setY(height(...['x', 'z'].map((k) => out(-1.7, -3.5)[k])) + 0.02);
  porch.table.rotation.y = turn;
  porch.lamp.position.copy(porch.table.position).add({ x: 0, y: 1.15, z: 0 });
  porch.table.visible = porch.lamp.visible = false;
  scene.add(porch.table, porch.lamp);
}
function above(dt) {
  if (input.pressed('pad0')) heaven.go();
  if (input.pressed('pad9') || input.pressed('pad1')) endStory();
  heaven.update(dt, camera);
  Object.assign(wake, { x: 0, z: 0, reach: 4000, grey: 0, sky: 0, ring: 0 });
  world.free.value = FARMS.map(() => 1);
  world.gold = heaven.gold;
  world.dusk = heaven.dusk;
  const home = atHome(heaven);
  porch.table.visible = porch.lamp.visible = home || Boolean(game.flown);
  porch.lamp.material.opacity = home ? 0.55 : 0;
  if (home) heaven.windows.forEach((g) => { g.visible = false; });
  if (home) {
    const { x, y, z } = porch.table.position;
    const t = heaven.time;
    const eye = porch.out(-3.6 + t * 0.09, -8.4 + t * 0.14);
    camera.position.set(eye.x, y + 1.75, eye.z);
    camera.lookAt(x, y + 1.05 + 0.06 * t, z);
    world.gold = 0.5;
    world.ground = 0;
    world.far = 420;
  }
  world.relight();
  world.look(camera);
  camera.updateMatrixWorld();
  eye.copy(camera.position);
  poseHands(dt);
  pieces.forEach((piece) => { piece.visible = true; });
  frame.visible = false;
  envelope.scale.setScalar(1);
  envelope.position.y = 0;
  garden.draw(dt, camera.position, world.frustum);
  bits.update(dt);
  puffs.update(dt);
  world.update(dt, camera, home ? porch.table.position : BASE);
}
function comeDown() {
  const { early } = heaven;
  const { homed } = left;
  heaven.stop();
  $('#story').classList.remove('above');
  sound.read(null);
  $('#story').hidden = true;
  $('#vignette').hidden = false;
  $('#wash').classList.remove('on');
  $('#told').replaceChildren();
  Object.assign(world, { gold: 0, ground: 0, far: 420, dusk: early ? 0 : world.dusk });
  world.relight();
  camera.fov = left.fov;
  land();
  if (early || left.lost) {
    player.position.copy(left.at);
    player.yaw = left.yaw;
    player.pitch = left.pitch;
    porch.table.visible = porch.lamp.visible = Boolean(game.flown);
    left = null;
    if (homed) takeHome();
    showMenu();
    return;
  }
  left = null;
  const at = porch.out(-3.4 - (farm.on ? berth * 1.3 : 0), -5.6);
  player.position.set(at.x, height(at.x, at.z), at.z);
  player.yaw = Math.atan2(at.x - porch.table.position.x, at.z - porch.table.position.z);
  player.pitch = -0.16;
  if (homed) takeHome();
  theEnd();
}

function theEnd() {
  game.flown = true;
  if (farm.on) { back = true; game.told.ended = 1; store.tie('ended', together.code); farm.ask('land', [], { what: 'ended' }); }
  porch.table.visible = true;
  save();
  const helpers = Object.values(game.jobs).reduce((a, b) => a + b, 0);
  paper('The whole valley', `Grandpa never got to see it. You did, in ${clock(game.time)}.

Not a dollar owed, and five farms wide awake. ${number(game.picked)} crops picked. ${number(game.served)} people served. ${game.giants} giants pulled up, and ${game.wishes} wishes granted. ${game.known} neighbors who know your name, and ${helpers} friends minding the ranch.

There is nothing left you have to do, and all the time in the world to do it.`, [['Keep farming', play]]);
}

function land() {
  flight = null;
  flying.position.set(0, 0.12, 0);
  flying.rotation.z = 0;
  flame.visible = false;
  envelope.material.emissiveIntensity = 0;
  world.far = 420;
  Object.assign(world.sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46 });
  world.sun.shadow.camera.updateProjectionMatrix();
  player.position.set(HILL.x, height(HILL.x, HILL.z + 6), HILL.z + 6);
  player.yaw = Math.PI;
  crowd.clear();
  $('#sky').classList.remove('on');
}

const weather = new Weather(scene, game, garden, world, {
  change(kind) { learn(kind); if (kind === 'stars') sound.lucky(1); },
  struck(x, z) {
    const far = Math.hypot(player.position.x - x, player.position.z - z);
    sound.thunder(far);
    bits.burst(x, 0.5, z, 16, { color: colors.spark, size: 0.05, speed: 7, lift: 1.5, float: 0.2 });
    puffs.burst(x, 0.3, z, 3, { color: colors.smoke, size: 0.3, speed: 1.6, lift: 1.5, float: 0.95, span: 1.2 });
    if (far < 14) player.kick(0.03 * (1 - far / 14), 0);
  },
  falling(x, z) { if (Math.hypot(player.position.x - x, player.position.z - z) < 45) sound.star(); },
  landed(x, z) {
    const far = Math.hypot(player.position.x - x, player.position.z - z);
    bits.burst(x, 0.6, z, 26, { color: colors.star, size: 0.06, speed: 6, lift: 1.6, float: 0.5, span: 1.4 });
    bits.burst(x, 0.6, z, 14, { color: colors.gold, size: 0.05, speed: 4, lift: 1.8, float: 0.6, span: 1.6 });
    if (far < 10) player.kick(0.015, 0);
  },
  marked(i) { announce(i); },
});
function announce(i) {
  const plot = garden.plots[i];
  if (!(plot.marks & RARE_MARKS)) return;
  const item = garden.item(i);
  spot.set(plotX(i), plotY(i) + 1.6, plotZ(i));
  float(`${special(item)}  \u00d7${Math.round(times(item) * 10) / 10}`, spot.clone(), plot.marks & MARKS.starlit.bit ? 'star' : plot.marks & MARKS.shocked.bit ? 'shock' : 'ice');
}
function changeWeather(dt) {
  if (game.stand) weather.update(dt, Boolean(flight));
  world.raining = garden.raining;
  world.snowing = weather.kind === 'snow' || (world.snowing && !garden.raining);
  sound.raining(garden.raining && !outing.on ? Math.min(1.2, world.grey) : 0);
  sound.snowing(weather.kind === 'snow' && !outing.on ? 1 : 0);
}

const menu = new Menu($('#menu'));
const shop = new Menu($('#shop'));
const sheet = new Menu($('#paper'));
const tuning = new TuningPanel($('#tuning'), retune);
input.free = () => tuning.open || outing.on;
const outing = new Outing({
  game, farm, input, sound, stop, save, pictures: pictureURL, short,
  small: quality() !== 'high',
  cash: (n) => `$${number(n)}`,
  tag: nameTag,
  me: () => together.me,
  friends: () => (farm.on ? [...friends.all].map(([id, { name, number: look, now }]) => ({ id, name, number: look, now })) : []),
  play: () => play(),
  say: (text) => toast(text, 'bad'),
  free: () => started && !flight && !left && !lost && !story.playing,
  left() {
    if (tractor.riding) { if (farm.on) farm.ask('rise', place()); hop(); }
    if (pets.ridden) { if (farm.on) farm.ask('rise', place()); dismount(); }
    task = null;
    player.velocity.set(0, 0, 0);
    if (document.pointerLockElement) document.exitPointerLock();
    noise.quiet();
  },
  back() {
    wait = 0.5;
    freshShadows();
    if (playing) { $('#hud').hidden = false; input.reset(); input.lockPointer(); }
    save();
  },
});

function retune() {
  world.relight();
  renderer.toneMappingExposure = tune.exposure;
}

function toggleTuning(open = !tuning.open) {
  tuning.open = open;
  if (open) {
    if (!playing) play();
    document.exitPointerLock?.();
  } else if (playing) input.lockPointer();
}
const clock = (s) => `${s >= 3600 ? `${Math.floor(s / 3600)} h ` : ''}${Math.floor(s / 60) % 60} min`;

const CONTROLS = {
  keyboard: [['WASD', 'walk or drive'], ['Mouse', 'look'], ['Hold E, or the mouse button', 'work'], ['Shift', 'run'], ['1 to 6, or wheel', 'take a tool or a seed'], ['Tab', 'bag'], ['Q', 'upgrades'], ['T', 'tuning'], ['Esc', 'pause']],
  touch: [['Hold Use', 'work'], ['Left side', 'drag to walk'], ['Right side', 'drag to look'], ['Slots', 'tap to take in hand'], ['Basket', 'tap to open the bag']],
  pad: [['Left stick', 'walk'], ['Right stick', 'look'], ['Hold A or right trigger', 'work'], ['Bumpers', 'tool or seed'], ['Y', 'upgrades'], ['Up', 'bag'], ['Start', 'pause']],
};
function showKeys(root, list) {
  const wanted = list.flat().join();
  if (root.dataset.shown === wanted) return;
  root.dataset.shown = wanted;
  root.replaceChildren(...list.map(([key, what]) => {
    const line = document.createElement('span');
    const cap = document.createElement('kbd');
    cap.textContent = key;
    line.append(cap, what);
    return line;
  }));
}

const fresh = () => !game.woke;
const NAME = $('#menu h1').innerHTML;
const TITLE = 'He left you a sleeping ranch, a balloon he never finished, and one last seed.';
const SAVED = 'Your ranch is saved as you go, and crops keep growing while you are away.';
function showMenu() {
  const root = $('#menu');
  root.classList.toggle('title', !started);
  root.classList.remove('more');
  root.querySelector('h1').innerHTML = started ? 'Paused' : NAME;
  root.querySelector('.text').textContent = started || !fresh() ? SAVED
    : TITLE;
  $('#play').hidden = false;
  $('#restart').hidden = fresh();
  $('#options').hidden = false;
  menu.show();
  showParty();
}

function stop() {
  playing = false;
  pausedAt = performance.now();
  input.reset();
  input.locksPointer = false;
  $('#hud').hidden = true;
  if (document.pointerLockElement) document.exitPointerLock();
}

function play() {
  if (lost) {
    for (const screen of [shop, sheet, album, satchel, outing.map, outing.store]) screen.hide();
    if (!menu.open) showMenu();
    return;
  }
  const first = !started;
  playing = started = true;
  for (const screen of [menu, shop, sheet, album, satchel, outing.map, outing.store]) screen.hide();
  sound.resume();
  if (first && fresh()) {
    playing = false;
    if (together.room && together.guest) wakeUp(); else tellStory(wakeUp);
    return;
  }
  input.reset();
  input.locksPointer = true;
  wait = 0.25;
  if (!tuning.open) input.lockPointer();
  $('#hud').hidden = outing.on;
}

function pause() {
  if (!playing) return;
  stop();
  save();
  sound.suspend();
  showMenu();
}

const album = new Menu($('#album'));
const book = new Book($('#album'), game, renderer, pictureURL, () => { renderer.setClearColor('#d3e6ef', 1); smoothness.go(smoothness.step); resize(); draw(); });
function openBook() {
  if (flight || !started) return;
  if (playing) stop();
  shop.hide();
  sound.page();
  if (game.picked) for (const [i, { id }] of CROPS.entries()) if (game.book[id] && !game.book[CROPS[book.open]?.id]) book.open = i;
  book.fill(() => { sound.page(); album.refocus(); });
  showTips(false);
  album.show();
}
$('#open-book').addEventListener('click', openBook);
$('#close-album').addEventListener('click', play);
let rest = 0;
function showTips(on) {
  $('#spread').hidden = $('#worth-more').hidden = on;
  $('#tips').hidden = !on;
  $('#open-tips').textContent = on ? 'Crops' : 'Stories and tips';
  const known = Object.keys(TIPS).filter((id) => id in game.told);
  const heard = TALES.flatMap(({ who, tales }, i) => tales.slice(0, game.lands[i].told).map(([name], n) => {
    const tale = document.createElement('div');
    const lines = taleLines(i, n);
    const again = Object.assign(document.createElement('button'), { className: 'again', textContent: 'Hear it again' });
    again.addEventListener('click', () => { clearTimeout(rest); sound.read(lines[0]); rest = setTimeout(() => album.open && sound.read(lines[1]), ((wordTimes[lines[0]]?.at(-1) ?? 0) + 1.7) * 1000); });
    tale.append(Object.assign(document.createElement('strong'), { textContent: `${who}: ${name}` }), Object.assign(document.createElement('p'), { textContent: lines.map((id) => WORDS[id]).join(' ') }));
    if (wordTimes[lines[0]]) tale.append(again);
    return tale;
  }));
  $('#tips').replaceChildren(...heard, ...known.map((id) => {
    const tip = document.createElement('div');
    tip.append(Object.assign(document.createElement('strong'), { textContent: TIPS[id].name }), Object.assign(document.createElement('p'), { textContent: TIPS[id].text }));
    return tip;
  }));
  if (!known.length && !heard.length) $('#tips').textContent = 'Nothing yet. What you find out about the ranch is kept here.';
}
$('#open-tips').addEventListener('click', () => { sound.page(); showTips($('#tips').hidden); });
$('#open-story').addEventListener('click', () => tellStory(openBook));
$('#invite').addEventListener('click', inviteFriends);
$('#part').addEventListener('click', leaveFarm);
$('#gift').addEventListener('click', () => signIn('menu_gift'));
$('#visit').addEventListener('click', () => { const { code } = visited() ?? {}; if (code) together.visit(code).catch((error) => { if (CLOSED.includes(error?.code)) store.tie('visit', null); together.forget(); together.guest = false; toast(sorry(error), 'bad', 9); showParty(); }); });
$('#tell').addEventListener('click', () => tellStory(showMenu));
$('#ending').addEventListener('click', () => ascend(true));

const satchel = new Menu($('#bag'));
let slotAt = 0;
function card(id, name, small, kind, press) {
  const one = document.createElement(press ? 'button' : 'div');
  one.className = `${press ? 'item ' : ''}pocket ${kind}`;
  if (id) one.append(Object.assign(new Image(), { src: pictureURL[id], alt: '' }));
  one.append(Object.assign(document.createElement('strong'), { textContent: name }), Object.assign(document.createElement('small'), { textContent: small }));
  if (press) one.addEventListener('click', press);
  return one;
}
function fillBag() {
  tidy(game);
  slotAt = Math.min(slotAt, HAND - 1);
  $('#bag-tools').replaceChildren(...TOOLS.map(({ id, steps }) => { const n = game.tools[id]; return n ? card(`${id}${n}`, steps[n - 1].name, `Step ${n} of ${steps.length}`, '') : card(null, 'Empty', `${{ glove: 'For picking', sow: 'For planting', pour: 'For watering' }[id]}`, 'empty'); }));
  const kinds = CROPS.map((_, crop) => basket.filter((item) => item.crop === crop));
  $('#bag-load h2').textContent = `Basket, ${basket.length} of ${supply(game, 'carry')}`;
  $('#bag-load div').replaceChildren(...kinds.flatMap((list, crop) => (list.length ? [card(CROPS[crop].id, `${list.length} ${list.length > 1 ? CROPS[crop].many : CROPS[crop].name.toLowerCase()}`, `$${short(list.reduce((sum, item) => sum + worth(item), 0))} at the truck`, '')] : [])));
  if (!basket.length) $('#bag-load div').textContent = 'Nothing in it.';
  $('#bag-belt').replaceChildren(...Array.from({ length: HAND }, (_, k) => {
    const crop = game.belt[k];
    const pick = () => { slotAt = k; if (typeof crop === 'number') choose(crop); fillBag(); satchel.refocus(); };
    return typeof crop !== 'number' ? card(null, 'Empty', `Slot ${k + 1 + GRIPS.length}`, `empty ${k === slotAt ? 'now' : ''}`, pick) : card(CROPS[crop].id, CROPS[crop].name, seedName(crop), k === slotAt ? 'now' : '', pick);
  }));
  const rest = choices(game).filter((crop) => !game.belt.includes(crop));
  $('#bag-box').hidden = !rest.length;
  $('#bag-box div').replaceChildren(...rest.map((crop) => card(CROPS[crop].id, CROPS[crop].name, seedName(crop), '', () => {
    stow(game, crop, slotAt);
    choose(crop);
    fillBag();
    satchel.refocus();
  })));
}
function openBag() {
  if (!playing || flight) return;
  stop();
  sound.page();
  slotAt = Math.max(0, game.belt.indexOf(game.seed));
  fillBag();
  satchel.show();
}
$('#close-bag').addEventListener('click', play);

const tabOf = (offer) => (['seeds', 'more'].includes(offer.page) ? 'cart' : offer.page);
let page = 'tools';
function openShop(to) {
  if (!playing || flight || !turnedUp(game, 'tools')) return;
  stop();
  const tip = nextBuy();
  to ??= tip && tabOf(tip) !== 'cart' ? tabOf(tip) : page === 'cart' ? 'tools' : page;
  page = turnedUp(game, to) ? to : 'tools';
  sound.page();
  fillShop();
  shop.show();
  const card = tip && tabOf(tip) === page ? shop.items.findIndex((item) => item.classList.contains('next')) : -1;
  shop.focus(card >= 0 ? card : page === 'cart' ? 1 : pages().indexOf(page) + 2);
}
function nextBuy() {
  const { buy: id } = goal(game, seen, input.device);
  return id ? offers(game).find((o) => o.id === id) : advise(game);
}

const PAGES = { tools: ['Tools', 'Better tools for your own hands. The last of each line works by itself.'], cart: ['Seed store', ''], machines: ['Barn', 'Machines and robots, for when your hands are full.'], help: ['Help', 'People who would love to work here. They stay for good.'], animals: ['Animals', 'Eggs for the nest by the barn. Every one hatches into someone new.'], ranch: ['Ranch', 'More room and better tools.'], kitchen: ['Kitchen', ''], balloon: ['Balloon', 'What grandpa started. Finish it, hire one person for every job, and go.'] };
const pages = () => Object.keys(PAGES).filter((id) => id !== 'cart' && turnedUp(game, id));
function kitchenText() {
  const queue = game.pot.length - kitchen.moving.length;
  return `Three things from your basket and crates make a dish. Special crops make it worth more. ${queue ? `${queue} in the pot.` : 'The pot is empty.'}`;
}
function dishCards() {
  const all = pantry();
  return DISHES.map((dish) => {
    const items = fill(dish.id, all);
    const made = game.cooked[dish.id];
    const can = items && kitchen.left > 0;
    const button = document.createElement('button');
    button.className = `offer item ${can ? 'can' : 'poor'} ${made || items ? '' : 'secret'}`;
    const image = Object.assign(new Image(), { src: pictureURL[`dish-${dish.id}`], alt: '' });
    const words = document.createElement('span');
    if (game.today === dish.id) words.append(Object.assign(document.createElement('b'), { className: 'tag rare4', textContent: `Dish of the day, pays \u00d7${TODAY}` }));
    words.append(Object.assign(document.createElement('strong'), { textContent: dish.name }), Object.assign(document.createElement('small'), { textContent: `${dish.from}. Worth ${dish.times} times as much.` }));
    if (made) words.append(Object.assign(document.createElement('small'), { className: 'left', textContent: `${made} made` }));
    const price = Object.assign(document.createElement('em'), { textContent: !items ? 'Pick more first' : kitchen.left < 1 ? 'The pot is full' : `Cook for $${short(brew(game, dish.id, items).pays * MARKUP)}` });
    button.append(image, words, price);
    button.addEventListener('click', () => { if (farm.on) { if (can) farm.ask('cook', [], { dish: dish.id }); } else if (cook(dish.id)) { sound.plop(); fillShop(); shop.refocus(); } });
    return button;
  });
}
const minutes = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function storeText() {
  const left = minutes(untilTurn(game));
  return isNight(game) ? `Closed for the night. New seeds come in the morning, in ${left}.` : `Day ${dayOf(game)}. The store closes in ${left}, and new seeds come tomorrow.`;
}
function storeCards(tip) {
  const all = offers(game);
  const today = [all.find((o) => o.page === 'seeds' && CROPS[game.seeds - Number(game.cart.sold)]?.id === o.id), ...game.cart.goods.map(({ id }) => all.find((o) => o.id === id))].filter(Boolean);
  const cards = today.map((offer) => offerCard(offer, tip));
  for (let k = cards.length; k < SHELF_AT.length; k++) {
    const slot = document.createElement('div');
    slot.className = 'offer shut';
    const open = k < shelfSlots(game);
    slot.append(Object.assign(document.createElement('strong'), { textContent: open ? 'Nothing here today' : 'Not open yet' }), Object.assign(document.createElement('small'), { textContent: open ? 'Look again tomorrow.' : `Opens once you have picked ${number(SHELF_AT[k])} crops. You have picked ${number(game.picked)}.` }));
    cards.push(slot);
  }
  return [...cards.slice(0, today.length), ...offers(game).filter((o) => o.page === 'more').map((offer) => offerCard(offer, tip)), ...cards.slice(today.length)];
}
function drawKinds() {
  $('#kinds').hidden = page !== 'cart';
  if (page !== 'cart') return;
  const had = (i) => (isFruit(i) ? game.grown.includes(CROPS[i].id) || game.bag[CROPS[i].id] > 0 : i < game.seeds);
  $('#kinds b').textContent = `All seeds, ${CROPS.filter((_, i) => had(i)).length} of ${CROPS.length}`;
  $('#kinds div').replaceChildren(...CROPS.map((crop, i) => Object.assign(new Image(), { src: pictureURL[crop.id], alt: had(i) ? crop.name : 'Not found yet', title: had(i) ? crop.name : 'Not found yet', className: had(i) ? '' : 'unknown' })));
}
function fillShop() {
  shopSeen = offered();
  const tip = nextBuy();
  $('#shop-money').textContent = number(game.money);
  $('#open-book').textContent = `Collection book, ${stamps(game)}`;
  $('#shop h1').textContent = page === 'cart' ? 'Seed store' : 'Upgrades';
  $('#tabs').hidden = page === 'cart';
  $('#tabs').replaceChildren(...pages().map((id) => {
    const [name] = PAGES[id];
    const tab = document.createElement('button');
    tab.className = `item ${id === page ? 'now' : ''}`;
    tab.textContent = name;
    if (tip && tabOf(tip) === id) tab.classList.add('can');
    tab.addEventListener('click', () => { page = id; sound.page(); fillShop(); shop.focus(pages().indexOf(id) + 2); });
    return tab;
  }));
  $('#about').textContent = page === 'cart' ? storeText() : page === 'kitchen' ? kitchenText() : page === 'help' ? `Room for ${room(game)} helper${room(game) > 1 ? 's' : ''}, one for each field you farm. You have ${hired(game)}.` : `${PAGES[page][1]}${tip && tabOf(tip) === 'cart' ? ' For new seeds, walk to the seed store by the path.' : ''}`;
  $('#offers').dataset.page = page;
  drawKinds();
  if (page === 'cart') { $('#offers').replaceChildren(...storeCards(tip)); return; }
  if (page === 'kitchen') { $('#offers').replaceChildren(...dishCards()); return; }
  const mine = page !== 'animals' ? [] : ANIMALS.filter(({ id }) => owns(game, id)).map(({ id, name, kind, about }) => {
    const one = document.createElement('div');
    one.className = 'offer mine';
    const words = document.createElement('span');
    words.append(Object.assign(document.createElement('strong'), { textContent: `${name}, ${kind}` }), Object.assign(document.createElement('small'), { textContent: about }));
    one.append(Object.assign(new Image(), { src: pictureURL[id], alt: '' }), words);
    return one;
  });
  $('#offers').replaceChildren(...offers(game).filter((o) => o.page === page).sort((a, b) => Number(b.id === tip?.id) - Number(a.id === tip?.id)).map((offer) => offerCard(offer, tip)), ...mine);
}
function offerCard(offer, tip) {
  const button = document.createElement('button');
  const have = offer.price === null;
  const can = !have && !offer.locked && game.money >= offer.price;
  const fruit = offer.page === 'cart';
  button.className = `offer item ${have ? 'have' : can ? 'can' : 'poor'} ${offer.hidden ? 'secret' : ''} ${fruit && offer.locked ? 'away' : ''}`;
  const image = new Image();
  image.src = pictureURL[offer.picture ?? offer.id];
  image.alt = '';
  const words = document.createElement('span');
  const name = document.createElement('strong');
  name.textContent = offer.hidden ? (offer.special ? 'Someone new' : 'Something new') : offer.name;
  const about = document.createElement('small');
  about.textContent = offer.hidden ? (fruit ? offer.why : offer.special ? offer.about : 'One seed at a time.') : offer.about;
  words.append(name, about);
  if (fruit && !offer.hidden) {
    const tag = Object.assign(document.createElement('b'), { className: `tag rare${offer.rare}`, textContent: offer.tag });
    const left = Object.assign(document.createElement('small'), { className: 'left', textContent: [offer.stock ? `${offer.stock} left` : '', offer.held ? `you have ${offer.held}` : ''].filter(Boolean).join(', ') });
    words.prepend(tag);
    words.append(left);
  }
  if (offer.id === tip?.id) { button.classList.add('next'); button.append(Object.assign(document.createElement('b'), { className: 'next', textContent: can ? 'Buy this next' : 'Save up for this' })); }
  if (offer.most > 1) {
    const dots = document.createElement('i');
    dots.className = 'dots';
    dots.append(...Array.from({ length: offer.most }, (_, i) => Object.assign(document.createElement('u'), { className: i < offer.count ? 'on' : '' })));
    words.append(dots);
  }
  const price = document.createElement('em');
  price.textContent = have ? 'Yours' : offer.locked && offer.why && ['tools', 'help', 'machines', 'cart', 'more', 'seeds', 'animals', 'balloon', 'ranch'].includes(offer.page) ? (offer.hidden ? 'Later' : offer.why) : `$${number(offer.price)}`;
  button.append(image, words, price);
  button.addEventListener('click', () => {
    if (have) return;
    buying = { page: offer.page, step: game.step };
    if (!shopFor(offer.id) || playing) return;
    settled(buying);
  });
  return button;
}
function settled({ page: from, step }) {
  goal(game, seen);
  if (learning(game) && game.step > step) { play(); return; }
  if (from === 'balloon') { shop.hide(); letter(2 + game.parts); return; }
  fillShop();
  shop.refocus();
}
const offered = () => JSON.stringify([page, isNight(game), game.cart.goods, offers(game).filter((o) => tabOf(o) === page).map((o) => [o.id, o.price, o.locked, o.hidden, game.money >= o.price])]);
let shopSeen = '';
function restock() {
  if (!shop.open) return;
  $('#shop-money').textContent = number(game.money);
  if (page === 'kitchen' || offered() === shopSeen) return;
  fillShop();
  shop.refocus();
}

$('#tune').addEventListener('click', () => toggleTuning(true));
$('#options').addEventListener('click', () => {
  $('#menu').classList.add('more');
  $('#options').hidden = true;
  menu.refocus();
});
$('#play').addEventListener('click', () => { if (lost?.why === 'older') location.reload(); else if (lost) find(); else play(); });
$('#close-shop').addEventListener('click', play);
$('#leave-shop').addEventListener('click', play);
$('#restart').addEventListener('click', () => {
  menu.hide();
  paper('Reset the game?', 'Are you sure? Your farm, money, animals and helpers will be gone for good. You start again from the beginning of the story.', [['No, keep my ranch', stay], ['Yes, reset everything', () => { asking = false; restart(); play(); }]]);
  asking = true;
});
let asking = false;
function stay() {
  asking = false;
  sheet.hide();
  showMenu();
}

function restart() {
  outing.home();
  store.erase();
  if (flight) land();
  Object.assign(game, newGame());
  Object.assign(seen, { planted: 0, sown: 0, watered: 0, stocked: 0, hill: false, gold: 0, grown: 0 });
  wishWait = 6;
  basket.length = coming = 0;
  stock.forEach((list) => { list.length = 0; });
  garden.plots.forEach((plot) => Object.assign(plot, { crop: -1, age: 0, over: 0, part: -1, busy: null, luck: 0, marks: 0 }));
  garden.shown = 1;
  garden.landShown.fill(0);
  garden.clumps = [];
  garden.dug.fill(0);
  task = prize = null;
  pouch.length = 0;
  team.clear();
  robots.clear();
  folk.clear();
  neighbors.clear();
  pets.clear();
  kitchen.clear();
  count(game);
  Object.assign(job, { text: '', state: 'up' });
  $('#goal').classList.remove('fresh', 'up', 'done');
  world.barn.show(0);
  visitors.clear();
  shot = null;
  crowdWait = 100;
  cart.draw();
  tractor.park();
  world.valley.settle(0);
  tree.settle(game);
  sprout = 99;
  crowd.clear();
  weather.set('sun', 140);
  shownMoney = game.money;
  player.reset();
  showStand();
  drawLoad();
  started = false;
}
const LOOKS = { auto: 'Picture: adjusts itself', low: 'Picture: low', medium: 'Picture: medium', high: 'Picture: high', ultra: 'Picture: ultra' };
function showLooks() {
  $('#looks').textContent = LOOKS[settings.looks];
  $('#engine').textContent = !able ? 'Drawn with: WebGL' : settings.engine === 'auto' ? `Drawn with: ${gpu ? 'WebGPU' : 'WebGL'}, chosen for you` : `Drawn with: ${settings.engine === 'webgpu' ? 'WebGPU' : 'WebGL'}`;
  $('#engine').disabled = !able;
  $('#show-speed').textContent = settings.speed ? 'Hide frames per second' : 'Show frames per second';
  $('#speed').hidden = !settings.speed;
}
$('#looks').addEventListener('click', () => {
  const list = Object.keys(LOOKS);
  settings.looks = list[(list.indexOf(settings.looks) + 1) % list.length] ?? 'auto';
  showLooks();
  smoothness.start();
  saveSettings();
});
$('#engine').addEventListener('click', () => {
  settings.engine = gpu ? 'webgl' : 'webgpu';
  saveSettings();
  if (started) save();
  try { sessionStorage.removeItem(BROKEN); } catch { }
  location.reload();
});
$('#show-speed').addEventListener('click', () => { settings.speed = !settings.speed; showLooks(); saveSettings(); });
showLooks();
for (const name of ['volume', 'music', 'sensitivity']) {
  const slider = $(`#${name}`);
  slider.value = settings[name];
  slider.addEventListener('input', () => {
    settings[name] = Number(slider.value);
    saveSettings();
    sound.setVolume();
  });
}

addEventListener('keydown', (e) => {
  if (e.repeat || story.playing) return;
  if ((e.code === 'KeyQ' && shop.open) || (e.code === 'KeyE' && shop.open && page === 'cart') || (e.code === 'KeyB' && album.open) || (e.code === 'Tab' && satchel.open)) { e.preventDefault(); play(); }
  else if (['KeyE', 'Enter'].includes(e.code) && sheet.open && performance.now() - pausedAt > 400 && document.activeElement?.tagName !== 'BUTTON') $('#paper .primary').click();
  if (e.code === 'KeyT' && !album.open && !shop.open && !satchel.open && !sheet.open) toggleTuning();
  if (e.code !== 'Escape') return;
  if (asking) stay();
  else if (playing) pause();
  else if (started && !sheet.open && performance.now() - pausedAt > 250) play();
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !tuning.open && !outing.on) pause(); });
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); follows(0, true); } });

function choose(seed) {
  if (seed === game.seed || !choices(game).includes(seed)) return;
  stow(game, seed);
  game.seed = seed;
  if (!isFruit(seed)) game.plain = seed;
  holding = 'plant';
  sound.click();
}
const SLOTS = 6;
const GRIPS = ['pull', 'water'];
const TOOL = ['glove', 'pour'];
const seedName = (i) => (owned(game, i) === Infinity ? 'free' : `${owned(game, i)} left`);
const picture = (image, id) => { const src = pictureURL[id]; if (image.dataset.of !== id) { image.dataset.of = id; image.src = src; image.alt = ''; } };
function takeSlot(k) {
  if (k < GRIPS.length) { if (holding !== GRIPS[k]) { holding = GRIPS[k]; sound.click(); } return; }
  const seed = game.belt[k - GRIPS.length];
  if (typeof seed !== 'number') return;
  if (seed !== game.seed) choose(seed); else if (holding !== 'plant') { holding = 'plant'; sound.click(); }
}
const slotButton = (key, press) => {
  const slot = document.createElement('button');
  slot.append(Object.assign(document.createElement('kbd'), { textContent: key }), new Image(), document.createElement('small'));
  slot.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
  return slot;
};
$('#tools').append(...GRIPS.map((_, k) => slotButton(k + 1, () => takeSlot(k))));
$('#seeds').append(...Array.from({ length: HAND }, (_, k) => slotButton(k + 1 + GRIPS.length, () => takeSlot(k + GRIPS.length))));
$('#pack').append(slotButton('Tab', openBag));
function drawSlots() {
  tidy(game);
  $('#hud').classList.toggle('thumb', input.device === 'touch');
  $('#bar').hidden = Boolean(flight || pets.ridden) || !game.woke;
  const write = (slot, text) => { if (slot.lastChild.textContent !== text) slot.lastChild.textContent = text; };
  [...$('#tools').children].forEach((slot, k) => {
    const n = game.tools[TOOL[k]];
    picture(slot.children[1], n || !k ? `${TOOL[k]}${n || 1}` : 'can');
    slot.classList.toggle('bare', !n && !k);
    slot.classList.toggle('now', holding === GRIPS[k]);
    write(slot, '\u2022'.repeat(n));
  });
  [...$('#seeds').children].forEach((slot, k) => {
    const crop = game.belt[k];
    const none = typeof crop !== 'number';
    slot.classList.toggle('empty', none);
    slot.classList.toggle('fruit', !none && isFruit(crop));
    slot.classList.toggle('now', !none && crop === game.seed && holding === 'plant');
    slot.classList.toggle('chosen', !none && crop === game.seed && holding !== 'plant');
    write(slot, none ? '' : crop ? String(owned(game, crop)) : '');
    if (!none) picture(slot.children[1], CROPS[crop].id);
  });
  const [pack] = $('#pack').children;
  picture(pack.children[1], 'carry');
  write(pack, `${basket.length + coming + Number(Boolean(prize))}/${holds()}`);
  pack.classList.toggle('full', space() < 1);
  pack.hidden = !game.picked;
}

const waymark = board(['LONG', 190, 180], ['FIELDS', 190, 340]);
waymark.position.set(OUT.x, height(OUT.x, OUT.z) - 0.1, OUT.z);
waymark.rotation.y = -2.1;
waymark.scale.setScalar(1.15);
scene.add(waymark);
const marker = mesh(new THREE.ConeGeometry(0.32, 0.7, 20).rotateX(Math.PI).toNonIndexed());
marker.geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: marker.geometry.attributes.position.count }, () => [1, 0.66, 0.16]).flat(), 3));
marker.castShadow = false;
scene.add(marker);
const plan = sculpture(art.plan);
const price = { canvas: Object.assign(document.createElement('canvas'), { width: 256, height: 160 }), shown: '' };
price.canvas.getContext('2d');
price.map = new THREE.CanvasTexture(price.canvas);
price.map.colorSpace = THREE.SRGBColorSpace;
price.board = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.2625), new THREE.MeshLambertMaterial({ map: price.map, transparent: true }));
price.board.position.set(0, 0.42, 0.763);
plan.add(price.board);
scene.add(plan);
let planned = 0;
function showNext(dt) {
  const { next } = garden;
  plan.visible = next >= 0 && game.earned > 0;
  if (!plan.visible) return;
  if (plan.at !== next) { plan.at = next; planned = 0; }
  planned = Math.min(1, planned + dt * 2.5);
  const spring = 1 - Math.exp(-5 * planned) * Math.cos(planned * 9);
  plan.position.set(plotX(next), plotY(next) + 0, plotZ(next));
  plan.scale.set(1, Math.max(0.01, spring), 1);
  const [text, can] = [`$${bedPrice(game)}`, game.money >= bedPrice(game)];
  if (price.shown === text + can) return;
  price.shown = text + can;
  const g = price.canvas.getContext('2d');
  g.clearRect(0, 0, 256, 160);
  g.font = '900 104px "Fraunces Variable", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = can ? '#2f6b1f' : '#5a3a26';
  g.fillText(text, 128, 86);
  price.map.needsUpdate = true;
}

const PLACES = { field: [FIELDS[0][0], 2.6, FIELDS[0][1]], truck: [TRUCK.x, 3, TRUCK.z], stand: [STAND.x, 4, STAND.z], hill: [HILL.x, hillTop + 3.6, HILL.z], mail: [MAILBOX.x, 2.4, MAILBOX.z], tree: [TREE.x, 1.5, TREE.z], cart: [CART.x, 3.4, CART.z], out: [OUT.x, height(OUT.x, OUT.z) + 4, OUT.z] };

for (const [i, [x, z]] of LANDS.entries()) PLACES[`farm${i}`] = [x, height(x, z) + 2.6, z];
const NAMES = { ...Object.fromEntries(FARMS.map(({ name }, i) => [`farm${i}`, `${name}'s farm`])), field: 'The field', truck: 'The truck', stand: 'Your stand', hill: 'The hill', mail: 'The mailbox', tree: 'The seed bed', cart: 'The seed store', out: 'The long fields' };
const needle = { turn: 0, speed: 0, shown: '' };
const ahead = new THREE.Vector3();
function showCompass(dt, place, name) {
  const root = $('#compass');
  root.hidden = !place;
  if (!place) return;
  const [dx, dz] = [place[0] - player.position.x, place[2] - player.position.z];
  const far = Math.hypot(dx, dz);
  camera.getWorldDirection(ahead);
  const aim = Math.atan2(dz * ahead.x - dx * ahead.z, dx * ahead.x + dz * ahead.z);
  const off = Math.atan2(Math.sin(aim - needle.turn), Math.cos(aim - needle.turn));
  const step = Math.min(dt, 0.05);
  needle.speed += (off * 70 - needle.speed * 9) * step;
  needle.turn += needle.speed * step;
  root.firstChild.style.transform = `rotate(${needle.turn}rad)`;
  const steps = Math.round(far / 0.8);
  const text = far < 3.5 ? 'You are here' : `${name}, ${steps > 30 ? Math.round(steps / 5) * 5 : steps} steps`;
  if (needle.shown !== text) root.lastChild.textContent = needle.shown = text;
}

const toStand = () => game.stand && basket.some((item) => stock[item.crop].length < ROOM);
function spotInField(at) {
  const { next } = garden;
  if (at === 'next' && next >= 0 && game.money >= bedPrice(game)) return next;
  if (basket.length && space() < 1) return toStand() ? 'stand' : 'truck';
  const open = BEDS.slice(0, game.beds);
  const find = (test) => open.find((i) => test(garden.plots[i], garden.state(i)));
  return find((_, state) => state === RIPE) ?? (at === 'next' && basket.length ? 'truck' : undefined) ?? find((_, state) => state === EMPTY) ?? find((plot) => watering() && !plot.wet) ?? open[0];
}
function pictureOf({ kind, index }) {
  const at = garden.plots[index]?.crop;
  return { plant: CROPS[game.seed].id, seed: 'sprout', water: 'can', pick: at >= 0 ? CROPS[at].id : null, dig: 'trowel', sell: 'basket', serve: 'coin', fix: 'stand', bill: 'letter', pay: 'coin', chat: FOLK[index]?.id, pat: index?.who, nest: EGGS[0].id, kitchen: `dish-${DISHES[0].id}`, workshop: `barn${Math.max(1, game.barn)}`, cart: 'sow3', mail: 'letter', gift: index === 'welcome' ? 'crate' : 'gift', climb: 'tractor', ride: 'horse', dismount: 'horse', balloon: 'burner' }[kind];
}
function prompt(text, job) {
  const tag = $('#prompt');
  const id = text && job ? pictureOf(job) : null;
  const now = `${text}|${id}`;
  if (tag.dataset.now === now) return;
  tag.dataset.now = now;
  tag.hidden = !text;
  const [, how = '', key = '', words = text] = text.match(/^(Hold |Tap )?(E|A|Use): (.*)$/) ?? [];
  const [small, cap, image, span] = tag.children;
  small.textContent = how.trim();
  cap.textContent = key;
  image.hidden = !pictureURL[id];
  if (pictureURL[id]) image.src = pictureURL[id];
  span.textContent = words[0]?.toUpperCase() + words.slice(1);
}
const job = { text: '', since: 0, state: 'up' };
function mission(next) {
  const sign = $('#goal');
  const now = performance.now();
  const show = (state) => { job.state = state; job.since = now; sign.classList.remove('done', 'fresh', 'up'); void sign.offsetWidth; sign.classList.add(state); };
  const waiting = now - job.since;
  if (next.text !== job.text && job.state !== 'done') {
    if (job.text && !flight) { show('done'); sound.stamp?.(); } else job.state = 'done';
    job.text = next.text;
  }
  if (job.state === 'done') {
    if (waiting < 950 && sign.classList.contains('done')) return false;
    if (sign.querySelector('span').textContent !== next.text) sign.querySelector('span').textContent = next.text;
    const id = next.picture ?? { bed: 'carrot', truck: 'basket', next: 'trowel', stand: 'stand', mail: 'letter', cart: 'sow3', hill: 'burner', tree: 'sprout', out: 'tractor' }[next.at] ?? (next.money ? 'coin' : 'letter');
    sign.querySelector('img').src = pictureURL[id] ?? pictureURL.carrot;
    sign.querySelector('small').textContent = chapter(game);
    sign.classList.toggle('quiet', Boolean(next.quiet));
    sign.querySelector('p').textContent = next.how ?? '';
    show(next.quiet ? 'up' : 'fresh');
  } else if (job.state === 'fresh' && waiting > 2400 + (next.text.length + (next.how ?? '').length) * 26) show('up');
  return true;
}
const vine = Array.from({ length: 11 }, (_, i) => {
  const leaf = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  leaf.setAttribute('d', 'M0 0C1.2-2.6 3.8-3.2 5.6-2.2C4.8.2 2.4 1.4 0 0Z');
  const turn = ((i + 0.6) / 11) * 360;
  const side = i % 2 ? 62 : -148;
  leaf.setAttribute('transform', `rotate(${turn} 18 18) translate(32 18) rotate(${side})`);
  $('#ring').append(leaf);
  return leaf;
});
$('#known img').src = pictureURL.friend;

function hud(dt) {
  shownMoney += (game.money - shownMoney) * Math.min(1, dt * 10);
  if (Math.abs(shownMoney - game.money) < 1) shownMoney = game.money;
  seen.grown = game.picked ? 1 : garden.plots.reduce((most, plot) => (plot.crop < 0 ? most : Math.max(most, plot.age)), 0);
  seen.sown = garden.plots.reduce((sum, plot) => sum + Number(plot.crop >= 0), 0);
  if (game.lands.some((land, i) => land.met && !land.gave && i < game.debt.won)) { seen.held = {}; for (const { crop } of pantry()) seen.held[crop] = (seen.held[crop] ?? 0) + 1; }
  const next = goal(game, seen, input.device);
  const inField = next.at === 'bed' || next.at === 'next' ? spotInField(next.at) : null;
  const place = typeof inField === 'string' ? PLACES[inField] : inField !== null ? [plotX(inField), plotY(inField) + 1.35, plotZ(inField)] : next.at ? PLACES[next.at] : unread() >= 0 || (account.member && gifts.parcel.visible) ? [MAILBOX.x, 2.4, MAILBOX.z] : null;
  marker.visible = !flight && Boolean(place) && Math.hypot(place[0] - player.position.x, place[2] - player.position.z) > (typeof inField === 'number' ? 0 : 3);
  if (place) marker.position.set(place[0], place[1] + Math.sin(performance.now() / 260) * 0.18, place[2]);
  marker.rotation.y += dt * 2;
  if (place) marker.scale.setScalar(smooth(0, 9, marker.position.distanceTo(camera.position)) * 0.75 + 0.25);
  const home = game.stand ? 'stand' : 'truck';
  const [to, name] = next.at ? [place, typeof inField === 'string' ? NAMES[inField] : inField !== null ? 'The field' : NAMES[next.at]] : next.money && !next.ready ? [PLACES[home], NAMES[home]] : next.buy || !place ? [null] : [place, NAMES.mail];
  showCompass(dt, flight ? null : to, name);
  hudWait -= dt;
  if (hudWait > 0) return;
  hudWait = 0.06;
  const money = `$${number(shownMoney)}`;
  $('#money').hidden = !game.earned;
  if ($('#money b').textContent !== money) $('#money b').textContent = money;
  $('#day').hidden = !game.stand;
  const night = isNight(game);
  $('#day').classList.toggle('night', night);
  const today = night ? `Night ${dayOf(game)}` : `Day ${dayOf(game)}`;
  if ($('#day span').textContent !== today) $('#day span').textContent = today;
  if (!farm.on && stockUp(game)) { cart.draw(); learn('cart'); }
  $('#known').hidden = !game.stand;
  $('#known span').textContent = `${game.known} of ${VALLEY} neighbors know you`;
  $('#goal').hidden = Boolean(flight);
  if (mission(next)) {
    $('#goal').classList.toggle('can', Boolean(next.ready));
    $('#goal em').textContent = next.ready ? next.ready : next.money || next.dollars ? `$${short(Math.min(next.have, next.of))} of $${short(next.of)}` : next.of > 1 ? `${next.have} of ${next.of}` : '';
    $('#goal i').style.width = `${Math.min(100, Math.max(0, next.have) / next.of * 100)}%`;
    $('#goal div').hidden = Boolean(next.ready) || (next.of <= 1 && !next.bar);
  }
  drawSlots();
  const tip = flight || !game.stand ? null : advise(game);
  const shopping = turnedUp(game, 'tools');
  $('#can').hidden = !tip || tip.price > game.money || next.money || !shopping;
  $('#touch .shop').hidden = !shopping;
  const owing = called(game) && !freed(game);
  $('#debt').hidden = !owing;
  if (owing) {
    $('#debt i').style.width = `${progress(game.money) * 100}%`;
    $('#debt').classList.toggle('ready', game.money >= BILL);
  }
  $('#wish').hidden = !game.wish;
  if (game.wish) {
    const text = `${nameOf(game.wish.who)}: ${wishText(game.wish)}, ${game.wish.have} of ${game.wish.of}`;
    if ($('#wish span').textContent !== text) { $('#wish span').textContent = text; $('#wish img').src = pictureURL[CROPS[game.wish.crop].id]; }
  }
  $('#run').hidden = run.time <= 0 || run.count < 3 || Boolean(flight);
  $('#run b').textContent = `${run.count} in a row`;
  $('#run span').textContent = `+${Math.round(Math.min(RUN.most, (run.count - 1) * RUN.each) * 100)}% on each`;
  $('#can kbd').textContent = { keyboard: 'Q', pad: 'Y', touch: '' }[input.device];
  if (tip) $('#can span').textContent = tip.page === 'seeds' ? `At the seed store: ${tip.name}, $${short(tip.price)}` : `Buy next: ${tip.name}, $${short(tip.price)}`;
  $('#can kbd').hidden = tip?.page === 'seeds' || input.device === 'touch';
  $('#hud').classList.toggle('flying', Boolean(flight || shot));
  $('#hud').classList.toggle('told', Boolean(teller) && teller.person.position.distanceTo(player.position) < 5);
  if (flight && !flight.over && flight.time > 7) { prompt(''); return; }
  prompt(input.device === 'keyboard' && !document.pointerLockElement && !input.freeLook && !tuning.open ? 'Click to look around' : aimed?.text ?? '', document.pointerLockElement || input.device !== 'keyboard' || input.freeLook || tuning.open ? aimed : null);
  const ring = $('#ring');
  const far = task ? Math.min(1, task.time / task.span) : 0;
  ring.classList.toggle('on', far > 0);
  ring.children[2].style.strokeDashoffset = 100 - far * 100;
  vine.forEach((leaf, i) => leaf.classList.toggle('out', far > (i + 0.6) / vine.length));
  $('#crosshair').classList.toggle('on', Boolean(aimed && aimed.kind !== 'none' && !tractor.riding));
}

const smoothness = new Pace((step) => {
  const { sun } = world;
  renderer.setPixelRatio(Math.min(devicePixelRatio, step.pixels));
  if (sun.shadow.mapSize.x !== step.shadow) {
    sun.shadow.mapSize.setScalar(step.shadow);
    if (gpu) freshShadows();
    else {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
  }
  world.detail(step.grass);
  garden.near = step.near;
  fur.reach = step.near / 9;
  resize();
}, { low: 4, medium: 3 }[quality()] ?? 1, () => {
  if (gpu && settings.engine === 'auto') { settings.engine = 'webgl'; saveSettings(); }
});
renderer.shadowMap.enabled = world.sun.castShadow = true;
renderer.shadowMap.autoUpdate = false;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

let frames = 0;
function draw() {
  if (outing.on) { outing.draw(); return; }
  if (story.playing) { freshShadows(); paintWake(renderer, story.wake); renderer.render(story.scene, story.camera); return; }
  wake.vale = world.free.value;
  paintWake(renderer);
  if (frames++ % smoothness.now.every === 0) freshShadows();
  renderer.render(scene, camera);
}

const leaves = new THREE.Vector3();
const hadLeaves = new THREE.Vector3();
let stretched = 0;
let lift = 0;
function reach(dt, show, g) {
  const { pull } = tools;
  pull.visible = show && holding === 'pull';
  if (prize) {
    prize.left -= dt;
    if (prize.left <= 0) bank();
  }
  lift += ((prize ? 1 : 0) - lift) * Math.min(1, dt * (prize ? 17 : 9));
  const pulling = ['pick', 'weed'].includes(task?.kind) ? task : null;
  const tug = pulling ? Math.min(1, pulling.time / pulling.span) : 0;
  const shiver = Math.sin(performance.now() / 26) * Math.sin(performance.now() / 110) * tug * 0.016;
  stretched += ((pulling ? 1 : 0) - stretched) * Math.min(1, dt * (pulling ? 13 : 8));
  const low = Math.max(stretched, g);
  pull.position.set(0.36 - lift * 0.12, -0.52 + lift * 0.40, -0.66 - lift * 0.06);
  if (low > 0) {
    if (pulling?.kind === 'weed') { const [x, z] = clumpAt(pulling.index); leaves.set(x, height(x, z) + 0.45 + tug * tug * 0.28, z); } else if (pulling) leaves.set(plotX(pulling.index), plotY(pulling.index) + 0.40 + tug * tug * 0.24, plotZ(pulling.index)); else leaves.copy(hadLeaves);
    hadLeaves.copy(leaves);
    camera.updateMatrixWorld();
    camera.worldToLocal(leaves).setLength(Math.min(1.15, leaves.length()));
    pull.position.lerp(leaves, low * (1 - lift));
  }
  pull.position.y += shiver;
  pull.scale.setScalar(1 + 0.15 * low * (1 - lift));
  pull.rotation.set(lift * 0.1, 0.1 + lift * 0.25, 0.1 - lift * 0.22 + shiver * 2);
  pull.prize.forEach((m, crop) => {
    const mine = prize?.item.crop === crop;
    if (mine) {
      const swell = (1 + (prize.item.size - 1) * 0.6) * (1 + 0.4 * (prize.item.grown ?? 0)) * (1 + 0.16 * Math.max(0, Math.sin((ADMIRE - prize.left) * 14)) * (prize.left / ADMIRE));
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, (ADMIRE - prize.left) * 2.2, 0);
      dummy.scale.setScalar(swell);
      dummy.updateMatrix();
      m.setMatrixAt(0, dummy.matrix);
      m.setLuck(0, looks(prize.item));
    }
    m.done(Number(mine));
  });
}

const aimAt = new THREE.Vector3();
const from = new THREE.Vector3();
const slant = new THREE.Vector3(0.30, 0.24, 0.16);
const UP = new THREE.Vector3(0, 1, 0);
const tilt = new THREE.Quaternion();
const twist = new THREE.Quaternion();
const elbow = new THREE.Vector3();
const across = new THREE.Vector3();
const basis = new THREE.Matrix4();
let busy = 0;
function toBed(tool, index, { along, off = 0.17, high = 0.1, back = 0, turn = 0 }) {
  camera.updateMatrixWorld();
  camera.worldToLocal(aimAt.set(plotX(index), plotY(index) + high, plotZ(index)));
  aimAt.x += off;
  aimAt.setLength(Math.min(1.22, aimAt.length()));
  from.copy(aimAt).add(slant);
  const line = from.sub(aimAt).negate().normalize();
  aimAt.addScaledVector(line, -along - back);
  tool.position.lerp(aimAt, busy);
  const out = elbow.set(0.1, -1, 0.6).addScaledVector(line, -elbow.dot(line)).normalize();
  tilt.setFromRotationMatrix(basis.makeBasis(across.crossVectors(line, out), line, out)).multiply(twist.setFromAxisAngle(UP, turn * 0.35 - 0.55));
  tool.quaternion.slerp(tilt, busy);
}

let lastBed = 0;
function poseHands(dt) {
  gesture = Math.max(0, gesture - dt * 4.2);
  const g = Math.sin(gesture * Math.PI);
  const sway = Math.sin(performance.now() / 700) * 0.006;
  const show = started && !heaven.playing && !flight && !shot && !tractor.riding && !pets.ridden;
  const p = task ? Math.min(1, task.time / task.span) : 0;
  const atBed = task && ['plant', 'water', 'dig'].includes(task.kind);
  if (atBed) lastBed = task.index;
  busy += ((atBed ? 1 : 0) - busy) * Math.min(1, dt * (atBed ? 12 : 7));
  tools.wear(skill(game, 'pick') > 1 ? 2 : skill(game, 'pick'));
  tools.seed.visible = show && !game.woke;
  const push = task?.kind === 'seed' ? smooth(0, 0.7, p) : 0;
  tools.seed.position.set(0.3 - push * 0.16, -0.3 + sway * 2 - push * 0.14, -0.72 - push * 0.2);
  const planting = Math.min(2, skill(game, 'plant'));
  tools.plant.forEach((tool, i) => {
    tool.visible = show && game.woke && holding === 'plant' && i === planting;
    if (!tool.visible) return;
    tool.position.set(0.36 - g * 0.12, -0.33 + sway - g * 0.1, -0.68 - g * 0.16);
    tool.rotation.set(-0.5 - g * 1.25, 0.25, 0.22);
    if (busy < 0.01) return;
    const along = [0.34, 0.31, 0.36][i];
    let back = 0.05;
    let turn = 0;
    if (task?.kind === 'dig') { const k = (p * 4) % 1; back = 0.17 * (1 - smooth(0, 0.3, k)) + 0.1 * smooth(0.55, 1, k); turn = 0.7 * smooth(0.3, 0.8, k); }
    else if (task && i) back = p < 0.45 ? 0.16 - 0.19 * smooth(0.08, 0.35, p) : p < 0.62 ? 0.16 * smooth(0.45, 0.6, p) : 0.05 + 0.1 * Math.abs(Math.cos((p - 0.62) * 25));
    else if (task) {
      if (p < 0.44) { const k = (p / 0.22) % 1; back = 0.15 * (1 - smooth(0, 0.35, k)) + 0.12 * smooth(0.6, 1, k); turn = 0.6 * smooth(0.35, 0.9, k); }
      else if (p < 0.62) { back = 0.18; turn = 0.6; }
      else { back = 0.04 + 0.11 * Math.abs(Math.cos((p - 0.62) * 25)); turn = 0.25; }
    }
    toBed(tool, lastBed, { along, back, turn, off: p > 0.62 && task?.kind === 'plant' ? 0.05 : 0.15 });
  });
  const pouring = Math.min(1, skill(game, 'water'));
  tools.water.forEach((tool, i) => {
    tool.visible = show && holding === 'water' && i === pouring;
    if (!tool.visible) return;
    const drift = Math.sin(performance.now() / 260) * busy;
    tool.position.set((i ? 0.34 : 0.38) - busy * (i ? 0.1 : -0.06) + drift * 0.025, (i ? -0.32 : -0.6) + sway + busy * (i ? 0.03 : 0.13), -0.72 - busy * 0.12 - (i ? 0 : 0.08));
    tool.rotation.set(i ? 0.1 - busy * 0.25 : 0.05 - busy * 0.42, 0.14 + busy * (i ? 0.35 : 0.75) + drift * 0.09, busy * (i ? 0 : 0.16) + drift * 0.03);
    if (!i) tool.children[1].rotation.set(-0.6 + busy * 0.55, -busy * 0.5, 0);
    if (task?.kind !== 'water' || p < 0.06) return;
    tool.updateWorldMatrix(true, false);
    const rose = spot.set(0, i ? 0.236 : 0.215, i ? -0.185 : -0.465).applyMatrix4(tool.matrixWorld);
    const wide = width(game, 'water') ? 1.5 : 0.45;
    const beds = Math.ceil(dt * 200);
    for (let k = 0; k < beds; k++) {
      const fly = 0.36;
      drops.pour(rose, plotX(task.index) + (Math.random() - 0.5) * wide * 2, plotY(task.index) + 0.12, plotZ(task.index) + (Math.random() - 0.5) * wide * 2, fly);
    }
  });
  reach(dt, show, g);
  const tip = task?.kind === 'sell' ? smooth(0, 0.9, p) : 0;
  tools.basket.visible = show && game.woke;
  bump = Math.max(0, bump - dt * 4.5);
  tools.basket.scale.setScalar(1 + game.supplies.carry * 0.04);
  tools.basket.position.set(-0.55 + tip * 0.13, -0.57 - sway + g * 0.03 - Math.sin(bump * Math.PI) * 0.045 + tip * 0.10, -0.98 - tip * 0.05);
  tools.basket.rotation.set(0.3 + Math.sin(p * 40) * tip * 0.03, 0.45, 0.03 - tip * 0.16);
}

const grew = {
  ripe(i) {
    if (game.beds > 6 || game.stand) return;
    bits.burst(plotX(i), plotY(i) + 0.5, plotZ(i), 12, { color: colors.spark, size: 0.045, speed: 2.6, lift: 1.7, float: 0.4 });
    sound.ripe();
    float('Ready!', new THREE.Vector3(plotX(i), plotY(i) + 1.1, plotZ(i)), 'gold');
  },
  lucky(i, plot) {
    bits.burst(plotX(i), plotY(i) + 1, plotZ(i), 16, { color: plot.luck === 2 ? colors.bow : colors.gold, size: 0.05, speed: 3.4, lift: 1.5, float: 0.55, span: 1.1 });
    if (near({ x: plotX(i), z: plotZ(i) }, 25)) sound.lucky(0);
    seen.gold = 1;
    learn('gold');
  },
  marked(i, plot) {
    bits.burst(plotX(i), plotY(i) + 0.9, plotZ(i), 5, { color: colors.water, size: 0.035, speed: 2, lift: 1, float: 0.4 });
    if (plot.marks & MARKS.frozen.bit) { announce(i); if (near({ x: plotX(i), z: plotZ(i) }, 25)) sound.ice(); }
  },
  full(i) {
    bits.burst(plotX(i), plotY(i) + 0.6, plotZ(i), 4, { color: colors.leaf, size: 0.04, speed: 2.4, lift: 1.4, float: 0.4 });
  },
  giant(i) {
    const [x, z] = garden.center(i);
    bits.burst(x, 1, z, 34, { color: colors.gold, size: 0.07, speed: 5, lift: 1.7, float: 0.5, span: 1.4, spread: 1.2 });
    if (near({ x, z }, 40)) sound.giant();
  },
};
function clump() { garden.clumps = neighbors.all.flatMap((p) => (game.lands[p.land].open ? [] : neighbors.left(p.land).map((n) => [n, neighbors.tugs[n]]))); }
function simulateShared(dt) {
  magic(dt);
  cart.update(dt, player.position);
  if (!outing.on) nextView();
  sprinklers.update(dt, player.position, garden.raining);
  tractor.update(dt);
  growing(dt);
  world.turning += (Number(game.woke && sprout > 3) - world.turning) * Math.min(1, dt);
  world.valley.update(dt, game.debt.won, world.frustum);
  waymark.visible = game.machines.tractor > 0;
  world.barn.update(dt);
  listen(dt);
  pets.show(dt, player.position);
  clump();
  changeWeather(dt);
  kitchen.update(dt);
  if (!outing.on) noise.update(dt, { x: player.position.x, z: player.position.z, yaw: player.yaw }, cast.workers, cast.robots, kitchen.drone.carries ? kitchen.drone.position : null);
  folk.sync();
  folk.update(dt, player.position);
  chatter(dt);
  game.time += dt;
  if (game.stand) game.clock += dt;
}
const beside = () => player.position;
function simulate(dt) {
  if (farm.on) { simulateShared(dt); return; }
  garden.grow(dt * pace(game), grew);
  outing.acres.grow(dt);
  magic(dt);
  wishing(dt);
  crowds(dt);
  cart.update(dt, player.position);
  sprinklers.update(dt, player.position, garden.raining);
  tractor.update(dt);
  visitors.update(dt, game.stand);
  if (!outing.on) awaken();
  growing(dt);
  world.turning += (Number(game.woke && sprout > 3) - world.turning) * Math.min(1, dt);
  world.valley.update(dt, game.debt.won, world.frustum);
  waymark.visible = game.machines.tractor > 0;
  crowed -= dt;
  team.update(crowed > 0 ? dt * 2 : dt);
  listen(dt);
  neighbors.update(dt, beside, task?.kind === 'weed' ? [task.index] : []);
  clump();
  robots.update(dt, beside);
  cooking(dt);
  pets.update(dt, beside);
  if (!outing.on) noise.update(dt, { x: player.position.x, z: player.position.z, yaw: player.yaw }, team.workers, robots.all, kitchen.drone.carries ? kitchen.drone.position : null);
  folk.sync();
  folk.update(dt, player.position);
  chatter(dt);
  world.barn.update(dt);
  changeWeather(dt);
  if (!game.flown) game.time += dt;
  if (game.stand && !flight) game.clock += dt;
}

function watch(dt) {
  shot.time += dt;
  if (shot.barn) { build(dt); return; }
  if (shot.paid) { paid(dt); return; }
  if (shot.gift) { unpack(); return; }
  const farm = FARMS[shot.farm];
  const a = Math.atan2(-farm.x, 4 - farm.z) + 0.35 - shot.time * 0.045;
  const r = 27 - shot.time * 0.6;
  const base = height(farm.x, farm.z);
  camera.position.set(farm.x + Math.sin(a) * r, base + 18 - shot.time * 0.5, farm.z + Math.cos(a) * r);
  camera.lookAt(farm.x, base + 1, farm.z - 3);
  aimed = null;
  if (shot.time > 7 || (shot.time > 1.5 && input.pressed('use'))) { shot = null; wait = 0.4; $('#sky').classList.remove('on'); }
}

function build(dt) {
  const before = shot.time - dt;
  const t = shot.time;
  const a = 0.32 - t * 0.05;
  const r = shot.barn > 1 ? 13.5 : 9.5 - t * 0.2;
  fromBarn((shot.barn > 1 ? 3 : 0) + Math.sin(a) * r, 2.6, 4 + Math.cos(a) * r, camera.position);
  camera.lookAt(fromBarn(shot.barn > 1 ? 3 : 0, 2.3, 4, spot));
  aimed = null;
  if (t < 1.6 && Math.floor(t * 9) !== Math.floor(before * 9)) {
    for (let i = 0; i < 4; i++) { fromBarn((Math.random() - 0.5) * (shot.barn > 1 ? 14 : 8) + (shot.barn > 1 ? 3 : 0), Math.random() * 3.5, 5.2 + Math.random(), spot); puffs.burst(spot.x, spot.y, spot.z, 2, { color: colors.dust, size: 1.1, speed: 2.4, lift: 0.7, float: 0.93, span: 1.5 }); }
    sound.tug();
  }
  if (before < 1.2 && t >= 1.2) {
    world.barn.show(game.barn);
    if (!farm.on) robots.sync();
    fromBarn(0, 4, 5.4, spot);
    bits.burst(spot.x, spot.y, spot.z, 40, { color: colors.gold, size: 0.08, speed: 6, lift: 1.4, float: 0.4, span: 1.6, spread: 2 });
    sound.home();
    say(shot.barn > 1 ? 'Grandpa would not believe it.' : 'Built from an old milk churn. Meet Rusty.');
  }
  if (t > (shot.barn > 1 ? 5.5 : 7.5) || (t > 2 && input.pressed('use'))) {
    shot = null;
    wait = 0.4;
    $('#sky').classList.remove('on');
    save();
  }
}

function tick(dt) {
  input.poll(dt);
  follows(dt);
  if (!farm.on) follow(game, started, playing);
  presents(dt);
  if (story.playing) {
    if (input.pressed('pad0')) { if ($('#bill').hidden) story.go(); else sign(); }
    if (input.pressed('pad9') || input.pressed('pad1')) endStory();
    story.update(dt);
    if (story.last) $('#turn-page').textContent = { keyboard: 'Click to start', pad: 'A to start', touch: 'Tap to start' }[input.device];
    if (story.since > 2.4 && !story.crash) $('#turn-page').classList.add('on'); else $('#turn-page').classList.remove('on');
    sound.update(dt);
    sound.hush(Boolean(story.crash));
    noise.quiet();
    music.update(dt, sound);
    input.endFrame();
    return;
  }
  if (outing.on && !playing) outing.rest();
  if (heaven.playing || left) {
    noise.quiet();
    if (heaven.playing) above(dt);
    sound.update(dt);
    sound.hush(true);
    music.update(dt, sound);
    input.endFrame();
    return;
  }
  const open = [menu, shop, sheet, album, satchel, outing.map, outing.store].find((screen) => screen.open);
  if (open) {
    noise.quiet();
    if (started && open !== sheet && (input.pressed('pad9') || input.pressed('pad1') || (open === shop && input.pressed('pad3')) || (open === album && input.pressed('pad8')))) play();
    else open.update(input);
    showKeys($('#menu .controls'), CONTROLS[input.device]);
  } else if (outing.on) {
    if (input.pressed('pause')) pause();
  } else {
    if (input.pressed('pause')) pause();
    if (input.pressed('shop')) openShop();
    if (input.pressed('book')) openBook();
    if (input.pressed('bag')) openBag();
  }

  $('#touch').classList.toggle('away', outing.on);
  if (outing.on) {
    $('#touch').hidden = !playing || input.device !== 'touch';
    if (playing) {
      outing.update(dt);
      simulate(dt);
      fillStand(dt);
      sound.update(dt);
      music.update(dt, sound);
      sinceSave += dt;
      if (sinceSave > 15) { sinceSave = 0; save(); }
    }
    input.endFrame();
    return;
  }

  if (playing) {
    if (!shot) player.turn(input.look);
    if (!shot && !tractor.riding && input.pressed('jump')) player.jump();
    for (let i = 0; i < SLOTS; i++) if (input.pressed(`seed${i + 1}`)) takeSlot(i);
    const step = Number(input.pressed('next')) - Number(input.pressed('previous'));
    if (step) {
      const full = Array.from({ length: SLOTS }, (_, k) => k).filter((k) => k < GRIPS.length || typeof game.belt[k - GRIPS.length] === 'number');
      const now = full.indexOf(GRIPS.includes(holding) ? GRIPS.indexOf(holding) : GRIPS.length + game.belt.indexOf(game.seed));
      takeSlot(full[(now + step + full.length) % full.length]);
    }
    if (flight) fly(dt);
    else if (boarded()) player.velocity.set(0, 0, 0);
    else if (tractor.riding && !shot) tractor.drive(dt, input, player);
    else if (!shot) {
      const steps = Math.ceil(dt * 40);
      for (let i = 0; i < steps; i++) player.step(dt / steps, input, supply(game, 'boots') * (pets.ridden ? 1.65 : 1));
    }
    carry(dt);
    if (tractor.riding) player.placeBehind(camera, 7.2, 1.7); else player.placeCamera(camera, dt);
    simulate(dt);
    if (shot) watch(dt);
    run.time -= dt;
    if (!flight && !shot) {
      fillStand(dt);
      if (near(HILL, 9)) seen.hill = true;
      if (ready(game) && inflated > 0.5 && near(HILL, 34) && !crowd.people.length) crowd.gather(game.known, farm.on ? cast.workers : team.workers);
    }
    crowd.update(dt, flight ? { x: HILL.x, z: HILL.z } : player.position, Boolean(flight));
    if (!shot) use(dt);
    if (playing) hud(dt);
    sound.update(dt);
    sound.hush(Boolean(shot?.paid));
    music.update(dt, sound);
    nextBird -= dt;
    if (nextBird < 0 && world.grey < 0.3) { nextBird = 9 + Math.random() * 16; sound.bird(); }
    sinceSave += dt;
    if (sinceSave > 15) { sinceSave = 0; save(); }
  } else if (!started) {
    titleTime += dt;
    const drift = Math.sin(titleTime * 0.09);
    camera.position.set(-3.5 + drift * 1.4, 3.6, 19);
    camera.lookAt(0.5 + drift * 0.6, 2.9, -14);
    camera.rotateY(0.17);
  }
  if (playing || !started) {
    const speeding = Math.max(0, Math.hypot(player.velocity.x, player.velocity.z) - 5.6) * 1.2;
    camera.fov += (tune.view + speeding - camera.fov) * Math.min(1, dt * 14);
    camera.updateProjectionMatrix();
    world.look(camera);
    const off = Number(Math.hypot(camera.position.x - STAND.x, camera.position.z - STAND.z) > 11);
    for (const pair of shelves) pair.forEach((m, i) => { m.visible = m.all > 0 && i === off; });
    const focus = shot?.gift ? spot.set((shot.time < 2.5 ? GIFTS.crate : GIFTS.scarecrow).x, 0, (shot.time < 2.5 ? GIFTS.crate : GIFTS.scarecrow).z) : shot?.barn ? fromBarn(0, 0, 6, spot) : shot?.paid ? spot.set(MAILBOX.x - 5, 0, MAILBOX.z - 8) : shot ? spot.set(FARMS[shot.farm].x, 0, FARMS[shot.farm].z) : started ? player.position : spot.set(0, 0, 2);
    const at = { x: focus.x, z: focus.z };
    camera.updateMatrixWorld();
    if (tractor.riding) eye.copy(player.position).setY(player.position.y + 1.2); else eye.set(-0.4, -0.45, -0.8).applyMatrix4(camera.matrixWorld);
    poseHands(dt);
    showBalloon(dt);
    garden.draw(dt, camera.position, world.frustum);
    for (let i = 0; i < FIELDS.length; i++) world.open.value[i] = smooth(0.2, 0.9, garden.shown - i);
    garden.landShown.forEach((far, i) => { world.open.value[FIELDS.length + i] = smooth(0.2, 0.9, far); });
    showNext(dt);
    garden.staked = plan.visible ? plan.at : -1;
    garden.dug.forEach((far, i) => { world.beds.value[i] = Math.max(far, i === garden.staked ? planned * 0.45 : 0); });
    bits.update(dt);
    puffs.update(dt);
    drops.update(dt);
    pickups.update(dt);
    world.update(dt, camera, at);
    nextSmoke -= dt;
    if (nextSmoke < 0) {
      nextSmoke = 0.25;
      puffs.burst(-12.2, 6.1, 15.2, 1, { color: colors.smoke, size: 0.34, speed: 1.3, lift: 2.4, float: 1.03, span: 3 });
    }
    if (tractor.riding && playing && Math.random() < dt * (3 + Math.abs(tractor.speed))) puffs.burst(...tractor.chimney(spot).toArray(), 1, { color: colors.smoke, size: 0.16, speed: 0.9, lift: 2.6, float: 1.03, span: 1.3 });
  }
  $('#touch').hidden = !playing || input.device !== 'touch';
  input.endFrame();
}

function save() {
  if (mine) remember();
  if (left || mine || lost) return;
  store.save({ game, seen, basket: prize ? [...basket, prize.item] : basket, stock, plots: garden.save(), player: flight ? null : { x: player.position.x, z: player.position.z, yaw: player.yaw } });
}
const saved = store.load();
if (saved) {
  const { supplies } = game;
  Object.assign(game, saved.game);
  game.supplies = { ...supplies, ...saved.game.supplies };
  game.lands = newGame().lands.map((land, i) => ({ ...land, ...saved.game.lands?.[i] }));
  if (!saved.game.tools && game.stand) game.tools = { glove: 1, sow: 1, pour: 1 };
  game.tools = { ...newGame().tools, ...game.tools };
  Object.assign(seen, saved.seen);
  if (!saved.game.told && game.stand) game.told = { letter: 1, book: 1, cart: 1, gold: 1, crowd: 1, wish: 1, folk: 1 };
  if (saved.game.guide === undefined) game.step = 0;
  basket.push(...saved.basket);
  saved.stock.forEach((list, i) => stock[i].push(...list));
  garden.load(saved.plots);
  if (saved.game.supplies?.carry === undefined) Object.assign(game.supplies, { carry: [1000, 50000, 1500000, 60000000].filter((sum) => game.earned >= sum).length });
  if (saved.game.clock === undefined) game.cart = newGame().cart;
  if (saved.game.beds === undefined) Object.assign(game, { beds: BEDS.length, step: 0 });
  garden.shown = game.fields;
  garden.landShown = game.lands.map((land) => Number(land.open));
  garden.dug.forEach((_, i) => { garden.dug[i] = Number(garden.opened(i)); });
  if (saved.game.woke === undefined) game.woke = game.read.length > 0;
  game.debt = newGame().debt;
  const back = carryOver(game, saved.game.debt);
  const wages = sendHome(game, saved.game.jobs);
  const slots = [0, 400, 29400, 509400, 6909400][saved.game.supplies?.belt ?? 0];
  game.money += slots;
  delete game.supplies.belt;
  if (!saved.game.packs) CROPS.slice(1, Math.min(BASIC, game.seeds)).forEach(({ id }) => { game.bag[id] = (game.bag[id] ?? 0) + 24; });
  game.packs = 1;
  if (wages) setTimeout(() => toast(`Planting is your job now. You got back the $${number(wages)} you paid the planters`, 'gold', 9), 2500);
  if (back) setTimeout(() => toast(`The bill is one single payment now. You got back the $${number(back)} you had paid`, 'gold', 12), 1500);
  else if (saved.game.debt && 'done' in saved.game.debt) game.debt = { ...game.debt, ...saved.game.debt };
  tree.settle(game);
  world.valley.settle(game.debt.won);
  tractor.park();
  cart.draw();
  if (saved.player) {
    player.position.set(saved.player.x, height(saved.player.x, saved.player.z), saved.player.z);
    player.yaw = saved.player.yaw;
  }
  garden.skip(Math.max(0, (Date.now() - saved.at) / 1000));
  outing.acres.mend();
  outing.acres.grow(Math.max(0, (Date.now() - saved.at) / 1000));
}
if (!Object.keys(game.book).length) for (const id of game.grown) game.book[id] = 1;
count(game);
shownMoney = game.money;
if (game.parts === PARTS.length) inflated = 1;
team.sync(true);
world.barn.show(game.barn);
porch.table.visible = Boolean(game.flown);
robots.sync(true);
folk.sync(true);
pets.sync();
neighbors.sync();
kitchen.draw();
showStand();
drawLoad();
smoothness.start();
retune();
warm(scene, () => { freshShadows(); renderer.render(scene, camera); });
draw();
showMenu();
account.look().then(showParty);
arrive();

let last = performance.now();
let running = true;
let shownSpeed = 0;
renderer.setAnimationLoop((now) => {
  const ms = Math.max(0, now - last);
  const dt = Math.min(0.1, ms / 1000) * (playing ? tune.speed : 1);
  last = now;
  if (!running) return;
  if (playing && !outing.on) smoothness.frame(ms); else smoothness.rest();
  tick(dt);
  draw();
  if (settings.speed && (shownSpeed += ms) > 500) {
    shownSpeed = 0;
    $('#speed').textContent = `${Math.round(smoothness.fps)} fps, ${Math.round(renderer.getPixelRatio() * 100) / 100}x`;
  }
});

if (import.meta.env.DEV) {
  window.__game = { account, gifts, presents, held: hold, together, friends, farm, leaveFarm, bringHome, get lost() { return lost; }, get paper() { return $('#paper h1').textContent; },
    game, seen, player, garden, input, renderer, camera, world, visitors, team, cast, crowd, folk, pets, speak, kitchen, cook, basket, stock, tick, play, letter, takeOff, land, story, tellStory, endStory, sign, tree, wake, paid, offers, pictures, scene, THREE,
    openBook, buy: shopFor, seen, goal: () => goal(game, seen, input.device), openShop, look, choose, drawStock, hasCrew, ready,
    get playing() { return playing; },
    get flight() { return flight; },
    worth, cart, tractor, sprinklers, climb, hop,
    get shot() { return shot; },
    weather,
    hold: () => { running = false; },
    get task() { return task; }, span, skill, alone, get aimed() { return aimed; }, get prize() { return prize; }, sound, music, turnedUp, bedPrice,
    draw: () => { if (story.playing) { draw(); return; } wake.vale = world.free.value; paintWake(renderer); freshShadows(); world.look(camera); for (const x of world.scatters) x.update(world.frustum, camera.position); garden.draw(0, camera.position, world.frustum); renderer.render(scene, camera); },
    outing, smoothness, Robot, robots, neighbors, heaven, ascend, pieceCount: PARTS.length, get inflated() { return inflated; }, render: draw,
  };
}
