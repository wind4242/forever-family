#!/usr/bin/env node
/**
 * Pi Family Memorial — 브라우저 DOM(jsdom) 테스트
 *   npm run dom   (= npm test 에 포함)
 *
 * 단일 번들(pi-app-studio-single.html)을 jsdom 에서 실제로 클릭하며 확인합니다.
 *   1) 웰컴 → 데모 로그인 → 예시 추모관(사진 3장)
 *   2) 추모관 「계절과 함께」 탭 → 계절·취미 선택 → 계절 기록 생성
 *   3) 카드를 눌러 시청 플레이어 열기 · 다음/이전 · 재생/일시정지 · 음소거
 *   4) 5개 언어의 계절·취미·플레이어 문구 키 누락 없는지
 *   5) 다시 열어도(로컬 저장) 계절 기록이 남아 있는지 · 삭제
 *
 * 서버 모드(Express)의 계절 API 는 scripts/smoke-test.mjs 에서 확인합니다.
 */
import { readFile } from 'node:fs/promises';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const bundlePath = path.join(root, 'pi-app-studio-single.html');

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ' — ' + detail : ''}`);
}
function expect(cond, message) {
  if (!cond) throw new Error(message || 'assertion failed');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, label, timeoutMs = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    let value = null;
    try { value = fn(); } catch (e) { value = null; }
    if (value) return value;
    await sleep(40);
  }
  throw new Error('시간 초과: ' + label);
}

/**
 * jsdom 에는 캔버스 2D 가 없으므로, 실제 브라우저처럼 그려지는지 확인할 수 있게
 * 캔버스 2D 컨텍스트·captureStream·MediaRecorder 를 가짜로 채워 넣습니다.
 * (그리기 호출과 글자를 기록해 '무엇을 그렸는지'를 검증합니다.)
 */
function installCanvasStub(window, options = {}) {
  const stats = { ops: {}, texts: [], images: 0, gradients: 0, ellipses: 0, arcs: 0 };
  window.__canvasStats = stats;
  const bump = (name) => { stats.ops[name] = (stats.ops[name] || 0) + 1; };
  const methods = ['save', 'restore', 'clearRect', 'fillRect', 'strokeRect', 'beginPath', 'closePath',
    'moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo', 'arc', 'arcTo', 'ellipse', 'rect',
    'fill', 'stroke', 'clip', 'translate', 'rotate', 'scale', 'setTransform', 'resetTransform'];
  const noCanvas = options.canvas === false;
  if (noCanvas) return;
  window.HTMLCanvasElement.prototype.getContext = function (kind) {
    if (kind !== '2d') return null;
    if (this.__ctx) return this.__ctx;
    const ctx = {
      canvas: this,
      fillStyle: '#000', strokeStyle: '#000', font: '10px sans-serif', globalAlpha: 1,
      lineWidth: 1, textAlign: 'start', textBaseline: 'alphabetic',
      shadowColor: 'rgba(0,0,0,0)', shadowBlur: 0, lineCap: 'butt', lineJoin: 'miter',
      globalCompositeOperation: 'source-over',
      measureText: (t) => ({ width: String(t).length * 9 }),
      createLinearGradient: () => { stats.gradients += 1; return { addColorStop() {} }; },
      createRadialGradient: () => { stats.gradients += 1; return { addColorStop() {} }; },
      createPattern: () => null,
      setLineDash: () => {},
      getImageData: () => ({ data: new Uint8ClampedArray(4) }),
      putImageData: () => {},
      drawImage: () => { stats.images += 1; bump('drawImage'); },
      fillText: (t) => { stats.texts.push(String(t)); bump('fillText'); },
      strokeText: (t) => { stats.texts.push(String(t)); bump('fillText'); }
    };
    methods.forEach((name) => {
      ctx[name] = () => {
        bump(name);
        if (name === 'ellipse') stats.ellipses += 1;
        if (name === 'arc') stats.arcs += 1;
      };
    });
    this.__ctx = ctx;
    return ctx;
  };
  window.HTMLCanvasElement.prototype.captureStream = function () {
    const track = { kind: 'video', readyState: 'live', stop() {} };
    return { getVideoTracks: () => [track], getAudioTracks: () => [] };
  };
  window.URL.createObjectURL = () => 'blob:jsdom-fake';
  window.URL.revokeObjectURL = () => {};
  if (options.recorder !== false) {
    window.MediaRecorder = class FakeMediaRecorder {
      static isTypeSupported(mime) { return /^video\/(mp4|webm)/.test(String(mime || '')); }
      constructor(stream, opts) {
        this.stream = stream || null;
        this.mimeType = (opts && opts.mimeType) || 'video/webm';
        this.state = 'inactive';
        this.timeslice = 0;
        (window.__recorders = window.__recorders || []).push(this);
      }
      start(timeslice) { this.timeslice = timeslice; this.state = 'recording'; }
      stop() {
        if (this.state === 'inactive') return;
        this.state = 'inactive';
        const blob = new window.Blob(['fake-video'], { type: this.mimeType });
        if (typeof this.ondataavailable === 'function') this.ondataavailable({ data: blob });
        if (typeof this.onstop === 'function') this.onstop();
      }
    };
  }
}

/** 단일 번들을 jsdom 으로 띄웁니다(로컬 저장 모드). */
async function boot(html, storage, lang, options = {}) {
  const jsdomErrors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (err) => {
    const message = String((err && err.message) || err);
    // jsdom 이 구현하지 않은 브라우저 기능(스크롤·미디어 재생 등)은 제외
    if (!/Not implemented/i.test(message)) jsdomErrors.push(message);
  });
  const dom = new JSDOM(html, {
    url: 'https://memorial.test/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      // jsdom 은 스크롤을 구현하지 않으므로 스크롤 위치를 기억하는 최소 셰임을 넣습니다.
      // (스크롤 위치 보존 회귀 테스트가 실제 값으로 확인할 수 있게 합니다.)
      let scrollY = 0;
      try {
        Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
        Object.defineProperty(window, 'pageYOffset', { configurable: true, get: () => scrollY });
        window.scrollTo = (x, ny) => {
          const top = (x && typeof x === 'object') ? Number(x.top || 0) : Number(ny || 0);
          const next = Math.max(0, Math.round(top || 0));
          if (next === scrollY) return;
          scrollY = next;
          window.dispatchEvent(new window.Event('scroll'));
        };
      } catch (e) { /* 스크롤 셰임을 넣지 못해도 부팅은 계속 */ }
      window.__setScrollY = (value) => { scrollY = Math.max(0, Math.round(Number(value) || 0)); };
      window.__scrollY = () => scrollY;
      installCanvasStub(window, options);
      if (options.onWindow) options.onWindow(window);
      if (options.fetchShim) window.fetch = options.fetchShim;
      try { if (lang) window.localStorage.setItem('pfm.lang', lang); } catch (e) { /* ignore */ }
      if (storage) {
        Object.keys(storage).forEach((key) => {
          try { window.localStorage.setItem(key, storage[key]); } catch (e) { /* ignore */ }
        });
      }
    },
  });
  await new Promise((resolve) => {
    if (dom.window.document.readyState === 'complete') resolve();
    else dom.window.addEventListener('load', resolve);
  });
  await waitFor(() => dom.window.PFM, 'PFM 부트');
  await sleep(120);
  return { dom, window: dom.window, document: dom.window.document, jsdomErrors };
}

function makeUi(window, document) {
  const query = (sel) => document.querySelector(sel);
  const all = (sel) => Array.from(document.querySelectorAll(sel));
  const click = (sel) => {
    const node = typeof sel === 'string' ? query(sel) : sel;
    if (!node) throw new Error('요소를 찾지 못했습니다: ' + sel);
    node.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    return node;
  };
  const text = (sel) => {
    const node = query(sel);
    return node ? node.textContent.replace(/\s+/g, ' ').trim() : '';
  };
  return { query, all, click, text };
}

async function main() {
  const html = await readFile(bundlePath, 'utf8');
  check('단일 번들에 외부 스크립트·CSS 참조 없음',
    !/src="app\.js"|src="i18n\.js"|href="styles\.css"/.test(html),
    `${(Buffer.byteLength(html) / 1024).toFixed(1)}KB`);
  check('단일 번들에 계절 기록·플레이어 코드 포함',
    html.includes('seasonal-activities') && html.includes('data-pl-media') && html.includes('spawnSeasonFx'));
  check('단일 번들에 개인정보처리방침·AI 영상 허브 포함',
    html.includes('data-privacy-body') && html.includes('id="aiHub"') && html.includes('app.pixverse.ai'));
  check('계절 4개 한 줄 4칸 그리드 CSS(모바일 360~430px)',
    /\.ai-prompt \.prompt-picks \.chip-row\.prompt-seasons \{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/.test(html),
    'styles.css');
  check('좁은 화면(380px 이하) 스페인어 계절 칩 크기 보정',
    /@media \(max-width: 380px\)[\s\S]{0,600}html\[lang="es"\] \.ai-prompt \.prompt-picks \.prompt-seasons \.chip/.test(html),
    'styles.css');
  check('단일 번들에 Pi 결제 요청·유료 버튼 없음',
    !html.includes('createPayment') && !/data-action=\"premium\"/.test(html), 'app.js');

  /* ── i18n 준비 상태 (30개 언어) ── */
  const { window: w0 } = await boot(html, null, 'ko');
  const I18N = w0.PFM_I18N;
  check('i18n 로드', Boolean(I18N && I18N.STRINGS && I18N.SEASONS));

  const EXPECTED_LANGS = ['ko', 'en', 'ja', 'zh', 'zh-TW', 'es', 'pt', 'fr', 'de', 'it', 'nl', 'pl', 'ru', 'uk',
    'tr', 'ar', 'fa', 'ur', 'hi', 'bn', 'vi', 'id', 'ms', 'tl', 'th', 'sw', 'ro', 'el', 'cs', 'sv'];
  const langs = Object.keys(I18N.STRINGS);
  check('30개 언어 유지 (기존 5개 + 글로벌 25개)',
    langs.length === 30 && EXPECTED_LANGS.every((l) => langs.includes(l)),
    langCount(langs) + ' / ' + langs.filter((l) => !EXPECTED_LANGS.includes(l)).join(','));
  function langCount(arr) { const missing = EXPECTED_LANGS.filter((l) => !arr.includes(l)); return langs.length + '개' + (missing.length ? ' 누락:' + missing.join(',') : ''); }

  /* ── 30개 언어 메타(LANGS): 원어명·약칭·영문명·방향 ── */
  const langMeta = I18N.LANGS || [];
  const metaProblems = [];
  if (langMeta.length !== 30) metaProblems.push('count=' + langMeta.length);
  if (langMeta.map((l) => l.code).join(',') !== EXPECTED_LANGS.join(',')) metaProblems.push('order=' + langMeta.map((l) => l.code).join(','));
  langMeta.forEach((l) => {
    if (!l.label || !l.short || !l.english) metaProblems.push(l.code + ':meta');
    if (l.code === 'zh-TW' && (l.label !== '繁體中文' || l.english !== 'Chinese (Traditional)')) metaProblems.push('zh-TW:label');
    if (l.code === 'vi' && l.label !== 'Tiếng Việt') metaProblems.push('vi:label');
    if (l.code === 'ar' && l.label !== 'العربية') metaProblems.push('ar:label');
  });
  const rtlCodes = langMeta.filter((l) => l.dir === 'rtl').map((l) => l.code);
  if (rtlCodes.join(',') !== 'ar,fa,ur') metaProblems.push('rtl=' + rtlCodes.join(','));
  if (new Set(langMeta.map((l) => l.label)).size !== 30) metaProblems.push('label-dup');
  if (new Set(langMeta.map((l) => l.short)).size !== 30) metaProblems.push('short-dup');
  check('언어 메타 30개 (원어명·약칭·영문명·RTL ar/fa/ur)', metaProblems.length === 0, metaProblems.slice(0, 6).join(', ') || langMeta.length + '개');

  /* ── 30개 언어 100% 키 커버리지 · 빈 값 · 자리표시자 일치 ── */
  const baseKeys = Object.keys(I18N.STRINGS.ko);
  const phOf = (s) => (String(s).match(/\{[a-zA-Z]+\}/g) || []).sort().join(',');
  const covProblems = [];
  langs.forEach((lang) => {
    const table = I18N.STRINGS[lang] || {};
    const keys = Object.keys(table);
    if (keys.length !== baseKeys.length) covProblems.push(lang + ':count=' + keys.length);
    baseKeys.forEach((key) => {
      const v = table[key];
      if (v == null || !String(v).trim()) covProblems.push(lang + ':empty:' + key);
      else if (phOf(v) !== phOf(I18N.STRINGS.ko[key])) covProblems.push(lang + ':ph:' + key);
    });
    keys.forEach((key) => { if (!(key in I18N.STRINGS.ko)) covProblems.push(lang + ':extra:' + key); });
  });
  check('30개 언어 100% 키 커버리지 (누락·빈 값·자리표시자)',
    covProblems.length === 0, covProblems.slice(0, 6).join(', ') || baseKeys.length + '키 × ' + langs.length + '개 언어');
  check('신규 언어 검색 문구 키(lang.search·lang.noResults) 30개 언어 완비',
    langs.every((l) => I18N.STRINGS[l]['lang.search'] && I18N.STRINGS[l]['lang.noResults']),
    I18N.STRINGS.vi['lang.search'] + ' / ' + I18N.STRINGS.ar['lang.noResults']);
  check('신규 언어는 한국어 원문을 그대로 남기지 않음 (핵심 문구 10키)',
    ['vi', 'ar', 'fr', 'hi', 'sw'].every((l) => ['brand', 'nav.home', 'mem.timeline', 'create.title', 'settings.title',
      'privacy.title', 'welcome.piBtn', 'guest.submit', 'home.create', 'lang.search']
      .every((k) => I18N.STRINGS[l][k] !== I18N.STRINGS.ko[k])),
    'vi:' + I18N.STRINGS.vi.brand + ' / ar:' + I18N.STRINGS.ar.brand + ' / fr:' + I18N.STRINGS.fr.brand);
  check('30개 언어 방침 문서·문의처 존재',
    langs.every((l) => I18N.PRIVACY[l] && I18N.PRIVACY[l].title && I18N.PRIVACY[l].contactDefault && I18N.PRIVACY[l].contactDefault.length > 10));
  check('30개 언어 약관 문서·문의처 존재',
    langs.every((l) => I18N.TERMS[l] && I18N.TERMS[l].title && I18N.TERMS[l].contactDefault && I18N.TERMS[l].contactDefault.length > 10));

  /* ── 무료 개방 정책: 6개 테마 모두 무료 · 유료 잠금 문구 없음 ── */
  const themeDefs = I18N.THEMES || [];
  check('테마 6종 정의 · 모두 무료(premium=false)',
    themeDefs.length === 6 && themeDefs.every((th) => th.premium === false),
    themeDefs.map((th) => th.id + ':' + th.premium).join(','));
  const aiNoticeMissing = [];
  langs.forEach((lang) => ['ai.desc', 'ai.note'].forEach((key) => {
    if (!I18N.STRINGS[lang][key] || !String(I18N.STRINGS[lang][key]).trim()) aiNoticeMissing.push(lang + ':' + key);
  }));
  check('외부 AI 안내 문구 5개 언어 완비', aiNoticeMissing.length === 0, aiNoticeMissing.join(', ') || 'ok');
  check('외부 AI 안내 — 파이오니어 개인 계정·개인 결제로 제작, 앱 안 제작은 무료',
    /개인 계정/.test(I18N.STRINGS.ko['ai.desc']) && /무료/.test(I18N.STRINGS.ko['ai.desc']) &&
    /own account/.test(I18N.STRINGS.en['ai.desc']) && /free/.test(I18N.STRINGS.en['ai.desc']) &&
    /個人アカウント/.test(I18N.STRINGS.ja['ai.desc']) && /个人账户/.test(I18N.STRINGS.zh['ai.desc']) &&
    /cuenta/.test(I18N.STRINGS.es['ai.desc']),
    I18N.STRINGS.ko['ai.desc'].slice(0, 60));
  const freeKeys = ['settings.freeTitle', 'settings.freeBadge', 'settings.freeDesc'];
  const freeMissing = [];
  langs.forEach((lang) => freeKeys.forEach((key) => {
    if (!I18N.STRINGS[lang][key] || !String(I18N.STRINGS[lang][key]).trim()) freeMissing.push(lang + ':' + key);
  }));
  check('무료 개방 안내 문구 5개 언어 완비', freeMissing.length === 0, freeMissing.slice(0, 5).join(', ') || 'ok');
  const lockedKeys = ['settings.premium', 'settings.premiumDesc', 'settings.upgrade', 'settings.premiumOn',
    'pay.title', 'pay.opening', 'pay.approved', 'pay.completed', 'pay.cancelled',
    'pay.demoTitle', 'pay.demoNote', 'pay.demoConfirm'];
  check('유료 결제 문구 키 제거',
    langs.every((lang) => lockedKeys.every((key) => !(key in I18N.STRINGS[lang]))),
    langs.filter((lang) => lockedKeys.some((key) => key in I18N.STRINGS[lang])).join(',') || 'ok');

  const seasonIds = I18N.SEASONS.map((s) => s.id);
  check('계절 4종 정의', seasonIds.join(',') === 'spring,summer,autumn,winter', seasonIds.join(','));

  const requiredKeys = ['mem.seasonal', 'mem.timeline', 'mem.guestbook', 'season.all', 'player.play', 'player.pause',
    'player.next', 'player.prev', 'player.mute', 'player.unmute', 'player.record', 'player.close', 'seasonal.create',
    'seasonal.watch', 'seasonal.useAll', 'seasonal.noMemories',
    'player.saveVideo', 'player.saving', 'player.saveStop', 'player.saveDone', 'player.saveUnsupported',
    'player.saveFailed', 'player.saveAria', 'player.saveKeepAwake', 'player.opening', 'player.endingTitle', 'player.endingLine',
    'seasonal.sceneLine', 'seasonal.sceneAnother', 'seasonal.sceneAnotherAria', 'seasonal.sceneHint',
    'seasonal.sceneNeedAct', 'seasonal.scenePh',
    'ai.prompt.langKo', 'ai.prompt.langEn', 'ai.prompt.aria',
    'ai.prompt.copy', 'ai.prompt.copied', 'ai.prompt.copyFailed', 'ai.prompt.generic',
    'ai.prompt.activity', 'ai.prompt.custom', 'ai.prompt.another', 'ai.prompt.anotherAria',
    'ai.title', 'ai.desc', 'ai.step1', 'ai.step2', 'ai.step3', 'ai.openSite', 'ai.shareSite', 'ai.note',
    'ai.custom.add', 'ai.custom.name', 'ai.custom.url', 'ai.custom.save', 'ai.custom.saved',
    'ai.custom.deleted', 'ai.custom.badUrl', 'ai.custom.dup', 'ai.custom.full',
    'tip.promptCopy', 'tip.promptLang', 'tip.siteSave', 'tip.siteDelete'];
  const missing = [];
  langs.forEach((lang) => {
    requiredKeys.forEach((key) => {
      if (I18N.STRINGS[lang][key] == null || !String(I18N.STRINGS[lang][key]).trim()) missing.push(lang + ':' + key);
    });
    I18N.SEASONS.forEach((season) => {
      if (!I18N.STRINGS[lang]['season.' + season.id]) missing.push(lang + ':season.' + season.id);
      season.presets.forEach((preset) => {
        if (!I18N.STRINGS[lang]['act.' + season.id + '.' + preset]) missing.push(lang + ':act.' + season.id + '.' + preset);
      });
    });
  });
  check('계절·취미·플레이어 문구 5개 언어 완비', missing.length === 0, missing.slice(0, 6).join(', '));

  /* ── 공용 활동 5종(산책·낚시·등산·골프·수영) — 계절과 상관없이 같은 목록 ── */
  const sharedActs = I18N.ACTIVITIES || [];
  const actMissing = [];
  langs.forEach((lang) => {
    sharedActs.forEach((id) => {
      if (!I18N.STRINGS[lang]['act.' + id]) actMissing.push(lang + ':act.' + id);
    });
    if (!I18N.STRINGS[lang]['act.custom']) actMissing.push(lang + ':act.custom');
  });
  check('공용 활동 목록 = 산책·낚시·등산·골프·수영',
    sharedActs.join(',') === 'walk,fishing,hiking,golf,swimming', sharedActs.join(','));
  check('공용 활동 + 직접 입력 문구가 5개 언어에 모두 있음',
    actMissing.length === 0, actMissing.slice(0, 5).join(', ') || 'ok');
  check('공용 활동 한국어 라벨',
    sharedActs.map((id) => I18N.STRINGS.ko['act.' + id]).join(',') === '산책,낚시,등산,골프,수영',
    sharedActs.map((id) => I18N.STRINGS.ko['act.' + id]).join(' / '));

  /* ── 계절 4 × 활동 5(+반려동물·직접 입력) 장면 은행 ──
     같은 계절·활동이라도 세 가지 분위기의 다른 장면이 나와야 합니다. */
  const prompts = w0.PFM.Prompts || {};
  const bank = prompts.bank || {};
  const seasonsKo = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
  const seasonIds4 = ['spring', 'summer', 'autumn', 'winter'];
  const bankProblems = [];
  seasonIds4.forEach((season) => {
    sharedActs.forEach((act) => {
      const list = (bank[season] || {})[act];
      if (!Array.isArray(list) || list.length < 3) { bankProblems.push(season + '/' + act + ':count'); return; }
      list.forEach((entry, i) => {
        if (!entry || !String(entry.ko || '').trim() || !String(entry.en || '').trim()) bankProblems.push(season + '/' + act + '#' + i + ':empty');
      });
    });
  });
  check('계절 4 × 활동 5 = 20개 조합마다 장면 3가지 이상', bankProblems.length === 0, bankProblems.slice(0, 6).join(', ') || '20조합 × 3장면');

  const comboProblems = [];
  const distinctProblems = [];
  seasonIds4.forEach((season) => {
    sharedActs.forEach((act) => {
      const label = I18N.STRINGS.ko['act.' + act];
      const koTexts = [0, 1, 2].map((v) => prompts.build(season, act, '', 'ko', v));
      const enTexts = [0, 1, 2].map((v) => prompts.build(season, act, '', 'en', v));
      koTexts.forEach((text, v) => {
        if (!text.includes(seasonsKo[season])) comboProblems.push(season + '/' + act + '#ko' + v + ':계절');
        if (!text.includes(label)) comboProblems.push(season + '/' + act + '#ko' + v + ':활동');
        if (text.length < 80) comboProblems.push(season + '/' + act + '#ko' + v + ':짧음');
        const en = enTexts[v];
        if (!new RegExp(season, 'i').test(en)) comboProblems.push(season + '/' + act + '#en' + v + ':계절');
        if (!/no text/i.test(en) || !/watermark/i.test(en)) comboProblems.push(season + '/' + act + '#en' + v + ':no-text');
        if (!/(camera|35mm|film|shot)/i.test(en)) comboProblems.push(season + '/' + act + '#en' + v + ':카메라·필름');
        if (en.split(/\s+/).length < 30) comboProblems.push(season + '/' + act + '#en' + v + ':짧음');
      });
      if (new Set(koTexts).size !== 3 || new Set(enTexts).size !== 3) distinctProblems.push(season + '/' + act);
    });
  });
  check('20개 조합 모두 계절·활동이 담긴 구체적 장면 생성', comboProblems.length === 0, comboProblems.slice(0, 6).join(', ') || 'ok');
  check('같은 조합의 세 장면이 서로 다름(한국어·영어)', distinctProblems.length === 0, distinctProblems.slice(0, 6).join(', ') || 'ok');
  check('영어 프롬프트에 카메라 무빙·35mm 필름·실사 지시·no text no watermark',
    /slow lateral camera move/i.test(prompts.build('spring', 'walk', '', 'en', 0)) &&
    /35mm film look/i.test(prompts.build('spring', 'walk', '', 'en', 0)) &&
    /handheld camera/i.test(prompts.build('winter', 'fishing', '', 'en', 2)),
    prompts.build('spring', 'walk', '', 'en', 0).slice(0, 90));
  check('어색한 조합 없음 — 봄+수영에 벚꽃·나들이가 섞이지 않음',
    !/벚꽃|꽃잎/.test(prompts.build('spring', 'swimming', '', 'ko', 0)) &&
    /온수풀|수영/.test(prompts.build('spring', 'swimming', '', 'ko', 0)) &&
    !/눈|얼음/.test(prompts.build('summer', 'swimming', '', 'ko', 0)),
    prompts.build('spring', 'swimming', '', 'ko', 0).slice(0, 70));
  check('겨울+낚시에 패딩·보온병·김 같은 겨울 묘사',
    /패딩|목도리/.test(prompts.build('winter', 'fishing', '', 'ko', 0)) &&
    /보온병/.test(prompts.build('winter', 'fishing', '', 'ko', 0)),
    prompts.build('winter', 'fishing', '', 'ko', 0).slice(0, 70));
  const customPromptKo = prompts.build('winter', 'custom', '손주와 눈사람 만들기', 'ko', 1);
  const customPromptEn = prompts.build('winter', 'custom', '손주와 눈사람 만들기', 'en', 1);
  check('직접 입력 활동도 계절에 맞는 세 가지 장면',
    customPromptKo.includes('손주와 눈사람 만들기') && customPromptKo.includes('겨울') &&
    customPromptEn.includes('손주와 눈사람 만들기') &&
    new Set([0, 1, 2].map((v) => prompts.build('autumn', 'custom', '손녀와 그림 그리기', 'ko', v))).size === 3,
    customPromptKo.slice(0, 60));
  const petBank = prompts.petBank || {};
  const petProblems = [];
  seasonIds4.forEach((season) => {
    const presets = (I18N.SEASONS.filter((s) => s.id === season)[0] || {}).petPresets || [];
    presets.forEach((preset) => {
      const list = (petBank[season] || {})[preset];
      if (!Array.isArray(list) || list.length < 3) petProblems.push(season + '/' + preset + ':count');
    });
  });
  check('반려동물 계절 프리셋 16개도 장면 3가지씩', petProblems.length === 0, petProblems.slice(0, 5).join(', ') || '16프리셋 × 3장면');

  /* ── 터치 요약 말풍선 문구(5개 언어) ── */
  const tipKeys = Object.keys(I18N.STRINGS.ko).filter((key) => key.indexOf('tip.') === 0);
  const tipMissing = [];
  langs.forEach((lang) => {
    tipKeys.forEach((key) => {
      const value = I18N.STRINGS[lang][key];
      if (value == null || !String(value).trim()) tipMissing.push(lang + ':' + key);
    });
  });
  check('말풍선 요약 문구가 5개 언어 모두 있음',
    tipKeys.length >= 20 && tipKeys.includes('tip.timeline') && tipKeys.includes('tip.seasonal') &&
    tipKeys.includes('tip.guestbook') && tipKeys.includes('tip.flower') && tipMissing.length === 0,
    tipKeys.length + '개 키 · ' + tipMissing.slice(0, 5).join(', '));
  const tipKeySets = langs.map((lang) => Object.keys(I18N.STRINGS[lang]).sort().join('|'));
  check('말풍선 추가 후에도 5개 언어 키 세트 동일', tipKeySets.every((set) => set === tipKeySets[0]),
    langs.map((lang) => lang + ':' + Object.keys(I18N.STRINGS[lang]).length).join(' '));

  const backupKeys = ['settings.backup', 'settings.autoSave', 'settings.autoSaveOn', 'settings.autoSaveDesc',
    'settings.saveDevice', 'settings.loadBackup', 'settings.backupCount', 'create.autoSaveNote',
    'mem.autoSaveNote', 'mem.saveDevice', 'backup.working', 'backup.saved', 'backup.empty', 'backup.reading',
    'backup.invalid', 'backup.importConfirm', 'backup.importAction', 'backup.importing', 'backup.importDone',
    'backup.importEmpty', 'backup.autoRestored', 'backup.failed'];
  const backupMissing = [];
  langs.forEach((lang) => backupKeys.forEach((key) => {
    if (I18N.STRINGS[lang][key] == null || !String(I18N.STRINGS[lang][key]).trim()) backupMissing.push(lang + ':' + key);
  }));
  check('기기 저장·백업·복원 문구 5개 언어 완비', backupMissing.length === 0, backupMissing.slice(0, 6).join(', '));

  /* ── AI 영상 제작 사이트 정의 ── */
  const aiSites = I18N.AI_SITES || [];
  check('AI 영상 사이트 3곳 정의(Canva · PixVerse · Vidu)',
    aiSites.map((s) => s.url).join(',') ===
    'https://www.canva.com,https://app.pixverse.ai,https://www.vidu.com',
    aiSites.map((s) => s.name + ' ' + s.url).join(' / '));
  check('Kling AI 는 기본 목록에서 빠짐', !aiSites.some((s) => s.id === 'kling') &&
    !('ai.site.kling' in I18N.STRINGS.ko), aiSites.map((s) => s.id).join(','));
  const aiMissing = [];
  langs.forEach((lang) => {
    ['ai.title', 'ai.desc', 'ai.step1', 'ai.step2', 'ai.step3', 'ai.note',
      'ai.openSite', 'ai.openCopied', 'ai.openBlocked', 'ai.shareSite', 'ai.shareCopied', 'ai.shareFailed',
      'privacy.title', 'privacy.short', 'privacy.footer', 'privacy.updated', 'privacy.summary',
      'privacy.openWeb', 'privacy.close'].forEach((key) => {
      if (!I18N.STRINGS[lang][key] || !String(I18N.STRINGS[lang][key]).trim()) aiMissing.push(lang + ':' + key);
    });
    aiSites.forEach((site) => {
      if (!I18N.STRINGS[lang]['ai.site.' + site.id]) aiMissing.push(lang + ':ai.site.' + site.id);
    });
  });
  check('AI 영상·방침 UI 문구 5개 언어 완비', aiMissing.length === 0, aiMissing.slice(0, 6).join(', '));

  /* ── 개인정보처리방침 문구(5개 언어) ── */
  const privacyDocs = I18N.PRIVACY || {};
  check('방침 문구 5개 언어 존재', langs.every((l) => privacyDocs[l]), Object.keys(privacyDocs).join(','));
  const privacyProblems = [];
  langs.forEach((lang) => {
    const doc = privacyDocs[lang];
    if (!doc) { privacyProblems.push(lang + ':none'); return; }
    if (!doc.title || !doc.intro) privacyProblems.push(lang + ':title/intro');
    if (!Array.isArray(doc.sections) || doc.sections.length !== 10) privacyProblems.push(lang + ':sections');
    (doc.sections || []).forEach((sec, i) => {
      if (!sec.h || !Array.isArray(sec.p) || !sec.p.length) privacyProblems.push(lang + ':sec' + i);
    });
  });
  check('방침 10개 항목이 5개 언어 모두 채워짐', privacyProblems.length === 0, privacyProblems.slice(0, 5).join(', '));
  const koPrivacyText = (privacyDocs.ko.sections || []).map((s) => s.h + ' ' + s.p.join(' ')).join(' ');
  check('방침에 수집 정보·목적·미판매·삭제 명시',
    koPrivacyText.includes('uid') && koPrivacyText.includes('username') &&
    koPrivacyText.includes('판매') && koPrivacyText.includes('삭제') &&
    koPrivacyText.includes('이용 목적'), 'ko');
  check('방침 문의처가 5개 언어 모두 있음', langs.every((l) => privacyDocs[l].contactDefault && privacyDocs[l].contactDefault.length > 10));

  /* ── 추모관 탭 이름: 타임라인 → 사진, 계절과 함께 → 동영상 ── */
  const tabNames = { ko: ['사진', '동영상', '방명록'], en: ['Photos', 'Videos', 'Guest notes'],
    ja: ['写真', '動画', 'メッセージ'], zh: ['照片', '视频', '留言簿'], 'zh-TW': ['照片', '影片', '留言簿'],
    es: ['Fotos', 'Videos', 'Mensajes'], pt: ['Fotos', 'Vídeos', 'Livro de visitas'], fr: ['Photos', 'Vidéos', "Livre d'or"],
    de: ['Fotos', 'Videos', 'Gästebuch'], it: ['Foto', 'Video', 'Libro degli ospiti'], nl: ["Foto's", "Video's", 'Gastenboek'],
    pl: ['Zdjęcia', 'Filmy', 'Księga gości'], ru: ['Фото', 'Видео', 'Книга гостей'], uk: ['Фото', 'Відео', 'Книга гостей'],
    tr: ['Fotoğraflar', 'Videolar', 'Ziyaretçi defteri'], ar: ['الصور', 'الفيديوهات', 'سجل الزوار'],
    fa: ['عکس‌ها', 'ویدیوها', 'دفتر مهمانان'], ur: ['تصاویر', 'ویڈیوز', 'مہمانوں کی کتاب'],
    hi: ['फ़ोटो', 'वीडियो', 'अतिथि पुस्तिका'], bn: ['ছবি', 'ভিডিও', 'অতিথি পুস্তিকা'], vi: ['Ảnh', 'Video', 'Lưu bút'],
    id: ['Foto', 'Video', 'Buku tamu'], ms: ['Foto', 'Video', 'Buku tetamu'], tl: ['Mga Larawan', 'Mga Video', 'Aklat Bisita'],
    th: ['รูปภาพ', 'วิดีโอ', 'สมุดเยี่ยม'], sw: ['Picha', 'Video', 'Kitabu cha wageni'],
    ro: ['Fotografii', 'Videoclipuri', 'Carte de oaspeți'], el: ['Φωτογραφίες', 'Βίντεο', 'Βιβλίο επισκεπτών'],
    cs: ['Fotografie', 'Videa', 'Kniha návštěv'], sv: ['Foton', 'Videor', 'Gästbok'] };
  const tabProblems = [];
  langs.forEach((lang) => {
    const want = tabNames[lang];
    if (!want) { tabProblems.push(lang + ':none'); return; }
    if (I18N.STRINGS[lang]['mem.timeline'] !== want[0]) tabProblems.push(lang + ':timeline=' + I18N.STRINGS[lang]['mem.timeline']);
    if (I18N.STRINGS[lang]['mem.seasonal'] !== want[1]) tabProblems.push(lang + ':seasonal=' + I18N.STRINGS[lang]['mem.seasonal']);
    if (I18N.STRINGS[lang]['mem.guestbook'] !== want[2]) tabProblems.push(lang + ':guestbook=' + I18N.STRINGS[lang]['mem.guestbook']);
  });
  check('탭 이름이 30개 언어 모두 사진·동영상(방명록 유지)',
    tabProblems.length === 0, tabProblems.slice(0, 5).join(', ') || langs.map((l) => l + ':' + I18N.STRINGS[l]['mem.timeline'] + '/' + I18N.STRINGS[l]['mem.seasonal']).join(' '));
  check('탭 말풍선 문구도 새 이름에 맞춤',
    I18N.STRINGS.ko['tip.timeline'].includes('사진') && I18N.STRINGS.ko['tip.seasonal'].includes('추억 동영상') &&
    I18N.STRINGS.en['tip.seasonal'].toLowerCase().includes('memory video'),
    I18N.STRINGS.ko['tip.timeline'] + ' / ' + I18N.STRINGS.ko['tip.seasonal']);

  /* ── 이용약관 문구(5개 언어) ── */
  const termsDocs = I18N.TERMS || {};
  check('약관 문구 5개 언어 존재', langs.every((l) => termsDocs[l]), Object.keys(termsDocs).join(','));
  const termsProblems = [];
  langs.forEach((lang) => {
    const doc = termsDocs[lang];
    if (!doc) { termsProblems.push(lang + ':none'); return; }
    if (!doc.title || !doc.intro) termsProblems.push(lang + ':title/intro');
    if (!Array.isArray(doc.sections) || doc.sections.length !== 12) termsProblems.push(lang + ':sections');
    (doc.sections || []).forEach((sec, i) => {
      if (!sec.h || !Array.isArray(sec.p) || !sec.p.length) termsProblems.push(lang + ':sec' + i);
    });
  });
  check('약관 12개 항목이 5개 언어 모두 채워짐', termsProblems.length === 0, termsProblems.slice(0, 5).join(', '));
  const koTermsText = (termsDocs.ko.sections || []).map((s) => s.h + ' ' + s.p.join(' ')).join(' ');
  check('약관에 동의·콘텐츠·금지행위·책임·준거법 명시',
    koTermsText.includes('동의와 이용 자격') && koTermsText.includes('이용자가 올리는 콘텐츠') &&
    koTermsText.includes('금지 행위') && koTermsText.includes('책임의 한계') &&
    koTermsText.includes('대한민국 법률'), 'ko');
  check('약관 문의처가 5개 언어 모두 있음', langs.every((l) => termsDocs[l].contactDefault && termsDocs[l].contactDefault.length > 10));

  /* ── 실제 화면 흐름 ── */
  const openedWindows = [];
  const app = await boot(html, null, 'ko', {
    onWindow: (w) => {
      w.open = (url) => {
        openedWindows.push(String(url));
        return { closed: false };
      };
    },
  });
  const { window, document } = app;
  const ui = makeUi(window, document);

  await waitFor(() => ui.query('[data-action="demo-login"]'), '웰컴 화면');
  ui.click('[data-action="demo-login"]');
  await waitFor(() => ui.query('[data-action="sample"]') || ui.query('[data-action="create-open"]'), '홈 화면');
  check('데모 로그인 → 홈', window.PFM.state.mode === 'local', 'mode=' + window.PFM.state.mode);

  /* ── 하단 탭바 활성 음영(aria-current): 추모관 0개일 때 내 정원 ── */
  const currentTab = () => ui.all('#tabbar .tab[aria-current="true"]').map((b) => b.getAttribute('data-tab')).join(',');
  check('홈 화면(추모관 0개): 홈 탭 음영', currentTab() === 'home', currentTab());
  ui.click('#tabbar [data-action="go-garden"]');
  await waitFor(() => currentTab() === 'garden', '내 정원 탭 음영(추모관 0개)');
  check('추모관 0개: 내 정원 탭 음영 · 홈 빈 안내 유지',
    currentTab() === 'garden' && window.PFM.state.view === 'home' && Boolean(ui.query('[data-action="sample"]')),
    currentTab() + ' / ' + window.PFM.state.view);
  ui.click('#tabbar [data-action="go-home"]');
  await waitFor(() => currentTab() === 'home', '홈 탭 음영 복귀');
  check('홈 클릭 → 홈 탭 음영', currentTab() === 'home', currentTab());

  /* ── 개인정보처리방침: 앱 하단 바로가기 → 모달 (모든 언어) ── */
  check('앱 하단에 개인정보처리방침 바로가기',
    Boolean(ui.query('#privacyBtn')) && ui.text('#privacyBtn').includes('개인정보처리방침'), ui.text('#privacyBtn'));
  ui.click('#privacyBtn');
  await waitFor(() => ui.query('[data-privacy]'), '개인정보처리방침 시트');
  check('방침 모달 제목·시행일',
    ui.text('.privacy-sheet h2') === '개인정보처리방침' && ui.text('.privacy-meta').includes('2026년 12월 16일'),
    ui.text('.privacy-sheet h2') + ' / ' + ui.text('.privacy-meta'));
  check('방침 10개 항목 표시', ui.all('.privacy-sec').length === 10, ui.all('.privacy-sec').length + '개');
  const koBody = ui.text('[data-privacy-body]');
  check('방침 내용(수집·목적·미판매·삭제)',
    koBody.includes('수집하는 정보') && koBody.includes('이용 목적') &&
    koBody.includes('판매') && koBody.includes('삭제'), koBody.slice(0, 60));
  check('방침에 uid·username·문의처',
    koBody.includes('uid') && koBody.includes('username') && koBody.includes('developers.minepi.com'));
  check('로컬 모드에는 웹 방침 링크 없음(서버 전용)', ui.query('[data-privacy-web]') === null);

  ui.click('[data-action="privacy-lang"][data-lang="en"]');
  await waitFor(() => ui.text('.privacy-sheet h2') === 'Privacy Policy', '영문 방침');
  check('방침 영어로 바로 보기(모달 유지)',
    Boolean(ui.query('[data-privacy]')) && ui.text('[data-privacy-body]').includes('What we collect'),
    ui.text('.privacy-sheet h2'));
  ui.click('[data-action="privacy-lang"][data-lang="ja"]');
  await waitFor(() => ui.text('.privacy-sheet h2') === 'プライバシーポリシー', '일본어 방침');
  check('방침 일본어로 보기', ui.text('[data-privacy-body]').includes('収集する情報'));
  ui.click('[data-action="privacy-lang"][data-lang="ko"]');
  await waitFor(() => ui.text('.privacy-sheet h2') === '개인정보처리방침', '한국어 복귀');
  ui.click(ui.query('.privacy-sheet [data-action="close-modal"]'));
  await waitFor(() => !ui.query('[data-privacy]'), '방침 모달 닫기');
  check('방침 모달 닫힘', ui.query('[data-privacy]') === null);

  /* 설정 화면 정보 영역에도 바로가기 */
  ui.click('[data-action="go-settings"]');
  await waitFor(() => ui.query('.settings-group [data-action="open-privacy"]'), '설정 화면');
  check('설정 정보 영역에 개인정보처리방침', ui.query('.settings-group [data-action="open-privacy"]') !== null);
  ui.click('[data-action="go-home"]');
  await waitFor(() => ui.query('[data-action="sample"]') || ui.query('[data-action="create-open"]'), '홈 복귀');

  ui.click('[data-action="sample"]');
  await waitFor(() => ui.query('[data-action="tab"][data-tab="seasonal"]'), '추모관 상세(예시)', 12000);
  check('예시 추모관 · 사진 3장', window.PFM.state.memories.length === 3, window.PFM.state.memories.length + '장');
  check('추모관 상세: 내 정원 탭 음영', currentTab() === 'garden', currentTab());

  /* 홈을 거쳐 내 정원을 누르면 첫 번째 추모관 상세로 바로 이동 */
  ui.click('#tabbar [data-action="go-home"]');
  await waitFor(() => currentTab() === 'home' && ui.query('[data-action="create-open"]'), '상세 → 홈');
  ui.click('#tabbar [data-action="go-garden"]');
  await waitFor(() => ui.query('[data-action="tab"][data-tab="seasonal"]'), '내 정원 → 첫 추모관');
  check('홈에서 내 정원 클릭 → 첫 추모관 상세 · 내 정원 탭 음영',
    window.PFM.state.view === 'memorial' && currentTab() === 'garden',
    window.PFM.state.view + ' / ' + currentTab());

  /* ── 터치 요약 말풍선: 표시·위치·꼬리·클램핑·이동·자동 숨김 ──
     jsdom 에는 실제 레이아웃이 없으므로 버튼 위치(390×844 화면 기준)를 흘내 냅니다. */
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
  const TIP_W = 220;   // jsdom 은 offsetWidth 가 0 이라 app.js 의 대체 너비를 씁니다
  const fakeRects = new WeakMap();
  const setRect = (el, rect) => { fakeRects.set(el, rect); return el; };
  window.Element.prototype.getBoundingClientRect = function () {
    const r = fakeRects.get(this) || { left: 100, top: 400, width: 90, height: 40 };
    return {
      left: r.left, top: r.top, width: r.width, height: r.height,
      right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top,
      toJSON() { return { left: r.left, top: r.top, width: r.width, height: r.height }; }
    };
  };
  const tipInfo = () => {
    const node = document.querySelector('.tip-bubble');
    if (!node) return null;
    return {
      text: node.textContent,
      place: node.getAttribute('data-place'),
      left: parseFloat(node.style.left),
      top: parseFloat(node.style.top),
      arrow: parseFloat(node.style.getPropertyValue('--arrow-x')),
      shown: node.classList.contains('show')
    };
  };

  /* 1) 탭 터치 → 버튼 위에 말풍선, 꼬리는 버튼 가운데 */
  const timelineTab = setRect(ui.query('[data-action="tab"][data-tab="timeline"]'),
    { left: 20, top: 320, width: 110, height: 44 });
  ui.click(timelineTab);
  await waitFor(() => { const tip = tipInfo(); return tip && tip.shown; }, '말풍선 표시');
  const tipA = tipInfo();
  check('탭 터치 시 요약 말풍선이 뜸', tipA.text === I18N.STRINGS.ko['tip.timeline'], tipA.text);
  check('말풍선은 버튼 위(above)에 붙고 꼬리가 버튼 중앙을 가리킴',
    tipA.place === 'above' && Math.abs((tipA.left + tipA.arrow) - (20 + 55)) < 1.5 && tipA.top < 320,
    `${tipA.place} left=${tipA.left} top=${tipA.top} arrow=${tipA.arrow}`);
  check('말풍선이 화면 왼쪽 밖으로 잘리지 않음(클램핑)',
    tipA.left >= 8 && tipA.left + TIP_W <= 390 - 8 + 0.5, `left=${tipA.left}`);
  check('말풍선이 떠도 탭 전환은 그대로 동작', window.PFM.state.tab === 'timeline', window.PFM.state.tab);

  /* 2) 위 공간이 없으르 버튼 아래 + 다른 버튼을 누르면 그 자리로 이동(같은 노드 재사용) */
  const tipNodeA = document.querySelector('.tip-bubble');
  ui.click(setRect(ui.query('[data-action="tab"][data-tab="seasonal"]'),
    { left: 140, top: 2, width: 110, height: 44 }));
  await waitFor(() => ui.query('[data-action="seasonal-new"]'), '계절 탭 전환');
  const tipB = tipInfo();
  check('위 공간이 모자라면 버튼 아래(below)에 배치',
    tipB.place === 'below' && Math.abs(tipB.top - (46 + 10)) < 1.5, `${tipB.place} top=${tipB.top}`);
  check('다른 버튼을 터치하면 말풍선이 새 위치로 이동',
    document.querySelector('.tip-bubble') === tipNodeA && tipB.text === I18N.STRINGS.ko['tip.seasonal'], tipB.text);

  /* 3) 오른쪽 끝 버튼도 화면 안으로 클램핑 + 필터 동작 유지 */
  ui.click(setRect(ui.query('[data-action="season-filter"][data-season="winter"]'),
    { left: 300, top: 400, width: 82, height: 30 }));
  await waitFor(() => window.PFM.state.seasonalFilter === 'winter', '계절 필터 적용');
  const tipC = tipInfo();
  check('오른쪽 끝 버튼도 화면 안에 들어오도록 클램핑',
    tipC.left >= 8 && tipC.left + TIP_W <= 390 - 8 + 0.5 &&
    Math.abs((tipC.left + tipC.arrow) - (300 + 41)) < 1.5,
    `left=${tipC.left} arrow=${tipC.arrow}`);
  check('계절 필터 말풍선 문구(겨울)', tipC.text === I18N.STRINGS.ko['tip.seasonWinter'], tipC.text);
  check('말풍선이 떠도 계절 필터는 적용됨', window.PFM.state.seasonalFilter === 'winter', window.PFM.state.seasonalFilter);

  /* 3-1) 감춤과 프레임이 겹쳐도 말풍선은 하나 · 스크롤하면 버튼을 따라감 */
  ui.click(setRect(ui.query('[data-action="tab"][data-tab="timeline"]'),
    { left: 20, top: 320, width: 110, height: 44 }));
  window.dispatchEvent(new window.Event('scroll'));
  ui.click(setRect(ui.query('[data-action="tab"][data-tab="seasonal"]'),
    { left: 300, top: 320, width: 110, height: 44 }));
  await waitFor(() => { const tip = tipInfo(); return tip && tip.shown; }, '말풍선(잔상 확인 뒤)');
  await sleep(450);
  check('감춤과 프레임이 겹쳐도 말풍선은 하나만',
    document.querySelectorAll('.tip-bubble').length === 1,
    document.querySelectorAll('.tip-bubble').length + '개');
  setRect(ui.query('[data-action="tab"][data-tab="seasonal"]'),
    { left: 40, top: 420, width: 110, height: 44 });
  window.dispatchEvent(new window.Event('scroll'));
  await sleep(80);
  const moved = tipInfo();
  check('스크롤·재렌더 뒤에도 말풍선이 버튼을 따라감',
    moved && Math.abs((moved.left + moved.arrow) - (40 + 55)) < 1.5,
    moved ? `left=${moved.left} arrow=${moved.arrow}` : 'none');

  /* 4) 계절 필터 바로 아래에 추억 동영상 만들기 버튼 */
  const filtersBox = ui.query('.season-filters');
  const createBtn = ui.query('.season-create [data-action="seasonal-new"]');
  const nextAfterFilters = filtersBox.nextElementSibling;
  check('계절 필터 바로 아래에 추억 동영상 만들기 버튼',
    Boolean(createBtn) && nextAfterFilters && nextAfterFilters.contains(createBtn),
    nextAfterFilters ? nextAfterFilters.className : 'none');
  check('추억 동영상 만들기 버튼이 목록·AI 허브보다 위',
    Boolean(createBtn) && Boolean(ui.query('.s-grid, .empty')) &&
    (createBtn.compareDocumentPosition(ui.query('.s-grid, .empty')) & 4) === 4,
    'order ok');

  ui.click(ui.query('[data-action="season-filter"][data-season="all"]'));
  await waitFor(() => window.PFM.state.seasonalFilter === 'all', '전체 필터 복귀');

  /* 5) 시트를 여는 버튼을 누르면 말풍선은 정리(시트 뒤 보임 방지) */
  ui.click(ui.query('[data-action="upload-open"]'));
  await waitFor(() => ui.query('.sheet'), '업로드 시트');
  check('시트가 열리면 말풍선은 정리됨', document.querySelector('.tip-bubble') === null);
  ui.click(ui.query('.sheet [data-action="close-modal"]'));
  await waitFor(() => !ui.query('.sheet'), '업로드 시트 닫기');

  /* 6) 약 2.6초 뒤 자동으로 사라집니다 */
  ui.click(setRect(ui.query('[data-action="tab"][data-tab="guestbook"]'),
    { left: 250, top: 320, width: 110, height: 44 }));
  await waitFor(() => { const tip = tipInfo(); return tip && tip.shown; }, '말풍선 재표시');
  check('방명록 탭 말풍선 문구', tipInfo().text === I18N.STRINGS.ko['tip.guestbook'], tipInfo().text);
  await sleep(3000);
  check('약 2.6초 뒤 말풍선이 부드럽게 사라짐', document.querySelector('.tip-bubble') === null,
    document.querySelector('.tip-bubble') ? 'still visible' : 'removed');
  check('말풍선은 대화상자·탭 요소를 가로막지 않음(pointer-events: none)',
    /\n\.tip-bubble \{[^}]*pointer-events: none/.test(html), 'css');

  /* 계절 탭 */
  ui.click('[data-action="tab"][data-tab="seasonal"]');
  const seasonalTabLabel = ui.text('[data-action="tab"][data-tab="seasonal"]');
  await waitFor(() => ui.query('[data-action="seasonal-new"]'), '계절 탭');
  check('「사진」·「동영상」 탭 표시', seasonalTabLabel === '동영상' &&
    ui.text('[data-action="tab"][data-tab="timeline"]') === '사진' &&
    ui.text('[data-action="tab"][data-tab="guestbook"]') === '방명록' && ui.query('.season-filters'),
    ui.text('[data-action="tab"][data-tab="timeline"]') + ' / ' + seasonalTabLabel);
  check('계절 탭 빈 상태 안내', ui.text('.empty').length > 0 || ui.query('.s-grid'), 'ok');

  /* ── 외부 AI 사이트로 영상 만들기: 3단계 · 카드 한 줄 · 내 사이트 접기 ── */
  check('허브 제목으로 위쪽 「＋ 추억 동영상 만들기」와 역할 구분',
    ui.text('#aiHub h3') === '외부 AI 사이트로 영상 만들기' &&
    ui.text('[data-action="seasonal-new"]').includes('추억 동영상 만들기'),
    ui.text('#aiHub h3') + ' / ' + ui.text('[data-action="seasonal-new"]'));
  check('허브에 ①②③ 3단계가 한눈에',
    ui.all('#aiHub .ai-step').length === 3 &&
    ui.text('#aiHub .ai-step').length > 0 &&
    ui.all('#aiHub .ai-step').map((n) => n.textContent.replace(/\s+/g, ' ').trim()).join(' / ') ===
      '1 계절·활동 고르기 / 2 프롬프트 확인 / 3 사이트 열기',
    ui.all('#aiHub .ai-step').map((n) => n.textContent.replace(/\s+/g, ' ').trim()).join(' / '));
  check('AI 영상 사이트 3곳 표시', ui.all('#aiHub a[data-ai-link]').length === 3,
    ui.all('#aiHub a[data-ai-link]').map((a) => a.textContent.replace(/\s+/g, ' ').trim()).join(' / ').slice(0, 80));
  const aiHrefs = ui.all('#aiHub a[data-ai-link]').map((a) => a.getAttribute('href'));
  check('Canva · PixVerse · Vidu 주소(4번째 Kling AI 없음)',
    aiHrefs.join(',') === 'https://www.canva.com,https://app.pixverse.ai,https://www.vidu.com' &&
    !ui.text('#aiHub').includes('Kling'),
    aiHrefs.join(' '));
  const canvaLink = ui.query('#aiHub a[data-ai-link][data-ai-link="canva"]');
  check('새 창(target=_blank) · noopener 로 열림',
    canvaLink.getAttribute('target') === '_blank' && (canvaLink.getAttribute('rel') || '').includes('noopener'),
    canvaLink.getAttribute('target') + ' / ' + canvaLink.getAttribute('rel'));
  check('사이트마다 「프롬프트 복사 + 열기」 주 버튼 3개',
    ui.all('#aiHub [data-site] [data-action="prompt-open-site"]').length === 3 &&
    ui.text('#aiHub [data-action="prompt-open-site"][data-site="canva"]').includes('프롬프트 복사 + 열기'),
    ui.text('#aiHub [data-action="prompt-open-site"][data-site="canva"]'));
  check('사이트마다 「공유」 작은 보조 버튼 3개',
    ui.all('#aiHub [data-site] [data-action="share-ai-site"]').length === 3 &&
    ui.text('#aiHub [data-action="share-ai-site"][data-site="canva"]') === '공유');
  check('카드에서 「🔗 주소 복사」 3번째 줄 제거 · 주소(url) 줄도 없음',
    ui.query('#aiHub [data-action="copy-ai-site"]') === null &&
    ui.query('#aiHub .ai-site-url') === null &&
    ui.query('#aiHub .ai-site-minirow') === null, 'ok');
  check('카드마다 안내 라벨(사진으로 영상 만들기 등)·파이오니어 개인 계정·개인 결제 안내',
    ui.text('#aiHub').includes('사진으로 영상 만들기') &&
    ui.text('#aiHub').includes('개인 계정·개인 결제') &&
    ui.text('#aiHub').includes('무료로 바로 만들고 저장'),
    ui.text('#aiHub').slice(0, 100));
  check('「프롬프트 복사」는 작은 복사 칩(거대한 전체 폭 버튼 아님)',
    Boolean(ui.query('#aiHub .prompt-copy.chip')) && !ui.query('#aiHub .prompt-copy.btn'),
    ui.text('#aiHub .prompt-copy'));

  /* 내 AI 사이트 — 평소엔 「＋ 내 AI 사이트 추가」만, 누를 때만 입력칸 */
  check('내 AI 사이트 입력칸은 기본으로 접혀 있음',
    ui.query('#aiCustom [data-action="toggle-ai-custom"]') !== null &&
    ui.query('#ai-site-name') === null && ui.query('#ai-site-url') === null,
    ui.text('#aiCustom .ai-custom-toggle'));
  ui.click('#aiCustom [data-action="toggle-ai-custom"]');
  await waitFor(() => ui.query('#ai-site-name'), '내 AI 사이트 입력칸 펼치기');
  check('버튼을 누르면 입력칸·저장 버튼이 펼쳐짐',
    Boolean(ui.query('#ai-site-name')) && Boolean(ui.query('#ai-site-url')) &&
    ui.query('#aiCustom [data-action="toggle-ai-custom"]').getAttribute('aria-expanded') === 'true');

  let copiedText = null;
  Object.defineProperty(window.navigator, 'clipboard', {
    value: { writeText: (text) => { copiedText = text; return Promise.resolve(); } },
    configurable: true,
  });

  /* ── 추천 프롬프트: 계절·활동에 맞춰 자동 생성 · 언어 전환 · 수정 · 복사 ── */
  const promptArea = () => ui.query('#ai-prompt-hub');
  check('동영상 탭 AI 허브에 추천 프롬프트 카드',
    Boolean(ui.query('#aiHub [data-prompt-card="hub"]')) && Boolean(promptArea()));
  const defaultPrompt = promptArea() ? promptArea().value : '';
  check('프롬프트에 이 추모관의 대상·계절·활동이 담김',
    defaultPrompt.length > 40 && defaultPrompt.includes('김순자') && /(봄|여름|가을|겨울)/.test(defaultPrompt) &&
    defaultPrompt.includes('산책'),
    defaultPrompt.slice(0, 70));
  check('프롬프트 언어 선택(한국어/영어) · 🔄 다른 장면 · 복사 버튼',
    ui.all('[data-action="prompt-lang"][data-loc="hub"]').length === 2 &&
    Boolean(ui.query('#aiHub [data-action="prompt-another"][data-loc="hub"]')) &&
    Boolean(ui.query('#aiHub [data-action="prompt-copy"][data-loc="hub"]')),
    ui.text('#aiHub .prompt-copy'));
  check('「🔄 다른 장면」은 언어 버튼과 같은 줄에 있음',
    (() => {
      const row = ui.query('[data-prompt-card="hub"] .prompt-langs');
      return Boolean(row) && Boolean(row.querySelector('[data-action="prompt-another"]')) &&
        row.querySelectorAll('[data-action="prompt-lang"]').length === 2;
    })(), 'prompt-langs');
  const promptActLabels = ui.all('[data-action="prompt-activity"][data-loc="hub"]').map((b) => b.textContent.trim());
  check('프롬프트 계절 4 · 활동 6(산책·낚시·등산·골프·수영·직접 입력)',
    ui.all('[data-action="prompt-season"][data-loc="hub"]').length === 4 &&
    promptActLabels.length === 6 &&
    promptActLabels.join(' / ') === '산책 / 낚시 / 등산 / 골프 / 수영 / ✏️ 직접 입력',
    promptActLabels.join(' / '));
  check('계절 칩 4개가 한 줄 그리드(prompt-seasons) 안에 있음',
    (() => {
      const row = ui.query('[data-prompt-card="hub"] .prompt-seasons');
      return Boolean(row) && row.querySelectorAll('[data-action="prompt-season"]').length === 4;
    })(), 'prompt-seasons');

  ui.click('[data-action="prompt-season"][data-loc="hub"][data-season="summer"]');
  await waitFor(() => (promptArea() ? promptArea().value : '').includes('여름'), '여름 프롬프트');
  const summerPrompt = promptArea().value;
  check('계절을 바꾸면 프롬프트가 그 계절 장면으로 새로 생성됨(활동은 유지)',
    summerPrompt.includes('여름') && summerPrompt.includes('산책') && !summerPrompt.includes('벚꽃'),
    summerPrompt.slice(0, 80));

  ui.click('[data-action="prompt-activity"][data-loc="hub"][data-act="golf"]');
  await waitFor(() => (promptArea() ? promptArea().value : '').includes('골프'), '활동 반영');
  check('활동을 바꾸면 프롬프트도 바뀜', promptArea().value.includes('골프'), promptArea().value.slice(0, 60));

  /* 🔄 다른 장면 — 같은 계절·활동 안에서 다른 분위기로 순환 */
  const sceneTexts = [promptArea().value];
  for (let i = 0; i < 2; i++) {
    ui.click('#aiHub [data-action="prompt-another"][data-loc="hub"]');
    await sleep(60);
    sceneTexts.push(promptArea().value);
  }
  check('「🔄 다른 장면」을 누르면 같은 계절·활동에서 프롬프트가 바뀜',
    new Set(sceneTexts).size === 3 && sceneTexts.every((v) => v.includes('여름') && v.includes('골프')),
    sceneTexts.map((v) => v.slice(0, 22)).join(' | '));
  ui.click('#aiHub [data-action="prompt-another"][data-loc="hub"]');
  await waitFor(() => promptArea().value === sceneTexts[0], '장면 순환 복귀');
  check('세 장면을 다 보면 처음 장면으로 돌아옴', promptArea().value === sceneTexts[0], promptArea().value.slice(0, 40));

  ui.click('[data-action="prompt-lang"][data-loc="hub"][data-lang="en"]');
  await waitFor(() => /summer/i.test(promptArea() ? promptArea().value : ''), '영어 프롬프트');
  const enPrompt = promptArea().value;
  check('영어 프롬프트(영문 AI 사이트용) 제공',
    /golf/i.test(enPrompt) && /summer/i.test(enPrompt) && /no text/i.test(enPrompt) && /watermark/i.test(enPrompt) &&
    /(camera|shot|film)/i.test(enPrompt), enPrompt.slice(0, 90));

  const editable = promptArea();
  editable.value = '수정한 프롬프트: 여름 바다를 걷는 가족';
  editable.dispatchEvent(new window.Event('input', { bubbles: true }));
  check('프롬프트를 직접 수정할 수 있음',
    promptArea().value.includes('수정한 프롬프트') && window.PFM.state.aiPrompt.hub.edited === true,
    promptArea().value.slice(0, 40));

  copiedText = null;
  ui.click('#aiHub [data-action="prompt-copy"][data-loc="hub"]');
  await waitFor(() => copiedText, '프롬프트 복사');
  check('「복사」가 수정한 문구를 클립보드로 복사',
    copiedText === '수정한 프롬프트: 여름 바다를 걷는 가족', String(copiedText).slice(0, 50));
  await waitFor(() => ui.text('#aiHub [data-action="prompt-copy"][data-loc="hub"]').includes('복사됨!'), '복사됨 표시');
  check('복사하면 버튼이 「복사됨!」으로 바뀜',
    ui.text('#aiHub [data-action="prompt-copy"][data-loc="hub"]').includes('복사됨!'),
    ui.text('#aiHub [data-action="prompt-copy"][data-loc="hub"]'));
  await sleep(2600);
  check('잠시 뒤 「복사」로 돌아옴',
    ui.text('#aiHub [data-action="prompt-copy"][data-loc="hub"]') === '📋 복사',
    ui.text('#aiHub [data-action="prompt-copy"][data-loc="hub"]'));

  /* ── 사이트 카드: 「프롬프트 복사 + 열기」 · 「프롬프트+주소 보내기」 ── */
  openedWindows.length = 0;
  copiedText = null;
  ui.click('#aiHub [data-action="prompt-open-site"][data-site="canva"]');
  await waitFor(() => copiedText, '프롬프트 복사 + 열기');
  check('「프롬프트 복사 + 열기」가 Canva를 열고 프롬프트를 복사(주소로 덮어쓰지 않음)',
    openedWindows[0] === 'https://www.canva.com' && copiedText === '수정한 프롬프트: 여름 바다를 걷는 가족',
    String(openedWindows[0]) + ' / ' + String(copiedText).slice(0, 40));
  await waitFor(() => ui.text('#toast').includes('열었어요'), '열기 안내 토스트');
  check('열기 안내 토스트에 붙여넣기 안내',
    ui.text('#toast').includes('Canva') && ui.text('#toast').includes('붙여넣기'), ui.text('#toast'));

  /* 팝업이 막히면 프롬프트는 복사하고 브라우저에서 열라는 안내 */
  const realOpen = window.open;
  window.open = () => null;
  copiedText = null;
  ui.click('#aiHub [data-action="prompt-open-site"][data-site="vidu"]');
  await waitFor(() => ui.text('#toast').includes('브라우저에서'), '팝업 차단 안내');
  check('팝업이 막혀도 프롬프트를 복사하고 브라우저에서 열라는 안내',
    copiedText === '수정한 프롬프트: 여름 바다를 걷는 가족' &&
    ui.text('#toast').includes('브라우저에서') && ui.text('#toast').includes('Vidu'), ui.text('#toast'));
  window.open = realOpen;

  /* 공유 시트(Web Share API) — 프롬프트와 주소를 함께 */
  const shared = [];
  Object.defineProperty(window.navigator, 'share', {
    value: (payload) => { shared.push(payload); return Promise.resolve(); }, configurable: true,
  });
  ui.click('#aiHub [data-action="share-ai-site"][data-site="pixverse"]');
  await waitFor(() => shared.length === 1, '공유 시트 호출');
  check('「공유」가 프롬프트와 주소를 함께 공유',
    shared[0].text.includes('수정한 프롬프트: 여름 바다를 걷는 가족') &&
    shared[0].text.includes('https://app.pixverse.ai'), String(shared[0].text).slice(0, 90));

  /* 공유를 지원하지 않는 환경 → 둘을 한 번에 복사 */
  Object.defineProperty(window.navigator, 'share', { value: undefined, configurable: true });
  copiedText = null;
  ui.click('#aiHub [data-action="share-ai-site"][data-site="canva"]');
  await waitFor(() => copiedText, '공유 대신 복사');
  check('공유 미지원이면 프롬프트+주소를 한 번에 복사',
    copiedText.includes('수정한 프롬프트: 여름 바다를 걷는 가족') && copiedText.includes('https://www.canva.com'),
    String(copiedText).slice(0, 90));
  await waitFor(() => ui.text('#toast').includes('함께 복사'), '함께 복사 안내');
  check('함께 복사 안내 토스트', ui.text('#toast').includes('프롬프트와 주소'), ui.text('#toast'));

  /* ── 내 AI 사이트 (localStorage) ── */
  check('「＋ 내 AI 사이트 추가」 입력칸',
    Boolean(ui.query('#aiCustom #ai-site-name')) && Boolean(ui.query('#aiCustom #ai-site-url')) &&
    ui.text('#aiCustom .ai-custom-toggle').includes('닫기'), ui.text('#aiCustom .ai-custom-toggle'));

  ui.query('#ai-site-url').value = 'javascript:alert(1)';
  ui.click('[data-action="save-ai-site"]');
  await waitFor(() => ui.query('#aiCustom .field-error'), '잘못된 주소 안내');
  check('https 가 아닌 주소는 저장하지 않고 안내',
    ui.all('[data-own-site]').length === 0 &&
    ui.text('#aiCustom .field-error').includes('https') &&
    !window.localStorage.getItem('pfm.aisites.v1'),
    ui.text('#aiCustom .field-error'));

  ui.query('#ai-site-name').value = '룸라';
  ui.query('#ai-site-url').value = 'lumalabs.ai/dream';
  ui.click('[data-action="save-ai-site"]');
  await waitFor(() => ui.query('[data-own-site]'), '내 사이트 저장');
  check('이름·주소를 저장해 기본 사이트와 같은 형식으로 표시',
    Boolean(ui.query('[data-own-site="https://lumalabs.ai/dream"]')) &&
    ui.text('[data-own-site]').includes('룸라'), ui.text('[data-own-site]'));
  const ownStored = JSON.parse(window.localStorage.getItem('pfm.aisites.v1') || '[]');
  check('내 사이트가 기기(localStorage)에 저장',
    ownStored.length === 1 && ownStored[0].name === '룸라' && ownStored[0].url === 'https://lumalabs.ai/dream',
    JSON.stringify(ownStored));
  check('저장하면 입력칸이 접히고 「＋ 내 AI 사이트 추가」로 돌아옴',
    ui.query('#ai-site-url') === null &&
    ui.text('#aiCustom .ai-custom-toggle').includes('내 AI 사이트 추가'),
    ui.text('#aiCustom .ai-custom-toggle'));
  check('내 사이트에 작은 「삭제」(✕) 버튼',
    Boolean(ui.query('[data-own-site] [data-action="delete-ai-site"]')) &&
    ui.query('[data-own-site] .ai-site-minirow') === null);
  check('내 사이트에도 「프롬프트 복사 + 열기」·「공유」 버튼',
    Boolean(ui.query('[data-own-site] [data-action="prompt-open-site"]')) &&
    Boolean(ui.query('[data-own-site] [data-action="share-ai-site"]')), 'ok');
  openedWindows.length = 0;
  copiedText = null;
  ui.click('[data-own-site] [data-action="prompt-open-site"]');
  await waitFor(() => copiedText, '내 사이트 프롬프트 복사 + 열기');
  check('내 사이트도 프롬프트 복사 후 열림',
    openedWindows[0] === 'https://lumalabs.ai/dream' && copiedText.includes('수정한 프롬프트'),
    String(openedWindows[0]) + ' / ' + String(copiedText).slice(0, 40));

  ui.click('#aiCustom [data-action="toggle-ai-custom"]');
  await waitFor(() => ui.query('#ai-site-url'), '입력칸 다시 펼치기');
  check('다시 펼치면 이름·주소칸이 비어 있음',
    ui.query('#ai-site-url').value === '' && ui.query('#ai-site-name').value === '');
  ui.query('#ai-site-name').value = '룸라2';
  ui.query('#ai-site-url').value = 'https://www.canva.com';
  ui.click('[data-action="save-ai-site"]');
  await waitFor(() => (ui.text('#aiCustom .field-error') || '').includes('이미'), '중복 주소 안내');
  check('기본 사이트·이미 저장한 주소는 중복 저장하지 않음',
    JSON.parse(window.localStorage.getItem('pfm.aisites.v1') || '[]').length === 1,
    ui.text('#aiCustom .field-error'));

  /* 직접 고친 프롬프트에서도 「다른 장면」은 새 장면을 보여 줌 */
  const editedHubText = promptArea().value;
  ui.click('#aiHub [data-action="prompt-another"][data-loc="hub"]');
  await sleep(80);
  check('직접 고친 프롬프트라도 「다른 장면」을 누르면 새 장면으로 바뀌',
    promptArea().value !== editedHubText && window.PFM.state.aiPrompt.hub.edited === false &&
    promptArea().value.length > 60,
    promptArea().value.slice(0, 60));

  /* 계절 기록 만들기 */
  ui.click('[data-action="seasonal-new"]');
  await waitFor(() => ui.query('.season-opts'), '계절 선택 시트');
  check('계절 선택 4개', ui.all('[data-action="seasonal-season"]').length === 4);

  ui.click('[data-action="seasonal-season"][data-season="summer"]');
  await waitFor(() => ui.query('[data-action="seasonal-activity"][data-act="walk"]'), '활동 목록');
  const summerActs = ui.all('[data-action="seasonal-activity"]').map((b) => b.textContent.trim());
  check('시트 활동 6 = 산책·낚시·등산·골프·수영·직접 입력',
    summerActs.length === 6 && summerActs.join(' / ') === '산책 / 낚시 / 등산 / 골프 / 수영 / ✏️ 직접 입력',
    summerActs.join(' / '));

  ui.click('[data-action="seasonal-activity"][data-act="walk"]');
  await waitFor(() => ui.query('[data-action="seasonal-useall"][aria-pressed="true"]'), '전체 장면 선택');
  check('전체 사진·동영상 자동 포함이 기본', ui.query('[data-action="seasonal-useall"]').getAttribute('aria-pressed') === 'true');

  /* 중복 제거 회귀 — 시트에는 추천 프롬프트가 없고, 앱 내 생성 항목만 남습니다. */
  check('「추억 동영상 만들기」 시트에서는 중복된 추천 프롬프트를 제거',
    ui.query('#ai-prompt-sheet') === null &&
    ui.query('.sheet [data-prompt-card]') === null &&
    ui.query('.sheet [data-action="prompt-copy"]') === null &&
    ui.query('.sheet [data-action="prompt-another"]') === null,
    ui.query('.sheet') ? ui.text('.sheet h2') : 'none');
  check('시트는 계절·활동·제작 방식·길이·음악·장면·만들기에만 집중',
    Boolean(ui.query('.sheet [data-action="seasonal-mode"]')) &&
    Boolean(ui.query('.sheet [data-action="seasonal-length"]')) &&
    Boolean(ui.query('.sheet [data-action="seasonal-music"]')) &&
    Boolean(ui.query('.sheet [data-action="seasonal-submit"]')),
    'ok');
  check('허브의 추천 프롬프트는 아래쪽 AI 허브에만 남아 있음',
    Boolean(ui.query('#aiHub [data-prompt-card="hub"]')) &&
    Boolean(ui.query('#aiHub [data-action="prompt-copy"]')) &&
    Boolean(ui.query('#aiHub [data-action="prompt-another"]')));

  /* ── 시트 안 「장면 분위기·자막 문구」 (PROMPT_BANK 연동 + 🔄 다른 문구) ── */
  const sceneField = () => document.getElementById('s-scene');
  check('시트에 장면 분위기·자막 문구 칸(중복 허브 아님)',
    Boolean(sceneField()) && ui.text('.scene-line h3').includes('장면 분위기·자막 문구') &&
    ui.query('.sheet #ai-prompt-sheet') === null, ui.text('.scene-line h3') || 'none');
  const autoSceneLine = sceneField() ? sceneField().value : '';
  check('고른 계절·활동(여름·산책)에 맞는 문구가 자동으로 채워짐',
    autoSceneLine.includes('산책') && autoSceneLine.length > 15, autoSceneLine.slice(0, 40));
  ui.click('[data-action="seasonal-scene-another"]');
  await waitFor(() => {
    const node = document.getElementById('s-scene');
    return node && node.value && node.value !== autoSceneLine;
  }, '다른 문구');
  const anotherSceneLine = document.getElementById('s-scene').value;
  check('🔄 다른 문구 — 같은 계절·활동의 다른 장면 문구로 바뀜',
    anotherSceneLine !== autoSceneLine && anotherSceneLine.includes('산책'), anotherSceneLine.slice(0, 40));
  check('다른 문구를 눌러도 시트는 그대로(추천 프롬프트 허브 없음)',
    Boolean(ui.query('.sheet [data-action="seasonal-scene-another"]')) && ui.query('.sheet [data-prompt-card]') === null);

  // 제목·자막 입력 (자막 문구는 직접 고쳐서 영상에 반영되는지 확인)
  const chosenSceneLine = '바닷가를 나란히 걷는 여름 오후.';
  document.getElementById('s-scene').value = chosenSceneLine;
  document.getElementById('s-title').value = '여름 바다에서';
  document.getElementById('s-note').value = '올여름엔 같이 바닷가를 걸어요.';

  // 직접 장면 고르기로 전환해 2장만 선택
  ui.click('[data-action="seasonal-useall"]');
  await waitFor(() => ui.query('.scene-grid'), '장면 선택 목록');
  check('장면 선택 목록(사진 3장)', ui.all('[data-action="seasonal-scene"]').length === 3);
  const picks = ui.all('[data-action="seasonal-scene"]');
  ui.click(picks[0]);
  await sleep(60);
  ui.click(ui.all('[data-action="seasonal-scene"]')[1]);
  await waitFor(() => ui.all('[data-action="seasonal-scene"][aria-pressed="true"]').length === 2, '2장 선택');
  check('장면 2장 선택', ui.all('[data-action="seasonal-scene"][aria-pressed="true"]').length === 2);

  ui.click('[data-action="seasonal-submit"]');
  await waitFor(() => ui.query('.s-card'), '계절 기록 카드');
  const cardText = ui.text('.s-card');
  check('계절 기록 생성', cardText.includes('여름 바다에서'), cardText.slice(0, 60));
  check('카드에 장면 수 표시', /2/.test(ui.text('.s-card .s-meta')), ui.text('.s-card .s-meta'));

  const stored = window.PFM.Local.read().seasonalActivities;
  check('로컬 저장(IndexedDB/localStorage)에 기록', stored.length === 1 && stored[0].season === 'summer' && stored[0].memoryIds.length === 2,
    stored.length ? stored[0].season + ' · scenes=' + stored[0].memoryIds.length : 'none');
  check('고른 장면 문구가 기록에 저장', stored[0].sceneLine === chosenSceneLine, stored[0].sceneLine);
  check('카드에도 고른 장면 문구가 보임', cardText.includes('바닷가를 나란히 걷는'), ui.text('.s-card .s-line'));

  /* ── 스크롤 위치 보존: 같은 화면에서 필터·탭·칩·헌화를 눌러도 맨 위로 튀지 않음 ── */
  const getY = () => window.__scrollY();
  const setY = (y) => window.__setScrollY(y);
  const keepsScroll = (label, selector, y) => {
    setY(y);
    const before = getY();
    ui.click(selector);
    const after = getY();
    check('스크롤 유지 · ' + label, before === y && after === y, before + ' → ' + after);
    return after;
  };

  ui.click('[data-action="tab"][data-tab="seasonal"]');
  await waitFor(() => ui.query('.season-filters'), '계절 탭');
  keepsScroll('계절 필터 봄', '[data-action="season-filter"][data-season="spring"]', 900);
  keepsScroll('계절 필터 여름', '[data-action="season-filter"][data-season="summer"]', 900);
  keepsScroll('계절 필터 가을', '[data-action="season-filter"][data-season="autumn"]', 900);
  keepsScroll('계절 필터 겨울', '[data-action="season-filter"][data-season="winter"]', 900);
  keepsScroll('계절 필터 전체', '[data-action="season-filter"][data-season="all"]', 900);
  keepsScroll('탭 · 방명록', '[data-action="tab"][data-tab="guestbook"]', 760);
  keepsScroll('탭 · 사진', '[data-action="tab"][data-tab="timeline"]', 760);
  keepsScroll('탭 · 동영상', '[data-action="tab"][data-tab="seasonal"]', 760);
  await waitFor(() => ui.query('#aiHub'), '동영상 탭 AI 허브');
  keepsScroll('프롬프트 계절 · 가을', '[data-action="prompt-season"][data-loc="hub"][data-season="autumn"]', 1400);
  keepsScroll('프롬프트 활동 · 낚시', '[data-action="prompt-activity"][data-loc="hub"][data-act="fishing"]', 1400);
  keepsScroll('프롬프트 언어 · EN', '[data-action="prompt-lang"][data-loc="hub"][data-lang="en"]', 1400);
  keepsScroll('프롬프트 다른 장면', '[data-action="prompt-another"][data-loc="hub"]', 1400);
  keepsScroll('헌화 · 촛불', '[data-action="rite"][data-type="candle"]', 520);

  /* 언어를 바꿔 화면 전체를 다시 그려도 스크롤은 그대로 */
  setY(880);
  ui.click('#langBtn');
  await waitFor(() => ui.query('[data-action="set-lang"][data-lang="en"]'), '언어 시트');
  ui.click('[data-action="set-lang"][data-lang="en"]');
  await waitFor(() => ui.text('[data-action="tab"][data-tab="timeline"]') === 'Photos', '영어 전환');
  check('언어를 바꿔 전될 다시 그려도 스크롤 유지', getY() === 880, 'scrollY=' + getY());
  ui.click('#langBtn');
  await waitFor(() => ui.query('[data-action="set-lang"][data-lang="ko"]'), '언어 시트(복귀)');
  ui.click('[data-action="set-lang"][data-lang="ko"]');
  await waitFor(() => ui.text('[data-action="tab"][data-tab="timeline"]') === '사진', '한국어 복귀');

  /* 30개 언어 선택 시트: 30개 목록 · 검색 필터 · 없음 안내 · 아랍어 RTL */
  ui.click('#langBtn');
  await waitFor(() => ui.query('#lang-search'), '언어 검색 시트');
  const langOptCount = ui.all('.lang-picker [data-action="set-lang"]').length;
  check('언어 선택 시트에 30개 언어 옵션 표시', langOptCount === 30, 'options=' + langOptCount);
  check('언어 시트 검색창 placeholder·aria = lang.search',
    ui.query('#lang-search').getAttribute('placeholder') === '언어 검색' && ui.query('#lang-search').getAttribute('aria-label') === '언어 검색');
  const searchEl = ui.query('#lang-search');
  const typeSearch = (value) => {
    searchEl.value = value;
    searchEl.dispatchEvent(new window.Event('input', { bubbles: true }));
    return ui.all('.lang-picker [data-action="set-lang"]').filter((b) => !b.hasAttribute('hidden'));
  };
  const visViet = typeSearch('viet').map((b) => b.getAttribute('data-lang'));
  check('언어 검색 "viet" → 베트남어 한 개만', visViet.length === 1 && visViet[0] === 'vi', visViet.join(','));
  const visNone = typeSearch('zzzzqqqqxxxx').length;
  check('언어 검색 결과 없음 → 목록 0개 · 안내 문구 표시',
    visNone === 0 && ui.query('#langEmpty') && !ui.query('#langEmpty').hidden && ui.text('#langEmpty') === '찾는 언어가 없습니다.',
    'visible=' + visNone + ' / ' + ui.text('#langEmpty'));
  const visArab = typeSearch('arab').map((b) => b.getAttribute('data-lang'));
  check('언어 검색 "arab" → 아랍어 한 개만', visArab.length === 1 && visArab[0] === 'ar', visArab.join(','));
  typeSearch('');
  check('언어 검색어를 지우면 30개 목록 복귀',
    ui.all('.lang-picker [data-action="set-lang"]').filter((b) => !b.hasAttribute('hidden')).length === 30);
  ui.click('[data-action="set-lang"][data-lang="ar"]');
  await waitFor(() => document.documentElement.dir === 'rtl' && ui.text('[data-action="tab"][data-tab="timeline"]') === 'الصور', '아랍어 전환');
  check('아랍어 선택 → html dir=rtl · lang=ar · 탭 번역',
    document.documentElement.getAttribute('dir') === 'rtl' && document.documentElement.getAttribute('lang') === 'ar' &&
    ui.text('#langBtn').includes('العربية'),
    'dir=' + document.documentElement.getAttribute('dir') + ' lang=' + document.documentElement.getAttribute('lang') + ' btn=' + ui.text('#langBtn'));
  check('아랍어 화면에서도 언어 버튼·탭바 유지',
    Boolean(ui.query('#langBtn')) && ui.all('#tabbar .tab').length >= 3);
  ui.click('#langBtn');
  await waitFor(() => ui.query('#lang-search'), '언어 검색 시트(아랍어)');
  const searchAr = ui.query('#lang-search');
  check('아랍어 상태 검색 placeholder 번역', searchAr.getAttribute('placeholder') === 'ابحث عن لغة', searchAr.getAttribute('placeholder'));
  searchAr.value = '한국어';
  searchAr.dispatchEvent(new window.Event('input', { bubbles: true }));
  const visKo = ui.all('.lang-picker [data-action="set-lang"]').filter((b) => !b.hasAttribute('hidden')).map((b) => b.getAttribute('data-lang'));
  check('언어 검색 "한국어" → 한국어 한 개만', visKo.length === 1 && visKo[0] === 'ko', visKo.join(','));
  ui.click('[data-action="set-lang"][data-lang="ko"]');
  await waitFor(() => ui.text('[data-action="tab"][data-tab="timeline"]') === '사진', '한국어 복귀');
  check('한국어 복귀 → html dir=ltr · lang=ko',
    document.documentElement.getAttribute('dir') === 'ltr' && document.documentElement.getAttribute('lang') === 'ko',
    'dir=' + document.documentElement.getAttribute('dir') + ' lang=' + document.documentElement.getAttribute('lang'));
  await waitFor(() => ui.query('[data-action="tab"][data-tab="seasonal"]'), '추모관 화면');
  ui.click('[data-action="tab"][data-tab="seasonal"]');
  await waitFor(() => ui.query('.season-filters'), '계절 탭 복귀');

  /* 시트 안의 칩을 눌러도 시트가 맨 위로 튀지 않음 */
  ui.click('[data-action="seasonal-new"]');
  await waitFor(() => ui.query('.season-opts'), '계절 선택 시트');
  ui.query('.sheet').scrollTop = 300;
  ui.click('[data-action="seasonal-season"][data-season="autumn"]');
  await waitFor(() => ui.query('[data-action="seasonal-activity"]'), '시트 다시 그리기');
  check('시트 안 칩을 눌러도 시트 스크롤 유지', ui.query('.sheet').scrollTop === 300,
    'scrollTop=' + ui.query('.sheet').scrollTop);
  ui.query('.sheet').scrollTop = 260;
  ui.click('[data-action="seasonal-activity"][data-act="hiking"]');
  await waitFor(() => ui.query('[data-action="seasonal-activity"][data-act="hiking"][aria-pressed="true"]'), '시트 활동 재선택');
  check('시트의 활동 칩을 눌러도 스크롤 유지 · 프롬프트 카드 없음',
    ui.query('.sheet').scrollTop === 260 && ui.query('#ai-prompt-sheet') === null,
    'scrollTop=' + ui.query('.sheet').scrollTop);
  ui.click('.sheet [data-action="close-modal"]');
  await waitFor(() => !ui.query('.sheet'), '시트 닫기');

  /* 화면 자체가 바뀔 때는 맨 위로 */
  setY(1000);
  ui.click('#tabbar [data-action="go-home"]');
  await waitFor(() => ui.query('[data-action="open-memorial"]'), '홈 화면');
  check('홈으로 나가면 맨 위로', getY() === 0, 'scrollY=' + getY());
  setY(1000);
  ui.click('[data-action="open-memorial"]');
  await waitFor(() => ui.query('[data-action="tab"][data-tab="seasonal"]'), '추모관 다시 열기');
  check('추모관을 열면 맨 위로', getY() === 0, 'scrollY=' + getY());

  ui.click('[data-action="tab"][data-tab="seasonal"]');
  await waitFor(() => ui.query('.s-card'), '계절 기록 카드');

  /* ── 시청 플레이어 — 캔버스 시네마틱(줌·전환·계절 효과·자막) ── */
  const stats = window.__canvasStats;
  const textsSince = (n) => stats.texts.slice(n).join(' | ');
  const downloads = [];
  window.HTMLAnchorElement.prototype.click = function () {
    if (this.download) downloads.push({ name: this.download, href: this.href });
  };
  ui.click('.s-card [data-action="watch-seasonal"]');
  await waitFor(() => ui.query('[data-player]'), '시청 플레이어');
  const player = window.PFM.Player;
  check('플레이어 열림 · 장면 2개', player.open === true && player.scenes.length === 2, 'scenes=' + player.scenes.length);
  check('캔버스 시네마틱 플레이어로 그려짐',
    Boolean(ui.query('[data-pl-canvas]')) && ui.query('[data-player]').classList.contains('is-canvas'),
    ui.query('[data-player]').className);
  check('플레이어 제목·자막 표시(접근성 텍스트 포함)',
    ui.text('.pl-activity').includes('여름 바다에서') && ui.text('.pl-note').includes('바닷가') &&
    ui.text('.pl-line').includes('바닷가를 나란히 걷는'), ui.text('.pl-line'));
  check('선택한 활동(산책)이 저장된 기록에 반영',
    stored[0].activityId === 'walk' && stored[0].activityLabel === '산책',
    stored[0].activityId + ' · ' + stored[0].activityLabel);
  check('선택한 계절 분위기(여름)', ui.query('[data-player]').getAttribute('data-season') === 'summer',
    ui.text('.pl-season'));

  /* 오프닝 타이틀 카드 — 추모 대상 이름 + 계절·활동 */
  await waitFor(() => player.frame && player.frame.card === 'opening', '오프닝 카드');
  const titleTexts = stats.texts.slice(-40).join(' | ');
  check('오프닝 타이틀 카드로 시작', player.frame.kind === 'title' && player.frame.card === 'opening',
    player.frame.kind + '/' + player.frame.card);
  check('오프닝 카드에 추모 대상 이름과 계절·활동', titleTexts.includes('김순자') &&
    titleTexts.includes('여름') && titleTexts.includes('산책'), titleTexts.slice(0, 90));

  /* Ken Burns 모션 — 장면마다 줌인·패닝·줌아웃이 번갈아 */
  const filmSegs = player.film.segments || [];
  const sceneSegs = filmSegs.filter((seg) => seg.kind === 'scene');
  const motions = sceneSegs.slice(0, 4).map((seg) => seg.motion);
  check('장면마다 Ken Burns 모션(줌인·좌우 패닝·줌아웃 교차)',
    new Set(motions).size >= 3 && motions.includes('zoom-in') && motions.includes('zoom-out') &&
    motions.includes('pan-right') && motions.includes('pan-left'), motions.join(','));
  check('영상 구성 = 오프닝 → 장면 → 엔딩', filmSegs[0].kind === 'title' &&
    filmSegs[filmSegs.length - 1].kind === 'end' && sceneSegs.length >= 2,
    filmSegs.map((seg) => seg.kind).slice(0, 6).join('→') + '…' + filmSegs.length);

  /* 다음 장면 — 크로스페이드가 시작된 상태 */
  const beforeNext = stats.texts.length;
  ui.click('[data-action="player-next"]');
  await sleep(40);
  check('다음 장면 전환 · 장면 카운터', player.index === 0 &&
    ui.text('[data-pl-count]').includes('1') && ui.text('[data-pl-count]').includes('2'),
    'index=' + player.index + ' / ' + ui.text('[data-pl-count]'));
  check('장면 사이 크로스페이드 진행', player.frame.kind === 'scene' && player.frame.crossfade > 0.5 &&
    player.frame.crossfade <= 1, 'crossfade=' + (player.frame.crossfade || 0).toFixed(2));
  check('장면 첫 모션 적용', player.frame.motion === 'zoom-in', player.frame.motion);
  /* 자막은 장면이 시작되고 잠시 뒤 서서히 나타납니다. */
  const firstSceneAt = sceneSegs[0].at;
  await waitFor(() => player.playhead > firstSceneAt + 1000, '장면 재생 진행');
  const beforeSubtitle = stats.texts.length;
  await sleep(140);
  check('장면 위 자막에 고른 장면 문구', textsSince(beforeSubtitle).includes('바닷가를 나란히 걷는'),
    textsSince(beforeSubtitle).slice(0, 80));
  check('영상 파일로 저장 버튼(💾 · 5개 언어)', Boolean(ui.query('[data-action="player-record"]')) &&
    ui.text('[data-action="player-record"]').includes('💾') && ui.text('[data-action="player-record"]').includes('영상 파일로 저장'),
    ui.text('[data-action="player-record"]'));

  /* 계절 입자 — 캔버스에 실제로 그려지는지 */
  const beforeFx = { images: stats.images, ellipses: stats.ellipses };
  await sleep(140);
  check('계절 입자(여름 보케)가 캔버스에 그려짐',
    player.frame.particles > 8 && (stats.images + stats.ellipses) > (beforeFx.images + beforeFx.ellipses),
    'particles=' + player.frame.particles + ' images=' + stats.images);

  ui.click('[data-action="player-next"]');
  await sleep(40);
  check('다음 장면(2번째)', player.index === 1, 'index=' + player.index);
  check('두 번째 장면은 다른 모션(패닝)', player.frame.motion === 'pan-right', player.frame.motion);
  ui.click('[data-action="player-next"]');
  await sleep(40);
  check('마지막 장면 → 처음으로 순환', player.index === 0, 'index=' + player.index);
  ui.click('[data-action="player-prev"]');
  await sleep(40);
  check('이전 장면', player.index === 1, 'index=' + player.index);

  ui.click('[data-action="player-toggle"]');
  await sleep(30);
  check('일시정지', player.playing === false &&
    ui.query('[data-action="player-toggle"]').getAttribute('data-playing') === 'false' &&
    ui.text('[data-action="player-toggle"]').includes('▶'), ui.text('[data-action="player-toggle"]'));
  ui.click('[data-action="player-toggle"]');
  await sleep(30);
  check('다시 재생', player.playing === true);

  ui.click('[data-action="player-mute"]');
  await sleep(20);
  check('음소거 토글', player.muted === true && ui.query('[data-action="player-mute"]').getAttribute('data-muted') === 'true');
  ui.click('[data-action="player-mute"]');
  await sleep(20);
  check('음소거 해제', player.muted === false);

  /* 엔딩 타이틀 카드 — 함께한 시간 + 고른 장면 문구 + 마지막 인사 */
  window.PFM.seekPlayer(player.film.totalMs - 1700);
  await sleep(140);
  const beforeEnd = stats.texts.length;
  await sleep(120);
  const endTexts = textsSince(beforeEnd);
  check('엔딩 타이틀 카드에 「함께한 시간」·장면 문구·마지막 인사',
    player.frame.kind === 'end' && endTexts.includes('함께한 시간') &&
    endTexts.includes('바닷가를 나란히 걷는 여름 오후.') && endTexts.includes('이 마음을 오래 간직합니다'),
    endTexts.slice(0, 120));

  /* ── 「💾 영상 파일로 저장」 — MediaRecorder 로 실제 파일 생성 ── */
  check('저장 버튼 준비 상태(녹화 전)', Boolean(ui.query('[data-action="player-record"]')) &&
    ui.query('[data-action="player-record"]').hasAttribute('disabled') === false);
  ui.click('[data-action="player-record"]');
  await waitFor(() => player.recording === true, '녹화 시작');
  const rec = window.__recorders[window.__recorders.length - 1];
  check('MediaRecorder · canvas.captureStream 으로 녹화 시작', Boolean(rec) && rec.state === 'recording',
    rec ? rec.mimeType : 'none');
  check('MP4 우선(mp4 미지원 시 webm) — 이 환경은 mp4 지원', /^video\/mp4/.test(rec.mimeType), rec.mimeType);
  check('진행률 표시', ui.query('[data-pl-rec]').hidden === false &&
    ui.text('[data-pl-rec-text]').includes('영상 저장 중') && ui.text('[data-pl-rec-text]').includes('%'),
    ui.text('[data-pl-rec-text]'));
  await sleep(180);
  const pctText = ui.text('[data-pl-rec-text]');
  check('녹화 중 진행률이 올라감', /영상 저장 중… \d+%/.test(pctText), pctText);
  ui.click('[data-action="player-record-stop"]');
  await waitFor(() => player.recording === false, '녹화 종료');
  check('저장 파일 이름 = {추모관}_{계절}_{활동}.mp4', downloads.length === 1 &&
    /^김순자_여름_산책\.mp4$/.test(downloads[0].name), downloads.length ? downloads[0].name : 'none');
  check('저장 완료 안내', ui.text('#toast').includes('저장을 마쳤어요'), ui.text('#toast'));
  check('녹화 후 미리보기 재생 상태 복귀', player.recording === false && player.exporting === false &&
    ui.query('[data-action="player-record"]').hasAttribute('disabled') === false);

  ui.click('[data-action="player-close"]');
  await sleep(60);
  check('플레이어 닫기', player.open === false && ui.query('[data-player]') === null && Boolean(ui.query('.s-card')));

  /* FOREVER MOMENTS 브랜드 · AI 상상 모드 · 길이 · 음악 */
  check('섹션에 FOREVER MOMENTS 병기', ui.text('.season-brand') === 'FOREVER MOMENTS', ui.text('.season-brand'));

  ui.click('[data-action="seasonal-new"]');
  await waitFor(() => ui.query('.season-opts'), '계절 시트(AI)');
  ui.click('[data-action="seasonal-season"][data-season="summer"]');
  await waitFor(() => ui.query('[data-action="seasonal-activity"][data-act="swimming"]'), '여름 프리셋');
  ui.click('[data-action="seasonal-activity"][data-act="swimming"]');
  await waitFor(() => ui.query('[data-action="seasonal-mode"]'), '제작 방식 선택');
  check('시트에서 활동을 바꿔도 허브 프롬프트 카드는 섞이지 않음',
    ui.query('#ai-prompt-sheet') === null &&
    Boolean(ui.query('#aiHub [data-prompt-card="hub"]')),
    'sheet=no-prompt, hub=prompt');
  check('제작 방식 2종(실제 · AI 상상)', ui.all('[data-action="seasonal-mode"]').length === 2);
  ui.click('[data-action="seasonal-mode"][data-mode="ai"]');
  await waitFor(() => ui.query('[data-action="seasonal-mode"][data-mode="ai"][aria-pressed="true"]'), 'AI 모드 선택');
  check('AI 모드 안내 배지 표시', Boolean(ui.query('.badge.ai')), ui.text('.badge.ai'));

  check('영상 길이 3종', ui.all('[data-action="seasonal-length"]').length === 3,
    ui.all('[data-action="seasonal-length"]').map((b) => b.textContent.trim()).join(' / '));
  ui.click('[data-action="seasonal-length"][data-sec="120"]');
  await waitFor(() => ui.query('[data-action="seasonal-length"][data-sec="120"][aria-pressed="true"]'), '2분 선택');

  check('배경음악 3종', ui.all('[data-action="seasonal-music"]').length === 3,
    ui.all('[data-action="seasonal-music"]').map((b) => b.textContent.trim()).join(' / '));
  ui.click('[data-action="seasonal-music"][data-music="bright"]');
  await waitFor(() => ui.query('[data-action="seasonal-music"][data-music="bright"][aria-pressed="true"]'), '밝은 음악 선택');

  ui.click('[data-action="seasonal-submit"]');
  await waitFor(() => ui.all('.s-card').length === 2, 'AI 기록 카드');
  const aiCardText = ui.all('.s-card')[0].textContent.replace(/\s+/g, ' ');
  check('AI 기록 카드에 안내 배지', aiCardText.includes('AI 창작 장면 포함'), aiCardText.slice(0, 70));
  check('카드에 영상 길이 표시', aiCardText.includes('2분'), aiCardText.slice(0, 70));

  const aiStored = window.PFM.Local.read().seasonalActivities.filter((a) => a.mode === 'ai')[0];
  check('AI 상상 · 2분 · 밝은 음악 저장', Boolean(aiStored) && aiStored.durationSec === 120 &&
    aiStored.music === 'bright', aiStored ? `${aiStored.mode}/${aiStored.durationSec}/${aiStored.music}` : 'none');

  ui.click(ui.all('.s-card')[0].querySelector('[data-action="watch-seasonal"]'));
  await waitFor(() => ui.query('[data-player]'), 'AI 시청 플레이어');
  check('AI 창작 장면이 사이사이 포함', player.scenes.length === 5 &&
    player.scenes.filter((s) => s.kind === 'ai').length === 2,
    `scenes=${player.scenes.length} ai=${player.scenes.filter((s) => s.kind === 'ai').length}`);
  check('플레이어에 AI 안내 배지', Boolean(ui.query('.pl-ai')), ui.text('.pl-ai'));
  check('선택한 길이(2분) 적용', player.totalMs === 120000, (player.totalMs / 1000) + '초');
  check('선택한 음악 분위기 적용', player.mood === 'bright', player.mood);
  check('재생 시간 표시', ui.text('[data-pl-time]').includes('2:00'), ui.text('[data-pl-time]'));

  ui.click('[data-action="player-next"]');
  await sleep(60);
  ui.click('[data-action="player-next"]');
  await waitFor(() => player.frame && player.frame.kind === 'scene' &&
    player.scenes[player.frame.sceneIndex] && player.scenes[player.frame.sceneIndex].kind === 'ai', 'AI 상상 장면');
  const aiAt = stats.texts.length;
  await sleep(140);
  check('AI 상상 장면이 캔버스에 라벨과 함께 그려짐',
    player.scenes[player.frame.sceneIndex].kind === 'ai' && textsSince(aiAt).includes('AI'),
    textsSince(aiAt).slice(0, 60));
  ui.click('[data-action="player-close"]');
  await sleep(60);

  ui.click(ui.all('.s-card')[0].querySelector('[data-action="delete-seasonal"]'));
  await waitFor(() => ui.query('[data-action="confirm-yes"]'), 'AI 기록 삭제 확인');
  ui.click('[data-action="confirm-yes"]');
  await waitFor(() => ui.all('.s-card').length === 1, 'AI 기록 삭제');
  check('AI 기록 삭제 후 실제 기록 유지', ui.text('.s-card').includes('여름 바다에서'), ui.text('.s-card').slice(0, 40));

  /* 언어 전환 — 같은 기록이 다른 언어 UI 로 보이는지 */
  ui.click('[data-action="open-lang"]');
  await waitFor(() => ui.query('[data-action="set-lang"][data-lang="en"]'), '언어 시트');
  ui.click('[data-action="set-lang"][data-lang="en"]');
  await waitFor(() => ui.text('[data-action="tab"][data-tab="seasonal"]') === 'Videos', '영어 전환');
  ui.click('[data-action="tab"][data-tab="seasonal"]');
  await waitFor(() => ui.query('.s-card'), '영어 계절 카드');
  check('영어 UI 전환: 탭 Photos · Videos',
    ui.text('[data-action="tab"][data-tab="seasonal"]') === 'Videos' &&
    ui.text('[data-action="tab"][data-tab="timeline"]') === 'Photos',
    ui.text('[data-action="tab"][data-tab="timeline"]') + ' / ' + ui.text('[data-action="tab"][data-tab="seasonal"]'));
  ui.click('[data-action="tab"][data-tab="seasonal"]');
  await waitFor(() => {
    const node = document.querySelector('.tip-bubble');
    return node && node.textContent === I18N.STRINGS.en['tip.seasonal'];
  }, '영어 말풍선');
  check('말풍선도 바뀐 언어(영어)로 표시',
    document.querySelector('.tip-bubble').textContent === I18N.STRINGS.en['tip.seasonal'],
    document.querySelector('.tip-bubble').textContent);
  check('AI 영상 허브도 영어로', ui.text('#aiHub h3') === 'Make a video on an external AI site' &&
    ui.text('#aiHub').includes('Copy'), ui.text('#aiHub h3'));
  check('직접 입력한 제목은 유지', ui.text('.s-card').includes('여름 바다에서'), ui.text('.s-card').slice(0, 40));
  ui.click('[data-action="open-lang"]');
  await waitFor(() => ui.query('[data-action="set-lang"][data-lang="ko"]'), '언어 시트(ko)');
  ui.click('[data-action="set-lang"][data-lang="ko"]');
  await waitFor(() => ui.text('[data-action="tab"][data-tab="seasonal"]') === '동영상', '한국어 복귀');

  /* 새로 열어도 남아 있는지 (로컬 저장) */
  const storage = {};
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    storage[key] = window.localStorage.getItem(key);
  }
  check('기록이 기기 저장소에 남음', Boolean(storage['pfm.local.v1'] && storage['pfm.local.v1'].includes('여름 바다에서')),
    Object.keys(storage).join(','));

  /* ── 저장 미지원 브라우저(MediaRecorder 없음): 버튼은 있고, 누르면 안내 ── */
  const noRec = await boot(html, storage, 'ko', { recorder: false });
  const uiNoRec = makeUi(noRec.window, noRec.document);
  await waitFor(() => uiNoRec.query('[data-action="demo-login"]') || uiNoRec.query('[data-action="open-memorial"]'), '저장 미지원 부팅');
  if (uiNoRec.query('[data-action="demo-login"]')) {
    uiNoRec.click('[data-action="demo-login"]');
    await waitFor(() => uiNoRec.query('[data-action="open-memorial"]'), '저장 미지원 홈');
  }
  uiNoRec.click('[data-action="open-memorial"]');
  await waitFor(() => uiNoRec.query('[data-action="tab"][data-tab="seasonal"]'), '저장 미지원 추모관');
  uiNoRec.click('[data-action="tab"][data-tab="seasonal"]');
  await waitFor(() => uiNoRec.query('.s-card'), '저장 미지원 카드');
  uiNoRec.click('.s-card [data-action="watch-seasonal"]');
  await waitFor(() => uiNoRec.query('[data-player]'), '저장 미지원 플레이어');
  check('저장 미지원 브라우저에서도 「영상 파일로 저장」 버튼은 보임',
    Boolean(uiNoRec.query('[data-action="player-record"]')) &&
    uiNoRec.text('[data-action="player-record"]').includes('영상 파일로 저장'),
    uiNoRec.text('[data-action="player-record"]'));
  uiNoRec.click('[data-action="player-record"]');
  await waitFor(() => uiNoRec.text('#toast').includes('지원하지 않아요'), '저장 미지원 안내');
  check('누르면 미지원 브라우저 안내', noRec.window.PFM.Player.recording === false &&
    uiNoRec.text('#toast').includes('Chrome'), uiNoRec.text('#toast'));
  uiNoRec.click('[data-action="player-close"]');
  await sleep(40);

  /* ── 캔버스 미지원 브라우저: 예전 방식(<img>)으로 재생 · 저장 안내 ── */
  const noCanvas = await boot(html, storage, 'ko', { canvas: false, recorder: false });
  const uiNoCanvas = makeUi(noCanvas.window, noCanvas.document);
  await waitFor(() => uiNoCanvas.query('[data-action="demo-login"]') || uiNoCanvas.query('[data-action="open-memorial"]'), '캔버스 미지원 부팅');
  if (uiNoCanvas.query('[data-action="demo-login"]')) {
    uiNoCanvas.click('[data-action="demo-login"]');
    await waitFor(() => uiNoCanvas.query('[data-action="open-memorial"]'), '캔버스 미지원 홈');
  }
  uiNoCanvas.click('[data-action="open-memorial"]');
  await waitFor(() => uiNoCanvas.query('[data-action="tab"][data-tab="seasonal"]'), '캔버스 미지원 추모관');
  uiNoCanvas.click('[data-action="tab"][data-tab="seasonal"]');
  await waitFor(() => uiNoCanvas.query('.s-card'), '캔버스 미지원 카드');
  uiNoCanvas.click('.s-card [data-action="watch-seasonal"]');
  await waitFor(() => uiNoCanvas.query('[data-player]'), '캔버스 미지원 플레이어');
  check('캔버스 미지원이면 DOM 방식(is-fallback)으로 재생',
    uiNoCanvas.query('[data-player]').classList.contains('is-fallback') &&
    Boolean(uiNoCanvas.query('[data-pl-fallback] .pl-card')),
    uiNoCanvas.text('[data-pl-fallback]').slice(0, 40));
  uiNoCanvas.click('[data-action="player-next"]');
  await waitFor(() => uiNoCanvas.query('.pl-media img'), '캔버스 미지원 사진 장면');
  check('캔버스 미지원에서도 사진 장면이 보임', Boolean(uiNoCanvas.query('.pl-media img')),
    (uiNoCanvas.query('.pl-media img') || {}).getAttribute ? 'img' : 'none');
  uiNoCanvas.click('[data-action="player-close"]');
  await sleep(40);

  const reborn = await boot(html, storage, 'ko');
  const ui2 = makeUi(reborn.window, reborn.document);
  await waitFor(() => ui2.query('[data-action="demo-login"]') || ui2.query('[data-action="open-memorial"]'), '재부팅');
  if (ui2.query('[data-action="demo-login"]')) {
    ui2.click('[data-action="demo-login"]');
    await waitFor(() => ui2.query('[data-action="open-memorial"]'), '재부팅 홈');
  }
  ui2.click('[data-action="open-memorial"]');
  await waitFor(() => ui2.query('[data-action="tab"][data-tab="seasonal"]'), '재부팅 추모관');
  ui2.click('[data-action="tab"][data-tab="seasonal"]');
  await waitFor(() => ui2.query('.s-card'), '재부팅 계절 카드');
  check('다시 열어도 계절 기록 유지', ui2.text('.s-card').includes('여름 바다에서'), ui2.text('.s-card').slice(0, 40));

  /* 내 AI 사이트: 앱을 다시 열어도 남아 있고, 삭제하면 기기에서도 사라짐 */
  await waitFor(() => ui2.query('[data-own-site="https://lumalabs.ai/dream"]'), '재부팅 후 내 사이트');
  check('다시 열어도 내가 저장한 AI 사이트가 남음',
    ui2.text('[data-own-site]').includes('룸라'), ui2.text('[data-own-site]'));
  ui2.click('[data-own-site] [data-action="delete-ai-site"]');
  await waitFor(() => !ui2.query('[data-own-site]'), '내 사이트 삭제');
  check('「삭제」를 누르면 목록·기기 저장에서 함께 지워짐',
    JSON.parse(reborn.window.localStorage.getItem('pfm.aisites.v1') || '[]').length === 0 &&
    Boolean(ui2.query('#aiCustom [data-action="toggle-ai-custom"]')),
    reborn.window.localStorage.getItem('pfm.aisites.v1'));

  /* 삭제 */
  ui2.click('[data-action="delete-seasonal"]');
  await waitFor(() => ui2.query('[data-action="confirm-yes"]'), '삭제 확인');
  ui2.click('[data-action="confirm-yes"]');
  await waitFor(() => !ui2.query('.s-card'), '삭제 반영');
  check('계절 기록 삭제', reborn.window.PFM.Local.read().seasonalActivities.length === 0 &&
    Boolean(ui2.query('[data-action="seasonal-new"]')));

  /* 반려동물 추모관 — 생성과 반려동물용 계절 프리셋 */
  ui2.click('[data-action="go-home"]');
  await waitFor(() => ui2.query('[data-action="create-open"]'), '홈으로');
  ui2.click('[data-action="create-open"]');
  await waitFor(() => ui2.query('[data-action="pick-subject"][data-subject="pet"]'), '추모관 만들기');
  ui2.click('[data-action="pick-subject"][data-subject="pet"]');
  await waitFor(() => ui2.query('[data-action="pick-subject"][data-subject="pet"][aria-pressed="true"]'), '반려동물 선택');
  const petNameLabel = ui2.text('label[for="f-name"]');
  check('반려동물 선택 시 이름 라벨 변경', petNameLabel.includes('반려동물'), petNameLabel);
  ui2.query('#f-name').value = '순이';
  ui2.query('#f-relation').value = '반려견';
  ui2.click('[data-action="create-submit"]');
  await waitFor(() => ui2.query('[data-action="tab"][data-tab="seasonal"]'), '반려동물 추모관');
  const petMemorial = reborn.window.PFM.Local.read().memorials.filter((m) => m.subjectType === 'pet')[0];
  check('반려동물 추모관 생성', Boolean(petMemorial) && petMemorial.honoreeName === '순이',
    petMemorial ? petMemorial.id : 'none');
  check('추모관 화면에 🐾 표시', ui2.text('.memorial-hero h1').includes('🐾'), ui2.text('.memorial-hero h1'));

  if (petMemorial) {
    const walkSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#dfe9dd"/><circle cx="200" cy="140" r="60" fill="#b9cbb2"/></svg>';
    await reborn.window.PFM.Data.uploadMemory(petMemorial.id,
      new reborn.window.File([walkSvg], 'walk.svg', { type: 'image/svg+xml' }), { caption: '공원에서' });
    ui2.click('[data-action="go-home"]');
    await waitFor(() => ui2.all('[data-action="open-memorial"]').length >= 1, '홈 목록');
    const petCard = ui2.all('[data-action="open-memorial"]').filter((b) => b.textContent.includes('순이'))[0];
    ui2.click(petCard);
    await waitFor(() => ui2.query('[data-action="tab"][data-tab="seasonal"]'), '반려동물 추모관 다시 열기');
    ui2.click('[data-action="tab"][data-tab="seasonal"]');
    await waitFor(() => ui2.query('[data-action="seasonal-new"]'), '반려동물 계절 탭');
    ui2.click('[data-action="seasonal-new"]');
    await waitFor(() => ui2.query('.season-opts'), '반려동물 계절 시트');
    ui2.click('[data-action="seasonal-season"][data-season="summer"]');
    await waitFor(() => ui2.query('[data-action="seasonal-activity"][data-act="beach-run"]'), '반려동물 여름 프리셋');
    const petActs = ui2.all('[data-action="seasonal-activity"]').map((b) => b.textContent.trim());
    check('반려동물용 계절 프리셋 제공', petActs.join('|').includes('바닷가 달리기') &&
      !petActs.join('|').includes('바닷가 걷기'), petActs.join(' / '));
    ui2.click('[data-action="seasonal-activity"][data-act="beach-run"]');
    await waitFor(() => ui2.query('[data-action="seasonal-useall"]'), '반려동물 장면 선택');
    ui2.click('[data-action="seasonal-submit"]');
    await waitFor(() => ui2.query('.s-card'), '반려동물 계절 기록');
    check('반려동물 계절 기록 저장', ui2.text('.s-card').includes('바닷가 달리기'), ui2.text('.s-card').slice(0, 50));
    ui2.click('.s-card [data-action="watch-seasonal"]');
    await waitFor(() => ui2.query('[data-player]'), '반려동물 시청');
    check('반려동물 기록도 시청 가능', reborn.window.PFM.Player.open === true &&
      reborn.window.PFM.Player.scenes.length === 1, 'scenes=' + reborn.window.PFM.Player.scenes.length);
    ui2.click('[data-action="player-close"]');
    await sleep(40);

    // 직접 입력한 취미로도 만들 수 있는지
    ui2.click('[data-action="seasonal-new"]');
    await waitFor(() => ui2.query('.season-opts'), '직접 입력 시트');
    ui2.click('[data-action="seasonal-season"][data-season="winter"]');
    await waitFor(() => ui2.query('[data-action="seasonal-activity"][data-act="custom"]'), '직접 입력 선택');
    ui2.click('[data-action="seasonal-activity"][data-act="custom"]');
    await waitFor(() => ui2.query('#s-custom'), '직접 입력 칸');
    ui2.query('#s-custom').value = '손주와 눈사람 만들기';
    ui2.query('#s-title').value = '첫눈 오는 날';
    ui2.click('[data-action="seasonal-submit"]');
    await waitFor(() => ui2.all('.s-card').length === 2, '직접 입력 기록');
    const customCard = ui2.all('.s-card').filter((c) => c.textContent.includes('첫눈 오는 날'))[0];
    check('직접 입력한 취미·운동으로 기록 생성', Boolean(customCard) &&
      customCard.textContent.includes('손주와 눈사람 만들기'), customCard ? customCard.textContent.replace(/\s+/g, ' ').slice(0, 60) : 'none');
  }

  /* 콘솔 오류 없음 */
  const errs = app.jsdomErrors.concat(reborn.jsdomErrors);
  check('스크립트 오류 없음', errs.length === 0, errs.slice(0, 2).join(' | '));

  /* ── 기기 자동 저장 안내 · 「내 기기에 저장」 / 「백업 불러오기」 (로컬 모드) ── */
  ui2.click('[data-action="go-settings"]');
  await waitFor(() => ui2.query('[data-backup-group]'), '설정: 기기 백업 그룹');

  /* ── 무료 개방: 설정 화면에 유료 결제 버튼 없이 5개 언어 무료 안내 ── */
  check('설정 화면에 유료 결제 버튼 없음', ui2.query('[data-action="premium"]') === null);
  check('설정 화면에 무료 개방 배지(한국어)', Boolean(ui2.query('[data-free-group] [data-free-badge]')) &&
    ui2.text('[data-free-group] [data-free-badge]').includes('모든 테마와 기능 무료') &&
    ui2.text('[data-free-group]').includes('6개 테마') && ui2.text('[data-free-group]').includes('Pi 결제 없이'),
    ui2.text('[data-free-group]').slice(0, 90));
  const freeBadgeWords = { en: 'every theme and feature is free', ja: '無料', zh: '免费', es: 'gratis' };
  for (const lang of Object.keys(freeBadgeWords)) {
    ui2.click('[data-action="set-lang"][data-lang="' + lang + '"]');
    const badgeText = await waitFor(() => {
      const el = ui2.query('[data-free-group] [data-free-badge]');
      return el && el.textContent.toLowerCase().includes(freeBadgeWords[lang]) ? el.textContent.trim() : null;
    }, lang + ' 무료 배지');
    check(lang + ' 무료 개방 배지 표시', Boolean(badgeText), badgeText);
  }
  ui2.click('[data-action="set-lang"][data-lang="ko"]');
  await waitFor(() => ui2.text('[data-free-group] [data-free-badge]').includes('무료'), '한국어 배지 복귀');
  check('설정에 기기 자동 저장 켜짐 표시', Boolean(ui2.query('[data-backup-group] [data-autosave-on]')) &&
    ui2.text('[data-backup-group] [data-autosave-on]').includes('켜짐'), ui2.text('[data-backup-group] [data-autosave-on]'));
  check('설정에 기기 백업 설명 · 저장 · 불러오기 버튼',
    ui2.text('[data-backup-group]').includes('자동으로 저장') &&
    ui2.text('[data-backup-group] [data-action="save-device"]').includes('내 기기에 저장') &&
    ui2.text('[data-backup-group] [data-action="load-backup"]').includes('백업 불러오기'),
    ui2.text('[data-backup-group]').slice(0, 90));
  check('백업 파일 선택 입력(숨김, JSON)',
    Boolean(ui2.query('#backup-file-input')) && ui2.query('#backup-file-input').type === 'file' &&
    ui2.query('#backup-file-input').accept.includes('json'));
  ui2.click('[data-backup-group] [data-action="save-device"]');
  await waitFor(() => ui2.text('#toast').includes('내 기기에 저장했습니다'), '기기 저장 완료 토스트', 8000);
  const savedMirror = reborn.window.PFM.mirror();
  check('「내 기기에 저장」 → 기기 미러에 추모관·추억 보관',
    savedMirror.memorials.length >= 2 && savedMirror.memories.length >= 1,
    `memorials=${savedMirror.memorials.length} memories=${savedMirror.memories.length}`);
  check('저장 완료 토스트에 추모관·추억 개수', /추모관 \d+곳 · 추억 \d+개/.test(ui2.text('#toast')), ui2.text('#toast'));
  const savedRaw = reborn.window.localStorage.getItem('pfm.local.v1') || '';
  check('백업이 기기 저장소(localStorage)에 남음', savedRaw.includes('"mirror"') && savedRaw.includes('"savedAt"'));

  ui2.click('[data-action="go-home"]');
  await waitFor(() => ui2.query('[data-action="create-open"]'), '홈(백업 확인)');
  ui2.click('[data-action="create-open"]');
  await waitFor(() => ui2.query('[data-autosave-note]'), '추모관 만들기 자동 저장 안내');
  check('추모관 생성 화면에 기기 자동 저장 안내', ui2.text('[data-autosave-note]').includes('자동 저장'),
    ui2.text('[data-autosave-note]'));

  /* ── 무료 개방: 추모관 만들기에서 6개 테마 모두 잠금 없이 선택 ── */
  const pickTheme = ui2.all('[data-action="pick-theme"]');
  check('추모관 만들기: 테마 6종 모두 표시', pickTheme.length === 6 &&
    ['kr-hanji', 'west-rose', 'jp-sakura', 'cn-lantern', 'lat-marigold', 'global-starlight']
      .every((id) => ui2.query('[data-action="pick-theme"][data-theme="' + id + '"]')), pickTheme.length + '개');
  check('추모관 만들기: 테마에 🔒 잠금 없음', !ui2.text('.theme-grid').includes('🔒'), ui2.text('.theme-grid').slice(0, 80));
  ui2.click('[data-action="pick-theme"][data-theme="jp-sakura"]');
  await waitFor(() => ui2.query('[data-action="pick-theme"][data-theme="jp-sakura"][aria-pressed="true"]'),
    '이전 유료 테마 선택');
  check('이전 유료 테마(일본 벚꽃)를 결제 없이 선택',
    ui2.query('[data-action="premium"]') === null && ui2.query('[data-action="confirm-yes"]') === null &&
    ui2.query('.sheet [data-action="premium"]') === null, 'aria-pressed=true');
  ui2.click('[data-action="go-home"]');
  await waitFor(() => ui2.query('[data-action="open-memorial"]'), '홈 목록');
  ui2.click(ui2.query('[data-action="open-memorial"]'));
  await waitFor(() => ui2.query('[data-action="mem-settings"]'), '추모관 상세');
  ui2.click('[data-action="mem-settings"]');
  await waitFor(() => ui2.query('.sheet [data-autosave-note]'), '추모관 설정 시트');
  check('추모관 설정(수정) 화면에 기기 자동 저장 안내',
    ui2.text('.sheet [data-autosave-note]').includes('자동 저장') &&
    Boolean(ui2.query('.sheet [data-action="save-device"]')), ui2.text('.sheet [data-autosave-note]'));

  /* ── 무료 개방: 추모관 설정에서도 이전 유료 테마를 결제 없이 변경 ── */
  const setThemeBtns = ui2.all('.sheet [data-action="set-theme"]');
  check('추모관 설정: 테마 6종 모두 잠금 없음',
    setThemeBtns.length === 6 && !ui2.text('.sheet .theme-grid').includes('🔒'), setThemeBtns.length + '개');
  ui2.click('.sheet [data-action="set-theme"][data-theme="lat-marigold"]');
  await waitFor(() => !ui2.query('.sheet'), '테마 변경 후 시트 닫힘');
  const marigoldSaved = reborn.window.PFM.Local.read().memorials.filter((m) => m.theme === 'lat-marigold');
  check('이전 유료 테마(라틴 마리골드)로 무료 변경', marigoldSaved.length >= 1 &&
    reborn.window.document.body.dataset.theme === 'lat-marigold',
    'theme=' + reborn.window.document.body.dataset.theme + ' saved=' + marigoldSaved.length);
  ui2.click('[data-action="mem-settings"]');
  await waitFor(() => ui2.query('.sheet [data-action="close-modal"]'), '테마 변경 후 추모관 설정 다시 열기');
  ui2.click('.sheet [data-action="close-modal"]');
  await sleep(40);

  /* ── 서버 모드: Express API 와 실제로 연결되는지 (jsdom + fetch shim) ── */
  const dataDir = await mkdtemp(path.join(tmpdir(), 'pfm-dom-'));
  const port = 4100 + Math.floor(Math.random() * 800);
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dataDir, PI_API_KEY: '', PI_DEMO_ALLOW: 'true' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d.toString(); });
  server.stderr.on('data', (d) => { serverLog += d.toString(); });
  let activeServer = server;
  const freshDirs = [dataDir];
  /** 서버 초기화 시뮬레이션: 서버를 끄고 빈 디스크로 다시 띄웁니다. */
  async function restartEmptyServer() {
    await new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      if (!activeServer || activeServer.exitCode !== null) return finish();
      activeServer.once('exit', finish);
      try { activeServer.kill('SIGTERM'); } catch (e) { finish(); }
      setTimeout(finish, 3000);
    });
    await sleep(300);
    const dir = await mkdtemp(path.join(tmpdir(), 'pfm-dom-reset-'));
    freshDirs.push(dir);
    const proc = spawn(process.execPath, ['server.js'], {
      cwd: root,
      env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dir, PI_API_KEY: '', PI_DEMO_ALLOW: 'true' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    proc.stdout.on('data', (d) => { serverLog += d.toString(); });
    proc.stderr.on('data', (d) => { serverLog += d.toString(); });
    activeServer = proc;
    const t0 = Date.now();
    while (Date.now() - t0 < 15000) {
      try { if ((await fetch(`${base}/api/health`)).ok) return; } catch (e) { /* wait */ }
      await sleep(200);
    }
    throw new Error('빈 서버 재시작 시간 초과');
  }
  try {
    const started = Date.now();
    while (Date.now() - started < 15000) {
      try { if ((await fetch(`${base}/api/health`)).ok) break; } catch (e) { /* not up */ }
      await sleep(200);
    }
    const demoUid = 'dom_server_' + Math.random().toString(36).slice(2, 8);
    const headers = { 'Content-Type': 'application/json', 'X-Demo-Uid': demoUid };
    const memorial = await (await fetch(`${base}/api/memorials`, {
      method: 'POST', headers,
      body: JSON.stringify({ honoreeName: '서버 어머니', title: '서버 추모관', theme: 'kr-hanji', visibility: 'private', subjectType: 'person' }),
    })).json();
    const memorialId = memorial.memorial.id;
    for (let i = 0; i < 2; i++) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#e7d6ae"/><text x="20" y="200" font-size="28">${i + 1}</text></svg>`;
      const form = new FormData();
      form.append('file', new Blob([svg], { type: 'image/svg+xml' }), `s${i}.svg`);
      form.append('memorialId', memorialId);
      form.append('caption', '서버 사진 ' + (i + 1));
      await fetch(`${base}/api/memories`, { method: 'POST', headers: { 'X-Demo-Uid': demoUid }, body: form });
    }

    let activeWindow = null;
    const jsdomFileToNodeBlob = (value) => new Promise((resolve, reject) => {
      const reader = new activeWindow.FileReader();
      reader.onload = () => resolve(new Blob([new Uint8Array(reader.result)], { type: value.type || 'application/octet-stream' }));
      reader.onerror = () => reject(reader.error || new Error('read failed'));
      reader.readAsArrayBuffer(value);
    });
    const convertFormData = async (body) => {
      const fd = new FormData();
      for (const [key, value] of Array.from(body.entries())) {
        if (value && typeof value === 'object' && typeof value.type === 'string' && typeof value.size === 'number') {
          fd.append(key, await jsdomFileToNodeBlob(value), value.name || 'file');
        } else {
          fd.append(key, value);
        }
      }
      return fd;
    };
    const shim = async (input, init) => {
      const rest = Object.assign({}, init || {});
      delete rest.signal; // jsdom AbortSignal 은 Node fetch 가 받지 않음
      const url = typeof input === 'string' ? new URL(input, base).toString() : input;
      if (rest.body && typeof rest.body.entries === 'function' && typeof rest.body.getAll === 'function' && !(rest.body instanceof FormData)) {
        rest.body = await convertFormData(rest.body); // jsdom FormData → Node FormData
      }
      const res = await fetch(url, rest);
      const ct = res.headers.get('content-type') || '';
      if (ct && !/json/i.test(ct)) {
        // jsdom 의 FileReader 는 jsdom Blob 만 읽을 수 있으므로 파일 응답을 jsdom Blob 으로 바꿔 줍니다.
        const buf = await res.arrayBuffer();
        return {
          ok: res.ok, status: res.status, headers: res.headers,
          blob: async () => new activeWindow.Blob([new Uint8Array(buf)], { type: ct }),
          arrayBuffer: async () => buf,
          text: async () => Buffer.from(buf).toString('utf8'),
        };
      }
      return res;
    };
    const onWin = (w) => { activeWindow = w; };
    const serverApp = await boot(html, { 'pfm.uid': demoUid }, 'ko', { fetchShim: shim, onWindow: onWin });
    const ui3 = makeUi(serverApp.window, serverApp.document);
    await waitFor(() => serverApp.window.PFM && serverApp.window.PFM.state.mode === 'server', '서버 모드 감지', 10000);
    check('서버 모드 자동 감지', serverApp.window.PFM.state.mode === 'server', serverApp.window.PFM.state.mode);

    await waitFor(() => ui3.query('[data-action="open-memorial"]'), '서버 목록');
    ui3.click('[data-action="open-memorial"]');
    await waitFor(() => ui3.query('[data-action="tab"][data-tab="seasonal"]'), '서버 추모관');
    check('서버 모드 사진 2장 로드', serverApp.window.PFM.state.memories.length === 2,
      serverApp.window.PFM.state.memories.length + '장');

    /* 서버 모드: /privacy 웹 링크 + 실제 라우트 */
    ui3.click('#privacyBtn');
    await waitFor(() => ui3.query('[data-privacy]'), '서버 모드 방침');
    const webLink = ui3.query('[data-privacy-web]');
    check('서버 모드에서 /privacy 웹 페이지 링크 제공',
      Boolean(webLink) && webLink.getAttribute('href') === '/privacy?lang=ko' &&
      webLink.getAttribute('target') === '_blank',
      webLink ? webLink.getAttribute('href') : 'none');
    check('서버 모드 방침에 서버 저장 위치 안내', ui3.text('[data-privacy-body]').includes('data/db.json'));
    ui3.click(ui3.query('.privacy-sheet [data-action="close-modal"]'));
    await waitFor(() => !ui3.query('[data-privacy]'), '서버 모드 방침 닫기');

    const privacyPage = await fetch(`${base}/privacy?lang=ko`);
    const privacyPageHtml = await privacyPage.text();
    check('실서버 GET /privacy (한국어)',
      privacyPage.status === 200 && privacyPageHtml.includes('<h1>개인정보처리방침</h1>') &&
      privacyPageHtml.includes('href="/"') && privacyPageHtml.includes('href="/terms?lang=ko"'),
      `HTTP ${privacyPage.status}`);

    const termsPage = await fetch(`${base}/terms?lang=ko`);
    const termsPageHtml = await termsPage.text();
    check('실서버 GET /terms (한국어)',
      termsPage.status === 200 && termsPageHtml.includes('<h1>이용약관</h1>') &&
      termsPageHtml.includes('href="/"') && termsPageHtml.includes('href="/privacy?lang=ko"'),
      `HTTP ${termsPage.status}`);

    ui3.click('[data-action="tab"][data-tab="seasonal"]');
    await waitFor(() => ui3.query('[data-action="seasonal-new"]'), '서버 계절 탭');
    ui3.click('[data-action="seasonal-new"]');
    await waitFor(() => ui3.query('.season-opts'), '서버 계절 시트');
    ui3.click('[data-action="seasonal-season"][data-season="autumn"]');
    await waitFor(() => ui3.query('[data-action="seasonal-activity"][data-act="fishing"]'), '가을 프리셋');
    ui3.click('[data-action="seasonal-activity"][data-act="fishing"]');
    await waitFor(() => ui3.query('[data-action="seasonal-music"]'), '음악 선택');
    ui3.click('[data-action="seasonal-music"][data-music="grand"]');
    await waitFor(() => ui3.query('[data-action="seasonal-music"][data-music="grand"][aria-pressed="true"]'), '웅장한 음악');
    ui3.click('[data-action="seasonal-length"][data-sec="300"]');
    await waitFor(() => ui3.query('[data-action="seasonal-length"][data-sec="300"][aria-pressed="true"]'), '5분');
    ui3.click('[data-action="seasonal-submit"]');
    await waitFor(() => ui3.query('.s-card'), '서버 계절 카드');

    const apiList = await (await fetch(`${base}/api/memorials/${memorialId}/seasonal-activities`, { headers })).json();
    check('서버에 계절 기록 저장됨', apiList.activities.length === 1 &&
      apiList.activities[0].season === 'autumn' && apiList.activities[0].durationSec === 300 &&
      apiList.activities[0].music === 'grand' && apiList.activities[0].scenes.length === 2,
      apiList.activities.length ? `${apiList.activities[0].season}/${apiList.activities[0].durationSec}s/${apiList.activities[0].music}/scenes=${apiList.activities[0].scenes.length}` : 'none');

    ui3.click('.s-card [data-action="watch-seasonal"]');
    await waitFor(() => ui3.query('[data-player]'), '서버 시청 플레이어');
    const sp = serverApp.window.PFM.Player;
    check('서버 모드 시청(이미지 URL 포함 · 캔버스 플레이어)', sp.scenes.length === 2 && /\/uploads\//.test(sp.scenes[0].url) &&
      Boolean(ui3.query('[data-pl-canvas]')) && Boolean(ui3.query('[data-player]').classList.contains('is-canvas')),
      sp.scenes.length ? sp.scenes[0].url : 'none');
    check('서버 모드 음악·길이 반영', sp.mood === 'grand' && sp.totalMs === 300000, `${sp.mood}/${sp.totalMs / 1000}s`);
    ui3.click('[data-action="player-close"]');
    await sleep(40);

    ui3.click('[data-action="delete-seasonal"]');
    await waitFor(() => ui3.query('[data-action="confirm-yes"]'), '서버 삭제 확인');
    ui3.click('[data-action="confirm-yes"]');
    await waitFor(() => !ui3.query('.s-card'), '서버 삭제 반영');
    const apiAfter = await (await fetch(`${base}/api/memorials/${memorialId}/seasonal-activities`, { headers })).json();
    check('서버에서도 계절 기록 삭제', apiAfter.activities.length === 0);

    /* ── 서버 모드: 기기 자동 미러 + 「내 기기에 저장」 ── */
    const sdata = serverApp.window.PFM;
    const extraSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#cfe0d0"/><text x="20" y="200" font-size="24">restore</text></svg>';
    const addedMem = await sdata.Data.uploadMemory(memorialId,
      new serverApp.window.File([extraSvg], 'restore.svg', { type: 'image/svg+xml' }),
      { caption: '복원용 사진', takenAt: '2026-02-01', place: '화성 우정읍', tags: '복원,테스트' });
    await sdata.Data.tribute(memorialId, 'flower');
    await sdata.Data.tribute(memorialId, 'flower');
    await sdata.Data.tribute(memorialId, 'candle');
    await sdata.Data.addGuest(memorialId, { name: '복원 손님', message: '기기에 남은 추억을 다시 봅니다.' });
    await sdata.Data.createSeasonal(memorialId, {
      season: 'spring', activityId: 'walk', activityLabel: '봄 산책', title: '복원 추억 동영상',
      note: '', useAll: true, memoryIds: [], mode: 'real', durationSec: 60, music: 'warm',
    });
    const mirBefore = sdata.mirror();
    check('서버 모드에서도 기기에 자동 미러링',
      mirBefore.memorials.length === 1 && mirBefore.memories.length === 3 && mirBefore.seasonalActivities.length === 1,
      `memorials=${mirBefore.memorials.length} memories=${mirBefore.memories.length} activities=${mirBefore.seasonalActivities.length}`);
    check('미러에 헌화·방명록 저장',
      mirBefore.memorials[0].tributes.flower === 2 && mirBefore.memorials[0].tributes.candle === 1 &&
      mirBefore.memorials[0].guests.some((g) => g.message.includes('다시 봅니다')),
      JSON.stringify(mirBefore.memorials[0].tributes) + ' guests=' + mirBefore.memorials[0].guests.length);
    check('미러에 업로드 사진 파일(dataUrl) 백업',
      mirBefore.memories.some((m) => m.id === addedMem.id && /^data:image\/svg\+xml/.test(m.dataUrl || '')),
      mirBefore.memories.map((m) => (m.dataUrl ? 'data' : 'none')).join(','));

    ui3.click('[data-action="go-settings"]');
    await waitFor(() => ui3.query('[data-backup-group]'), '서버 설정: 기기 백업');
    check('서버 설정 화면: 기기 자동 저장 켜짐 표시',
      ui3.text('[data-backup-group] [data-autosave-on]').includes('켜짐') &&
      ui3.text('[data-backup-group] [data-backup-count]').includes('추모관 1곳') &&
      ui3.text('[data-backup-group] [data-backup-count]').includes('추억 3개'),
      ui3.text('[data-backup-group] [data-backup-count]'));
    ui3.click('[data-backup-group] [data-action="save-device"]');
    await waitFor(() => ui3.text('#toast').includes('내 기기에 저장했습니다'), '서버 모드 내 기기에 저장', 12000);
    const savedToast = ui3.text('#toast');
    check('서버 모드 「내 기기에 저장」 완료 토스트',
      savedToast.includes('추모관 1곳') && savedToast.includes('추억 3개'), savedToast);
    const fullBackup = await sdata.Backup.collect();
    check('내보낼 백업에 추모관·추억·미디어·추억 동영상 포함',
      fullBackup.kind === 'pfm-backup' && fullBackup.memorials.length === 1 && fullBackup.memories.length === 3 &&
      Object.keys(fullBackup.media || {}).length === 3 && fullBackup.seasonalActivities.length === 1,
      `media=${Object.keys(fullBackup.media || {}).length} acts=${fullBackup.seasonalActivities.length}`);
    check('백업 데이터에 헌화·방명록 포함',
      fullBackup.memorials[0].tributes.flower === 2 &&
      fullBackup.memorials[0].guests.some((g) => g.message.includes('다시 봅니다')));

    const storageWithMirror = {};
    for (let i = 0; i < serverApp.window.localStorage.length; i++) {
      const key = serverApp.window.localStorage.key(i);
      storageWithMirror[key] = serverApp.window.localStorage.getItem(key);
    }
    check('서버 모드에서도 기기 저장소에 미러 보관',
      Boolean(storageWithMirror['pfm.local.v1']) && storageWithMirror['pfm.local.v1'].includes('"mirror"') &&
      storageWithMirror['pfm.local.v1'].includes('복원용 사진'),
      Object.keys(storageWithMirror).join(','));

    /* ── 서버 초기화 시뮬레이션 1: 서버를 빈 디스크로 재시작 → 기기 백업 자동 복원 ── */
    await restartEmptyServer();
    const wipedList = await (await fetch(`${base}/api/memorials?scope=mine`, { headers })).json();
    check('서버 초기화 시뮬레이션: 서버 목록이 비었음', wipedList.memorials.length === 0, 'memorials=' + wipedList.memorials.length);

    const revived = await boot(html, storageWithMirror, 'ko', { fetchShim: shim, onWindow: onWin });
    const ui4 = makeUi(revived.window, revived.document);
    await waitFor(() => revived.window.PFM && revived.window.PFM.state.mode === 'server', '복원앱: 서버 모드', 10000);
    await waitFor(() => revived.window.PFM.state.listings.length === 1 && ui4.query('[data-action="open-memorial"]'), '복원앱: 자동 복원 목록', 20000);
    const restoredListing = revived.window.PFM.state.listings[0];
    check('서버 초기화 후 기기 백업에서 자동 복원',
      restoredListing.title === '서버 추모관' && restoredListing.memoryCount === 3,
      restoredListing.title + ' / memories=' + restoredListing.memoryCount);
    check('자동 복원 안내 토스트', ui4.text('#toast').includes('복원'), ui4.text('#toast'));
    const restoredId = restoredListing.id;
    const restoredMems = await (await fetch(`${base}/api/memories?memorialId=${restoredId}`, { headers })).json();
    const restoredPhoto = restoredMems.memories.filter((m) => m.caption === '복원용 사진')[0];
    check('복원된 추억 3장이 서버에 다시 업로드됨',
      restoredMems.memories.length === 3 && Boolean(restoredPhoto) && /^\/uploads\//.test(restoredPhoto.url),
      restoredMems.memories.length + '장 / ' + (restoredPhoto ? restoredPhoto.caption + ' ' + restoredPhoto.url : 'none'));
    const restoredFileRes = await fetch(`${base}${restoredPhoto.url}`);
    check('복원된 사진 파일 실제 서빙', restoredFileRes.status === 200, 'HTTP ' + restoredFileRes.status);
    const restoredActs = await (await fetch(`${base}/api/memorials/${restoredId}/seasonal-activities`, { headers })).json();
    check('복원된 추억 동영상(계절 기록)',
      restoredActs.activities.length === 1 && restoredActs.activities[0].title === '복원 추억 동영상' &&
      restoredActs.activities[0].scenes.length === 3,
      restoredActs.activities.length ? restoredActs.activities[0].title + ' scenes=' + restoredActs.activities[0].scenes.length : 'none');
    const restoredDetail = await (await fetch(`${base}/api/memorials/${restoredId}`, { headers })).json();
    check('복원된 헌화·방명록',
      restoredDetail.memorial.tributes.flower === 2 && restoredDetail.memorial.tributes.candle === 1 &&
      restoredDetail.guestbook.some((g) => g.message.includes('다시 봅니다')),
      JSON.stringify(restoredDetail.memorial.tributes) + ' guests=' + restoredDetail.guestbook.length);

    ui4.click('[data-action="open-memorial"]');
    await waitFor(() => ui4.query('[data-action="tab"][data-tab="seasonal"]'), '복원된 추모관 열기');
    await waitFor(() => ui4.query('.timeline img'), '복원된 사진 표시');
    check('복원된 추모관 화면: 추억 3개 + 사진 + 기기에 저장 버튼',
      revived.window.PFM.state.memories.length === 3 && ui4.text('.timeline .cap').includes('복원용 사진') &&
      Boolean(ui4.query('.hero-actions [data-action="save-device"]')),
      revived.window.PFM.state.memories.length + '개 / ' + ui4.text('.timeline .cap'));
    ui4.click('[data-action="mem-settings"]');
    await waitFor(() => ui4.query('.sheet [data-autosave-note]'), '복원된 추모관 설정 시트');
    check('추모관 수정 화면에 자동 저장 안내',
      ui4.text('.sheet [data-autosave-note]').includes('자동 저장') &&
      Boolean(ui4.query('.sheet [data-action="save-device"]')), ui4.text('.sheet [data-autosave-note]'));
    ui4.click('.sheet [data-action="close-modal"]');
    await sleep(40);

    /* ── 「백업 불러오기」: 빈 서버 + 백업 없는 새 기기에서 백업 파일로 복원 ── */
    await restartEmptyServer();
    const importApp = await boot(html, { 'pfm.uid': demoUid }, 'ko', { fetchShim: shim, onWindow: onWin });
    const ui5 = makeUi(importApp.window, importApp.document);
    await waitFor(() => importApp.window.PFM && importApp.window.PFM.state.mode === 'server', '가져오기: 서버 모드', 10000);
    await waitFor(() => ui5.query('[data-action="create-open"]'), '가져오기: 빈 홈');
    check('백업 없는 새 기기: 서버 초기화 후 빈 상태', importApp.window.PFM.state.listings.length === 0);
    ui5.click('[data-action="go-settings"]');
    await waitFor(() => ui5.query('#backup-file-input'), '가져오기: 설정 화면');
    const fileInput = ui5.query('#backup-file-input');
    const backupFile = new importApp.window.File([JSON.stringify(fullBackup)], 'forever-family-backup.json', { type: 'application/json' });
    Object.defineProperty(fileInput, 'files', { value: [backupFile], configurable: true });
    fileInput.dispatchEvent(new importApp.window.Event('change', { bubbles: true }));
    await waitFor(() => ui5.query('[data-action="confirm-yes"]'), '가져오기 확인 시트', 10000);
    check('백업 불러오기 확인 문구(추모관·추억 개수)',
      ui5.text('.sheet').includes('추모관 1곳') && ui5.text('.sheet').includes('추억 3개'), ui5.text('.sheet').slice(0, 90));
    ui5.click('[data-action="confirm-yes"]');
    await waitFor(() => ui5.text('#toast').includes('백업을 불러왔습니다'), '백업 가져오기 완료', 20000);
    check('「백업 불러오기」 완료 토스트',
      ui5.text('#toast').includes('추모관 1곳') && ui5.text('#toast').includes('추억 3개'), ui5.text('#toast'));
    const importedList = await (await fetch(`${base}/api/memorials?scope=mine`, { headers })).json();
    const importedId = importedList.memorials[0] && importedList.memorials[0].id;
    const importedMems = await (await fetch(`${base}/api/memories?memorialId=${importedId}`, { headers })).json();
    const importedActs = await (await fetch(`${base}/api/memorials/${importedId}/seasonal-activities`, { headers })).json();
    check('백업에서 서버로 추모관·추억 3장·추억 동영상 복원',
      importedList.memorials.length === 1 && importedMems.memories.length === 3 &&
      importedMems.memories.some((m) => m.caption === '복원용 사진') && importedActs.activities.length === 1,
      `memorials=${importedList.memorials.length} memories=${importedMems.memories.length} acts=${importedActs.activities.length}`);
    const impMirror = importApp.window.PFM.mirror();
    check('백업 불러오기 후 기기 미러에도 저장',
      impMirror.memorials.length === 1 && impMirror.memories.length === 3 && impMirror.seasonalActivities.length === 1,
      `memorials=${impMirror.memorials.length} memories=${impMirror.memories.length} acts=${impMirror.seasonalActivities.length}`);
    check('백업 불러오기 후 설정에 저장 개수 표시',
      ui5.text('[data-backup-group] [data-backup-count]').includes('추모관 1곳') &&
      ui5.text('[data-backup-group] [data-backup-count]').includes('추억 3개'),
      ui5.text('[data-backup-group] [data-backup-count]'));

    /* ── 명시적 삭제: 기기 미러에서도 지워져 다시 살아나지 않음 ── */
    ui5.click('[data-action="go-home"]');
    await waitFor(() => ui5.query('[data-action="open-memorial"]'), '가져온 추모관 목록');
    ui5.click('[data-action="open-memorial"]');
    await waitFor(() => ui5.query('[data-action="mem-settings"]'), '가져온 추모관 열기');
    ui5.click('[data-action="mem-settings"]');
    await waitFor(() => ui5.query('.sheet [data-action="delete-memorial"]'), '추모관 설정 시트');
    ui5.click('.sheet [data-action="delete-memorial"]');
    await waitFor(() => ui5.query('[data-action="confirm-yes"]'), '삭제 확인');
    ui5.click('[data-action="confirm-yes"]');
    await waitFor(() => ui5.query('[data-action="create-open"]'), '삭제 후 빈 홈', 12000);
    const afterDeleteMirror = importApp.window.PFM.mirror();
    check('추모관 삭제 시 기기 미러에서도 삭제',
      importApp.window.PFM.state.listings.length === 0 &&
      afterDeleteMirror.memorials.length === 0 && afterDeleteMirror.memories.length === 0 && afterDeleteMirror.seasonalActivities.length === 0,
      `listings=${importApp.window.PFM.state.listings.length} mirror=${afterDeleteMirror.memorials.length}/${afterDeleteMirror.memories.length}/${afterDeleteMirror.seasonalActivities.length}`);
    const afterDeleteServer = await (await fetch(`${base}/api/memorials?scope=mine`, { headers })).json();
    check('추모관 삭제가 서버에도 반영', afterDeleteServer.memorials.length === 0);

    const storageAfterDelete = {};
    for (let i = 0; i < importApp.window.localStorage.length; i++) {
      const key = importApp.window.localStorage.key(i);
      storageAfterDelete[key] = importApp.window.localStorage.getItem(key);
    }
    await restartEmptyServer();
    const deletedBoot = await boot(html, storageAfterDelete, 'ko', { fetchShim: shim, onWindow: onWin });
    const ui6 = makeUi(deletedBoot.window, deletedBoot.document);
    await waitFor(() => deletedBoot.window.PFM && deletedBoot.window.PFM.state.mode === 'server', '삭제 후: 서버 모드', 10000);
    await waitFor(() => ui6.query('[data-action="create-open"]'), '삭제 후: 빈 홈', 10000);
    await sleep(600);
    check('삭제한 추모관은 기기 백업에서 다시 살아나지 않음',
      deletedBoot.window.PFM.state.listings.length === 0 && deletedBoot.window.PFM.mirror().memorials.length === 0 &&
      ui6.query('[data-action="open-memorial"]') === null,
      `listings=${deletedBoot.window.PFM.state.listings.length} mirror=${deletedBoot.window.PFM.mirror().memorials.length}`);

    const allServerErrs = [].concat(serverApp.jsdomErrors, revived.jsdomErrors, importApp.jsdomErrors, deletedBoot.jsdomErrors);
    check('서버 모드 스크립트 오류 없음', allServerErrs.length === 0, allServerErrs.slice(0, 2).join(' | '));
  } catch (err) {
    check('서버 모드 흐름 완료', false, err.message + (serverLog ? ' / ' + serverLog.slice(-300) : ''));
  } finally {
    try { activeServer.kill('SIGTERM'); } catch (e) { /* ignore */ }
    await sleep(300);
    for (const dir of freshDirs) await rm(dir, { recursive: true, force: true }).catch(() => {});
  }

  const failed = results.filter((r) => !r.ok);
  console.log('\n────────────────────────────────────────');
  console.log(`총 ${results.length}개 검증 · 성공 ${results.length - failed.length} · 실패 ${failed.length}`);
  if (failed.length) process.exit(1);
}

main().catch((err) => {
  console.error('\n❌ DOM 테스트 실패:', err && err.stack ? err.stack : err);
  const failed = results.filter((r) => !r.ok);
  console.log(`총 ${results.length}개 검증 · 실패 ${failed.length}`);
  process.exit(1);
});
