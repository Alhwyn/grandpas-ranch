// The shader functions of the WebGPU version. Each says in WGSL what its namesake says in GLSL in src/look.js,
// src/models.js, src/place.js, src/valley.js or src/world.js; change both together.
import { Color } from 'three';
import { FIELDS, LANDS, FARMS, FARM, FIELD, ROWS, GAP, HILL, ROAD, CART, TREE, LEVEL, LEVELS, PATHS } from '../place.js';
import { LOOK } from '../look.js';

const f = (v, digits = 4) => Number(v).toFixed(digits);
export const paint = (hex) => { const { r, g, b } = new Color(hex); return `vec3f(${f(r)}, ${f(g)}, ${f(b)})`; };

// WGSL has no smoothstep that runs downhill, and no mod for numbers below zero.
export const basics = `
fn ease(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
fn wrap3(x: vec3f, y: vec3f) -> vec3f { return x - y * floor(x / y); }
fn hash21(at: vec2f) -> f32 { var p = fract(at * vec2f(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
fn noise2(p: vec2f) -> f32 {
  let i = floor(p); var f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2f(1, 0)), f.x), mix(hash21(i + vec2f(0, 1)), hash21(i + vec2f(1, 1)), f.x), f.y);
}
fn hash31(at: vec3f) -> f32 { var p = fract(at * vec3f(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
fn noise3(p: vec3f) -> f32 {
  let i = floor(p); var f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3f(1, 0, 0)), f.x), mix(hash31(i + vec3f(0, 1, 0)), hash31(i + vec3f(1, 1, 0)), f.x), f.y),
    mix(mix(hash31(i + vec3f(0, 0, 1)), hash31(i + vec3f(1, 0, 1)), f.x), mix(hash31(i + vec3f(0, 1, 1)), hash31(i + vec3f(1, 1, 1)), f.x), f.y), f.z);
}`;

const warm = new Color(LOOK.hazeSun);
const plain = new Color(LOOK.haze);
export const haze = `
fn hazeToward(haze: vec3f, sunward: f32) -> vec3f {
  return mix(haze, haze * vec3f(${['r', 'g', 'b'].map((k) => f(warm[k] / plain[k])).join(', ')}), pow(max(sunward, 0.0), 3.0) * 0.85);
}`;

// The last step of every material that stands in the haze. The color is already as the screen shows it.
export const air = `
fn intoAir(color: vec3f, there: vec3f, eye: vec3f, sun: vec3f, hazeColor: vec3f, reach: vec2f, wake: vec4f, vale: vec4f, more: vec2f) -> vec3f {
  let away = there - eye;
  let far = length(away);
  let haze = hazeToward(hazeColor, dot(away / max(far, 0.001), sun));
  let shown = select(pow(haze, vec3f(0.41666)) * 1.055 - 0.055, haze * 12.92, haze <= vec3f(0.0031308));
  var c = mix(color, shown, ease(reach.x, reach.y, far));
  if (wake.w <= 0.0 && more.x <= 0.0) { return c; }
  let at = there.xz;
  let from_ = distance(at, wake.xy);
  let soft = 1.5 + wake.z * 0.16;
  var asleep = wake.w * ease(wake.z - soft, wake.z + soft, from_);
  ${FARMS.map(({ x, z }, i) => `asleep *= 1.0 - ${i < 4 ? `vale[${i}]` : 'more.y'} * ease(34.0, 14.0, distance(at, vec2f(${f(x)}, ${f(z)})));`).join('\n  ')}
  let light = dot(c, vec3f(0.3, 0.55, 0.15));
  c = mix(c, vec3f(light) * vec3f(0.93, 0.93, 1.0) * 0.94, asleep);
  let edge = (from_ - wake.z) / (0.8 + wake.z * 0.05);
  return c + vec3f(1.0, 0.78, 0.35) * more.x * exp(-edge * edge) * (0.35 + 0.65 * light);
}`;

