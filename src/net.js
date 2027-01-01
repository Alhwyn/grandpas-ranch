import { tie, tied } from './save.js';

export const MOST = 4;
const EVERY = 1 / 15;
export const KEEP = 1440;
export const CLOSED = ['room_not_found', 'room_needs_update'];
const SIZE = 13;
const DEEDS = [null, 'water', 'plant', 'pick'];
const SEATS = [null, 'tractor', 'horse', 'balloon'];
const TURN = Math.PI * 2;

const SORRY = {
  room_not_found: 'That farm is closed. Ask your friend for a new invite link.',
  room_full: `That farm is full. ${MOST} people can share one.`,
  room_needs_update: 'Your friend plays another version. Reload the page, then open the link again.',
  room_unreachable: 'The farm can\'t be reached right now. Try again in a moment.',
};
export const sorry = (error) => SORRY[error?.code] ?? 'Playing together didn\'t work. Try again in a moment.';

export function pack({ x, y, z, yaw, speed, doing, done, away, seat, acre = 0 }, now) {
  const view = new DataView(new ArrayBuffer(SIZE));
  view.setUint8(0, 1);
  view.setUint16(1, Math.round(now) % 65536);
  const fine = acre ? 90 : 200;
  view.setInt16(3, Math.round(x * fine));
  view.setInt16(5, Math.round(y * fine));
  view.setInt16(7, Math.round(z * fine));
  view.setUint8(9, Math.round(((yaw % TURN) + TURN) % TURN / TURN * 256) % 256);
  view.setUint8(10, Math.min(255, Math.round(speed * 10)));
  view.setUint8(11, Math.max(0, DEEDS.indexOf(doing)) | Math.max(0, SEATS.indexOf(seat)) << 2 | acre << 4 | (away ? 128 : 0));
  view.setUint8(12, Math.round(Math.min(1, Math.max(0, done)) * 255));
  return new Uint8Array(view.buffer);
}

export function unpack(bytes) {
  if (bytes.byteLength !== SIZE) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, SIZE);
  if (view.getUint8(0) !== 1) return null;
  const flags = view.getUint8(11);
  const acre = flags >> 4 & 7;
  const fine = acre ? 90 : 200;
  return {
    sent: view.getUint16(1),
    x: view.getInt16(3) / fine,
    y: view.getInt16(5) / fine,
    z: view.getInt16(7) / fine,
    yaw: view.getUint8(9) / 256 * TURN,
    speed: view.getUint8(10) / 10,
    doing: DEEDS[flags & 3],
    seat: SEATS[flags >> 2 & 3] ?? null,
    acre,
    away: Boolean(flags & 128),
    done: view.getUint8(12) / 255,
  };
}

export class Together {
  room = null;
  busy = false;
  guest = false;
  back = false;
  code = null;
  before = null;
  me = null;
  #last = null;
  #wait = 0;
  #lost = false;

  constructor(on) { this.on = on; }

  get able() { return Boolean(window.patch?.has?.('rooms')); }
  get others() { return this.room ? this.room.players.filter(({ id }) => id !== this.room.me.id) : []; }

  async launched() { return this.able ? (await window.patch.getLaunch())?.room ?? null : null; }

  async visit(code) {
    this.guest = true;
    this.back = false;
    this.code = code;
    await this.#enter(() => window.patch.rooms.join(code));
  }

  async open() {
    if (this.room) return;
    this.guest = false;
    const own = tied('own');
    this.back = Boolean(own);
    await this.#enter(async () => {
      try { if (own?.code) return await window.patch.rooms.join(own.code); } catch (error) { if (!CLOSED.includes(error?.code)) throw error; }
      this.back = false;
      this.before = own;
      const room = await window.patch.rooms.create({ max: MOST, listed: false, keep: KEEP });
      tie('own', { code: room.code, key: own?.key ?? crypto.randomUUID(), again: Boolean(own) });
      return room;
    });
  }

  async invite() {
    await this.open();
    return this.room ? this.room.invite() : null;
  }

  async #enter(open) {
    if (this.busy) return;
    this.busy = true;
    this.on.change();
    try {
      this.#listen(await open());
      this.on.entered();
    } finally {
      this.busy = false;
      this.on.change();
    }
  }

  #listen(room) {
    this.room = this.#last = room;
    this.code = room.code;
    this.me = room.me.id;
    this.#lost = false;
    const mine = (then) => (...all) => { if (this.room === room) then(...all); };
    room.on('stream', mine((bytes, from) => {
      if (!from) { this.on.walked(bytes); return; }
      const state = unpack(bytes);
      if (state) this.on.moved(from, state);
    }));
    room.on('message', mine((message, from) => { if (!from) this.on.heard(message); }));
    room.on('join', mine((player) => { this.on.joined(player); this.on.change(); }));
    room.on('leave', mine((player) => { this.on.left(player); this.on.change(); }));
    room.on('player', mine(() => this.on.change()));
    room.on('close', mine((why) => {
      this.room = null;
      this.on.closed(why?.code);
      this.on.change();
    }));
  }

  leave() { this.room?.leave(); }

  forget() {
    const last = this.#last;
    this.room = this.#last = null;
    try { last?.leave(); } catch { }
    this.on.change();
  }

  send(dt, state, now) {
    this.#wait -= dt;
    if (!this.room || (this.#wait > 0 && !now)) return;
    this.#wait = Math.max(0, this.#wait + EVERY);
    const lost = Boolean(this.room.status && this.room.status !== 'connected');
    const back = this.#lost && !lost;
    this.#lost = lost;
    if (lost) return;
    if (back) this.on.entered();
    this.room.stream(pack(state, performance.now()));
  }
}
