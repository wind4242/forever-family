/**
 * Pi Family Memorial — 백엔드 서버
 * ------------------------------------------------------------
 * - 정적 파일(public/) 서빙
 * - 사진·동영상 업로드/조회/삭제  (/api/memories)
 * - 추모관 생성/조회/수정/삭제, 헌화·촛불·분향·별 띄우기, 방명록 (/api/memorials)
 * - Pi Platform API 서버 검증 (/api/pi/me, /api/pi/approve, /api/pi/complete)
 * - 외부 DB 없이 data/db.json + data/uploads/ 에 영속 저장
 *
 * 실행:  npm install && npm start   →  http://localhost:3000
 */
require('dotenv').config();

const express = require('express');
const multer = require('multer');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

/* ───────────────────────── 설정 ───────────────────────── */
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PI_API_BASE = (process.env.PI_API_BASE || 'https://api.minepi.com/v2').replace(/\/+$/, '');
const PI_API_KEY = (process.env.PI_API_KEY || '').trim();
const PI_SANDBOX = String(process.env.PI_SANDBOX ?? 'true').toLowerCase() !== 'false';
const PI_DEMO_ALLOW = String(process.env.PI_DEMO_ALLOW ?? 'true').toLowerCase() !== 'false';
const MAX_UPLOAD_MB = Math.max(1, Number(process.env.MAX_UPLOAD_MB || 100));
const PREMIUM_PRICE_PI = Number(process.env.PREMIUM_PRICE_PI || 1);

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.resolve(ROOT, String(process.env.DATA_DIR || './data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const TRIBUTE_TYPES = ['flower', 'candle', 'incense', 'star'];
const VISIBILITIES = ['private', 'family'];
const SUBJECT_TYPES = ['person', 'pet'];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const VIDEO_MODES = ['real', 'ai'];
const VIDEO_LENGTHS = [60, 120, 300];
const MUSIC_MOODS = ['warm', 'bright', 'grand'];
const SEASONAL_MAX = 60;
const THEMES = [
  'kr-hanji', 'west-rose', 'jp-sakura',
  'cn-lantern', 'lat-marigold', 'global-starlight',
];

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

/* ───────────────────────── DB (JSON 파일) ───────────────────────── */
let db = null;
let writeChain = Promise.resolve();

async function loadDb() {
  if (db) return db;
  try {
    const raw = await fsp.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    db = {
      memorials: Array.isArray(parsed.memorials) ? parsed.memorials : [],
      memories: Array.isArray(parsed.memories) ? parsed.memories : [],
      seasonalActivities: Array.isArray(parsed.seasonalActivities) ? parsed.seasonalActivities : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
    };
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn('[db] 기존 데이터를 읽지 못했습니다. 새로 시작합니다:', err.message);
    db = { memorials: [], memories: [], seasonalActivities: [], payments: [], users: {} };
  }
  return db;
}

function saveDb() {
  const snapshot = JSON.stringify(db, null, 2);
  writeChain = writeChain.then(async () => {
    await fsp.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.${process.pid}.tmp`;
    await fsp.writeFile(tmp, snapshot);
    await fsp.rename(tmp, DB_FILE);
  }).catch((err) => console.error('[db] 저장 실패:', err.message));
  return writeChain;
}

/* ───────────────────────── 공통 유틸 ───────────────────────── */
class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const uid = (prefix) => `${prefix}_${Date.now().toString(36)}${crypto.randomBytes(5).toString('hex')}`;
const nowIso = () => new Date().toISOString();

function clip(value, max) {
  if (value === undefined || value === null) return '';
  return String(value).replace(/\s+$/g, '').slice(0, max);
}

function assert(cond, status, message, code) {
  if (!cond) throw new HttpError(status, message, code);
}

function asyncRoute(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/* ───────────────────────── Pi Platform API ───────────────────────── */
const meCache = new Map(); // accessToken hash → { user, expires }
const ME_CACHE_MS = 5 * 60 * 1000;

function requirePiKey() {
  assert(PI_API_KEY, 503, 'PI_API_KEY 가 설정되지 않았습니다. .env 에 Pi 개발자 포털의 API Key 를 넣어 주세요.', 'pi_key_missing');
}

async function piFetch(url, options) {
  let res;
  try {
    res = await fetch(url, options);
  } catch (err) {
    throw new HttpError(502, `Pi 서버에 연결하지 못했습니다: ${err.message}`, 'pi_unreachable');
  }
  const text = await res.text();
  let body = null;
  if (text) {
    try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 500) }; }
  }
  if (!res.ok) {
    const detail = (body && (body.message || body.error || body.raw)) || res.statusText;
    throw new HttpError(502, `Pi Platform API 오류(${res.status}): ${clip(detail, 300)}`, 'pi_api_error');
  }
  return body;
}

/** GET /me — 사용자 access token 검증 (Authorization: Bearer). */
async function piGetMe(accessToken) {
  const key = crypto.createHash('sha256').update(accessToken).digest('hex');
  const hit = meCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.user;
  const me = await piFetch(`${PI_API_BASE}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  assert(me && me.uid, 502, 'Pi 사용자 정보를 확인하지 못했습니다.', 'pi_me_invalid');
  const user = { uid: String(me.uid), username: me.username || null };
  meCache.set(key, { user, expires: Date.now() + ME_CACHE_MS });
  return user;
}

/** POST /payments/{paymentId}/approve — Server API Key */
async function piApprove(paymentId) {
  requirePiKey();
  return piFetch(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/approve`, {
    method: 'POST',
    headers: { Authorization: `Key ${PI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
}

/** POST /payments/{paymentId}/complete — Server API Key, body { txid } */
async function piComplete(paymentId, txid) {
  requirePiKey();
  assert(txid, 400, 'txid 가 필요합니다.');
  return piFetch(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/complete`, {
    method: 'POST',
    headers: { Authorization: `Key ${PI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ txid }),
  });
}

/** 요청 사용자 식별 — Pi access token(우선) 또는 데모 UID. */
async function resolveUser(req) {
  const header = req.get('authorization') || '';
  const bearer = header.match(/^Bearer\s+(.+)$/i);
  if (bearer) {
    const user = await piGetMe(bearer[1].trim());
    return { uid: user.uid, username: user.username, demo: false };
  }
  const demoUid = req.get('x-demo-uid');
  if (demoUid && (PI_DEMO_ALLOW || !PI_API_KEY)) {
    const clean = String(demoUid).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    assert(clean, 400, '데모 사용자 ID 형식이 올바르지 않습니다.');
    return { uid: clean, username: null, demo: true };
  }
  throw new HttpError(401, 'Pi 로그인이 필요합니다. Pi Browser 에서 앱을 열어 주세요.', 'auth_required');
}

function premiumFor(userUid) {
  const u = db.users[userUid];
  return Boolean(u && u.premium);
}

/* ───────────────────────── 파일 업로드 ───────────────────────── */
const ALLOWED_MIME = /^(image|video)\//;

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fsp.mkdir(UPLOAD_DIR, { recursive: true })
      .then(() => cb(null, UPLOAD_DIR))
      .catch((err) => cb(err));
  },
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname || '') || '').toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8);
    const safeExt = ext || (ALLOWED_MIME.test(file.mimetype) ? (file.mimetype.startsWith('video/') ? '.mp4' : '.jpg') : '');
    cb(null, `${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME.test(file.mimetype || '')) {
      cb(new HttpError(415, '사진(image/*) 또는 동영상(video/*) 파일만 올릴 수 있습니다.'));
      return;
    }
    cb(null, true);
  },
});

async function removeUploadFile(filename) {
  if (!filename) return;
  const target = path.resolve(UPLOAD_DIR, filename);
  if (!target.startsWith(UPLOAD_DIR + path.sep)) return; // 경로 탈출 방지
  await fsp.unlink(target).catch((err) => {
    if (err.code !== 'ENOENT') console.warn('[upload] 파일 삭제 실패:', err.message);
  });
}

/* ───────────────────────── API: 상태/설정 ───────────────────────── */
app.get('/api/health', asyncRoute(async (req, res) => {
  await loadDb();
  res.json({
    ok: true,
    service: 'pi-family-memorial',
    version: '1.0.0',
    demoAuth: PI_DEMO_ALLOW || !PI_API_KEY,
    piKeyConfigured: Boolean(PI_API_KEY),
    sandbox: PI_SANDBOX,
    maxUploadMb: MAX_UPLOAD_MB,
    premiumPricePi: PREMIUM_PRICE_PI,
    privacy: privacyMeta(),
    terms: termsMeta(),
    counts: {
      memorials: db.memorials.length,
      memories: db.memories.length,
      seasonalActivities: db.seasonalActivities.length,
    },
  });
}));

app.get('/api/config', asyncRoute(async (req, res) => {
  res.json({
    sandbox: PI_SANDBOX,
    demoAuth: PI_DEMO_ALLOW || !PI_API_KEY,
    piKeyConfigured: Boolean(PI_API_KEY),
    maxUploadMb: MAX_UPLOAD_MB,
    premiumPricePi: PREMIUM_PRICE_PI,
    themes: THEMES,
    tributeTypes: TRIBUTE_TYPES,
    seasons: SEASONS,
    subjectTypes: SUBJECT_TYPES,
    videoModes: VIDEO_MODES,
    videoLengths: VIDEO_LENGTHS,
    musicMoods: MUSIC_MOODS,
    privacy: privacyMeta(),
    terms: termsMeta(),
    privacyContact: PRIVACY_CONTACT || null,
    aiSites: (i18nData().AI_SITES || []).map((s) => ({ id: s.id, name: s.name, url: s.url })),
  });
}));

/* ───────────────────────── API: Pi 인증 / 결제 ───────────────────────── */
app.post('/api/auth/verify', asyncRoute(async (req, res) => {
  await loadDb();
  const accessToken = clip(req.body && req.body.accessToken, 4000);
  assert(accessToken, 400, 'accessToken 이 필요합니다.');
  const user = await piGetMe(accessToken);
  db.users[user.uid] = db.users[user.uid] || { uid: user.uid, premium: false, createdAt: nowIso() };
  if (user.username) db.users[user.uid].username = user.username;
  await saveDb();
  res.json({ ok: true, user: { uid: user.uid, username: user.username }, premium: premiumFor(user.uid) });
}));

app.get('/api/pi/me', asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const account = db.users[user.uid] || null;
  res.json({
    uid: user.uid,
    username: user.username,
    demo: user.demo,
    sandbox: PI_SANDBOX,
    scopes: ['username', 'payments'],
    premium: premiumFor(user.uid),
    createdAt: account ? account.createdAt : null,
  });
}));

app.post('/api/pi/approve', asyncRoute(async (req, res) => {
  await loadDb();
  await resolveUser(req);
  const paymentId = clip(req.body && req.body.paymentId, 200);
  assert(paymentId, 400, 'paymentId 가 필요합니다.');
  const result = await piApprove(paymentId);
  const existing = db.payments.find((p) => p.paymentId === paymentId);
  if (!existing) {
    db.payments.push({ paymentId, status: 'approved', approvedAt: nowIso(), piStatus: (result && result.status) || null });
    await saveDb();
  }
  res.json({ ok: true, payment: result });
}));

app.post('/api/pi/complete', asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const paymentId = clip(req.body && req.body.paymentId, 200);
  const txid = clip(req.body && req.body.txid, 200);
  assert(paymentId && txid, 400, 'paymentId 와 txid 가 필요합니다.');

  const result = await piComplete(paymentId, txid);

  const payment = db.payments.find((p) => p.paymentId === paymentId);
  const meta = (result && result.metadata) || (payment && payment.metadata) || {};
  const paid = result && result.status && result.status.transaction_verified !== false;
  if (payment) {
    payment.status = 'completed';
    payment.completedAt = nowIso();
    payment.txid = txid;
    payment.userUid = (result && result.user_uid) || payment.userUid || user.uid;
    payment.amount = result && result.amount;
    payment.metadata = meta;
  } else {
    db.payments.push({
      paymentId, txid, status: 'completed', completedAt: nowIso(),
      userUid: (result && result.user_uid) || user.uid,
      amount: result && result.amount,
      metadata: meta,
    });
  }

  // 결제 완료 후에만 프리미엄 기능 부여
  const beneficiary = (payment && payment.userUid) || user.uid;
  if (paid) {
    db.users[beneficiary] = db.users[beneficiary] || { uid: beneficiary, createdAt: nowIso() };
    db.users[beneficiary].premium = true;
    db.users[beneficiary].premiumSince = nowIso();
  }
  await saveDb();
  res.json({ ok: true, premium: paid, payment: result });
}));

/* ───────────────────────── API: 추모관 ───────────────────────── */
function publicMemorial(memorial, viewerUid) {
  const isOwner = Boolean(viewerUid) && memorial.ownerUid === viewerUid;
  return {
    id: memorial.id,
    ownerUid: isOwner ? memorial.ownerUid : undefined,
    isOwner,
    title: memorial.title,
    honoreeName: memorial.honoreeName,
    relation: memorial.relation,
    birthDate: memorial.birthDate,
    deathDate: memorial.deathDate,
    epigraph: memorial.epigraph,
    culture: memorial.culture,
    theme: memorial.theme,
    visibility: memorial.visibility,
    subjectType: memorial.subjectType || 'person',
    createdAt: memorial.createdAt,
    updatedAt: memorial.updatedAt,
    tributes: { ...memorial.tributes },
    guestCount: memorial.guests.length,
    memoryCount: db.memories.filter((m) => m.memorialId === memorial.id).length,
    seasonalCount: db.seasonalActivities.filter((a) => a.memorialId === memorial.id).length,
    cover: (() => {
      const first = db.memories.filter((m) => m.memorialId === memorial.id && m.kind === 'photo')[0]
        || db.memories.filter((m) => m.memorialId === memorial.id)[0];
      return first ? first.url : null;
    })(),
  };
}

function findMemorial(id) {
  const memorial = db.memorials.find((m) => m.id === id);
  assert(memorial, 404, '추모관을 찾을 수 없습니다.');
  return memorial;
}

function canView(memorial, viewerUid) {
  return memorial.visibility === 'family' || (viewerUid && memorial.ownerUid === viewerUid);
}

app.get('/api/memorials', asyncRoute(async (req, res) => {
  await loadDb();
  let viewer = null;
  try { viewer = await resolveUser(req); } catch { viewer = null; }
  const scope = String(req.query.scope || 'mine');
  let list = db.memorials.filter((m) => (
    scope === 'public' || scope === 'all'
      ? m.visibility === 'family'
      : viewer && m.ownerUid === viewer.uid
  ));
  if (scope === 'public' || scope === 'all') {
    // 공개 추모관 + (로그인 시) 내 추모관
    const mine = viewer ? db.memorials.filter((m) => m.ownerUid === viewer.uid) : [];
    list = [...db.memorials.filter((m) => m.visibility === 'family'), ...mine]
      .filter((m, i, arr) => arr.findIndex((x) => x.id === m.id) === i);
  }
  list = list.slice().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  res.json({
    memorials: list.map((m) => publicMemorial(m, viewer && viewer.uid)),
    viewer: viewer ? { uid: viewer.uid, username: viewer.username } : null,
  });
}));

app.post('/api/memorials', asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const body = req.body || {};
  const honoreeName = clip(body.honoreeName, 60);
  assert(honoreeName, 400, '고인(또는 가족)의 이름을 입력해 주세요.');
  const theme = THEMES.includes(body.theme) ? body.theme : 'kr-hanji';
  const visibility = VISIBILITIES.includes(body.visibility) ? body.visibility : 'private';
  const subjectType = SUBJECT_TYPES.includes(body.subjectType) ? body.subjectType : 'person';
  const memorial = {
    id: uid('mem'),
    ownerUid: user.uid,
    title: clip(body.title, 80) || honoreeName,
    honoreeName,
    relation: clip(body.relation, 40),
    birthDate: clip(body.birthDate, 10),
    deathDate: clip(body.deathDate, 10),
    epigraph: clip(body.epigraph, 1200),
    culture: clip(body.culture, 16) || 'ko',
    theme,
    visibility,
    subjectType,
    tributes: { flower: 0, candle: 0, incense: 0, star: 0 },
    guests: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db.memorials.push(memorial);
  db.users[user.uid] = db.users[user.uid] || { uid: user.uid, premium: false, createdAt: nowIso() };
  await saveDb();
  res.status(201).json({ ok: true, memorial: publicMemorial(memorial, user.uid) });
}));

app.get('/api/memorials/:id', asyncRoute(async (req, res) => {
  await loadDb();
  let viewer = null;
  try { viewer = await resolveUser(req); } catch { viewer = null; }
  const memorial = findMemorial(req.params.id);
  assert(canView(memorial, viewer && viewer.uid), 403, '비공개 추모관입니다. 만든 사람만 볼 수 있습니다.');
  res.json({
    memorial: publicMemorial(memorial, viewer && viewer.uid),
    guestbook: memorial.guests.slice(-100).reverse(),
  });
}));

app.patch('/api/memorials/:id', asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const memorial = findMemorial(req.params.id);
  assert(memorial.ownerUid === user.uid, 403, '이 추모관을 수정할 권한이 없습니다.');
  const body = req.body || {};
  if (body.title !== undefined) memorial.title = clip(body.title, 80) || memorial.honoreeName;
  if (body.epigraph !== undefined) memorial.epigraph = clip(body.epigraph, 1200);
  if (body.relation !== undefined) memorial.relation = clip(body.relation, 40);
  if (body.birthDate !== undefined) memorial.birthDate = clip(body.birthDate, 10);
  if (body.deathDate !== undefined) memorial.deathDate = clip(body.deathDate, 10);
  if (body.theme !== undefined && THEMES.includes(body.theme)) memorial.theme = body.theme;
  if (body.visibility !== undefined && VISIBILITIES.includes(body.visibility)) memorial.visibility = body.visibility;
  if (body.subjectType !== undefined && SUBJECT_TYPES.includes(body.subjectType)) memorial.subjectType = body.subjectType;
  memorial.updatedAt = nowIso();
  await saveDb();
  res.json({ ok: true, memorial: publicMemorial(memorial, user.uid) });
}));

app.delete('/api/memorials/:id', asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const memorial = findMemorial(req.params.id);
  assert(memorial.ownerUid === user.uid, 403, '이 추모관을 삭제할 권한이 없습니다.');
  const owned = db.memories.filter((m) => m.memorialId === memorial.id);
  await Promise.all(owned.map((m) => removeUploadFile(m.filename)));
  db.memories = db.memories.filter((m) => m.memorialId !== memorial.id);
  db.seasonalActivities = db.seasonalActivities.filter((a) => a.memorialId !== memorial.id);
  db.memorials = db.memorials.filter((m) => m.id !== memorial.id);
  await saveDb();
  res.json({ ok: true, deleted: memorial.id, removedMemories: owned.length });
}));

app.post('/api/memorials/:id/tributes', asyncRoute(async (req, res) => {
  await loadDb();
  let viewer = null;
  try { viewer = await resolveUser(req); } catch { viewer = null; }
  const memorial = findMemorial(req.params.id);
  assert(canView(memorial, viewer && viewer.uid), 403, '비공개 추모관에는 추모 의식을 남길 수 없습니다.');
  const type = clip(req.body && req.body.type, 20);
  assert(TRIBUTE_TYPES.includes(type), 400, `type 은 ${TRIBUTE_TYPES.join(', ')} 중 하나여야 합니다.`);
  memorial.tributes[type] = Number(memorial.tributes[type] || 0) + 1;
  memorial.updatedAt = nowIso();
  await saveDb();
  res.json({ ok: true, tributes: memorial.tributes });
}));

app.post('/api/memorials/:id/guestbook', asyncRoute(async (req, res) => {
  await loadDb();
  let viewer = null;
  try { viewer = await resolveUser(req); } catch { viewer = null; }
  const memorial = findMemorial(req.params.id);
  assert(canView(memorial, viewer && viewer.uid), 403, '비공개 추모관에는 방명록을 남길 수 없습니다.');
  assert(memorial.guests.length < 500, 429, '방명록이 가득 찼습니다.');
  const name = clip(req.body && req.body.name, 40) || (viewer && viewer.username) || '익명의 벗';
  const message = clip(req.body && req.body.message, 1000);
  assert(message, 400, '추모의 글을 입력해 주세요.');
  const entry = {
    id: uid('gb'),
    name,
    message,
    uid: viewer ? viewer.uid : null,
    createdAt: nowIso(),
  };
  memorial.guests.push(entry);
  memorial.updatedAt = nowIso();
  await saveDb();
  res.status(201).json({ ok: true, entry });
}));

app.delete('/api/memorials/:id/guestbook/:entryId', asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const memorial = findMemorial(req.params.id);
  assert(memorial.ownerUid === user.uid, 403, '방명록을 삭제할 권한이 없습니다.');
  const before = memorial.guests.length;
  memorial.guests = memorial.guests.filter((g) => g.id !== req.params.entryId);
  assert(memorial.guests.length < before, 404, '방명록 글을 찾을 수 없습니다.');
  await saveDb();
  res.json({ ok: true });
}));

/* ─────────────────────── API: 계절별 함께하는 취미·운동 ─────────────────────── */
function activityScenes(activity) {
  const pool = db.memories.filter((m) => m.memorialId === activity.memorialId);
  const byId = new Map(pool.map((m) => [m.id, m]));
  const picked = activity.useAll
    ? pool.slice()
    : (Array.isArray(activity.memoryIds) ? activity.memoryIds : []).map((id) => byId.get(id)).filter(Boolean);
  picked.sort((a, b) => String(a.takenAt || a.createdAt).localeCompare(String(b.takenAt || b.createdAt)));
  return picked.map((m) => ({
    id: m.id,
    kind: m.kind,
    url: m.url,
    mime: m.mime,
    caption: m.caption,
    takenAt: m.takenAt,
    place: m.place,
  }));
}

function publicActivity(activity) {
  const scenes = activityScenes(activity);
  return {
    id: activity.id,
    memorialId: activity.memorialId,
    season: activity.season,
    activityId: activity.activityId,
    activityLabel: activity.activityLabel,
    title: activity.title,
    note: activity.note || '',
    sceneLine: activity.sceneLine || '',
    mode: activity.mode || 'real',
    durationSec: Number(activity.durationSec) || 60,
    music: activity.music || 'warm',
    useAll: Boolean(activity.useAll),
    memoryIds: scenes.map((s) => s.id),
    scenes,
    createdAt: activity.createdAt,
    updatedAt: activity.updatedAt,
  };
}

function findActivity(memorial, activityId) {
  const activity = db.seasonalActivities.find((a) => a.id === activityId && a.memorialId === memorial.id);
  assert(activity, 404, '계절 기록을 찾을 수 없습니다.');
  return activity;
}

/** body 검증 → 저장할 필드만 뽑아냅니다. */
function readActivityBody(body, memorial, current) {
  const out = {};
  if (body.season !== undefined || !current) {
    const season = clip(body.season, 12);
    assert(SEASONS.includes(season), 400, `계절은 ${SEASONS.join(', ')} 중 하나여야 합니다.`);
    out.season = season;
  }
  if (body.activityLabel !== undefined || !current) {
    const label = clip(body.activityLabel, 60);
    assert(label, 400, '함께할 취미·운동을 골라 주세요.', 'activity_required');
    out.activityLabel = label;
  }
  if (body.activityId !== undefined || !current) {
    out.activityId = clip(body.activityId, 40) || 'custom';
  }
  if (body.useAll !== undefined) {
    out.useAll = body.useAll === true || body.useAll === 'true';
  } else if (!current) {
    out.useAll = false;
  }
  if (body.memoryIds !== undefined) {
    const ids = Array.isArray(body.memoryIds) ? body.memoryIds : [];
    const owned = new Set(db.memories.filter((m) => m.memorialId === memorial.id).map((m) => m.id));
    out.memoryIds = ids
      .map((id) => String(id))
      .filter((id, i, arr) => owned.has(id) && arr.indexOf(id) === i)
      .slice(0, 300);
  } else if (!current) {
    out.memoryIds = [];
  }
  const useAll = out.useAll !== undefined ? out.useAll : (current && current.useAll);
  const memoryIds = out.memoryIds !== undefined ? out.memoryIds : ((current && current.memoryIds) || []);
  assert(useAll || memoryIds.length > 0, 400, '장면으로 쓸 사진이나 동영상이 필요합니다.', 'scenes_required');
  if (body.title !== undefined || !current) {
    out.title = clip(body.title, 80);
  }
  if (body.note !== undefined || !current) {
    out.note = clip(body.note, 200);
  }
  if (body.sceneLine !== undefined || !current) {
    out.sceneLine = clip(body.sceneLine, 200);
  }
  if (body.mode !== undefined || !current) {
    const mode = clip(body.mode, 8) || 'real';
    assert(VIDEO_MODES.includes(mode), 400, `제작 방식은 ${VIDEO_MODES.join(', ')} 중 하나여야 합니다.`);
    out.mode = mode;
  }
  if (body.durationSec !== undefined || !current) {
    const seconds = Number(body.durationSec) || 60;
    assert(VIDEO_LENGTHS.includes(seconds), 400, `영상 길이는 ${VIDEO_LENGTHS.join(', ')}초 중 하나여야 합니다.`);
    out.durationSec = seconds;
  }
  if (body.music !== undefined || !current) {
    const music = clip(body.music, 10) || 'warm';
    assert(MUSIC_MOODS.includes(music), 400, `배경음악은 ${MUSIC_MOODS.join(', ')} 중 하나여야 합니다.`);
    out.music = music;
  }
  return out;
}

app.get('/api/memorials/:id/seasonal-activities', asyncRoute(async (req, res) => {
  await loadDb();
  let viewer = null;
  try { viewer = await resolveUser(req); } catch { viewer = null; }
  const memorial = findMemorial(req.params.id);
  assert(canView(memorial, viewer && viewer.uid), 403, '비공개 추모관입니다.');
  const order = new Map(SEASONS.map((s, i) => [s, i]));
  const list = db.seasonalActivities
    .filter((a) => a.memorialId === memorial.id)
    .sort((a, b) => (order.get(a.season) - order.get(b.season)) || String(b.createdAt).localeCompare(String(a.createdAt)))
    .map(publicActivity);
  res.json({ activities: list, isOwner: Boolean(viewer && memorial.ownerUid === viewer.uid) });
}));

app.get('/api/memorials/:id/seasonal-activities/:activityId', asyncRoute(async (req, res) => {
  await loadDb();
  let viewer = null;
  try { viewer = await resolveUser(req); } catch { viewer = null; }
  const memorial = findMemorial(req.params.id);
  assert(canView(memorial, viewer && viewer.uid), 403, '비공개 추모관입니다.');
  const activity = findActivity(memorial, req.params.activityId);
  res.json({ activity: publicActivity(activity) });
}));

app.post('/api/memorials/:id/seasonal-activities', asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const memorial = findMemorial(req.params.id);
  assert(memorial.ownerUid === user.uid, 403, '이 추모관에 계절 기록을 만들 권한이 없습니다.');
  assert(db.seasonalActivities.filter((a) => a.memorialId === memorial.id).length < SEASONAL_MAX,
    429, `계절 기록은 추모관당 ${SEASONAL_MAX}개까지 만들 수 있습니다.`);
  const fields = readActivityBody(req.body || {}, memorial, null);
  const activity = {
    id: uid('sea'),
    memorialId: memorial.id,
    ownerUid: user.uid,
    season: fields.season,
    activityId: fields.activityId,
    activityLabel: fields.activityLabel,
    title: fields.title || fields.activityLabel,
    note: fields.note || '',
    sceneLine: fields.sceneLine || '',
    mode: fields.mode,
    durationSec: fields.durationSec,
    music: fields.music,
    useAll: fields.useAll,
    memoryIds: fields.memoryIds,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db.seasonalActivities.push(activity);
  memorial.updatedAt = nowIso();
  await saveDb();
  res.status(201).json({ ok: true, activity: publicActivity(activity) });
}));

app.patch('/api/memorials/:id/seasonal-activities/:activityId', asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const memorial = findMemorial(req.params.id);
  assert(memorial.ownerUid === user.uid, 403, '이 계절 기록을 수정할 권한이 없습니다.');
  const activity = findActivity(memorial, req.params.activityId);
  const fields = readActivityBody(req.body || {}, memorial, activity);
  if (fields.season !== undefined) activity.season = fields.season;
  if (fields.activityId !== undefined) activity.activityId = fields.activityId;
  if (fields.activityLabel !== undefined) activity.activityLabel = fields.activityLabel;
  if (fields.useAll !== undefined) activity.useAll = fields.useAll;
  if (fields.memoryIds !== undefined) activity.memoryIds = fields.memoryIds;
  if (fields.title !== undefined) activity.title = fields.title || activity.activityLabel;
  if (fields.note !== undefined) activity.note = fields.note;
  if (fields.sceneLine !== undefined) activity.sceneLine = fields.sceneLine;
  if (fields.mode !== undefined) activity.mode = fields.mode;
  if (fields.durationSec !== undefined) activity.durationSec = fields.durationSec;
  if (fields.music !== undefined) activity.music = fields.music;
  activity.updatedAt = nowIso();
  memorial.updatedAt = activity.updatedAt;
  await saveDb();
  res.json({ ok: true, activity: publicActivity(activity) });
}));

app.delete('/api/memorials/:id/seasonal-activities/:activityId', asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const memorial = findMemorial(req.params.id);
  assert(memorial.ownerUid === user.uid, 403, '이 계절 기록을 삭제할 권한이 없습니다.');
  const activity = findActivity(memorial, req.params.activityId);
  db.seasonalActivities = db.seasonalActivities.filter((a) => a.id !== activity.id);
  memorial.updatedAt = nowIso();
  await saveDb();
  res.json({ ok: true, deleted: activity.id });
}));

/* ───────────────────────── API: 추억(사진·동영상) ───────────────────────── */
app.get('/api/memories', asyncRoute(async (req, res) => {
  await loadDb();
  let viewer = null;
  try { viewer = await resolveUser(req); } catch { viewer = null; }
  const memorialId = clip(req.query.memorialId, 80);
  if (memorialId) {
    const memorial = findMemorial(memorialId);
    assert(canView(memorial, viewer && viewer.uid), 403, '비공개 추모관입니다.');
  }
  const list = db.memories
    .filter((m) => (memorialId ? m.memorialId === memorialId : viewer && m.ownerUid === viewer.uid))
    .sort((a, b) => String(a.takenAt || a.createdAt).localeCompare(String(b.takenAt || b.createdAt)));
  res.json({ memories: list });
}));

app.post('/api/memories', upload.single('file'), asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const file = req.file;
  if (!file) throw new HttpError(400, '사진 또는 동영상 파일이 필요합니다.');
  const memorialId = clip(req.body.memorialId, 80);
  assert(memorialId, 400, 'memorialId 가 필요합니다.');
  const memorial = findMemorial(memorialId);
  assert(memorial.ownerUid === user.uid, 403, '이 추모관에 추억을 올릴 권한이 없습니다.');

  const kind = (file.mimetype || '').startsWith('video/') ? 'video' : 'photo';
  const tags = clip(req.body.tags, 200)
    .split(/[,#]/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);

  const record = {
    id: uid('mmr'),
    memorialId,
    ownerUid: user.uid,
    kind,
    filename: file.filename,
    url: `/uploads/${file.filename}`,
    mime: file.mimetype,
    size: file.size,
    caption: clip(req.body.caption, 500),
    takenAt: clip(req.body.takenAt, 10),
    place: clip(req.body.place, 120),
    tags,
    culture: clip(req.body.culture, 16) || memorial.culture,
    createdAt: nowIso(),
  };
  db.memories.push(record);
  memorial.updatedAt = nowIso();
  await saveDb();
  res.status(201).json({ ok: true, memory: record });
}));

app.delete('/api/memories/:id', asyncRoute(async (req, res) => {
  await loadDb();
  const user = await resolveUser(req);
  const memory = db.memories.find((m) => m.id === req.params.id);
  assert(memory, 404, '추억을 찾을 수 없습니다.');
  assert(memory.ownerUid === user.uid, 403, '이 추억을 삭제할 권한이 없습니다.');
  await removeUploadFile(memory.filename);
  db.memories = db.memories.filter((m) => m.id !== memory.id);
  // 계절 기록에서도 지워진 추억 id 를 정리합니다.
  db.seasonalActivities.forEach((a) => {
    if (a.memorialId === memory.memorialId && Array.isArray(a.memoryIds)) {
      a.memoryIds = a.memoryIds.filter((id) => id !== memory.id);
    }
  });
  await saveDb();
  res.json({ ok: true, deleted: memory.id });
}));

/* ───────────────────────── 개인정보처리방침 (/privacy) ───────────────────────── */
const PRIVACY_CONTACT = (process.env.PRIVACY_CONTACT || '').trim();
const PRIVACY_CONTROLLER = (process.env.PRIVACY_CONTROLLER || 'FOREVER FAMILY').trim();
/** /privacy · /terms 에 문서가 있는 언어 — i18n.js 의 LANGS(30개 언어)를 그대로 따릅니다. */
function privacyLangs() {
  return (i18nData().LANGS || []).map((l) => l.code);
}

let i18nCache = null;
/** public/i18n.js 를 그대로 읽어 씁니다(앱 모달과 /privacy 페이지 문구가 같도록). */
function i18nData() {
  if (i18nCache) return i18nCache;
  try {
    require(path.join(PUBLIC_DIR, 'i18n.js')); // 파일이 globalThis.PFM_I18N 을 채웁니다.
    i18nCache = globalThis.PFM_I18N || {};
  } catch (err) {
    console.warn('[privacy] i18n.js 를 읽지 못했습니다:', err.message);
    i18nCache = {};
  }
  return i18nCache;
}

function legalMeta(kind) {
  const i18n = i18nData();
  return {
    url: kind === 'terms' ? '/terms' : '/privacy',
    version: kind === 'terms' ? (i18n.TERMS_DATE || null) : (i18n.PRIVACY_DATE || null),
    languages: (i18n.LANGS || []).map((l) => l.code),
    contact: PRIVACY_CONTACT || null,
    controller: PRIVACY_CONTROLLER,
  };
}

function privacyMeta() {
  return legalMeta('privacy');
}

function termsMeta() {
  return legalMeta('terms');
}

/** ?lang → Accept-Language → 영어 순서로 법적 고지 문서의 언어를 고릅니다. */
function pickLegalLang(req) {
  const langs = privacyLangs();
  const i18n = i18nData();
  const detect = (raw) => {
    if (typeof i18n.detectLang === 'function') return i18n.detectLang(raw);
    const base = String(raw || '').toLowerCase().slice(0, 2);
    return langs.includes(base) ? base : '';
  };
  const query = detect(req.query.lang);
  if (query && langs.includes(query)) return query;
  const header = String(req.get('accept-language') || '');
  for (const part of header.split(',')) {
    const code = detect(part.trim().split(';')[0]);
    if (code && langs.includes(code)) return code;
  }
  return 'en';
}

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function legalPageHtml(kind, lang) {
  const i18n = i18nData();
  const docs = kind === 'terms' ? (i18n.TERMS || {}) : (i18n.PRIVACY || {});
  const doc = docs[lang] || docs.ko || docs.en || null;
  if (!doc) {
    const title = kind === 'terms' ? 'Terms of Service' : 'Privacy Policy';
    return '<!doctype html><html lang="en"><meta charset="utf-8"><title>' + title + '</title>'
      + '<p>' + title + ' text is not available.</p></html>';
  }
  const contact = PRIVACY_CONTACT || doc.contactDefault || '';
  const langs = (i18n.LANGS || []);
  const pagePath = kind === 'terms' ? '/terms' : '/privacy';
  const otherPath = kind === 'terms' ? '/privacy' : '/terms';
  const otherTitle = doc.otherTitle || (kind === 'terms' ? 'Privacy Policy' : 'Terms of Service');
  const sections = (doc.sections || []).map((section) => (
    '<section><h2>' + escapeHtml(section.h) + '</h2>'
    + (section.p || []).map((line) => '<p>' + escapeHtml(String(line).split('{contact}').join(contact)) + '</p>').join('')
    + '</section>'
  )).join('');
  const langLinks = langs.map((l) => (
    '<a href="' + pagePath + '?lang=' + encodeURIComponent(l.code) + '" hreflang="' + escapeHtml(l.code) + '"'
    + (l.code === lang ? ' aria-current="true"' : '') + '>' + escapeHtml(l.short || l.code.toUpperCase()) + '</a>'
  )).join('');

  const langMeta = (i18n.LANGS || []).filter((l) => l.code === lang)[0] || {};
  const dirAttr = langMeta.dir === 'rtl' ? ' dir="rtl"' : '';

  return '<!doctype html>\n<html lang="' + escapeHtml(lang) + '"' + dirAttr + '>\n<head>\n'
    + '  <meta charset="utf-8" />\n'
    + '  <meta name="viewport" content="width=device-width, initial-scale=1" />\n'
    + '  <title>' + escapeHtml(doc.title) + ' · FOREVER FAMILY</title>\n'
    + '  <meta name="description" content="' + escapeHtml(doc.title + ' — FOREVER FAMILY (Pi Family Memorial)') + '" />\n'
    + '  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 64 64\'%3E%3Ctext y=\'48\' font-size=\'44\'%3E%F0%9F%8C%BF%3C/text%3E%3C/svg%3E" />\n'
    + '  <style>' + LEGAL_PAGE_CSS + '</style>\n'
    + '</head>\n<body>\n'
    + '  <header class="top">\n'
    + '    <a class="brand" href="/">🌿 FOREVER FAMILY</a>\n'
    + '    <nav class="langs" aria-label="' + escapeHtml(doc.langLabel || 'Language') + '">' + langLinks + '</nav>\n'
    + '  </header>\n'
    + '  <main>\n'
    + '    <h1>' + escapeHtml(doc.title) + '</h1>\n'
    + '    <p class="meta">' + escapeHtml(PRIVACY_CONTROLLER) + ' · '
    + escapeHtml((i18n.STRINGS && i18n.STRINGS[lang] && i18n.STRINGS[lang]['privacy.updated'] ? i18n.STRINGS[lang]['privacy.updated'] : 'Effective {date}').replace('{date}', doc.date || ''))
    + '</p>\n'
    + '    <p class="summary">' + escapeHtml(doc.intro) + '</p>\n'
    + '    <div class="doc">' + sections + '</div>\n'
    + '    <p class="back"><a href="/">' + escapeHtml(doc.openApp || 'Back to the app') + ' →</a>'
    + ' <span aria-hidden="true">·</span> <a href="' + otherPath + '?lang=' + encodeURIComponent(lang) + '">'
    + escapeHtml(otherTitle) + '</a></p>\n'
    + '  </main>\n'
    + '  <footer>FOREVER FAMILY · Pi Network · Pi SDK v2.0</footer>\n'
    + '</body>\n</html>\n';
}

const LEGAL_PAGE_CSS = `
:root { --bg:#f7f2e8; --ink:#2b2418; --ink-soft:#6d6350; --accent:#8a6a2f; --line:rgba(43,36,24,.14); --surface:#fffdf7; }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--ink); font-family: "Noto Sans KR", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; line-height:1.7; }
.top { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:16px 20px; max-width:760px; margin:0 auto; border-bottom:1px solid var(--line); }
.brand { text-decoration:none; color:var(--ink); font-weight:600; letter-spacing:.02em; }
.langs { display:flex; flex-wrap:wrap; gap:4px; max-width:560px; }
html[dir="rtl"] body { text-align:right; }
html[dir="rtl"] .doc p::before { margin-right:0; margin-left:7px; }
html[dir="rtl"] .top, html[dir="rtl"] main, html[dir="rtl"] footer { direction:rtl; }
.langs a { font-size:12px; color:var(--ink-soft); text-decoration:none; border:1px solid var(--line); border-radius:999px; padding:4px 10px; }
.langs a[aria-current="true"] { color:var(--accent); border-color:var(--accent); font-weight:600; }
main { max-width:760px; margin:0 auto; padding:26px 20px 40px; }
h1 { font-family: Georgia, "Noto Serif KR", serif; font-size:27px; margin:0 0 4px; }
.meta { color:var(--ink-soft); font-size:12.5px; margin:0 0 18px; }
.summary { background:var(--surface); border:1px solid var(--line); border-radius:16px; padding:14px 16px; font-size:14px; margin:0 0 24px; }
.doc section { margin-bottom:20px; }
.doc h2 { font-family: Georgia, "Noto Serif KR", serif; font-size:16px; color:var(--accent); margin:0 0 6px; }
.doc p { margin:0 0 6px; font-size:14px; }
.doc p::before { content:'·'; color:var(--accent); margin-right:7px; }
.back { margin-top:28px; font-size:14px; }
footer { max-width:760px; margin:0 auto; padding:0 20px 40px; color:var(--ink-soft); font-size:11.5px; }
@media (prefers-color-scheme: dark) {
  :root { --bg:#17150f; --ink:#f1ead9; --ink-soft:#a89d86; --accent:#d9bb7a; --line:rgba(241,234,217,.16); --surface:#1f1c15; }
}
`;

function sendLegalPage(kind, req, res) {
  const lang = pickLegalLang(req);
  res.set('Content-Type', 'text/html; charset=utf-8');
  res.set('Cache-Control', 'public, max-age=300');
  res.set('Vary', 'Accept-Language');
  res.set('X-Content-Type-Options', 'nosniff');
  res.send(legalPageHtml(kind, lang));
}

/** 해커톤 제출 폼의 Privacy Policy URL 로 씁니다. */
app.get('/privacy', (req, res) => sendLegalPage('privacy', req, res));

/** 해커톤 제출 폼의 Terms of Service URL 로 씁니다. */
app.get('/terms', (req, res) => sendLegalPage('terms', req, res));

/**
 * Pi 검증 키 파일 (/validation-key.txt)
 * 같은 main 브랜치를 Production·Staging 두 서비스에서 쓰기 위해,
 * 환경변수 PI_VALIDATION_KEY 가 설정돼 있으면 그 값을,
 * 없으면 public/validation-key.txt 파일을 그대로 응답합니다.
 */
app.get('/validation-key.txt', (req, res, next) => {
  const envKey = String(process.env.PI_VALIDATION_KEY || '').trim();
  if (!envKey) return next(); // 설정이 없으면 정적 파일로
  res.set('Content-Type', 'text/plain; charset=utf-8');
  res.set('Cache-Control', 'no-cache');
  res.send(envKey);
});

/* ───────────────────────── 정적 파일/업로드 서빙 ───────────────────────── */
app.use('/uploads', express.static(UPLOAD_DIR, {
  maxAge: '7d',
  fallthrough: false,
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // 업로드된 SVG 등을 직접 열어도 스크립트가 실행되지 않도록 방어
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox");
  },
}));
/* ── 정적 자산 gzip 압축 서빙 — 모바일에서 30개 언어 번들(~1MB)을 가볍게 내려받도록 ── */
const zlib = require('zlib');
const GZIP_ASSETS = {
  '/i18n.js': 'application/javascript; charset=utf-8',
  '/app.js': 'application/javascript; charset=utf-8',
  '/styles.css': 'text/css; charset=utf-8',
  '/index.html': 'text/html; charset=utf-8',
};
const gzipCache = new Map(); // path → { mtimeMs, buf }
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const type = GZIP_ASSETS[req.path];
  if (!type) return next();
  if (!/\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) return next();
  try {
    const file = path.join(PUBLIC_DIR, req.path);
    const st = fs.statSync(file);
    let hit = gzipCache.get(req.path);
    if (!hit || hit.mtimeMs !== st.mtimeMs) {
      hit = { mtimeMs: st.mtimeMs, buf: zlib.gzipSync(fs.readFileSync(file), { level: 6 }) };
      gzipCache.set(req.path, hit);
    }
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Content-Length', hit.buf.length);
    if (req.method === 'HEAD') return res.end();
    return res.end(hit.buf);
  } catch (e) {
    return next();
  }
});
app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

app.use('/api', (req, res) => res.status(404).json({ ok: false, error: '없는 API 경로입니다.' }));

app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

/* ───────────────────────── 오류 처리 ───────────────────────── */
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? `파일이 너무 큽니다. 최대 ${MAX_UPLOAD_MB}MB 까지 올릴 수 있습니다.`
      : `업로드 오류: ${err.message}`;
    return res.status(413).json({ ok: false, error: message, code: err.code });
  }
  const status = err.status || 500;
  if (status >= 500 && !err.code) console.error('[api]', err);
  res.status(status).json({
    ok: false,
    error: err.expose === false ? '서버 오류가 발생했습니다.' : (err.message || '서버 오류가 발생했습니다.'),
    code: err.code || 'error',
  });
});

/* ───────────────────────── 기동 ───────────────────────── */
async function start() {
  await loadDb();
  await fsp.mkdir(UPLOAD_DIR, { recursive: true });
  const server = app.listen(PORT, HOST, () => {
    console.log(`🌿 Pi Family Memorial : http://localhost:${PORT}`);
    console.log(`   · 데이터: ${DB_FILE}`);
    console.log(`   · Pi sandbox: ${PI_SANDBOX ? 'ON (Testnet/Test-Pi)' : 'OFF (Mainnet)'}`);
    console.log(`   · PI_API_KEY: ${PI_API_KEY ? '설정됨' : '없음 → 데모 모드로 동작'}`);
  });
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  return server;
}

if (require.main === module) start();

module.exports = { app, start, loadDb };
