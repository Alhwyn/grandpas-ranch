// Every crop, price and job. All game numbers live here.
import { FARMS } from './place.js';
import { tune } from './tuning.js';

// packet: to unlock. seed: each planting. pays: at the truck; the stand pays STAND times as much.
// time: seconds to grow. again: seconds until it bears once more, for plants that are picked TIMES times.
export const CROPS = [
  { id: 'carrot', name: 'Carrot', many: 'carrots', packet: 0, seed: 0, pays: 5, time: 46 },
  { id: 'strawberry', name: 'Strawberry', many: 'strawberries', packet: 60, seed: 12, pays: 11, time: 65, again: 34 },
  { id: 'corn', name: 'Corn', many: 'corn', packet: 500, seed: 14, pays: 42, time: 81 },
  { id: 'tomato', name: 'Tomato', many: 'tomatoes', packet: 11000, seed: 130, pays: 105, time: 96, again: 43 },
  { id: 'pumpkin', name: 'Pumpkin', many: 'pumpkins', packet: 140000, seed: 400, pays: 1150, time: 118 },
  { id: 'sunflower', name: 'Sunflower', many: 'sunflowers', packet: 1300000, seed: 1500, pays: 3600, time: 136 },
  { id: 'watermelon', name: 'Watermelon', many: 'watermelons', packet: 14000000, seed: 3500, pays: 9000, time: 158 },
  { id: 'cloudberry', name: 'Cloudberry', many: 'cloudberries', packet: 51000000, seed: 24000, pays: 15000, time: 186, again: 56 },
  // Fruit, sold by the seed at the seed cart, a few at a time. They cost nothing more to plant and bear `times` times.
  // from: how many kinds of seed you need before the cart brings it. rare: 0 to 4, see RARITY. price: of one seed. lots: least and most it brings.
  { id: 'blueberry', name: 'Blueberry', many: 'blueberries', rare: 0, from: 1, price: 60, lots: [4, 8], pays: 26, time: 87, again: 37, times: 8 },
  { id: 'lemon', name: 'Lemon', many: 'lemons', rare: 0, from: 2, price: 140, lots: [3, 6], pays: 48, time: 105, again: 43, times: 10 },
  { id: 'apple', name: 'Apple', many: 'apples', rare: 1, from: 3, price: 700, lots: [3, 6], pays: 150, time: 118, again: 46, times: 10 },
  { id: 'banana', name: 'Bananas', many: 'bananas', rare: 1, from: 4, price: 2200, lots: [2, 5], pays: 460, time: 130, again: 53, times: 10 },
  { id: 'pineapple', name: 'Pineapple', many: 'pineapples', rare: 1, from: 5, price: 9000, lots: [3, 6], pays: 2600, time: 140, again: 71, times: 6 },
  { id: 'grapes', name: 'Grapes', many: 'grapes', rare: 2, from: 5, price: 16000, lots: [2, 4], pays: 2700, time: 146, again: 46, times: 10 },
  { id: 'mango', name: 'Mango', many: 'mangoes', rare: 2, from: 6, price: 34000, lots: [3, 5], pays: 6500, time: 158, again: 50, times: 10 },
  { id: 'dragonfruit', name: 'Dragon fruit', many: 'dragon fruit', rare: 3, from: 7, price: 85000, lots: [2, 4], pays: 11000, time: 170, again: 56, times: 10 },
  { id: 'starfruit', name: 'Star fruit', many: 'star fruit', rare: 4, from: 8, price: 220000, lots: [2, 4], pays: 24000, time: 194, again: 62, times: 10 },
  { id: 'raspberry', name: 'Raspberry', many: 'raspberries', rare: 1, from: 3, price: 400, lots: [3, 6], pays: 95, time: 93, again: 34, times: 9 },
  { id: 'orange', name: 'Orange', many: 'oranges', rare: 0, from: 3, price: 500, lots: [3, 6], pays: 120, time: 112, again: 46, times: 10 },
  { id: 'pear', name: 'Pear', many: 'pears', rare: 0, from: 4, price: 1600, lots: [3, 6], pays: 330, time: 121, again: 46, times: 10 },
  { id: 'cherry', name: 'Cherries', many: 'cherries', rare: 1, from: 4, price: 2600, lots: [2, 5], pays: 490, time: 124, again: 46, times: 10 },
  { id: 'peach', name: 'Peach', many: 'peaches', rare: 1, from: 5, price: 12000, lots: [3, 5], pays: 2300, time: 140, again: 50, times: 10 },
  { id: 'kiwi', name: 'Kiwi', many: 'kiwis', rare: 1, from: 6, price: 26000, lots: [3, 5], pays: 5000, time: 146, again: 46, times: 10 },
  { id: 'coconut', name: 'Coconut', many: 'coconuts', rare: 2, from: 6, price: 42000, lots: [2, 4], pays: 7500, time: 170, again: 62, times: 10 },
  { id: 'papaya', name: 'Papaya', many: 'papayas', rare: 2, from: 7, price: 65000, lots: [2, 4], pays: 9000, time: 158, again: 53, times: 10 },
  { id: 'pomegranate', name: 'Pomegranate', many: 'pomegranates', rare: 3, from: 8, price: 150000, lots: [2, 4], pays: 17000, time: 186, again: 59, times: 10 },
];
export const BASIC = CROPS.findIndex((crop) => crop.price); // the kinds before this one are in the catalogue for good
export const isFruit = (crop) => crop >= BASIC;
export const RARITY = [{ name: 'Common', chance: 0.85 }, { name: 'Uncommon', chance: 0.6 }, { name: 'Rare', chance: 0.36 }, { name: 'Very rare', chance: 0.2 }, { name: 'Once in a while', chance: 0.12 }];
// A day on the ranch, in seconds, the last of them being night. The seed store is closed then, and has other seeds in the morning.
export const DAY = 300;
export const NIGHT = 60;
export const dayOf = (game) => 1 + Math.floor(game.clock / DAY);
export const isNight = (game) => game.clock % DAY >= DAY - NIGHT;
export const untilTurn = (game) => { const now = game.clock % DAY; return (now >= DAY - NIGHT ? DAY : DAY - NIGHT) - now; }; // until it closes, or opens
export const dusk = (game) => { const now = game.clock % DAY; return Math.max(0, Math.min(1, (now - (DAY - NIGHT - 12)) / 12, (DAY - now) / 8)); }; // how dark it is
// The seed store starts with two slots. Each of the others opens once you have picked this many crops.
export const SHELF_AT = [0, 0, 40, 120, 300, 700, 1200, 1800];
export const shelfSlots = (game) => SHELF_AT.filter((many) => game.picked >= many).length;
export const TIMES = 5;
export const bears = (crop) => CROPS[crop].times ?? (CROPS[crop].again ? TIMES : 1);
export const STAND = 2;
export const LUCK = [{ name: '', worth: 1 }, { name: 'Golden', worth: 6 }, { name: 'Rainbow', worth: 20 }];

