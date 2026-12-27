// How far the farm's color reaches. Every material that fades into the haze reads it (src/look.js), so it is
// written straight into the programs rather than into each material.
import { FARMS } from './place.js';
import { gpu } from './gpu.js';

export const wake = { x: 0, z: 0, reach: 1e4, grey: 0, ring: 0, vale: FARMS.map(() => 0), sky: 0 };
let before = '';

// Call it before drawing.
export function paintWake(renderer, now = wake) {
  if (gpu) { gpu.wakeUp(now); return; }
  const { programs } = renderer.info;
  const key = [now.x, now.z, now.reach, now.grey, now.ring, now.sky, ...now.vale, programs.length, programs.at(-1)?.id].join();
  if (key === before) return;
  before = key;
  const gl = renderer.getContext();
  const vale = FARMS.flatMap((f, i) => [f.x, f.z, now.vale[i]]);
  for (const program of programs) {
    if (!program.isReady()) { before = ''; continue; }
    const { map } = program.getUniforms();
    if (!map.uWake && !map.uSleep) continue;
    renderer.state.useProgram(program.program);
    map.uWake?.setValue(gl, [now.x, now.z, now.reach, now.grey]);
    map.uRing?.setValue(gl, now.ring);
    map.uVale?.setValue(gl, vale);
    map.uSleep?.setValue(gl, now.sky);
  }
}
