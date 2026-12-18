// 귤도감 AI 연결 설정 틀 — 이 파일을 복사해 config.js 로 이름을 바꿔 쓰세요.
// config.js 는 .gitignore 에 들어 있어 GitHub에 올라가지 않아요. 이 틀 파일만 올라가요.
// 틀에는 실제 서버 주소나 키를 적지 마세요.
// 자세한 구조: docs/AI_구조.md
//
// 지금은 '연결 안 함' 상태예요 (enabled: false).
// 연결하지 않으면 사이트는 지금처럼 고정 문구로 동작해요.
//
// 주의: 이 파일은 누구나 볼 수 있는 공개 파일이에요.
//       AI 회사의 API 키를 여기에 절대 넣지 마세요.
//       키는 중간 서버(endpoint)에만 두고, 여기에는 그 서버 주소만 적어요.
window.GYUL_AI_CONFIG = {
  // true로 바꾸고 endpoint를 채워야 AI를 불러요.
  enabled: false,

  // 중간 서버 주소. 이 서버가 API 키를 들고 AI에게 대신 물어봐요.
  // 예: 'https://example.com/api/gyul-ai'
  endpoint: '',

  // 매번 똑같이 보내는 고정 지시(시스템 프롬프트) 파일
  systemPromptUrl: 'prompts/system-prompt.md',

  // 이 시간 안에 답이 없으면 포기하고 고정 문구를 보여 줘요. (밀리초)
  timeoutMs: 5000,

  // AI가 맡는 일. enabled가 true일 때 여기서 켠 것만 AI를 불러요.
  features: {
    quizReasons: true,   // 첫 화면 질문 추천의 "이유" 문장
    tripPicks: true,     // 장보기 계획 결과의 "추천 시장" 고르기와 이유 (끄면 규칙 추천만)
    shopChat: true       // "장보기 물어보기" 대화창에 직접 쓴 질문의 답 (끄면 규칙 대화만)
  },

  // 사용자가 쓰는 "한 줄 사정" 최대 글자 수
  noteMaxLength: 60,

  // AI 답에서 하나라도 걸리면 그 귤은 고정 문구로 바꿔요.
  // 가격·재고·특정 가게처럼 귤도감 데이터에 없는 내용을 막는 용도예요.
  blockedPatterns: ['\\d[\\d,]*\\s*원', '재고', '품절', '할인', '택배비', '브릭스', '°Bx'],

  // 이유 한 개의 최대 글자 수 (넘으면 고정 문구로 바꿔요)
  maxReasonLength: 160,
  maxNoteLength: 80,

  // 장보기 추천 한 곳 = 제목 한 줄 → 이유 두 문장 → 꿀팁 한 줄. 최대 글자 수 (제목·이유가 넘으면 그 시장은 빼요)
  maxTripTitleLength: 22,
  maxTripWhyLength: 90,
  maxTripWhySentences: 2,
  maxTripTipLength: 45,

  // 장보기 물어보기 답 = 제목 한 줄 → 근거 두 문장 → 꿀팁 한 줄. 최대 글자 수 (넘으면 규칙으로 답해요)
  maxChatTitleLength: 24,
  maxChatBodyLength: 100,
  maxChatTipLength: 45
};
