// 로그인 테스트 서버(tools/gyul-server.cjs) 끝까지 시험하기
//   node tests/auth-test.cjs
// 임시 폴더에 데이터를 만들고 서버를 직접 켰다 껐다 해요. 실제 server-data/ 는 건드리지 않아요.
// 아래 계정은 시험용이에요(실제 사람 계정 아님). 브라우저 점검에도 같은 시험용 계정을 써요.
'use strict';
const {spawn} = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const assert = require('node:assert/strict');

const TEST_ACCOUNTS = {
  a: {username: 'gyul_test_a', password: require('crypto').randomBytes(9).toString('base64url')},
  b: {username: 'gyul_test_b', password: require('crypto').randomBytes(9).toString('base64url')}
};
const PORT = 5190 + Math.floor(Math.random() * 50);
const BASE = 'http://127.0.0.1:' + PORT;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'gyul-auth-'));
const SERVER = path.join(__dirname, '..', 'tools', 'gyul-server.cjs');
const rows = [];
const row = (what, expect, got, ok) => { rows.push({what, expect, got, ok}); if (!ok) throw new Error('실패: ' + what + ' → ' + got); };

let proc = null;
function start() {
  return new Promise((ok, no) => {
    proc = spawn(process.execPath, [SERVER], {env: Object.assign({}, process.env, {PORT: String(PORT), GYUL_DATA_DIR: DATA}), stdio: ['ignore', 'pipe', 'pipe']});
    const t = setTimeout(() => no(new Error('서버가 켜지지 않았어요')), 8000);
    proc.stdout.on('data', d => { if (/테스트 서버/.test(String(d))) { clearTimeout(t); ok(); } });
    proc.stderr.on('data', d => process.stderr.write(d));
  });
}
function stop() { return new Promise(ok => { if (!proc) return ok(); proc.once('exit', () => ok()); proc.kill(); proc = null; }); }

async function call(method, url, body, cookie, extra) {
  const headers = Object.assign({}, cookie ? {Cookie: cookie} : {}, method !== 'GET' ? {'Content-Type': 'application/json', 'X-Gyul': '1'} : {}, extra || {});
  const r = await fetch(BASE + url, {method, headers, body: method !== 'GET' ? JSON.stringify(body || {}) : undefined});
  const sc = r.headers.get('set-cookie') || '';
  const m = /gyul_sid=([^;]*)/.exec(sc);
  let j = null; try { j = await r.json(); } catch (e) {}
  return {status: r.status, json: j, cookie: m && m[1] ? 'gyul_sid=' + m[1] : '', setCookie: sc};
}

const SAMPLE = [
  {type: 'taste', data: {varietyId: 'bt', stars: 4, tried: true, memo: '새콤달콤'}},
  {type: 'buy', data: {ref: 'b1', varietyId: 'hal', varietyName: '한라봉', date: '2026-12-15', price: 20000, kg: 2, shop: '동문시장', memo: '', phone: '010-0000-0000', name: '홍길동'}},
  {type: 'quiz', data: {month: 12, tastes: ['sweet', 'sour'], purposes: ['gift'], picks: ['hal', 'chh', 'red']}},
  {type: 'trip', data: {start: '2026-12-22', nights: 1, stay: 'sgp', when: 'any', days: [{date: '2026-12-22', markets: []}, {date: '2026-12-23', markets: ['jungmun5']}]}},
  {type: 'fav', data: {kind: 'farm', targetId: 'farm-museum', name: '서귀포감귤박물관'}}
];

