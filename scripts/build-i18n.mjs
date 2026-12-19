#!/usr/bin/env node
/**
 * 다국어(i18n) 번들 생성기
 *   i18n/langs.json + i18n/<code>/strings.json + i18n/<code>/legal.json
 *     → public/i18n.js  (index.html 과 pi-app-studio-single.html, server.js 의 /privacy·/terms 가 함께 씁니다)
 *
 * 사용: npm run build:i18n  (i18n 원본을 고친 뒤 반드시 다시 실행)
 */
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const srcDir = path.join(root, 'i18n');
const target = path.join(root, 'public', 'i18n.js');

const readJson = async (p) => JSON.parse(await readFile(p, 'utf8'));

const langs = await readJson(path.join(srcDir, 'langs.json'));
if (!Array.isArray(langs) || langs.length === 0) {
  throw new Error('i18n/langs.json 에 언어가 없습니다');
}
if (langs.length < 30 && !process.argv.includes('--partial')) {
  throw new Error(`i18n/langs.json 에 언어가 ${langs.length}개뿐입니다 (30개 필요 · 부분 빌드는 --partial)`);
}

const STRINGS = {};
const PRIVACY = {};
const TERMS = {};
const problems = [];

for (const lang of langs) {
  const dir = path.join(srcDir, lang.code);
  const strings = await readJson(path.join(dir, 'strings.json'));
  const legal = await readJson(path.join(dir, 'legal.json'));
  STRINGS[lang.code] = strings;
  PRIVACY[lang.code] = legal.privacy;
  TERMS[lang.code] = legal.terms;
  if (!lang.label || !lang.short) problems.push(`${lang.code}: label/short 없음`);
  if (!legal.privacy || !Array.isArray(legal.privacy.sections) || legal.privacy.sections.length !== 10) problems.push(`${lang.code}: privacy sections`);
  if (!legal.terms || !Array.isArray(legal.terms.sections) || legal.terms.sections.length !== 12) problems.push(`${lang.code}: terms sections`);
}

/* 모든 언어가 ko 와 정확히 같은 키 세트를 갖고, 빈 값이 없어야 합니다. */
const baseKeys = Object.keys(STRINGS.ko || {}).sort();
for (const lang of langs) {
  const keys = Object.keys(STRINGS[lang.code] || {});
  const missing = baseKeys.filter((k) => !(k in STRINGS[lang.code]));
  const extra = keys.filter((k) => !(k in STRINGS.ko));
  const empty = keys.filter((k) => STRINGS[lang.code][k] == null || !String(STRINGS[lang.code][k]).trim());
  if (missing.length) problems.push(`${lang.code}: 누락 키 ${missing.length} (${missing.slice(0, 6).join(', ')})`);
  if (extra.length) problems.push(`${lang.code}: 추가 키 ${extra.length} (${extra.slice(0, 6).join(', ')})`);
  if (empty.length) problems.push(`${lang.code}: 빈 값 ${empty.length} (${empty.slice(0, 6).join(', ')})`);
}

if (problems.length) {
  console.error('❌ i18n 검증 실패:\n  - ' + problems.join('\n  - '));
  process.exit(1);
}

const LANGS_JS = JSON.stringify(langs.map((l) => ({
  code: l.code, label: l.label, short: l.short, english: l.english || l.label, dir: l.dir === 'rtl' ? 'rtl' : 'ltr',
})));

const block = (name, obj) => {
  const lines = Object.keys(obj).map((code) => `    ${JSON.stringify(code)}: ${JSON.stringify(obj[code])}`);
  return `  var ${name} = {\n${lines.join(',\n')}\n  };`;
};

