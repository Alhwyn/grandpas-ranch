// How the people in the book act: where they walk, and what they do with their hands, head and eyes, second by second.
// The seconds are those of the voice, see src/voice/times.json, so that everybody does it on the word.
const { PI, sin, cos, min, max, floor } = Math;
const ease = (t) => { const v = min(1, max(0, t)); return v * v * (3 - 2 * v); };
export const between = (a, b, t) => ease((t - a) / (b - a));

// Where along `path`, a list of [second, x, z], somebody is.
function along(path, t) {
  let i = path.findIndex(([at]) => at > t);
  if (i < 0) i = path.length;
  if (!i) return path[0].slice(1);
  if (i === path.length) return path[i - 1].slice(1);
  const [t0, x0, z0] = path[i - 1];
  const [t1, x1, z1] = path[i];
  // Even in the middle, soft at both ends.
  const u = (t - t0) / (t1 - t0);
  const k = u + sin(u * 2 * PI) * -0.11;
  return [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k];
}

// Walks somebody along a path and turns them to `face` once they stand. An angle of 0 looks at the reader.
export function walk(one, path, t, face, dt) {
  const holder = one.parent;
  const [x, z] = along(path, t);
  const [ax, az] = along(path, t + 0.05);
  const [dx, dz] = [ax - x, az - z];
  const speed = Math.hypot(dx, dz) / 0.05 / holder.userData.s;
  holder.position.x = x;
  holder.position.z = z;
  const going = speed > 0.12;
  if (one.placed) one.face(going ? dx : sin(face), going ? dz : cos(face), dt);
  else one.rotation.y = going ? Math.atan2(dx, dz) : face;
  one.placed = true;
  one.speed = going ? speed : 0;
}

// What somebody does from each second on: [second, a pose], or [second, a function of the seconds since].
export function act(one, cues, t) {
  let now = null;
  for (const cue of cues) if (t >= cue[0]) now = cue;
  one.part = now ? (typeof now[1] === 'function' ? now[1](t - now[0]) : now[1]) : {};
}

// ---- Poses ----

// One jump, with `v` from 0 to 1: down with the arms back, off the ground with the knees up, and soft on landing.
const JUMP = 0.86;
function leap(v, n) {
  const up = ease((v - 0.16) / 0.16) * (1 - ease((v - 0.74) / 0.2)); // the arms
  const air = min(1, max(0, (v - 0.3) / 0.46));
  const fly = air > 0 && air < 1;
  const arm = [0.75 - 1.0 * up, 0.35 + 2.1 * up, -0.55 + 0.35 * up];
  return {
    left: arm, right: arm,
    hop: 4 * [0.3, 0.36, 0.26][n % 3] * air * (1 - air),
    crouch: fly ? 0.17 * sin(air * PI) : v <= 0.3 ? 0.22 * sin(v / 0.3 * PI) : 0.18 * sin((v - 0.76) / 0.24 * PI),
    lean: 0.3 * (1 - up) - 0.06 * up, nod: 0.1 - 0.36 * up,
  };
}

