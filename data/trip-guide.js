/* 귤도감 · 여행 장보기 계획 — AI가 답을 쓸 때 참고할 보충 정보
 *
 * 쓰는 곳: 여행 장보기 계획 결과의 AI 문장 (아직 연결하지 않음). 모아 본 문서: docs/AI_장보기참고자료.md
 * 만든 날: 2026-12-17. 웹 검색 요약과 AI(Claude)가 쓴 내용이라 사실과 다를 수 있어요.
 *
 * 항목
 *  - kind: fact(사실 정보) / tip(안내 요령) / rule(AI 응답 방침)
 *  - status: '확인 필요' = 사실과 다를 수 있어요. 공식 자료로 확인하면 지우고 src를 남겨 주세요.
 *            '' = 프로젝트 규칙이나 데이터에서 나온 방침이라 확인할 사실이 없어요.
 *  - basis: '웹 검색 요약'(검색 결과 요약만 보고 원문은 열지 않음) / 'AI 작성'(근거 자료 없음) / '프로젝트 규칙'
 *  - when: 이 정보를 넣을 조건. all, market:<시장 id>, type:oil|daily, when:during|last|any,
 *          stay:<STAYS 키>, nights:2+ (2박 이상), month:<숫자>
 * 가격·재고·할인·택배비·당도 숫자는 넣지 않았어요(config.js blockedPatterns, docs/콘셉트.md).
 */