// What the weather can leave on a ripe crop. They stack: each adds its worth to the crop's own, just as gold or rainbow does.
export const MARKS = {
  wet: { bit: 1, name: 'Wet', worth: 1.5 },
  chilled: { bit: 2, name: 'Chilled', worth: 1.5 },
  frozen: { bit: 4, name: 'Frozen', worth: 4 }, // wet and chilled together
  shocked: { bit: 8, name: 'Shocked', worth: 9 },
  starlit: { bit: 16, name: 'Starlit', worth: 14 },
};
export const RARE_MARKS = 4 | 8 | 16;
const marksOf = (marks = 0) => Object.values(MARKS).filter(({ bit }) => marks & bit);
export const addMark = (marks, bit) => { const all = marks | bit; return (all & 3) === 3 || (all & 4 && bit < 4) ? (all & ~3) | 4 : all; };
export const marksWorth = (marks) => marksOf(marks).reduce((sum, { worth: w }) => sum + w - 1, 1);
// "Shocked frozen golden", or nothing for a plain one.
export const special = ({ luck = 0, marks = 0 }) => [...marksOf(marks).reverse().map(({ name }) => name), LUCK[luck].name].filter(Boolean).join(' ').toLowerCase();
export const times = (item) => LUCK[item.luck].worth + marksWorth(item.marks) - 1;
// How it is drawn: one number for the shader in produce.js.
export const look = ({ luck, marks = 0 }) => luck + marks * 4;

// The collection book has one stamp for every version of every crop, and one for every dish.
export const STAMPS = [
  { bit: 1, id: 'grown', name: 'Picked', how: 'Grow one' },
  { bit: 2, id: 'full', name: 'Full grown', how: 'Leave a ripe one be' },
  { bit: 4, id: 'golden', name: 'Golden', how: 'Luck, or rain' },
  { bit: 8, id: 'rainbow', name: 'Rainbow', how: 'Golden, under a rainbow' },
  { bit: 16, id: 'wet', name: 'Wet', how: 'Ripe in the rain' },
  { bit: 32, id: 'chilled', name: 'Chilled', how: 'Ripe in the snow' },
  { bit: 64, id: 'frozen', name: 'Frozen', how: 'Rain and snow' },
  { bit: 128, id: 'shocked', name: 'Shocked', how: 'Struck by lightning' },
  { bit: 256, id: 'starlit', name: 'Starlit', how: 'A falling star' },
  { bit: 512, id: 'giant', name: 'Giant', how: 'Four full grown, one golden' },
];
export const fame = { more: 1 }; // times more for everything, thanks to the book
export const stamps = (game) => Object.values(game.book).reduce((sum, bits) => sum + STAMPS.filter(({ bit }) => bits & bit).length, 0) + Object.keys(game.cooked).length + game.animals.length;
export const count = (game) => { fame.more = 1 + stamps(game) * 0.01; };
// Puts a picked thing in the book. Returns the stamps that are new.
export function note(game, item) {
  const { id } = CROPS[item.crop];
  const had = game.book[id] ?? 0;
  const now = had | 1 | (item.grown >= 1 ? 2 : 0) | [0, 4, 8][item.luck] | item.marks << 4 | (item.giant ? 512 : 0);
  if (now === had) return [];
  game.book[id] = now;
  count(game);
  return STAMPS.filter(({ bit }) => now & ~had & bit);
}

// time: seconds it lasts. often: how likely against the others.
export const WEATHER = {
  rain: { time: 26, often: 4 }, bow: { time: 40 }, snow: { time: 32, often: 3 }, storm: { time: 32, often: 3 }, stars: { time: 32, often: 2 },
};
const TOUCH = 0.022; // the chance each second that rain or snow leaves its mark

// A ripe crop left standing goes on growing until it is worth FULL times as much.
export const FULL = 3;
const SWELL = 0.8; // how long that takes, in times of its growing time
export const swellTime = (crop) => (CROPS[crop].again ?? CROPS[crop].time) * SWELL;
// Four full-grown neighbours of one kind, one of them golden, join into a giant. All four turn golden with it.
export const GIANT = 2.2; // times one golden one
export const FOND = 1.5; // times the price, for a favourite
export const RUN = { each: 0.02, most: 0.5, time: 2.4 }; // more for every pick in a row

export const FIELD_PRICES = [0, 300, 18000, 320000, 4500000, 51000000];
export const STAND_PRICE = 130;

// What the stand can grow into. Every step opens another till, so one more person is served at the same time.
export const SHOPS = [
  { name: 'Side stalls', about: 'A second till, roofs and flags. Two people are served at once, and more of them come.', price: 13000 },
  { name: 'Umbrella stall', about: 'A third till. Shopkeepers get quicker too.', price: 480000 },
  { name: 'Market hall', about: 'One big roof, four tills, and people coming from everywhere.', price: 34000000 },
];
export const tills = (game) => (game.stand ? 1 + game.shop : 0);
export const bustle = (game) => [1, 1.35, 1.8, 2.4][game.shop]; // how much faster people come and are served

