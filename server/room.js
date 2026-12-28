import { Farm, chunks, crates, flat, shared } from '../src/rules/farm.js';
import { packPlaces } from '../src/rules/staff.js';

const STEP = 100;
const SYNC = 5000;
const ROWS = 400;
const STORED = 120000;
const KEY = /^[\w-]{16,64}$/;
const nameOf = (key) => `farm-${key}`;
const live = new Map();

function farmOf(room) {
  const { memory } = room;
  if (!memory.farm || memory.over) return null;
  let one = live.get(room.code);
  if (!one || one.turn !== memory.turn) live.set(room.code, one = { farm: new Farm(memory.farm) });
  memory.farm = one.farm.kept;
  memory.turn = one.turn = (memory.turn ?? 0) + 1;
  return one.farm;
}

function show(room, farm, id, more) {
  const say = (message) => room.send(message, { to: id });
  for (const rows of chunks(farm.rows())) say({ t: 'lay', rows });
  for (const list of crates(farm.kept.stock)) say({ t: 'lay', crates: list });
  say({ t: 'farm', game: shared(farm.game), basket: farm.hand(id).basket.map(flat), people: farm.staff.rows(), world: farm.world, owner: room.memory.owner, ...more });
}

function tell(room, farm, by, answer) {
  const news = farm.changes(Boolean(by));
  if (!news) return;
  const [first = [], ...rest] = chunks(news.rows);
  const shelves = crates(farm.kept.stock, news.crates);
  for (const { id } of room.players) {
    const say = (message) => room.send({ t: 'new', by, ...message }, { to: id });
    for (const rows of rest) say({ rows });
    for (const list of shelves) say({ rows: [], crates: list });
    say({ rows: first, game: news.game, people: news.people, world: news.world, events: news.events?.length ? news.events : undefined, ...(id === by ? answer : answer?.sold ? { sold: answer.sold } : {}) });
  }
}

function grow(room, farm, now) {
  const seconds = (now - room.memory.at) / 1000;
  if (seconds < 0) room.memory.at = now;
  if (seconds * 1000 < STEP) return false;
  room.memory.at = now;
  farm.grow(seconds);
  return true;
}

async function keep(room) {
  const { memory } = room;
  if (!memory.farm || !memory.key || memory.over) return;
  memory.stored = room.now();
  try {
    const was = await room.shared.get(nameOf(memory.key));
    if (was ? was.room !== room.code : memory.put) {
      memory.over = 'moved';
      live.delete(room.code);
      room.send({ t: 'over', why: memory.over });
      return;
    }
    await room.shared.set(nameOf(memory.key), { v: 1, room: room.code, at: memory.at, owner: memory.owner, farm: memory.farm });
    memory.put = true;
  } catch (error) { console.log('farm not stored', error?.code ?? error?.message); }
}

async function found(room, key) {
  try { return await room.shared.get(nameOf(key)); } catch { return null; }
}

function claim(room, farm, player, key) {
  const { memory } = room;
  if (!memory.key || key !== memory.key) return;
  farm.move(memory.owner, player.id);
  memory.owner = player.id;
}

async function home(room, player) {
  const { memory } = room;
  const farm = farmOf(room);
  if (farm) {
    farm.close(player.id);
    memory.over = 'home';
    memory.owner = player.id;
  }
  if (memory.over !== 'home') return;
  live.delete(room.code);
  show(room, new Farm(memory.farm), player.id, { home: true });
  for (const { id } of room.players) if (id !== player.id) room.send({ t: 'over', why: 'home' }, { to: id });
  try { await room.shared.delete(nameOf(memory.key)); } catch (error) { console.log('farm not cleared', error?.code ?? error?.message); }
}

export default {
  join(room, player) {
    const { owner } = room.memory;
    if (owner && player.id !== owner && room.players.length >= room.max && !room.players.some(({ id }) => id === owner)) room.remove(player, 'full');
  },

  async leave(room, player) {
    const farm = farmOf(room);
    farm?.staff.left(player.id);
    if (room.players.length) { if (farm) tell(room, farm); return; }
    await keep(room);
    live.delete(room.code);
  },

  async message(room, player, message) {
    const { memory } = room;
    if (!room.players.some(({ id }) => id === player.id)) return;
    if (memory.over) {
      if (!['open', 'hello', 'home'].includes(message?.t)) return;
      if (memory.over === 'home' && message.key === memory.key) await home(room, player);
      else room.send({ t: 'over', why: memory.over }, { to: player.id });
      return;
    }
    if (message?.t === 'lay') {
      if (memory.farm) return;
      const laid = memory.laid?.by === player.id ? memory.laid : { rows: [], crates: [] };
      const add = (name) => [...laid[name], ...(Array.isArray(message[name]) ? message[name] : [])].slice(0, ROWS);
      memory.laid = { by: player.id, rows: add('rows'), crates: add('crates') };
      return;
    }
    if (message?.t === 'open' && !memory.farm) {
      const { rows = [], crates: shelves = [] } = memory.laid?.by === player.id ? memory.laid : {};
      const key = KEY.test(message.key) ? message.key : null;
      const old = key && message.back ? await found(room, key) : null;
      memory.farm = old?.farm ?? Farm.fresh(message.game, rows, message.basket, player.id, shelves, message.sky);
      memory.at = old?.at ?? room.now();
      Object.assign(memory, { key, owner: old?.owner ?? player.id, stored: room.now() });
      delete memory.laid;
      live.delete(room.code);
      const farm = farmOf(room);
      claim(room, farm, player, key);
      farm.changes();
      for (const { id } of room.players) show(room, farm, id);
      if (old) {
        try { await room.shared.set(nameOf(key), { ...old, room: room.code }); memory.put = true; } catch (error) { console.log('farm not claimed', error?.code ?? error?.message); }
      }
      return;
    }
    const farm = farmOf(room);
    if (!farm) return;
    if (message?.t === 'here') { farm.here(player.id, message); return; }
    if (message?.t === 'hush') { farm.staff.hush(message.who, Number(message.left) || 0); return; }
    if (message?.t === 'open' || message?.t === 'hello') { claim(room, farm, player, message.key); show(room, farm, player.id); return; }
    if (message?.t === 'home') { if (memory.key && message.key === memory.key) await home(room, player); return; }
    tell(room, farm, player.id, farm.act(player.id, message ?? {}, room.now()));
  },

  async tick(room) {
    const farm = farmOf(room);
    if (!farm) return;
    const now = room.now();
    if (grow(room, farm, now)) {
      tell(room, farm);
      if (farm.staff.all.size) room.stream(packPlaces([...farm.staff.all.values()], now));
    }
    if (now - (room.memory.synced ?? 0) < SYNC) return;
    room.memory.synced = now;
    farm.staff.empty(room.players.map(({ id }) => id));
    for (const rows of chunks(farm.rows((plot) => plot.over < 1))) room.send({ t: 'new', rows });
    if (now - (room.memory.stored ?? 0) > STORED) await keep(room);
  },
};
