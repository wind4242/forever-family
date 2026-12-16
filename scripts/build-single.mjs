#!/usr/bin/env node
/**
 * Pi App Studio 용 단일 HTML 번들 생성기
 *   public/index.html + styles.css + i18n.js + app.js → pi-app-studio-single.html
 *
 * 사용: npm run build:single
 * (Pi App Studio > Customize App With Pi AI > Settings > Upload App Code 로 올리거나,
 *  Pi Browser 에서 바로 열어 확인할 수 있습니다.)
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const pub = path.join(root, 'public');

const read = (p) => readFile(path.join(pub, p), 'utf8');
const inlineSafe = (js) => js.replace(/<\/script/gi, '<\\/script');

const [html, css, i18n, app] = await Promise.all([
  read('index.html'),
  read('styles.css'),
  read('i18n.js'),
  read('app.js'),
]);

let out = html;

out = out.replace(
  /<link rel="stylesheet" href="styles\.css"\s*\/?>/,
  `<style>\n${css}\n</style>`
);
out = out.replace(
  /<script src="i18n\.js"><\/script>/,
  `<script>\n${inlineSafe(i18n)}\n</script>`
);
out = out.replace(
  /<script src="app\.js"><\/script>/,
  `<script>\n${inlineSafe(app)}\n</script>`
);

out = out.replace(
  '<head>',
  '<head>\n  <!-- Pi Family Memorial — Pi App Studio 단일 파일 번들 (자동 생성: npm run build:single) -->'
);

if (out.includes('href="styles.css"') || out.includes('src="app.js"') || out.includes('src="i18n.js"')) {
  throw new Error('인라인 치환에 실패했습니다. index.html 의 태그 형식을 확인하세요.');
}

const target = path.join(root, 'pi-app-studio-single.html');
await writeFile(target, out, 'utf8');
console.log(`✅ 단일 번들 생성: ${target} (${(Buffer.byteLength(out) / 1024).toFixed(1)} KB)`);
