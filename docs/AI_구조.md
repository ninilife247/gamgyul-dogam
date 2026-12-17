# AI 추천 이유 — 파일 구조와 흐름

> 기능 정의: [AI_추천이유.md](AI_추천이유.md) · 재료 정리: [AI_참고자료.md](AI_참고자료.md)
> 현재 상태: **연결 안 함** (`config.js`의 `enabled: false`) → 사이트는 예전과 똑같이 고정 문구로 동작해요.

## 1. 한눈에 보기

```
 ┌──────────────── 사용자 휴대폰·PC (귤도감 웹사이트) ────────────────┐
 │                                                                   │
 │   config.js ─────────────┐  ← AI 연결 설정 (켜기/끄기, 서버 주소)  │
 │                          │                                        │
 │   prompts/               │                                        │
 │   system-prompt.md ──────┤  ← 매번 같은 고정 지시 (역할·말투·형식) │
 │                          ▼                                        │
 │   index.html ──▶ scripts/ai-client.js ──────────────┐             │
 │   · 추천 귤 3개 고르기    · 보내기 / 5초 기다리기     │             │
 │     (quizPick, 그대로)    · 답 검사 (형식·금지어)     │             │
 │   · 재료 만들기           · 실패하면 null            │             │
 │     (buildQuizAIInput)                              │             │
 │   · 받은 이유 넣기  ◀───── 통과한 이유만 ◀──────────┤             │
 │     (requestQuizReasons)                            │             │
 │   · 실패 → 고정 문구 그대로 (quizWhy)                │             │
 │                                                     │             │
 └─────────────────────────────────────────────────────┼─────────────┘
                                                       │ { task, version, system, input }
                                                       ▼
                              ┌──────── 중간 서버 (아직 없음) ────────┐
                              │ · API 키를 여기에만 보관              │
                              │ · 받은 내용을 AI에게 넘기고           │
                              │ · AI 답 { reasons: [...] } 을 돌려줌  │
                              └───────────────────┬───────────────────┘
                                                  ▼
                                            AI 서비스
```

```mermaid
flowchart LR
  U[사용자: 맛·누가 먹는지 고르기<br/>+ 한 줄 사정] --> I[index.html<br/>quizPick: 귤 3개 고르기]
  I --> F[고정 문구 quizWhy<br/>먼저 화면에 표시]
  I --> B[buildQuizAIInput<br/>재료 만들기]
  C[config.js<br/>연결 설정] --> A
  P[prompts/system-prompt.md<br/>고정 지시] --> A
  B --> A[scripts/ai-client.js<br/>보내기 · 기다리기 · 검사]
  A -- 연결 안 함 / 실패 / 시간 초과 --> F
  A -- 요청 --> S[중간 서버<br/>아직 없음]
  S --> M[AI 서비스]
  M --> S --> A
  A -- 검사 통과한 이유만 --> R[화면의 이유 자리를<br/>AI 문장으로 교체]
```

## 2. 파일별 역할

| 파일 | 역할 | 언제 고치나 |
|---|---|---|
| `config.js` | **AI 연결 설정을 모은 한 곳.** 켜기/끄기(`enabled`), 중간 서버 주소(`endpoint`), 기다리는 시간(`timeoutMs`), 한 줄 사정 글자 수, 막을 표현(`blockedPatterns`), 이유 글자 수 제한 | AI를 켜거나 서버 주소가 바뀔 때. **API 키는 절대 넣지 않아요** (공개 파일) |
| `config.example.js` | `config.js`의 공유용 틀. **GitHub에는 이 파일만 올라가요.** `config.js`는 `.gitignore`에 들어 있어 이 컴퓨터에만 있어요 | 설정 항목이 늘거나 바뀔 때 (실제 주소·키는 적지 않기) |
| `prompts/system-prompt.md` | **AI에게 매번 똑같이 보내는 고정 지시.** 역할, 재료 안에서만 답하기, 해요체 말투, 금지 내용, 답의 형식, 예시 | 말투나 규칙을 바꿀 때. "답의 형식"은 바꾸지 않기 (사이트가 그 모양으로 읽어요) |
| `scripts/ai-client.js` | **보내고 받는 도구.** 고정 지시 파일 읽기, 서버에 보내기, 5초 넘으면 포기, 답 검사(보낸 귤인지, 글자 수, 금지어), 같은 요청은 다시 안 보내기. 실패하면 `null` | 서버와 주고받는 방식이 바뀔 때 |
| `index.html` | **화면과 재료.** 귤 3개 고르기(`quizPick`, 바꾸지 않음), 재료 만들기(`buildQuizAIInput`), 받은 이유 넣기(`requestQuizReasons`), 고정 문구(`quizWhy`), 한 줄 사정 칸(연결했을 때만 보임) | 보낼 재료를 늘리거나 화면 문구를 바꿀 때 |
| `styles/app.css` (맨 아래) | 한 줄 사정 칸, "이유를 정리하고 있어요…", AI 안내 문구 모양. 기존 색 변수만 사용 | 모양을 바꿀 때 |
| `docs/AI_추천이유.md` | 기능 정의 (무엇을 받고 무엇을 돌려주는지) | 기능 범위가 바뀔 때 |
| `docs/AI_참고자료.md` | AI 재료가 프로젝트 어디에 있는지, 부족한 정보와 보충 정보 | 데이터를 확인·추가할 때 |
| `docs/AI_구조.md` | 이 문서 | 파일 구성이 바뀔 때 |