export const height = `
fn landHeight(p: vec2f) -> f32 {
  let outside = ease(0.0, 70.0, length(max(abs(p - vec2f(3.0, 0.0)) - vec2f(31.0, 38.0), vec2f(0.0))));
  let hills = 5.0 * sin(p.x * 0.021 + 1.0) * cos(p.y * 0.017) + 3.0 * sin(p.x * 0.043 + p.y * 0.031) + 5.0;
  var y = hills * outside + 4.5 * (1.0 - ease(5.0, 24.0, distance(p, vec2f(${f(HILL.x)}, ${f(HILL.z)}))));
  ${LANDS.map(([x, z], i) => `y = mix(${f(LEVELS[i])}, y, ease(${f(LEVEL[0])}, ${f(LEVEL[1])}, max(abs(p.x - ${f(x)}), abs(p.y - ${f(z)}))));`).join('\n  ')}
  return y;
}
fn landNormal(p: vec2f) -> vec3f {
  return normalize(vec3f(landHeight(p - vec2f(1, 0)) - landHeight(p + vec2f(1, 0)), 2.0, landHeight(p - vec2f(0, 1)) - landHeight(p + vec2f(0, 1))));
}`;

// `open` holds uOpen (${FIELDS.length + LANDS.length} numbers) and then uFree (${FARMS.length}); `beds` holds uBeds. See \`lists\` in index.js.
const FREE = FIELDS.length + LANDS.length;
const get = (name, i) => `${name}[${Math.floor(i / 4)}][${i % 4}]`;
const edge = `(1.0 - ease(-0.25, 0.15, d + noise2(p * 2.1) * 0.35 - 0.17))`;
export const land = `
fn pathPart(p: vec2f, a: vec2f, b: vec2f) -> f32 { let d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
fn pathAt(p: vec2f) -> f32 {
  var d = max(abs(p.x - ${f(ROAD)}) - 1.6, 0.0);
  ${PATHS.map((s) => `d = min(d, pathPart(p, vec2f(${f(s[0])}, ${f(s[1])}), vec2f(${f(s[2])}, ${f(s[3])})));`).join('\n  ')}
  return 1.0 - ease(0.9, 1.5, d + noise2(p * 1.3) * 0.7 - 0.35);
}
fn farmAt(p: vec2f, open: mat4x4f) -> vec2f {
  var found = vec2f(0.0);
  ${FARMS.map(({ x, z }, i) => `{ let q = abs(p - vec2f(${f(x)}, ${f(z)})); let part = 1.0 - ease(${f(FARM - 0.8)}, ${f(FARM + 0.6)}, max(q.x, q.y) + noise2(p * 0.7) * 1.2); found += vec2f(part, ${get('open', FREE + i)} * part); }`).join('\n  ')}
  return found;
}
fn farmColor(p: vec2f, free: f32) -> vec3f {
  let line = 0.5 + 0.5 * sin(p.y * 1.6535);
  let dead = mix(vec3f(0.17, 0.155, 0.15), vec3f(0.27, 0.25, 0.23), noise2(p * 0.5) * 0.6 + line * 0.4);
  return mix(dead, mix(${paint(LOOK.soil[1])}, ${paint('#a9b94c')}, 0.35 + line * 0.65), free);
}
fn fieldAt(p: vec2f, open: mat4x4f, bedsIn: mat4x4f) -> vec2f {
  var beds = bedsIn;
  var found = vec2f(0.0);
  {
    let at = p - vec2f(${f(FIELDS[0][0])}, ${f(FIELDS[0][1])});
    if (max(abs(at.x), abs(at.y)) < ${f(FIELD + 0.6)}) {
      var dug = 0.0;
      let rough = noise2(p * 2.1) * 0.35 - 0.17;
      for (var k = 0; k < ${ROWS * ROWS}; k++) {
        let bed = (vec2f(f32(k % ${ROWS}), f32(k / ${ROWS})) - ${f((ROWS - 1) / 2)}) * ${f(GAP)};
        let d = max(abs(at.x - bed.x), abs(at.y - bed.y)) - ${f(GAP / 2 + 0.3)};
        dug = max(dug, beds[k / 4][k % 4] * (1.0 - ease(-0.25, 0.15, d + rough)));
      }
      let d = max(abs(at.x), abs(at.y)) - ${f(FIELD)};
      found += vec2f(dug, max(0.0, ${edge} - dug));
    }
  }
  ${[...FIELDS, ...LANDS].map(([x, z], i) => !i ? '' : `{ let d = max(abs(p.x - ${f(x)}), abs(p.y - ${f(z)})) - ${f(FIELD)}; let one = ${get('open', i)}; found += vec2f(one, (1.0 - one)${i < FIELDS.length ? '' : ` * ${get('open', FREE + i - FIELDS.length)}`}) * ${edge}; }`).join('\n  ')}
  return found;
}
fn landColor(p: vec2f, open: mat4x4f, beds: mat4x4f) -> vec3f {
  let broad = noise2(p * 0.07) * 0.6 + noise2(p * 0.31) * 0.4;
  var color = mix(${paint(LOOK.meadow[0])}, ${paint(LOOK.meadow[1])}, ease(0.2, 0.8, broad));
  let away = ease(62.0, 80.0, length(p - vec2f(3.0, -5.0)));
  if (away > 0.0) {
    let bent = p + vec2f(sin(p.y * 0.013) * 16.0, sin(p.x * 0.011) * 16.0);
    let cell = floor(bent / vec2f(44.0, 36.0));
    let inside = abs(fract(bent / vec2f(44.0, 36.0)) - 0.5) * vec2f(44.0, 36.0);
    let pick = hash21(cell + 7.3);
    let rows = 0.5 + 0.5 * sin(select(bent.y, bent.x, pick > 0.5) * 2.2);
    var crop = ${paint('#8fa84a')};
    if (pick < 0.25) { crop = ${paint('#d9b04e')}; } else if (pick < 0.45) { crop = ${paint('#7f9a42')}; } else if (pick < 0.62) { crop = ${paint('#a98457')}; } else if (pick < 0.78) { crop = ${paint('#b9b85a')}; }
    crop *= 0.9 + rows * 0.16;
    let hedge = 1.0 - ease(0.6, 1.6, min(22.0 - inside.x, 18.0 - inside.y));
    color = mix(color, mix(crop, ${paint('#5d7436')}, hedge), away * 0.85);
  }
  let farm = farmAt(p, open);
  if (farm.x > 0.0) { color = mix(color, farmColor(p, farm.y / farm.x), farm.x); }
  let field = fieldAt(p, open, beds);
  color = mix(color, mix(${paint(LOOK.weeds[0])}, ${paint(LOOK.weeds[1])}, noise2(p * 0.9)), field.y * 0.8);
  color = mix(color, mix(${paint(LOOK.path[0])}, ${paint(LOOK.path[1])}, noise2(p * 0.9)), pathAt(p));
  return mix(color, mix(${paint(LOOK.soil[0])}, ${paint(LOOK.soil[1])}, 0.35 + noise2(p * 1.7) * 0.65), field.x);
}
fn lawnAt(at: vec2f, open: mat4x4f, beds: mat4x4f) -> vec2f {
  let field = fieldAt(at, open, beds);
  let path = pathAt(at);
  var size = (0.55 + noise2(at * 0.35) * 0.8) * (1.0 - path) * (1.0 - field.x) * (1.0 + field.y * 0.9) * (1.0 - farmAt(at, open).x * 0.8);
  size *= mix(0.12, 1.0, ease(1.6, 3.0, distance(at, vec2f(${f(CART.x + 0.4)}, ${f(CART.z + 0.7)}))));
  size *= mix(0.1, 1.0, ease(0.7, 1.6, distance(at, vec2f(${f(TREE.x)}, ${f(TREE.z)}))));
  return vec2f(size, path);
}
fn snowOn(color: vec3f, p: vec2f, bare: f32, snow: f32) -> vec3f {
  if (snow <= 0.0) { return color; }
  let drift = ease(1.0 - snow, 1.35 - snow, noise2(p * 0.45) * 0.55 + noise2(p * 1.9) * 0.3 + 0.3);
  return mix(color, vec3f(0.80, 0.87, 0.97), drift * 0.85 * (1.0 - bare));
}
fn onMap(uv: vec2f) -> bool { return uv.x > 0.002 && uv.y > 0.002 && uv.x < 0.998 && uv.y < 0.998; }
// What the painted map says of a spot, or for one off its edge what the map would have said.
fn landHere(map: vec4f, p: vec2f, uv: vec2f, open: mat4x4f, beds: mat4x4f) -> vec4f {
  if (onMap(uv)) { return map; }
  return vec4f(landColor(p, open, beds), 0.0);
}
fn lawnHere(map: vec4f, p: vec2f, uv: vec2f, open: mat4x4f, beds: mat4x4f) -> vec2f {
  if (onMap(uv)) { return map.xy; }
  return lawnAt(p, open, beds);
}`;

