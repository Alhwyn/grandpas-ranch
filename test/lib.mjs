import { createRequire } from 'node:module';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
export async function open(w=1280,h=720,opts={}) {
  const b = await chromium.launch({ args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport:{width:w,height:h}, ...opts });
  p.on('console',m=>{ if(['error','warning'].includes(m.type())&&!/GPU stall|favicon/.test(m.text())) console.log('LOG',m.text().slice(0,900)); });
  p.on('pageerror',e=>console.log('ERR',e.message,e.stack?.slice(0,400)));
  await p.goto('http://localhost:5199/');
  await p.waitForFunction('window.__game',null,{timeout:120000});
  await p.evaluate(()=>__game.hold());
  return {b,p};
}
export const shot = async (p,name)=>{ await p.evaluate(()=>{__game.draw();}); await p.screenshot({path:`/home/user/test/${name}.jpg`,type:'jpeg',quality:82,timeout:120000}); };
