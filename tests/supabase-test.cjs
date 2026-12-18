// 귤도감 Supabase 점검 (실제 Supabase 프로젝트에 요청해요)
//   node tests/supabase-test.cjs
// - supabase-config.js 의 공개용 주소·키만 써요. 비밀 키는 쓰지 않아요.
// - 테스트 계정 gyultest_<무작위> 2개를 만들고, 비밀번호는 실행할 때마다 무작위로 만들어 어디에도 저장하지 않아요.
// - 끝나면 테스트 계정은 남아요. 지우려면 Supabase SQL Editor 에서:
//     delete from auth.users where email like 'gyultest\_%@users.gyuldogam.invalid';
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const w = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../supabase-config.js'), 'utf8'), {window: w});
const {url, publishableKey: KEY} = w.GYUL_SUPABASE || {};
if (!url || !/^sb_publishable_/.test(KEY || '')) { console.log('SKIP: supabase-config.js 가 비어 있어요.'); process.exit(0); }

const rows = [];
let fail = 0;
function check(group, name, ok, detail) { rows.push([group, name, ok ? '통과' : '실패', detail || '']); if (!ok) fail++; }

async function req(method, p, {token, body, headers} = {}) {
  const h = Object.assign({apikey: KEY, 'Content-Type': 'application/json'}, headers || {});
  if (token) h.Authorization = 'Bearer ' + token;
  const r = await fetch(url + p, {method, headers: h, body: body === undefined ? undefined : JSON.stringify(body)});
  let j = null; try { j = await r.json(); } catch (e) { /* 빈 답 */ }
  return {status: r.status, j};
}
const email = u => u + '@users.gyuldogam.invalid';
const pw = () => crypto.randomBytes(18).toString('base64url');
async function signup(u, p, extra) { return req('POST', '/auth/v1/signup', {body: Object.assign({email: email(u), password: p}, extra || {})}); }
async function login(u, p) { return req('POST', '/auth/v1/token?grant_type=password', {body: {email: email(u), password: p}}); }
const rest = (method, p, token, body, prefer) => req(method, '/rest/v1/' + p, {token, body, headers: prefer ? {Prefer: prefer} : {}});

