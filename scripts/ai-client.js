// 귤도감 AI 연결 도구 — 보내기·기다리기·답 검사만 맡아요.
// 무엇을 보낼지(재료)는 index.html의 buildQuizAIInput()(추천 이유), buildTripAIInput()(장보기 추천)이 만들어요.
// 설정은 config.js, 고정 지시는 prompts/system-prompt.md, 구조는 docs/AI_구조.md
//
// 어떤 이유로든 실패하면 null을 돌려줘요. 그러면 화면은 지금의 고정 문구·규칙 추천을 그대로 써요.
//
// 맡는 일(task)            기능 켜기(config features)   답 형식
//  quiz_reasons   추천 이유   quizReasons                 { reasons: [{id, why, note}] }
//  trip_picks     장보기 추천  tripPicks                   { picks: [{id, title, why, tip}] }  제목 한 줄 → 이유 두 문장 → 꿀팁 한 줄
//  shop_chat      장보기 물어보기 shopChat                 { found, title, body, tip, sources }  제목 한 줄 → 근거 두 문장 → 꿀팁 한 줄
//                 (대화창에 직접 쓴 질문만. 답이 없거나 검사에 걸리면 대화창은 규칙으로 답해요)
(function(){
  const cfg = () => window.GYUL_AI_CONFIG || {};
  let promptFile = null;         // 시스템 프롬프트 파일은 한 번만 읽어요
  const cache = new Map();       // 같은 요청은 다시 보내지 않아요

  function isOn(feature){
    const c = cfg();
    return !!(c.enabled && c.endpoint && (!feature || (c.features && c.features[feature])));
  }

  // prompts/system-prompt.md 한 파일에 모든 지시가 있어요.
  // 맨 앞(공통) + "<!-- task: 이름 -->" 부터 다음 task 표시 전까지(그 일의 지시)만 골라 보내요.
  async function loadSystemPrompt(task){
    if (promptFile === null){
      const r = await fetch(cfg().systemPromptUrl || 'prompts/system-prompt.md', {cache:'no-cache'});
      if (!r.ok) throw new Error('system prompt ' + r.status);
      promptFile = await r.text();
    }
    const parts = promptFile.split(/<!--\s*task:\s*([\w-]+)\s*-->/);
    let text = parts[0];
    for (let i = 1; i < parts.length; i += 2) if (parts[i] === task) text += '\n' + parts[i + 1];
    if (text === parts[0] && parts.length > 1) throw new Error('system prompt: ' + task + ' 지시가 없어요');
    // 사람이 읽는 메모(<!-- -->)는 빼고 보내요
    return text.replace(/<!--[\s\S]*?-->/g, '').replace(/\n{3,}/g, '\n\n').trim();
  }

  // 요청 형식 — 중간 서버(endpoint)는 이 모양을 받아 AI에게 넘기고,
  // AI의 JSON 답을 그대로 돌려줘야 해요. (답 형식은 맨 위 표)
  // { task, version, system, input }
  // fresh: true 면 저장해 둔 답을 쓰지 않고 새로 받아요 ("다시 받기")
  async function send(task, input, fresh){
    const key = cfg().endpoint + '|' + task + ':' + JSON.stringify(input);
    if (!fresh && cache.has(key)) return cache.get(key);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), cfg().timeoutMs || 5000);
    try {
      const system = await loadSystemPrompt(task);
      const r = await fetch(cfg().endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({task, version: 1, system, input}),
        signal: ctrl.signal
      });
      if (!r.ok) throw new Error('endpoint ' + r.status);
      let data = await r.json();
      // 서버가 AI 답을 문자열로 넘겨준 경우도 받아 줘요
      if (typeof data === 'string') data = JSON.parse(data.replace(/^```(?:json)?|```$/g, '').trim());
      cache.set(key, data);
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  // 답 검사 — 통과한 귤만 돌려줘요. 걸린 귤은 빠지고, 화면은 그 귤만 고정 문구를 써요.
  function checkReasons(data, sentIds){
    const c = cfg();
    const blocked = (c.blockedPatterns || []).map(p => new RegExp(p));
    const bad = s => blocked.some(re => re.test(s));
    const out = {};
    const list = data && Array.isArray(data.reasons) ? data.reasons : [];
    for (const r of list){
      if (!r || !sentIds.includes(r.id) || out[r.id]) continue;
      const why = typeof r.why === 'string' ? r.why.trim() : '';
      const note = typeof r.note === 'string' ? r.note.trim() : '';
      if (!why || why.length > (c.maxReasonLength || 160)) continue;
      if (note.length > (c.maxNoteLength || 80)) continue;
      if (bad(why) || bad(note)) continue;
      out[r.id] = {why, note};
    }
    return out;
  }

  // 추천 이유 받기 — 실패하면 null
  async function quizReasons(input){
    if (!isOn('quizReasons')) return null;
    try {
      const data = await send('quiz_reasons', input);
      const ok = checkReasons(data, input.fruits.map(f => f.id));
      return Object.keys(ok).length ? ok : null;
    } catch (e) {
      if (window.console) console.warn('[귤도감 AI] 고정 문구로 대신 보여 줘요:', e && e.message);
      return null;
    }
  }

  // 장보기 추천 답 검사 — 보낸 후보 안에서 고른 것만, 날짜는 여행 날짜 안의 것만 받아요.
  // 시장 한 곳 = 제목 한 줄(title) → 이유 두 문장(why) → 꿀팁 한 줄(tip).
  // 제목·이유가 규칙에 안 맞는 시장은 빼고, 꿀팁만 안 맞으면 꿀팁만 지워요.
  // 통과한 시장이 적으면(후보 3곳 이상인데 3곳 미만) null → 화면은 규칙 추천을 그대로 보여 줘요.
  function checkTripPicks(data, input){
    const c = cfg();
    const blocked = (c.blockedPatterns || []).map(p => new RegExp(p));
    const bad = s => blocked.some(re => re.test(s));
    const ids = (input.candidates || []).map(m => m.id);
    const days = new Set((input.days || []).map(d => d.month + '-' + d.day));
    const datesOk = s => [...s.matchAll(/(\d{1,2})월\s*(\d{1,2})일/g)].every(m => days.has(+m[1] + '-' + +m[2]));
    const sentences = s => Math.max(1, (s.match(/[.?!](?=\s|$)/g) || []).length);
    const line = (v, max) => typeof v === 'string' && v.trim() && !/\n/.test(v.trim()) && v.trim().length <= max && !bad(v) && datesOk(v) ? v.trim() : '';
    const picks = [], seen = {};
    const list = data && Array.isArray(data.picks) ? data.picks : [];
    for (const p of list){
      if (!p || !ids.includes(p.id) || seen[p.id]) continue;
      const title = line(p.title, c.maxTripTitleLength || 22);
      const why = line(p.why, c.maxTripWhyLength || 90);
      if (!title || !why || sentences(why) > (c.maxTripWhySentences || 2)) continue;
      let tip = line(p.tip, c.maxTripTipLength || 45);
      // 피해야 할 표현 5: 유보 표현은 한 시장에 한 번만 — 이유에 있으면 꿀팁은 빼요
      const hedge = /안내돼요|확인해 주세요/;
      if (hedge.test(why) && hedge.test(tip)) tip = '';
      seen[p.id] = 1; picks.push({id: p.id, title, why, tip});
      if (picks.length >= (input.pickMax || 5)) break;
    }
    if (picks.length < Math.min(3, ids.length)) return null;
    return {picks};
  }

  // 장보기 추천 받기 — 실패하면 null (화면은 규칙 추천을 그대로 둬요)
  async function tripPicks(input, opts){
    if (!isOn('tripPicks')) return null;
    try {
      return checkTripPicks(await send('trip_picks', input, opts && opts.fresh), input);
    } catch (e) {
      if (window.console) console.warn('[귤도감 AI] 규칙 추천으로 대신 보여 줘요:', e && e.message);
      return null;
    }
  }

  // 장보기 물어보기 답 검사 — 하나라도 걸리면 null → 대화창은 규칙으로 답해요.
  //  - 제목·근거·꿀팁: 한 줄, 길이 제한, 물음표 없음(되묻기 금지), 막는 표현 없음
  //  - 날짜: 보낸 14일 장날(openDays)과 공휴일에 있는 날짜만
  //  - 시장 이름: 보낸 시장(markets)에 있는 이름만
  //  - sources: 보낸 재료의 id만. 저장된 정보로 답했다면(found) 비어 있으면 안 돼요
  //  - found가 false면 제목은 "저장된 정보에는 없어요"로 맞춰요
  function checkShopChat(data, input){
    const c = cfg(), NO = '저장된 정보에는 없어요';
    if (!data || typeof data !== 'object') return null;
    const blocked = (c.blockedPatterns || []).map(p => new RegExp(p));
    const dates = new Set([...(input.openDays || []).map(d => d.month + '-' + d.day),
      ...(input.holidays || []).map(h => { const p = String(h.date).split('-'); return +p[1] + '-' + +p[2]; })]);
    const datesOk = s => [...s.matchAll(/(\d{1,2})월\s*(\d{1,2})일/g)].every(m => dates.has(+m[1] + '-' + +m[2]));
    const names = (input.markets || []).map(m => String(m.name).replace(/\s/g, ''));
    const GENERIC = ['전통시장', '오일시장', '매일시장'];
    const marketsOk = s => [...s.replace(/\s/g, ' ').matchAll(/[가-힣]+(?:오일시장|시장)/g)]
      .every(m => GENERIC.includes(m[0]) || names.some(n => n.includes(m[0]) || m[0].includes(n)));
    const sentences = s => Math.max(1, (s.match(/[.?!](?=\s|$)/g) || []).length);
    let found = data.found !== false;
    const bad = s => found ? blocked.some(re => re.test(s)) : /\d[\d,]*\s*원/.test(s);
    const line = (v, max) => typeof v === 'string' && v.trim() && !/\n/.test(v.trim()) && v.trim().length <= max
      && !/[?？]/.test(v) && !bad(v) && datesOk(v) && marketsOk(v) ? v.trim() : '';
    let title = typeof data.title === 'string' ? data.title.trim() : '';
    if (title.startsWith(NO)) { found = false; title = NO; }
    title = found ? line(title, c.maxChatTitleLength || 24) : NO;
    const body = line(data.body, c.maxChatBodyLength || 100);
    if (!title || !body || sentences(body) > 2) return null;
    const tip = data.tip ? line(data.tip, c.maxChatTipLength || 45) : '';
    const known = new Set([...(input.markets || []), ...(input.guide || []), ...(input.faq || []), ...(input.outOfScope || [])].map(x => x.id));
    const sources = Array.isArray(data.sources) ? data.sources.filter(x => typeof x === 'string') : [];
    if (sources.some(id => !known.has(id))) return null;
    if (found && !sources.length) return null;
    return {found, title, body, tip, sources};
  }

  // 장보기 물어보기 답 받기 — 실패하면 null (대화창은 규칙으로 답해요)
  async function shopChat(input){
    if (!isOn('shopChat')) return null;
    try {
      return checkShopChat(await send('shop_chat', input), input);
    } catch (e) {
      if (window.console) console.warn('[귤도감 AI] 대화창은 규칙으로 답해요:', e && e.message);
      return null;
    }
  }

  window.GyulAI = {isOn, quizReasons, checkReasons, tripPicks, checkTripPicks, shopChat, checkShopChat};
})();