(async () => {
  await start();
  const A = TEST_ACCOUNTS.a, B = TEST_ACCOUNTS.b;

  // 1. 가입
  let r = await call('POST', '/api/signup', A);
  row('A 가입', '201 + 로그인 쿠키(HttpOnly)', r.status + (/HttpOnly/.test(r.setCookie) ? ' + HttpOnly 쿠키' : ''), r.status === 201 && /HttpOnly/.test(r.setCookie) && !!r.cookie);
  let ca = r.cookie;
  const users = JSON.parse(fs.readFileSync(path.join(DATA, 'users.json'), 'utf8'));
  const raw = JSON.stringify(users);
  row('비밀번호 저장 방식', '원래 비밀번호 없음, scrypt 해시+salt만', (raw.includes(A.password) ? '원문 있음' : '원문 없음') + ', ' + users.users[0].pw.algo + ', 받은 항목: ' + Object.keys(users.users[0]).join('/'),
    !raw.includes(A.password) && users.users[0].pw.algo === 'scrypt' && users.users[0].pw.salt && Object.keys(users.users[0]).join() === 'id,username,role,pw,createdAt' && users.users[0].role === 'user');
  r = await call('POST', '/api/signup', A);
  row('같은 아이디로 또 가입', '409 이미 있는 아이디', r.status + ' ' + r.json.error, r.status === 409);
  r = await call('POST', '/api/signup', {username: 'gyul_short', password: '1234'});
  row('짧은 비밀번호로 가입', '400', r.status + ' ' + r.json.error, r.status === 400);
  r = await call('POST', '/api/signup', {username: 'Bad Name!', password: 'longenough123'});
  row('규칙에 안 맞는 아이디', '400', r.status + ' ' + r.json.error, r.status === 400);

  // 2. 기록 저장
  const ids = [];
  for (const s of SAMPLE) { r = await call('POST', '/api/records', s, ca); if (r.status === 201) ids.push(r.json.record.id); }
  row('A 기록 5개 저장 (맛·구매·추천·계획·찜)', '5개 모두 201', ids.length + '개 저장', ids.length === 5);
  r = await call('GET', '/api/records', null, ca);
  const buy = r.json.records.find(x => x.type === 'buy');
  row('받지 않을 항목은 버리기', '구매 기록에 phone·name 없음', Object.keys(buy.data).join(','), !('phone' in buy.data) && !('name' in buy.data));
  r = await call('POST', '/api/records', {type: 'taste', data: {varietyId: 'bt', stars: 9}}, ca);
  row('틀린 값(별점 9)', '400', String(r.status), r.status === 400);
  r = await call('POST', '/api/records', {type: 'secret', data: {}}, ca);
  row('없는 기록 종류', '400', String(r.status), r.status === 400);
  r = await call('PUT', '/api/records/' + ids[0], {type: 'taste', data: {varietyId: 'bt', stars: 5, tried: true, memo: '더 달아졌어요'}}, ca);
  row('A 맛 기록 고치기', '200 + 별점 5', r.status + ' 별점 ' + (r.json.record && r.json.record.data.stars), r.status === 200 && r.json.record.data.stars === 5);

  // 3. 로그인 없이
  r = await call('GET', '/api/records');
  row('로그인 없이 기록 보기', '401', String(r.status), r.status === 401);
  r = await call('POST', '/api/records', SAMPLE[0]);
  row('로그인 없이 기록 저장', '401', String(r.status), r.status === 401);
  r = await call('POST', '/api/records', SAMPLE[0], ca, {'X-Gyul': ''});
  row('다른 사이트처럼 보낸 요청(머리말 없음)', '400', String(r.status), r.status === 400);

  // 4. 다른 계정
  r = await call('POST', '/api/signup', B); let cb = r.cookie;
  r = await call('GET', '/api/records', null, cb);
  row('B 가입 후 B 기록 목록', '0개 (A 기록 안 보임)', r.json.records.length + '개', r.status === 200 && r.json.records.length === 0);
  r = await call('GET', '/api/records/' + ids[1], null, cb);
  row('B가 A 기록 id로 열기', '404', String(r.status), r.status === 404);
  r = await call('PUT', '/api/records/' + ids[1], SAMPLE[1], cb);
  row('B가 A 기록 고치기', '404', String(r.status), r.status === 404);
  r = await call('DELETE', '/api/records/' + ids[1], null, cb);
  row('B가 A 기록 지우기', '404, A 기록은 그대로', String(r.status), r.status === 404);
  r = await call('POST', '/api/records', {type: 'fav', data: {kind: 'market', targetId: '제주 동문시장', name: '제주 동문시장'}}, cb);
  const bId = r.json.record.id;
  r = await call('GET', '/api/records', null, ca);
  row('A 기록 목록 다시 보기', '5개, B 찜 없음', r.json.records.length + '개', r.json.records.length === 5 && !r.json.records.some(x => x.id === bId));
  const recFiles = fs.readdirSync(path.join(DATA, 'records'));
  row('기록 파일', '사람마다 파일 하나 (아이디가 아닌 서버 id 이름)', recFiles.join(', '), recFiles.length === 2 && recFiles.every(f => /^u_[0-9a-f]{16}\.json$/.test(f)));

  // 5. 로그인·로그아웃
  r = await call('POST', '/api/login', {username: A.username, password: 'wrong-password'});
  row('틀린 비밀번호', '401 같은 안내', r.status + ' ' + r.json.error, r.status === 401);
  r = await call('POST', '/api/login', {username: 'nobody_here', password: 'whatever123'});
  row('없는 아이디', '401 같은 안내 (있는지 알려 주지 않음)', r.status + ' ' + r.json.error, r.status === 401 && r.json.error === '아이디 또는 비밀번호가 맞지 않아요.');
  r = await call('POST', '/api/logout', null, ca);
  r = await call('GET', '/api/records', null, ca);
  row('A 로그아웃 뒤 예전 쿠키', '401', String(r.status), r.status === 401);
  r = await call('POST', '/api/login', A); ca = r.cookie;
  row('A 다시 로그인', '200', String(r.status), r.status === 200);

  // 6. 서버 껐다 켜기
  await stop(); await start();
  r = await call('GET', '/api/records', null, ca);
  row('서버 재시작 뒤 예전 쿠키', '401 (세션은 메모리에만)', String(r.status), r.status === 401);
  r = await call('POST', '/api/login', A); ca = r.cookie;
  r = await call('GET', '/api/records', null, ca);
  const t = r.json.records.find(x => x.id === ids[0]);
  row('재시작 뒤 A 기록', '5개 그대로, 고친 별점 5 유지', r.json.records.length + '개, 별점 ' + (t && t.data.stars), r.json.records.length === 5 && t.data.stars === 5);
  r = await call('POST', '/api/login', B); cb = r.cookie;
  r = await call('GET', '/api/records', null, cb);
  row('재시작 뒤 B 기록', '1개 (B 찜만)', r.json.records.length + '개', r.json.records.length === 1 && r.json.records[0].id === bId);

  // 7. 지우기
  r = await call('DELETE', '/api/records/' + ids[2], null, ca);
  row('A 추천 기록 지우기', '200', String(r.status), r.status === 200);
  r = await call('GET', '/api/records/' + ids[2], null, ca);
  row('지운 기록 열기', '404', String(r.status), r.status === 404);
  await stop(); await start();
  r = await call('POST', '/api/login', A); ca = r.cookie;
  r = await call('GET', '/api/records', null, ca);
  row('지운 뒤 재시작', '4개 (지운 기록 없음)', r.json.records.length + '개', r.json.records.length === 4 && !r.json.records.some(x => x.id === ids[2]));

  // 8. 데이터 파일은 주소로 열리지 않음
  for (const u of ['/server-data/users.json', '/tools/gyul-server.cjs', '/.gitignore', '/%2e%2e/%2e%2e/windows/win.ini']) {
    r = await fetch(BASE + u);
    row('주소로 열기 ' + u, '404', String(r.status), r.status === 404);
  }
  r = await fetch(BASE + '/');
  row('화면 주소 /', '200', String(r.status), r.status === 200);

  await stop();
  fs.rmSync(DATA, {recursive: true, force: true});
  console.log('| # | 시험 | 기대 | 결과 | 판정 |\n|---|---|---|---|---|');
  rows.forEach((x, i) => console.log('| ' + (i + 1) + ' | ' + x.what + ' | ' + x.expect + ' | ' + String(x.got).replace(/\|/g, '/') + ' | ' + (x.ok ? '통과' : '실패') + ' |'));
  console.log('PASS: auth server ' + rows.length + ' checks');
})().catch(async e => {
  console.error(e.message);
  rows.forEach((x, i) => console.error((i + 1) + '. ' + x.what + ' → ' + x.got + (x.ok ? ' ✓' : ' ✗')));
  await stop(); fs.rmSync(DATA, {recursive: true, force: true}); process.exit(1);
});