// Special helpers with one gift each. They show up by themselves once `met`.
export const FOLK = [
  { id: 'crier', name: 'Barnaby, town crier', about: 'Rings his bell by the road. Crowds come twice as often.', price: 72000, met: (g) => g.known >= 30, hint: 'Comes once 30 neighbors know you' },
  { id: 'bloom', name: 'Professor Bloom', about: 'Whispers to plants. Golden and rainbow crops turn up twice as often. Waters and picks too.', price: 1400000, met: (g) => g.giants >= 4, hint: 'Comes once you have pulled up 4 giants' },
  { id: 'gale', name: 'Captain Gale, storm chaser', about: 'Calls the weather. Rain, snow, storms and falling stars come twice as often.', price: 9600000, met: (g) => new Set(g.skies).size >= 4, hint: 'Comes once you have seen rain, snow, a storm and falling stars' },
  { id: 'pepper', name: 'Pepper, cook', about: 'Runs the copper pot. Cooks the best dish you have made before, all day long.', price: 45000000, met: (g) => g.barn > 1 && Object.keys(g.cooked).length >= 3, hint: 'Comes once the factory has cooked 3 kinds of dish' },
];
// The factory kitchen. Three things make a dish, and it is worth `times` what they were together, special ones and all.
const VEG = ['carrot', 'corn', 'tomato', 'pumpkin', 'sunflower'];
const SOFT = ['strawberry', 'cloudberry', 'blueberry', 'raspberry', 'grapes', 'cherry', 'peach', 'kiwi', 'dragonfruit'];
const JUICY = ['lemon', 'orange', 'pineapple', 'watermelon', 'mango', 'coconut', 'papaya', 'pomegranate', 'starfruit'];
const BAKED = ['apple', 'pear', 'peach', 'cherry', 'pumpkin', 'blueberry', 'banana'];
export const DISHES = [
  { id: 'popcorn', name: 'Popcorn', from: 'Three corn', times: 1.8, of: (id) => id === 'corn' },
  { id: 'stew', name: 'Grandpa\'s stew', from: 'Three vegetables', times: 1.8, of: (id) => VEG.includes(id) },
  { id: 'jam', name: 'Jam', from: 'Three berries or soft fruit of one kind', times: 2, of: (id) => SOFT.includes(id), same: true },
  { id: 'juice', name: 'Cold juice', from: 'Three juicy fruit, like lemons or watermelon', times: 2, of: (id) => JUICY.includes(id) },
  { id: 'pie', name: 'Pie', from: 'Three things to bake, like apples or pumpkins', times: 2.1, of: (id) => BAKED.includes(id) },
  { id: 'salad', name: 'Island fruit salad', from: 'Three different fruits', times: 2.2, of: (id) => !VEG.includes(id), mixed: true },
  { id: 'cake', name: 'Golden cake', from: 'Any three golden or rainbow crops', times: 2.6, of: (id, item) => item.luck > 0 },
];
export const POT = 4; // dishes that can wait their turn
export const TODAY = 2; // times more for the dish of the day
const TINTS = { strawberry: '#e02a2a', tomato: '#d8301c', pumpkin: '#e8771a', watermelon: '#f0465a', cloudberry: '#ffab2e', blueberry: '#3d3f9e', lemon: '#ffe040', apple: '#e0a94a', banana: '#f2d060', pineapple: '#ffd23a', grapes: '#6a2a8a', mango: '#ff9a20', dragonfruit: '#e63a92', starfruit: '#f4e04a', raspberry: '#d02258', orange: '#ff8a1a', pear: '#d8c060', cherry: '#b01030', peach: '#ff9a62', kiwi: '#86b82a', coconut: '#fff4e0', papaya: '#ff7a3a', pomegranate: '#c81838' };

// The best three out of `items` for this dish, or null.
export function fill(id, items) {
  const dish = DISHES.find((d) => d.id === id);
  const good = items.filter((item) => dish.of(CROPS[item.crop].id, item)).sort((a, b) => worth(b) - worth(a));
  if (dish.mixed) { const three = []; for (const item of good) if (three.length < 3 && !three.some((o) => o.crop === item.crop)) three.push(item); return three.length === 3 ? three : null; }
  if (!dish.same) return good.length >= 3 ? good.slice(0, 3) : null;
  const sum = (list) => list.reduce((total, item) => total + worth(item), 0);
  return CROPS.map((_, crop) => good.filter((item) => item.crop === crop).slice(0, 3)).filter((list) => list.length === 3).sort((a, b) => sum(b) - sum(a))[0] ?? null;
}
export function brew(game, id, items) {
  const dish = DISHES.find((d) => d.id === id);
  return { id, tint: TINTS[CROPS[items[0].crop].id] ?? '#e0a030', pays: Math.round(items.reduce((sum, item) => sum + worth(item), 0) * dish.times * (game.today === id ? TODAY : 1) * (owns(game, 'cow') ? 1.25 : 1)) };
}
// Something else is the dish of the day once people have had `TODAY` of it.
export function nextToday(game) {
  const others = DISHES.filter((d) => d.id !== game.today && (d.id !== 'cake' || game.cooked.cake));
  game.today = others[Math.floor(Math.random() * others.length)].id;
  game.fancy = 0;
}

