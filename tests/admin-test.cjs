// 관리자 기능 끝까지 시험하기 (tools/gyul-server.cjs + tools/gyul-admin.cjs)
//   node tests/admin-test.cjs
// 임시 폴더에 데이터를 만들고 서버를 직접 켰다 꺼요. 실제 server-data/ 는 건드리지 않아요.
// 아래 계정은 시험용이에요(실제 사람 계정 아님). 브라우저 점검에도 같은 시험용 계정을 써요.
'use strict';
const {spawn, execFileSync} = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const TEST_ACCOUNTS = {
  admin: {username: 'gyul_test_admin', password: require('crypto').randomBytes(9).toString('base64url')},
  a: {username: 'gyul_test_a', password: require('crypto').randomBytes(9).toString('base64url')},
  sneaky: {username: 'admin', password: require('crypto').randomBytes(9).toString('base64url')} // "admin" 이라는 아이디로 가입해도 일반이어야 해요
};
const PORT = 5240 + Math.floor(Math.random() * 50);
const BASE = 'http://127.0.0.1:' + PORT;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'gyul-admin-'));
const SERVER = path.join(__dirname, '..', 'tools', 'gyul-server.cjs');
const CLI = path.join(__dirname, '..', 'tools', 'gyul-admin.cjs');
const ENV = Object.assign({}, process.env, {PORT: String(PORT), GYUL_DATA_DIR: DATA});
const rows = [];
let group = '';
const row = (what, expect, got, ok) => { rows.push({group, what, expect, got, ok}); if (!ok) throw new Error('실패: ' + what + ' → ' + got); };

let proc = null;
function start() {
  return new Promise((ok, no) => {
    proc = spawn(process.execPath, [SERVER], {env: ENV, stdio: ['ignore', 'pipe', 'pipe']});
    const t = setTimeout(() => no(new Error('서버가 켜지지 않았어요')), 8000);
    proc.stdout.on('data', d => { if (/테스트 서버/.test(String(d))) { clearTimeout(t); ok(); } });
    proc.stderr.on('data', d => process.stderr.write(d));
  });
}
function stop() { return new Promise(ok => { if (!proc) return ok(); proc.once('exit', () => ok()); proc.kill(); proc = null; }); }
const cli = (...args) => execFileSync(process.execPath, [CLI, ...args], {env: ENV, encoding: 'utf8'});

const seen = []; // 시험 중에 받은 모든 응답 본문 — 마지막에 비밀번호가 섞였는지 한꺼번에 봐요
async function call(method, url, body, cookie, extra) {
  const headers = Object.assign({}, cookie ? {Cookie: cookie} : {}, method !== 'GET' ? {'Content-Type': 'application/json', 'X-Gyul': '1'} : {}, extra || {});
  const r = await fetch(BASE + url, {method, headers, body: method !== 'GET' ? JSON.stringify(body || {}) : undefined});
  const sc = r.headers.get('set-cookie') || '';
  const m = /gyul_sid=([^;]*)/.exec(sc);
  const text = await r.text(); seen.push({url, text});
  let j = null; try { j = JSON.parse(text); } catch (e) {}
  return {status: r.status, json: j, text, cookie: m && m[1] ? 'gyul_sid=' + m[1] : ''};
}
const keysDeep = (o, out = new Set()) => { if (o && typeof o === 'object') for (const k of Object.keys(o)) { out.add(k); keysDeep(o[k], out); } return out; };