## 3. 보내는 요청 (사이트 → 중간 서버)

```json
{
  "task": "quiz_reasons",
  "version": 1,
  "system": "prompts/system-prompt.md 의 내용 (<!-- --> 메모는 빼고)",
  "input": {
    "month": 12,
    "taste": "sweet",
    "who": ["gift"],
    "note": "부모님 드릴 거예요",
    "monthTip": { "fruits": "타이벡 감귤 · 노지감귤 · 황금향", "tip": "단맛을 원한다면…" },
    "fruits": [
      {
        "rank": 1, "id": "hgh", "name": "황금향", "otherNames": "",
        "group": "프리미엄 감귤",
        "taste": { "sweet": 5, "sour": 2, "aroma": 4, "easyPeel": 3, "overall": 4 },
        "buyMonths": "7월~12월", "peakMonths": "8월~11월", "monthStatus": "구매 가능",
        "oneLine": "아주 달고 부드러움 · 껍질은 까기 어려움",
        "texture": "부드럽고 과즙 풍부", "use": "잘라 먹기",
        "description": "과즙이 풍부하고 부드러운 식감이 특징이에요. …",
        "fixedReason": "단맛 5/5 · 선물용으로 많이 찾는 프리미엄 감귤"
      }
    ]
  }
}
```

| 항목 | 어디서 오나 |
|---|---|
| `month` | 첫 화면 여행 월 (`S.sel`) |
| `taste`, `who` | 질문 1, 2에서 고른 것 (`quiz.t`, `quiz.p`) |
| `note` | 질문 3 한 줄 사정 (`quiz.note`, 최대 60자, 연결했을 때만 보임) |
| `monthTip` | 달별 구매 팁 (`buyGuide`) |
| `fruits[]` | `quizPick()`이 고른 귤 3개와 각 귤의 도감 데이터 ([AI_참고자료.md](AI_참고자료.md) 1~2번) |
| `fixedReason` | 지금의 고정 문구. AI가 참고하고, 실패 시 이 문구가 그대로 보여요 |

**보내지 않는 것:** 위치, 내 기록(별점·메모·사진), 구매 기록, 기기 정보. AI_참고자료.md 7번의 "확인 필요" 보충 정보도 아직 보내지 않아요.

## 4. 받는 답 (중간 서버 → 사이트)

```json
{
  "reasons": [
    { "id": "hgh", "why": "선물이라면 황금향이 잘 어울려요. …", "note": "껍질이 단단해서 잘라 드시는 게 편해요." }
  ]
}
```

답이 오면 `scripts/ai-client.js`가 귤마다 검사해요. **하나라도 걸리면 그 귤만 고정 문구로 남겨요.**

| 검사 | 걸리는 경우 |
|---|---|
| 보낸 귤인지 | 보내지 않은 `id`, 같은 `id` 두 번 |
| 글자 수 | `why` 160자 초과, `note` 80자 초과, `why`가 빈칸 |
| 금지어 (`config.js`의 `blockedPatterns`) | "30,000원" 같은 가격, 재고, 품절, 할인, 택배비, 브릭스·°Bx |

## 5. AI가 없을 때 (대비책)