// Eggs hatch into animals you do not have yet, and each animal helps in a small way of its own.
export const EGGS = [
  { id: 'egg-speckled', name: 'Speckled egg', about: 'Small and warm. Something with a beak, or whiskers.', prices: [4000, 14000, 45000, 130000, 320000], holds: ['hen', 'cat', 'duck', 'rooster', 'rabbit'] },
  { id: 'egg-striped', name: 'Striped egg', about: 'As big as a pumpkin. Nobody knows how.', prices: [290000, 800000, 1900000, 4500000, 9600000, 19000000], holds: ['dog', 'pig', 'goat', 'sheep', 'cow', 'horse'] },
  { id: 'egg-golden', name: 'Golden egg', about: 'It hums. Keep it away from hay.', prices: [29000000], holds: ['dragon'] },
];
export const HATCH = 22; // seconds in the nest
export const ANIMALS = [
  { id: 'hen', name: 'Clover', kind: 'hen', about: 'Scratches up a fruit seed now and then.' },
  { id: 'duck', name: 'Puddles', kind: 'duck', about: 'Waters the plants she waddles past.' },
  { id: 'rabbit', name: 'Biscuit', kind: 'rabbit', about: 'Sniffs a plant, and it grows in a jump.' },
  { id: 'pig', name: 'Truffle', kind: 'pig', about: 'Digs up buried coins.' },
  { id: 'sheep', name: 'Cloud', kind: 'sheep', about: 'Everyone loves her. People pay 10% more.' },
  { id: 'cow', name: 'Buttercup', kind: 'cow', about: 'Her milk makes every dish worth a quarter more.' },
  { id: 'cat', name: 'Marmalade', kind: 'cat', about: 'Keeps people company at the stand. Everyone buys one thing more.' },
  { id: 'rooster', name: 'Captain', kind: 'rooster', about: 'Crows, and all your helpers work twice as fast for a while.' },
  { id: 'dog', name: 'Scout', kind: 'farm dog', about: 'Runs to the road and brings three neighbors along.' },
  { id: 'goat', name: 'Pickles', kind: 'goat', about: 'Butts a young plant, and it comes up much bigger.' },
  { id: 'horse', name: 'Juniper', kind: 'horse', about: 'Climb on and ride. Nothing on the ranch is faster.' },
  { id: 'dragon', name: 'Ember', kind: 'little dragon', about: 'Her warm breath turns a ripe crop golden.' },
];
export const owns = (game, id) => game.animals.includes(id);
export const charm = (game) => (owns(game, 'sheep') ? 1.1 : 1);

export const has = (game, id) => game.folk.includes(id);

// Nobody plants for you: what grows on the ranch is up to you. The first two do each other's work when theirs is done.
export const JOBS = [
  { id: 'waterer', name: 'Waterer', about: 'Waters everything that is growing. Picks when nothing is thirsty.', price: 260, more: 38, most: 2, who: ['Benny', 'Lou', 'Fern'], look: [5, 11, 12] },
  { id: 'keeper', name: 'Shopkeeper', about: 'Serves people at the stand.', price: 1900, more: 20, most: 2, who: ['Marge', 'Otis'], look: [2, 9] },
  { id: 'picker', name: 'Harvest hand', about: 'Picks what is full grown and carries it to the stand. Waters in between.', price: 5200, more: 12, most: 4, who: ['Rosa', 'Hank', 'Junie', 'Abel', 'Maud'], look: [8, 15, 22, 29, 36] },
];

// Your own work, done by holding the button. `time` is how many seconds each one takes with bare hands.
// A line of tools for each: the first two make it faster, the second also does the beds beside it, and the third does it by itself.
export const WORK = { plant: 1.3, water: 1, pick: 1, giant: 0.8, dig: 2.2, sell: 1.1, serve: 0.7, fix: 3, seed: 1.8, nest: 0.8, weed: 1.1 };
export const TOOLS = [
  { id: 'glove', job: 'pick', steps: [
    { name: 'Work gloves', about: 'A better grip. You pull crops up twice as fast.', price: 8 },
    { name: 'Grandpa\'s gloves', about: 'Still a little magic in them. The crops beside it come up too.', price: 380 },
    { name: 'Grandpa\'s whistle', about: 'Works by itself: full-grown crops hop into your basket as you walk by.', price: 19000 }] },
  { id: 'sow', job: 'plant', steps: [
    { name: 'Planting stick', about: 'One poke makes the hole. You plant twice as fast.', price: 12 },
    { name: 'Seed drill', about: 'Pushes seed and soil in together, in the beds beside it too.', price: 270 },
    { name: 'Seed pouch', about: 'Works by itself: every bed you empty is planted again at once.', price: 8800 }] },
  { id: 'pour', job: 'water', steps: [
    { name: 'Garden hose', about: 'Water at a squeeze. You water twice as fast.', price: 16 },
    { name: 'Rose nozzle', about: 'A wide, soft spray that waters the beds beside it too.', price: 200 },
    { name: 'Clay water jars', about: 'Work by themselves: one in every bed of the first two fields keeps it watered.', price: 3200 }] },
];
const FASTER = [1, 2, 2.8, 2.8];
const JARRED = 2; // fields with a clay jar in every bed
const toolFor = (job) => TOOLS.find((tool) => tool.job === job);
export const skill = (game, job) => (toolFor(job) ? game.tools[toolFor(job).id] : 0);
export const span = (game, job) => WORK[job] / FASTER[skill(game, job === 'giant' ? 'pick' : job)];
export const width = (game, job) => Math.max(skill(game, job) > 1 ? 1.8 : 0, supply(game, 'reach'));
export const alone = (game, job) => skill(game, job) > 2;
export const jarred = (game, field) => alone(game, 'water') && field < JARRED;

export const SUPPLIES = [
  // What the basket holds, and how many kinds of seed you have at hand. The rest stays in the bag.
  { id: 'carry', page: 'tools', names: ['Bushel basket', 'Big willow basket', 'Harvest basket', 'Grandpa\'s endless basket'], about: (now, then) => `Carries ${then} crops at once. Yours carries ${now}.`, prices: [70, 1900, 72000, 3200000], values: [10, 20, 40, 80, 160] },
  { id: 'belt', page: 'tools', name: 'Another seed slot', about: (now, then) => `${then} seed slots along the bottom instead of ${now}.`, prices: [400, 29000, 480000, 6400000], values: [4, 5, 6, 7, 8] },
  { id: 'boots', name: 'Quick boots', about: 'Walk and run faster.', prices: [220, 42000], values: [1, 1.2, 1.4] },
  { id: 'reach', name: 'Wide tools', about: 'Everything you do reaches further around you.', prices: [96000, 1900000], values: [0, 2.5, 3.5] },
  { id: 'soil', name: 'Rich soil', about: 'More golden and rainbow crops.', prices: [6100, 510000, 21000000], values: [1, 1.5, 2, 2.5] },
  { id: 'tune', page: 'machines', name: 'Robot tune-up', about: 'Fresh oil and better springs. Every robot works faster.', prices: [190000, 3500000, 48000000], values: [1, 1.4, 1.8, 2.3] },
];

