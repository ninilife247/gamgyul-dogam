/*
 * 귤 따기 체험 농장 — 비짓제주(제주도 공식 관광정보 포털)에 소개된 농장
 *
 * 2026-12-18에 각 농장의 비짓제주 페이지(src)를 열어서, 페이지에 적힌 내용만 옮겼어요.
 *  - 페이지에 없는 것은 null로 두고 화면에 "정보 없음"으로 보여 줘요. 짐작해서 채우지 않아요.
 *  - 가격·전화번호·운영 시간은 넣지 않아요. 자주 바뀌어서 농장에 직접 확인하게 해요.
 *  - 체험 예약·판매 연결은 귤도감에서 하지 않아요(준비 중). 비짓제주 페이지와 지도로만 이어 줘요.
 *  - 예전 예시 데이터(가상 농장 A~H)는 감귤도감_백업/farms_예시.js 에 있어요.
 *
 * 항목
 *  id      고유 id (바꾸지 않기)
 *  name    비짓제주 페이지의 이름
 *  addr    주소의 시·읍·면·동 (페이지 주소에서 옮김)
 *  area    지역 (data/trip-markets.js 의 AREAS 키). 주소의 읍·면·동으로 정했어요.
 *          남원읍은 AREAS에 따로 없어서 서귀포 동쪽(southeast)에 묶었어요(편집상 구분, 확인 필요).
 *  fruits  페이지에 적힌 체험·재배 귤 (문장 그대로 줄인 것)
 *  season  페이지에 적힌 체험 시기 (문장). 없으면 null
 *  months  season을 달 범위로 옮긴 것 [시작, 끝]. 페이지에 시작·끝이 다 있을 때만. 없으면 null
 *  kids    페이지에 아이·어린이·가족 이야기가 있으면 true, 없으면 null
 *  house   페이지에 하우스(비가림) 체험이 있으면 true, 없으면 null
 *  check   이 농장 정보에서 따로 확인이 필요한 점
 *  src     비짓제주 페이지 주소
 */
window.GYUL_FARMS = {
  made: '2026-12-18',
  sample: false,
  SOURCE: '비짓제주(제주도 공식 관광정보 포털)',
  NOTE: '비짓제주에 귤 따기 체험이 소개된 농장이에요. 2026년 12월 18일에 페이지를 확인했어요.',
  CHECK: '체험 시기·운영 여부·요금은 해마다 바뀌어요. 가기 전에 농장에 꼭 확인해 주세요.',
  BOOK: '귤도감은 예약을 받지 않아요(연결 준비 중). 예약과 문의는 농장에 직접 해 주세요.',
  FARMS: [
    {id:'farm-museum', name:'서귀포감귤박물관 (감귤따기체험)', addr:'서귀포시 신효동', area:'sgp',
     fruits:'노지감귤', season:'11월부터 1월까지', months:[11, 1], kids:null, house:null,
     check:'', src:'https://www.visitjeju.net/kr/detail/view?contentsid=CNTS_300000000012832'},
    {id:'farm-choenamdan', name:'최남단체험감귤농장', addr:'서귀포시 남원읍', area:'southeast',
     fruits:'계절별로 극조생 감귤, 하우스 감귤, 한라봉·청견 등', season:'날씨와 계절에 상관없이 1년 내내', months:[1, 12], kids:true, house:true,
     check:'남원읍을 서귀포 동쪽으로 묶은 것은 편집상 구분이에요.', src:'https://www.visitjeju.net/kr/detail/view?contentsid=CONT_000000000500626'},
    {id:'farm-nangman', name:'낭만농장 귤밭76번지', addr:'제주시 화북이동', area:'city',
     fruits:'감귤', season:'겨울', months:null, kids:true, house:null,
     check:'페이지의 주소(제주시 화북이동)와 지역 표시(서귀포시 안덕)가 서로 달라요. 주소를 따랐어요.', src:'https://www.visitjeju.net/kr/detail/view?contentsid=CNTS_000000000020686'},
    {id:'farm-haepum', name:'해품은체험농장', addr:'서귀포시 성산읍', area:'southeast',
     fruits:'감귤·한라봉·황금향·레드향·천혜향·카라향을 재배 (체험 귤은 페이지에 없음)', season:null, months:null, kids:true, house:null,
     check:'어떤 귤을 언제 딸 수 있는지 페이지에 없어요.', src:'https://www.visitjeju.net/kr/detail/view?contentsid=CNTS_000000000019654'},
    {id:'farm-gyulbit', name:'귤빛정원 감귤체험농장', addr:'제주시 애월읍', area:'west',
     fruits:'감귤·만감류 (계절에 따라 바뀔 수 있음)', season:'10월부터 (끝나는 달은 페이지에 없음)', months:null, kids:true, house:null,
     check:'', src:'https://www.visitjeju.net/kr/detail/view?contentsid=CNTS_300000000013405'}
  ]
};
