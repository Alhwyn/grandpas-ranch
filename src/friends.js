import { Person } from './ranch.js';

const BEHIND = 110;
const GUESS = 200;
const KEPT = 30;
const JUMP = 6;
const QUIET = 4000;
const LOST = 20000;
const CLOTHES = [6, 11, 22, 3, 30, 15, 41, 8];
const SEATED = { tractor: { up: 0.44, back: 0.66, leg: -1.12, apart: 0.16, arm: -1.02 }, horse: { up: 0.62, back: -0.25, leg: -0.75, apart: 0.62, arm: -0.8 } };
const POSE = { water: 'waterer', plant: 'planter', pick: 'picker' };
export const since = (a, b) => ((b - a + 98304) % 65536) - 32768;
export const mix = (a, b, f) => a + (b - a) * f;
export const around = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;

export const clothesOf = (id) => CLOTHES[[...id].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) >>> 0, 7) % CLOTHES.length];

export function placeAt(states, time) {
  const next = states.findIndex((state) => state.at > time);
  if (next === 0) return states[0];
  if (next < 0) {
    const last = states.at(-1);
    const before = states.at(-2);
    const gap = before ? last.at - before.at : 0;
    const f = gap > 0 && last.speed > 0.1 ? Math.min(GUESS, time - last.at) / gap : 0;
    return f ? { ...last, x: last.x + (last.x - before.x) * f, z: last.z + (last.z - before.z) * f } : last;
  }
  const a = states[next - 1];
  const b = states[next];
  if (a.acre !== b.acre) return b;
  if (Math.hypot(b.x - a.x, b.z - a.z) > JUMP) return b;
  const f = (time - a.at) / (b.at - a.at);
  return { ...b, x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), z: mix(a.z, b.z, f), yaw: around(a.yaw, b.yaw, f), done: b.doing === a.doing ? mix(a.done, b.done, f) : b.done };
}

export class Friends {
  all = new Map();

  constructor(scene, tag) { Object.assign(this, { scene, tag }); }

  sync(players) {
    const here = new Set(players.map(({ id }) => id));
    for (const id of this.all.keys()) if (!here.has(id)) this.#remove(id);
    for (const { id, name } of players) {
      const friend = this.all.get(id) ?? this.#add(id);
      if (friend.name !== name) this.#rename(friend, name);
    }
  }

  moved(id, state, now = performance.now()) {
    const friend = this.all.get(id);
    if (!friend) return;
    if (friend.states.length && now - friend.states.at(-1).heard > LOST) { friend.states = []; friend.late = null; }
    const { states } = friend;
    const last = states.at(-1);
    const at = last ? last.at + since(last.sent, state.sent) : now;
    if (last && at <= last.at) return;
    states.push({ ...state, at, heard: now });
    if (states.length > KEPT) states.shift();
  }

  update(dt, now = performance.now()) {
    for (const friend of this.all.values()) {
      const { person, states, label } = friend;
      person.visible = states.length > 0;
      if (!person.visible) continue;
      const late = Math.min(...states.map(({ at, heard }) => heard - at));
      friend.late = friend.late === null || Math.abs(late - friend.late) > 250 ? late : mix(friend.late, late, Math.min(1, dt * 3));
      const state = placeAt(states, now - friend.late - BEHIND);
      friend.now = state;
      if (state.acre) { person.visible = false; friend.seat = null; continue; }
      const last = states.at(-1);
      const away = last.away || now - last.heard > QUIET;
      person.position.set(state.x, state.y, state.z);
      person.rotation.y = around(person.rotation.y, state.yaw + Math.PI, Math.min(1, dt * 14));
      person.doing = away ? null : POSE[state.doing] ?? null;
      person.done = state.done;
      const seat = SEATED[state.seat];
      Object.assign(friend, { seat: state.seat, speed: state.speed });
      person.animate(dt, away || seat ? 0 : state.speed);
      if (seat) this.#sit(person, seat);
      label.material.opacity = away ? 0.45 : 1;
    }
  }

  #sit(person, { up, back, leg, apart, arm }) {
    const { x, y, z } = person.position;
    const turn = person.rotation.y;
    person.position.set(x - Math.sin(turn) * back, y + up, z - Math.cos(turn) * back);
    person.legs.forEach((one, i) => one.rotation.set(leg, 0, i ? apart : -apart));
    person.arms.forEach((one, i) => one.rotation.set(arm, 0, i ? -0.1 : 0.1));
  }

  #add(id) {
    const number = clothesOf(id);
    const person = new Person(number);
    person.visible = false;
    this.scene.add(person);
    const friend = { person, number, states: [], late: null, name: null, label: null, seat: null, speed: 0 };
    this.all.set(id, friend);
    return friend;
  }

  #rename(friend, name) {
    this.#unlabel(friend);
    friend.name = name;
    friend.label = this.tag(name);
    friend.label.position.y = 2.1 / friend.person.scale.x;
    friend.person.add(friend.label);
  }

  #unlabel({ label }) {
    if (!label) return;
    label.removeFromParent();
    label.material.map.dispose();
    label.material.dispose();
  }

  #remove(id) {
    const friend = this.all.get(id);
    this.#unlabel(friend);
    this.scene.remove(friend.person);
    this.all.delete(id);
  }
}
