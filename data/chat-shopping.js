/* 귤도감 · 장보기 물어보기(챗봇) — 대화를 알아듣고 답하는 데 쓰는 데이터
 *
 * 쓰는 곳: 사러 가기 탭의 "장보기 물어보기" 대화창 (index.html, chat*)
 * 만든 날: 2026-12-18. 문서: docs/기능_장보기챗봇.md
 *
 * 이 파일만으로는 답을 만들지 않아요. 답의 재료는 이미 있는 데이터를 그대로 써요.
 *  - 시장·장날·지역: data/trip-markets.js (GYUL_TRIP)
 *  - 여는 시간·결제·비행기 같은 보충 안내: data/trip-guide.js (GYUL_TRIP_GUIDE)
 *  - 추천 순서: index.html의 장보기 점수 규칙(TRIP_RULES, tripRank)
 * 여기에는 그 재료로 가기 위한 "말 → 조건" 연결과, 자료 밖 질문에 솔직하게 답하는 문구만 있어요.
 *
 * 항목마다 붙은 것
 *  - status: '확인 필요' = 사실과 다를 수 있어요. 공식 자료로 확인하면 지우고 src를 남겨 주세요.
 *            '' = 프로젝트 규칙이나 이미 있는 데이터에서 나온 것이라 따로 확인할 사실이 없어요.
 *  - basis:  'AI 작성'(근거 자료 없이 Claude가 씀) / '프로젝트 규칙' / '기존 데이터'(위 파일에서 옮김)
 * 가격·재고·할인·택배비·당도 숫자와 건강 효과는 넣지 않았어요(docs/콘셉트.md, config.js blockedPatterns).
 */
