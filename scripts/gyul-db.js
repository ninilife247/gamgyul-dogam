/* 귤도감 ↔ Supabase 연결 (2026-12-18)
 *
 * 화면(index.html, scripts/admin.js)은 예전처럼 '/api/...' 요청을 보내고, 이 파일이 같은 모양의 답을 Supabase에서 받아 돌려줘요.
 * supabase-config.js 가 없거나 비어 있으면 꺼지고, 화면은 예전처럼 내 컴퓨터 테스트 서버(tools/gyul-server.cjs)로 요청해요.
 *
 * 지키는 것
 *  - 공개용 키(sb_publishable_…)만 써요. 비밀 키(sb_secret_…, service_role)가 들어오면 연결하지 않아요.
 *  - 누가 무엇을 읽고 고칠 수 있는지는 Supabase의 접근 규칙(RLS)과 관리자 함수가 정해요(supabase/schema.sql).
 *    이 파일의 검사는 화면에 알맞은 안내를 보여 주려는 것이고, 막는 일은 데이터베이스가 해요.
 *  - 아이디는 '<아이디>@users.gyuldogam.invalid' 형태의 가짜 메일 주소로 바꿔 Supabase Auth에 넣어요(진짜 메일은 받지 않아요).
 *    비밀번호는 Supabase Auth가 bcrypt 해시로만 저장해요.
 * 구조: docs/기능_Supabase.md
 */
