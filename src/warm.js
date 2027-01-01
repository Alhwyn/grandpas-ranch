export function warm(scene, draw) {
  const back = [];
  scene.traverse((it) => {
    const { visible, frustumCulled, count } = it;
    if (it.isLight) {
      let seen = true;
      for (let up = it; up; up = up.parent) seen &&= up.visible;
      it.visible = seen;
      back.push(() => { it.visible = visible; });
      return;
    }
    const many = it.isInstancedMesh && count === 0;
    back.push(() => { it.visible = visible; it.frustumCulled = frustumCulled; if (many) it.count = 0; });
    if (it.isLOD) {
      const { autoUpdate } = it;
      back.push(() => { it.autoUpdate = autoUpdate; });
      it.autoUpdate = false;
    }
    it.frustumCulled = false;
    if (many) it.count = 1;
  });
  scene.traverse((it) => { if (!it.isLight) it.visible = true; });
  try { draw(); } finally { for (const undo of back) undo(); }
}
