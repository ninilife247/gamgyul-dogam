/* 귤도감 관리자 메뉴 (admin.html)
 *
 * - 화면에 보이는 모든 데이터는 /api/admin/* 에서 받아요. 서버가 요청마다 관리자인지 다시 확인해요.
 * - 비밀번호(해시 포함)는 서버가 아예 보내지 않아요. 회원 기록의 자유 메모도 "메모 있음"으로만 와요.
 * - 서비스 데이터는 "바뀐 내용 확인하기 → 네, 저장할게요" 두 단계를 거쳐야 저장돼요.
 */
'use strict';
(function () {
  const A = {view: 'users', me: '', users: [], open: '', recs: {}, stats: null, kind: 'farm', data: null, form: null, confirm: null, msg: '', busy: false};
  const main = document.getElementById('adminMain');
  const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const day = iso => { const d = new Date(iso); return iso && !isNaN(d) ? d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.' : '없음'; };
  const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
  const T_LABEL = {taste: '맛 기록', buy: '구매 기록', custom: '직접 추가한 품종', quiz: '추천 기록', trip: '장보기 계획', fav: '찜'};
  const FAV = {variety: '품종', market: '시장', farm: '체험 농장'};
  const TASTE = {sweet: '단맛', sour: '새콤한 맛', aroma: '향', any: '상관없음'};
  const STAY = {jeju: '제주시 쪽', sgp: '서귀포 쪽', east: '동쪽', west: '서쪽', all: '정하지 않음'};

  async function api(method, url, body) {
    if (window.GYUL_DB && window.GYUL_DB.on) { const j = await window.GYUL_DB.call(method, url, body); if (j.status === 401 || j.status === 403) deny(j.error); return j; }
    const o = {method, credentials: 'same-origin', headers: {}};
    if (body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.headers['X-Gyul'] = '1'; o.body = JSON.stringify(body); }
    let r, j = {};
    try { r = await fetch(url, o); } catch (e) { return {ok: false, status: 0, error: '테스트 서버에 연결하지 못했어요.'}; }
    try { j = await r.json(); } catch (e) { j = {}; }
    if (!j || typeof j !== 'object' || Array.isArray(j)) j = {}; // 서버가 없는 곳은 "404" 같은 글자만 보내요
    j.status = r.status; if (j.ok === undefined) j.ok = r.ok;
    if (r.status === 401 || r.status === 403) deny(j.error);
    return j;
  }
  // 중간에 관리자에서 빠지거나 로그아웃되면 화면을 비워요.
  function deny(msg) {
    A.users = []; A.recs = {}; A.stats = null; A.data = null;
    document.getElementById('adminTabs').hidden = true;
    main.innerHTML = '<div class="card admin-deny"><h2 class="h2">관리자만 볼 수 있어요</h2><p>' + esc(msg || '관리자 계정으로 로그인해야 해요.') + '</p><a class="go" href="./">귤도감으로 돌아가기</a></div>';
    throw new Error('deny');
  }
  const note = () => A.msg ? '<p class="auth-msg" role="alert">' + esc(A.msg) + '</p>' : '';

  /* ── 회원 목록 · 회원별 이용 기록 ── */
  function recSummary(r, names) {
    const d = r.data, V = id => names[id] || id;
    switch (r.type) {
      case 'taste': return V(d.varietyId) + ' · 별점 ' + (d.stars || 0) + '개' + (d.tried ? ' · 먹어봤어요' : '');
      case 'buy': return (d.varietyName || V(d.varietyId)).split(' (')[0] + ' · ' + d.date + ' · ' + won(d.price) + (d.kg ? ' · ' + d.kg + 'kg' : '') + (d.shop ? ' · ' + d.shop : '');
      case 'custom': return d.name + ' · ' + d.months[0] + '월~' + d.months[1] + '월';
      case 'quiz': return d.month + '월 · ' + (d.tastes || [d.taste]).map(t => TASTE[t] || t).join('+') + ' · 추천: ' + d.picks.map(V).join(', ');
      case 'trip': return d.start + ' 도착 · ' + d.nights + '박 · ' + (STAY[d.stay] || d.stay) + ' · 오일장 ' + d.days.reduce((n, x) => n + x.markets.length, 0) + '곳';
      case 'fav': return (FAV[d.kind] || d.kind) + ' · ' + (d.name || d.targetId);
    }
    return '';
  }
  function usersHtml() {
    if (!A.users.length) return '<div class="empty">가입자가 없어요.</div>';
    return '<p class="tag">비밀번호는 서버가 보내지 않아서 이 화면 어디에도 없어요. 기록의 메모는 "메모 있음"으로만 보여요.</p><ul class="card rec-list">' + A.users.map(u => {
      const op = A.open === u.id, R = A.recs[u.id];
      let body = '';
      if (op) {
        if (!R) body = '<p class="tag">불러오는 중이에요.</p>';
        else if (!R.records.length) body = '<div class="empty">남긴 기록이 없어요.</div>';
        else body = '<ul class="admin-recs">' + R.records.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).map(r =>
          '<li><span class="mk-badge">' + T_LABEL[r.type] + '</span> ' + esc(recSummary(r, R.names)) + (r.data.hasMemo ? ' <small class="tag">· 메모 있음 (내용은 보이지 않아요)</small>' : '') + ' <small class="tag">· ' + day(r.updatedAt) + '</small></li>').join('') + '</ul>';
      }
      const by = Object.keys(T_LABEL).filter(k => u.byType[k]).map(k => T_LABEL[k] + ' ' + u.byType[k]).join(' · ');
      return '<li class="rec-row"><div class="rec-head"><div class="rec-t"><span class="mk-badge">' + (u.role === 'admin' ? '관리자' : '일반') + '</span><b>' + esc(u.username) + '</b>'
        + '<small>가입 ' + day(u.createdAt) + ' · 마지막 로그인 ' + day(u.lastLoginAt) + ' · 기록 ' + u.recordCount + '개' + (by ? ' (' + by + ')' : '') + '</small></div>'
        + '<div class="rec-btns"><button class="chip" data-a="recs" data-id="' + esc(u.id) + '" aria-expanded="' + op + '">' + (op ? '닫기' : '이용 기록 보기') + '</button></div></div>' + body + '</li>';
    }).join('') + '</ul>';
  }
  async function loadUsers() { const j = await api('GET', '/api/admin/users'); A.users = j.ok ? j.users : []; A.msg = j.ok ? '' : j.error || '회원 목록을 불러오지 못했어요.'; }
  async function toggleRecs(id) {
    A.open = A.open === id ? '' : id; draw();
    if (A.open && !A.recs[id]) { const j = await api('GET', '/api/admin/users/' + id + '/records'); A.recs[id] = j.ok ? j : {records: [], names: {}}; if (!j.ok) A.msg = j.error || ''; draw(); }
  }

  /* ── 전체 통계 ── */
  function table(title, rows, cols, foot) {
    if (!rows || !rows.length) return '<div class="card admin-stat"><h3 class="nm">' + title + '</h3><p class="tag">아직 기록이 없어요.</p></div>';
    return '<div class="card admin-stat"><h3 class="nm">' + title + '</h3><table class="admin-table"><thead><tr>' + cols.map(c => '<th scope="col">' + c[0] + '</th>').join('') + '</tr></thead><tbody>'
      + rows.map(r => '<tr>' + cols.map((c, i) => (i ? '<td>' : '<th scope="row">') + esc(c[1](r)) + (i ? '</td>' : '</th>')).join('') + '</tr>').join('') + '</tbody></table>' + (foot ? '<p class="tag">' + foot + '</p>' : '') + '</div>';
  }
  function statsHtml() {
    const s = A.stats; if (!s) return '<div class="empty">불러오는 중이에요.</div>';
    const cnt = [['이름', r => r.name], ['횟수', r => r.count], ['사람 수', r => r.people]];
    const tiles = [['가입자', s.users.total + '명', '관리자 ' + s.users.admin + ' · 일반 ' + s.users.user], ['최근 7일', '가입 ' + s.users.joined7d + '명', '로그인 ' + s.users.active7d + '명'], ['저장된 기록', s.records.total + '개', Object.keys(T_LABEL).map(k => T_LABEL[k] + ' ' + (s.records.byType[k] || 0)).join(' · ')]];
    const months = Object.keys(s.buyByMonth).map(Number).sort((a, b) => a - b).map(m => ({name: m + '월', count: s.buyByMonth[m]}));
    return '<p class="tag">로그인해서 쓴 사람의 기록만 세요. 로그인 없이 쓴 사람은 기록을 남기지 않아서 통계에 없어요. 모두 합친 숫자예요.</p>'
      + '<div class="admin-tiles">' + tiles.map(t => '<div class="card admin-tile"><span class="tag">' + t[0] + '</span><b>' + esc(t[1]) + '</b><small class="tag">' + esc(t[2]) + '</small></div>').join('') + '</div>'
      + '<div class="admin-stats">'
      + table('많이 찜한 품종', s.favVariety, cnt) + table('많이 찜한 시장', s.favMarket, cnt) + table('많이 찜한 체험 농장', s.favFarm, cnt)
      + table('추천에 많이 나온 귤', s.quizPicks, cnt) + table('품종별 평균 별점', s.stars, [['품종', r => r.name], ['평균', r => r.avg + '점'], ['별점 수', r => r.count]])
      + table('달마다 구매 기록', months, [['달', r => r.name], ['건수', r => r.count]])
      + table('품종별 kg당 평균 가격', s.buyPrice, [['품종', r => r.name], ['kg당', r => won(r.perKg)], ['건수', r => r.count]], '사용자가 적은 값이라 공식 시세가 아니에요.')
      + table('장보기 계획의 머무는 곳', s.tripStays, cnt)
      + '</div>';
  }

  /* ── 서비스 데이터 ── */
  const KIND_LIST = [['farm', '체험 농장'], ['market', '시장 (장보기 계획)']];
  function toInput(f, v) { if (f.t === 'bool') return v === true; if (v === null || v === undefined) return ''; if (f.t === 'list') return v.join('\n'); if (Array.isArray(v)) return v.join(', '); return String(v); }
  function fieldHtml(f, val) {
    const id = 'f_' + f.k, lab = '<label for="' + id + '">' + esc(f.label) + (f.req ? ' <span class="tag">(꼭 넣기)</span>' : '') + '</label>';
    if (f.t === 'bool') return '<label class="admin-check"><input type="checkbox" id="' + id + '" name="' + f.k + '"' + (val ? ' checked' : '') + '> ' + esc(f.label) + '</label>';
    if (f.t === 'select') return lab + '<select id="' + id + '" name="' + f.k + '">' + (f.req && !val ? '<option value="">고르기</option>' : '') + f.opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(val) === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    if (f.t === 'list') return lab + '<textarea id="' + id + '" name="' + f.k + '" rows="3">' + esc(val) + '</textarea>';
    const im = f.t === 'int' ? ' inputmode="numeric"' : f.t === 'url' ? ' inputmode="url"' : '';
    return lab + '<input id="' + id + '" name="' + f.k + '" value="' + esc(val) + '"' + im + (f.max ? ' maxlength="' + f.max + '"' : '') + '>';
  }
  function dataHtml() {
    const chips = '<div class="chips" role="group" aria-label="데이터 종류">' + KIND_LIST.map(k => '<button class="chip" data-a="kind" data-k="' + k[0] + '" aria-pressed="' + (A.kind === k[0]) + '">' + k[1] + '</button>').join('') + '</div>';
    const D = A.data; if (!D) return chips + '<div class="empty">불러오는 중이에요.</div>';
    if (A.confirm) return chips + confirmHtml();
    if (A.form) {
      const F = A.form, add = F.action === 'add';
      return chips + '<form class="card auth-form admin-form" id="adminForm" novalidate><h3 class="nm">' + (add ? D.label + ' 새로 추가' : esc(F.values.name || F.id) + ' 고치기') + '</h3>'
        + (add ? '<label for="f__id">아이디 <span class="tag">(꼭 넣기 · 영어 소문자·숫자·붙임표, 만든 뒤에는 바꿀 수 없어요)</span></label><input id="f__id" name="_id" value="' + esc(F.id) + '" maxlength="40" autocapitalize="none" spellcheck="false">' : '<p class="tag">아이디 ' + esc(F.id) + ' (바꿀 수 없어요. 회원의 찜·장보기 기록이 이 아이디로 이어져 있어요.)</p>')
        + D.fields.map(f => fieldHtml(f, F.values[f.k])).join('') + note()
        + '<div class="chips"><button class="go" type="submit">바뀐 내용 확인하기</button><button class="chip" type="button" data-a="cancel">취소</button></div></form>';
    }
    const head = '<div class="card auth-bar"><div><p><b>' + esc(D.label) + ' ' + D.items.length + '곳</b> · 원래 파일 ' + esc(D.file) + '</p><p class="tag">'
      + (D.edited ? '관리자가 고친 목록을 쓰는 중이에요 (' + day(D.updatedAt) + ', ' + esc(D.updatedBy) + '). 원래 파일은 그대로예요.' : '원래 파일 내용 그대로예요.')
      + (window.GYUL_DB && window.GYUL_DB.on ? ' 고친 내용은 Supabase에 저장되고, 귤도감 화면을 새로고침하면 보여요.' : ' 고친 내용은 이 테스트 서버에서만 보이고 공개 사이트에는 반영되지 않아요.') + '</p></div><button class="go" data-a="add">새로 추가</button>'
      + (D.edited ? '<button class="chip" data-a="reset">원래 파일로 되돌리기</button>' : '') + '</div>';
    return chips + head + note() + '<ul class="card rec-list">' + D.items.map(it => '<li class="rec-row"><div class="rec-head"><div class="rec-t"><b>' + esc(it.name) + '</b><small>' + esc(it.id) + ' · ' + esc(it.addr || '') + '</small></div>'
      + '<div class="rec-btns"><button class="chip" data-a="edit" data-id="' + esc(it.id) + '">고치기</button><button class="del" data-a="del" data-id="' + esc(it.id) + '">지우기</button></div></div></li>').join('') + '</ul>';
  }
  function confirmHtml() {
    const C = A.confirm, act = {add: '추가할까요?', edit: '이렇게 바꿀까요?', delete: '이 항목을 지울까요?', reset: '원래 파일로 되돌릴까요?'}[C.action];
    let body = '';
    if (C.action === 'reset') body = '<p>관리자가 고친 내용을 모두 버리고 ' + esc(A.data.file) + ' 의 원래 목록으로 돌아가요. 지금 ' + C.resetInfo.now + '곳 → 원래 ' + C.resetInfo.original + '곳이에요.</p>';
    else body = '<table class="admin-table admin-diff"><thead><tr><th scope="col">항목</th>' + (C.action !== 'add' ? '<th scope="col">지금</th>' : '') + (C.action !== 'delete' ? '<th scope="col">바꿀 값</th>' : '') + '</tr></thead><tbody>'
      + C.changes.map(c => '<tr><th scope="row">' + esc(c.label) + '</th>' + (C.action !== 'add' ? '<td>' + esc(c.before) + '</td>' : '') + (C.action !== 'delete' ? '<td>' + esc(c.after) + '</td>' : '') + '</tr>').join('') + '</tbody></table>';
    const refs = C.refs && C.refs.records ? '<p class="auth-msg">회원 기록 ' + C.refs.records + '개(' + C.refs.people + '명)가 이 항목을 가리켜요. ' + (C.action === 'delete' ? '지우면 그 기록에는 이름 대신 아이디가 보일 수 있어요.' : '') + '</p>' : '';
    return '<div class="card admin-confirm" role="alertdialog" aria-labelledby="cfH"><h3 class="nm" id="cfH" tabindex="-1">' + act + '</h3>' + body + refs
      + '<p class="tag">' + (C.action === 'delete' || C.action === 'reset' ? '되돌리려면 다시 추가하거나 고쳐야 해요.' : '저장하면 이 서버의 귤도감 화면에 바로 쓰여요.') + ' 확인은 5분 안에 해 주세요.</p>' + note()
      + '<div class="chips"><button class="go" data-a="commit">' + (C.action === 'delete' ? '네, 지울게요' : C.action === 'reset' ? '네, 되돌릴게요' : '네, 저장할게요') + '</button>'
      + (A.form ? '<button class="chip" data-a="back">다시 고치기</button>' : '') + '<button class="chip" data-a="cancel">취소</button></div></div>';
  }
  async function loadData() { A.data = null; draw(); const j = await api('GET', '/api/admin/data/' + A.kind); A.data = j.ok ? j : null; if (!j.ok) A.msg = j.error || '데이터를 불러오지 못했어요.'; }
  function readForm() {
    const fm = document.getElementById('adminForm'), v = {};
    for (const f of A.data.fields) { const el = fm.elements[f.k]; v[f.k] = f.t === 'bool' ? el.checked : el.value; }
    if (A.form.action === 'add') A.form.id = fm.elements._id.value.trim();
    A.form.values = v;
  }
  async function preview(body) {
    if (A.busy) return; A.busy = true; A.msg = '';
    const j = await api('POST', '/api/admin/data/' + A.kind + '/preview', body);
    A.busy = false;
    if (!j.ok) { A.msg = j.error || '확인하지 못했어요.'; draw(); return; }
    A.confirm = j; A.msg = ''; draw();
    const h = document.getElementById('cfH'); if (h) h.focus();
  }
  async function commit() {
    if (A.busy || !A.confirm) return; A.busy = true;
    const j = await api('POST', '/api/admin/data/' + A.kind + '/commit', {token: A.confirm.token});
    A.busy = false;
    if (!j.ok) { A.msg = j.error || '저장하지 못했어요.'; A.confirm = null; draw(); return; }
    const done = {add: '추가했어요.', edit: '고쳤어요.', delete: '지웠어요.', reset: '원래 파일로 되돌렸어요.'}[A.confirm.action];
    A.confirm = null; A.form = null; await loadData();
    A.msg = done + ' 귤도감 화면은 새로고침하면 바뀐 내용이 보여요.'; draw();
  }

  /* ── 그리기 ── */
  function draw() {
    document.querySelectorAll('#adminTabs .tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.view === A.view)));
    const h = {users: '회원 목록', stats: '전체 통계', data: '서비스 데이터'}[A.view];
    const sub = {users: '가입자의 아이디, 구분, 가입한 날, 기록 개수를 보고, 회원마다 남긴 기록을 열어 볼 수 있어요.', stats: '기능별로 얼마나 쓰는지 합친 숫자로 봐요.', data: '체험 농장과 시장 정보를 추가·수정·삭제해요. 저장하기 전에 한 번 더 확인해요.'}[A.view];
    main.innerHTML = '<h2 class="h2">' + h + '</h2><p class="tag">' + sub + ' · ' + esc(A.me) + ' 관리자로 보는 중</p>'
      + (A.view === 'users' ? note() + usersHtml() : A.view === 'stats' ? note() + statsHtml() : dataHtml());
  }
  async function go(view) {
    A.view = view; A.msg = ''; A.form = null; A.confirm = null; draw();
    try {
      if (view === 'users') await loadUsers();
      else if (view === 'stats') { const j = await api('GET', '/api/admin/stats'); A.stats = j.ok ? j.stats : null; if (!j.ok) A.msg = j.error || ''; }
      else await loadData();
      draw();
    } catch (e) { /* deny() 가 화면을 바꿨어요 */ }
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    const run = p => Promise.resolve(p).catch(() => {});
    if (d.view) return run(go(d.view));
    switch (d.a) {
      case 'recs': return run(toggleRecs(d.id));
      case 'kind': A.kind = d.k; A.form = null; A.confirm = null; A.msg = ''; return run(loadData().then(draw));
      case 'add': A.form = {action: 'add', id: '', values: {}}; A.msg = ''; draw(); { const f = document.getElementById('f__id'); if (f) f.focus(); } return;
      case 'edit': { const it = A.data.items.find(x => x.id === d.id); if (!it) return; const v = {}; A.data.fields.forEach(f => { v[f.k] = toInput(f, it[f.k]); }); A.form = {action: 'edit', id: it.id, values: v}; A.msg = ''; draw(); return; }
      case 'del': A.form = null; return run(preview({action: 'delete', id: d.id}));
      case 'reset': A.form = null; return run(preview({action: 'reset'}));
      case 'commit': return run(commit());
      case 'back': A.confirm = null; A.msg = ''; draw(); return;
      case 'cancel': A.confirm = null; A.form = null; A.msg = ''; draw(); return;
    }
  });
  document.addEventListener('submit', e => {
    if (!e.target || e.target.id !== 'adminForm') return;
    e.preventDefault(); readForm();
    Promise.resolve(preview({action: A.form.action, id: A.form.id, item: A.form.values})).catch(() => {});
  });

  // 처음: 서버에 관리자인지 물어봐요. 아니면 아무 데이터도 받지 않고 끝나요.
  api('GET', '/api/admin/me').then(j => {
    if (!j.ok) return deny(j.status === 0 || j.status === 404 ? '관리자 메뉴는 내 컴퓨터 테스트 서버(node tools/gyul-server.cjs)에서만 열려요.' : j.error);
    A.me = j.user.username; document.getElementById('adminTabs').hidden = false; return go('users');
  }).catch(() => {});
})();
