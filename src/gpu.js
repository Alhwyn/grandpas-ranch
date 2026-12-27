// Chooses how the picture is drawn. WebGPU where the browser and the graphics card are up to it, and otherwise WebGL,
// which runs on nearly every computer of the last ten years. `gpu` is null for WebGL.
import { settings } from './settings.js';

export let gpu = null;
let device = null;

export const BROKEN = 'ranch-webgpu-broken'; // set for this visit once WebGPU let us down
const asked = new URLSearchParams(location.search).get('draw'); // ?draw=webgpu or ?draw=webgl, for testing
const broken = () => { try { return Boolean(sessionStorage.getItem(BROKEN)); } catch { return false; } };

// Whether this computer can draw with it at all.
export const able = Boolean(navigator.gpu);
// Chrome and Edge on a computer are what it is tried on; elsewhere the player can still choose it.
const known = () => navigator.userAgentData?.brands.some(({ brand }) => brand === 'Chromium') && !navigator.userAgentData.mobile;
const wanted = () => (asked ? asked === 'webgpu' : settings.engine === 'webgpu' || (settings.engine === 'auto' && known()));

export async function chooseEngine() {
  if (!able || broken() || !wanted()) return;
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    // One drawn by the processor would be slower than WebGL.
    if (!adapter || ((adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter) && asked !== 'webgpu')) return;
    device = await adapter.requestDevice({ requiredFeatures: ['core-features-and-limits', 'timestamp-query'].filter((name) => adapter.features.has(name)) });
    gpu = await import('./webgpu/index.js');
  } catch (error) {
    console.warn('WebGPU could not start, so this is WebGL.', error);
    gpu = null;
  }
}

// If WebGPU fails later on, the game saves and comes back with WebGL.
export async function gpuRenderer(options, save) {
  let leaving = false; // closing the page stops it too
  addEventListener('pagehide', () => { leaving = true; });
  const giveUp = (why) => {
    if (leaving) return;
    console.warn('WebGPU stopped, back to WebGL.', why);
    try { sessionStorage.setItem(BROKEN, '1'); } catch { return; }
    try { save(); } catch { /* it was still starting */ }
    location.reload();
  };
  device.lost.then(({ reason, message }) => { if (reason !== 'destroyed') giveUp(message); });
  let early = true;
  setTimeout(() => { early = false; }, 20000);
  device.addEventListener('uncapturederror', ({ error }) => { if (early && !import.meta.env.DEV) giveUp(error.message); });
  return gpu.createRenderer({ device, ...options });
}