export const ground = `
fn groundColor(map: vec4f, lawn: vec4f, p: vec2f, uv: vec2f, off: f32, open: mat4x4f, beds: mat4x4f, snow: f32) -> vec4f {
  let here = landHere(map, p, uv, open, beds);
  var path = lawn.g;
  if (!onMap(uv)) { path = pathAt(p); }
  let near = 1.0 - ease(15.0, 80.0, off);
  let dug = here.a;
  let furrow = 0.5 + 0.5 * sin(p.y * 3.6960 + 0.9);
  var c = snowOn(here.rgb, p, max(path, dug), snow);
  if (near > 0.0) { c *= 1.0 + (noise2(p * 3.1) * 0.6 + noise2(p * 9.0) * 0.4 - 0.5) * 0.3 * near; }
  c *= mix(1.0, 0.8 + furrow * 0.3, dug);
  let bare = max(dug, path * 0.35);
  if (off < 18.0 && bare > 0.0) {
    let crumbs = noise2(p * 13.0) * 0.45 + noise2(mat2x2f(0.8, 0.6, -0.6, 0.8) * p * 31.0) * 0.35 + noise2(mat2x2f(0.6, 0.8, -0.8, 0.6) * p * 70.0) * 0.2;
    c *= 1.0 + (ease(0.25, 0.75, crumbs) - 0.55) * 0.75 * bare * (1.0 - ease(3.0, 18.0, off));
  }
  return vec4f(c, 1.0);
}`;

