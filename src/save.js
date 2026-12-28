const KEY = 'ranch';

export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify({ version: 1, at: Date.now(), ...data })); } catch { }
}

export function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data?.version === 1 ? data : null;
  } catch { return null; }
}

const TIES = 'ranch-friends';
let ties = {};
export function tied(name) {
  try { ties = JSON.parse(localStorage.getItem(TIES)) ?? ties; } catch { }
  return ties[name] ?? null;
}
export function tie(name, value) {
  tied(name);
  if (value) ties[name] = value; else delete ties[name];
  try { localStorage.setItem(TIES, JSON.stringify(ties)); } catch { }
}

export function erase() {
  try { localStorage.removeItem(KEY); } catch { }
}