// Farm machines. A sprinkler looks after one field, in the order the fields were cleared.
export const MACHINES = [
  { id: 'sprinkler', name: 'Sprinkler', about: 'Waters a whole field by itself. Things grow a quarter faster there.', prices: [11000, 72000, 450000, 2400000, 14000000, 64000000] },
  { id: 'tractor', name: 'Tractor', about: 'Climb on and drive. It plants every bed it rolls over.', prices: [140000] },
  { id: 'harvester', name: 'Harvester reel', about: 'Goes on the front of the tractor and picks everything full grown. Its bin holds 100 more.', prices: [960000], needs: 'tractor', why: 'Get the tractor first' },
];
// The barn becomes a workshop, which comes with the first robot, and then a factory.
export const BARNS = [
  { name: 'Turn the barn into a workshop', about: 'Your first robot is waiting inside it, in pieces.', price: 80000 },
  { name: 'Turn the workshop into a factory', about: 'Builds sleek robots that float and tend several plants at once.', price: 14000000 },
];
// What the next one costs, the first one being part of the workshop. The first `old` are made of farm parts, the rest need the factory.
export const ROBOTS = { old: 2, prices: [0, 560000, 19000000, 64000000, 240000000], who: ['Rusty', 'Bucket', 'Pixel', 'Nova', 'Comet'] };
const SACK = 24; // slots in the bag, more if it takes more
export const WATERED = 1.6; // how much faster things grow once watered
export const SPRINKLED = 1.25; // how much faster things grow by a sprinkler

export const PARTS = [
  { id: 'basket', name: 'The basket', about: 'Willow, big enough for one more.', price: 770000 },
  { id: 'ropes', name: 'The ropes', about: 'Forty of them. Grandpa had tied three.', price: 18000000 },
  { id: 'burner', name: 'The burner', about: 'Polished brass. It roars.', price: 96000000 },
  { id: 'cloth', name: 'The cloth', about: 'Half the valley will sew it, the day grandpa\'s bill is paid.', price: 1000000, after: true },
];

// Grandpa's debt, interest included. It is paid in one go or not at all.
export const BILL = 1e9;
// What the ranch has to have earned, all told, before its magic reaches each neighboring farm. The last one wakes when the bill is paid.
export const WAKES = [1000, 80000, 2400000, 96000000];
// How many crops each neighbor asks for before the weeding. The first only wants a hand.
const ASKED = [0, 8, 8, 10, 10];
// What that is, and how many are still to come: whatever you were growing when you met. Null once they have it.
export const favorOf = (game, i) => { const { gave, given, crop } = game.lands[i]; return gave || !ASKED[i] ? null : { crop: crop ?? game.plain, all: ASKED[i], many: ASKED[i] - given }; };
export const VALLEY = 100; // people to get to know

// Saves from when there was a planter to hire: what they cost comes back.
export function sendHome(game, was) {
  const back = [0, 260, 10660, 426660][was?.planter ?? 0] ?? 0;
  delete game.jobs.planter;
  game.money += back;
  return back;
}
export const newGame = () => ({
  beds: 1, // dug so far in the first field, see BEDS
  money: 0, earned: 0, time: 0, picked: 0, served: 0, lucky: 0, known: 0, visits: 0,
  seeds: 1, seed: 0, fields: 1, stand: false, jobs: { keeper: 0, waterer: 0, picker: 0 },
  tools: { glove: 0, sow: 0, pour: 0 }, // how far along each line of TOOLS
  supplies: { boots: 0, reach: 0, soil: 0, tune: 0, carry: 0, belt: 0 }, belt: [0], sack: [], // what lies in which slot, see tidy()
  barn: 0, robots: 0, shop: 0, folk: [],
  // Dishes on their way, dishes on the table, how many of each were ever made, and the dish of the day.
  pot: [], dishes: [], cooked: {}, today: 'pie', fancy: 0,
  animals: [], nest: null, // the egg in it: which, what is inside, and seconds left
  book: {}, // crop: the bits of its STAMPS
  machines: { sprinkler: 0, tractor: 0, harvester: 0 }, tractor: null, parts: 0,
  // Fruit seeds you hold, fruit you have picked before, and what the seed cart has.
  skies: [], // the kinds of weather that have come, the latest last
  bag: {}, grown: [], fruited: 0, plain: 0, clock: 0, cart: { day: 0, sold: false, goods: [], missed: {} }, // `sold` once today's new kind is bought
 
  read: [], flown: false, step: 0, guide: 2,
  told: {}, // the TIPS that have come up, 1 once a note has told of it
  ripened: 0, full: 0, giants: 0, bestRun: 0, wishes: 0, wish: null,
  woke: false, // whether grandpa's last seed is in the ground
  // `won` farms are awake, `heard` once the bill has been read, `done` once the bill is paid.
  debt: { won: 0, heard: 0, done: false },
  // The neighbors' farms: `met` them, `gave` all they asked for, `given` of that `crop` so far, which clumps of weeds are `pulled`, `open` to plant, `sown` by you.
  lands: FARMS.map(() => ({ met: false, gave: false, given: 0, crop: null, pulled: 0, open: false, sown: false })),
});

export const supply = (game, id) => SUPPLIES.find((s) => s.id === id).values[game.supplies[id]];
// Every helper needs a field to look after, and so does every robot after the first.
export const room = (game) => game.fields + game.lands.filter((land) => land.open).length;
export const hired = (game) => JOBS.reduce((sum, job) => sum + game.jobs[job.id], 0);
export const crew = (game) => JOBS.every((job) => game.jobs[job.id] > 0);
export const freed = (game) => game.debt.done;
// How far $1 billion still is, from 0 to 1. Every tenfold is an equal step, as that is how the ranch grows.
export const progress = (money) => Math.min(1, Math.max(0, Math.log10(Math.max(100, money) / 100) / Math.log10(BILL / 100)));