export const blade = `
fn grassBlade(corner: vec3f, spot: vec4f, at: vec2f, centre: vec2f, tall: f32, stands: f32, time: f32, reach: vec2f, origin: vec3f) -> vec3f {
  let size = tall * (0.75 + spot.z * 0.9) * (1.0 - ease(reach.x, reach.y, distance(at, centre))) * stands;
  let turn = spot.w * 6.28;
  var blade = mat2x2f(cos(turn), sin(turn), -sin(turn), cos(turn)) * corner.xz * size;
  let gust = sin(time * 1.6 + at.x * 0.35 + at.y * 0.2) * 0.5 + sin(time * 3.1 + at.x * 1.1) * 0.2;
  blade += vec2f(0.9, 0.3) * gust * corner.y * corner.y * size * 0.9;
  return vec3f(at.x + blade.x, landHeight(at + blade) + corner.y * size - 0.02, at.y + blade.y) - origin;
}`;

export const sky = `
fn ridge(a: f32, n: f32, seed: f32) -> f32 {
  let p = vec2f(cos(a), sin(a)) * n + seed;
  return noise2(p) * 0.6 + noise2(p * 2.3) * 0.28 + noise2(p * 5.1) * 0.12;
}
fn skyColor(direction: vec3f, sun: vec3f, hazeColor: vec3f, grey: f32, bow: f32, dusk: f32, flash: f32, sleep: f32, time: f32) -> vec4f {
  let d = normalize(direction);
  let s = max(dot(d, sun), 0.0) * (1.0 - grey);
  let haze = hazeToward(hazeColor, s);
  var color = mix(haze, ${paint(LOOK.skyMid)}, ease(0.03, 0.26, d.y));
  color = mix(color, ${paint(LOOK.skyHigh)}, ease(0.2, 0.85, d.y));
  color = mix(color, mix(haze, vec3f(0.36, 0.42, 0.48), ease(0.0, 0.5, d.y)), grey * 0.85);
  color += ${paint(LOOK.hazeSun)} * (pow(s, 7.0) * 0.32 + pow(s, 60.0) * 0.4);
  color = mix(color, vec3f(1.0, 0.95, 0.8), ease(0.9982, 0.9988, s));
  let arc = acos(clamp(dot(d, normalize(vec3f(0.16, -0.12, -1.0))), -1.0, 1.0));
  let band = (arc - 0.55) / 0.075;
  let colors = clamp(vec3f(1.6 - abs(band - 1.0) * 3.2, 1.35 - abs(band - 0.55) * 3.4, 1.45 - abs(band - 0.12) * 3.4), vec3f(0.0), vec3f(1.0)) + vec3f(0.5, 0.0, 0.5) * ease(0.12, 0.0, abs(band + 0.02));
  color += colors * bow * 0.42 * ease(0.02, 0.2, d.y);
  let a = atan2(d.z, d.x);
  let soft = 0.0015;
  let h1 = 0.10 + ridge(a, 3.2, 3.0) * 0.13;
  let h2 = 0.06 + ridge(a, 4.6, 17.0) * 0.11;
  let h3 = 0.02 + ridge(a, 7.0, 41.0) * 0.09;
  let r1 = mix(${paint(LOOK.ridges[0])}, vec3f(1.0, 0.96, 0.9), ease(h1 - 0.035 - noise2(vec2f(a * 40.0, 1.0)) * 0.03, h1 - 0.02, d.y) * ease(0.158, 0.178, h1) * 0.6);
  color = mix(color, mix(haze, r1, 0.75), ease(h1 + soft, h1 - soft, d.y));
  color = mix(color, mix(haze, ${paint(LOOK.ridges[1])}, ease(-0.02, h2, d.y) * 0.8), ease(h2 + soft, h2 - soft, d.y));
  color = mix(color, mix(haze, ${paint(LOOK.ridges[2])}, ease(-0.03, h3, d.y) * 0.75), ease(h3 + soft, h3 - soft, d.y));
  color = mix(haze, color, ease(-0.01, 0.035, d.y));
  if (dusk > 0.0) {
    let night = mix(vec3f(0.42, 0.16, 0.42), vec3f(0.015, 0.02, 0.10), ease(0.0, 0.55, d.y));
    let top = max(h1, max(h2, h3));
    let land = ease(top + soft, top - soft, d.y);
    var far = mix(night, vec3f(0.10, 0.08, 0.22), land);
    let grid = vec2f(a * 34.0, d.y * 60.0);
    let cell = floor(grid);
    let own = hash21(cell);
    let off = fract(grid) - vec2f(0.5) - 0.62 * (vec2f(hash21(cell + 3.1), hash21(cell + 9.7)) - 0.5);
    let star = step(0.84, own) * ease(0.05 + 0.13 * hash21(cell + 5.3), 0.0, length(off * vec2f(sqrt(max(0.0, 1.0 - d.y * d.y)), 1.0))) * (0.55 + 0.45 * sin(time * 2.0 + own * 90.0));
    let milky = ease(0.35, 0.0, abs(dot(d, normalize(vec3f(0.7, -0.45, 0.35))))) * noise2(d.xz * 7.0 + d.y * 3.0);
    far += (1.0 - land) * (vec3f(1.0, 0.95, 0.85) * star * 1.3 * ease(0.95, 0.7, d.y) + vec3f(0.30, 0.16, 0.45) * milky * 0.6);
    color = mix(color, far, dusk);
  }
  color += vec3f(0.55, 0.62, 0.85) * flash * (0.4 + 0.6 * d.y);
  return vec4f(mix(color, vec3f(dot(color, vec3f(0.3, 0.55, 0.15))) * vec3f(0.9, 0.9, 0.98), sleep), 1.0);
}`;

