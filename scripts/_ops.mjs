import { readFile } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';
const html = await readFile('pi-app-studio-single.html', 'utf8');
const vc = new VirtualConsole();
const dom = new JSDOM(html, { url: 'https://memorial.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
    w.localStorage.setItem('pfm.lang', 'ko');
    const ops = [];
    w.__ops = ops;
    w.HTMLCanvasElement.prototype.getContext = function (kind) {
      if (kind !== '2d') return null;
      if (this.__ctx) return this.__ctx;
      const st = { fillStyle: '', strokeStyle: '', globalAlpha: 1, font: '', textAlign: '' };
      const ctx = Object.assign({}, st, {
        canvas: this,
        measureText: (t) => ({ width: String(t).length * 9 }),
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
        drawImage: () => { ops.push({ op: 'drawImage', alpha: ctx.globalAlpha }); },
        fillText: (t) => { ops.push({ op: 'text', t: String(t) }); }
      });
      ['save','restore','clearRect','fillRect','beginPath','closePath','moveTo','lineTo','bezierCurveTo','arc','ellipse','rect','stroke','translate','rotate','scale'].forEach(n => { ctx[n] = () => {}; });
      ctx.fill = () => { ops.push({ op: 'fill', style: String(ctx.fillStyle), alpha: ctx.globalAlpha }); };
      ctx.arc = (x, y, r) => { ops.push({ op: 'arc', x, y, r }); };
      ctx.ellipse = (x, y, rx, ry) => { ops.push({ op: 'ellipse', x, y, rx, ry }); };
      this.__ctx = ctx;
      return ctx;
    };
  } });
await new Promise(r => dom.window.addEventListener('load', r));
const w = dom.window, d = w.document;
const sleep = ms => new Promise(r => setTimeout(r, ms));
await sleep(300);
const click = (sel) => { const n = d.querySelector(sel); if (!n) throw new Error('no ' + sel); n.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); };
click('[data-action="demo-login"]');
await sleep(700);
click('[data-action="sample"]');
await sleep(1200);
click('[data-action="tab"][data-tab="seasonal"]');
await sleep(500);
click('[data-action="seasonal-new"]');
await sleep(200);
click('[data-action="seasonal-season"][data-season="summer"]');
await sleep(100);
click('[data-action="seasonal-activity"][data-act="walk"]');
await sleep(100);
click('[data-action="seasonal-submit"]');
await sleep(1000);
click('.s-card [data-action="watch-seasonal"]');
await sleep(1200);
w.__ops.length = 0;
w.PFM.seekPlayer(6200);
await sleep(300);
const fills = {};
for (const o of w.__ops) {
  if (o.op === 'fill' || o.op === 'ellipse' || o.op === 'arc' || o.op === 'drawImage') {
    const key = o.op + ':' + (o.style || '');
    fills[key] = (fills[key] || 0) + 1;
  }
}
console.log(JSON.stringify(fills, null, 1));
console.log('texts:', w.__ops.filter(o => o.op === 'text').map(o => o.t).slice(-12));
console.log('frame:', JSON.stringify(w.PFM.Player.frame));