const out = `/**
 * FOREVER FAMILY — 다국어(i18n) 문자열 · 자동 생성 파일
 * 원본: i18n/langs.json, i18n/<code>/strings.json, i18n/<code>/legal.json
 * 생성: npm run build:i18n  (scripts/build-i18n.mjs)
 * 지원 언어: ${langs.length}개 — ${langs.map((l) => l.code).join(', ')}
 * index.html 과 pi-app-studio-single.html 양쪽에서 함께 사용됩니다.
 */
(function (global) {
  'use strict';

  var LANGS = ${LANGS_JS};

  var STRINGS = {
${Object.keys(STRINGS).map((code) => `    ${JSON.stringify(code)}: ${JSON.stringify(STRINGS[code])}`).join(',\n')}
  };

  /* 테마 정의 — 문화권별 추모관 (2026-12-17부터 6개 테마 모두 무료 개방) */
  var THEMES = [
    { id: 'kr-hanji', culture: 'ko', icon: '🌼', premium: false, rites: ['flower', 'incense', 'candle', 'star'] },
    { id: 'west-rose', culture: 'en', icon: '🕯️', premium: false, rites: ['candle', 'flower', 'star', 'incense'] },
    { id: 'jp-sakura', culture: 'ja', icon: '🌸', premium: false, rites: ['incense', 'flower', 'candle', 'star'] },
    { id: 'cn-lantern', culture: 'zh', icon: '🏮', premium: false, rites: ['incense', 'candle', 'flower', 'star'] },
    { id: 'lat-marigold', culture: 'es', icon: '🌺', premium: false, rites: ['candle', 'flower', 'star', 'incense'] },
    { id: 'global-starlight', culture: 'en', icon: '✨', premium: false, rites: ['star', 'candle', 'flower', 'incense'] }
  ];

  /* 계절별 함께하는 취미·운동 — 계절 정의와 프리셋 (사람 / 반려동물) */
  var SEASONS = [
    {
      id: 'spring', icon: '🌸', tint: '#f3d3dd',
      presets: ['flower-walk', 'light-hike', 'gardening', 'picnic'],
      petPresets: ['park-walk', 'ball-play', 'garden-sniff', 'sun-nap']
    },
    {
      id: 'summer', icon: '🌊', tint: '#cfe3ef',
      presets: ['beach-walk', 'swimming', 'camping', 'evening-walk'],
      petPresets: ['beach-run', 'water-play', 'shade-rest', 'night-walk']
    },
    {
      id: 'autumn', icon: '🍁', tint: '#f0c9a0',
      presets: ['foliage-trek', 'fishing', 'cycling', 'tea-time'],
      petPresets: ['leaf-catch', 'fetch', 'trail-walk', 'blanket-nap']
    },
    {
      id: 'winter', icon: '❄️', tint: '#dbe4f0',
      presets: ['snow-walk', 'warm-tea', 'indoor-stretch', 'winter-hike'],
      petPresets: ['snow-play', 'warm-blanket', 'indoor-fetch', 'short-walk']
    }
  ];

  /* 함께한 활동 — 계절 구분 없이 쓰는 사용자 지정 활동 (사람 추모관) */
  var ACTIVITIES = ['walk', 'fishing', 'hiking', 'golf', 'swimming'];

  /* 제작 방식 · 길이 · 배경음악 */
  var VIDEO_MODES = ['real', 'ai'];
  var VIDEO_LENGTHS = [60, 120, 300];
  var MUSIC_MOODS = ['warm', 'bright', 'grand'];

  /* 헌화 문구 — 문화권별로 다른 꽃 */
  var FLOWER_BY_THEME = {
    'kr-hanji': '🌼', 'west-rose': '🌹', 'jp-sakura': '🌸',
    'cn-lantern': '🌼', 'lat-marigold': '🌺', 'global-starlight': '🤍'
  };

  /* AI 영상 제작 사이트 바로가기 (외부 서비스 — 링크만 안내합니다) */
  var AI_SITES = [
    { id: 'canva', name: 'Canva', url: 'https://www.canva.com', host: 'www.canva.com' },
    { id: 'pixverse', name: 'PixVerse', url: 'https://app.pixverse.ai', host: 'app.pixverse.ai' },
    { id: 'vidu', name: 'Vidu', url: 'https://www.vidu.com', host: 'www.vidu.com' }
  ];

  /* 개인정보처리방침 (앱 모달 + 서버 /privacy 페이지가 같은 문구를 씁니다) */
  var PRIVACY_DATE = '2026-12-16';

${block('PRIVACY', PRIVACY)};

  /* 이용약관 (서버 /terms 페이지가 씁니다) */
  var TERMS_DATE = '2026-12-16';

${block('TERMS', TERMS)};

  /** 브라우저·저장소의 언어 문자열을 지원 코드로 바꿉니다 (zh-TW/zh-Hant → zh-TW, pt-BR → pt 등). */
  function detectLang(raw) {
    var s = String(raw || '').toLowerCase().replace(/_/g, '-');
    if (!s) return '';
    var i;
    for (i = 0; i < LANGS.length; i++) {
      if (LANGS[i].code.toLowerCase() === s) return LANGS[i].code;
    }
    if (s.indexOf('zh') === 0) {
      return /(tw|hk|mo|hant)/.test(s) ? 'zh-TW' : 'zh';
    }
    var base = s.split('-')[0];
    for (i = 0; i < LANGS.length; i++) {
      if (LANGS[i].code.toLowerCase() === base) return LANGS[i].code;
    }
    return '';
  }

  function getLang() {
    try {
      var saved = global.localStorage && global.localStorage.getItem('pfm.lang');
      var hit = detectLang(saved);
      if (hit && STRINGS[hit]) return hit;
    } catch (e) { /* private mode */ }
    var nav = global.navigator;
    var list = (nav && (nav.languages && nav.languages.length ? nav.languages : [nav.language])) || [];
    for (var i = 0; i < list.length; i++) {
      var found = detectLang(list[i]);
      if (found && STRINGS[found]) return found;
    }
    return 'ko';
  }

  function isRtl(code) {
    for (var i = 0; i < LANGS.length; i++) {
      if (LANGS[i].code === code) return LANGS[i].dir === 'rtl';
    }
    return false;
  }

  function t(lang, key, vars) {
    var table = STRINGS[lang] || STRINGS.ko;
    var text = table[key] != null ? table[key] : (STRINGS.ko[key] != null ? STRINGS.ko[key] : key);
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        text = text.split('{' + k + '}').join(String(vars[k]));
      });
    }
    return text;
  }

  global.PFM_I18N = {
    LANGS: LANGS,
    STRINGS: STRINGS,
    THEMES: THEMES,
    SEASONS: SEASONS,
    ACTIVITIES: ACTIVITIES,
    VIDEO_MODES: VIDEO_MODES,
    VIDEO_LENGTHS: VIDEO_LENGTHS,
    MUSIC_MOODS: MUSIC_MOODS,
    FLOWER_BY_THEME: FLOWER_BY_THEME,
    AI_SITES: AI_SITES,
    PRIVACY: PRIVACY,
    PRIVACY_DATE: PRIVACY_DATE,
    TERMS: TERMS,
    TERMS_DATE: TERMS_DATE,
    detectLang: detectLang,
    getLang: getLang,
    isRtl: isRtl,
    t: t
  };
})(typeof window !== 'undefined' ? window : globalThis);
`;

await writeFile(target, out, 'utf8');
const kb = (Buffer.byteLength(out) / 1024).toFixed(1);
console.log(`✅ public/i18n.js 생성 · ${langs.length}개 언어 · ${kb} KB · 키 ${baseKeys.length}개 × ${langs.length}`);