// Saves from when the bill came in five parts: what was paid comes back, unless it was all of it.
const PARTS_THEN = [400, 20000, 600000, 25000000, 974379600];
export function carryOver(game, was) {
  if (!was || 'done' in was) return 0;
  const back = was.won < PARTS_THEN.length ? PARTS_THEN.slice(0, was.won).reduce((a, b) => a + b, 0) + (was.paid ?? 0) : 0;
  game.debt = { won: was.won, heard: was.heard, done: was.won >= PARTS_THEN.length };
  game.money += back;
  return back;
}
export const ready = (game) => game.parts === PARTS.length && crew(game) && (freed(game) || game.flown);
// Every farm that wakes shares its seed: crops grow this much faster.
// The very first carrot is not made to wait as long.
export const pace = (game) => (1 + 0.08 * game.debt.won) * (game.earned ? 1 : 2);

// The first field is dug one bed at a time, in this order, from the corner by the gate outwards. The price of each.
export const BEDS = [12, 13, 8, 9, 14, 10, 4, 5, 6, 15, 11, 7, 0, 1, 2, 3];
const BED_PRICES = [0, 3, 4, 6, 6, 8, 8, 10, 10, 12, 12, 15, 15, 18, 18, 20];
export const bedPrice = (game) => (game.fields > 1 ? null : BED_PRICES[game.beds] ?? null);

// The catalogue starts small: each page turns up once there is a use for it.
export const turnedUp = (game, page) => ({
  tools: game.beds > 2 || game.fields > 1, seeds: game.stand, ranch: game.stand, cart: game.stand, help: game.stand, kitchen: game.barn > 1,
  machines: game.fields > 1 || game.debt.won > 0 || game.barn > 0 || game.machines.sprinkler + game.machines.tractor > 0,
  animals: game.debt.won > 0 || game.animals.length > 0 || Boolean(game.nest),
  balloon: game.debt.won > 0 || game.parts > 0,
})[page];

// Everything for sale, in the order the catalogue shows it. `price` is null once there is no more to buy.
export function offers(game) {
  const list = [];
  for (const { id, steps } of TOOLS) {
    const n = game.tools[id];
    const step = steps[Math.min(n, steps.length - 1)];
    // The ones that work by themselves wait until people come to buy.
    list.push({ page: 'tools', id, picture: `${id}${Math.min(n, steps.length - 1) + 1}`, name: step.name, about: step.about, count: n, most: steps.length, price: n < steps.length ? step.price : null, locked: n > 0 && !game.stand, why: 'Fix the stand first' });
  }
  CROPS.forEach((crop, i) => {
    if (i > 0 && !isFruit(i)) list.push({ page: 'seeds', id: crop.id, name: crop.name, price: i < game.seeds ? null : crop.packet, hidden: false, locked: i > game.seeds || game.cart.sold || isNight(game), why: isNight(game) ? 'Closed for the night' : 'Come back tomorrow', stock: 1,
      about: `Yours for good. ${crop.again ? `Pick it ${TIMES} times. ` : ''}Seed $${short(crop.seed)}, sells for $${short(crop.pays)}.` });
  });
  // What the cart has today comes first, then what it may bring, then what is still to come.
  const order = (crop) => (game.seeds < crop.from ? 200 : game.cart.goods.some((g) => g.id === crop.id && g.left > 0) ? 0 : 100) + crop.from + crop.rare / 10;
  for (const crop of CROPS.slice(BASIC).sort((a, b) => order(a) - order(b))) {
    const { id } = crop;
    const goods = game.cart.goods.find((g) => g.id === id);
    const early = game.seeds < crop.from;
    list.push({ page: 'cart', id, name: crop.name, tag: RARITY[crop.rare].name, rare: crop.rare, stock: goods?.left ?? 0, held: game.bag[id] ?? 0,
      price: crop.price, hidden: early, locked: early || !goods?.left || isNight(game), why: isNight(game) ? 'Closed for the night' : early ? `Once you grow ${crop.from} kinds of seed` : goods ? 'Sold out' : 'Not today',
      about: `Bears ${crop.times} times, $${short(crop.pays)} each.` });
  }
  for (const job of JOBS) {
    const n = game.jobs[job.id];
    const why = !game.stand ? 'Fix the stand first' : hired(game) >= room(game) ? 'Needs another field' : n && !crew(game) ? 'Hire one of each first' : '';
    list.push({ page: 'help', id: job.id, name: n < job.most ? `${job.who[n]}, ${job.name.toLowerCase()}` : job.name, about: job.about, count: n, most: job.most,
      price: n < job.most ? job.price * job.more ** n : null, locked: Boolean(why), why });
  }
  for (const egg of EGGS) {
    const n = egg.holds.filter((id) => owns(game, id) || game.nest?.id === id).length;
    list.push({ page: 'animals', id: egg.id, name: egg.name, about: egg.about, count: n, most: egg.holds.length, price: egg.prices[n] ?? null, locked: !game.stand || Boolean(game.nest), why: game.nest ? 'The nest is full' : 'Fix the stand first' });
  }
  for (const one of FOLK) {
    const here = one.met(game);
    list.push({ page: 'help', id: one.id, name: one.name, about: here || game.folk.includes(one.id) ? one.about : one.hint, special: true, hidden: !here && !game.folk.includes(one.id), price: game.folk.includes(one.id) ? null : one.price, locked: !here, why: 'Not yet' });
  }
  list.push({ page: 'ranch', id: 'stand', name: 'Roadside stand', about: `People pay ${STAND} times what the truck does.`, price: game.stand ? null : STAND_PRICE });
  const shop = SHOPS[game.shop] ?? SHOPS.at(-1);
  list.push({ page: 'ranch', id: 'shop', picture: `shop${Math.min(3, game.shop + 1)}`, name: shop.name, about: shop.about, count: game.shop, most: SHOPS.length, price: SHOPS[game.shop]?.price ?? null, locked: !game.stand, why: 'Fix the stand first' });
  list.push({ page: 'ranch', id: 'field', name: 'Clear a field', about: 'Room for 16 more plants.', count: game.fields, most: FIELD_PRICES.length, price: FIELD_PRICES[game.fields] ?? null, locked: bedPrice(game) !== null, why: 'Dig every bed first' });
  const barn = BARNS[game.barn] ?? BARNS[1];
  list.push({ page: 'machines', id: 'barn', picture: `barn${Math.min(2, game.barn + 1)}`, name: game.barn < 2 ? barn.name : 'The factory', about: barn.about, count: game.barn, most: 2, price: BARNS[game.barn]?.price ?? null, locked: !game.stand, why: 'Fix the stand first' });
  const next = game.robots;
  const early = next >= ROBOTS.old && game.barn < 2;
  const crowded = next >= game.fields;
  list.push({ page: 'machines', id: 'robot', picture: next < ROBOTS.old ? 'robot1' : 'robot2', name: next < ROBOTS.prices.length ? `${ROBOTS.who[Math.max(1, next)]}, ${next < ROBOTS.old ? 'robot' : 'floating robot'}` : 'Robots',
    about: next < ROBOTS.old ? 'Plants, waters, picks and carries, all day long.' : 'Floats, and tends every plant around it at once.', count: next, most: ROBOTS.prices.length, price: next ? ROBOTS.prices[next] ?? null : ROBOTS.prices[1], locked: !game.barn || early || crowded, why: !game.barn ? 'Build the workshop first' : early ? 'Build the factory first' : 'Needs another field' });
  for (const s of SUPPLIES) {
    const n = game.supplies[s.id];
    const why = s.id === 'tune' && !game.robots ? 'Build a robot first' : s.id === 'belt' && choices(game).length <= s.values[n] ? 'Your slots are not full yet' : '';
    list.push({ page: s.page ?? 'ranch', locked: Boolean(why), why, id: s.id, name: s.names ? s.names[Math.min(n, s.names.length - 1)] : s.name, about: typeof s.about === 'string' ? s.about : s.about(s.values[Math.max(0, n < s.prices.length ? n : n - 1)], s.values[Math.min(n + 1, s.prices.length)]), count: game.supplies[s.id], most: s.prices.length, price: s.prices[n] ?? null });
  }
  for (const m of MACHINES) {
    const n = game.machines[m.id];
    const full = m.id === 'sprinkler' && n >= game.fields && n < m.prices.length;
    list.push({ page: 'machines', id: m.id, name: m.name, about: m.about, count: n, most: m.prices.length, price: m.prices[n] ?? null, locked: full || Boolean(m.needs && !game.machines[m.needs]), why: full ? 'Clear another field first' : m.why });
  }
  PARTS.forEach((part, i) => list.push({ page: 'balloon', id: part.id, name: part.name, about: part.about, price: i < game.parts ? null : part.price, locked: i > game.parts || Boolean(part.after && !freed(game)), why: i > game.parts ? 'One piece at a time' : 'After the bill' }));
  return list;
}

