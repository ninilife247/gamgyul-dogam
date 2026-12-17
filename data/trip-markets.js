/* 귤도감 · 여행 날짜 장보기 계획에 쓰는 시장 데이터
 *
 * 쓰는 곳: docs/기능_여행장보기.md 의 "여행 날짜 맞춤 장보기 계획" (아직 화면에 연결하지 않음)
 * 출처: 제주특별자치도 「전통시장현황」 https://www.jeju.go.kr/industry/businesssupport/traditional.htm
 *       (확인한 날 2026-12-17 · 페이지에 자료 기준일은 적혀 있지 않음)
 *       공식 목록 34곳 중 상점가·지하상가·쇼핑센터를 빼고 시장 20곳을 담았어요.
 *       동문시장은 공식 목록의 4곳(동문재래·동문공설·제주동문수산·동문시장(주))을 한 항목으로 묶었어요.
 *
 * 항목마다 붙은 것
 *  - 공식 목록에서 옮긴 값: official(공식 이름), addr(소재지, 지번 그대로), opened(개설 연도),
 *    areaM2(부지 면적 ㎡), days(장날 끝자리. 10일 장은 0)
 *  - 결과를 고르는 데 쓰는 조건: type, region, area, days, near, size, priority
 *  - tags: 위 조건을 사람이 읽는 말로 적은 것(화면 칩·검색용)
 *
 * 편집상 정한 값(실측 아님): area 구분, near(공항 가까운 쪽), size 구간, priority 순서.
 * 정하는 기준은 아래 RULES와 문서에 적어 두었어요.
 * 감귤을 파는지, 몇 시에 여는지는 공식 목록에 없어요. 점포마다 다르니 방문 전 확인이 필요해요.
 *
 * '확인 필요' 표시: 사실과 다를 수 있는 값은 항목의 check 배열에 "확인 필요: 무엇 — 왜"로 적었어요.
 *   데이터 전체에 걸리는 것은 CHECKS에 있어요. 확인을 마치면 해당 줄을 지우고 출처를 남겨 주세요.
 */