window.GYUL_TRIP_GUIDE = {
  made: '2026-12-17',
  KINDS: {fact: '사실 정보', tip: '안내 요령', rule: 'AI 응답 방침'},
  ITEMS: [
    /* 시장 여는 시간 */
    {id:'h-dongmun', topic:'여는 시간', kind:'fact', status:'확인 필요', basis:'웹 검색 요약', when:['market:dongmun'],
     text:'동문시장은 매일 아침 8시쯤부터 밤 9시쯤까지 열어요. 점포마다 여닫는 시간이 달라요.',
     src:['https://v.daum.net/v/tZye9eLZl3']},
    {id:'h-dongmun-night', topic:'여는 시간', kind:'fact', status:'확인 필요', basis:'웹 검색 요약', when:['market:dongmun'],
     text:'동문시장 야시장은 저녁 6~7시쯤 열어 자정 무렵 닫아요. 계절에 따라 여는 시간이 달라요. 야시장은 먹거리 중심이라 귤은 낮에 사는 편이 고르기 쉬워요.',
     src:['https://www.jeju.com/blog/jeju-summer-nightmarket']},
    {id:'h-olle', topic:'여는 시간', kind:'fact', status:'확인 필요', basis:'웹 검색 요약', when:['market:olle'],
     text:'서귀포매일올레시장은 아침 7시쯤부터 저녁 8~9시쯤까지 열고, 쉬는 날 없이 연다고 안내돼요. 자료마다 시간이 달라요.',
     src:['https://world.nol.com/pois/5129476a-a091-4067-a680-66fd73c3683c']},
    {id:'h-jeju5', topic:'여는 시간', kind:'fact', status:'확인 필요', basis:'웹 검색 요약', when:['market:jeju5'],
     text:'제주민속오일시장은 장날 아침 8시부터 저녁 6시쯤까지 열어요. 저녁 7시에 닫는다는 자료도 있어요.',
     src:['https://info.koreacharts.com/tour/976820/contents.html','https://theculturetrip.com/articles/the-best-traditional-markets-in-jeju']},
    {id:'h-oil-morning', topic:'여는 시간', kind:'tip', status:'확인 필요', basis:'AI 작성', when:['type:oil'],
     text:'오일장은 오전에 점포와 물건이 많은 편이에요. 오후 늦게는 일찍 정리하는 점포가 있어요.'},
    {id:'h-holiday', topic:'쉬는 날', kind:'fact', status:'확인 필요', basis:'AI 작성', when:['all'],
     text:'설·추석 연휴에는 오일장이 쉬거나 점포가 적을 수 있어요. 상설시장도 명절 당일은 쉬는 점포가 많아요.'},
    {id:'h-weather', topic:'날씨', kind:'tip', status:'확인 필요', basis:'AI 작성', when:['type:oil','month:12','month:1','month:2'],
     text:'겨울에 바람이 세거나 비가 오면 오일장 바깥 점포가 적을 수 있어요. 지붕 있는 상설시장을 함께 알아 두면 좋아요.'},

    /* 시장에서 사는 요령 */
    {id:'b-tasting', topic:'사는 요령', kind:'tip', status:'확인 필요', basis:'AI 작성', when:['all'],
     text:'시장 귤 가게는 맛보기를 권하는 곳이 많아요. 먼저 물어보고 맛본 뒤 고르면 좋아요.'},
    {id:'b-ask', topic:'사는 요령', kind:'tip', status:'', basis:'프로젝트 규칙', when:['all'],
     text:'"이거 무슨 귤이에요?", "언제 딴 거예요?"처럼 귤 이름과 딴 때를 물어보세요. 알아두기 탭의 상자 이름 읽는 법과 같은 내용이에요.'},
    {id:'b-unit', topic:'사는 요령', kind:'tip', status:'확인 필요', basis:'AI 작성', when:['all'],
     text:'시장에서는 봉지, 바구니, kg, 상자 단위로 팔아요. 단위가 같은 것끼리 비교하세요.'},
    {id:'b-box', topic:'사는 요령', kind:'fact', status:'확인 필요', basis:'AI 작성', when:['when:last','nights:2+'],
     text:'노지감귤은 5kg·10kg 상자로 많이 팔아요. 상자는 생각보다 무거워서 차로 다니지 않으면 작은 단위가 편해요.'},
    {id:'b-pay', topic:'결제', kind:'fact', status:'확인 필요', basis:'AI 작성', when:['type:oil'],
     text:'카드를 받는 점포가 많지만, 오일장 일부 점포는 현금만 받을 수 있어요. 소액 현금을 조금 챙기면 편해요.'},
    {id:'b-tamna', topic:'결제', kind:'fact', status:'확인 필요', basis:'웹 검색 요약', when:['all'],
     text:'제주 지역화폐 탐나는전은 등록한 가맹점(전통시장 포함)에서 쓸 수 있어요. 점포마다 가맹 여부가 달라서 앱에서 확인해야 해요.',
     src:['https://m.card-gorilla.com/contents/detail/3749']},
    {id:'b-bag', topic:'사는 요령', kind:'tip', status:'확인 필요', basis:'AI 작성', when:['all'],
     text:'장바구니나 튼튼한 가방을 챙기면 귤이 덜 눌려요.'},

    /* 들고 다니기·보관 */
    {id:'t-car', topic:'보관', kind:'tip', status:'확인 필요', basis:'AI 작성', when:['when:during','nights:2+'],
     text:'렌터카 안에 귤을 오래 두면 히터나 햇볕 때문에 물러질 수 있어요. 차에 둘 때는 그늘지고 서늘한 쪽에 두세요.'},
    {id:'t-room', topic:'보관', kind:'tip', status:'확인 필요', basis:'AI 작성', when:['when:during','nights:2+'],
     text:'난방이 되는 숙소 안에서는 귤이 빨리 물러져요. 서늘한 곳에 두고 며칠 안에 먹는 양만 사는 게 좋아요.'},
    {id:'t-buy-last', topic:'보관', kind:'tip', status:'', basis:'프로젝트 규칙', when:['when:last'],
     text:'집에 가져갈 귤은 돌아가는 날 사면 보관 걱정이 적어요. 공항 가는 길에 있는 제주시내 시장을 들르면 편해요.'},
    {id:'t-plane-carry', topic:'비행기', kind:'fact', status:'확인 필요', basis:'웹 검색 요약', when:['when:last'],
     text:'국내선 기내 가방에 귤을 넣어 가도 된다는 안내가 있어요. 항공사 공식 안내는 확인하지 못했어요.',
     src:['https://www.jeju.com/blog/jeju-tangerine-guide']},
    {id:'t-plane-check', topic:'비행기', kind:'fact', status:'확인 필요', basis:'웹 검색 요약', when:['when:last'],
     text:'부치는 짐의 무게와 크기 기준은 항공사와 운임마다 달라요. 귤 상자를 더하면 무게를 넘기 쉬우니 탑승 전에 항공사 기준을 확인하세요.',
     src:['https://www.jeju.com/blog/jeju-flight-baggage','https://www.jejuair.net/ko/linkService/boardingProcessGuide/baggageGuide.do']},
    {id:'t-pack', topic:'비행기', kind:'tip', status:'확인 필요', basis:'AI 작성', when:['when:last'],
     text:'상자를 부칠 때는 테이프로 단단히 붙이고, 위에 다른 짐을 올리지 않게 해 달라고 말하면 덜 눌려요.'},

    /* 이동·거리 */
    {id:'g-airport', topic:'이동', kind:'fact', status:'확인 필요', basis:'AI 작성', when:['when:last'],
     text:'제주민속오일시장과 동문시장은 제주공항에서 차로 10~20분쯤 걸리는 가까운 시장이에요.'},
    {id:'g-cross', topic:'이동', kind:'fact', status:'확인 필요', basis:'AI 작성', when:['stay:sgp','stay:jeju'],
     text:'제주시내와 서귀포 시내는 차로 1시간 안팎 걸려요. 길과 시간대에 따라 달라요.'},
    {id:'g-east-west', topic:'이동', kind:'tip', status:'확인 필요', basis:'AI 작성', when:['stay:all'],
     text:'동쪽(세화·성산)과 서쪽(한림·대정) 시장을 하루에 다 돌기는 멀어요. 머무는 쪽 시장부터 가 보세요.'},
    {id:'g-parking', topic:'이동', kind:'fact', status:'확인 필요', basis:'웹 검색 요약', when:['market:jeju5'],
     text:'제주민속오일시장에는 무료 주차장이 있다는 안내가 있어요. 장날에는 붐벼요.',
     src:['https://polle.com/place/4yYbkb/%EC%A0%9C%EC%A3%BC%EC%8B%9C%20%EB%AF%BC%EC%86%8D%20%EC%98%A4%EC%9D%BC%EC%8B%9C%EC%9E%A5']},

    /* 시장 밖 */
    {id:'o-farm', topic:'시장 밖', kind:'fact', status:'확인 필요', basis:'AI 작성', when:['month:10','month:11','month:12','month:1'],
     text:'귤 따기 체험 농장은 대체로 10월~1월에 열어요. 농장마다 기간이 달라요. 귤도감은 농장을 연결하지 않아요.'},
    {id:'o-roadside', topic:'시장 밖', kind:'fact', status:'확인 필요', basis:'AI 작성', when:['month:11','month:12','month:1'],
     text:'귤 철에는 길가 농가 판매대나 무인 판매대도 보여요. 품종과 딴 날이 적혀 있는지 확인하세요.'},
    {id:'o-ship', topic:'시장 밖', kind:'tip', status:'확인 필요', basis:'AI 작성', when:['when:last'],
     text:'시장 점포 중에는 택배를 보내 주는 곳도 있어요. 귤도감에서 택배 연결은 아직 준비 중이라, 가게에 직접 물어봐야 해요.'},

    /* AI 응답 방침 */
    {id:'r-noprice', topic:'방침', kind:'rule', status:'', basis:'프로젝트 규칙', when:['all'],
     text:'가격, 재고, 할인, 택배비, 당도 숫자는 말하지 않아요. (config.js blockedPatterns, docs/콘셉트.md)'},
    {id:'r-check', topic:'방침', kind:'rule', status:'', basis:'프로젝트 규칙', when:['all'],
     text:'"확인 필요" 정보는 단정하지 말고 "~라고 안내돼요, 방문 전 확인하세요"처럼 써요.'},
    {id:'r-31', topic:'방침', kind:'rule', status:'', basis:'프로젝트 규칙', when:['all'],
     text:'31일과 명절에 장이 서는지는 모른다고 말해요. 데이터에 없는 장날을 만들지 않아요.'},
    {id:'r-stores', topic:'방침', kind:'rule', status:'', basis:'프로젝트 규칙', when:['all'],
     text:'시장에 어떤 귤 가게가 있는지, 그 시장에서 무슨 귤을 파는지는 데이터에 없어요. "점포마다 달라요"라고 말해요.'}
  ]
};