| 상황 | 화면 |
|---|---|
| `enabled: false` (지금) | 예전과 똑같아요. 한 줄 사정 칸도 안 보이고, 고정 문구만 보여요 |
| 켰지만 서버 주소가 비어 있음 | 위와 같아요 |
| 서버 오류 (404, 500 등) | 고정 문구 그대로 |
| 5초 안에 답이 없음 | "이유를 정리하고 있어요…"가 사라지고 고정 문구 그대로 |
| 답이 JSON이 아님 | 고정 문구 그대로 |
| 일부 귤만 검사 통과 | 통과한 귤만 AI 문장, 나머지는 고정 문구 |
| 하나라도 AI 문장이 들어감 | 맨 아래에 "추천 이유는 AI가 귤도감 정보를 바탕으로 쓴 거예요." 안내가 보여요 |

추천 귤 3개는 항상 바로 보여요. AI는 이유 글자만 나중에 바꿔요.

## 6. 켜는 방법 (나중에)

1. 중간 서버를 만들어요. 서버는 위 3번의 요청을 받아 `system`을 시스템 프롬프트로, `input`을 사용자 메시지로 AI에게 보내고, AI의 JSON 답을 4번 모양 그대로 돌려줘요. API 키는 서버에만 둬요.
2. 서버가 귤도감 주소(`https://ninilife247.github.io`)에서 오는 요청을 받도록 설정해요(CORS).
3. `config.js`에서 `enabled: true`, `endpoint: '서버 주소'`로 바꿔요.
4. [AI_추천이유.md](AI_추천이유.md) 10번의 점검 표대로 확인해요.

> 참고: 지금은 고정 지시를 사이트가 서버로 보내는 방식이에요. 공개 웹사이트라 누구나 내용을 바꿔 보낼 수 있으니, 실제로 운영할 때는 중간 서버가 `prompts/system-prompt.md`를 직접 들고 있게 바꾸는 게 안전해요.

---

## 7. 장보기 추천 (trip_picks) — 2026-12-17 추가

장보기 계획 결과 화면의 **추천 시장** 자리에 AI 추천을 받을 수 있어요. 지금은 `config.js`가 `enabled: false`라 규칙 추천만 보여요.

```
[사용자 답 4개] → tripRank() 규칙 점수 → 후보(candidates)
        │
        ▼  index.html buildTripAIInput()  ── 재료(input)
        ▼  scripts/ai-client.js send('trip_picks', input)
             └ loadSystemPrompt('trip_picks') : prompts/system-prompt.md 의 맨 앞 + "task: trip_picks" 구역만
        ▼  POST endpoint  { task:'trip_picks', version:1, system, input }
        ▼  중간 서버 → AI
        ▼  답 { picks:[{id, title, why, tip}] }
        ▼  checkTripPicks() 검사 ── 통과 3곳 이상 → AI 추천으로 바꿔 보여 줌 + "AI가 고른 거예요" 표시
                                 └ 실패·시간 초과·꺼짐 → 규칙 추천 그대로
```

**보내는 재료(`input`)**

| 항목 | 내용 |
|---|---|
| `trip` | `userType`(day·last·during·first)과 이름, 도착일·마지막 날, 기간, 머무는 곳, 사는 때 |
| `days` | 날짜, 장 서는 후보 id(`open`), 첫날·마지막 날 표시 |
| `candidates` | 규칙 추천 결과 전부: id, 이름, 매일/오일장, 지역, 여행 중 장날, 공항 쪽, 크기, 규칙 점수·이유, 확인 필요 |
| `fruits` | 달마다 제철(`peak`)·살 수 있는(`available`) 귤 이름 |
| `guide` | `data/trip-guide.js`에서 이 여행에 맞는 보충 안내(확인 필요 표시 포함) |
| `notes` | 데이터 전체 주의 사항, `pickMax` 5 |

**사용자 유형** (`trip.userType`, 코드가 정해 보내요): 당일치기 → `day`, 돌아가는 날 한 번에 → `last`, 여행 중 그때그때 → `during`, 아직 모르겠어요 → `first`. 유형마다 첫 번째 시장과 제목에서 먼저 말할 것이 프롬프트 표에 있어요.

**답 검사** (`config.js`에서 숫자 조정)

| 검사 | 안 맞으면 |
|---|---|
| id가 후보 안에 있고 겹치지 않음 | 그 시장 빼기 |
| 제목 한 줄·22자 이내 / 이유 90자·두 문장 이내 | 그 시장 빼기 |
| 꿀팁 한 줄·45자 이내 | 꿀팁만 지우기 |
| 막는 말(가격·재고·할인·택배비·당도 숫자) | 해당 칸 빼기 |
| "N월 N일"이 여행 날짜 안 | 해당 칸 빼기 |
| 남은 시장이 3곳 미만 | AI 답 전체를 버리고 규칙 추천 |
