# AI 추천 이유 — 내 컴퓨터에서 시험하기

> 실제 AI 서비스 대신 **Claude Code 하위 에이전트**가 AI 역할을 맡아요. API 키가 필요 없어요.
> 전체 구조: [AI_구조.md](AI_구조.md)

## 흐름

```
 사이트 http://localhost:5173  ("뭘 살지 모르겠어요"에서 맛·누가 먹는지 고르기)
   │  config.js → endpoint: http://localhost:5174/api/gyul-ai
   │  화면: "AI가 추천 이유를 쓰고 있어요…" 로딩 표시 + 고정 문구는 그대로
   ▼
 테스트 서버 tools/ai-test-server.cjs  (포트 5174)
   │  요청을 tools/ai-queue/req-<번호>.json 파일로 적고 답 파일을 기다림 (최대 3분)
   ▼
 하위 에이전트 (Claude Code)
   │  prompts/system-prompt.md 를 지시로 읽고, req 파일의 재료 안에서만
   │  res-<번호>.json 에 {"reasons":[…]} 를 씀
   ▼
 테스트 서버 → 사이트에 답 전달
   ▼
 scripts/ai-client.js 검사(보낸 귤·글자 수·금지어) → 통과한 이유만 화면에 표시
```

## 파일

| 파일 | 역할 | GitHub |
|---|---|---|
| `tools/ai-test-server.cjs` | 테스트 서버. 요청을 파일로 넘기고 답을 돌려줌. `localhost:5173`에서 온 요청만 받음 | 올라감 |
| `tools/ai-queue/` | 요청·답 파일 (`done/`에 기록이 쌓임) | 안 올라감 |
| `config.js` | 테스트용으로 `enabled: true`, 테스트 서버 주소, 기다리는 시간 3분 | 안 올라감 |
| `.claude/launch.json` | `gyul-ai-test` 실행 설정 | 안 올라감 |

## 켜는 순서

1. Claude Code에서 "AI 테스트 서버 켜 줘"라고 하거나, 터미널에서 `node tools/ai-test-server.cjs`
2. Claude Code에게 하위 에이전트를 띄워 달라고 해요. 서버 첫 화면(http://localhost:5174)에 "하위 에이전트: 대기 중"이 보이면 준비 끝.
3. http://localhost:5173 → 첫 화면 "뭘 살지 모르겠어요" → 맛·누가 먹는지 고르기. 3번 칸에 한 줄 사정을 쓰고 엔터를 치면 그 내용으로 다시 써 줘요.

## 끄기

- 하위 에이전트: `tools/ai-queue/stop` 파일을 만들면 멈춰요. 요청이 1시간 없거나 40개를 처리해도 스스로 끝나요.
- 테스트를 끝내고 사이트를 원래대로: `config.js`에서 `enabled: false`, `endpoint: ''`, `timeoutMs: 5000`.

## 알아 둘 점

- 하위 에이전트가 꺼져 있으면 3분 뒤 시간 초과 → 고정 문구 그대로 보여요.
- 하위 에이전트는 실제 서비스용 AI와 답하는 방식이 다를 수 있어요. 말투·규칙 시험용이에요.
- 같은 조건을 다시 고르면 저장해 둔 답을 바로 보여 줘요 (새로 고침하면 다시 물어봐요).

## 장보기 추천도 시험하기 (2026-12-17)

- 테스트 서버는 `task`가 `trip_picks`인 요청도 받아요. 로그에 `[장보기 추천]`으로 찍혀요.
- 시험 주소: http://localhost:5173/#market → **계획 세우기** → 질문 4개 → 결과 받기
- 결과 화면의 추천 시장 위에 "AI가 장보기 추천을 고르고 있어요" 로딩 줄이 보이고, 그동안은 규칙 추천이 그대로 보여요. 답이 오면 목록이 AI 추천(제목 → 이유 두 문장 → 꿀팁)으로 바뀌어요.
- 하위 에이전트는 요청마다 `prompts/system-prompt.md`를 새로 읽어서 `trip_picks` 구역만 따라요. 프롬프트를 고치면 다음 요청부터 바로 반영돼요.
- 끝나면 `config.js`를 `감귤도감_백업/config_연결안함_장보기.js`로 되돌리세요 (enabled false).

## 장보기 물어보기 대화창도 시험하기 (2026-12-18)

- 테스트 서버는 `task`가 `shop_chat`인 요청도 받아요. 로그에 `[장보기 물어보기] 질문: …`으로 찍혀요.
- 시험 주소: http://localhost:5173/index.html#chat → 입력 칸에 **직접 질문을 쓰고 보내기**. 질문 버튼은 늘 규칙으로 답해서 AI를 부르지 않아요.
- "저장된 정보에서 찾고 있어요"가 보이는 동안 하위 에이전트가 `prompts/system-prompt.md`의 `shop_chat` 구역을 따라 답을 써요(보통 수십 초). "기다리지 않고 바로 보기"를 누르면 규칙 답을 바로 볼 수 있어요.
- 답이 `scripts/ai-client.js`의 `checkShopChat` 검사에 걸리면(물음표·없는 시장·없는 날짜·모르는 출처 등) 화면은 "AI 답을 받지 못해서 규칙으로 답해요"와 규칙 답을 보여 줘요. 하위 에이전트가 쓴 답은 `tools/ai-queue/done/res-*.json`에서 볼 수 있어요.