(async () => {
  const tag = crypto.randomBytes(3).toString('hex');
  const A = {u: 'gyultest_a' + tag, p: pw()}, B = {u: 'gyultest_b' + tag, p: pw()};

  // ── 가입 ──
  let r = await signup(A.u, A.p, {data: {role: 'admin'}}); // 몰래 관리자로 가입해 보기
  A.token = r.j && r.j.access_token; A.id = r.j && r.j.user && r.j.user.id;
  check('가입', '아이디·비밀번호로 가입하면 바로 로그인돼요', r.status === 200 && !!A.token, 'HTTP ' + r.status);
  r = await rest('GET', 'profiles?select=username,role', A.token);
  check('가입', '가입할 때 role:admin 을 보내도 구분은 일반(user)', r.status === 200 && r.j.length === 1 && r.j[0].role === 'user' && r.j[0].username === A.u, JSON.stringify(r.j));
  r = await signup(B.u, B.p); B.token = r.j && r.j.access_token; B.id = r.j && r.j.user && r.j.user.id;
  check('가입', '두 번째 계정 가입', !!B.token, 'HTTP ' + r.status);
  r = await req('POST', '/auth/v1/signup', {body: {email: 'real' + tag + '@example.com', password: pw()}});
  check('가입', '귤도감 형식이 아닌 메일 주소로는 가입이 안 돼요', r.status >= 400, 'HTTP ' + r.status);
  r = await signup(A.u, pw());
  check('가입', '같은 아이디로 다시 가입하면 로그인되지 않아요', !(r.j && r.j.access_token), 'HTTP ' + r.status);
  r = await signup('gyultest_s' + tag, 'short1');
  check('가입', '비밀번호 8자 미만은 거절', r.status >= 400, 'HTTP ' + r.status);

  // ── 비밀번호 ──
  r = await login(A.u, 'wrong-' + A.p);
  check('비밀번호', '틀린 비밀번호로는 로그인 안 돼요', r.status === 400 && !(r.j && r.j.access_token), 'HTTP ' + r.status);
  const txt = JSON.stringify(r.j || {}) + JSON.stringify((await rest('GET', 'profiles?select=*', A.token)).j);
  check('비밀번호', '답 어디에도 비밀번호·해시가 없어요', !txt.includes(A.p) && !/\$2[aby]\$/.test(txt) && !/encrypted_password/.test(txt), '');

  // ── 기록 저장 (기기 1) ──
  r = await rest('POST', 'records?select=id,type,data,user_id', A.token, [
    {type: 'taste', data: {varietyId: 'hallabong', stars: 5, tried: true, memo: '테스트 메모', phone: '010-0000-0000'}},
    {type: 'buy', data: {ref: 'b1', varietyId: 'hallabong', varietyName: '한라봉', date: '2026-12-18', price: 15000, kg: 3, shop: '동문시장', memo: ''}},
    {type: 'fav', data: {kind: 'market', targetId: 'dongmun', name: '동문시장'}}
  ], 'return=representation');
  const mine = r.status === 201 ? r.j : [];
  check('기록 저장', '기록 3개 저장', mine.length === 3, 'HTTP ' + r.status);
  check('기록 저장', '목록에 없는 항목(phone)은 버려요', mine.length && !('phone' in mine[0].data), JSON.stringify(mine[0] && mine[0].data));
  check('기록 저장', '주인은 로그인한 사람으로 정해져요', mine.every(x => x.user_id === A.id), '');
  r = await rest('POST', 'records', A.token, {type: 'taste', data: {varietyId: '<script>', stars: 9}});
  check('기록 저장', '잘못된 값(별점 9, 이상한 품종 id)은 거절', r.status >= 400, 'HTTP ' + r.status);
  // 추천 기록: 고른 맛 여러 개(tastes). 예전 형식(taste 한 개)도 받아요. 확인 뒤 지워서 아래 개수에 영향 없게.
  const qz = t => ({type: 'quiz', data: Object.assign({month: 12, purposes: ['me'], picks: ['hallabong']}, t)});
  r = await rest('POST', 'records?select=id,data', A.token, [qz({tastes: ['sweet', 'sour', 'sweet']}), qz({taste: 'aroma'})], 'return=representation');
  const qs = r.status === 201 ? r.j : [];
  check('기록 저장', '추천 기록: 맛 여러 개 저장(겹친 건 하나로)', qs.length === 2 && JSON.stringify(qs[0].data.tastes) === '["sweet","sour"]', JSON.stringify(qs[0] && qs[0].data.tastes));
  check('기록 저장', '추천 기록: 예전 형식(taste 한 개)도 받아요', qs.length === 2 && JSON.stringify(qs[1].data.tastes) === '["aroma"]', JSON.stringify(qs[1] && qs[1].data));
  r = await rest('POST', 'records', A.token, qz({tastes: ['any', 'sweet']}));
  const r9 = await rest('POST', 'records', A.token, qz({tastes: ['salty']}));
  check('기록 저장', "추천 기록: '잘 모르겠어요'+다른 맛, 없는 맛은 거절", r.status >= 400 && r9.status >= 400, 'HTTP ' + r.status + ', ' + r9.status);
  for (const q of qs) await rest('DELETE', 'records?id=eq.' + q.id, A.token);

  // ── 다른 기기 (새로 로그인한 별도 접속) ──
  r = await login(A.u, A.p); const A2 = r.j && r.j.access_token;
  check('다른 기기', '다른 접속에서 같은 계정으로 로그인', !!A2 && A2 !== A.token, 'HTTP ' + r.status);
  r = await rest('GET', 'records?select=id,type,data&order=created_at', A2);
  check('다른 기기', '기기 1에서 저장한 기록 3개가 그대로 보여요', r.status === 200 && r.j.length === 3 && r.j.map(x => x.id).sort().join() === mine.map(x => x.id).sort().join(), (r.j || []).map(x => x.type).join(', '));
  r = await rest('PATCH', 'records?id=eq.' + mine[0].id + '&select=data', A2, {data: {varietyId: 'hallabong', stars: 3, tried: true, memo: '고침'}}, 'return=representation');
  const r2 = await rest('GET', 'records?select=data&id=eq.' + mine[0].id, A.token);
  check('다른 기기', '기기 2에서 고친 별점이 기기 1에서도 보여요', r2.j && r2.j[0] && r2.j[0].data.stars === 3, '별점 ' + (r2.j && r2.j[0] && r2.j[0].data.stars));

  // ── 남의 데이터 ──
  r = await rest('GET', 'records?select=id', B.token);
  check('남의 데이터', 'B는 A의 기록을 읽을 수 없어요', r.status === 200 && r.j.length === 0, r.j && r.j.length + '개');
  r = await rest('PATCH', 'records?id=eq.' + mine[0].id + '&select=id', B.token, {data: {varietyId: 'hallabong', stars: 1}}, 'return=representation');
  check('남의 데이터', 'B는 A의 기록을 고칠 수 없어요', r.status === 200 && r.j.length === 0, '바뀐 행 ' + (r.j && r.j.length));
  r = await rest('DELETE', 'records?id=eq.' + mine[1].id + '&select=id', B.token, undefined, 'return=representation');
  check('남의 데이터', 'B는 A의 기록을 지울 수 없어요', r.status === 200 && r.j.length === 0, '지운 행 ' + (r.j && r.j.length));
  r = await rest('POST', 'records?select=user_id', B.token, {user_id: A.id, type: 'fav', data: {kind: 'variety', targetId: 'chh', name: '천혜향'}}, 'return=representation');
  check('남의 데이터', 'B가 A 이름으로 기록을 넣어도 B의 기록이 돼요', r.status >= 400 || (r.j && r.j[0] && r.j[0].user_id === B.id), 'HTTP ' + r.status);
  r = await rest('GET', 'profiles?select=username', B.token);
  check('남의 데이터', 'B는 다른 회원 정보를 볼 수 없어요(자기 것만)', r.status === 200 && r.j.length === 1 && r.j[0].username === B.u, JSON.stringify(r.j));
  r = await rest('PATCH', 'profiles?id=eq.' + B.id, B.token, {role: 'admin'});
  const r3 = await rest('GET', 'profiles?select=role', B.token);
  check('남의 데이터', 'B는 자기 구분을 관리자로 바꿀 수 없어요', r.status >= 400 && r3.j[0].role === 'user', 'HTTP ' + r.status);
  r = await rest('GET', 'records?select=id', null);
  const r4 = await rest('GET', 'profiles?select=id', null);
  check('남의 데이터', '로그인 안 한 사람은 기록·회원 정보를 못 읽어요', r.status >= 400 && r4.status >= 400, 'HTTP ' + r.status + ' / ' + r4.status);

  // ── 관리자 함수 ──
  for (const fn of ['admin_users', 'admin_stats']) {
    r = await rest('POST', 'rpc/' + fn, B.token, {});
    check('관리자 함수', '일반 계정이 ' + fn + ' 부르면 거절', r.status === 403 || (r.j && r.j.code === '42501'), 'HTTP ' + r.status + ' ' + (r.j && r.j.message || ''));
    r = await rest('POST', 'rpc/' + fn, null, {});
    check('관리자 함수', '로그인 안 하고 ' + fn + ' 부르면 거절', r.status >= 400, 'HTTP ' + r.status);
  }
  r = await rest('POST', 'rpc/admin_user_records', B.token, {target: A.id});
  check('관리자 함수', '일반 계정이 남의 기록(admin_user_records) 요청하면 거절', r.status >= 400, 'HTTP ' + r.status);
  r = await rest('POST', 'rpc/admin_save_service', B.token, {p_kind: 'farm', p_items: [], p_base: null, p_action: 'delete', p_item_id: 'x', p_fields: []});
  check('관리자 함수', '일반 계정이 서비스 데이터 저장 함수를 부르면 거절', r.status >= 400, 'HTTP ' + r.status);
  r = await rest('POST', 'service_data', B.token, {kind: 'farm', items: []});
  check('관리자 함수', '일반 계정이 서비스 데이터 표에 직접 쓰면 거절', r.status >= 400, 'HTTP ' + r.status);
  r = await rest('GET', 'service_data?select=kind,items', null);
  check('관리자 함수', '서비스 데이터는 누구나 읽을 수 있어요(공개 정보)', r.status === 200, 'HTTP ' + r.status);
  r = await rest('GET', 'service_data?select=updated_by', null);
  check('관리자 함수', '고친 관리자(updated_by)는 공개되지 않아요', r.status >= 400, 'HTTP ' + r.status);
  r = await rest('GET', 'admin_log?select=*', B.token);
  check('관리자 함수', '일반 계정은 관리자 활동 기록을 못 봐요', r.status === 200 && r.j.length === 0, (r.j || []).length + '개');

  // ── 로그아웃 ──
  r = await req('POST', '/auth/v1/logout', {token: A2});
  check('로그아웃', '로그아웃', r.status === 204, 'HTTP ' + r.status);

  console.log('| 묶음 | 확인한 것 | 결과 | 참고 |\n|---|---|---|---|');
  for (const x of rows) console.log('| ' + x.map(v => String(v).replace(/\|/g, '/')).join(' | ') + ' |');
  console.log('테스트 계정: ' + A.u + ', ' + B.u);
  if (fail) { console.log('FAIL: supabase ' + fail + ' / ' + rows.length); process.exit(1); }
  console.log('PASS: supabase ' + rows.length + ' checks');
})().catch(e => { console.error(e); process.exit(1); });