// The one thing to buy next: the cheapest that is open to you. Seeds from the cart come and go, so they are never it.
export function advise(game) {
  const list = offers(game).filter((o) => o.price !== null && !o.locked && !o.hidden && o.page !== 'cart' && turnedUp(game, o.page));
  const crewed = crew(game);
  // Once the bill is paid, what the balloon still needs goes before anything else.
  if (freed(game)) return list.filter((o) => o.page === 'balloon' || (!crewed && JOBS.some((job) => job.id === o.id && !game.jobs[job.id]))).sort((a, b) => a.price - b.price)[0] ?? null;
  return list.filter((o) => o.price < BILL / 5).sort((a, b) => a.price - b.price)[0] ?? null;
}

export function buy(game, id) {
  const offer = offers(game).find((o) => o.id === id);
  if (!offer || offer.price === null || offer.locked || game.money < offer.price) return false;
  game.money -= offer.price;
  if (offer.page === 'seeds') { game.seed = game.plain = game.seeds++; game.cart.sold = true; }
  else if (offer.page === 'cart') {
    game.cart.goods.find((g) => g.id === id).left--;
    game.bag[id] = (game.bag[id] ?? 0) + 1;
    game.seed = CROPS.findIndex((crop) => crop.id === id);
  } else if (id === 'barn') { game.barn++; game.robots = Math.max(1, game.robots); }
  else if (id === 'robot') game.robots++;
  else if (id in game.machines) game.machines[id]++;
  else if (id in game.tools) game.tools[id]++;
  else if (offer.special) game.folk.push(id);
  else if (id === 'shop') game.shop++;
  else if (offer.page === 'animals') {
    const left = EGGS.find((egg) => egg.id === id).holds.filter((one) => !owns(game, one));
    game.nest = { egg: id, id: left[Math.floor(Math.random() * left.length)], left: HATCH };
  }
  else if (offer.page === 'help') game.jobs[id]++;
  else if (offer.page === 'balloon') game.parts++;
  else if (id === 'stand') { game.stand = true; game.known = 3; } else if (id === 'field') game.fields++;
  else game.supplies[id]++;
  return true;
}

