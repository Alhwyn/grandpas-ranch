import { FARMS, height } from './place.js';
import { JOBS, ROBOTS, supply } from './economy.js';
import { TASK } from './rules/people.js';
import { spends } from './rules/hosts.js';
import { unpackPlaces } from './rules/staff.js';
import { around, mix, since } from './friends.js';

const BEHIND = 150;
const KEPT = 30;
const JUMP = 6;
const RETIMED = 250;
const ROBOT_WORK = 1.05;
const WORKED = 1.5;
const KEEPERS = JOBS.map(({ id }) => id);

export class Cast {
  all = new Map();
  #frames = [];
  #late = null;
  #spare = new Map();

  constructor(bodies, game, garden, on) { Object.assign(this, { bodies, game, garden, on }); }

  get workers() { return [...this.all.values()].filter(({ job }) => job).map(({ body }) => body); }
  get robots() { return [...this.all.values()].filter(({ kind }) => kind === 'robot').map(({ body }) => body); }
  get waiting() { return [...this.all.values()].find(({ want }) => want) ?? null; }

  show(rows) {
    const here = new Set(rows.map(([id]) => id));
    for (const id of this.all.keys()) if (!here.has(id)) this.#remove(id);
    for (const row of rows) this.#look(row);
  }

  hear({ rows = [], gone = [], cues = [], fresh = false }) {
    if (fresh) this.show(rows); else for (const row of rows) this.#look(row);
    for (const [id, hello, cheer, reach] of cues) {
      const { kind, body } = this.all.get(id) ?? {};
      if (!body) continue;
      if (kind === 'guest' && hello > body.hello) this.on.hello(body);
      Object.assign(body, { hello, cheer, reach });
    }
    for (const id of gone) this.#remove(id);
  }

  who(body) { return [...this.all.values()].find((one) => one.body === body)?.id; }
  body(id) { return this.all.get(id)?.body; }

  moved(bytes, now = performance.now()) {
    const news = unpackPlaces(bytes);
    if (!news) return;
    const last = this.#frames.at(-1);
    const at = last ? last.at + since(last.sent, news.sent) : now;
    if (last && at <= last.at) {
      if (at > last.at - 1000) return;
      this.#frames.length = 0;
    }
    if (last && now - last.heard > 20000) this.#frames.length = 0;
    this.#frames.push({ ...news, at: this.#frames.length ? at : now, heard: now });
    if (this.#frames.length > KEPT) this.#frames.shift();
  }

  update(dt, now = performance.now()) {
    const frames = this.#frames;
    if (!frames.length) return;
    const late = Math.min(...frames.map(({ at, heard }) => heard - at));
    this.#late = this.#late === null || Math.abs(late - this.#late) > RETIMED ? late : mix(this.#late, late, Math.min(1, dt * 3));
    const time = now - this.#late - BEHIND;
    const next = frames.findIndex(({ at }) => at > time);
    const b = frames[next < 0 ? frames.length - 1 : next];
    const a = next > 0 ? frames[next - 1] : b;
    const f = a === b ? 1 : (time - a.at) / (b.at - a.at);
    for (const one of this.all.values()) this.#move(one, a.places.get(one.id), b.places.get(one.id), f, dt);
  }

  #move(one, from, to, f, dt) {
    const { body } = one;
    const end = to ?? from;
    if (!end || body.held) return;
    const start = from && Math.hypot(end.x - from.x, end.z - from.z) < JUMP ? from : end;
    const x = mix(start.x, end.x, f);
    const z = mix(start.z, end.z, f);
    const far = Math.hypot(x - body.position.x, z - body.position.z);
    const speed = body.visible && far < JUMP && dt > 0 ? far / dt : 0;
    one.speed = mix(one.speed, speed, Math.min(1, dt * 12));
    const yaw = around(start.yaw, end.yaw, f);
    body.rotation.y = body.visible ? around(body.rotation.y, yaw, Math.min(1, dt * 14)) : yaw;
    body.position.set(x, height(x, z), z);
    body.visible = true;
    body.moving = one.speed > 0.3;
    this.#work(one, dt);
    body.animate(dt, one.speed > 0.15 ? one.speed : 0);
  }