'use strict';
(function () {
  const C = window.GYUL_SUPABASE || {};
  const lib = window.supabase;
  const url = typeof C.url === 'string' ? C.url.trim() : '';
  const key = typeof C.publishableKey === 'string' ? C.publishableKey.trim() : '';
  if (/^sb_secret_/.test(key) || /service_role/.test(key)) {
    console.error('[귤도감] 비밀 키는 화면에 넣으면 안 돼요. supabase-config.js 에는 공개용 키(sb_publishable_…)만 넣어 주세요.');
  }
  const on = !!(lib && lib.createClient && /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) && /^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key));
  const sb = on ? lib.createClient(url, key, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: false}}) : null;

  const ID_RE = /^[a-z0-9_]{4,20}$/;
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const TYPES = ['taste', 'buy', 'custom', 'quiz', 'trip', 'fav'];
  const MSG = {
    bad: '보낸 내용이 올바르지 않아요.',
    login: '아이디 또는 비밀번호가 맞지 않아요.',
    need: '로그인이 필요해요.',
    none: '그 기록을 찾을 수 없어요.',
    deny: '관리자만 쓸 수 있어요.',
    net: '귤도감 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'
  };
  const email = u => u + '@users.gyuldogam.invalid';
  const clone = v => JSON.parse(JSON.stringify(v));
  const R = (status, o) => Object.assign({ok: status < 400, status}, o || {});
  const recOut = r => ({id: r.id, type: r.type, createdAt: r.created_at, updatedAt: r.updated_at, data: r.data});

  // 데이터베이스 오류 → 화면 답
  function dbFail(error) {
    const code = error && error.code, m = (error && error.message) || '';
    if (code === '42501') return R(403, {error: MSG.deny});
    if (code === '40001') return R(409, {error: m || '그사이 데이터가 바뀌었어요. 새로고침한 뒤 다시 해 주세요.'});
    if (code === '22023' || code === '23514' || code === '22P02') return R(400, {error: /[가-힣]/.test(m) ? m : MSG.bad});
    if (code === 'PGRST301' || code === 'PGRST303') return R(401, {error: MSG.need});
    if (!code || /fetch|network/i.test(m)) return R(0, {error: MSG.net});
    return R(500, {error: '잠시 뒤에 다시 해 주세요.'});
  }

  // 서버에 닿지 못한 오류(일시 정지·인터넷 끊김)인지. 이때는 '비밀번호가 틀렸어요'가 아니라 연결 안내를 보여 줘요.
  const netErr = e => !!e && (!e.status || e.status >= 500 || e.name === 'AuthRetryableFetchError' || /fetch|network/i.test(e.message || ''));

  async function session() { const {data} = await sb.auth.getSession(); return data && data.session ? data.session : null; }
  async function me() {
    const s = await session();
    if (!s) return null;
    const {data, error} = await sb.from('profiles').select('username, role').eq('id', s.user.id).maybeSingle();
    if (error) throw error;
    return data ? {id: s.user.id, username: data.username, role: data.role === 'admin' ? 'admin' : 'user'} : null;
  }

  /* ── 가입 · 로그인 · 기록 ── */
  async function signup(body) {
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!ID_RE.test(username)) return R(400, {error: '아이디는 영어 소문자·숫자·밑줄(_)로 4~20자예요.'});
    if (password.length < 8 || password.length > 64) return R(400, {error: '비밀번호는 8~64자예요.'});
    if (password.toLowerCase().includes(username)) return R(400, {error: '비밀번호에 아이디를 넣지 말아 주세요.'});
    // 가입에 보내는 것은 아이디(가짜 메일 주소)와 비밀번호뿐이에요. 구분(관리자 여부)은 데이터베이스가 언제나 '일반'으로 정해요.
    const {data, error} = await sb.auth.signUp({email: email(username), password});
    if (error) {
      if (netErr(error)) return R(0, {error: MSG.net});
      if (/already|registered|exists/i.test(error.message || '')) return R(409, {error: '이미 있는 아이디예요.'});
      if (/weak|password/i.test(error.code || error.message || '')) return R(400, {error: '비밀번호는 8~64자예요. 너무 쉬운 비밀번호는 쓸 수 없어요.'});
      if (error.status === 429) return R(429, {error: '가입 요청이 많아요. 잠시 뒤에 다시 해 주세요.'});
      return R(400, {error: '가입하지 못했어요. 잠시 뒤에 다시 해 주세요.'});
    }
    // 같은 아이디가 이미 있으면 Supabase가 오류 없이 빈 계정을 돌려줄 때가 있어요.
    if (!data.session || !data.user || (data.user.identities && !data.user.identities.length)) {
      if (data.session) await sb.auth.signOut({scope: 'local'});
      return R(409, {error: '이미 있는 아이디예요.'});
    }
    return R(201, {user: {username, role: 'user'}});
  }
  async function login(body) {
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!ID_RE.test(username) || !password) return R(401, {error: MSG.login});
    const {error} = await sb.auth.signInWithPassword({email: email(username), password});
    if (error && netErr(error)) return R(0, {error: MSG.net});
    if (error) return error.status === 429 ? R(429, {error: '로그인을 여러 번 시도했어요. 잠시 뒤에 다시 해 주세요.'}) : R(401, {error: MSG.login});
    const u = await me();
    return u ? R(200, {user: {username: u.username, role: u.role}}) : R(401, {error: MSG.login});
  }
  async function records(method, id, body) {
    if (!(await session())) return R(401, {error: MSG.need});
    if (!id && method === 'GET') {
      const {data, error} = await sb.from('records').select('id, type, data, created_at, updated_at').order('created_at');
      return error ? dbFail(error) : R(200, {records: data.map(recOut)});
    }
    if (!id && method === 'POST') {
      if (!body || !TYPES.includes(body.type) || !body.data || typeof body.data !== 'object') return R(400, {error: MSG.bad});
      // 주인(user_id)은 보내지 않아요. 데이터베이스가 로그인한 사람으로 정해요.
      const {data, error} = await sb.from('records').insert({type: body.type, data: body.data}).select('id, type, data, created_at, updated_at').single();
      return error ? dbFail(error) : R(201, {record: recOut(data)});
    }
    if (!id || !UUID_RE.test(id)) return R(404, {error: MSG.none});
    if (method === 'GET') {
      const {data, error} = await sb.from('records').select('id, type, data, created_at, updated_at').eq('id', id).maybeSingle();
      return error ? dbFail(error) : data ? R(200, {record: recOut(data)}) : R(404, {error: MSG.none});
    }
    if (method === 'PUT') {
      if (!body || !TYPES.includes(body.type) || !body.data || typeof body.data !== 'object') return R(400, {error: MSG.bad});
      const {data, error} = await sb.from('records').update({data: body.data}).eq('id', id).eq('type', body.type).select('id, type, data, created_at, updated_at').maybeSingle();
      return error ? dbFail(error) : data ? R(200, {record: recOut(data)}) : R(404, {error: MSG.none});
    }
    if (method === 'DELETE') {
      const {data, error} = await sb.from('records').delete().eq('id', id).select('id');
      return error ? dbFail(error) : data.length ? R(200, {}) : R(404, {error: MSG.none}); // 다른 사람 기록 id도 "없음"이에요
    }
    return R(405, {error: '할 수 없는 요청이에요.'});
  }

  /* ── 서비스 데이터(체험 농장 · 시장) ──
   * 원래 목록은 data/farms.js, data/trip-markets.js 이고, 관리자가 고친 목록은 Supabase service_data 표에 있어요.
   * 이 파일을 불러올 때의 원래 목록을 BASE 로 기억해 둬요. */
  const BASE = {
    farm: window.GYUL_FARMS && Array.isArray(window.GYUL_FARMS.FARMS) ? clone(window.GYUL_FARMS.FARMS) : null,
    market: window.GYUL_TRIP && Array.isArray(window.GYUL_TRIP.MARKETS) ? clone(window.GYUL_TRIP.MARKETS) : null
  };
  async function serviceRows() {
    const {data, error} = await sb.from('service_data').select('kind, items, updated_at');
    if (error) throw error;
    const out = {};
    for (const r of data) out[r.kind] = r;
    return out;
  }
  // 귤도감 화면: 관리자가 고친 목록이 있으면 원래 목록 대신 써요. 바뀐 것이 있으면 true.
  async function applyService() {
    if (!on) return false;
    let rows; try { rows = await serviceRows(); } catch (e) { return false; }
    let changed = false;
    if (rows.farm && window.GYUL_FARMS && Array.isArray(rows.farm.items)) { window.GYUL_FARMS.FARMS = rows.farm.items; changed = true; }
    if (rows.market && window.GYUL_TRIP && Array.isArray(rows.market.items)) { window.GYUL_TRIP.MARKETS = rows.market.items; changed = true; }
    return changed;
  }

  /* ── 관리자 ──
   * 회원·기록·통계는 관리자 함수(admin_users 등)로만 받아요. 함수가 매번 관리자인지 다시 확인해요.
   * 아래 입력 칸 규칙과 바뀐 내용 표는 tools/gyul-server.cjs 와 같아요. 저장은 admin_save_service 가 다시 검사해요. */
  const TRIP0 = () => window.GYUL_TRIP || {AREAS: {}, STAYS: {}};
  const AREA_OPTS = () => { const A = TRIP0().AREAS; return Object.keys(A).map(k => [k, A[k].label]); };
  const KINDS = {
    farm: {
      label: '체험 농장', file: 'data/farms.js',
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
      label: '시장 (장보기 계획)', file: 'data/trip-markets.js',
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
      after(item) {
        if (item.type === 'daily') item.days = [];
        else if (!item.days.length) return '오일장은 장날 끝자리를 적어 주세요.';
        const a = TRIP0().AREAS[item.area];
        item.region = a ? a.region : '';
        return '';
      }
    }
  };
  const ITEM_ID = /^[a-z0-9][a-z0-9-]{1,39}$/;
  const URL_RE = /^https:\/\/[^\s"'<>]{4,300}$/;
  const str = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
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
      case 'select':
        if (!f.opts.some(o => o[0] === s)) return fail('목록에서 골라 주세요.');
        return {v: s};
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
    const K = KINDS[kind], item = old ? clone(old) : {};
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

  // 품종 이름: index.html 의 품종 데이터에서 id·이름만 읽어요(테스트 서버와 같은 방법).
  let VN = null;
  async function varietyNames() {
    if (VN) return VN;
    const out = {};
    try {
      const html = await (await fetch('index.html', {cache: 'no-cache'})).text();
      for (const m of html.matchAll(/\{id:'([a-z0-9]+)'[^{}]*?\bn:'([^']+)'/g)) out[m[1]] = m[2].split(' (')[0];
    } catch (e) { /* 이름이 없으면 id 로 보여 줘요 */ }
    return (VN = out);
  }

  const pending = new Map(); // 확인 번호 → {kind, action, id, base, after, exp}
  const token = () => { const a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); };

  async function adminData(kind) {
    const rows = await serviceRows(), row = rows[kind];
    return {row, items: row && Array.isArray(row.items) ? clone(row.items) : clone(BASE[kind] || [])};
  }
  async function adminUsers() {
    const {data, error} = await sb.rpc('admin_users');
    if (error) return {fail: dbFail(error)};
    return {users: data.map(u => ({id: u.id, username: u.username, role: u.role, createdAt: u.created_at || '', lastLoginAt: u.last_sign_in_at || '', recordCount: u.record_count || 0, byType: u.by_type || {}}))};
  }

  async function admin(method, p, body) {
    // ① 로그인 ② 관리자 — 화면을 고르려는 확인이에요. 실제로 데이터를 내주는 관리자 함수가 데이터베이스에서 다시 확인해요.
    const u = await me();
    if (!u) return R(401, {error: MSG.need});
    if (u.role !== 'admin') return R(403, {error: MSG.deny});
    if (p === '/api/admin/me' && method === 'GET') return R(200, {user: {username: u.username, role: u.role}});
    if (p === '/api/admin/users' && method === 'GET') { const r = await adminUsers(); return r.fail || R(200, {users: r.users}); }
    let m = /^\/api\/admin\/users\/([0-9a-f-]{36})\/records$/.exec(p);
    if (m && method === 'GET') {
      const {data, error} = await sb.rpc('admin_user_records', {target: m[1]});
      if (error) return dbFail(error);
      const r = await adminUsers(); if (r.fail) return r.fail;
      const user = r.users.find(x => x.id === m[1]);
      if (!user) return R(404, {error: '그 회원을 찾을 수 없어요.'});
      return R(200, {user, records: data.map(recOut), names: await varietyNames()});
    }
    if (p === '/api/admin/stats' && method === 'GET') {
      const {data: s, error} = await sb.rpc('admin_stats');
      if (error) return dbFail(error);
      const V = await varietyNames(), F = await adminData('farm'), M = await adminData('market');
      const farmN = Object.fromEntries(F.items.map(f => [f.id, f.name])), mkN = Object.fromEntries(M.items.map(x => [x.id, x.name])), ST = TRIP0().STAYS || {};
      const name = (L, f) => (L || []).map(e => Object.assign({}, e, {name: f(e) || e.name || e.key})).sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name)));
      s.favVariety = name(s.favVariety, e => V[e.key]);
      s.favMarket = name(s.favMarket, e => mkN[e.key]);
      s.favFarm = name(s.favFarm, e => farmN[e.key]);
      s.quizPicks = name(s.quizPicks, e => V[e.key]);
      s.tripStays = name(s.tripStays, e => (ST[e.key] || {}).label);
      s.stars = name(s.stars, e => V[e.key]);
      s.buyPrice = name(s.buyPrice, e => V[e.key]);
      return R(200, {stats: s});
    }

    m = /^\/api\/admin\/data\/(farm|market)(?:\/(preview|commit))?$/.exec(p);
    if (!m) return R(404, {error: '없는 주소예요.'});
    const kind = m[1], K = KINDS[kind], step = m[2];
    if (!BASE[kind]) return R(500, {error: '원래 목록(' + K.file + ')을 불러오지 못했어요.'});
    if (!step && method === 'GET') {
      let D; try { D = await adminData(kind); } catch (e) { return dbFail(e); }
      let by = '';
      if (D.row) { // 마지막으로 고친 관리자 아이디 (관리자 활동 기록은 관리자만 읽을 수 있어요)
        const {data: log} = await sb.from('admin_log').select('admin_id').eq('kind', kind).order('at', {ascending: false}).limit(1);
        const r = log && log.length ? await adminUsers() : null, x = r && r.users ? r.users.find(v => v.id === log[0].admin_id) : null;
        by = x ? x.username : '관리자';
      }
      return R(200, {kind, label: K.label, file: K.file, fields: K.fields(), items: D.items, edited: !!D.row, updatedAt: D.row ? D.row.updated_at : '', updatedBy: by});
    }
    if (step === 'preview' && method === 'POST') {
      let D; try { D = await adminData(kind); } catch (e) { return dbFail(e); }
      const action = body && body.action, items = D.items;
      let id = body && typeof body.id === 'string' ? body.id.trim() : '', before = null, after = null, error = '';
      if (action === 'add') {
        if (!ITEM_ID.test(id)) error = '아이디는 영어 소문자·숫자·붙임표(-)로 2~40자예요.';
        else if (items.some(x => x.id === id)) error = '이미 있는 아이디예요.';
        else { const r = buildItem(kind, body.item, null); error = r.error || ''; if (!error) after = Object.assign({id}, r.item); }
      } else if (action === 'edit' || action === 'delete') {
        before = items.find(x => x.id === id) || null;
        if (!before) return R(404, {error: '그 항목을 찾을 수 없어요.'});
        if (action === 'edit') { const r = buildItem(kind, body.item, before); error = r.error || ''; if (!error) after = r.item; }
      } else if (action === 'reset') {
        if (!D.row) error = '고친 적이 없어서 되돌릴 내용이 없어요.';
        id = '';
      } else error = MSG.bad;
      if (error) return R(400, {error});
      const changes = action === 'reset' ? [] : diffItems(kind, before, after);
      if (action === 'edit' && !changes.length) return R(400, {error: '바뀐 내용이 없어요.'});
      let refs = null;
      if (id) { const {data, error: e2} = await sb.rpc('admin_ref_count', {p_kind: kind, p_id: id}); if (e2) return dbFail(e2); refs = data; }
      const now = Date.now();
      for (const [t, x] of pending) if (x.exp < now) pending.delete(t);
      const t = token();
      pending.set(t, {kind, action, id, base: D.row ? D.row.updated_at : null, after, exp: now + 5 * 60e3});
      return R(200, {token: t, action, kind, id, changes, refs, resetInfo: action === 'reset' ? {now: items.length, original: BASE[kind].length} : null});
    }
    if (step === 'commit' && method === 'POST') {
      const t = body && typeof body.token === 'string' ? body.token : '', pd = pending.get(t);
      if (!pd || pd.kind !== kind || pd.exp < Date.now()) return R(400, {error: '확인 단계를 거치지 않았거나 시간이 지났어요. 다시 미리 보기를 해 주세요.'});
      pending.delete(t); // 한 번만 써요
      if (pd.action === 'reset') {
        const {error} = await sb.rpc('admin_reset_service', {p_kind: kind, p_base: pd.base});
        if (error) return dbFail(error);
        return R(200, {items: clone(BASE[kind]), edited: false});
      }
      let D; try { D = await adminData(kind); } catch (e) { return dbFail(e); }
      if ((D.row ? D.row.updated_at : null) !== pd.base) return R(409, {error: '그사이 데이터가 바뀌었어요. 다시 미리 보기를 해 주세요.'});
      const items = D.items, i = items.findIndex(x => x.id === pd.id);
      if (pd.action !== 'add' && i < 0) return R(409, {error: '그사이 데이터가 바뀌었어요. 다시 미리 보기를 해 주세요.'});
      const fields = pd.action === 'edit' ? diffItems(kind, items[i], pd.after).map(c => c.field) : [];
      if (pd.action === 'add') items.push(pd.after);
      else if (pd.action === 'edit') items[i] = pd.after;
      else items.splice(i, 1);
      const {error} = await sb.rpc('admin_save_service', {p_kind: kind, p_items: items, p_base: pd.base, p_action: pd.action, p_item_id: pd.id, p_fields: fields});
      if (error) return dbFail(error);
      return R(200, {items, edited: true});
    }
    return R(405, {error: '할 수 없는 요청이에요.'});
  }

  async function call(method, url, body) {
    if (!on) return R(0, {error: MSG.net});
    const p = String(url).split('?')[0];
    try {
      if (p === '/api/me' && method === 'GET') { const u = await me(); return R(200, {user: u ? {username: u.username, role: u.role} : null}); }
      if (p === '/api/signup' && method === 'POST') return await signup(body || {});
      if (p === '/api/login' && method === 'POST') return await login(body || {});
      if (p === '/api/logout' && method === 'POST') { await sb.auth.signOut({scope: 'local'}); return R(200, {}); }
      if (p === '/api/admin' || p.startsWith('/api/admin/')) return await admin(method, p, body);
      const m = /^\/api\/records(?:\/([^/]+))?$/.exec(p);
      if (m) return await records(method, m[1], body);
      return R(404, {error: '없는 주소예요.'});
    } catch (e) {
      return dbFail(e);
    }
  }

  // 서버가 살아 있는지 짧게 확인해요(무료 프로젝트가 일시 정지됐거나 인터넷이 끊기면 false). 공개 목록 한 줄만 읽어요.
  async function ping(ms) {
    if (!on) return false;
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ac ? setTimeout(() => ac.abort(), ms || 6000) : 0;
    try {
      const r = await fetch(url + '/rest/v1/service_data?select=kind&limit=1', {headers: {apikey: key}, signal: ac ? ac.signal : undefined, cache: 'no-store'});
      return r.ok;
    } catch (e) { return false; } finally { clearTimeout(t); }
  }

  window.GYUL_DB = {on, call, applyService, ping};
})();
