(() => {
  const read = (key) => JSON.parse(localStorage.getItem(key) ?? 'null');
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const wrong = (code) => Object.assign(new Error(code), { code });
  const shift = Number(localStorage.getItem('days') ?? 0) * 864e5;
  const Real = Date;
  window.Date = class extends Real { constructor(...all) { super(...(all.length ? all : [Real.now() + shift])); } static now() { return Real.now() + shift; } };
  const who = () => read('who');
  const cloud = () => { if (!who()) throw wrong('not_signed_in'); if (window.offline) throw wrong('unreachable'); return read(`cloud-${who().id}`) ?? {}; };
  window.asked = [];
  window.tracked = [];
  window.patch = {
    has: () => false,
    getLaunch: async () => null,
    ...window.patch,
    track: (name, props) => { window.tracked.push([name, props]); },
    getPlayer: async () => who(),
    async signIn({ reason }) {
      window.asked.push(reason);
      if (localStorage.getItem('answer') !== 'yes') return null;
      write('who', { id: localStorage.getItem('as') ?? 'ann', name: 'Ann' });
      location.reload();
      return new Promise(() => {});
    },
    saves: {
      async get(key) { return cloud()[key] ?? null; },
      async update(key, change) {
        const all = cloud();
        const next = change(all[key] ?? null);
        if (next === undefined) return all[key] ?? null;
        write(`cloud-${who().id}`, { ...all, [key]: next });
        if (window.cut) throw wrong('unreachable');
        return next;
      },
    },
  };
})();