// ---- Sculpted things ----

export const pores = `
fn grain(p: vec3f, much: f32) -> f32 {
  if (much <= 0.0) { return 0.5; }
  return noise3(p * vec3f(95.0, 34.0, 95.0)) * 0.55 + noise3(p * 40.0) * 0.6 - ease(0.62, 0.86, noise3(p * 210.0)) * 0.5;
}`;
export const plates = `
fn grain(at: vec3f, much: f32) -> f32 {
  if (much <= 0.0) { return 0.5; }
  let p = at * 58.0;
  let i = floor(p); let f = fract(p);
  var one = 9.0; var two = 9.0;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) { for (var z = -1; z <= 1; z++) {
    let o = vec3f(f32(x), f32(y), f32(z));
    let d = length(o + 0.25 + 0.5 * vec3f(hash31(i + o), hash31(i + o + 9.1), hash31(i + o + 23.7)) - f);
    if (d < one) { two = one; one = d; } else if (d < two) { two = d; }
  } } }
  return ease(0.0, 0.22, two - one) * (1.0 - 0.35 * one);
}`;
// The surface tilts with the grain, as measured across the screen.
export const tilt = `
fn tilted(there: vec3f, n: vec3f, tall: f32, much: f32) -> vec3f {
  let across = dpdx(there); let up = dpdy(there);
  let slope = vec2f(dpdx(tall), dpdy(tall)) * much;
  let r1 = cross(up, n); let r2 = cross(n, across);
  let area = dot(across, r1);
  let bent = normalize(abs(area) * n - sign(area) * (slope.x * r1 + slope.y * r2));
  return select(n, bent, much > 0.0 && abs(area) > 1e-20);
}`;