window.GYUL_CHAT = {
  made: '2026-12-18',

  GREETING: [
    '안녕하세요, 귤도감이에요.',
    '여행 날짜와 머무는 곳을 알려 주시면 그때 열리는 시장과 장날을 찾아 드려요.',
    '아래 질문을 누르거나 직접 물어봐 주세요.'
  ],

  /* 첫 화면 질문 버튼. text는 입력 칸에 친 것과 똑같이 알아듣기를 거쳐요. set은 버튼일 때만 미리 정하는 조건 */
  QUICK: [
    {id:'q-today',   label:'오늘 열리는 시장 있어요?',        text:'오늘 열리는 시장 있어요?',        set:{nights:0}},
    {id:'q-tomorrow',label:'내일 열리는 시장은요?',           text:'내일 열리는 시장은요?',           set:{nights:0}},
    {id:'q-trip',    label:'여행 날짜로 시장 찾아 주세요',     text:'여행 날짜로 시장 찾아 주세요',     set:{}},
    {id:'q-airport', label:'공항 가는 길에 귤 살 데 있어요?', text:'공항 가는 길에 귤 살 데 있어요?', set:{}},
    {id:'q-oilday',  label:'장날이 뭐예요?',                  text:'장날이 뭐예요?',                  set:{}},
    {id:'q-plane',   label:'귤 들고 비행기 타도 돼요?',        text:'귤 들고 비행기 타도 돼요?',        set:{}}
  ],

  /* 장보기 질문인지 가리는 낱말. 하나라도 있거나, 아래 조건(날짜·장소·사는 때)이 하나라도 잡히면 장보기 질문으로 봐요 */
  PLAN_WORDS: ['시장', '오일장', '장날', '장 서', '장이 서', '장보', '장 보', '열리', '열려', '여는 곳', '사러', '살 데', '살 곳', '살만한', '살 만한', '어디서 사', '어디서 살', '귤 사', '여행 날짜'],

  /* 사는 때. 대화 순서대로 먼저 맞는 것을 써요. last 낱말은 장소(공항)보다 먼저 봐요 */
  WHEN_WORDS: {
    last:   ['돌아가는 날', '돌아가기 전', '마지막 날', '떠나는 날', '공항 가는 길', '공항 가기 전', '공항 가면서', '비행기 타기 전', '집에 가는 날'],
    during: ['그때그때', '여행 중에', '다니면서', '지나가다', '머무는 동안'],
    any:    ['아직 모르', '상관없', '언제든']
  },

  /* 날짜 말 → 오늘부터 며칠 뒤. weekend는 다가오는 토요일, nextweek는 다음 주 월요일 */
  DATE_WORDS: [
    {words:['오늘', '지금'], offset:0},
    {words:['내일'], offset:1},
    {words:['모레'], offset:2},
    {words:['글피'], offset:3},
    {words:['이번 주말', '이번주말', '주말'], weekend:true},
    {words:['다음 주', '다음주'], nextweek:true}
  ],

  /* 장소 말 → "주로 머무는 곳"(GYUL_TRIP.STAYS의 키). area는 그 장소가 속한 지역(GYUL_TRIP.AREAS)
   * 읍·면 이름 그 자체는 GYUL_TRIP.AREAS의 from(공식 주소 구분)과 같아서 확인할 것이 없어요.
   * 마을·관광지 이름이 어느 읍·면에 속하는지는 AI가 쓴 것이라 '확인 필요'예요.
   * 데이터의 지역 6곳에 없는 읍·면(애월·한경·안덕·남원·우도)은 가까운 쪽으로 편집상 묶었어요. */
  PLACES: [
    {id:'p-jejusi',   words:['제주시', '시내', '구제주', '신제주'], stay:'jeju', area:'city',  status:'',         basis:'기존 데이터', note:'제주시 동 지역 = AREAS.city'},
    {id:'p-airport',  words:['공항 근처', '공항 앞', '공항 쪽', '공항 주변'], stay:'jeju', area:'city', status:'확인 필요', basis:'AI 작성', note:'제주국제공항이 제주시 동 지역에 있다고 봤어요'},
    {id:'p-yeondong', words:['연동', '노형'],  stay:'jeju', area:'city',  status:'확인 필요', basis:'AI 작성', note:'제주시 동 지역(신제주)'},
    {id:'p-tapdong',  words:['탑동', '용담', '도두', '이호'], stay:'jeju', area:'city', status:'확인 필요', basis:'AI 작성', note:'제주시 동 지역 바닷가'},
    {id:'p-samyang',  words:['삼양', '화북'],  stay:'jeju', area:'city',  status:'확인 필요', basis:'AI 작성', note:'제주시 동 지역 동쪽'},
    {id:'p-aewol',    words:['애월', '곽지', '한담'], stay:'west', area:'west', status:'확인 필요', basis:'AI 작성', note:'애월읍은 지역 6곳에 없어서 가까운 서쪽(한림)으로 묶었어요'},
    {id:'p-hallim',   words:['한림'],          stay:'west', area:'west',  status:'',         basis:'기존 데이터', note:'AREAS.west = 한림읍'},
    {id:'p-hyeopjae', words:['협재', '금능', '비양도'], stay:'west', area:'west', status:'확인 필요', basis:'AI 작성', note:'한림읍에 속한다고 봤어요'},
    {id:'p-hangyeong',words:['한경', '고산', '신창'], stay:'west', area:'west', status:'확인 필요', basis:'AI 작성', note:'한경면은 지역 6곳에 없어서 서쪽(한림)으로 묶었어요'},
    {id:'p-daejeong', words:['대정'],          stay:'west', area:'southwest', status:'',  basis:'기존 데이터', note:'AREAS.southwest = 대정읍'},
    {id:'p-moseulpo', words:['모슬포', '송악산', '가파도', '마라도'], stay:'west', area:'southwest', status:'확인 필요', basis:'AI 작성', note:'대정읍에 속한다고 봤어요. 가파도·마라도는 배로 가는 섬이에요'},
    {id:'p-andeok',   words:['안덕', '산방산', '사계', '화순'], stay:'west', area:'southwest', status:'확인 필요', basis:'AI 작성', note:'안덕면은 지역 6곳에 없어서 가까운 대정 쪽으로 묶었어요. 중문과도 가까워요'},
    {id:'p-jungmun',  words:['중문'],          stay:'sgp',  area:'sgp',   status:'확인 필요', basis:'AI 작성', note:'중문동은 서귀포시 동 지역이라고 봤어요(AREAS.sgp 라벨 "서귀포 시내·중문")'},
    {id:'p-seogwipo', words:['서귀포'],        stay:'sgp',  area:'sgp',   status:'',         basis:'기존 데이터', note:'서귀포시 동 지역 = AREAS.sgp'},
    {id:'p-sgp-spot', words:['천지연', '정방폭포', '이중섭거리', '올레시장', '새연교', '법환'], stay:'sgp', area:'sgp', status:'확인 필요', basis:'AI 작성', note:'서귀포 시내 관광지라고 봤어요'},
    {id:'p-namwon',   words:['남원', '위미', '쇠소깍'], stay:'sgp', area:'southeast', status:'확인 필요', basis:'AI 작성', note:'남원읍은 지역 6곳에 없어서 서귀포 쪽으로 묶었어요'},
    {id:'p-pyoseon',  words:['표선'],          stay:'east', area:'southeast', status:'',  basis:'기존 데이터', note:'AREAS.southeast = 성산읍·표선면'},
    {id:'p-seongsan', words:['성산'],          stay:'east', area:'southeast', status:'',  basis:'기존 데이터', note:'AREAS.southeast = 성산읍·표선면'},
    {id:'p-sunrise',  words:['일출봉', '섭지코지', '광치기', '고성'], stay:'east', area:'southeast', status:'확인 필요', basis:'AI 작성', note:'성산읍에 속한다고 봤어요'},
    {id:'p-udo',      words:['우도'],          stay:'east', area:'southeast', status:'확인 필요', basis:'AI 작성', note:'우도는 배로 가는 섬이라 시장은 성산 쪽에서 찾는다고 봤어요'},
    {id:'p-gujwa',    words:['구좌', '세화', '월정', '김녕', '평대', '종달'], stay:'east', area:'east', status:'확인 필요', basis:'AI 작성', note:'구좌읍에 속한다고 봤어요. 구좌읍 자체는 AREAS.east'},
    {id:'p-jocheon',  words:['조천', '함덕', '북촌', '신촌'], stay:'east', area:'east', status:'확인 필요', basis:'AI 작성', note:'조천읍에 속한다고 봤어요. 조천읍 자체는 AREAS.east'},
    {id:'p-dir-east', words:['동쪽', '동부'],  stay:'east', area:'east',  status:'',         basis:'기존 데이터', note:'STAYS.east 라벨'},
    {id:'p-dir-west', words:['서쪽', '서부'],  stay:'west', area:'west',  status:'',         basis:'기존 데이터', note:'STAYS.west 라벨'}
  ],

  /* 자주 묻는 것. 답은 기존 데이터 문장을 그대로 가져와요(guide = GYUL_TRIP_GUIDE id).
   text는 기존 데이터 내용을 사용자에게 하는 말로 옮긴 것이고, from에 원래 자리를 적었어요. 방침(r-*) 문장은 AI용이라 그대로 보여 주지 않아요. */
  FAQ: [
    {id:'f-oilday',  words:['장날이 뭐', '장날 뭐', '오일장이 뭐', '오일장 뭐', '5일장', '오일장은 언제'], status:'', basis:'기존 데이터',
     text:'오일장은 5일마다 서는 시장이에요. 날짜 끝자리로 장날이 정해져요. 예를 들어 2·7일장은 2일, 7일, 12일, 17일, 22일, 27일에 서요.',
     from:'GYUL_TRIP.RULES.oilDay'},
    {id:'f-31',      words:['31일'], status:'확인 필요', basis:'기존 데이터',
     text:'31일에 오일장이 서는지는 공식 목록에 없어요. 귤도감은 31일에는 장이 서지 않는다고 보고 계산하지만, 가정이라 방문 전에 확인해 주세요.',
     from:'GYUL_TRIP.CHECKS(31일)'},
    {id:'f-hours',   words:['몇 시', '몇시', '시간', '언제 열어', '언제 닫', '일찍', '늦게'], guide:['h-oil-morning', 'h-dongmun', 'h-olle', 'h-jeju5']},
    {id:'f-holiday', words:['명절', '설날', '추석', '공휴일', '쉬는 날', '휴일', '크리스마스', '성탄절'], status:'', basis:'기존 데이터',
     text:'31일과 명절·공휴일에 장이 서는지는 귤도감 자료에 없어요. 가기 전에 확인해 주세요.', from:'GYUL_TRIP_GUIDE r-31', guide:['h-holiday']},
    {id:'f-pay',     words:['카드', '현금', '탐나는전', '계좌'], guide:['b-pay', 'b-tamna']},
    {id:'f-plane',   words:['비행기', '기내', '수하물', '들고 타', '부치'], guide:['t-plane-carry', 't-plane-check', 't-pack']},
    {id:'f-keep',    words:['보관', '숙소에', '렌터카에', '차에 두', '물러'], guide:['t-room', 't-car', 't-buy-last']},
    {id:'f-weather', words:['비 오', '비오', '바람', '날씨'], guide:['h-weather']},
    {id:'f-stores',  words:['무슨 귤 팔', '어떤 귤 팔', '귤 가게', '어느 가게', '가게 추천', '단골'], status:'', basis:'기존 데이터',
     text:'어느 점포가 어떤 귤을 파는지는 귤도감 자료에 없어요. 점포마다 달라서, 특정 가게를 고르지 않아요.', from:'GYUL_TRIP_GUIDE r-stores', guide:['b-ask']},
    {id:'f-buy',     words:['어떻게 사', '고르는 법', '맛보기', '시식'], guide:['b-tasting', 'b-ask', 'b-unit']}
  ],

  /* 귤도감 자료 밖 질문. 지어내지 않고 솔직하게 말한 뒤, 할 수 있는 질문 버튼을 다시 보여 줘요 */
  OUT_OF_SCOPE: [
    {id:'x-price',  words:['얼마', '가격', '시세', '비싸', '싸요', '할인'], status:'', basis:'프로젝트 규칙',
     reply:'가격은 가게와 포장 단위마다 달라서 귤도감 자료에 없어요. 시장에서는 같은 단위(봉지·kg·상자)끼리 비교해 보세요.'},
    {id:'x-stock',  words:['재고', '남아 있', '품절', '다 팔'], status:'', basis:'프로젝트 규칙',
     reply:'가게마다 그날 남은 귤은 귤도감이 알 수 없어요. 오일장은 오전에 물건이 많은 편이라고 안내돼요(확인 필요).'},
    {id:'x-ship',   words:['택배', '배송', '부쳐', '보내 주'], status:'', basis:'프로젝트 규칙',
     reply:'귤도감에서 택배 연결은 아직 준비 중이에요. 시장 점포 중에 택배를 보내 주는 곳이 있다고 안내되니 가게에 직접 물어봐 주세요(확인 필요).'},
    {id:'x-health', words:['당뇨', '다이어트', '칼로리', '알레르기', '비타민', '임산부', '약이랑', '건강'], status:'', basis:'프로젝트 규칙',
     reply:'건강과 관련된 내용은 귤도감 자료에 없어서 답하지 않을게요. 걱정되는 점은 의사나 약사에게 물어봐 주세요.'},
    {id:'x-brix',   words:['당도', '브릭스', 'brix'], status:'', basis:'프로젝트 규칙',
     reply:'당도 숫자는 상자마다 달라서 귤도감에서는 말하지 않아요. 맛은 전체 도감의 맛 표시(편집 참고값)로 비교해 보세요.'},
    {id:'x-food',   words:['맛집', '식당', '카페', '먹을 데', '밥집'], status:'', basis:'프로젝트 규칙',
     reply:'식당이나 카페는 귤도감 자료에 없어요. 저는 귤 살 시장과 장날만 알려 드릴 수 있어요.'},
    {id:'x-travel', words:['숙소 추천', '호텔', '렌터카 추천', '버스 시간', '배 시간', '항공권'], status:'', basis:'프로젝트 규칙',
     reply:'숙소·교통 예약 정보는 귤도감 자료에 없어요. 어디에 머무는지 알려 주시면 그 근처 시장은 찾아 드릴게요.'},
    {id:'x-farm',   words:['체험 농장', '귤 따기', '감귤 따기', '농장 예약'], status:'', basis:'프로젝트 규칙',
     reply:'귤 따기 체험 농장은 귤도감이 연결하지 않아요. 체험은 대체로 10월~1월에 연다고 안내되지만 농장마다 달라요(확인 필요).'}
  ],

  /* 공휴일: 장이 서는지 "확인이 필요한 날"로 알려 주는 데만 써요. 쉰다고 단정하지 않아요.
   * 양력으로 정해진 날은 확인할 것이 없고, 음력 명절을 양력으로 옮긴 날은 '확인 필요'예요. */
  HOLIDAYS_RANGE: ['2026-12-01', '2027-03-31'],
  HOLIDAYS: [
    {date:'2026-12-25', name:'성탄절', status:'',         basis:'프로젝트 규칙'},
    {date:'2027-01-01', name:'새해 첫날', status:'',      basis:'프로젝트 규칙'},
    {date:'2027-02-05', name:'설 연휴', status:'확인 필요', basis:'AI 작성', note:'2027년 설날을 2월 6일로 보고 앞뒤 하루씩 넣었어요'},
    {date:'2027-02-06', name:'설날', status:'확인 필요',    basis:'AI 작성', note:'음력 1월 1일을 양력으로 옮긴 날짜예요'},
    {date:'2027-02-07', name:'설 연휴', status:'확인 필요', basis:'AI 작성'},
    {date:'2027-02-08', name:'대체공휴일', status:'확인 필요', basis:'AI 작성', note:'설 연휴가 일요일과 겹친다고 보고 넣었어요'},
    {date:'2027-03-01', name:'삼일절', status:'',         basis:'프로젝트 규칙'}
  ],

  /* 답 문구. {…}는 코드가 채워요 */
  REPLY: {
    unknown: '그 질문에 맞는 내용을 찾지 못했어요. 귤도감에는 여행 날짜에 열리는 시장과 장날, 시장에서 귤 사는 요령이 저장돼 있어요.',
    noResult: '{조건}에 열리는 시장을 귤도감 자료에서 찾지 못했어요. 없는 시장을 지어내지 않을게요.',
    past: '지난 날짜예요. 오늘이나 그 뒤 날짜를 골라 주세요.',
    tooLong: '장보기 계획은 6박 7일까지 볼 수 있어요. 6박 7일로 찾아볼게요.',
    holiday: '{날짜}은 {이름}이에요. 공휴일에 장이 서는지는 자료에 없어서 가기 전에 확인해 주세요.',
    day31: '{날짜}은 31일이라 오일장이 서는지 확인이 필요해요.',
    outRange: '공휴일 자료는 {끝}까지만 있어요. 그 뒤 날짜는 공휴일인지 따로 확인해 주세요.',
    sourceNote: '장날은 제주특별자치도 전통시장현황 기준이에요. "확인 필요"가 붙은 시장은 출처마다 장날이나 운영 정보가 달라요. 귤을 파는 점포는 시장마다 달라요.'
  }
};
