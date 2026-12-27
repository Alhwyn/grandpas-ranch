// The way of drawing is chosen before anything else, because every material depends on it.
import { chooseEngine, gpu } from './gpu.js';

const draws = () => { try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch { return false; } };

chooseEngine().then(() => {
  if (gpu || draws()) return import('./main.js');
  // Some very old computers cannot draw in 3D at all, and a browser can have it switched off.
  document.querySelector('#menu .text').textContent = 'This browser can\'t draw the ranch in 3D. Try a newer Chrome, Edge, Firefox or Safari, or turn on "graphics acceleration" in its settings.';
});
