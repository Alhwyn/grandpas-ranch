// Where everything on the ranch stands. x runs east, towards the road; z runs south, towards the house.
export const FIELDS = [[7, -3], [-7, -3], [7, -14], [-7, -14], [7, -25], [-7, -25]];
export const FIELD = 3.7; // half the width of a field
export const ROWS = 4;
export const GAP = 1.7; // metres between plants

export const plotField = (i) => Math.floor(i / (ROWS * ROWS));
export const plotX = (i) => GROUNDS[plotField(i)][0] + (i % ROWS - (ROWS - 1) / 2) * GAP;
export const plotZ = (i) => GROUNDS[plotField(i)][1] + (Math.floor(i / ROWS) % ROWS - (ROWS - 1) / 2) * GAP;

export const HOUSE = { x: -14, z: 17 };
export const BARN = { x: -21, z: -6 };
export const MILL = { x: -18, z: -25 };
export const STAND = { x: 17, z: 5 };
export const TRUCK = { x: 15.6, z: -5 };
export const MAILBOX = { x: 2.6, z: 9.5 };
export const CART = { x: -6.6, z: 5.4, turn: 0.55 }; // where the seed cart stands
export const NEST = { x: -12.4, z: 2.4 }; // where eggs hatch
export const HILL = { x: 0, z: -52 };
export const TREE = { x: 3.6, z: 2.9 }; // where grandpa's last seed goes
export const ROAD = 26; // x
export const GATE = { x: 10, z: 9.8 }; // the tax man's desk
// The neighboring farms, in the order they come home.
export const FARMS = [
  { name: 'Nora', x: 60, z: -14, crop: 'strawberry', who: 4 },
  { name: 'Kofi', x: 44, z: -64, crop: 'corn', who: 19 },
  { name: 'Edith', x: -46, z: -60, crop: 'pumpkin', who: 18 },
  { name: 'Omar', x: -62, z: -8, crop: 'watermelon', who: 35 },
  { name: 'Pearl', x: 58, z: 40, crop: 'sunflower', who: 26 },
];
export const FARM = 15; // half the width of one
// The field on each of those farms that you share once you have helped out, in the same order. They come after your own FIELDS.
export const LANDS = FARMS.map(({ x, z }) => [x, z + 5.1]);
const GROUNDS = [...FIELDS, ...LANDS];
export const PLOTS = GROUNDS.length * ROWS * ROWS;
export const CLUMPS = [[-2.4, -1.9], [0.1, -2.3], [2.5, -1.6], [-2.1, 1.6], [0.4, 1.4], [2.6, 2.1]]; // of weeds there, from the middle of the field
export const clumpAt = (n) => { const [x, z] = LANDS[Math.floor(n / CLUMPS.length)]; const [dx, dz] = CLUMPS[n % CLUMPS.length]; return [x + dx, z + dz]; };
export const START = { x: 0, z: 13 };

export function random(n, salt = 0) {
  let h = Math.imul(n ^ (salt * 0x9e3779b9), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Level around the ranch, hills beyond it. Same formula as heightGLSL below; keep the two in step.
function rolling(x, z) {
  const out = smooth(0, 70, Math.hypot(Math.max(Math.abs(x - 3) - 31, 0), Math.max(Math.abs(z) - 38, 0)));
  const hills = 5 * Math.sin(x * 0.021 + 1) * Math.cos(z * 0.017) + 3 * Math.sin(x * 0.043 + z * 0.031) + 5;
  return hills * out + 4.5 * (1 - smooth(5, 24, Math.hypot(x - HILL.x, z - HILL.z)));
}
export const LEVEL = [5.2, 10]; // metres from the middle of a shared field: flat up to the first, as it was from the second
export const LEVELS = LANDS.map(([x, z]) => rolling(x, z));
export function height(x, z) {
  let y = rolling(x, z);
  LANDS.forEach(([lx, lz], i) => { const d = Math.max(Math.abs(x - lx), Math.abs(z - lz)); if (d < LEVEL[1]) y = LEVELS[i] + (y - LEVELS[i]) * smooth(LEVEL[0], LEVEL[1], d); });
  return y;
}
export const plotY = (i) => (plotField(i) < FIELDS.length ? 0 : LEVELS[plotField(i) - FIELDS.length]);
export const heightGLSL = `
float landHeight(vec2 p) {
  float outside = smoothstep(0.0, 70.0, length(max(abs(p - vec2(3.0, 0.0)) - vec2(31.0, 38.0), 0.0)));
  float hills = 5.0 * sin(p.x * 0.021 + 1.0) * cos(p.y * 0.017) + 3.0 * sin(p.x * 0.043 + p.y * 0.031) + 5.0;
  float y = hills * outside + 4.5 * (1.0 - smoothstep(5.0, 24.0, distance(p, vec2(${HILL.x.toFixed(1)}, ${HILL.z.toFixed(1)}))));
  ${LANDS.map(([x, z], i) => `y = mix(${LEVELS[i].toFixed(4)}, y, smoothstep(${LEVEL[0].toFixed(1)}, ${LEVEL[1].toFixed(1)}, max(abs(p.x - ${x.toFixed(1)}), abs(p.y - ${z.toFixed(1)}))));`).join('\n  ')}
  return y;
}`;

export const PATHS = [
  [0, 15, 0, -46], [0, 7, 15, 5.4], [0, 14, -9, 15.5], [0, -8.5, 13, -7], [0, -8.5, -16, -7.5],
];
export function pathDistance(x, z) {
  let near = 1e5;
  for (const [ax, az, bx, bz] of PATHS) {
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    near = Math.min(near, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
  }
  return near;
}
export const pathGLSL = `
float pathPart(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
float pathDistance(vec2 p) {
  float d = max(abs(p.x - ${ROAD.toFixed(1)}) - 1.6, 0.0);
  ${PATHS.map((s) => `d = min(d, pathPart(p, vec2(${s[0].toFixed(1)}, ${s[1].toFixed(1)}), vec2(${s[2].toFixed(1)}, ${s[3].toFixed(1)})));`).join('\n  ')}
  return d;
}`;

// Open grass, where a tree or a bush may stand.
export function wild(x, z, margin = 0) {
  if (Math.abs(x - ROAD) < 4 + margin || pathDistance(x, z) < 2.4 + margin) return false;
  if (Math.hypot(x - HILL.x, z - HILL.z) < 17 + margin) return false;
  if (FARMS.some((f) => Math.max(Math.abs(x - f.x), Math.abs(z - f.z)) < FARM + 2 + margin)) return false;
  if (x > -12.5 - margin && x < 24 && z > -31 - margin && z < 8 + margin) return false;
  return [HOUSE, BARN, MILL].every((o) => Math.hypot(x - o.x, z - o.z) > 8 + margin);
}
