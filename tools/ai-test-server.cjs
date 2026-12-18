// 귤도감 AI 테스트 서버 (내 컴퓨터 전용)
// - 사이트(http://localhost:5173)가 보낸 AI 요청을 받아 tools/ai-queue/ 에 요청 파일로 적어요.
// - Claude Code의 하위 에이전트가 그 파일을 읽고, prompts/system-prompt.md 를 지시로 삼아 답 파일을 써요.
// - 서버는 답 파일이 생기면 그 내용을 사이트에 돌려줘요.
// 실행: node tools/ai-test-server.cjs   →  http://localhost:5174
// 구조 설명: docs/AI_테스트.md
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 5174;
const ROOT = path.join(__dirname, '..');
const QUEUE = path.join(__dirname, 'ai-queue');
const DONE = path.join(QUEUE, 'done');
const WAIT_MS = 180000;            // 하위 에이전트 답을 최대 3분 기다려요
const ALLOW = ['http://localhost:5173', 'http://127.0.0.1:5173'];
fs.mkdirSync(DONE, {recursive: true});

const now = () => new Date().toLocaleTimeString('ko-KR', {hour12: false});
const log = (...a) => console.log('[' + now() + ']', ...a);
const pending = () => fs.readdirSync(QUEUE).filter(f => /^req-.*\.json$/.test(f)).length;

function cors(req, res){
  const o = req.headers.origin;
  if (ALLOW.includes(o)) res.setHeader('Access-Control-Allow-Origin', o);
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}
function send(res, code, obj){
  res.writeHead(code, {'Content-Type': 'application/json; charset=utf-8'});
  res.end(JSON.stringify(obj));
}

function waitForAnswer(id){
  const file = path.join(QUEUE, 'res-' + id + '.json');
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      if (fs.existsSync(file)){
        // 에이전트가 쓰는 중일 수 있어 잠깐 기다렸다가 읽어요
        setTimeout(() => {
          try { resolve(JSON.parse(fs.readFileSync(file, 'utf8'))); }
          catch (e) { reject(new Error('답 파일이 JSON이 아니에요: ' + e.message)); }
        }, 150);
        return;
      }
      if (Date.now() - start > WAIT_MS) return reject(new Error('시간 초과 — 하위 에이전트가 실행 중인지 확인하세요'));
      setTimeout(tick, 300);
    };
    tick();
  });
}

const server = http.createServer((req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS'){ res.writeHead(204); return res.end(); }

  if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/health'))){
    const alive = fs.existsSync(path.join(QUEUE, 'agent-alive'));
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    return res.end(`<!doctype html><meta charset="utf-8"><title>귤도감 AI 테스트 서버</title>
<body style="font-family:sans-serif;padding:24px;line-height:1.6">
<h1>귤도감 AI 테스트 서버</h1>
<p>상태: 켜져 있어요 (포트 ${PORT})</p>
<p>하위 에이전트: ${alive ? '대기 중 (요청을 기다리고 있어요)' : '<b>아직 연결 안 됨</b>'}</p>
<p>기다리는 요청: ${pending()}개 · 처리한 요청: ${fs.readdirSync(DONE).filter(f => f.startsWith('res-')).length}개</p>
<p>사이트: <a href="http://localhost:5173/">http://localhost:5173/</a> → "뭘 살지 모르겠어요"(추천 이유) 또는 <a href="http://localhost:5173/#market">사러 가기 → 계획 세우기</a>(장보기 추천), <a href="http://localhost:5173/index.html#chat">장보기 물어보기 대화창</a>(직접 질문 쓰기)에서 시험해 보세요.</p>
</body>`);
  }

  if (req.method === 'POST' && req.url === '/api/gyul-ai'){
    let body = '';
    req.on('data', c => { body += c; if (body.length > 200000) req.destroy(); });
    req.on('end', async () => {
      let data;
      try { data = JSON.parse(body); } catch { return send(res, 400, {error: 'JSON이 아니에요'}); }
      const okQuiz = data.task === 'quiz_reasons' && data.input && Array.isArray(data.input.fruits);
      const okTrip = data.task === 'trip_picks' && data.input && Array.isArray(data.input.candidates);
      const okChat = data.task === 'shop_chat' && data.input && typeof data.input.question === 'string' && Array.isArray(data.input.markets);
      if (!okQuiz && !okTrip && !okChat) return send(res, 400, {error: '알 수 없는 요청 형식이에요'});
      const id = Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      const reqFile = path.join(QUEUE, 'req-' + id + '.json');
      // 지시문(system)은 에이전트가 prompts/system-prompt.md 원본에서 직접 읽으므로 저장하지 않아요
      fs.writeFileSync(reqFile, JSON.stringify({id, task: data.task, version: data.version, input: data.input}, null, 2));
      if (okQuiz) log('요청 받음', id, '[추천 이유] 귤:', data.input.fruits.map(f => f.name).join(', '), data.input.note ? '· 한 줄: ' + data.input.note : '');
      else if (okChat) log('요청 받음', id, '[장보기 물어보기] 질문:', data.input.question.slice(0, 120));
      else log('요청 받음', id, '[장보기 추천]', data.input.trip.start + '~' + data.input.trip.end, data.input.trip.stayLabel, data.input.trip.whenLabel, '· 후보', data.input.candidates.length + '곳');
      try {
        const answer = await waitForAnswer(id);
        fs.renameSync(reqFile, path.join(DONE, 'req-' + id + '.json'));
        fs.renameSync(path.join(QUEUE, 'res-' + id + '.json'), path.join(DONE, 'res-' + id + '.json'));
        log('답 보냄', id);
        send(res, 200, answer);
      } catch (e) {
        log('실패', id, e.message);
        try { fs.renameSync(reqFile, path.join(DONE, 'req-' + id + '.timeout.json')); } catch {}
        send(res, 504, {error: e.message});
      }
    });
    return;
  }
  send(res, 404, {error: '없는 주소예요'});
});

server.requestTimeout = WAIT_MS + 30000;
server.listen(PORT, () => {
  log('귤도감 AI 테스트 서버가 켜졌어요 → http://localhost:' + PORT);
  log('요청 대기열:', QUEUE);
});
