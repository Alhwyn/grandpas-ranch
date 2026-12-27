const KEY = 'ranch-settings';
const defaults = { volume: 0.7, music: 0.7, sensitivity: 1, looks: 'auto', engine: 'auto', speed: false };

function load() {
  try { const kept = { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) }; kept.looks = { sharp: 'high', fast: 'low' }[kept.looks] ?? kept.looks; return kept; } catch { return { ...defaults }; }
}

export const settings = load();

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage can be blocked */ }
}
