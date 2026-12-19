#!/usr/bin/env node
/**
 * Pi Family Memorial — 스모크 테스트
 * 서버를 임시 데이터 폴더로 띄운 뒤 실제 API 흐름을 검증합니다.
 *   npm run smoke
 *
 * 검증 항목
 *   1) 정적 파일(index.html) 서빙
 *   2) 인증 없이 쓰기 → 401
 *   3) 추모관 생성 / 목록 / 상세
 *   4) 사진 업로드(multipart) / 업로드 파일 서빙 / 목록
 *   5) 헌화·촛불 + 방명록 + 공개범위 변경
 *   6) 추억 삭제 / 추모관 삭제 (파일 정리까지)
 *   7) Pi 결제 API — 키가 없을 때 503 으로 안전하게 막히는지
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const PORT = 3000 + Math.floor(Math.random() * 900);
const BASE = `http://127.0.0.1:${PORT}`;
const DEMO = 'demo_smoke_' + Math.random().toString(36).slice(2, 8);

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  const mark = ok ? '✅' : '❌';
  console.log(`${mark} ${name}${detail ? ' — ' + detail : ''}`);
}
function expect(cond, message) {
  if (!cond) throw new Error(message || 'assertion failed');
}

async function waitForHealth(timeoutMs = 15000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return await res.json();
    } catch (e) { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('서버가 제한 시간 안에 응답하지 않았습니다.');
}

async function main() {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'pfm-data-'));
  const server = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(PORT),
      HOST: '127.0.0.1',
      DATA_DIR: dataDir,
      PI_API_KEY: '',
      PI_SANDBOX: 'true',
      PI_DEMO_ALLOW: 'true',
      MAX_UPLOAD_MB: '5',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d.toString(); });
  server.stderr.on('data', (d) => { serverLog += d.toString(); });

  try {
    const health = await waitForHealth();
    check('서버 기동 · /api/health', health.ok === true, `mode=${health.demoAuth ? 'demo' : 'pi'} sandbox=${health.sandbox}`);

    // 1) 정적 파일
    const home = await fetch(`${BASE}/`);
    const homeHtml = await home.text();
    check('index.html 서빙', home.ok && homeHtml.includes('Pi Family Memorial'), `HTTP ${home.status}`);

    const css = await fetch(`${BASE}/styles.css`);
    check('styles.css 서빙', css.ok && (css.headers.get('content-type') || '').includes('css'));

    const i18n = await fetch(`${BASE}/i18n.js`);
    check('i18n.js 서빙', i18n.ok);

    /* ── 개인정보처리방침: 해커톤 제출용 /privacy 경로 ── */
    const privacyEn = await fetch(`${BASE}/privacy`);
    const privacyEnHtml = await privacyEn.text();
    check('GET /privacy (기본 영문) · HTML',
      privacyEn.ok && (privacyEn.headers.get('content-type') || '').includes('text/html') &&
      privacyEnHtml.includes('<h1>Privacy Policy</h1>'),
      `HTTP ${privacyEn.status} ${privacyEn.headers.get('content-type')}`);
    check('/privacy 보안·캐시 헤더',
      privacyEn.headers.get('x-content-type-options') === 'nosniff' &&
      (privacyEn.headers.get('vary') || '').includes('Accept-Language'),
      `nosniff=${privacyEn.headers.get('x-content-type-options')} vary=${privacyEn.headers.get('vary')}`);
    check('/privacy 가 index.html 로 대체되지 않음',
      !privacyEnHtml.includes('styles.css') && privacyEnHtml.includes('/privacy?lang=ko'));

    const privacyKo = await fetch(`${BASE}/privacy?lang=ko`);
    const privacyKoHtml = await privacyKo.text();
    check('GET /privacy?lang=ko · 한국어 방침',
      privacyKo.ok && privacyKoHtml.includes('<h1>개인정보처리방침</h1>') &&
      privacyKoHtml.includes('Pi 사용자 식별자') && privacyKoHtml.includes('시행일 2026년 12월 16일'),
      `HTTP ${privacyKo.status}`);
    check('방침 내용 핵심 3요소(수집·목적·미판매)',
      privacyKoHtml.includes('수집하는 정보') && privacyKoHtml.includes('이용 목적') &&
      privacyKoHtml.includes('판매·대여') && privacyKoHtml.includes('삭제'));
    check('방침에 uid·username·제3자·판매 없음 명시',
      privacyKoHtml.includes('uid') && privacyKoHtml.includes('username') &&
      privacyKoHtml.includes('제3자 제공·판매 없음'));

    const privacyJa = await (await fetch(`${BASE}/privacy?lang=ja`)).text();
    check('GET /privacy?lang=ja · 일본어 방침', privacyJa.includes('プライバシーポリシー') && privacyJa.includes('収集する情報'));

    const privacyByHeader = await (await fetch(`${BASE}/privacy`, {
      headers: { 'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8' },
    })).text();
    check('Accept-Language 로 방침 언어 자동 선택', privacyByHeader.includes('개인정보처리방침'), 'ko-KR');

    const privacyUnknown = await (await fetch(`${BASE}/privacy?lang=zz`)).text();
    check('알 수 없는 언어 → 영문 기본', privacyUnknown.includes('<h1>Privacy Policy</h1>'));

    /* ── 이용약관: /terms 경로 ── */
    const termsEn = await fetch(`${BASE}/terms`);
    const termsEnHtml = await termsEn.text();
    check('GET /terms (기본 영문) · HTML',
      termsEn.ok && (termsEn.headers.get('content-type') || '').includes('text/html') &&
      termsEnHtml.includes('<h1>Terms of Service</h1>'),
      `HTTP ${termsEn.status} ${termsEn.headers.get('content-type')}`);
    check('/terms 보안·캐시 헤더',
      termsEn.headers.get('x-content-type-options') === 'nosniff' &&
      (termsEn.headers.get('vary') || '').includes('Accept-Language'),
      `nosniff=${termsEn.headers.get('x-content-type-options')} vary=${termsEn.headers.get('vary')}`);
    check('/terms 가 index.html 로 대체되지 않음',
      !termsEnHtml.includes('styles.css') && termsEnHtml.includes('/terms?lang=ko') &&
      termsEnHtml.includes('/privacy?lang=en'));

    const termsKo = await fetch(`${BASE}/terms?lang=ko`);
    const termsKoHtml = await termsKo.text();
    check('GET /terms?lang=ko · 한국어 약관',
      termsKo.ok && termsKoHtml.includes('<h1>이용약관</h1>') &&
      termsKoHtml.includes('시행일 2026년 12월 16일') && termsKoHtml.includes('Pi 결제'),
      `HTTP ${termsKo.status}`);
    check('약관 내용 핵심 항목(동의·콘텐츠·금지·책임)',
      termsKoHtml.includes('동의와 이용 자격') && termsKoHtml.includes('이용자가 올리는 콘텐츠') &&
      termsKoHtml.includes('금지 행위') && termsKoHtml.includes('책임의 한계'));
    check('약관 문의처가 개인정보처리방침과 동일',
      termsKoHtml.includes('developers.minepi.com') && termsKoHtml.includes('개인정보처리방침'));

    const termsJa = await (await fetch(`${BASE}/terms?lang=ja`)).text();
    check('GET /terms?lang=ja · 일본어 약관', termsJa.includes('<h1>利用規約</h1>') && termsJa.includes('同意と利用資格'));
    const termsZh = await (await fetch(`${BASE}/terms?lang=zh`)).text();
    check('GET /terms?lang=zh · 중국어 약관', termsZh.includes('<h1>服务条款</h1>') && termsZh.includes('同意与资格'));
    const termsEs = await (await fetch(`${BASE}/terms?lang=es`)).text();
    check('GET /terms?lang=es · 스페인어 약관', termsEs.includes('<h1>Términos del servicio</h1>') && termsEs.includes('Aceptación y requisitos'));
    const termsByHeader = await (await fetch(`${BASE}/terms`, {
      headers: { 'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8' },
    })).text();
    check('Accept-Language 로 약관 언어 자동 선택', termsByHeader.includes('<h1>이용약관</h1>'), 'ko-KR');
    const termsUnknown = await (await fetch(`${BASE}/terms?lang=zz`)).text();
    check('약관 알 수 없는 언어 → 영문 기본', termsUnknown.includes('<h1>Terms of Service</h1>'));

    const homeForFooter = await (await fetch(`${BASE}/`)).text();
    check('앱 하단 개인정보처리방침 바로가기 존재',
      homeForFooter.includes('data-action="open-privacy"') && homeForFooter.includes('id="privacyBtn"'));

    // 2) 인증 없이 쓰기 → 401
    const anon = await fetch(`${BASE}/api/memorials`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ honoreeName: '무단' }),
    });
    check('인증 없는 쓰기 차단(401)', anon.status === 401, `HTTP ${anon.status}`);

    // 3) 추모관 생성
    const headers = { 'Content-Type': 'application/json', 'X-Demo-Uid': DEMO };
    const createRes = await fetch(`${BASE}/api/memorials`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        honoreeName: '김순자',
        title: '어머니의 정원',
        relation: '어머니',
        birthDate: '1942-04-11',
        deathDate: '2021-11-02',
        epigraph: '밥상머리에서 늘 웃으시던 어머니.',
        theme: 'kr-hanji',
        visibility: 'private',
        subjectType: 'person',
        culture: 'ko',
      }),
    });
    const created = await createRes.json();
    expect(createRes.status === 201 && created.memorial && created.memorial.id, '추모관 생성 실패');
    const memorialId = created.memorial.id;
    check('추모관 생성', created.memorial.honoreeName === '김순자', `id=${memorialId}`);
    check('추모관 대상 유형(사람)', created.memorial.subjectType === 'person', created.memorial.subjectType);

    const listRes = await fetch(`${BASE}/api/memorials?scope=mine`, { headers });
    const listed = await listRes.json();
    check('내 추모관 목록', listed.memorials.length === 1 && listed.memorials[0].id === memorialId);

    // 다른 사람에게는 비공개
    const stranger = await fetch(`${BASE}/api/memorials/${memorialId}`, { headers: { 'X-Demo-Uid': 'demo_other' } });
    check('비공개 추모관 접근 차단(403)', stranger.status === 403, `HTTP ${stranger.status}`);

    // 4) 사진 업로드
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480">
      <rect width="640" height="480" fill="#f7f2e8"/>
      <circle cx="320" cy="200" r="90" fill="#c9a227" opacity="0.6"/>
      <text x="40" y="430" font-family="Georgia" font-size="34" fill="#7a6a3a">1985 · 가을</text>
    </svg>`;
    const form = new FormData();
    form.append('file', new Blob([svg], { type: 'image/svg+xml' }), 'autumn.svg');
    form.append('memorialId', memorialId);
    form.append('caption', '마당의 국화가 피던 가을');
    form.append('takenAt', '1985-10-03');
    form.append('place', '충남 예산');
    form.append('tags', '가을, 국화, 마당');

    const upRes = await fetch(`${BASE}/api/memories`, { method: 'POST', headers: { 'X-Demo-Uid': DEMO }, body: form });
    const uploaded = await upRes.json();
    expect(upRes.status === 201 && uploaded.memory, '업로드 실패: ' + JSON.stringify(uploaded));
    const memoryId = uploaded.memory.id;
    check('사진 업로드', uploaded.memory.kind === 'photo' && uploaded.memory.tags.length === 3,
      `${uploaded.memory.url} (${(uploaded.memory.size / 1024).toFixed(1)}KB)`);

    const fileRes = await fetch(BASE + uploaded.memory.url);
    const servedSvg = await fileRes.text();
    check('업로드 파일 서빙', fileRes.ok && servedSvg.includes('<svg'),
      `HTTP ${fileRes.status} ${fileRes.headers.get('content-type')}`);
    check('업로드 응답 보안 헤더(nosniff)', fileRes.headers.get('x-content-type-options') === 'nosniff');

    // 허용되지 않는 형식 거부
    const badForm = new FormData();
    badForm.append('file', new Blob(['hello'], { type: 'text/plain' }), 'note.txt');
    badForm.append('memorialId', memorialId);
    const badRes = await fetch(`${BASE}/api/memories`, { method: 'POST', headers: { 'X-Demo-Uid': DEMO }, body: badForm });
    check('허용되지 않는 파일 형식 거부(415)', badRes.status === 415, `HTTP ${badRes.status}`);

    const memListRes = await fetch(`${BASE}/api/memories?memorialId=${memorialId}`, { headers });
    const memList = await memListRes.json();
    check('추억 목록', memList.memories.length === 1 && memList.memories[0].id === memoryId);

    // 동영상 업로드 + Range 재생
    const fakeVideo = new Uint8Array(2048);
    fakeVideo.set([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70], 0); // ftyp box 흉내
    const videoForm = new FormData();
    videoForm.append('file', new Blob([fakeVideo], { type: 'video/mp4' }), 'clip.mp4');
    videoForm.append('memorialId', memorialId);
    videoForm.append('caption', '가족 영상');
    videoForm.append('takenAt', '2019-08-15');
    const videoRes = await fetch(`${BASE}/api/memories`, { method: 'POST', headers: { 'X-Demo-Uid': DEMO }, body: videoForm });
    const videoJson = await videoRes.json();
    check('동영상 업로드', videoRes.status === 201 && videoJson.memory.kind === 'video',
      videoJson.memory && `${videoJson.memory.mime} ${videoJson.memory.url}`);

    const rangeRes = await fetch(BASE + videoJson.memory.url, { headers: { Range: 'bytes=0-99' } });
    check('동영상 Range 재생(206)', rangeRes.status === 206, `HTTP ${rangeRes.status} ${rangeRes.headers.get('content-range')}`);

    /* ── 계절별 함께하는 취미·운동 (FOREVER MOMENTS) ── */
    const videoMemoryId = videoJson.memory.id;
    const seasonalBase = `${BASE}/api/memorials/${memorialId}/seasonal-activities`;

    const anonSeasonal = await fetch(seasonalBase, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ season: 'spring', activityLabel: '꽃길 산책' }),
    });
    check('계절 기록 — 인증 없는 생성 차단(401)', anonSeasonal.status === 401, `HTTP ${anonSeasonal.status}`);

    const badSeason = await fetch(seasonalBase, {
      method: 'POST', headers, body: JSON.stringify({ season: 'monsoon', activityLabel: '장마 산책', useAll: true }),
    });
    check('계절 기록 — 알 수 없는 계절 거부(400)', badSeason.status === 400, `HTTP ${badSeason.status}`);

    const noScenes = await fetch(seasonalBase, {
      method: 'POST', headers, body: JSON.stringify({ season: 'spring', activityLabel: '꽃길 산책', useAll: false, memoryIds: [] }),
    });
    check('계절 기록 — 장면 없는 생성 거부(400)', noScenes.status === 400, `HTTP ${noScenes.status}`);

    const strangerSeasonal = await fetch(seasonalBase, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Demo-Uid': 'demo_other' },
      body: JSON.stringify({ season: 'spring', activityLabel: '꽃길 산책', useAll: true }),
    });
    check('계절 기록 — 타인 생성 차단(403)', strangerSeasonal.status === 403, `HTTP ${strangerSeasonal.status}`);

    const seasonCreate = await fetch(seasonalBase, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        season: 'autumn',
        activityId: 'foliage-trek',
        activityLabel: '단풍 트레킹',
        title: '가을 단풍길',
        note: '올가을엔 같이 걸어요.',
        sceneLine: '단풍이 붉게 물든 산책로를 나란히 걷는 가을.',
        useAll: true,
        mode: 'real',
        durationSec: 120,
        music: 'warm',
      }),
    });
    const seasonCreated = await seasonCreate.json();
    const activityId = seasonCreated.activity && seasonCreated.activity.id;
    check('계절 기록 생성(전체 장면 자동 포함)',
      seasonCreate.status === 201 && seasonCreated.activity.season === 'autumn' &&
      seasonCreated.activity.scenes.length === 2 && seasonCreated.activity.useAll === true,
      `scenes=${seasonCreated.activity && seasonCreated.activity.scenes.length} id=${activityId}`);
    check('계절 기록 — 고른 장면 문구(자막) 저장',
      seasonCreated.activity.sceneLine === '단풍이 붉게 물든 산책로를 나란히 걷는 가을.',
      String(seasonCreated.activity.sceneLine));
    check('계절 기록 — 제작 방식·길이·음악 저장',
      seasonCreated.activity.mode === 'real' && seasonCreated.activity.durationSec === 120 &&
      seasonCreated.activity.music === 'warm',
      `${seasonCreated.activity.mode}/${seasonCreated.activity.durationSec}s/${seasonCreated.activity.music}`);

    const seasonList = await fetch(seasonalBase, { headers });
    const seasonListed = await seasonList.json();
    check('계절 기록 목록', seasonListed.activities.length === 1 &&
      seasonListed.activities[0].id === activityId && seasonListed.isOwner === true);

    const seasonOne = await fetch(`${seasonalBase}/${activityId}`, { headers });
    const seasonOneJson = await seasonOne.json();
    check('계절 기록 단건 조회', seasonOne.ok && seasonOneJson.activity.title === '가을 단풍길');

    const strangerRead = await fetch(seasonalBase, { headers: { 'X-Demo-Uid': 'demo_other' } });
    check('비공개 추모관 계절 기록 열람 차단(403)', strangerRead.status === 403, `HTTP ${strangerRead.status}`);

    const seasonPatch = await fetch(`${seasonalBase}/${activityId}`, {
      method: 'PATCH', headers,
      body: JSON.stringify({ title: '가을 단풍길 (수정)', mode: 'ai', durationSec: 300, music: 'grand',
        sceneLine: '노을 진 저수지에서 나란히 낚싯대를 드리우는 가을.' }),
    });
    const seasonPatched = await seasonPatch.json();
    check('계절 기록 수정(AI 상상 · 5분 · 웅장한 음악)',
      seasonPatch.ok && seasonPatched.activity.title === '가을 단풍길 (수정)' &&
      seasonPatched.activity.mode === 'ai' && seasonPatched.activity.durationSec === 300 &&
      seasonPatched.activity.music === 'grand' &&
      seasonPatched.activity.sceneLine === '노을 진 저수지에서 나란히 낚싯대를 드리우는 가을.',
      `${seasonPatched.activity.mode}/${seasonPatched.activity.durationSec}s/${seasonPatched.activity.music}`);

    const badLength = await fetch(seasonalBase, {
      method: 'POST', headers,
      body: JSON.stringify({ season: 'winter', activityLabel: '눈길 산책', useAll: true, durationSec: 90 }),
    });
    check('계절 기록 — 지원하지 않는 길이 거부(400)', badLength.status === 400, `HTTP ${badLength.status}`);

    const pickScenes = await fetch(seasonalBase, {
      method: 'POST', headers,
      body: JSON.stringify({
        season: 'winter', activityLabel: '눈길 산책', useAll: false,
        memoryIds: [videoMemoryId, 'mmr_not_mine'], mode: 'ai', durationSec: 60, music: 'bright',
      }),
    });
    const picked = await pickScenes.json();
    check('계절 기록 — 고른 장면만 포함(외부 id 무시)',
      pickScenes.status === 201 && picked.activity.scenes.length === 1 &&
      picked.activity.scenes[0].id === videoMemoryId && picked.activity.mode === 'ai',
      `scenes=${picked.activity && picked.activity.scenes.length}`);
    const pickedId = picked.activity.id;

    const delSeason = await fetch(`${seasonalBase}/${pickedId}`, { method: 'DELETE', headers });
    check('계절 기록 삭제', delSeason.ok);
    const afterSeasonDelete = await (await fetch(seasonalBase, { headers })).json();
    check('삭제 후 계절 기록 1건 남음', afterSeasonDelete.activities.length === 1 &&
      afterSeasonDelete.activities[0].id === activityId);


    // 5) 헌화 · 방명록
    const flowerRes = await fetch(`${BASE}/api/memorials/${memorialId}/tributes`, {
      method: 'POST', headers, body: JSON.stringify({ type: 'flower' }),
    });
    const flower = await flowerRes.json();
    const candleRes = await fetch(`${BASE}/api/memorials/${memorialId}/tributes`, {
      method: 'POST', headers, body: JSON.stringify({ type: 'candle' }),
    });
    const candle = await candleRes.json();
    check('헌화 · 촛불 카운트', flower.tributes.flower === 1 && candle.tributes.candle === 1,
      `flower=${flower.tributes.flower} candle=${candle.tributes.candle}`);

    const strangerTribute = await fetch(`${BASE}/api/memorials/${memorialId}/tributes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Demo-Uid': 'demo_other' },
      body: JSON.stringify({ type: 'candle' }),
    });
    check('비공개 추모관에 타인 추모 의식 차단(403)', strangerTribute.status === 403, `HTTP ${strangerTribute.status}`);

    const invalidTribute = await fetch(`${BASE}/api/memorials/${memorialId}/tributes`, {
      method: 'POST', headers, body: JSON.stringify({ type: 'fireworks' }),
    });
    check('알 수 없는 추모 의식 거부(400)', invalidTribute.status === 400, `HTTP ${invalidTribute.status}`);

    // 공개(family) 전환 후 다른 사람 방명록
    const patchRes = await fetch(`${BASE}/api/memorials/${memorialId}`, {
      method: 'PATCH', headers, body: JSON.stringify({ visibility: 'family' }),
    });
    const patched = await patchRes.json();
    check('공개 범위 변경', patched.memorial.visibility === 'family');

    const petPatch = await fetch(`${BASE}/api/memorials/${memorialId}`, {
      method: 'PATCH', headers, body: JSON.stringify({ subjectType: 'pet' }),
    });
    const petPatched = await petPatch.json();
    check('대상 유형 변경(반려동물)', petPatch.ok && petPatched.memorial.subjectType === 'pet',
      petPatched.memorial && petPatched.memorial.subjectType);
    await fetch(`${BASE}/api/memorials/${memorialId}`, {
      method: 'PATCH', headers, body: JSON.stringify({ subjectType: 'person' }),
    });

    const guestRes = await fetch(`${BASE}/api/memorials/${memorialId}/guestbook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Demo-Uid': 'demo_other' },
      body: JSON.stringify({ name: '이웃', message: '고인의 명복을 빕니다.' }),
    });
    const guest = await guestRes.json();
    check('방명록 작성', guestRes.status === 201 && guest.entry.message.startsWith('고인의'), guest.entry && guest.entry.name);

    const detailRes = await fetch(`${BASE}/api/memorials/${memorialId}`, { headers });
    const detail = await detailRes.json();
    check('상세 조회(카운트 반영)', detail.memorial.guestCount === 1 && detail.memorial.memoryCount === 2 &&
      detail.memorial.seasonalCount === 1,
      `guest=${detail.memorial.guestCount} memory=${detail.memorial.memoryCount} seasonal=${detail.memorial.seasonalCount}`);

    const health2 = await (await fetch(`${BASE}/api/health`)).json();
    check('서버 상태에 계절 기록 수 반영', health2.counts.seasonalActivities === 1, String(health2.counts.seasonalActivities));

    // 7) Pi 결제 API — 키 없음
    const approveRes = await fetch(`${BASE}/api/pi/approve`, {
      method: 'POST', headers, body: JSON.stringify({ paymentId: 'pay_test_123' }),
    });
    const approve = await approveRes.json();
    check('PI_API_KEY 없을 때 approve 안전 차단(503)', approveRes.status === 503 && approve.code === 'pi_key_missing',
      approve.error && approve.error.slice(0, 40));

    const meRes = await fetch(`${BASE}/api/pi/me`, { headers });
    const me = await meRes.json();
    check('/api/pi/me', meRes.ok && me.uid === DEMO && me.demo === true);

    /* ── 무료 개방: 이전 유료 테마도 결제 없이 생성 ── */
    const freeHeaders = {
      'Content-Type': 'application/json',
      'X-Demo-Uid': 'demo_free_' + Math.random().toString(36).slice(2, 8),
    };
    const freeThemes = ['jp-sakura', 'cn-lantern', 'lat-marigold'];
    const freeMade = [];
    for (const theme of freeThemes) {
      const res = await fetch(`${BASE}/api/memorials`, {
        method: 'POST', headers: freeHeaders,
        body: JSON.stringify({ honoreeName: '무료 테마', theme, visibility: 'private' }),
      });
      const body = await res.json();
      if (res.status === 201 && body.memorial && body.memorial.theme === theme) freeMade.push({ theme, id: body.memorial.id });
    }
    check('무료 개방: 이전 유료 테마 3종 모두 결제 없이 생성', freeMade.length === freeThemes.length,
      freeMade.map((x) => x.theme).join(',') || 'none');
    const freeMe = await (await fetch(`${BASE}/api/pi/me`, { headers: freeHeaders })).json();
    check('무료 개방: 프리미엄 없는 사용자도 테마 사용', freeMe.premium === false, 'premium=' + freeMe.premium);
    for (const made of freeMade) {
      const cleanup = await fetch(`${BASE}/api/memorials/${made.id}`, { method: 'DELETE', headers: freeHeaders });
      if (!cleanup.ok) check('무료 테마 추모관 정리', false, made.id);
    }

    /* ── 설정값: 개인정보처리방침 URL · AI 영상 사이트 ── */
    const cfg = await (await fetch(`${BASE}/api/config`)).json();
    const LANGS30 = ['ko', 'en', 'ja', 'zh', 'zh-TW', 'es', 'pt', 'fr', 'de', 'it', 'nl', 'pl', 'ru', 'uk',
      'tr', 'ar', 'fa', 'ur', 'hi', 'bn', 'vi', 'id', 'ms', 'tl', 'th', 'sw', 'ro', 'el', 'cs', 'sv'];
    check('/api/config 에 개인정보처리방침 URL · 30개 언어',
      Boolean(cfg.privacy) && cfg.privacy.url === '/privacy' && cfg.privacy.version === '2026-12-16' &&
      cfg.privacy.languages.length === 30 && LANGS30.every((l) => cfg.privacy.languages.includes(l)),
      cfg.privacy ? `${cfg.privacy.url} v${cfg.privacy.version} (${cfg.privacy.languages.join(',')})` : 'none');
    check('/api/config 에 이용약관 URL · 30개 언어',
      Boolean(cfg.terms) && cfg.terms.url === '/terms' && cfg.terms.version === '2026-12-16' &&
      cfg.terms.languages.length === 30 && LANGS30.every((l) => cfg.terms.languages.includes(l)),
      cfg.terms ? `${cfg.terms.url} v${cfg.terms.version} (${cfg.terms.languages.length}개)` : 'none');
    /* ── 30개 언어 정적 법률 페이지: 신규 언어 · RTL · 언어 링크 ── */
    const viPrivacy = await fetch(`${BASE}/privacy?lang=vi`);
    const viPrivacyHtml = await viPrivacy.text();
    check('/privacy?lang=vi 베트남어 문서', viPrivacy.ok && viPrivacyHtml.includes('lang="vi"') && viPrivacyHtml.includes('quyền riêng tư'));
    const arPrivacy = await fetch(`${BASE}/privacy?lang=ar`);
    const arPrivacyHtml = await arPrivacy.text();
    check('/privacy?lang=ar 아랍어 문서 · dir=rtl', arPrivacy.ok && arPrivacyHtml.includes('lang="ar"') && /<html[^>]*dir="rtl"/.test(arPrivacyHtml) && arPrivacyHtml.includes('الخصوصية'));
    const twTerms = await fetch(`${BASE}/terms?lang=zh-TW`);
    const twTermsHtml = await twTerms.text();
    check('/terms?lang=zh-TW 번체 문서', twTerms.ok && twTermsHtml.includes('lang="zh-TW"') && twTermsHtml.includes('服務條款'));
    const frPrivacy = await fetch(`${BASE}/privacy?lang=fr`);
    const frPrivacyHtml = await frPrivacy.text();
    check('/privacy?lang=fr 프랑스어 문서 · 30개 언어 링크', frPrivacy.ok && frPrivacyHtml.includes('Politique de confidentialité') && LANGS30.every((l) => frPrivacyHtml.includes(`?lang=${l}`)));
    const hiTerms = await fetch(`${BASE}/terms?lang=hi`);
    const hiTermsHtml = await hiTerms.text();
    check('/terms?lang=hi 힌디어 문서', hiTerms.ok && hiTermsHtml.includes('lang="hi"') && hiTermsHtml.includes('सेवा'));
    const acceptSw = await fetch(`${BASE}/privacy`, { headers: { 'Accept-Language': 'sw-KE,sw;q=0.9' } });
    const acceptSwHtml = await acceptSw.text();
    check('/privacy Accept-Language 스와힐리어 자동 선택', acceptSw.ok && acceptSwHtml.includes('lang="sw"'), (acceptSwHtml.match(/<html[^>]*>/) || [''])[0]);
    check('/api/config AI 영상 사이트 3곳',
      (cfg.aiSites || []).map((s) => s.url).join(',') ===
      'https://www.canva.com,https://app.pixverse.ai,https://www.vidu.com',
      (cfg.aiSites || []).map((s) => s.name).join(' · '));
    check('/api/config 테마 6종 유지(기존 API 호환)',
      Array.isArray(cfg.themes) && cfg.themes.length === 6 && typeof cfg.premiumPricePi === 'number',
      (cfg.themes || []).join(','));
    const healthPrivacy = await (await fetch(`${BASE}/api/health`)).json();
    check('/api/health 에도 방침 버전 노출', healthPrivacy.privacy && healthPrivacy.privacy.version === '2026-12-16');
    check('/api/health 에 약관 버전 노출', healthPrivacy.terms && healthPrivacy.terms.version === '2026-12-16');

    // 6) 삭제 — 추억을 지우면 계절 기록의 장면에서도 빠집니다.
    const linkedSeasonal = await fetch(`${seasonalBase}/${activityId}`, {
      method: 'PATCH', headers,
      body: JSON.stringify({ useAll: false, memoryIds: [memoryId, videoMemoryId] }),
    });
    const linked = await linkedSeasonal.json();
    check('계절 기록 — 장면 직접 선택(2개)', linkedSeasonal.ok && linked.activity.scenes.length === 2,
      `scenes=${linked.activity && linked.activity.scenes.length}`);

    const delMemRes = await fetch(`${BASE}/api/memories/${memoryId}`, { method: 'DELETE', headers });
    check('추억 삭제', delMemRes.ok);

    const afterMemoryDelete = await (await fetch(`${seasonalBase}/${activityId}`, { headers })).json();
    check('추억 삭제 시 계절 기록 장면 정리',
      afterMemoryDelete.activity.scenes.length === 1 &&
      afterMemoryDelete.activity.scenes[0].id === videoMemoryId, 
      `scenes=${afterMemoryDelete.activity.scenes.length}`);


    const delRes = await fetch(`${BASE}/api/memorials/${memorialId}`, { method: 'DELETE', headers });
    const deleted = await delRes.json();
    check('추모관 삭제', delRes.ok && deleted.deleted === memorialId);

    const afterList = await fetch(`${BASE}/api/memorials?scope=mine`, { headers });
    const after = await afterList.json();
    check('삭제 후 목록 비어 있음', after.memorials.length === 0);

    const goneSeasonal = await fetch(`${seasonalBase}/${activityId}`, { headers });
    check('추모관 삭제 시 계절 기록도 삭제(404)', goneSeasonal.status === 404, `HTTP ${goneSeasonal.status}`);

    const goneFile = await fetch(BASE + uploaded.memory.url);
    check('삭제 시 업로드 파일 정리', goneFile.status === 404, `HTTP ${goneFile.status}`);

    // 없는 API
    const notFound = await fetch(`${BASE}/api/nope`);
    check('없는 API 404', notFound.status === 404);
  } catch (err) {
    check('예외 없이 전체 흐름 완료', false, err.message);
  } finally {
    server.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 400));
    await rm(dataDir, { recursive: true, force: true }).catch(() => {});
  }

  const failed = results.filter((r) => !r.ok);
  console.log('\n────────────────────────────────────────');
  console.log(`총 ${results.length}개 검증 · 성공 ${results.length - failed.length} · 실패 ${failed.length}`);
  if (failed.length) {
    console.log('\n서버 로그(마지막 2000자):\n' + serverLog.slice(-2000));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('스모크 테스트 실행 실패:', err);
  process.exit(1);
});