// Puts fruit in the open slots of the seed store: other kinds each day, and one more at once when a slot opens.
// Whatever it did not have grows likelier each day, so nothing stays away for ever. Returns whether something came in.
export function stockUp(game) {
  if (!game.stand) return false;
  const { cart } = game;
  const today = dayOf(game);
  const fresh = cart.day !== today;
  if (fresh) Object.assign(cart, { day: today, sold: false, goods: [] });
  const fruit = shelfSlots(game) - (game.seeds < BASIC || cart.sold ? 1 : 0);
  if (cart.goods.length >= fruit) return fresh;
  const could = CROPS.filter((crop) => crop.price && crop.from <= game.seeds && !cart.goods.some(({ id }) => id === crop.id));
  // Something you have never been offered comes first. The rest is up to chance.
  const score = (crop) => (cart.missed[crop.id] === undefined ? 9 : RARITY[crop.rare].chance * (1 + cart.missed[crop.id] * 0.5) * Math.random());
  const come = could.map((crop) => [crop, score(crop)]).sort((a, b) => b[1] - a[1]).slice(0, fruit - cart.goods.length).map(([crop]) => crop);
  if (fresh) for (const crop of could) if (!come.includes(crop) && cart.missed[crop.id] !== undefined) cart.missed[crop.id]++;
  for (const crop of come) {
    cart.missed[crop.id] = 0;
    const [least, most] = crop.lots;
    cart.goods.push({ id: crop.id, left: least + Math.floor(Math.random() * (most - least + 1)) });
  }
  return fresh || come.length > 0;
}
// Every kind you can plant now: the ones from the catalogue, and fruit you hold a seed of.
export const choices = (game) => CROPS.map((_, i) => i).filter((i) => (isFruit(i) ? game.bag[CROPS[i].id] > 0 : i < game.seeds));
// Your things lie in slots and stay where you put them. `belt` is the row along the bottom, with a kind of seed or null in each slot.
// `sack` is the bag above it, with 's' and a kind of seed, 'c' and a crop you picked, or null.
const inSack = (game, seed) => game.sack.indexOf(`s${seed}`);
// Puts a kind of seed in the row. With no slot free it changes places with the one that pays least, but never with the free carrots.
export function stow(game, seed) {
  const { belt } = game;
  if (belt.includes(seed)) return;
  const free = belt.indexOf(null);
  const least = belt.reduce((a, crop, i) => (crop && (a < 0 || CROPS[crop].pays < CROPS[belt[a]].pays) ? i : a), -1);
  const at = free >= 0 ? free : Math.max(0, least);
  const from = inSack(game, seed);
  if (from >= 0) game.sack[from] = belt[at] === null ? null : `s${belt[at]}`; else if (belt[at] !== null) lay(game, `s${belt[at]}`);
  belt[at] = seed;
}
function lay(game, thing) {
  const free = game.sack.indexOf(null);
  if (free >= 0) game.sack[free] = thing; else game.sack.push(thing);
}
// What is used up leaves its slot, and what is new takes the first free one. `crops` are the kinds in the basket.
export function tidy(game, crops) {
  const all = choices(game);
  const slots = supply(game, 'belt');
  if (game.belt.length !== slots || game.belt.some((crop) => crop === undefined || (crop !== null && !all.includes(crop)))) game.belt = Array.from({ length: slots }, (_, k) => (all.includes(game.belt[k]) ? game.belt[k] : null));
  const here = (thing) => thing && (thing[0] === 's' ? all.includes(+thing.slice(1)) : !crops || crops.includes(+thing.slice(1)));
  game.sack = game.sack.map((thing) => (here(thing) ? thing : null));
  while (game.sack.length < SACK) game.sack.push(null);
  while (game.sack.length > SACK && game.sack.at(-1) === null) game.sack.pop();
  if (!game.belt.includes(game.seed)) stow(game, game.seed);
  for (const crop of all) {
    if (game.belt.includes(crop) || inSack(game, crop) >= 0) continue;
    if (game.belt.includes(null)) stow(game, crop); else lay(game, `s${crop}`);
  }
  for (const crop of crops ?? []) if (!game.sack.includes(`c${crop}`)) lay(game, `c${crop}`);
}
// Moves what is in one slot to another, and what was there back. A slot is ['belt' or 'sack', number]. Only seeds go in the row. Returns whether it moved.
export function shift(game, [from, a], [to, b]) {
  const read = (where, k) => (where === 'sack' ? game.sack[k] ?? null : game.belt[k] === null ? null : `s${game.belt[k]}`);
  const one = read(from, a), two = read(to, b);
  if (!one || (to === 'belt' && one[0] !== 's') || (from === 'belt' && two && two[0] !== 's')) return false;
  const next = [...game.belt];
  const set = (where, k, thing) => { if (where === 'belt') next[k] = thing && +thing.slice(1); };
  set(from, a, two);
  set(to, b, one);
  if (next.every((crop) => crop === null)) return false;
  if (from === 'sack') game.sack[a] = two;
  if (to === 'sack') game.sack[b] = one;
  game.belt = next;
  return true;
}
// Every kind somebody may ask for.
export const known = (game) => CROPS.map((_, i) => i).filter((i) => (isFruit(i) ? game.grown.includes(CROPS[i].id) : i < game.seeds));

// One picked thing. `size` is 1 for an ordinary one.
export function roll(game, rainbow) {
  if (!game.stand) return 0; // plain ones first, so that each new bed is earned
  if (++game.ripened === 24) return 1; // the first golden one is a promise
  const lucky = tune.luck * supply(game, 'soil') * (has(game, 'bloom') ? 2 : 1);
  const pick = Math.random();
  const chance = (rainbow ? 0.06 : 0.002) * lucky;
  return pick < chance ? 2 : pick < chance + 0.015 * lucky ? 1 : 0;
}
export const rollSize = () => 0.85 + Math.random() * 0.35;
// Rain can turn a waiting crop golden, and a rainbow can turn a golden one. The chance each second.
export const touch = (game, luck, raining, rainbow) => tune.luck * Math.sqrt(supply(game, 'soil')) * (has(game, 'bloom') ? 2 : 1) * (luck === 0 && raining ? 0.003 : luck === 1 && rainbow ? 0.007 : 0);
export const weathered = () => TOUCH;
export const worth = (item) => Math.max(1, Math.round(CROPS[item.crop].pays * item.size * times(item) * (1 + (FULL - 1) * (item.grown ?? 0)) * (item.giant ? GIANT : 1) * fame.more * (item.more ?? 1)));

export const arrivalGap = (game) => Math.max(1.1, 9 / (1 + game.known / 7)) / tune.visitors / bustle(game);
export const orderSize = (game) => 1 + Math.floor(Math.random() * (2.5 + game.known / 14)) + Number(owns(game, 'cat'));

export function short(n) {
  if (n < 10000) return Math.floor(n).toLocaleString('en-US');
  const [size, unit] = n < 1e6 ? [1e3, 'K'] : n < 1e9 ? [1e6, 'M'] : [1e9, 'B'];
  const v = Math.floor(n / size * 100) / 100;
  return `${v >= 100 ? Math.floor(v) : v >= 10 ? Math.floor(v * 10) / 10 : v}${unit}`;
}
