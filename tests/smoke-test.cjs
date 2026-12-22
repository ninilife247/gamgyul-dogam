// Node-based DOM-stub smoke tests. No external packages required.
// This verifies JS rendering and core state transitions, not browser layout or hardware APIs.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const elements=new Map(), listeners={}, storage=new Map();
class El{
 constructor(id=''){this.id=id;this.value='';this.dataset={};this.attrs={};this.hidden=false;this.open=false;this.children=[];this.events={};this._html='';this.classList={add(){},remove(){},toggle(){}}}
 set innerHTML(v){this._html=String(v);this.children=[];for(const m of this._html.matchAll(/\bid=['"]([^'"]+)['"]/g))if(!elements.has(m[1]))elements.set(m[1],new El(m[1]));}
 get innerHTML(){return this._html}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,v){(this.events[k]??=[]).push(v)}
 appendChild(n){this.children.push(n)}
 scrollIntoView(){}
}
for(const m of source.replace(/<script>[\s\S]*?<\/script>/g,'').matchAll(/\bid="([^"]+)"/g))elements.set(m[1],new El(m[1]));
const tabs=[...source.matchAll(/data-tab="([^"]+)"/g)].map(m=>{const e=new El();e.dataset.tab=m[1];return e});
const get=id=>{assert(elements.has(id),'Missing element #'+id);return elements.get(id)};
const c={console,Date:class extends Date{constructor(...a){super(...(a.length?a:['2026-12-16T12:00:00']))}},document:{
 getElementById:get,querySelectorAll:s=>s==='.tab'?tabs:[],createElement:()=>new El(),addEventListener:(k,v)=>(listeners[k]??=[]).push(v)
},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},location:{hash:''},window:{scrollTo(){},addEventListener(){}},addEventListener(){},alert:m=>{throw new Error(m)},setTimeout:()=>0};
storage.set('gyul-v1',JSON.stringify({mine:{hal:{r:5,m:'예전 기록'}},buys:[{id:'old',v:'hal',vn:'한라봉',price:9000}]}));// 예전 브라우저 기록이 있어도 읽지 않아야 해요
vm.createContext(c);
const run=s=>vm.runInContext(s,c);run(fs.readFileSync(path.join(__dirname,'../scripts/experience.js'),'utf8'));for(const m of source.matchAll(/<script>([\s\S]*?)<\/script>/g))run(m[1]);
assert.match(get('homeCards').innerHTML,/노지감귤/); assert.match(get('homeCards').innerHTML,/황금향/);
assert.match(get('homeCards').innerHTML,/images\/bt.jpg/);
for(const t of tabs){ t.onclick();assert.equal(get('p-'+t.dataset.tab).hidden,false);assert.equal(t.attrs['aria-selected'],'true'); }
run('S.sel=7;renderHome()');assert.match(get('homeCards').innerHTML,/하우스감귤/);assert.doesNotMatch(get('homeCards').innerHTML,/노지감귤/);
get('homeSearch').value='하우스';run('renderHome()');assert.match(get('homeCards').innerHTML,/하우스감귤/);get('homeSearch').value='';
run("S.sel=12;quiz={t:['sweet'],p:['gift']};renderQuiz()");assert.match(get('quiz').innerHTML,/이 귤들이 잘 맞을 거예요/);
// 맛 여러 개 고르기: 달콤+새콤을 함께 고를 수 있고, '잘 모르겠어요'는 다른 맛과 같이 고를 수 없어요.
assert.equal(run("quiz={t:['sweet','sour'],p:['me'],note:''};renderQuiz();quizPick().length"),3);assert.match(run("quizWhy(quizPick()[0])"),/단맛|새콤함|구매 추천|만날 수/);assert.equal(run("JSON.stringify(recQuizData().tastes)"),'["sweet","sour"]');
assert.match(get('quiz').innerHTML,/data-qshop=/);
run("S.tab='varieties';S.view='all';render()");get('query').value='한라봉';run('renderVarieties()');assert.match(get('list').innerHTML,/한라봉/);
get('query').value='';get('category').value='rare';run('renderVarieties()');assert.match(get('list').innerHTML,/달코미/);get('category').value='';
run("S.view='table';renderVarieties()");assert.match(get('list').innerHTML,/class="mx"/);
run("S.view='all';S.cmp=['bt','hal'];renderVarieties()");assert.match(get('cmpPanel').innerHTML,/나란히 놓고 볼까요/);assert.match(get('cmpPanel').innerHTML,/한라봉/);
run("S.mine.bt={r:4,t:true,m:'테스트'};S.buys.push({id:'test',v:'bt',vn:'노지감귤',price:12000,kg:2,shop:'테스트 시장'});save();S.tab='records';render()");
assert.match(get('p-records').innerHTML,/12,000원/);assert.match(get('p-records').innerHTML,/테스트 시장/);assert.equal(JSON.parse(storage.get('gyul-v1')).buys[0].id,'old','guest mode must not write browser records');assert.equal(run('AUTH.mode'),'guest');assert.equal(run('S.mine.hal'),undefined,'old browser records are not loaded');
assert.match(get('p-records').innerHTML,/로그인 없이 쓰는 중이에요/);assert.match(get('p-records').innerHTML,/로그인하고 쓰기는 준비 중이에요/);assert.doesNotMatch(get('p-records').innerHTML,/저장된 기록|data-fav=/);
run("S.tab='market';marketFruit='hal';render()");assert.match(get('p-market').innerHTML,/한라봉 사러 가는 길/);assert.match(get('p-market').innerHTML,/map.naver.com/);
run("S.tab='wiki';render()");get('wikiName').value='테스트';get('wikiText').value='제보 내용';get('wikiType').value='품종 정보 수정';for(const cb of listeners.click)cb({target:{closest:s=>s==='button'?{id:'wikiSave',dataset:{}}:null}});assert.match(storage.get('gyul-wiki-drafts'),/제보 내용/);
for(const m of source.matchAll(/images\/([\w-]+\.jpg)/g))assert.ok(fs.existsSync(path.join(__dirname,'../images',m[1])),m[1]);
run(fs.readFileSync(path.join(__dirname,'../data/trip-markets.js'),'utf8'));
const clk=ds=>{for(const cb of listeners.click)cb({target:{closest:s=>s==='button'?{dataset:ds}:null}})}, mk=()=>get('p-market').innerHTML;
run("S.tab='market';marketFruit='';render()");assert.match(mk(),/여행 날짜로 장보기 계획/);
clk({trip:'start'});assert.match(mk(),/언제 제주에 도착하세요/);assert.match(mk(),/1 \/ 4/);assert.match(mk(),/data-tnav="next" disabled/);
clk({tq:'start',tv:'2027-01-11'});clk({tnav:'next'});assert.match(mk(),/며칠 머무세요/);assert.match(mk(),/2 \/ 4/);
clk({tq:'nights',tv:'3'});clk({tnav:'next'});clk({tq:'stay',tv:'sgp'});clk({tnav:'next'});assert.match(mk(),/결과 받기/);
clk({tnav:'prev'});assert.match(mk(),/주로 어디에 머무세요/);assert.match(mk(),/data-tv="sgp" aria-pressed="true"/);clk({tnav:'next'});
clk({tq:'when',tv:'during'});clk({tnav:'next'});
{const r=mk();assert.match(r,/장보기 계획이 나왔어요/);for(const n of ['대정오일시장','성산오일시장','표선오일시장','중문오일시장','서귀포향토오일시장','고성오일시장','공항 가는 길에','제주 동문시장','1월'])assert.ok(r.includes(n),n);assert.doesNotMatch(r,/한림오일시장/);
 assert.match(r,/추천 시장/);assert.match(r,/점수는 이렇게 매겼어요/);
 const sc=[...r.matchAll(/class="trip-score">(\d+)점/g)].map(m=>+m[1]);assert.ok(sc.length===5&&sc.every((x,i)=>!i||x<=sc[i-1]),'rank scores '+sc);
 assert.match(r,/trip-why/);assert.doesNotMatch(r,/>서문공설시장<\/a> <span class="trip-score">/);}
{const r=mk();for(const n of ['결과 복사하기','다시 받기','입력 바꾸기'])assert.ok(r.includes(n),n);}
run("globalThis.__share=tripShareText()");{const t=run("__share")||c.__share;assert.ok(typeof t==='string','share text');for(const n of ['[귤도감] 제주 귤 장보기 계획','추천 시장','1. ','날짜별 장날','이 기간에 살 수 있는 귤','github.io/gamgyul-dogam'])assert.ok(t.includes(n),'share:'+n);}
clk({tnav:'again'});assert.match(mk(),/규칙 추천은 같은 답이면 결과가 같아요/);
clk({tnav:'edit'});assert.match(mk(),/언제 제주에 도착하세요/);assert.match(mk(),/1 \/ 4/);
clk({tnav:'next'});clk({tnav:'next'});clk({tnav:'next'});clk({tnav:'next'});assert.match(mk(),/장보기 계획이 나왔어요/);
run("window.GYUL_TRIP.__M=window.GYUL_TRIP.MARKETS;window.GYUL_TRIP.MARKETS=[];renderMarket()");
{const r=mk();assert.match(r,/조건에 맞는 시장이 없어요/);assert.match(r,/data-tnav="widen"/);assert.doesNotMatch(r,/결과 복사하기/);assert.match(r,/이 기간에 살 수 있는 귤/);}
clk({tnav:'widen'});assert.match(mk(),/조건에 맞는 시장이 없어요/);assert.doesNotMatch(mk(),/data-tnav="widen"/);
run("window.GYUL_TRIP.MARKETS=window.GYUL_TRIP.__M;trip.stay='sgp';renderMarket()");assert.match(mk(),/장보기 계획이 나왔어요/);
clk({tnav:'close'});assert.match(mk(),/어디서 살까요/);
run(fs.readFileSync(path.join(__dirname,'../data/farms.js'),'utf8'));
// 로그인하고 쓰기: 서버 기록 ↔ 화면 상태, 목록·자세히, 남기기·찜 버튼 (서버 동작은 tests/auth-test.cjs)
{run("S.mine={};S.buys=[];S.custom=[];AUTH.mode='user';AUTH.user='tester';AUTH.server=true;AUTH.recs=["
 +"{id:'r_1',type:'taste',createdAt:'2026-12-16T01:00:00Z',updatedAt:'2026-12-16T01:00:00Z',data:{varietyId:'bt',stars:4,tried:true,memo:'달아요'}},"
 +"{id:'r_2',type:'buy',createdAt:'2026-12-16T02:00:00Z',updatedAt:'2026-12-16T02:00:00Z',data:{ref:'b1',varietyId:'hal',varietyName:'한라봉',date:'2026-12-15',price:20000,kg:2,shop:'동문시장',memo:''}},"
 +"{id:'r_3',type:'fav',createdAt:'2026-12-16T03:00:00Z',updatedAt:'2026-12-16T03:00:00Z',data:{kind:'farm',targetId:'farm-museum',name:'서귀포감귤박물관'}},"
 +"{id:'r_4',type:'trip',createdAt:'2026-12-16T04:00:00Z',updatedAt:'2026-12-16T04:00:00Z',data:{start:'2026-12-22',nights:1,stay:'sgp',when:'any',days:[{date:'2026-12-22',markets:[]},{date:'2026-12-23',markets:['jungmun5']}]}}];applyRecs()");
 assert.equal(run('S.mine.bt.r'),4);assert.equal(run('S.buys[0].price'),20000);assert.equal(run('authWanted().size'),2,'only taste/buy/custom are synced from state');
 assert.equal(run("JSON.stringify(authWanted().get('taste:bt').data)"),JSON.stringify({varietyId:'bt',stars:4,tried:true,memo:'달아요'}),'unchanged taste needs no update');
 run("S.tab='records';render()");let r=get('p-records').innerHTML;assert.match(r,/tester<\/b> 계정으로 쓰고 있어요/);assert.match(r,/저장된 기록/);assert.match(r,/data-auth="logout"/);
 for(const w of ['맛 기록','구매 기록','찜','장보기 계획','노지감귤 ★★★★☆ · 먹어봤어요','한라봉 · 20,000원 · 2026-12-15','체험 농장 · 서귀포감귤박물관','12월 22일 (화) 도착 · 1박 2일 · 서귀포 쪽'])assert.ok(r.includes(w),'record list shows '+w);
 assert.ok(r.indexOf('장보기 계획')<r.indexOf('노지감귤 ★'),'newest first');assert.match(r,/data-recopen="r_1"[^>]*aria-expanded="false"/);assert.match(r,/data-recdel="r_2"/);
 clk({recopen:'r_4'});r=get('authRecs').innerHTML;assert.match(r,/data-recopen="r_4"[^>]*aria-expanded="true"/);assert.match(r,/<dt>12월 23일 \(수\)<\/dt><dd>오일장: 중문오일시장<\/dd>/);assert.match(r,/머무는 쪽에 서는 오일장이 없어요/);
 clk({recf:'fav'});r=get('authRecs').innerHTML;assert.match(r,/서귀포감귤박물관/);assert.doesNotMatch(r,/한라봉 · 20,000원/);run("AUTH.filter='all';AUTH.open=''");
 run("S.tab='market';trip.on=false;chat.on=false;render()");assert.match(mk(),/data-fav="farm" data-favid="farm-museum"[^>]*aria-pressed="true">찜했어요/);assert.match(mk(),/data-fav="market" data-favid="제주 동문시장"[^>]*aria-pressed="false">찜하기/);
 run("S.sel=12;quiz={t:['sweet'],p:['gift'],note:''};renderQuiz()");assert.match(get('quiz').innerHTML,/data-recsave="quiz"/);assert.equal(run('JSON.stringify(recQuizData().purposes)'),'["gift"]');
 run("AUTH.mode='guest';AUTH.recs=[];S.mine={};S.buys=[];renderQuiz()");assert.doesNotMatch(get('quiz').innerHTML,/data-recsave/);run("quiz={t:'',p:[],note:''}");}
