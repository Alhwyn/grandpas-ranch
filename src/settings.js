const KEY = 'ranch-settings';
const defaults = { volume: 0.7, music: 0.7, sensitivity: 1, looks: 'auto', speed: false };

function load() {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { ...defaults }; }
}

export const settings = load();

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage can be blocked */ }
}
