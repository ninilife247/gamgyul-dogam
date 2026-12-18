#!/usr/bin/env node
/*
 * 귤도감 로그인 테스트 서버 (내 컴퓨터 전용)
 *
 *   node tools/gyul-server.cjs        → http://localhost:5175
 *
 * 하는 일
 *  - 귤도감 화면(정적 파일)과 가입·로그인·기록 API를 같은 주소에서 내보내요.
 *  - 가입은 아이디와 비밀번호만 받아요. 비밀번호는 scrypt(무작위 salt)로 되돌릴 수 없게 바꿔서 저장해요.
 *  - 기록은 server-data/records/<사용자 id>.json 에 사람마다 따로 저장해요. 다른 사람 기록은 읽거나 지울 수 없어요.
 *  - 로그인 상태(세션)는 서버 메모리에만 있어서, 서버를 껐다 켜면 다시 로그인해야 해요. 기록 파일은 그대로 남아요.
 *
 *  - 가입자는 '일반(user)'과 '관리자(admin)'로 나뉘어요. 가입 화면으로는 일반만 만들 수 있고,
 *    관리자는 내 컴퓨터에서 node tools/gyul-admin.cjs 로만 지정해요.
 *  - 관리자 화면(admin.html, scripts/admin.js)과 /api/admin/* 는 요청마다 서버가 가입자 파일을 다시 읽어
 *    관리자인지 확인해요. 서비스 데이터 수정은 '미리 보기 → 확인' 두 단계를 거쳐야만 저장돼요.
 *
 * 데이터 폴더 server-data/ 는 .gitignore 에 있어서 GitHub에 올라가지 않아요.
 * 데이터 구조와 API는 docs/기능_로그인기록.md, docs/기능_관리자.md 를 보세요.
 *
 * 바꿀 수 있는 값(환경 변수): PORT(기본 5175), GYUL_DATA_DIR(기본 ./server-data)
 * 외부 패키지 없이 Node 기본 모듈만 써요. 인터넷에 공개하는 서버가 아니에요(HTTPS 없음).
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const PORT = +process.env.PORT || 5175;
const DATA = path.resolve(process.env.GYUL_DATA_DIR || path.join(ROOT, 'server-data'));
const USERS = path.join(DATA, 'users.json');
const RECS = path.join(DATA, 'records');
const SERVICE = path.join(DATA, 'service-data.json'); // 관리자가 고친 서비스 데이터
const ADMIN_LOG = path.join(DATA, 'admin-log.json');  // 관리자가 한 일 (비밀번호·기록 내용은 남기지 않아요)
const SESSION_DAYS = 7;
const MAX_BODY = 32 * 1024;
const MAX_RECORDS = 500;
const SCRYPT = {N: 16384, r: 8, p: 1, len: 64};

fs.mkdirSync(RECS, {recursive: true});

/* ── 파일 읽고 쓰기 (임시 파일에 쓴 뒤 바꿔 끼워서 중간에 꺼져도 파일이 깨지지 않게) ── */
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}
function writeJSON(file, obj) {
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}
const loadUsers = () => readJSON(USERS, {version: 1, users: []});
const recFile = uid => path.join(RECS, uid + '.json');
const loadRecs = uid => readJSON(recFile(uid), {version: 1, userId: uid, records: []});

/* ── 비밀번호: scrypt 해시 (원래 비밀번호는 어디에도 저장하지 않아요) ── */
function scrypt(pw, salt) {
  return new Promise((ok, no) => crypto.scrypt(pw, salt, SCRYPT.len, {N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p}, (e, k) => e ? no(e) : ok(k)));
}
async function hashPw(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt);
  return {algo: 'scrypt', N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, salt: salt.toString('base64'), hash: key.toString('base64')};
}
async function checkPw(pw, rec) {
  const key = await scrypt(pw, Buffer.from(rec.salt, 'base64'));
  const want = Buffer.from(rec.hash, 'base64');
  return key.length === want.length && crypto.timingSafeEqual(key, want);
}
// 없는 아이디로 로그인할 때도 같은 시간이 걸리게 쓰는 가짜 해시
let DUMMY = null;
hashPw('dummy-password-for-timing').then(h => { DUMMY = h; });

/* ── 세션: 메모리에만 (서버를 다시 켜면 모두 로그아웃) ── */
const sessions = new Map(); // token → {uid, exp}
function newSession(uid) {
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(token, {uid, exp: Date.now() + SESSION_DAYS * 864e5});
  return token;
}
function cookieOf(req) {
  const m = /(?:^|;\s*)gyul_sid=([A-Za-z0-9_-]{20,})/.exec(req.headers.cookie || '');
  return m ? m[1] : '';
}
function who(req) {
  const t = cookieOf(req), s = t && sessions.get(t);
  if (!s) return null;
  if (s.exp < Date.now()) { sessions.delete(t); return null; }
  // 요청마다 가입자 파일을 다시 읽어요. 관리자에서 빠지면 다음 요청부터 바로 막혀요.
  const u = loadUsers().users.find(x => x.id === s.uid);
  return u ? {id: u.id, username: u.username, role: roleOf(u), token: t} : null;
}
const roleOf = u => u && u.role === 'admin' ? 'admin' : 'user';
const setCookie = t => 'gyul_sid=' + t + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + SESSION_DAYS * 86400;
const clearCookie = 'gyul_sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0';