// 귤 따기 체험(비짓제주에 소개된 농장): 데이터 검사 → 사러 가기 탭 → 머무는 곳·조건 거르기 → 결과 없음
{const F=run('window.GYUL_FARMS'),T=run('window.GYUL_TRIP');assert.equal(F.sample,false);assert.ok(F.FARMS.length>=5);const ids=F.FARMS.map(f=>f.id);assert.equal(new Set(ids).size,ids.length,'farm ids unique');
 for(const f of F.FARMS){assert.ok(T.AREAS[f.area],'farm area '+f.id);assert.match(f.src,/^https:\/\/www\.visitjeju\.net\/kr\/detail\/view\?contentsid=/,'farm src '+f.id);assert.ok(f.months===null||f.months.length===2,'farm months '+f.id);assert.ok([true,null].includes(f.kids)&&[true,null].includes(f.house),'farm flags '+f.id);}}
const farmN=()=>{const r=mk(),i=r.indexOf('id="farmSec"');return i<0?-1:(r.slice(i).match(/<article class="card mk-card">/g)||[]).length;};
run("S.tab='market';trip.on=false;chat.on=false;marketFruit='';render()");{const r=mk();assert.match(r,/귤 따기 체험/);assert.match(r,/비짓제주에 귤 따기 체험이 소개된 농장이에요/);assert.equal(farmN(),5);assert.match(r,/12월은 체험 시기라고 안내돼요/);assert.match(r,/12월에 되는지는 페이지에 없어요/);assert.match(r,/체험 시기: 정보 없음/);assert.match(r,/visitjeju\.net\/kr\/detail\/view\?contentsid=CNTS_300000000012832/);assert.match(r,/주소\(제주시 화북이동\)와 지역 표시\(서귀포시 안덕\)가 서로 달라요/);}
clk({farmstay:'east'});assert.equal(farmN(),2);assert.match(mk(),/최남단체험감귤농장/);assert.match(mk(),/해품은체험농장/);
clk({farmopt:'house'});assert.equal(farmN(),1);assert.match(mk(),/비가림 하우스 체험이 있다고 소개돼요/);
clk({farmstay:'west'});assert.equal(farmN(),0);assert.match(mk(),/조건에 맞는 농장이 귤도감 자료에 없어요. 없는 농장을 지어내지 않을게요/);
clk({farmclear:'1'});assert.equal(farmN(),5);
// 장보기 물어보기(챗봇): 데이터 검사 → 인사 → 질문 → 되묻기 → 자료로 답 → 자료 밖·없는 결과는 솔직히
run(fs.readFileSync(path.join(__dirname,'../data/trip-guide.js'),'utf8'));run(fs.readFileSync(path.join(__dirname,'../data/chat-shopping.js'),'utf8'));
{const C=run('window.GYUL_CHAT'),T=run('window.GYUL_TRIP'),G=run('window.GYUL_TRIP_GUIDE');const items=[...C.PLACES,...C.FAQ,...C.OUT_OF_SCOPE,...C.HOLIDAYS];
 assert.ok(items.length+C.QUICK.length>=20,'chat data 20+');const ids=[...items,...C.QUICK].map(x=>x.id||x.date);assert.equal(new Set(ids).size,ids.length,'chat ids unique');
 for(const x of items)assert.ok(x.status===undefined||x.status===''||x.status==='확인 필요','status '+(x.id||x.date));
 for(const p of C.PLACES){assert.ok(T.STAYS[p.stay],'stay '+p.id);assert.ok(T.AREAS[p.area],'area '+p.id);}
 const gid=new Set(G.ITEMS.map(x=>x.id));for(const f of C.FAQ)for(const g of f.guide||[])assert.ok(gid.has(g),'guide '+g);
 for(const h of C.HOLIDAYS)assert.match(h.date,/^\d{4}-\d{2}-\d{2}$/);}