// `left` and `right` are arms, as [forward, out to the side, elbow, wrist to the side]. Minus is forward and up.
// lean, tilt and twist are the back, look and nod the head, knee and crouch the legs, eyes how far the lids are shut.
export const POSE = {
  rest: { lean: 0.02 },
  // An old man with his thumbs in his straps.
  proud: (u) => ({ left: [-0.42, 0.3, -1.95, 0.35], right: [-0.42, 0.3, -1.95, -0.35], lean: -0.05, nod: -0.05, bounce: 0.012 * max(0, sin(u * 5)) }),
  show: (u) => ({ left: [-0.95 - 0.25 * ease(u * 2), 0.35 + 0.65 * ease(u / 1.4), -0.3], right: [-0.3, 0.2, -0.7], look: 0.35 * sin(u * 1.6), twist: 0.25 - 0.4 * ease(u / 1.4) }),
  // Palms up to the rain.
  rain: (u) => ({ left: [-0.95, 0.5, -0.65], right: [-0.95, 0.5, -0.65], lean: -0.14, nod: -0.42, tilt: 0.05 * sin(u * 2) }),
  // Three jumps for joy, then a moment to catch their breath.
  hooray: (u) => {
    const v = u % (3 * JUMP + 1.5);
    return v < 3 * JUMP ? leap((v % JUMP) / JUMP, floor(v / JUMP)) : POSE.joy(v - 3 * JUMP);
  },
  // The same for old knees: they bend, and the hat goes no higher.
  whoop: (u) => ({ left: [-0.2, 2.45 + 0.2 * sin(u * 9), -0.35], right: [-0.2, 2.45 - 0.2 * sin(u * 9), -0.35], crouch: 0.05 + 0.045 * sin(u * 9), nod: -0.2, tilt: 0.05 * sin(u * 4.5) }),
  clap: (u) => { const c = 0.2 * sin(u * 15); return { left: [-1.05, 0.02 + c, -0.9], right: [-1.05, 0.02 + c, -0.9], nod: 0.05, bounce: 0.02 * Math.abs(sin(u * 7.5)) }; },
  ask: (u) => ({ left: [-0.6, 0.55, -1.25 + 0.12 * sin(u * 6)], right: [-0.6, 0.55, -1.25 - 0.12 * sin(u * 6)], nod: -0.34, tilt: 0.1 * ease(u * 3), lean: 0.06 }),
  // Down on a knee to talk to someone small.
  kneel: (u) => ({ knee: 1, left: [-0.55, 0.12, -0.7], right: [-0.45, 0.15, -0.9], lean: 0.12, nod: 0.04 + 0.05 * sin(u * 3) }),
  pat: (u) => ({ knee: 1, left: [-0.75 - 0.18 * Math.abs(sin(u * 7)), 0.22, -0.15 - 0.35 * Math.abs(sin(u * 7))], right: [-0.2, 0.15, -0.9], lean: 0.42, nod: 0.1, twist: 0.2 }),
  wink: (u) => ({ knee: 1, left: [-0.55, 0.12, -0.8], right: [-1.1, 0.1, -1.9], lean: 0.2, nod: 0.02, tilt: 0.16 * ease(u * 4), wink: between(0.1, 0.22, u) * between(0.85, 0.65, u) }),
  giggle: (u) => ({ left: [-1.15, 0.0, -2.15], right: [-1.15, 0.0, -2.15], bounce: 0.03 * Math.abs(sin(u * 13)), tilt: 0.05 * sin(u * 6.5), eyes: 0.85, nod: 0.1 }),
  found: (u) => ({ knee: 1, left: [-0.95, 0.03, -0.35], right: [-0.95, 0.03, -0.35], lean: 0.42 * (1 - 0.6 * ease((u - 0.6) * 1.6)), nod: 0.28 }),
  // Fists in the eyes, and the shoulders go.
  cry: (u) => { const sob = sin(u * 11) * (0.55 + 0.45 * sin(u * 2.3)); return { left: [-1.42 + 0.05 * sob, -0.3, -2.2], right: [-1.42 - 0.05 * sob, -0.3, -2.2], lean: 0.2 + 0.035 * sob, nod: 0.3, bounce: 0.022 * sob, eyes: 1 }; },
  lift: () => ({ knee: 1, left: [-1.0, 0.05, -0.25], right: [-1.0, 0.05, -0.25], lean: 0.5, nod: 0.15 }),
  give: (u) => ({ knee: 1, left: [-1.25 + 0.03 * sin(u * 2), 0.04, -0.35], right: [-1.25, 0.04, -0.35], lean: 0.18, nod: 0.12 }),
  hold: (u) => ({ left: [-1.12 + 0.02 * sin(u * 2), -0.04, -0.5], right: [-1.12, -0.04, -0.5], lean: 0.08, nod: 0.28 }),
  comfort: (u) => ({ knee: 1, left: [-0.5, 0.15, -0.9], right: [-1.3 - 0.06 * sin(u * 5), 0.12, -0.12], lean: 0.12, tilt: 0.07 * sin(u * 1.4), nod: 0.06 + 0.05 * sin(u * 2.6) }),
  // Planting, down on a knee: hands in the earth, the seed let go, the soil pressed flat.
  dig: (u) => { const c = sin(u * 9); return { knee: 1, left: [-1.05 - 0.28 * c, 0.02, -0.3 - 0.3 * max(0, -c)], right: [-1.05 + 0.28 * c, 0.02, -0.3 - 0.3 * max(0, c)], lean: 0.72 + 0.04 * c, nod: 0.2 }; },
  ready: () => ({ knee: 1, left: [-1.1, -0.04, -0.75], right: [-1.1, -0.04, -0.75], lean: 0.28, nod: 0.3 }),
  sow: (u) => { const k = ease(u / 0.5); return { knee: 1, left: [-1.1, -0.04 + 0.1 * ease((u - 0.55) / 0.2), -0.75 + 0.6 * k], right: [-1.1, -0.04 + 0.1 * ease((u - 0.55) / 0.2), -0.75 + 0.6 * k], lean: 0.28 + 0.66 * k, nod: 0.25 }; },
  press: (u) => { const c = Math.abs(sin(u * 7)); return { knee: 1, left: [-1.02 - 0.3 * c, 0.05, -0.2 - 0.25 * c], right: [-1.02 - 0.3 * c, 0.05, -0.2 - 0.25 * c], lean: 0.92 - 0.05 * c, nod: 0.2 }; },
  // Waiting with it, chin in the hands, or a hand on the knee.
  wait: (u) => ({ knee: 1, left: [-1.0, -0.16, -2.05], right: [-1.0, -0.16, -2.05], lean: 0.26, nod: 0.16 + 0.03 * sin(u * 2), look: 0.0, tilt: 0.09 * sin(u * 2.1) }),
  waitOld: (u) => ({ knee: 1, left: [-0.55, 0.1, -0.6], right: [-0.95, -0.22, -1.95], lean: 0.2, nod: 0.18 + 0.06 * sin(u * 3), tilt: 0.03 }),
  awe: (u) => ({ left: [-0.8, 0.85, -0.8], right: [-0.8, 0.85, -0.8], lean: -0.16 * ease(u * 4), nod: -0.16, bounce: 0.012 * sin(u * 6) }),
  aweLow: (u) => ({ knee: 1, left: [-0.8, 0.7, -0.9], right: [-0.8, 0.7, -0.9], lean: -0.08 * ease(u * 4), nod: -0.12 }),
  // Hand over the eyes, for rain that does not come.
  search: (u) => ({ left: [-1.78, 0.42, -1.8], right: [-0.05, 0.14, -0.2], look: 0.65 * sin(u * 1.7), nod: -0.24, lean: -0.05 }),
  brow: (u) => ({ left: [-1.72, 0.05 + 0.2 * sin(u * 6), -2.0], nod: 0.12, lean: 0.08, eyes: 0.6 }),
  trudge: (u) => ({ lean: 0.24, nod: 0.38, tilt: 0.04 * sin(u * 3) }),
  plead: (u) => ({ left: [-0.85, -0.02, -1.35 + 0.08 * sin(u * 5)], right: [-0.85, -0.02, -1.35 + 0.08 * sin(u * 5)], lean: 0.16, nod: -0.08 }),
  weep: (u) => ({ left: [-1.42, -0.3, -2.2], lean: 0.24, nod: 0.36, bounce: 0.014 * sin(u * 10), eyes: 1 }),
  headshake: (u) => ({ left: [-0.35, 0.7, -1.35, 1.0], lean: 0.1, nod: 0.24, look: 0.4 * sin(u * 3.4), eyes: 0.5 }),
  despair: (u) => ({ left: [-2.3, 0.42, -1.75], right: [-2.3, 0.42, -1.75], lean: 0.16, nod: 0.26, tilt: 0.06 * sin(u * 2) }),
  heart: (u) => ({ right: [-0.72, -0.3, -1.75], left: [-0.1, 0.14, -0.25], lean: 0.08, nod: 0.08 + 0.04 * sin(u * 2.4) }),
  shush: (u) => ({ right: [-1.18, -0.2, -2.12], left: [-0.1, 0.16, -0.3], lean: 0.12, nod: 0.02, tilt: 0.06, look: 0.12 * sin(u * 1.4) }),
  write: (u) => ({ right: [-1.5 + 0.2 * sin(u * 13), 0.06 + 0.12 * sin(u * 7.3), -0.3 - 0.18 * sin(u * 13 + 1)], left: [-0.2, 0.55, -1.5, 1.0], lean: 0.13, nod: 0.1 + 0.08 * sin(u * 2), twist: 0.12 }),
  joy: (u) => ({ left: [-0.9, -0.1, -1.7], right: [-0.9, -0.1, -1.7], bounce: 0.03 * Math.abs(sin(u * 7)), nod: -0.05, tilt: 0.04 * sin(u * 3.5) }),
  // The last of it leaves him, and he goes down with it.
  spent: (u) => ({ knee: ease((u - 1.2) / 1.2), right: [-0.62 * ease(u), -0.24, -1.6 * ease(u) - 0.1], left: [-0.35 * ease((u - 1.2) / 1.2), 0.2, -0.35], lean: 0.18 * ease(u) + 0.3 * ease((u - 1.8) / 1.4), nod: 0.1 + 0.36 * ease((u - 2) / 1.6), eyes: ease((u - 2.4) / 1.4) }),
  // With the arm on the reader's side, which depends on where they look.
  byeRight: (u) => ({ left: [-2.2, 0.75 + 0.1 * sin(u * 8), -0.12, 0.35 * sin(u * 8)], right: [-0.05, 0.14, -0.2], nod: -0.1, tilt: 0.04 }),
  byeLeft: (u) => ({ right: [-2.2, 0.75 + 0.1 * sin(u * 8), -0.12, 0.35 * sin(u * 8)], nod: -0.1, tilt: -0.04 }),
  // The hand is still up when there is nobody left to see it.
  lower: (u) => ({ left: [-2.2 + 2.0 * ease((u - 0.3) / 1.8), 0.75 - 0.55 * ease((u - 0.3) / 1.8), -0.2], lean: 0.1 * ease(u / 2), nod: 0.32 * ease((u - 1) / 1.4), eyes: 0.4 * ease((u - 1.2) / 1.2) }),
  cups: (u) => ({ left: [-0.72, 0.1, -0.95], right: [-0.72, 0.1, -0.95], lean: 0.05, nod: 0.14 + 0.01 * sin(u) }),
  setDown: (u) => ({ left: [-1.0, 0.06, -0.35], right: [-1.0, 0.06, -0.35], lean: 0.3 * between(0, 0.3, u) * between(0.95, 0.6, u), nod: 0.24 }),
  sigh: (u) => ({ lean: 0.15 * ease(u / 1.2) - 0.05 * sin(min(PI, u * 2.6)), nod: 0.3 * ease(u / 1.2), left: [-0.06, 0.12, -0.2], right: [-0.06, 0.12, -0.2], eyes: 0.45 * ease(u / 1.4) }),
  around: (u) => ({ look: 0.75 * sin(u * 1.5), nod: -0.14, lean: -0.03, right: [-0.1, 0.16, -0.3] }),
  cower: (u) => ({ crouch: 0.16, left: [-2.35, 0.5, -1.5], right: [-2.35, 0.5, -1.5], lean: 0.26, nod: 0.2, tilt: 0.02 * sin(u * 31), eyes: 0.9 }),
  aghast: (u) => ({ left: [-2.2, 0.55, -2.0], right: [-2.2, 0.55, -2.0], lean: -0.1, nod: -0.28, tilt: 0.05 * sin(u * 3) }),
  // Bent over the seed, so that nobody sees it.
  shelter: (u) => ({ knee: 1, left: [-1.0, 0.0, -0.75], right: [-1.0, 0.0, -0.75], lean: 0.34, nod: 0.16, look: 0.5 * sin(u * 1.2) }),
};
