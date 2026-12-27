import { settings } from './settings.js';

export let gpu = null;
let device = null;

export const BROKEN = 'ranch-webgpu-broken';
const asked = new URLSearchParams(location.search).get('draw');
const broken = () => { try { return Boolean(sessionStorage.getItem(BROKEN)); } catch { return false; } };

export const able = Boolean(navigator.gpu);
const known = () => navigator.userAgentData?.brands.some(({ brand }) => brand === 'Chromium') && !navigator.userAgentData.mobile;
const wanted = () => (asked ? asked === 'webgpu' : settings.engine === 'webgpu' || (settings.engine === 'auto' && known()));

export async function chooseEngine() {
  if (!able || broken() || !wanted()) return;
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter || ((adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter) && asked !== 'webgpu')) return;
    device = await adapter.requestDevice({ requiredFeatures: ['core-features-and-limits', 'timestamp-query'].filter((name) => adapter.features.has(name)) });
    gpu = await import('./webgpu/index.js');
  } catch (error) {
    console.warn('WebGPU could not start, so this is WebGL.', error);
    gpu = null;
  }
}

export async function gpuRenderer(options, save) {
  let leaving = false;
  addEventListener('pagehide', () => { leaving = true; });
  const giveUp = (why) => {
    if (leaving) return;
    console.warn('WebGPU stopped, back to WebGL.', why);
    try { sessionStorage.setItem(BROKEN, '1'); } catch { return; }
    try { save(); } catch { }
    location.reload();
  };
  device.lost.then(({ reason, message }) => { if (reason !== 'destroyed') giveUp(message); });
  let early = true;
  setTimeout(() => { early = false; }, 20000);
  device.addEventListener('uncapturederror', ({ error }) => { if (early && !import.meta.env.DEV) giveUp(error.message); });
  return gpu.createRenderer({ device, ...options });
}