(async () => {
  await start();
  const AD = TEST_ACCOUNTS.admin, A = TEST_ACCOUNTS.a, SN = TEST_ACCOUNTS.sneaky;

  /* 1. 가입 화면으로 관리자 계정을 만들 수 없는지 */
  group = '가입으로 관리자 만들기';
  let r = await call('POST', '/api/signup', Object.assign({role: 'admin', isAdmin: true}, A));
  let users = JSON.parse(fs.readFileSync(path.join(DATA, 'users.json'), 'utf8')).users;
  row('가입 요청에 role:"admin", isAdmin:true 를 넣어 보내기', '가입은 되지만 구분은 일반', r.status + ' · 응답 ' + r.json.user.role + ' · 저장 ' + users[0].role, r.status === 201 && r.json.user.role === 'user' && users[0].role === 'user');
  let ca = r.cookie;
  r = await call('POST', '/api/signup', Object.assign({role: 'ADMIN'}, SN));
  users = JSON.parse(fs.readFileSync(path.join(DATA, 'users.json'), 'utf8')).users;
  row('아이디를 "admin" 으로 가입하기', '일반 계정', r.status + ' · 저장 ' + users[1].role, r.status === 201 && users[1].role === 'user');
  const csn = r.cookie;
  r = await call('GET', '/api/admin/me', null, csn);
  row('"admin" 아이디로 관리자 API 열기', '403', String(r.status), r.status === 403);
  r = await call('POST', '/api/signup', AD); let cad = r.cookie;
  r = await call('GET', '/api/admin/me', null, cad);
  row('관리자로 쓸 계정도 가입 직후에는', '일반 (403)', String(r.status), r.status === 403);
  const out = cli('grant', AD.username).trim();
  r = await call('GET', '/api/admin/me', null, cad);
  row('내 컴퓨터 명령 gyul-admin grant 로 지정', '다시 로그인 없이 다음 요청부터 관리자 (200)', out + ' → ' + r.status, r.status === 200 && r.json.user.role === 'admin');
  r = await call('GET', '/api/me', null, cad);
  row('관리자 /api/me', 'role: admin', r.json.user.role, r.json.user.role === 'admin');
  r = await call('GET', '/api/me', null, ca);
  row('일반 /api/me', 'role: user', r.json.user.role, r.json.user.role === 'user');

  // 시험용 기록 (A)
  await call('POST', '/api/records', {type: 'taste', data: {varietyId: 'bt', stars: 4, tried: true, memo: '할머니댁 귤 맛'}}, ca);
  await call('POST', '/api/records', {type: 'buy', data: {ref: 'b1', varietyId: 'hal', varietyName: '한라봉', date: '2026-12-15', price: 20000, kg: 2, shop: '동문시장', memo: '선물용'}}, ca);
  await call('POST', '/api/records', {type: 'fav', data: {kind: 'farm', targetId: 'farm-museum', name: '서귀포감귤박물관'}}, ca);
  await call('POST', '/api/records', {type: 'trip', data: {start: '2026-12-22', nights: 1, stay: 'sgp', when: 'any', days: [{date: '2026-12-22', markets: []}, {date: '2026-12-23', markets: ['jungmun5']}]}}, ca);

  /* 2. 일반 계정·로그인 안 한 상태로 관리자 화면 주소와 요청 */
  group = '일반 계정 막기';
  const uidA = users[0].id;
  for (const u of ['/admin.html', '/scripts/admin.js']) {
    r = await call('GET', u, null, ca);
    row('일반 계정으로 ' + u + ' 주소 직접 열기', '403, 관리자 화면 내용 없음', r.status + (r.text.includes('adminMain') || r.text.includes('/api/admin/users') ? ' (내용 있음)' : ' (안내 문구만)'), r.status === 403 && !r.text.includes('adminMain') && !r.text.includes('/api/admin/users'));
    r = await call('GET', u);
    row('로그인 없이 ' + u + ' 열기', '401', String(r.status), r.status === 401);
  }
  const GETS = ['/api/admin/me', '/api/admin/users', '/api/admin/users/' + uidA + '/records', '/api/admin/stats', '/api/admin/data/farm', '/api/admin/data/market'];
  for (const u of GETS) {
    r = await call('GET', u, null, ca);
    const r0 = await call('GET', u);
    row('일반 계정 / 로그인 없이 GET ' + u.replace(uidA, '<A의 id>'), '403 / 401, 데이터 없음', r.status + ' / ' + r0.status, r.status === 403 && r0.status === 401 && !r.json.users && !r.json.records && !r.json.stats && !r.json.items);
  }
  const before = (await call('GET', '/data/farms.js')).text;
  r = await call('POST', '/api/admin/data/farm/preview', {action: 'edit', id: 'farm-museum', item: {name: '바꿔치기'}}, ca);
  row('일반 계정으로 데이터 수정 미리 보기 요청', '403', String(r.status), r.status === 403);
  r = await call('POST', '/api/admin/data/farm/preview', {action: 'delete', id: 'farm-museum'}, ca, {'X-Role': 'admin', 'X-Admin': '1'});
  row('일반 계정 + 가짜 머리말(X-Role: admin)로 삭제 요청', '403', String(r.status), r.status === 403);
  r = await call('POST', '/api/admin/data/farm/preview?role=admin', {action: 'delete', id: 'farm-museum', role: 'admin'}, ca);
  row('일반 계정 + 주소·본문에 role=admin 넣어 삭제 요청', '403', String(r.status), r.status === 403);
  const realPv = await call('POST', '/api/admin/data/farm/preview', {action: 'delete', id: 'farm-museum'}, cad);
  r = await call('POST', '/api/admin/data/farm/commit', {token: realPv.json.token}, ca);
  row('관리자가 받은 확인 번호를 일반 계정이 가로채 저장 요청', '403, 농장 그대로', String(r.status), r.status === 403);
  r = await call('POST', '/api/admin/data/farm/commit', {token: realPv.json.token});
  row('같은 확인 번호를 로그인 없이 저장 요청', '401', String(r.status), r.status === 401);
  for (const m of ['PUT', 'DELETE']) {
    r = await call(m, '/api/admin/data/farm', {}, ca);
    row('일반 계정으로 ' + m + ' /api/admin/data/farm', '403', String(r.status), r.status === 403);
  }
  r = await call('GET', '/data/farms.js');
  row('막힌 요청 뒤 농장 데이터', '바뀌지 않음', r.text === before ? '그대로' : '바뀜', r.text === before);

  /* 3. 관리자 기능 */
  group = '관리자 기능';
  r = await call('GET', '/admin.html', null, cad);
  row('관리자로 /admin.html 열기', '200', String(r.status), r.status === 200 && r.text.includes('adminMain'));
  r = await call('GET', '/api/admin/users', null, cad);
  row('회원 목록', '3명, 구분·가입일·기록 수', r.json.users.map(u => u.username + '(' + (u.role === 'admin' ? '관리자' : '일반') + ', 기록 ' + u.recordCount + ')').join(' / '), r.json.users.length === 3 && r.json.users.find(u => u.username === A.username).recordCount === 4);
  row('회원 목록 항목', 'id·username·role·createdAt·lastLoginAt·recordCount·byType 만', Object.keys(r.json.users[0]).join(','), Object.keys(r.json.users[0]).join() === 'id,username,role,createdAt,lastLoginAt,recordCount,byType');
  r = await call('GET', '/api/admin/users/' + uidA + '/records', null, cad);
  const tasteRec = r.json.records.find(x => x.type === 'taste');
  row('회원별 이용 기록 (A)', '4개, 메모 내용 대신 "메모 있음"', r.json.records.length + '개 · 메모 ' + ('memo' in tasteRec.data ? '보임' : '안 보임, hasMemo=' + tasteRec.data.hasMemo), r.json.records.length === 4 && !r.text.includes('할머니댁') && !r.text.includes('선물용') && tasteRec.data.hasMemo === true);
  r = await call('GET', '/api/admin/users/u_0000000000000000/records', null, cad);
  row('없는 회원 기록', '404', String(r.status), r.status === 404);
  r = await call('GET', '/api/admin/stats', null, cad);
  const S = r.json.stats;
  row('전체 통계', '가입 3(관리자 1), 기록 4, 찜한 농장 1위 서귀포감귤박물관', '가입 ' + S.users.total + '(관리자 ' + S.users.admin + '), 기록 ' + S.records.total + ', ' + (S.favFarm[0] || {}).name + ', 한라봉 kg당 ' + (S.buyPrice[0] || {}).perKg + '원',
    S.users.total === 3 && S.users.admin === 1 && S.records.total === 4 && /서귀포감귤박물관/.test(S.favFarm[0].name) && S.buyPrice[0].perKg === 10000);

  // 데이터 수정: 확인 단계
  r = await call('GET', '/api/admin/data/farm', null, cad);
  const farm = r.json.items.find(x => x.id === 'farm-museum');
  const form = {}; for (const f of r.json.fields) form[f.k] = f.t === 'bool' ? farm[f.k] === true : farm[f.k] == null ? '' : f.t === 'list' ? farm[f.k].join('\n') : Array.isArray(farm[f.k]) ? farm[f.k].join(', ') : String(farm[f.k]);
  r = await call('POST', '/api/admin/data/farm/commit', {token: 'made-up-token-123'}, cad);
  row('미리 보기 없이 바로 저장 요청(지어낸 확인 번호)', '400 확인 단계 필요', r.status + ' ' + r.json.error, r.status === 400);
  r = await call('POST', '/api/admin/data/farm/preview', {action: 'edit', id: 'farm-museum', item: Object.assign({}, form, {season: '11월부터 2월까지', months: '11, 2'})}, cad);
  row('수정 미리 보기', '바뀌는 칸 2개(체험 시기, 달 범위)와 전후 값', r.json.changes.map(c => c.label.split(' (')[0] + ': ' + c.before + ' → ' + c.after).join(' / '), r.status === 200 && r.json.changes.length === 2);
  r = await call('GET', '/data/farms.js');
  row('미리 보기만 하고 저장 전', '데이터 그대로', r.text === before ? '그대로' : '바뀜', r.text === before);
  const tok = (await call('POST', '/api/admin/data/farm/preview', {action: 'edit', id: 'farm-museum', item: Object.assign({}, form, {season: '11월부터 2월까지', months: '11, 2'})}, cad)).json.token;
  r = await call('POST', '/api/admin/data/farm/commit', {token: tok}, cad);
  row('확인하고 저장', '200', String(r.status), r.status === 200);
  r = await call('POST', '/api/admin/data/farm/commit', {token: tok}, cad);
  row('같은 확인 번호로 한 번 더 저장', '400 (한 번만 쓰임)', String(r.status), r.status === 400);
  r = await call('GET', '/data/farms.js');
  row('귤도감 화면용 /data/farms.js', '고친 내용이 덧붙어 나감', /11월부터 2월까지/.test(r.text) ? '반영됨' : '없음', /11월부터 2월까지/.test(r.text));
  row('원래 파일 data/farms.js', '그대로', fs.readFileSync(path.join(__dirname, '..', 'data', 'farms.js'), 'utf8').includes('11월부터 2월까지') ? '바뀜' : '그대로', !fs.readFileSync(path.join(__dirname, '..', 'data', 'farms.js'), 'utf8').includes('11월부터 2월까지'));
  r = await call('POST', '/api/admin/data/farm/preview', {action: 'add', id: 'farm-new', item: {name: '새 농장', addr: '제주시 조천읍', area: 'east', src: ''}}, cad);
  row('출처 없이 농장 추가', '400', r.status + ' ' + r.json.error, r.status === 400);
  r = await call('POST', '/api/admin/data/farm/preview', {action: 'add', id: 'farm-museum', item: {name: '새 농장', addr: '제주시 조천읍', area: 'east', src: 'https://www.visitjeju.net/'}}, cad);
  row('이미 있는 아이디로 추가', '400', String(r.status), r.status === 400);
  r = await call('POST', '/api/admin/data/farm/preview', {action: 'add', id: 'farm-new', item: {name: '새 농장', addr: '제주시 조천읍', area: 'east', src: 'https://www.visitjeju.net/', kids: true, nick: '<script>'}}, cad);
  r = await call('POST', '/api/admin/data/farm/commit', {token: r.json.token}, cad);
  row('농장 추가 (확인 후)', '6곳, 목록에 없는 칸(nick)은 버림', r.json.items.length + '곳 · nick ' + ('nick' in r.json.items[5] ? '있음' : '없음'), r.status === 200 && r.json.items.length === 6 && !('nick' in r.json.items[5]));
  r = await call('POST', '/api/admin/data/farm/preview', {action: 'delete', id: 'farm-museum'}, cad);
  row('찜이 걸린 농장 지우기 미리 보기', '회원 기록 1개(1명) 알림', '기록 ' + r.json.refs.records + '개 · ' + r.json.refs.people + '명', r.json.refs.records === 1 && r.json.refs.people === 1);
  r = await call('POST', '/api/admin/data/farm/commit', {token: r.json.token}, cad);
  row('농장 지우기 (확인 후)', '5곳', r.json.items.length + '곳', r.json.items.length === 5 && !r.json.items.some(x => x.id === 'farm-museum'));
  const p1 = await call('POST', '/api/admin/data/farm/preview', {action: 'delete', id: 'farm-new'}, cad);
  const p2 = await call('POST', '/api/admin/data/farm/preview', {action: 'delete', id: 'farm-new'}, cad);
  await call('POST', '/api/admin/data/farm/commit', {token: p2.json.token}, cad);
  r = await call('POST', '/api/admin/data/farm/commit', {token: p1.json.token}, cad);
  row('미리 본 뒤 그사이 바뀐 항목 저장', '409 다시 미리 보기', String(r.status), r.status === 409);
  r = await call('POST', '/api/admin/data/market/preview', {action: 'edit', id: 'pyoseon5', item: {name: '표선오일시장', area: 'southeast', addr: '서귀포시 표선면 표선리 1002-1', type: 'oil', days: '', size: 'mid', priority: '2'}}, cad);
  row('오일장의 장날을 비우기', '400', r.status + ' ' + r.json.error, r.status === 400);
  r = await call('POST', '/api/admin/data/farm/preview', {action: 'reset'}, cad);
  r = await call('POST', '/api/admin/data/farm/commit', {token: r.json.token}, cad);
  row('원래 파일로 되돌리기', '5곳, 서귀포감귤박물관 다시 있음', r.json.items.length + '곳', r.json.items.length === 5 && r.json.items.some(x => x.id === 'farm-museum'));
  r = await call('GET', '/data/farms.js');
  row('되돌린 뒤 /data/farms.js', '원래 파일 그대로', r.text === before ? '그대로' : '다름', r.text === before);
  const log = JSON.parse(fs.readFileSync(path.join(DATA, 'admin-log.json'), 'utf8'));
  row('관리자 활동 기록', '누가·언제·무엇을 (값·비밀번호 없음)', log.entries.map(e => e.action + (e.id ? ':' + e.id : '')).join(', '), log.entries.length === 5 && log.entries.every(e => e.by === AD.username && e.at));

  /* 4. 관리자에서 빠지면 바로 막힘 (서버가 요청마다 다시 확인) */
  group = '일반 계정 막기';
  cli('revoke', AD.username);
  r = await call('GET', '/api/admin/users', null, cad);
  const r2 = await call('POST', '/api/admin/data/farm/preview', {action: 'delete', id: 'farm-museum'}, cad);
  row('관리자에서 일반으로 바꾼 직후, 로그인된 그대로 요청', '403 (다시 로그인 없이도 바로 막힘)', r.status + ' / ' + r2.status, r.status === 403 && r2.status === 403);
  cli('grant', AD.username);
  await stop(); await start();
  r = await call('POST', '/api/login', AD); cad = r.cookie;
  r = await call('GET', '/api/admin/users', null, cad);
  row('서버 재시작 뒤 관리자 다시 로그인', '200 (구분은 파일에 남음)', String(r.status), r.status === 200);

  /* 5. 비밀번호가 어디에도 보이지 않는지 */
  group = '비밀번호';
  const db = JSON.parse(fs.readFileSync(path.join(DATA, 'users.json'), 'utf8'));
  const secrets = [AD.password, A.password, SN.password].concat(...db.users.map(u => [u.pw.hash, u.pw.salt]));
  for (const u of ['/admin.html', '/scripts/admin.js']) await call('GET', u, null, cad);
  const leaked = seen.filter(x => secrets.some(s => x.text.includes(s)));
  row('시험 중 받은 응답 ' + seen.length + '개 전부 (API·화면·스크립트)', '비밀번호 원문·해시·salt 0번', leaked.length + '번' + (leaked.length ? ' ' + leaked.map(x => x.url).join(',') : ''), leaked.length === 0);
  const keys = new Set(); seen.forEach(x => { try { keysDeep(JSON.parse(x.text), keys); } catch (e) {} });
  const badKeys = ['pw', 'password', 'hash', 'salt'].filter(k => keys.has(k));
  row('응답 JSON 의 항목 이름', 'pw·password·hash·salt 없음', badKeys.length ? badKeys.join(',') : '없음', !badKeys.length);
  const files = ['admin-log.json', 'service-data.json'].filter(f => fs.existsSync(path.join(DATA, f))).map(f => fs.readFileSync(path.join(DATA, f), 'utf8'));
  row('관리자 활동 기록·서비스 데이터 파일', '비밀번호·해시 없음', files.some(t => secrets.some(s => t.includes(s))) ? '있음' : '없음', !files.some(t => secrets.some(s => t.includes(s))));
  const listOut = cli('list');
  row('관리자 지정 명령 list 출력', '구분·아이디·가입일만', listOut.trim().split('\n').length + '줄, 비밀번호 ' + (secrets.some(s => listOut.includes(s)) ? '있음' : '없음'), !secrets.some(s => listOut.includes(s)));
  const users2 = JSON.parse(fs.readFileSync(path.join(DATA, 'users.json'), 'utf8')).users;
  row('가입자 파일 (참고)', '원문 없음, scrypt 해시만', users2.some(u => [AD.password, A.password, SN.password].some(p => JSON.stringify(u).includes(p))) ? '원문 있음' : '원문 없음', !users2.some(u => [AD.password, A.password, SN.password].some(p => JSON.stringify(u).includes(p))));

  await stop();
  fs.rmSync(DATA, {recursive: true, force: true});
  console.log('| # | 묶음 | 시험 | 기대 | 결과 | 판정 |\n|---|---|---|---|---|---|');
  rows.forEach((x, i) => console.log('| ' + (i + 1) + ' | ' + x.group + ' | ' + x.what + ' | ' + x.expect + ' | ' + String(x.got).replace(/\|/g, '/') + ' | ' + (x.ok ? '통과' : '실패') + ' |'));
  console.log('PASS: admin ' + rows.length + ' checks');
})().catch(async e => {
  console.error(e.stack || e.message);
  rows.forEach((x, i) => console.error((i + 1) + '. ' + x.what + ' → ' + x.got + (x.ok ? ' ✓' : ' ✗')));
  await stop(); fs.rmSync(DATA, {recursive: true, force: true}); process.exit(1);
});