export const crop = `
fn cropMarks(own: vec3f, luck: f32, up: f32) -> vec4f {
  let marks = floor(floor(max(luck, 0.0) + 0.5) / 4.0);
  if (marks < 0.5) { return vec4f(0.0); }
  let chill = floor(marks / 2.0) % 2.0; let ice = floor(marks / 4.0) % 2.0; let shock = floor(marks / 8.0) % 2.0; let star = floor(marks / 16.0);
  let rough = noise3(own * 38.0);
  let frost = max(chill, ice * 0.62) * ease(0.2, 0.8, up * 0.75 + rough * 0.75 - 0.15) * (1.0 - 0.6 * max(shock, star));
  return vec4f(frost, (marks % 2.0) * ease(0.70, 0.76, noise3(own * 62.0)), rough, marks);
}
fn cropColor(color: vec3f, luck: f32, spot: vec3f, own: vec3f, time: f32, told: vec4f) -> vec3f {
  let bright = dot(color, vec3f(0.35, 0.5, 0.15));
  let code = floor(max(luck, 0.0) + 0.5);
  var c = mix(color, mix(vec3f(0.16, 0.30, 0.04), vec3f(0.50, 0.68, 0.22), ease(0.02, 0.6, bright)), clamp(-luck, 0.0, 1.0) * 0.85);
  let kind = code % 4.0;
  if (kind > 1.5) { c = (0.52 + 0.48 * cos(6.283 * (spot.y * 1.6 + spot.x * 0.9 + time * 0.35 + vec3f(0.0, 0.33, 0.67)))) * (0.5 + bright); }
  else if (kind > 0.5) { c = mix(vec3f(0.62, 0.24, 0.01), vec3f(0.95, 0.5, 0.03), ease(0.02, 0.6, bright)); }
  let marks = told.w;
  if (marks > 0.5) {
    if (floor(marks / 4.0) % 2.0 > 0.5) { c = mix(c * vec3f(0.55, 0.85, 1.0), vec3f(0.10, 0.50, 0.92), 0.55 + 0.2 * told.z); }
    if (floor(marks / 8.0) % 2.0 > 0.5) { c = mix(c, vec3f(1.0, 0.72, 0.02), 0.62); }
    if (marks > 15.5) { c = mix(c, mix(vec3f(0.04, 0.02, 0.30), vec3f(0.40, 0.04, 0.50), noise3(own * 14.0 + time * 0.12)), 0.78); }
    c = mix(c, vec3f(0.86, 0.94, 1.0), told.x * 0.9);
    c *= 1.0 - (marks % 2.0) * 0.22 + told.y * 0.30;
  }
  return c;
}
fn cropGlow(diffuse: vec3f, luck: f32, spot: vec3f, own: vec3f, time: f32, told: vec4f, n: vec3f, eye: vec3f, sun: vec3f) -> vec3f {
  var light = vec3f(0.0);
  let gleam = max(dot(reflect(-sun, n), eye), 0.0);
  if (floor(max(luck, 0.0) + 0.5) % 4.0 > 0.5) {
    let glint = pow(0.5 + 0.5 * sin(time * 2.6 + spot.y * 9.0 + spot.x * 5.0), 14.0);
    light += diffuse * 0.1 + vec3f(1.0, 0.8, 0.4) * (pow(gleam, 12.0) * 0.6 + glint * 0.25);
  }
  let marks = told.w;
  if (marks > 0.5) {
    let edge = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 2.5);
    light += (marks % 2.0) * vec3f(0.9, 0.97, 1.0) * (pow(gleam, 60.0) * 0.9 + told.y * pow(gleam, 6.0) * 0.4 + edge * 0.12);
    light += told.x * vec3f(0.7, 0.85, 1.0) * step(0.93, noise3(own * 130.0 + floor(time * 2.0) * 0.31)) * 0.8;
    light += (floor(marks / 4.0) % 2.0) * vec3f(0.45, 0.80, 1.0) * (edge * 0.30 + pow(gleam, 30.0) * 0.8);
    if (floor(marks / 8.0) % 2.0 > 0.5) {
      let tick = floor(time * 11.0);
      let arc = ease(0.05, 0.0, abs(noise3(own * 19.0 + tick * 1.7) - 0.5)) * step(0.2, fract(sin(tick * 12.9) * 43.7)) + 0.7 * ease(0.035, 0.0, abs(noise3(own * 31.0 - floor(time * 7.0) * 2.3) - 0.5));
      light += vec3f(0.45, 0.80, 1.0) * arc * 1.8 + vec3f(0.35, 0.70, 1.0) * edge * 0.7;
    }
    if (marks > 15.5) {
      let mine = hash31(floor(own * 46.0) + 0.5);
      let star = step(0.90, mine) * ease(0.42, 0.05, length(fract(own * 46.0) - 0.5)) * (0.35 + 0.65 * sin(time * 3.0 + mine * 400.0));
      light += vec3f(1.0, 0.95, 0.8) * max(star, 0.0) * 2.2 + mix(vec3f(1.0, 0.25, 0.85), vec3f(0.3, 0.6, 1.0), 0.5 + 0.5 * sin(time + spot.x)) * (edge * 0.9 + 0.05);
    }
  }
  return light;
}`;

