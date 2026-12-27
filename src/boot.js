// The way of drawing is chosen before anything else, because every material depends on it.
import { chooseEngine } from './gpu.js';

chooseEngine().then(() => import('./main.js'));