  #work(one, dt) {
    const { body, doing, target } = one;
    const robot = one.kind === 'robot';
    if (one.kind === 'pet') return;
    if (one.kind === 'neighbor') { this.#host(one, dt); return; }
    if (!robot) body.doing = doing || null;
    if (!doing) { body.done = 0; return; }
    const before = body.done;
    body.done = Math.min(1, before + dt * (robot ? supply(this.game, 'tune') / ROBOT_WORK : 1 / TASK[doing]));
    if (robot && body.done < 0.9) body.reach = 0.5 + 0.3 * Math.sin(body.done * 22);
    const plot = this.garden.plots[target];
    if (doing === 'waterer') { if (body.done < 1) this.on.pouring(target, body); else if (before < 1) this.on.watered(target); }
    else if (doing === 'planter') plot.hole = body.done;
    else if (plot.age >= 1) plot.pull = Math.min(1, body.done * (robot ? 1 : 1.2));
    if (!robot && before < 0.84 && body.done >= 0.84) this.on.ends(body);
  }

  #host({ body, doing, target }, dt) {
    body.doing = doing === 'weeder' ? 'picker' : doing || null;
    if (!doing) { body.done = 0; return; }
    const before = body.done;
    body.done = Math.min(1, before + dt / spends(doing));
    if (doing === 'weeder') this.on.tugged(target, body.done);
    else if (doing === 'picker') this.garden.plots[target].pull = body.done;
    else if (body.done < 1) this.on.pouring(target, body);
    else if (before < 1) this.on.watered(target);
    if (before < 1 && body.done >= 1) this.on.ends(body);
  }

  #look([id, kind, look, doing, target, want, bored, gift, load]) {
    if (this.all.has(id) && this.all.get(id).key !== `${kind}-${look}`) this.#remove(id);
    const one = this.all.get(id) ?? this.#add(id, kind, look);
    const { body } = one;
    if (kind === 'pet') {
      if (doing !== one.doing) Object.assign(body, { mood: doing, work: doing === 'work' ? WORKED : 0 });
      body.full = Boolean(gift);
      Object.assign(one, { doing });
      return;
    }
    if (doing && (doing !== one.doing || target !== one.target)) {
      body.done = 0;
      if (kind !== 'robot') body.doing = doing === 'weeder' ? 'picker' : doing;
      this.on.starts(body);
    }
    Object.assign(one, { doing, target, want });
    if (kind === 'neighbor') { Object.assign(body, { chatting: Boolean(bored), wave: gift }); return; }
    body.bored = bored;
    if (kind === 'guest') this.on.want(body, ...(want ?? [null]));
    if (Boolean(gift) !== Boolean(body.gift)) body.bring(gift ? this.bodies.sack() : null);
    if (kind === 'robot') body.pack(load.map(([crop, size]) => ({ crop, size })));
  }

  #body(kind, look) {
    if (kind === 'robot') return this.bodies.robot(Boolean(look));
    if (kind === 'pet') return this.bodies.animal(look);
    return kind === 'neighbor' ? this.bodies.person(FARMS[look].who) : this.bodies.person(look, kind === 'guest' ? undefined : kind);
  }

  #add(id, kind, look) {
    const key = `${kind}-${look}`;
    const spare = this.#spare.get(key);
    this.#spare.delete(key);
    const body = spare ?? this.#body(kind, look);
    const job = KEEPERS.includes(kind) ? kind : null;
    if (job) Object.assign(body, { job });
    if (kind === 'robot') body.name = ROBOTS.who[this.robots.length];
    Object.assign(body, { number: look, visible: false, hello: 0, cheer: 0, reach: 0, done: 0 });
    const one = { id, kind, key, job, body, speed: 0, doing: '', target: -1, want: null };
    this.all.set(id, one);
    this.bodies.add(body);
    if (kind === 'bloom') this.on.bloom(body);
    if (kind === 'pet') this.on.pet(body);
    if (kind === 'neighbor') this.on.neighbor(body, look);
    return one;
  }

  #remove(id) {
    const { body, key } = this.all.get(id) ?? {};
    if (!body) return;
    this.on.left(body);
    this.bodies.remove(body);
    this.#spare.set(key, body);
    this.all.delete(id);
  }

  clear() {
    for (const id of [...this.all.keys()]) this.#remove(id);
    this.#frames.length = 0;
    this.#late = null;
  }
}