// The color of one layer of fur. It gives up the points between the hairs.
export const hair = `
fn hairColor(color: vec3f, own: vec3f, high: f32, long: f32, across: f32, hairs: f32, cover: f32) -> vec3f {
  let at = (own + 0.0035 * sin(own.yzx * 74.0 + 2.0 * sin(own.zxy * 41.0))) * hairs;
  let blur = ease(0.35, 0.95, across * hairs * 0.75);
  let cell = floor(at);
  let one = hash31(cell); let two = hash31(cell + 17.3); let three = hash31(cell + 41.7);
  let lock = noise3(own * hairs * 0.13);
  let tall = mix((0.55 + 0.45 * one) * (0.62 + 0.55 * lock), 0.45 + 0.25 * lock, blur);
  let thin = 1.0 - high / tall;
  if (long < 0.004 || (cover < 1.0 && three > cover) || thin < 0.0 || length(at - cell - vec3f(0.35) - 0.3 * vec3f(one, two, three)) > 0.20 + 0.40 * sqrt(max(thin, 0.0)) + blur * 2.0) { discard; }
  let shade = mix(select(0.42, 0.95, cover < 1.0), 1.16, ease(0.0, 0.75, high)) * (0.80 + 0.34 * two) * (0.86 + 0.26 * lock);
  return color * mix(shade, mix(0.78, 1.0, high) * (0.90 + 0.18 * lock), blur);
}
fn hairLean(own: vec3f, across: f32, hairs: f32) -> vec3f {
  let cell = floor((own + 0.0035 * sin(own.yzx * 74.0 + 2.0 * sin(own.zxy * 41.0))) * hairs);
  return (vec3f(hash31(cell), hash31(cell + 17.3), hash31(cell + 41.7)) - 0.5) * (1.0 - ease(0.35, 0.95, across * hairs * 0.75));
}`;

export const leaf = `
fn leafColor(color: vec3f, spot: vec3f, leaf: f32, off: f32) -> vec3f {
  var c = color;
  let near = 1.0 - ease(30.0, 90.0, off);
  let round = atan2(spot.z, spot.x);
  let dabAt = vec2f(round * 3.2, spot.y * 2.6);
  let dab = noise2(dabAt * 2.2) * 0.6 + noise2(dabAt * 5.0 + spot.xz) * 0.4;
  c *= 1.0 + (dab - 0.5) * mix(0.35, 0.75, max(leaf, 0.0)) * near;
  if (leaf < -0.5) {
    var grain = vec2f(round * 4.6, spot.y * 1.15);
    grain.x += (noise2(spot.xy * 1.6) - 0.5) * 1.3;
    let groove = abs(noise2(grain) - 0.5) * 2.0;
    let fine = noise2(grain * vec2f(3.1, 5.0));
    c *= mix(1.0, mix(0.42, 1.18, ease(0.02, 0.3, groove)) * (0.82 + fine * 0.36), near);
    let moss = ease(0.75, 0.1, spot.y + noise2(grain * 1.7) * 0.5) * 0.55;
    c = mix(c, vec3f(0.16, 0.2, 0.05), moss * near);
    c *= mix(1.0, 0.24, ease(2.1, 3.5, spot.y + length(spot.xz) * 0.5));
  }
  return c;
}`;