run("S.tab='market';trip.on=false;marketFruit='';render()");assert.match(mk(),/장보기 물어보기/);assert.match(mk(),/data-chat="start"/);
clk({chat:'start'});assert.match(mk(),/안녕하세요, 귤도감이에요/);assert.match(mk(),/data-cq="q-today"/);assert.match(mk(),/id="chatForm"/);
const lastMsg=()=>{const r=mk();return r.slice(r.lastIndexOf('id="chatLast"'))};
// 규칙 대화(AI 없음): 질문 → 저장된 정보로 바로 답. 되묻지 않고, 추천 순서도 매기지 않아요
run("chatSend('서귀포에 묵는데 12월 22일부터 3박 4일 있어요');renderMarket()");{const r=lastMsg();for(const n of ['12월 22일 (화) ~ 12월 25일 (금) · 3박 4일 · 서귀포 쪽 기준이에요','중문오일시장','서귀포향토오일시장','서귀포매일올레시장','3·8일장','표선오일시장','성탄절','머무는 쪽에 서는 오일장이 없어요','data-chat="plan"','data-chat="pickstay"','data-chat="pickdate"'])assert.ok(r.includes(n),'chat answer '+n);
 assert.match(r,/표선오일시장<\/a> <small>2·7일장<\/small> <span class="trip-check">확인 필요/);assert.doesNotMatch(r,/먼저 가 볼 시장|사고 싶으세요|머무세요\?|도착하세요\?|말하지 않은 조건/);}
