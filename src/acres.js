export const WIDE = 150;
export const LONG = 320;
export const SIDE = WIDE / 2;
export const DRIVE = 15;
export const FLOW = 0.32;
export const GROW = 30;
export const SEEDER = { wide: 30, back: 5.2, press: 1, far: 1, quick: 1.2 };
export const VINES = 3.75;
export const WHEAT = { id: 'wheat', name: 'Wheat', many: 'wheat', pays: 7.5, load: 100 };
export const KINDS = ['wheat', 'carrot', 'strawberry', 'corn', 'tomato', 'pumpkin', 'sunflower', 'watermelon'];

export const ACRES = [
  { id: 'grandpa', name: 'Grandpa', machine: 'Tractor and plow', about: 'Turns the crop under and leaves dark soil.', crop: 'wheat', verb: 'plow', did: 'plowed', price: 0, uses: 'plow', worth: 600,
    tool: { wide: 18.75, back: 5.2, press: 1, far: 1, quick: 1.15 }, note: 'Grandpa\'s last wheat is still out here. Nobody came to cut it, but the soil under it is good.' },
  { id: 'nora', name: 'Nora', machine: 'Grape harvester', about: 'Drives over the vines, shakes the green grapes loose and catches them.', crop: 'greengrapes', verb: 'pick', did: 'picked', price: 4000, worth: 2400, load: 400, grows: 90, uses: 'picker', sows: 'planter', who: 4, paint: '#f6d7c8',
    tool: { wide: 30, back: 0, press: 0, far: 1.35 }, note: 'The strawberries by my house are for pies. These grapes are for the whole valley. Drive right over the rows, the rods shake them loose and nothing touches the ground.',
    haze: '#f3dfe6', sun: [0.62, 0.6, 0.42], light: '#ffe9dc', field: ['#8f6bb8', '#d9b4ea'], meadow: ['#4f9a52', '#9fd06a'] },
  { id: 'kofi', name: 'Kofi', machine: 'Combine harvester', about: 'Cuts the corn down and pours it in the tank.', crop: 'corn', verb: 'cut', did: 'cut', price: 120000, worth: 30000, uses: 'combine', who: 19, paint: '#ffe9a8',
    tool: { wide: 25, back: -6.8, press: 0, far: 1.5 }, note: 'Forty rows of corn and only two hands. Climb up, I kept the key warm.',
    haze: '#f8dcb4', sun: [-0.74, 0.5, 0.3], light: '#ffd9a0', field: ['#a8552f', '#d98a4e'], meadow: ['#6f9a34', '#b9c552'] },
  { id: 'edith', name: 'Edith', machine: 'Pumpkin train', about: 'Rolls pumpkins up a belt. A new wagon joins as each one fills.', crop: 'pumpkin', verb: 'load', did: 'loaded', price: 3000000, worth: 750000, uses: 'train', who: 18, paint: '#e8c39a',
    tool: { wide: 25, back: -7.4, press: 0, far: 1.45 }, note: 'My back gave out before my pumpkins did. This belt lifts them for me, one wagon after another.',
    haze: '#f3d2b4', sun: [-0.5, 0.52, 0.62], light: '#ffdcae', field: ['#b5622c', '#e0a04c'], meadow: ['#7c8f3a', '#c4b552'] },
  { id: 'omar', name: 'Omar', machine: 'Melon float', about: 'Flood the field, spin the reels, and the melons bob up.', crop: 'watermelon', verb: 'float', did: 'floated', price: 120000000, worth: 30000000, uses: 'reel', who: 35, paint: '#bfe3dc',
    tool: { wide: 30, back: -5, press: 0, far: 1.45 }, note: 'Melons float, you know. So I let the river in and the field picks itself. Nearly.',
    haze: '#cfe9ee', sun: [0.4, 0.74, 0.5], light: '#fff6e2', field: ['#3f8f78', '#8fcfa2'], meadow: ['#3f9447', '#8cc860'] },
  { id: 'pearl', name: 'Pearl', machine: 'Seed plane', about: 'Sows sunflowers from the air, and they open behind you.', crop: 'sunflower', verb: 'bloom', did: 'in bloom', price: 0, worth: 0, uses: 'plane', who: 26, paint: '#ffd9e4',
    tool: { wide: 30, back: 1, press: 0, far: 1.5, quick: 1.75, high: 6.5 }, note: 'The bill is paid and the valley is ours. Take my plane up and paint it yellow.',
    haze: '#f7dcc9', sun: [0.55, 0.42, -0.6], light: '#ffe2bd', field: ['#c98a2b', '#f3cf5e'], meadow: ['#5f9a3c', '#b4cf58'] },
];

export const growsOf = (i) => ACRES[i].grows ?? GROW;
export const newAcres = () => ACRES.map(({ crop }, i) => ({ open: false, phase: 'stand', crop, turn: 0, picks: 0, paid: 0, old: !i }));
export const newTurf = () => ({ cells: ACRES.map(() => ''), left: ACRES.map(() => 0), out: {} });
export const awake = (game, i) => game.machines.tractor > 0 && (i === ACRES.length - 1 ? game.debt.done : game.debt.won >= i);
export const opened = (game, i) => (i ? game.acres[i].open : game.machines.tractor > 0);
