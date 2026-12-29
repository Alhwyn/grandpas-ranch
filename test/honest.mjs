import { CLUMPS, FARMS, FIELD, HILL, LANDS, MAILBOX, PARK, STAND, TREE, TRUCK, clumpAt, plotX, plotZ } from '../src/place.js';

const SPOTS = { sell: TRUCK, stock: STAND, serve: STAND, wake: TREE, heard: MAILBOX, pay: MAILBOX, board: HILL };
const bed = (i) => (Number.isInteger(plotX(i)) || plotX(i) ? { x: plotX(i), z: plotZ(i) } : null);
const middle = (list) => { const spots = list.map(bed).filter(Boolean); return spots.length ? { x: spots.reduce((sum, { x }) => sum + x, 0) / spots.length, z: spots.reduce((sum, { z }) => sum + z, 0) / spots.length } : null; };
const host = (i) => { const [x, z] = LANDS[i]; return { x: x + Math.sign(3 - FARMS[i].x) * (FIELD + 1.6), z: z - 1 }; };

export function honest(farm, id, message, places) {
  if (!farm || !message?.t || ['here', 'rise'].includes(message.t)) { if (farm?.fair) delete farm.fair[id]; return message; }
  const { t, at, who, what } = message;
  let spot = SPOTS[t] ?? null;
  try {
    if (Array.isArray(at)) spot = middle(at.filter((i) => Number.isInteger(i) && i >= 0 && i < 176));
    else if (t === 'meet' || t === 'leave') spot = host(who);
    else if (t === 'weed') spot = who >= 0 && who < FARMS.length * CLUMPS.length ? { x: clumpAt(who)[0], z: clumpAt(who)[1] } : null;
    else if (t === 'pat') spot = places?.get(who) ?? null;
    else if (t === 'ride') spot = what === 'horse' ? places?.get(who) : farm.game.tractor ?? PARK;
  } catch { spot = null; }
  if (farm.fair) delete farm.fair[id];
  return spot ? { ...message, from: [spot.x, spot.z, 0] } : message;
}
