(() => {
  const me = new URLSearchParams(location.search).get('player');
  if (!me) return;
  const LAG = 40;
  const JITTER = 15;
  const WRONG = me === 'Ben' ? 450 : 0;
  const wrong = (code) => Object.assign(new Error(code), { code });
  const kept = () => JSON.parse(localStorage.getItem('rooms') ?? '{}');
  const keep = (rooms) => localStorage.setItem('rooms', JSON.stringify(rooms));

  const TICK = 1000 / 30;
  let ticking = 0;
  let line = null;
  async function serve(code) {
    const { default: server } = await import('/server/room.js');
    line?.close();
    line = new BroadcastChannel(`server-${code}`);
    const room = {
      code,
      memory: {},
      get players() { return kept()[code]?.players ?? []; },
      now: () => Date.now(),
      send(message, { to } = {}) {
        const text = JSON.stringify(message);
        if (text.length > 16384) throw wrong('too_big');
        window.biggest = Math.max(window.biggest ?? 0, text.length);
        line.postMessage({ to, text });
      },
    };
    const walks = new BroadcastChannel(`room-${code}`);
    room.stream = (bytes) => {
      if (bytes.byteLength > 1024) throw wrong('too_big');
      window.widest = Math.max(window.widest ?? 0, bytes.byteLength);
      walks.postMessage({ type: 'stream', from: null, body: bytes.slice().buffer });
    };
    window.served = room;
    line.onmessage = ({ data }) => {
      room.memory = JSON.parse(JSON.stringify(room.memory));
      if (data.gone) server.leave?.(room, { id: data.from }); else server.message(room, { id: data.from, name: data.from }, JSON.parse(data.text));
    };
    clearInterval(ticking);
    ticking = setInterval(() => server.tick(room), TICK);
  }

  class Room {
    #server;
    #heard = new Map();
    #sent = [];
    #line;
    status = 'connected';
    constructor(code) {
      this.code = code;
      this.#line = new BroadcastChannel(`room-${code}`);
      this.#line.onmessage = ({ data }) => setTimeout(() => this.#take(data), LAG + Math.random() * JITTER);
    }
    listen() {
      this.#server = new BroadcastChannel(`server-${this.code}`);
      this.#server.onmessage = ({ data }) => { if (data.text && (!data.to || data.to === me)) setTimeout(() => this.status !== 'closed' && this.#fire('message', JSON.parse(data.text), null), LAG); };
    }
    send(message) {
      const text = JSON.stringify(message);
      if (text.length > 16384) throw wrong('too_big');
      setTimeout(() => this.#server.postMessage({ from: me, text }), LAG);
    }
    get players() { return kept()[this.code].players; }
    get me() { return { id: me, name: me }; }
    now() { return Date.now() + WRONG; }
    on(type, then) { this.#heard.set(type, [...(this.#heard.get(type) ?? []), then]); }
    #fire(type, ...all) { for (const then of this.#heard.get(type) ?? []) then(...all); }
    #take({ type, from, body }) {
      if (this.status === 'closed') return;
      if (type === 'stream') this.#fire('stream', new Uint8Array(body), from);
      else this.#fire(type, { id: from, name: from });
    }
    tell(type, body) { this.#line.postMessage({ type, from: me, body }); }
    stream(bytes) {
      if (bytes.byteLength > 1024) throw wrong('too_big');
      const now = performance.now();
      this.#sent = this.#sent.filter((at) => now - at < 1000);
      if (this.#sent.length >= 120) { this.#fire('error', wrong('too_fast')); return false; }
      this.#sent.push(now);
      window.streamed = (window.streamed ?? 0) + 1;
      this.tell('stream', bytes.slice().buffer);
      return true;
    }
    async invite() { return { link: `${location.origin}/?room=${this.code}`, copied: true }; }
    leave() {
      const rooms = kept();
      rooms[this.code].players = rooms[this.code].players.filter(({ id }) => id !== me);
      keep(rooms);
      this.tell('leave');
      this.#server.postMessage({ from: me, gone: true });
      this.status = 'closed';
      this.#fire('close', { code: 'left' });
    }
  }
  const enter = (code) => {
    const rooms = kept();
    if (!rooms[code]) throw wrong('room_not_found');
    if (!rooms[code].players.some(({ id }) => id === me)) {
      if (rooms[code].players.length >= rooms[code].max) throw wrong('room_full');
      rooms[code].players.push({ id: me, name: me });
      keep(rooms);
    }
    const room = new Room(code);
    room.listen();
    room.tell('join');
    return room;
  };
  window.patch = {
    has: (what) => what === 'rooms',
    track() {},
    getLaunch: async () => ({ room: new URLSearchParams(location.search).get('room') }),
    rooms: {
      async create({ max }) { keep({ ...kept(), TEST22: { max, players: [] } }); await serve('TEST22'); return enter('TEST22'); },
      async join(code) { return enter(code); },
    },
  };
})();