clk({chat:'plan'});assert.match(mk(),/장보기 계획이 나왔어요/);assert.equal(run('trip.step'),4);assert.equal(run('chat.on'),false);
clk({chat:'start'});run("chatSend('한라봉 가격 얼마예요?');renderMarket()");assert.match(lastMsg(),/저장된 정보에는 없어요/);assert.match(lastMsg(),/가격은 가게와 포장 단위마다 달라서 귤도감 자료에 없어요/);
run("chatSend('장날이 뭐예요?');renderMarket()");assert.match(lastMsg(),/날짜 끝자리로 장날이 정해져요/);
run("chatSend('귤 들고 비행기 타도 돼요?');renderMarket()");assert.match(lastMsg(),/국내선 기내 가방/);assert.match(lastMsg(),/확인 필요/);
run("chatSend('ㅋㅋㅋ');renderMarket()");assert.match(lastMsg(),/저장된 정보에는 없어요/);assert.match(lastMsg(),/찾지 못했어요/);
clk({cq:'q-today'});assert.match(lastMsg(),/당일치기 · 제주 전체 기준이에요/);assert.match(lastMsg(),/ 외 7곳/);assert.match(lastMsg(),/말하지 않은 조건은 제주 전체로 봤어요/);
clk({chat:'pickstay',cl:'머무는 곳 고르기'});assert.match(lastMsg(),/머무는 곳을 골라 주세요/);assert.match(mk(),/data-ca="stay" data-cv="east"/);
clk({ca:'stay',cv:'east',cl:'동쪽 (성산·함덕)'});assert.match(lastMsg(),/동쪽 \(성산·함덕\) 기준이에요/);assert.match(lastMsg(),/함덕오일시장/);assert.match(lastMsg(),/성산오일시장/);
clk({chat:'pickdate',cl:'날짜 고르기'});assert.match(lastMsg(),/도착하는 날을 골라 주세요/);assert.match(mk(),/id="chatDate"/);
clk({ca:'start',cv:'2026-12-19',cl:'12/19 (토)'});assert.match(lastMsg(),/12월 19일 \(토\) · 당일치기 · 동쪽/);
run("chatSend('12월 20일부터 9박 서귀포');renderMarket()");assert.match(mk(),/6박 7일까지 볼 수 있어요/);
clk({cq:'q-airport'});assert.match(lastMsg(),/돌아가는 날 공항 가까운 쪽 시장: .*제주 동문시장/);
run("window.GYUL_TRIP.__M=window.GYUL_TRIP.MARKETS;window.GYUL_TRIP.MARKETS=[];chat.slots={start:'2026-12-22',nights:0,stay:'east'};chatAnswer();renderMarket()");
{const r=lastMsg();assert.match(r,/저장된 정보에는 없어요/);assert.match(r,/귤도감 자료에서 찾지 못했어요. 없는 시장을 지어내지 않을게요/);assert.match(r,/data-chat="widen"/);}
clk({chat:'widen',cl:'제주 전체로 보기'});assert.match(lastMsg(),/찾지 못했어요/);assert.doesNotMatch(lastMsg(),/data-chat="widen"/);
run("window.GYUL_TRIP.MARKETS=window.GYUL_TRIP.__M");clk({chat:'close'});assert.match(mk(),/어디서 살까요/);
run("S.tab='home';hashEntry('chat');render()");assert.equal(run('S.tab'),'market');assert.match(mk(),/안녕하세요, 귤도감이에요/);assert.match(mk(),/지금은 AI 없이 규칙으로 답해요/);clk({chat:'close'});
// AI 대화: 직접 쓴 질문은 AI → 답이 없거나 검사에 걸리면 규칙. 버튼은 늘 규칙
(async()=>{const tick=()=>new Promise(r=>setImmediate(r));
 const w={GYUL_AI_CONFIG:{enabled:true,endpoint:'x',features:{shopChat:true},blockedPatterns:['\\d[\\d,]*\\s*원','재고']}};new Function('window',fs.readFileSync(path.join(__dirname,'../scripts/ai-client.js'),'utf8'))(w);
 const inp=run("buildChatAIInput('서귀포향토오일시장 언제 열려요?')");assert.equal(inp.markets.length,20);assert.equal(inp.openDays.length,14);assert.ok(inp.faq.length&&inp.outOfScope.length&&inp.guide.length&&inp.holidays.length&&inp.places.length===24);assert.equal(inp.stays.find(x=>x.id==='jeju').areaLabels.join(','),'제주시내,제주 서쪽,제주 동쪽');assert.equal(inp.markets.find(m=>m.id==='jeju5').dateCheck,false);assert.equal(inp.markets.find(m=>m.id==='hallim5').dateCheck,true);
 const ck=w.GyulAI.checkShopChat,good={found:true,title:'서귀포향토오일시장은 4·9일장이에요',body:'날짜 끝자리가 4, 9인 날에 서요. 가까운 장날은 12월 19일이에요.',tip:'',sources:['sgp5']};
 assert.ok(ck(good,inp),'good AI answer');
 assert.equal(ck({...good,title:'며칠에 도착하세요?'},inp),null,'no asking back');
 assert.equal(ck({...good,body:'없는마을시장도 열어요. 들러 보세요.'},inp),null,'no made-up market');
 assert.equal(ck({...good,body:'1월 30일에 서요. 들러 보세요.'},inp),null,'no made-up date');
 assert.equal(ck({...good,sources:['made-up']},inp),null,'unknown source');assert.equal(ck({...good,sources:[]},inp),null,'no source');
 assert.equal(ck({found:false,title:'모르겠어요',body:'귤 가격은 저장돼 있지 않아요.',tip:'',sources:['x-price']},inp).title,'저장된 정보에는 없어요');
 assert.equal(ck({found:false,title:'x',body:'한라봉은 1kg에 10,000원이에요.',sources:[]},inp),null,'no price');
 run("GyulAI={isOn:k=>k==='shopChat',shopChat:i=>__ai(i)}");
 c.__ai=()=>Promise.resolve(ck(good,inp));clk({chat:'start'});assert.match(mk(),/직접 쓴 질문은 AI가 저장된 정보 안에서 답하고/);
 run("chatSend('서귀포향토오일시장 언제 열려요?',null,true);renderMarket()");assert.match(lastMsg(),/저장된 정보에서 찾고 있어요/);assert.match(lastMsg(),/data-chat="skipai"/);
 await tick();assert.match(lastMsg(),/서귀포향토오일시장은 4·9일장이에요/);assert.match(lastMsg(),/AI가 귤도감에 저장된 정보 안에서 쓴 답/);assert.doesNotMatch(mk(),/저장된 정보에서 찾고 있어요/);
 c.__ai=()=>Promise.resolve(null);run("chatSend('한라봉 가격 얼마예요?',null,true)");await tick();assert.match(lastMsg(),/AI 답을 받지 못해서 규칙으로 답해요/);assert.match(lastMsg(),/저장된 정보에는 없어요/);
 c.__ai=()=>new Promise(()=>{});run("chatSend('내일 열리는 시장 있어요?',null,true);renderMarket()");clk({chat:'skipai',cl:'기다리지 않고 바로 보기'});assert.match(lastMsg(),/AI 답을 기다리지 않고 규칙으로 답해요/);assert.match(lastMsg(),/날짜별 장날/);assert.doesNotMatch(mk(),/저장된 정보에서 찾고 있어요/);
 let called=0;c.__ai=()=>{called++;return Promise.resolve(good)};clk({cq:'q-oilday'});await tick();assert.equal(called,0,'buttons stay rule-based');assert.match(lastMsg(),/날짜 끝자리로 장날이 정해져요/);
 run("GyulAI=undefined");clk({chat:'close'});
 // Additive experience integration and real interaction state (no live DB calls).
 run("S.tab='experience';EX.view='hub';render()");const xp=()=>get('p-experience').innerHTML;
 assert.match(xp(),/가상 감귤 시장/);assert.match(xp(),/감귤 여권/);
 clk({exView:'market'});run("EX.month=12;EX.fruit='bt';renderExperience()");assert.match(xp(),/노지감귤/);assert.match(xp(),/exp-hotspot/);
 get('exKg').value='2';get('exPrice').value='4500';clk({exAdd:'1'});assert.equal(run('EX.cart.length'),1);assert.match(xp(),/9,000원/);clk({exRemove:'0'});assert.equal(run('EX.cart.length'),0);
 clk({exView:'lab'});assert.match(xp(),/당산비/);assert.match(xp(),/품종 나란히 비교/);run("EX.sweet=16;EX.sour=1");assert.match(run('exTaste()'),/단맛/);
 clk({exView:'season'});clk({exMonth:'7'});assert.match(xp(),/여름/);clk({exSeasonmarket:'1'});assert.equal(run('EX.month'),7);assert.match(xp(),/하우스감귤/);
 clk({exView:'farm'});clk({exFacility:'2'});clk({exMulch:'1'});assert.match(xp(),/타이벡은 함께 적용/);clk({exGrow:'1'});assert.equal(run('EX.stage'),1);assert.match(xp(),/착과/);
 clk({exView:'kitchen'});clk({exRecipe:'5'});assert.match(xp(),/감귤 말랭이/);run("EX.grams=1000;renderExperience()");assert.match(xp(),/1000 g/);
 clk({exView:'passport'});assert.match(xp(),/시식 기록 남기기/);get('exRecordFruit').value='hal';get('exRecordRating').value='5';get('exRecordNote').value='달콤했어요';clk({exRecord:'1'});assert.equal(run('exRecords().length'),1);assert.match(xp(),/달콤했어요/);assert.equal(run('AUTH.mode'),'guest');
 clk({exView:'label'});clk({exSample:'노지 타이벡 13브릭스 3kg'});assert.match(xp(),/13 °Bx/);assert.match(xp(),/3 kg/);
 clk({exView:'quiz'});clk({exAnswer:'hal'});assert.equal(run('EX.score'),1);clk({exNext:'1'});assert.equal(run('EX.quizIndex'),1);
 clk({exView:'travel'});get('exPriceA').value='10000';get('exWeightA').value='2';get('exPriceB').value='18000';get('exWeightB').value='4';clk({exPricecompare:'1'});assert.match(get('exPriceResult').textContent,/B가 kg당 500원/);
 clk({jump:'home'});assert.equal(run('S.tab'),'home');assert.equal(get('p-experience').hidden,true);
 console.log('PASS: experience hub, market basket, lab, season, farm, kitchen, passport, label, quiz, travel unit-price, existing tab return.');
 console.log('PASS: 8 tabs (7 original + experience), trip plan wizard/result actions/share text/empty state, guest mode keeps no records, login mode record list/detail/save/fav, farm picking (Visit Jeju) data/filters/no-result, shopping chatbot data/rule answer/pick buttons/out-of-scope/no-result/AI answer+check+rule fallback, home month/search, quiz, catalogue search/rare/table, compare, records/storage, market links, wiki draft, local images.');
})().catch(e=>{console.error(e);process.exit(1)});
