const KEY = 'ranch';

export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify({ version: 1, at: Date.now(), ...data })); } catch { /* storage can be blocked; the game goes on without a save */ }
}

export function load() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data?.version === 1 ? data : null;
  } catch { return null; }
}

export function erase() {
  try { localStorage.removeItem(KEY); } catch { /* nothing saved */ }
}
