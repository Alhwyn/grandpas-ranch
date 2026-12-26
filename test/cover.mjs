// Takes the share picture and the covers from the pop-up book in the opening, with the game's own title on them.
// node test/cover.mjs <folder>, with `npx vite --port 5199` running.
import { open } from './lib.mjs';

const folder = process.argv[2];
// Size in pixels, then where the camera stands and looks, how wide it sees, and the height of the title's letters.
const TAKES = {
  share: { size: [1200, 630], from: [0.5, 5.3, 14.6], to: [0.1, 1.15, 0], view: 34, type: 118, low: 40 },
  cover: { size: [2560, 1440], from: [0.5, 5.3, 14.6], to: [0.1, 1.2, 0], view: 36, type: 262, low: 66 },
  tall: { size: [1200, 1800], from: [-0.3, 5.2, 15.5], to: [-1.0, 0.9, 0], view: 42, type: 232, low: 120, lines: true },
};
const { b, p } = await open(1200, 630);
await p.evaluate(() => {
  __game.tellStory(() => {});
  for (let t = 0; t < 9; t += 1 / 20) __game.tick(1 / 20); // the pumpkins have just turned to gold
  document.querySelectorAll('body > :not(canvas)').forEach((e) => { e.style.display = 'none'; });
  document.body.insertAdjacentHTML('beforeend', '<div id="shade" style="position:fixed;inset:0;background:linear-gradient(#150c1800 52%,#150c18d8 96%)"></div><h1 id="name" style="position:fixed;left:0;right:0;margin:0;text-align:center;color:#fff3d6;font-family:var(--display);font-weight:900;letter-spacing:-.02em;line-height:.86"></h1>');
});
for (const [name, take] of Object.entries(TAKES)) {
  await p.setViewportSize({ width: take.size[0], height: take.size[1] });
  await p.evaluate(async ({ size, from, to, view, type, low, lines }) => {
    const { camera } = __game.story;
    __game.renderer.setPixelRatio(1);
    __game.renderer.setSize(...size, false);
    Object.assign(camera, { fov: view, aspect: size[0] / size[1] });
    camera.position.set(...from);
    camera.lookAt(...to);
    camera.updateProjectionMatrix();
    const title = document.querySelector('#name');
    title.innerHTML = lines ? 'Grandpa’s<br>Ranch' : 'Grandpa’s Ranch';
    Object.assign(title.style, { bottom: `${low}px`, fontSize: `${type}px`, textShadow: `0 ${type * 0.045}px 0 #7b3f45, 0 ${type * 0.1}px ${type * 0.35}px #150c18` });
    await document.fonts.ready;
    __game.draw();
  }, take);
  await p.screenshot({ path: `${folder}/${name}.jpg`, type: 'jpeg', quality: 88, timeout: 120000 });
}
await b.close();