// ---- The story's sky and light ----

export const night = `
fn hashN(at: vec2f) -> f32 { var p = fract(at * vec2f(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
fn noiseN(p: vec2f) -> f32 { let i = floor(p); var f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hashN(i), hashN(i + vec2f(1, 0)), f.x), mix(hashN(i + vec2f(0, 1)), hashN(i + vec2f(1, 1)), f.x), f.y); }
fn cloudN(p: vec2f) -> f32 { return noiseN(p) * 0.5 + noiseN(p * 2.1) * 0.28 + noiseN(p * 4.3) * 0.15 + noiseN(p * 9.0) * 0.07; }
fn starsN(p: vec2f, share: f32, time: f32) -> f32 {
  let i = floor(p); let f = fract(p);
  let one = hashN(i);
  if (one > share) { return 0.0; }
  let c = 0.25 + 0.5 * vec2f(hashN(i + 3.1), hashN(i + 7.7));
  let d = length(f - c); let size = 0.05 + 0.07 * hashN(i + 1.9);
  let blink = 0.65 + 0.35 * sin(time * (0.8 + 2.4 * hashN(i + 5.0)) + one * 90.0);
  return (ease(size, 0.0, d) + 0.22 * ease(size * 3.5, 0.0, d)) * blink;
}
fn storySky(at: vec2f, high: vec3f, low: vec3f, stars: f32, time: f32) -> vec4f {
  let p = (at - vec2f(0.5, 0.0)) * vec2f(2.6, 1.0);
  var color = mix(low, high, ease(0.11, 0.30, at.y + 0.05 * (cloudN(p * 3.0 + time * 0.01) - 0.5)));
  let across = p.y - 0.235 - p.x * 0.10;
  let band = exp(-across * across * 420.0);
  let milk = band * (0.25 + 0.95 * cloudN(p * 5.0 + 4.0));
  color += stars * milk * mix(vec3f(0.16, 0.17, 0.38), vec3f(0.42, 0.26, 0.42), cloudN(p * 3.0 + 9.0)) * 0.75;
  let lights = starsN(p * 26.0, 0.30, time) + 0.75 * starsN(p * 47.0 + 11.0, 0.24 + 0.35 * band, time) + 0.5 * starsN(p * 80.0 + 5.0, 0.16 + 0.45 * band, time);
  color += stars * ease(0.02, 0.22, at.y) * lights * mix(vec3f(1.0, 0.90, 0.74), vec3f(0.72, 0.84, 1.0), noiseN(p * 17.0));
  return vec4f(color, 1.0);
}`;
export const beam = `
fn beamColor(at: vec2f, color: vec3f, much: f32, time: f32, seed: f32) -> vec4f {
  let side = ease(0.0, 0.5, at.x) * ease(1.0, 0.5, at.x);
  let ray = 0.62 + 0.38 * sin(at.x * 21.0 + seed + sin(time * 0.23 + seed) * 2.0) * sin(at.x * 9.0 - time * 0.17);
  return vec4f(color * much * side * ray * ease(0.0, 0.35, at.y) * ease(1.0, 0.55, at.y) * 0.30, 1.0);
}`;

export const drop = `
fn dropAt(drop: vec3f, eye: vec3f, time: f32, snow: f32) -> vec3f {
  let room = vec3f(24.0, 13.0, 24.0);
  var p = drop * room - vec3f(0.0, time * mix(15.0 + drop.x * 4.0, 1.5 + drop.x, snow), 0.0);
  let drift = snow * vec2f(sin(time * 0.9 + drop.y * 40.0), cos(time * 0.7 + drop.x * 40.0)) * 0.6;
  p += vec3f(drift.x, 0.0, drift.y);
  return eye + wrap3(p - eye, room) - room * vec3f(0.5, 0.4, 0.5);
}
fn dropColor(at: vec2f, up: f32, much: f32, snow: f32) -> vec4f {
  return mix(vec4f(0.86, 0.92, 0.96, much * 0.42 * (1.0 - up * 0.7)), vec4f(1.0, 1.0, 1.0, much * ease(1.0, 0.35, length(at))), snow);
}`;
