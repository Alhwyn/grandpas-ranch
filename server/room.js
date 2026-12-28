import { Farm, chunks, crates, flat, shared } from '../src/rules/farm.js';
import { packPlaces } from '../src/rules/staff.js';

const STEP = 100;
const SYNC = 5000;
const ROWS = 400;
const live = new Map();

function farmOf(room) {
  const { memory } = room;
  if (!memory.farm) return null;
  let one = live.get(room.code);
  if (!one || one.turn !== memory.turn) live.set(room.code, one = { farm: new Farm(memory.farm) });
  memory.farm = one.farm.kept;
  memory.turn = one.turn = (memory.turn ?? 0) + 1;
  return one.farm;
}

function show(room, farm, id) {
  const say = (message) => room.send(message, { to: id });
  for (const rows of chunks(farm.rows())) say({ t: 'lay', rows });
  for (const list of crates(farm.kept.stock)) say({ t: 'lay', crates: list });
  say({ t: 'farm', game: shared(farm.game), basket: farm.hand(id).basket.map(flat), people: farm.staff.rows(), world: farm.world });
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

export default {
  leave(room, player) {
    const farm = farmOf(room);
    farm?.staff.left(player.id);
    if (!room.players.length) live.delete(room.code); else if (farm) tell(room, farm);
  },

  message(room, player, message) {
    const { memory } = room;
    if (message?.t === 'lay') {
      if (memory.farm) return;
      const laid = memory.laid?.by === player.id ? memory.laid : { rows: [], crates: [] };
      const add = (name) => [...laid[name], ...(Array.isArray(message[name]) ? message[name] : [])].slice(0, ROWS);
      memory.laid = { by: player.id, rows: add('rows'), crates: add('crates') };
      return;
    }
    if (message?.t === 'open' && !memory.farm) {
      const { rows = [], crates: shelves = [] } = memory.laid?.by === player.id ? memory.laid : {};
      memory.farm = Farm.fresh(message.game, rows, message.basket, player.id, shelves, message.sky);
      memory.at = room.now();
      delete memory.laid;
      live.delete(room.code);
      const farm = farmOf(room);
      farm.changes();
      for (const { id } of room.players) show(room, farm, id);
      return;
    }
    const farm = farmOf(room);
    if (!farm) return;
    if (message?.t === 'here') { farm.here(player.id, message); return; }
    if (message?.t === 'hush') { farm.staff.hush(message.who, Number(message.left) || 0); return; }
    if (message?.t === 'open' || message?.t === 'hello') { show(room, farm, player.id); return; }
    tell(room, farm, player.id, farm.act(player.id, message ?? {}, room.now()));
  },

  tick(room) {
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
  },
};