/* ── 로그인 실패가 계속되면 잠깐 막기 (아이디마다 5번 → 1분) ── */
const fails = new Map();
function locked(name) { const f = fails.get(name); return f && f.until > Date.now(); }
function failed(name) {
  const f = fails.get(name) || {n: 0, until: 0};
  f.n++; if (f.n >= 5) { f.until = Date.now() + 60e3; f.n = 0; }
  fails.set(name, f);
}

/* ── 입력 검사 ── */
const ID_RE = /^[a-z0-9_]{4,20}$/;
const KEY_RE = /^[A-Za-z0-9_-]{1,40}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const key = v => typeof v === 'string' && KEY_RE.test(v);
const date = v => typeof v === 'string' && DATE_RE.test(v) && !isNaN(Date.parse(v));
const oneOf = (v, list) => list.includes(v);

/* 기록 종류별로 받을 항목만 골라 담아요. 목록에 없는 항목(이름·연락처 등)은 버려요. */
const TYPES = {
  taste(d) { // 맛 기록: 품종 하나에 하나
    if (!key(d.varietyId) || !int(d.stars, 0, 5)) return null;
    return {varietyId: d.varietyId, stars: d.stars, tried: d.tried === true, memo: str(d.memo, 200)};
  },
  buy(d) { // 구매 기록
    if (!key(d.ref) || !key(d.varietyId) || !date(d.date) || !int(d.price, 1, 100000000) || !num(d.kg, 0, 1000)) return null;
    return {ref: d.ref, varietyId: d.varietyId, varietyName: str(d.varietyName, 60), date: d.date, price: d.price, kg: d.kg, shop: str(d.shop, 40), memo: str(d.memo, 200)};
  },
  custom(d) { // 직접 추가한 품종
    const m = d.months;
    if (!key(d.ref) || !str(d.name, 30) || !Array.isArray(m) || m.length !== 2 || !int(m[0], 1, 12) || !int(m[1], 1, 12)) return null;
    return {ref: d.ref, name: str(d.name, 30), months: [m[0], m[1]]};
  },
  quiz(d) { // 추천 기록 (퀴즈)
    const P = d.purposes, K = d.picks;
    // 고른 맛: 여러 개(tastes). 예전 기록의 taste 한 개도 받아요. '잘 모르겠어요(any)'는 혼자만.
    const T = Array.isArray(d.tastes) ? d.tastes : typeof d.taste === 'string' ? [d.taste] : [];
    if (!int(d.month, 1, 12) || !T.length || T.length > 3 || !T.every(t => oneOf(t, ['sweet', 'sour', 'aroma', 'any'])) || (T.includes('any') && T.length > 1)) return null;
    if (!Array.isArray(P) || !P.length || P.length > 3 || !P.every(p => oneOf(p, ['me', 'gift', 'easy']))) return null;
    if (!Array.isArray(K) || !K.length || K.length > 6 || !K.every(key)) return null;
    return {month: d.month, tastes: [...new Set(T)], purposes: [...new Set(P)], picks: K};
  },
  trip(d) { // 장보기 계획
    const D = d.days;
    if (!date(d.start) || !int(d.nights, 0, 6) || !oneOf(d.stay, ['jeju', 'sgp', 'east', 'west', 'all']) || !oneOf(d.when, ['during', 'last', 'any'])) return null;
    if (!Array.isArray(D) || !D.length || D.length > 7) return null;
    const days = [];
    for (const x of D) {
      if (!x || !date(x.date) || !Array.isArray(x.markets) || x.markets.length > 25 || !x.markets.every(key)) return null;
      days.push({date: x.date, markets: x.markets});
    }
    return {start: d.start, nights: d.nights, stay: d.stay, when: d.when, days};
  },
  fav(d) { // 찜
    const t = str(d.targetId, 40);
    if (!oneOf(d.kind, ['variety', 'market', 'farm']) || !t) return null;
    return {kind: d.kind, targetId: t, name: str(d.name, 40)};
  }
};
function cleanRecord(body) {
  if (!body || typeof body !== 'object' || !TYPES[body.type] || !body.data || typeof body.data !== 'object') return null;
  const data = TYPES[body.type](body.data);
  return data ? {type: body.type, data} : null;
}

