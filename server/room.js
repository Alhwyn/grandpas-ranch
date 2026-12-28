import { Farm, chunks, flat } from '../src/rules/farm.js';

const STEP = 100;
const SYNC = 5000;
const ROWS = 400;
const farms = new Map();

function farmOf(room) {
  const { farm } = room.memory;
  if (!farm) return null;
  if (farms.get(room.code)?.kept !== farm) farms.set(room.code, new Farm(farm));
  return farms.get(room.code);
}

function show(room, farm, id) {
  for (const rows of chunks(farm.rows())) room.send({ t: 'lay', rows }, { to: id });
  room.send({ t: 'farm', game: farm.game, basket: farm.hand(id).basket.map(flat) }, { to: id });
}

function tell(room, farm, by, answer) {
  const news = farm.changes(Boolean(by));
  if (!news) return;
  const [first = [], ...rest] = chunks(news.rows);
  for (const { id } of room.players) {
    for (const rows of rest) room.send({ t: 'new', rows, by }, { to: id });
    room.send({ t: 'new', rows: first, game: news.game, by, ...(id === by ? answer : answer?.sold ? { sold: answer.sold } : {}) }, { to: id });
  }
}

function grow(room, farm, now) {
  const seconds = (now - room.memory.at) / 1000;
  if (seconds < 0) room.memory.at = now;
  if (seconds * 1000 < STEP) return;
  room.memory.at = now;
  farm.grow(seconds);
}

export default {
  leave(room) { if (!room.players.length) farms.delete(room.code); },

  message(room, player, message) {
    const { memory } = room;
    let farm = farmOf(room);
    if (message?.t === 'lay') {
      if (farm || !Array.isArray(message.rows)) return;
      const laid = memory.laid?.by === player.id ? memory.laid.rows : [];
      memory.laid = { by: player.id, rows: [...laid, ...message.rows].slice(0, ROWS) };
      return;
    }
    if (message?.t === 'open' && !farm) {
      memory.farm = Farm.fresh(message.game, memory.laid?.by === player.id ? memory.laid.rows : [], message.basket, player.id);
      memory.at = room.now();
      delete memory.laid;
      farm = farmOf(room);
      for (const { id } of room.players) show(room, farm, id);
      return;
    }
    if (!farm) return;
    if (message?.t === 'open' || message?.t === 'hello') { show(room, farm, player.id); return; }
    grow(room, farm, room.now());
    tell(room, farm, player.id, farm.act(player.id, message ?? {}, room.now()));
  },

  tick(room) {
    const farm = farmOf(room);
    if (!farm) return;
    const now = room.now();
    grow(room, farm, now);
    tell(room, farm);
    if (now - (room.memory.synced ?? 0) < SYNC) return;
    room.memory.synced = now;
    for (const rows of chunks(farm.rows((plot) => plot.over < 1))) room.send({ t: 'new', rows });
  },
};