window.GYUL_TRIP = {
  source: {
    name: '제주특별자치도 전통시장현황',
    url: 'https://www.jeju.go.kr/industry/businesssupport/traditional.htm',
    checked: '2026-12-17'
  },

  /* 데이터 전체에 걸리는 확인 필요 */
  CHECKS: [
    '확인 필요: 자료 시점 — 공식 페이지에 기준일이 없어요. 2021년 개설 상가까지 있어서 2021년 이후 자료로 보이지만, 지금도 같은 장소·장날로 열리는지는 확인 못 했어요.',
    '확인 필요: 31일 — 31일에 오일장이 서는지 공식 목록에 없어요. isOpen()은 31일을 제외하지만 이는 가정이에요. 지금 사러 가기 탭도 "31일은 방문 전 확인"으로 안내해요.',
    '확인 필요: 명절·공휴일 휴장 — 설·추석 등 휴장일은 공식 목록에 없어요.',
    '확인 필요: 장날이 다른 시장 — 표선·한림·함덕은 웹 글마다 장날이 달라요. 데이터는 공식 목록을 따랐어요.',
    '확인 필요: near("공항 가까운 쪽") — 제주시 동 지역이면 모두 붙였어요. 실제 거리를 재지 않은 편집상 구분이에요.'
  ],

  /* 사용자가 고르는 "주로 머무는 곳" → 먼저 보여 줄 지역 */
  STAYS: {
    jeju:  {label: '제주시 쪽',      areas: ['city', 'west', 'east']},
    sgp:   {label: '서귀포 쪽',      areas: ['sgp', 'southwest', 'southeast']},
    east:  {label: '동쪽 (성산·함덕)', areas: ['east', 'southeast']},
    west:  {label: '서쪽 (한림·모슬포)', areas: ['west', 'southwest']},
    all:   {label: '정하지 않았어요',  areas: ['city', 'west', 'east', 'sgp', 'southwest', 'southeast']}
  },

  /* 지역 구분: 공식 주소의 읍·면·동으로 나눔 */
  AREAS: {
    city:      {label: '제주시내',        region: '제주시',   from: '제주시 동 지역'},
    west:      {label: '제주 서쪽',       region: '제주시',   from: '한림읍'},
    east:      {label: '제주 동쪽',       region: '제주시',   from: '조천읍·구좌읍'},
    sgp:       {label: '서귀포 시내·중문', region: '서귀포시', from: '서귀포시 동 지역'},
    southwest: {label: '서귀포 서쪽',     region: '서귀포시', from: '대정읍'},
    southeast: {label: '서귀포 동쪽',     region: '서귀포시', from: '성산읍·표선면'}
  },

  /* 결과를 고를 때 쓰는 규칙 */
  RULES: {
    oilDay: '날짜 끝자리가 days에 있으면 장이 서요 (0은 10·20·30일).',
    skip31: '31일은 어느 오일장도 서지 않는 것으로 봐요. 끝자리 1이어도 제외해요. (확인 필요: 가정이에요. 화면에는 "31일은 방문 전 확인"을 함께 보여 줘요.)',
    daily: '매일 시장은 날짜와 상관없이 보여 주되, 점포별 휴무와 명절 휴장은 확인 필요로 안내해요.',
    near: 'near: "airport"는 공항이 있는 제주시 동 지역 시장이에요. 여행 마지막 날 장보기에 먼저 보여 줘요.',
    size: 'size는 공식 부지 면적 기준: big 10,000㎡ 이상, mid 3,000~10,000㎡, small 3,000㎡ 미만.',
    priority: 'priority 1 = 지금 사러 가기 탭에 이미 있는 시장, 2 = 나머지 오일장, 3 = 동네 상설시장.'
  },

  MARKETS: [
    {id:'dongmun', name:'제주 동문시장', official:['동문재래시장','동문공설시장','제주동문수산시장','동문시장(주)'],
     region:'제주시', area:'city', addr:'제주시 이도일동 1436-7 (동문재래시장)', opened:1954, areaM2:17299,
     type:'daily', days:[], near:'airport', size:'big', priority:1,
     check:['확인 필요: 면적·개설 연도 — 묶은 4곳 중 동문재래시장 값만 썼어요. 4곳을 합친 시장은 더 커요.'],
     tags:['매일 열어요','제주시내','공항 가까운 쪽','큰 시장','마지막 날 들르기'],
     note:'공식 목록의 동문시장 4곳을 묶었어요. 면적은 동문재래시장 기준이에요.'},
    {id:'seomun', name:'서문공설시장', official:['서문공설시장'],
     region:'제주시', area:'city', addr:'제주시 용담일동 135-9', opened:1954, areaM2:2502,
     type:'daily', days:[], near:'airport', size:'small', priority:3,
     check:['확인 필요: 정육 중심 — 비짓제주 페이지를 직접 열지 않고 검색 요약으로만 확인했어요.'],
     tags:['매일 열어요','제주시내','공항 가까운 쪽','작은 시장','정육 중심'],
     note:'정육·축산 중심 시장이라 귤 점포는 적을 수 있어요.',
     noteSource:'https://www.visitjeju.net/kr/detail/view?contentsid=CONT_000000000500733'},
    {id:'boseong', name:'보성시장', official:['보성시장'],
     region:'제주시', area:'city', addr:'제주시 이도일동 1289-5', opened:1972, areaM2:1682,
     type:'daily', days:[], near:'airport', size:'small', priority:3,
     tags:['매일 열어요','제주시내','공항 가까운 쪽','작은 시장']},
    {id:'jeju5', name:'제주민속오일시장', official:['제주민속오일시장'], aka:['제주시민속오일시장'],
     region:'제주시', area:'city', addr:'제주시 도두일동 1212', opened:1968, areaM2:60950,
     type:'oil', days:[2,7], near:'airport', size:'big', priority:1,
     check:['확인 필요: 이름 — 공식 목록은 \"제주민속오일시장\", 지금 사이트는 \"제주시민속오일시장\"이라고 써요. 화면에 쓸 이름을 정해야 해요.'],
     tags:['오일장','2·7일','제주시내','공항 가까운 쪽','큰 시장']},
    {id:'hallim5', name:'한림오일시장', official:['한림오일시장'], aka:['한림민속오일시장'],
     region:'제주시', area:'west', addr:'제주시 한림읍 대림리 1698-4', opened:1965, areaM2:16122,
     type:'oil', days:[4,9], near:'', size:'big', priority:1,
     check:['확인 필요: 장날 — 공식 목록은 4·9일, 2·7일이라고 적은 웹 글도 있어요.','확인 필요: 이름 — 공식 목록은 \"한림오일시장\", 지금 사이트는 \"한림민속오일시장\"이라고 써요.'],
     tags:['오일장','4·9일','제주 서쪽','큰 시장']},
    {id:'sehwa5', name:'세화오일시장', official:['세화오일시장'],
     region:'제주시', area:'east', addr:'제주시 구좌읍 세화리 1500-5', opened:1912, areaM2:4752,
     type:'oil', days:[5,0], near:'', size:'mid', priority:1,
     check:['확인 필요: 개설 연도 1912 — 공식 목록 값이지만 다른 근거는 못 찾았어요.'],
     tags:['오일장','5·10일','제주 동쪽','중간 시장']},
    {id:'hamdeok5', name:'함덕오일시장', official:['함덕오일시장'],
     region:'제주시', area:'east', addr:'제주시 조천읍 함덕리 972-7', opened:1907, areaM2:4912,
     type:'oil', days:[1,6], near:'', size:'mid', priority:2,
     check:['확인 필요: 장날 — 공식 목록은 1·6일, 2·7일이라고 적은 웹 글도 있어요.','확인 필요: 개설 연도 1907 — 공식 목록 값이지만 다른 근거는 못 찾았어요.'],
     tags:['오일장','1·6일','제주 동쪽','중간 시장']},
    {id:'hallimDaily', name:'한림매일시장', official:['한림매일시장'],
     region:'제주시', area:'west', addr:'제주시 한림읍 한림리 1314-68', opened:1950, areaM2:3882,
     type:'daily', days:[], near:'', size:'mid', priority:3,
     check:['확인 필요: 운영 형태 — 공식 목록에 한림오일시장과 따로 있지만, 이름과 매일 여는지 따로 확인한 자료는 없어요.'],
     tags:['매일 열어요','제주 서쪽','중간 시장']},
    {id:'donam', name:'도남시장', official:['도남시장'],
     region:'제주시', area:'city', addr:'제주시 도남동 923-13', opened:1991, areaM2:3798,
     type:'daily', days:[], near:'airport', size:'mid', priority:3,
     tags:['매일 열어요','제주시내','공항 가까운 쪽','중간 시장']},
    {id:'sinsan', name:'신산시장', official:['신산시장'],
     region:'제주시', area:'city', addr:'제주시 일도2동 113-7～8', opened:1992, areaM2:1060,
     type:'daily', days:[], near:'airport', size:'small', priority:3,
     check:['확인 필요: 주소 — 공식 목록에서 대유대림상가와 주소(일도2동 113-7～8)가 똑같아요. 한쪽이 잘못 적혔을 수 있어요.'],
     tags:['매일 열어요','제주시내','공항 가까운 쪽','작은 시장']},
    {id:'hwabuk', name:'화북종합시장', official:['화북종합시장'],
     region:'제주시', area:'city', addr:'제주시 화북1동 1947', opened:1992, areaM2:182,
     type:'daily', days:[], near:'airport', size:'small', priority:3,
     check:['확인 필요: 면적 182㎡ — 다른 시장보다 훨씬 작아요. 숫자가 잘못 적혔거나 지금은 시장 규모가 아주 작을 수 있어요.','확인 필요: 공항 가까운 쪽 — 제주시내 동쪽이라 다른 제주시내 시장보다 공항에서 멀어요.'],
     tags:['매일 열어요','제주시내','공항 가까운 쪽','작은 시장']},
    {id:'yeondong', name:'연동시장', official:['연동시장'],
     region:'제주시', area:'city', addr:'제주시 연동 290-51', opened:1995, areaM2:2660,
     type:'daily', days:[], near:'airport', size:'small', priority:3,
     tags:['매일 열어요','제주시내','공항 가까운 쪽','작은 시장']},
    {id:'olle', name:'서귀포매일올레시장', official:['서귀포매일올레시장'], aka:['서귀포 매일올레시장'],
     region:'서귀포시', area:'sgp', addr:'서귀포시 서귀동 277-1', opened:2005, areaM2:11468,
     type:'daily', days:[], near:'', size:'big', priority:1,
     tags:['매일 열어요','서귀포 시내','큰 시장']},
    {id:'sgp5', name:'서귀포향토오일시장', official:['서귀포향토오일시장'],
     region:'서귀포시', area:'sgp', addr:'서귀포시 동홍동 774-3', opened:1995, areaM2:43497,
     type:'oil', days:[4,9], near:'', size:'big', priority:1,
     tags:['오일장','4·9일','서귀포 시내','큰 시장']},
    {id:'jungmun5', name:'중문오일시장', official:['중문오일시장'],
     region:'서귀포시', area:'sgp', addr:'서귀포시 중문동 2133-1', opened:1965, areaM2:6885,
     type:'oil', days:[3,8], near:'', size:'mid', priority:1,
     tags:['오일장','3·8일','중문','중간 시장']},
    {id:'daejeong5', name:'대정오일시장', official:['대정오일시장'],
     region:'서귀포시', area:'southwest', addr:'서귀포시 대정읍 하모리 1890-15', opened:1983, areaM2:17714,
     type:'oil', days:[1,6], near:'', size:'big', priority:2,
     tags:['오일장','1·6일','서귀포 서쪽','모슬포','큰 시장']},
    {id:'moseulpo', name:'모슬포중앙시장', official:['모슬포중앙시장'],
     region:'서귀포시', area:'southwest', addr:'서귀포시 대정읍 하모리 822-7', opened:1978, areaM2:3524,
     type:'daily', days:[], near:'', size:'mid', priority:3,
     tags:['매일 열어요','서귀포 서쪽','모슬포','중간 시장']},
    {id:'goseong5', name:'고성오일시장', official:['고성오일시장'],
     region:'서귀포시', area:'southeast', addr:'서귀포시 성산읍 고성리 1180-4', opened:1984, areaM2:5123,
     type:'oil', days:[4,9], near:'', size:'mid', priority:2,
     tags:['오일장','4·9일','서귀포 동쪽','성산','중간 시장']},
    {id:'seongsan5', name:'성산오일시장', official:['성산오일시장'],
     region:'서귀포시', area:'southeast', addr:'서귀포시 성산읍 성산리 186-1', opened:1964, areaM2:1655,
     type:'oil', days:[1,6], near:'', size:'small', priority:2,
     tags:['오일장','1·6일','서귀포 동쪽','성산','작은 시장']},
    {id:'pyoseon5', name:'표선오일시장', official:['표선오일시장'],
     region:'서귀포시', area:'southeast', addr:'서귀포시 표선면 표선리 1002-1', opened:1985, areaM2:7917,
     type:'oil', days:[2,7], near:'', size:'mid', priority:2,
     check:['확인 필요: 장날 — 공식 목록은 2·7일, 4·9일이라고 적은 웹 글도 있어요.'],
     tags:['오일장','2·7일','서귀포 동쪽','표선','중간 시장']}
  ]
};

/* 날짜 하나에 장이 서는지: 오일장은 끝자리, 31일 제외 / 매일 시장은 항상 true */
window.GYUL_TRIP.isOpen = function (market, date) {
  if (market.type === 'daily') return true;
  var d = date.getDate();
  if (d === 31) return false;
  return market.days.indexOf(d % 10) !== -1;
};