/* ── 응답 도우미 ── */
function send(res, code, obj, extra) {
  const body = JSON.stringify(obj);
  res.writeHead(code, Object.assign({'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}, extra || {}));
  res.end(body);
}
const MSG = {
  bad: '보낸 내용이 올바르지 않아요.',
  login: '아이디 또는 비밀번호가 맞지 않아요.',
  need: '로그인이 필요해요.',
  none: '그 기록을 찾을 수 없어요.'
};
function readBody(req) {
  return new Promise((ok, no) => {
    let size = 0; const parts = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) { no(new Error('too big')); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { ok(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch (e) { no(e); } });
    req.on('error', no);
  });
}

/* ── API ── */
async function api(req, res, url) {
  const p = url.pathname, method = req.method;
  // 다른 사이트에서 몰래 보내는 요청을 막으려고, 바꾸는 요청에는 JSON과 X-Gyul 머리말을 요구해요.
  if (method !== 'GET') {
    if (!/^application\/json/.test(req.headers['content-type'] || '') || req.headers['x-gyul'] !== '1') return send(res, 400, {ok: false, error: MSG.bad});
  }
  let body = {};
  if (method === 'POST' || method === 'PUT') {
    try { body = await readBody(req); } catch (e) { return send(res, 400, {ok: false, error: MSG.bad}); }
  }

  if (p === '/api/health' && method === 'GET') return send(res, 200, {ok: true, service: 'gyul-login-test'});

  if (p === '/api/signup' && method === 'POST') {
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!ID_RE.test(username)) return send(res, 400, {ok: false, error: '아이디는 영어 소문자·숫자·밑줄(_)로 4~20자예요.'});
    if (password.length < 8 || password.length > 64) return send(res, 400, {ok: false, error: '비밀번호는 8~64자예요.'});
    if (password.toLowerCase().includes(username)) return send(res, 400, {ok: false, error: '비밀번호에 아이디를 넣지 말아 주세요.'});
    const pw = await hashPw(password);
    const db = loadUsers(); // 해시를 만든 뒤 다시 읽어서 같은 아이디가 동시에 가입되지 않게 해요
    if (db.users.some(u => u.username === username)) return send(res, 409, {ok: false, error: '이미 있는 아이디예요.'});
    // 구분은 언제나 '일반'이에요. 보낸 내용에 role 이 있어도 쓰지 않아요.
    const user = {id: 'u_' + crypto.randomBytes(8).toString('hex'), username, role: 'user', pw, createdAt: new Date().toISOString()};
    db.users.push(user); writeJSON(USERS, db);
    writeJSON(recFile(user.id), {version: 1, userId: user.id, records: []});
    return send(res, 201, {ok: true, user: {username, role: 'user'}}, {'Set-Cookie': setCookie(newSession(user.id))});
  }

  if (p === '/api/login' && method === 'POST') {
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (locked(username)) return send(res, 429, {ok: false, error: '로그인을 여러 번 틀렸어요. 1분 뒤에 다시 해 주세요.'});
    const u = loadUsers().users.find(x => x.username === username);
    const good = u ? await checkPw(password, u.pw) : (DUMMY && await checkPw(password, DUMMY), false);
    if (!good) { failed(username); return send(res, 401, {ok: false, error: MSG.login}); }
    fails.delete(username);
    const db = loadUsers(), mine = db.users.find(x => x.id === u.id);
    if (mine) { mine.lastLoginAt = new Date().toISOString(); writeJSON(USERS, db); }
    return send(res, 200, {ok: true, user: {username: u.username, role: roleOf(u)}}, {'Set-Cookie': setCookie(newSession(u.id))});
  }

  if (p === '/api/logout' && method === 'POST') {
    const t = cookieOf(req); if (t) sessions.delete(t);
    return send(res, 200, {ok: true}, {'Set-Cookie': clearCookie});
  }

  const me = who(req);
  // 로그인 안 한 상태도 오류가 아니라서 200으로 user:null 을 보내요
  if (p === '/api/me' && method === 'GET') return send(res, 200, {ok: true, user: me ? {username: me.username, role: me.role} : null});
  if (p === '/api/admin' || p.startsWith('/api/admin/')) return admin(req, res, p, method, body, me);
  if (!p.startsWith('/api/records')) return send(res, 404, {ok: false, error: '없는 주소예요.'});
  if (!me) return send(res, 401, {ok: false, error: MSG.need});

  // 아래부터는 로그인한 사람 자기 파일만 읽고 써요. 파일 이름은 아이디가 아니라 서버가 만든 사용자 id예요.
  const db = loadRecs(me.id);
  const m = /^\/api\/records(?:\/([A-Za-z0-9_-]{1,40}))?$/.exec(p);
  if (!m) return send(res, 404, {ok: false, error: '없는 주소예요.'});
  const id = m[1];

  if (!id && method === 'GET') return send(res, 200, {ok: true, records: db.records});
  if (!id && method === 'POST') {
    const r = cleanRecord(body);
    if (!r) return send(res, 400, {ok: false, error: MSG.bad});
    if (db.records.length >= MAX_RECORDS) return send(res, 400, {ok: false, error: '기록은 ' + MAX_RECORDS + '개까지 저장할 수 있어요.'});
    const now = new Date().toISOString();
    const rec = {id: 'r_' + crypto.randomBytes(8).toString('hex'), type: r.type, createdAt: now, updatedAt: now, data: r.data};
    db.records.push(rec); writeJSON(recFile(me.id), db);
    return send(res, 201, {ok: true, record: rec});
  }
  const i = id ? db.records.findIndex(r => r.id === id) : -1;
  if (id && i < 0) return send(res, 404, {ok: false, error: MSG.none}); // 다른 사람 기록 id도 "없음"으로 답해요
  if (id && method === 'GET') return send(res, 200, {ok: true, record: db.records[i]});
  if (id && method === 'PUT') {
    const r = cleanRecord(body);
    if (!r || r.type !== db.records[i].type) return send(res, 400, {ok: false, error: MSG.bad});
    db.records[i] = Object.assign({}, db.records[i], {data: r.data, updatedAt: new Date().toISOString()});
    writeJSON(recFile(me.id), db);
    return send(res, 200, {ok: true, record: db.records[i]});
  }
  if (id && method === 'DELETE') {
    db.records.splice(i, 1); writeJSON(recFile(me.id), db);
    return send(res, 200, {ok: true});
  }
  return send(res, 405, {ok: false, error: '할 수 없는 요청이에요.'});
}

/* ── 관리자 ─────────────────────────────────────────────────────────────
 * 모든 /api/admin/* 요청은 admin() 첫 줄에서 로그인·관리자 여부를 다시 확인해요.
 * 관리자에게 보내는 가입자 정보는 publicUser() 가 고른 항목뿐이에요(비밀번호 해시·salt·세션 없음).
 */
const ADMIN_MSG = {need: MSG.need, deny: '관리자만 쓸 수 있어요.'};
function publicUser(u, recs) {
  const by = {};
  for (const r of recs) by[r.type] = (by[r.type] || 0) + 1;
  return {id: u.id, username: u.username, role: roleOf(u), createdAt: u.createdAt || '', lastLoginAt: u.lastLoginAt || '', recordCount: recs.length, byType: by};
}
// 회원별 기록: 자유롭게 적는 메모는 관리자에게 보내지 않아요("메모 있음"만 알려 줘요).
function adminRecord(r) {
  const data = Object.assign({}, r.data);
  if ('memo' in data) { data.hasMemo = !!data.memo; delete data.memo; }
  return {id: r.id, type: r.type, createdAt: r.createdAt, updatedAt: r.updatedAt, data};
}

/* 품종 이름: index.html 의 품종 데이터에서 id·이름만 읽어요(통계·기록 요약에 이름을 붙이려고). */
let VNAMES = null;
function varietyNames() {
  if (VNAMES) return VNAMES;
  VNAMES = {};
  try {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    for (const m of html.matchAll(/\{id:'([a-z0-9]+)'[^{}]*?\bn:'([^']+)'/g)) VNAMES[m[1]] = m[2].split(' (')[0];
  } catch (e) { /* 이름이 없으면 id 로 보여 줘요 */ }
  return VNAMES;
}

/* ── 서비스 데이터: 체험 농장(data/farms.js), 시장(data/trip-markets.js) ──
 * 원래 파일은 건드리지 않고, 관리자가 고친 결과를 server-data/service-data.json 에 저장해요.
 * 이 서버로 볼 때는 원래 파일 끝에 고친 목록을 덧붙여 내보내서 화면에 바로 반영돼요.
 * (GitHub Pages 공개 사이트에는 반영되지 않아요.)
 */
const fileCache = new Map(); // 파일이 바뀌었을 때만 다시 읽어요
function loadDataFile(file, global) {
  const fp = path.join(ROOT, file), mt = fs.statSync(fp).mtimeMs, c = fileCache.get(fp);
  if (c && c.mt === mt) return c.val;
  const ctx = {window: {}};
  vm.runInNewContext(fs.readFileSync(fp, 'utf8'), ctx, {timeout: 1000});
  fileCache.set(fp, {mt, val: ctx.window[global]});
  return ctx.window[global];
}
const TRIP0 = () => loadDataFile('data/trip-markets.js', 'GYUL_TRIP');
const AREA_OPTS = () => { const A = TRIP0().AREAS; return Object.keys(A).map(k => [k, A[k].label]); };
const KINDS = {
  farm: {
    label: '체험 농장', file: 'data/farms.js', global: 'GYUL_FARMS', list: 'FARMS', nameField: 'name',
    fields: () => [
      {k: 'name', label: '이름', t: 'text', max: 60, req: true},
      {k: 'addr', label: '주소 (시·읍·면·동)', t: 'text', max: 60, req: true},
      {k: 'area', label: '지역', t: 'select', opts: AREA_OPTS(), req: true},
      {k: 'fruits', label: '체험·재배 귤', t: 'text', max: 120},
      {k: 'season', label: '체험 시기 (페이지에 적힌 문장)', t: 'text', max: 60, empty: null},
      {k: 'months', label: '체험 달 범위 (예: 11, 1 · 모르면 비워 두기)', t: 'months'},
      {k: 'kids', label: '아이와 함께 (페이지에 있을 때만)', t: 'bool'},
      {k: 'house', label: '하우스 체험 (페이지에 있을 때만)', t: 'bool'},
      {k: 'check', label: '확인 필요 메모', t: 'text', max: 200},
      {k: 'src', label: '출처 주소 (https)', t: 'url', req: true}
    ]
  },
  market: {
    label: '시장 (장보기 계획)', file: 'data/trip-markets.js', global: 'GYUL_TRIP', list: 'MARKETS', nameField: 'name',
    fields: () => [
      {k: 'name', label: '이름', t: 'text', max: 40, req: true},
      {k: 'official', label: '공식 이름 (줄마다 하나)', t: 'list', max: 40},
      {k: 'area', label: '지역', t: 'select', opts: AREA_OPTS(), req: true},
      {k: 'addr', label: '주소', t: 'text', max: 80, req: true},
      {k: 'opened', label: '개설 연도', t: 'int', lo: 1900, hi: 2100},
      {k: 'areaM2', label: '부지 면적 (㎡)', t: 'int', lo: 0, hi: 1000000},
      {k: 'type', label: '종류', t: 'select', opts: [['daily', '매일 시장'], ['oil', '오일장']], req: true},
      {k: 'days', label: '장날 끝자리 (오일장만, 예: 4, 9 · 10일 장은 0)', t: 'days'},
      {k: 'near', label: '공항 가까운 쪽', t: 'select', opts: [['', '아니요'], ['airport', '예']]},
      {k: 'size', label: '크기', t: 'select', opts: [['big', '큰 시장'], ['mid', '중간 시장'], ['small', '작은 시장']], req: true},
      {k: 'priority', label: '보여 주는 순서 (1 먼저 ~ 3 나중)', t: 'int', lo: 1, hi: 3, req: true},
      {k: 'check', label: '확인 필요 (줄마다 하나)', t: 'list', max: 200},
      {k: 'tags', label: '태그 (줄마다 하나)', t: 'list', max: 30},
      {k: 'note', label: '메모', t: 'text', max: 200, empty: undefined},
      {k: 'noteSource', label: '메모 출처 주소 (https)', t: 'url', empty: undefined}
    ],
    after(item) { // 매일 시장은 장날이 없고, 오일장은 장날이 있어야 해요. region 은 지역에서 정해요.
      if (item.type === 'daily') item.days = [];
      else if (!item.days.length) return '오일장은 장날 끝자리를 적어 주세요.';
      item.region = TRIP0().AREAS[item.area].region;
      return '';
    }
  }
};
const ITEM_ID = /^[a-z0-9][a-z0-9-]{1,39}$/;
const URL_RE = /^https:\/\/[^\s"'<>]{4,300}$/;
function baseItems(kind) { const K = KINDS[kind], g = loadDataFile(K.file, K.global); return JSON.parse(JSON.stringify(g[K.list])); }
const loadService = () => readJSON(SERVICE, {version: 1});
function itemsOf(kind) { const s = loadService(); return s[kind] && Array.isArray(s[kind].items) ? s[kind].items : baseItems(kind); }

// 입력 칸 값(글자)을 데이터 값으로 바꾸고 검사해요. 틀리면 {error}.
function parseField(f, v) {
  const s = typeof v === 'string' ? v.replace(/\r/g, '').trim() : '';
  const fail = msg => ({error: f.label + ': ' + msg});
  switch (f.t) {
    case 'text': {
      const x = str(s, f.max);
      if (f.req && !x) return fail('비워 둘 수 없어요.');
      if (s.length > f.max) return fail(f.max + '자까지예요.');
      return {v: x || ('empty' in f ? f.empty : '')};
    }
    case 'url':
      if (!s) return f.req ? fail('출처 주소가 필요해요. 없는 내용을 지어내지 않으려고 출처를 꼭 받아요.') : {v: 'empty' in f ? f.empty : ''};
      return URL_RE.test(s) ? {v: s} : fail('https:// 로 시작하는 주소만 넣을 수 있어요.');
    case 'select': {
      const ok = f.opts.some(o => o[0] === s);
      if (!ok) return fail('목록에서 골라 주세요.');
      return {v: s};
    }
    case 'bool': return {v: v === true ? true : null};
    case 'int':
      if (!s) return f.req ? fail('숫자를 넣어 주세요.') : {v: null};
      if (!/^\d+$/.test(s) || +s < f.lo || +s > f.hi) return fail(f.lo + '~' + f.hi + ' 사이 숫자예요.');
      return {v: +s};
    case 'months': {
      if (!s) return {v: null};
      const m = /^(\d{1,2})\s*[,~\-]\s*(\d{1,2})$/.exec(s);
      if (!m || +m[1] < 1 || +m[1] > 12 || +m[2] < 1 || +m[2] > 12) return fail('"11, 1"처럼 시작 달과 끝 달을 적어 주세요.');
      return {v: [+m[1], +m[2]]};
    }
    case 'days': {
      if (!s) return {v: []};
      const parts = s.split(/[\s,·]+/).filter(Boolean);
      if (!parts.every(x => /^\d$/.test(x))) return fail('0~9 숫자를 쉼표로 적어 주세요.');
      return {v: [...new Set(parts.map(Number))].sort((a, b) => a - b)};
    }
    case 'list': {
      const L = s.split('\n').map(x => str(x, 400)).filter(Boolean);
      if (L.length > 12) return fail('12개까지예요.');
      if (L.some(x => x.length > f.max)) return fail('한 줄에 ' + f.max + '자까지예요.');
      return {v: L};
    }
  }
  return fail('알 수 없는 칸이에요.');
}
function buildItem(kind, input, old) {
  const K = KINDS[kind], item = old ? JSON.parse(JSON.stringify(old)) : {};
  if (!input || typeof input !== 'object') return {error: MSG.bad};
  for (const f of K.fields()) {
    const r = parseField(f, input[f.k]);
    if (r.error) return r;
    if (r.v === undefined) delete item[f.k]; else item[f.k] = r.v;
  }
  if (K.after) { const e = K.after(item); if (e) return {error: e}; }
  return {item};
}
const show = v => v === null || v === undefined || v === '' ? '(비어 있음)' : Array.isArray(v) ? (v.length ? v.join(', ') : '(비어 있음)') : v === true ? '예' : String(v);
function diffItems(kind, before, after) {
  const out = [];
  const fields = [{k: 'id', label: '아이디'}].concat(KINDS[kind].fields(), kind === 'market' ? [{k: 'region', label: '시 구분 (지역에서 자동)'}] : []);
  for (const f of fields) {
    const a = before ? before[f.k] : undefined, b = after ? after[f.k] : undefined;
    if (JSON.stringify(a === undefined ? null : a) !== JSON.stringify(b === undefined ? null : b)) out.push({field: f.k, label: f.label, before: before ? show(a) : '', after: after ? show(b) : ''});
  }
  return out;
}
// 이 항목을 가리키는 회원 기록(찜·장보기 계획) 수 — 지우거나 바꿀 때 알려 주려고 세요(누구인지는 안 보여 줘요).
function refCount(kind, id) {
  let records = 0; const people = new Set();
  for (const u of loadUsers().users) {
    for (const r of loadRecs(u.id).records) {
      const hit = (r.type === 'fav' && r.data.kind === kind && r.data.targetId === id) ||
        (kind === 'market' && r.type === 'trip' && r.data.days.some(d => d.markets.includes(id)));
      if (hit) { records++; people.add(u.id); }
    }
  }
  return {records, people: people.size};
}

/* 확인 단계: 미리 보기에서 받은 확인 번호(5분, 한 번만)를 보내야만 저장돼요. */
const pending = new Map(); // token → {uid, kind, action, id, before, after, exp}
const sig = o => crypto.createHash('sha256').update(JSON.stringify(o === undefined ? null : o)).digest('hex');
function cleanPending() { const now = Date.now(); for (const [t, p] of pending) if (p.exp < now) pending.delete(t); }
function adminLog(me, entry) {
  const log = readJSON(ADMIN_LOG, {version: 1, entries: []});
  log.entries.push(Object.assign({at: new Date().toISOString(), by: me.username}, entry));
  if (log.entries.length > 2000) log.entries = log.entries.slice(-2000);
  writeJSON(ADMIN_LOG, log);
}

function stats() {
  const users = loadUsers().users, V = varietyNames(), all = [];
  const out = {users: {total: users.length, admin: 0, user: 0, joined7d: 0, active7d: 0}, records: {total: 0, byType: {}}};
  const week = Date.now() - 7 * 864e5;
  for (const u of users) {
    out.users[roleOf(u)]++;
    if (Date.parse(u.createdAt) > week) out.users.joined7d++;
    if (Date.parse(u.lastLoginAt) > week) out.users.active7d++;
    for (const r of loadRecs(u.id).records) all.push({uid: u.id, r});
  }
  out.records.total = all.length;
  for (const {r} of all) out.records.byType[r.type] = (out.records.byType[r.type] || 0) + 1;
  const tally = (pick) => { const m = new Map(); for (const x of all) for (const [k, name] of pick(x.r) || []) { const e = m.get(k) || {key: k, name, count: 0, people: new Set()}; e.count++; e.people.add(x.uid); m.set(k, e); } return [...m.values()].map(e => ({key: e.key, name: e.name, count: e.count, people: e.people.size})).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 10); };
  const farmN = Object.fromEntries(itemsOf('farm').map(f => [f.id, f.name])), mkN = Object.fromEntries(itemsOf('market').map(m => [m.id, m.name]));
  out.favVariety = tally(r => r.type === 'fav' && r.data.kind === 'variety' ? [[r.data.targetId, V[r.data.targetId] || r.data.name || r.data.targetId]] : null);
  out.favMarket = tally(r => r.type === 'fav' && r.data.kind === 'market' ? [[r.data.targetId, mkN[r.data.targetId] || r.data.name || r.data.targetId]] : null);
  out.favFarm = tally(r => r.type === 'fav' && r.data.kind === 'farm' ? [[r.data.targetId, farmN[r.data.targetId] || r.data.name || r.data.targetId]] : null);
  out.quizPicks = tally(r => r.type === 'quiz' ? r.data.picks.map(id => [id, V[id] || id]) : null);
  out.tripStays = tally(r => r.type === 'trip' ? [[r.data.stay, (TRIP0().STAYS[r.data.stay] || {}).label || r.data.stay]] : null);
  // 맛 별점 평균 (별점을 남긴 것만)
  const st = new Map();
  for (const {uid, r} of all) if (r.type === 'taste' && r.data.stars > 0) { const e = st.get(r.data.varietyId) || {key: r.data.varietyId, name: V[r.data.varietyId] || r.data.varietyId, sum: 0, count: 0, people: new Set()}; e.sum += r.data.stars; e.count++; e.people.add(uid); st.set(e.key, e); }
  out.stars = [...st.values()].map(e => ({key: e.key, name: e.name, avg: Math.round(e.sum / e.count * 10) / 10, count: e.count, people: e.people.size})).sort((a, b) => b.count - a.count).slice(0, 10);
  // 구매: 달마다 건수, 품종별 kg당 평균 가격 (사용자가 적은 값)
  const bm = {}, bp = new Map();
  for (const {uid, r} of all) if (r.type === 'buy') {
    const mo = +r.data.date.slice(5, 7); bm[mo] = (bm[mo] || 0) + 1;
    if (r.data.kg > 0) { const k = r.data.varietyId, e = bp.get(k) || {key: k, name: V[k] || (r.data.varietyName || k).split(' (')[0], sum: 0, count: 0, people: new Set()}; e.sum += r.data.price / r.data.kg; e.count++; e.people.add(uid); bp.set(k, e); }
  }
  out.buyByMonth = bm;
  out.buyPrice = [...bp.values()].map(e => ({key: e.key, name: e.name, perKg: Math.round(e.sum / e.count), count: e.count, people: e.people.size})).sort((a, b) => b.count - a.count).slice(0, 10);
  return out;
}

async function admin(req, res, p, method, body, me) {
  // ① 로그인 ② 관리자 — 모든 관리자 요청이 여기를 먼저 지나가요.
  if (!me) return send(res, 401, {ok: false, error: ADMIN_MSG.need});
  if (me.role !== 'admin') return send(res, 403, {ok: false, error: ADMIN_MSG.deny});

  if (p === '/api/admin/me' && method === 'GET') return send(res, 200, {ok: true, user: {username: me.username, role: me.role}});

  if (p === '/api/admin/users' && method === 'GET') {
    const users = loadUsers().users.map(u => publicUser(u, loadRecs(u.id).records));
    return send(res, 200, {ok: true, users});
  }
  let m = /^\/api\/admin\/users\/(u_[a-f0-9]{16})\/records$/.exec(p);
  if (m && method === 'GET') {
    const u = loadUsers().users.find(x => x.id === m[1]);
    if (!u) return send(res, 404, {ok: false, error: '그 회원을 찾을 수 없어요.'});
    const recs = loadRecs(u.id).records;
    return send(res, 200, {ok: true, user: publicUser(u, recs), records: recs.map(adminRecord), names: varietyNames()});
  }
  if (p === '/api/admin/stats' && method === 'GET') return send(res, 200, {ok: true, stats: stats()});

  m = /^\/api\/admin\/data\/(farm|market)(?:\/(preview|commit))?$/.exec(p);
  if (!m) return send(res, 404, {ok: false, error: '없는 주소예요.'});
  const kind = m[1], K = KINDS[kind], step = m[2];
  if (!step && method === 'GET') {
    const s = loadService();
    return send(res, 200, {ok: true, kind, label: K.label, file: K.file, fields: K.fields(), items: itemsOf(kind), edited: !!s[kind], updatedAt: s[kind] ? s[kind].updatedAt : '', updatedBy: s[kind] ? s[kind].by : ''});
  }
  if (step === 'preview' && method === 'POST') {
    const action = body.action, items = itemsOf(kind);
    let id = typeof body.id === 'string' ? body.id.trim() : '', before = null, after = null, error = '';
    if (action === 'add') {
      if (!ITEM_ID.test(id)) error = '아이디는 영어 소문자·숫자·붙임표(-)로 2~40자예요.';
      else if (items.some(x => x.id === id)) error = '이미 있는 아이디예요.';
      else { const r = buildItem(kind, body.item, null); error = r.error || ''; if (!error) after = Object.assign({id}, r.item); }
    } else if (action === 'edit' || action === 'delete') {
      before = items.find(x => x.id === id) || null;
      if (!before) return send(res, 404, {ok: false, error: '그 항목을 찾을 수 없어요.'});
      if (action === 'edit') { const r = buildItem(kind, body.item, before); error = r.error || ''; if (!error) after = r.item; }
    } else if (action === 'reset') {
      if (!loadService()[kind]) error = '고친 적이 없어서 되돌릴 내용이 없어요.';
      id = '';
    } else error = MSG.bad;
    if (error) return send(res, 400, {ok: false, error});
    const changes = action === 'reset' ? [] : diffItems(kind, before, after);
    if (action === 'edit' && !changes.length) return send(res, 400, {ok: false, error: '바뀐 내용이 없어요.'});
    cleanPending();
    const token = crypto.randomBytes(24).toString('base64url');
    pending.set(token, {uid: me.id, kind, action, id, base: sig(action === 'reset' ? loadService()[kind] : before), after, exp: Date.now() + 5 * 60e3});
    return send(res, 200, {ok: true, token, action, kind, id, changes, refs: id ? refCount(kind, id) : null,
      resetInfo: action === 'reset' ? {now: items.length, original: baseItems(kind).length} : null});
  }
  if (step === 'commit' && method === 'POST') {
    cleanPending();
    const t = typeof body.token === 'string' ? body.token : '', pd = pending.get(t);
    // 확인 번호 없이 바로 바꾸려는 요청, 다른 관리자의 확인 번호, 시간이 지난 확인 번호는 모두 막아요.
    if (!pd || pd.uid !== me.id || pd.kind !== kind) return send(res, 400, {ok: false, error: '확인 단계를 거치지 않았거나 시간이 지났어요. 다시 미리 보기를 해 주세요.'});
    pending.delete(t); // 한 번만 써요
    const s = loadService(), items = itemsOf(kind);
    if (pd.action === 'reset') {
      if (sig(s[kind]) !== pd.base) return send(res, 409, {ok: false, error: '그사이 데이터가 바뀌었어요. 다시 미리 보기를 해 주세요.'});
      delete s[kind]; writeJSON(SERVICE, s);
      adminLog(me, {action: 'reset', kind});
      return send(res, 200, {ok: true, items: itemsOf(kind), edited: false});
    }
    const i = items.findIndex(x => x.id === pd.id);
    if (sig(i < 0 ? null : items[i]) !== pd.base) return send(res, 409, {ok: false, error: '그사이 데이터가 바뀌었어요. 다시 미리 보기를 해 주세요.'});
    const fields = pd.action === 'edit' ? diffItems(kind, items[i], pd.after).map(c => c.field) : [];
    if (pd.action === 'add') items.push(pd.after);
    else if (pd.action === 'edit') items[i] = pd.after;
    else items.splice(i, 1);
    s[kind] = {items, updatedAt: new Date().toISOString(), by: me.username};
    writeJSON(SERVICE, s);
    adminLog(me, {action: pd.action, kind, id: pd.id, fields});
    return send(res, 200, {ok: true, items, edited: true});
  }
  return send(res, 405, {ok: false, error: '할 수 없는 요청이에요.'});
}

/* ── 정적 파일 (server-data·tools·tests·숨김 폴더는 내보내지 않아요) ── */
const TYPES_MIME = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'};
const BLOCK = new Set(['server-data', 'tools', 'tests', 'survey', '일러스트원본', 'node_modules']);
const ADMIN_FILES = new Set(['/admin.html', '/scripts/admin.js']);
const SERVED_DATA = {'/data/farms.js': {kind: 'farm', global: 'GYUL_FARMS', list: 'FARMS'}, '/data/trip-markets.js': {kind: 'market', global: 'GYUL_TRIP', list: 'MARKETS'}};
const DENY_PAGE = loggedIn => '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>귤도감 | 관리자</title>'
  + '<link rel="stylesheet" href="styles/tokens.css"><link rel="stylesheet" href="styles/app.css"></head><body><div class="wrap"><div class="card admin-deny"><h2 class="h2">관리자만 볼 수 있어요</h2><p>'
  + (loggedIn ? '이 계정은 일반 계정이라 관리자 화면을 열 수 없어요.' : '관리자 계정으로 로그인해야 열 수 있어요.')
  + '</p><a class="go" href="./">귤도감으로 돌아가기</a></div></div></body></html>';
function stat(req, res, url) {
  let u; try { u = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); return res.end('400'); }
  if (u === '/') u = '/index.html';
  const segs = u.split('/').filter(Boolean);
  const fp = path.resolve(ROOT, '.' + u);
  if (!fp.startsWith(ROOT + path.sep) || segs.some(s => s.startsWith('.')) || BLOCK.has(segs[0]) || fp.startsWith(DATA)) { res.writeHead(404); return res.end('404'); }
  // 관리자 화면 파일도 서버가 관리자인지 확인한 뒤에만 내보내요. 주소를 직접 열어도 마찬가지예요.
  if (ADMIN_FILES.has(u)) {
    const me = who(req);
    if (!me || me.role !== 'admin') {
      res.writeHead(me ? 403 : 401, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'});
      return res.end(DENY_PAGE(!!me));
    }
  }
  fs.readFile(fp, (e, d) => {
    if (e) { res.writeHead(404); return res.end('404'); }
    const extra = SERVED_DATA[u];
    if (extra) { const s = loadService()[extra.kind]; if (s) d = Buffer.concat([d, Buffer.from('\n/* 관리자가 고친 목록 (server-data/service-data.json, ' + s.updatedAt + ') */\nwindow.' + extra.global + '.' + extra.list + ' = ' + JSON.stringify(s.items) + ';\n', 'utf8')]); }
    res.writeHead(200, {'Content-Type': TYPES_MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream', 'Cache-Control': ADMIN_FILES.has(u) || extra ? 'no-store' : 'no-cache', 'X-Content-Type-Options': 'nosniff'});
    res.end(d);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    api(req, res, url).catch(e => { console.error('[오류]', e && e.message); if (!res.headersSent) send(res, 500, {ok: false, error: '서버에서 문제가 생겼어요.'}); });
  } else if (req.method === 'GET' || req.method === 'HEAD') stat(req, res, url);
  else { res.writeHead(405); res.end('405'); }
});
server.listen(PORT, '127.0.0.1', () => {
  console.log('귤도감 로그인 테스트 서버: http://localhost:' + PORT + '  (데이터: ' + path.relative(ROOT, DATA) + ')');
});
