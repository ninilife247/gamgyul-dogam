/* Additive experience module. Existing catalogue and authentication stay authoritative. */
var EX={
 view:'hub',month:null,fruit:'',cart:[],budget:30000,kg:1,price:0,purpose:'가정용',
 compare:['bt','hal'],sweet:12,sour:1,season:12,facility:0,mulch:false,stage:0,
 water:'적정',sun:'충분',recipe:0,grams:500,checks:[],quizIndex:0,answer:null,score:0,
 label:'',recordFruit:'bt',passportFilter:'all'
};
const EX_TILES=[
 ['market','가상 감귤 시장','제철 귤을 고르고 장보기 예산도 계산해요.'],
 ['lab','감귤 시식 연구소','품종을 비교하고 단맛과 신맛의 균형을 살펴봐요.'],
 ['season','감귤의 사계절','같은 감귤밭에서 열두 달의 변화를 경험해요.'],
 ['farm','나만의 감귤 농장','재배 환경을 바꿔보고 열매의 성장 과정을 살펴봐요.'],
 ['kitchen','감귤 키친','남은 귤을 활용하고 레시피 양을 계산해요.'],
 ['passport','나의 감귤 여권','제주에서 맛본 감귤을 한 알씩 기록해요.'],
 ['label','감귤 라벨 해독기','상자에 적힌 재배방식과 당도 표시를 읽어요.'],
 ['quiz','감귤 퀴즈','일러스트와 특징으로 품종을 맞혀 봐요.'],
 ['travel','감귤 여행','검증된 제주 시장·농장 정보와 장보기 계획을 연결해요.']
];
const exName=v=>v.n.split(' (')[0];
const exList=()=>all().filter(v=>!v.custom&&IMG_FILES[v.id]);
const exFruit=id=>exList().find(v=>v.id===id);
const exMoney=n=>Math.round(n).toLocaleString('ko-KR')+'원';
const exArt=(v,cls='')=>v&&IMG_FILES[v.id]?'<img class="'+cls+'" src="'+IMG_FILES[v.id]+'" alt="'+esc(exName(v))+' 일러스트" loading="lazy">':'';
const exOpt=(items,val)=>items.map(([id,label])=>'<option value="'+esc(String(id))+'" '+(String(id)===String(val)?'selected':'')+'>'+esc(String(label))+'</option>').join('');
const exSelect=(id,items,val,label)=>'<label>'+label+'<select id="'+id+'">'+exOpt(items,val)+'</select></label>';
const exBtn=(key,val,label,active=false)=>'<button type="button" class="chip exp-choice" data-ex-'+key+'="'+esc(String(val))+'" aria-pressed="'+active+'">'+esc(label)+'</button>';
const exChoices=()=>exList().map(v=>[v.id,exName(v)]);
const exView=v=>{EX.view=v;renderExperience();if(typeof window.scrollTo==='function')window.scrollTo(0,0)};
const exRecords=()=>{try{const d=JSON.parse(localStorage.getItem('gyul-experience-passport-v1')||'[]');return Array.isArray(d)?d:[]}catch(e){return []}};
function exWrite(d){try{localStorage.setItem('gyul-experience-passport-v1',JSON.stringify(d));return true}catch(e){return false}}
function exCopy(t,el){if(typeof navigator!=='undefined'&&navigator.clipboard)navigator.clipboard.writeText(t).then(()=>{if(el)el.textContent='복사했어요.'}).catch(()=>{if(el)el.textContent=t});else if(el)el.textContent=t}
function exDownload(d,name){const url=URL.createObjectURL(new Blob([d],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function exTile([id,title,desc]){return '<button class="exp-tile" data-ex-view="'+id+'"><span class="exp-tile-image exp-cover-'+id+'" aria-hidden="true"></span><span class="exp-tile-copy"><b>'+title+'</b><small>'+desc+'</small></span></button>'}
function renderExperience(){
 const root=document.getElementById('p-experience');if(!root)return;
 if(EX.month==null)EX.month=S.sel;
 const title=EX_TILES.find(x=>x[0]===EX.view);
 const nav='<div class="exp-nav" role="group" aria-label="체험 콘텐츠">'+exBtn('view','hub','체험관',EX.view==='hub')+EX_TILES.map(x=>exBtn('view',x[0],x[1],EX.view===x[0])).join('')+'</div>';
 const body=EX.view==='hub'?'<div class="exp-tiles">'+EX_TILES.map(exTile).join('')+'</div><section class="exp-panel"><h3>실제 제주 여행으로 이어가기</h3><p>귤을 골랐다면 기존 장보기 계획과 시장·감귤 따기 체험 정보를 확인하세요.</p><div class="exp-controls"><button class="go" data-tripgo="1">여행 장보기 계획</button><button class="chip" data-jump="market">시장과 체험 농장 찾기</button><button class="chip" data-jump="varieties">전체 귤도감</button></div></section>':({market:exMarket,lab:exLab,season:exSeason,farm:exFarm,kitchen:exKitchen,passport:exPassport,label:exLabel,quiz:exQuiz,travel:exTravel}[EX.view]||(()=>''))();
 root.innerHTML='<div class="exp-shell"><div class="exp-head"><div><h2 class="exp-title">'+(title?title[1]:'감귤 체험관')+'</h2><p class="exp-lead">'+(title?title[2]:'제주 감귤을 직접 탐색하고, 비교하고, 여행에 담아 보세요.')+'</p></div>'+(title?'<button class="chip" data-ex-view="hub">모든 체험 보기</button>':'')+'</div>'+(EX.view==='hub'?'':nav)+body+'</div>';
}
function exMarket(){
 const list=exList().filter(v=>canBuy(v,EX.month));if(!list.some(v=>v.id===EX.fruit))EX.fruit=list[0]?.id||'';
 const hot=[['bt','온주감귤',17],['hal','한라봉',49],['red','레드향',79]].map(([id,n,x])=>{if(id==='bt'&&!list.some(v=>v.id==='bt')&&list.some(v=>v.id==='house'))id='house';return '<button class="exp-hotspot" style="left:'+x+'%" '+(list.some(v=>v.id===id)?'data-ex-fruit="'+id+'"':'disabled')+' aria-label="'+n+(list.some(v=>v.id===id)?' 선택':' · 이번 달 구매 예상 아님')+'">'+n+'</button>'}).join('');
 const v=exFruit(EX.fruit),total=EX.cart.reduce((s,x)=>s+x.price*x.kg,0),money=EX.budget-total;
 const cart=EX.cart.length?EX.cart.map((x,i)=>'<div class="exp-cart-row"><div><b>'+esc(x.name)+'</b><br>'+x.kg+'kg · '+esc(x.purpose)+' · '+exMoney(x.kg*x.price)+'</div><button class="chip" data-ex-remove="'+i+'">빼기</button></div>').join(''):'<p class="exp-empty">아직 담은 귤이 없어요.</p>';
 return '<div class="exp-grid"><section class="exp-panel"><div class="exp-visual exp-market-scene" role="group" aria-label="가상 제주 감귤 시장 진열대">'+hot+'</div><div class="exp-visual-caption">제주 시장 분위기를 재현한 이미지 · 진열대의 이름 버튼이나 아래 품종을 눌러 보세요. 비활성 진열대는 이번 달 구매 예상 품목이 아니에요.</div><div class="exp-controls">'+exSelect('exMonth',MN.map((x,i)=>[i+1,x]),EX.month,'여행 월')+'</div><h3>'+EX.month+'월에 만날 수 있는 귤</h3><div class="exp-shelf">'+list.map(f=>'<button class="exp-fruit" data-ex-fruit="'+f.id+'" aria-pressed="'+(f.id===EX.fruit)+'">'+exArt(f)+'<b>'+esc(exName(f))+'</b><small>구매 가능 예상</small></button>').join('')+'</div>'+(!list.length?'<p class="exp-empty">이 달에 확인된 대표 품목이 없어요. 다른 달을 골라 보세요.</p>':'')+'</section><aside><section class="exp-panel">'+(v?'<div class="exp-fruit-detail">'+exArt(v)+'<div><h3>'+esc(exName(v))+'</h3><p>'+esc(v.d)+'</p></div></div><div class="exp-controls"><button class="chip" data-openfruit="'+v.id+'">도감 더 보기</button><button class="chip" data-ex-labfruit="'+v.id+'">연구소 비교</button></div><div class="exp-form">'+exSelect('exPurpose',[['가정용','가정용'],['선물용','선물용']],EX.purpose,'구매 목적')+'<label>무게 (kg)<input id="exKg" type="number" min="0.1" max="100" step="0.1" value="'+EX.kg+'"></label><label class="full">kg당 가격 (원, 직접 입력)<input id="exPrice" type="number" min="0" max="1000000" step="100" value="'+(EX.price||'')+'" placeholder="예: 5000"></label></div><button class="go" data-ex-add="1">장바구니에 담기</button><p id="exMarketMsg" role="status" class="exp-note"></p>':'<p>귤을 선택해 주세요.</p>')+'</section><section class="exp-panel"><h3>나의 장바구니</h3><div class="exp-form"><label class="full">장보기 예산 (원)<input type="number" min="0" max="10000000" step="1000" id="exBudget" value="'+EX.budget+'"></label></div>'+cart+'<div class="exp-result"><div>예상 합계</div><div class="exp-big-number">'+exMoney(total)+'</div><p>'+(money>=0?'남은 예산 '+exMoney(money):'예산 초과 '+exMoney(-money))+'</p></div><div class="exp-controls"><button class="chip" data-ex-cartcopy="1">목록 복사</button><button class="chip" data-tripgo="1">실제 장보기 계획</button><button class="chip" data-jump="market">시장 찾기</button></div><p class="exp-note" id="exCopyMsg" role="status">가격은 직접 입력하는 가상 장보기 계산으로, 실제 시세가 아니에요.</p></section></aside></div>';
}
function exLab(){
 const data=EX.compare.map(exFruit).filter(Boolean);
 const comparison=data.map((v,i)=>'<article class="exp-panel"><button class="exp-fruit exp-zoom" data-ex-zoom="1" aria-label="'+esc(exName(v))+' 이미지 확대">'+exArt(v)+'</button>'+exSelect('exCompare'+i,exChoices(),v.id,'비교할 감귤')+'<h3>'+esc(exName(v))+'</h3>'+(!v.unscored?[['단맛',v.sw],['신맛',v.so],['향',v.ar]].map(([l,n])=>'<div class="exp-metric"><span>'+l+'</span><span class="exp-meter"><i style="width:'+n*20+'%"></i></span><b>'+n+'/5</b></div>').join(''):'<p class="exp-note">비교 점수 자료 없음</p>')+'<p>'+esc(v.d)+'</p>'+(v.metric?'<p class="exp-note">기존 도감 자료: '+esc(v.metric)+'</p>':'')+'<button class="chip" data-openfruit="'+v.id+'">품종 상세</button></article>').join('');
 return '<section class="exp-panel"><h3>품종 나란히 비교</h3><p class="exp-note">그림을 눌러 확대할 수 있어요. 그림은 실제 크기 비율이 아니며 맛 점수는 기존 편집 참고값이에요.</p><div class="exp-compare">'+comparison+'</div><div class="exp-controls"><button class="chip" data-qcmp="'+data.map(v=>v.id).join(',')+'">기존 도감 비교표에서 더 보기</button></div></section><section class="exp-panel"><h3>당도와 산도의 균형</h3><div class="exp-grid equal"><div class="exp-visual" style="background-image:url(images/experience/lab.webp)" role="img" aria-label="감귤 과육을 확대해 보여 주는 재현 사진"></div><div><label class="exp-range-label">당도 <output id="exSweetO">'+EX.sweet+' °Bx</output></label><input class="exp-slider" aria-label="당도" id="exSweet" type="range" min="8" max="18" step="0.5" value="'+EX.sweet+'"><label class="exp-range-label">산도 <output id="exSourO">'+EX.sour.toFixed(1)+'%</output></label><input class="exp-slider" aria-label="산도" id="exSour" type="range" min=".5" max="2" step=".1" value="'+EX.sour+'"><div class="exp-result"><small>당산비 (당도 ÷ 산도)</small><div class="exp-big-number" id="exRatio">'+(EX.sweet/EX.sour).toFixed(1)+'</div><p id="exTaste">'+exTaste()+'</p></div><p class="exp-note">수치에 따른 맛의 균형을 설명하는 체험이에요. 실제 시식이나 품종 측정값이 아니며 향·식감·온도도 맛에 영향을 줘요.</p></div></div></section>';
}
function exTaste(){const r=EX.sweet/EX.sour;return r>=16?'상대적으로 단맛이 두드러지는 조합':r>=10?'단맛과 신맛이 함께 느껴질 수 있는 조합':'상대적으로 산미가 강하게 느껴질 수 있는 조합'}
const exSeasonData=[['봄','꽃이 피고 새로운 잎이 자라는 시기','0 0'],['여름','초록빛 어린 열매가 자라는 시기','100% 0'],['가을','열매의 색이 조금씩 변하는 시기','0 100%'],['겨울','주황빛 노지감귤과 수확의 풍경','100% 100%']];
function exSeasonIndex(m){return m>=3&&m<=5?0:m>=6&&m<=8?1:m>=9&&m<=11?2:3}
function exSeason(){
 const i=exSeasonIndex(EX.season),x=exSeasonData[i],list=exList().filter(v=>canBuy(v,EX.season));
 return '<section class="exp-panel"><div class="exp-visual exp-scene" style="background-position:'+x[2]+'" role="img" aria-label="'+x[0]+' 제주 감귤밭 재현 이미지"></div><div class="exp-range-label"><h3>'+EX.season+'월 · '+x[0]+'</h3><span>'+x[1]+'</span></div><input id="exSeason" class="exp-slider" aria-label="계절 월" type="range" min="1" max="12" value="'+EX.season+'"><div class="exp-months">'+MN.map((m,j)=>exBtn('month',j+1,m,EX.season===j+1)).join('')+'</div><p class="exp-note">노지 온주밀감의 일반적인 계절 흐름을 이미지로 재현했어요. 품종·재배환경·해에 따라 생육 시기는 달라요.</p></section><section class="exp-panel"><h3>'+EX.season+'월 구매 가능 예상 감귤</h3><div class="exp-shelf">'+list.map(v=>'<button class="exp-fruit" data-openfruit="'+v.id+'">'+exArt(v)+'<b>'+esc(exName(v))+'</b></button>').join('')+'</div><button class="go" data-ex-seasonmarket="1">이 달의 가상 시장으로</button></section>';
}
const exStages=['개화','착과','열매 성장','비대','착색','수확'];
const exFacility=['노지','비가림','하우스'];
function exFarm(){
 const idx=EX.mulch&&EX.facility===0?3:EX.facility;
 const positions=['0 0','100% 0','0 100%','100% 100%'];
 const stageDesc=['꽃이 피는 단계예요.','꽃이 떨어지고 어린 열매가 남아요.','어린 열매의 크기가 커져요.','열매가 충분히 크고 단단해지는 시기예요.','품종과 환경에 따라 껍질 색이 변해요.','충분히 익은 열매를 확인하고 수확해요.'];
 return '<div class="exp-grid"><section class="exp-panel"><h3>재배 환경</h3><div class="exp-visual exp-farm" style="background-position:'+positions[idx]+'" role="img" aria-label="'+exFacility[EX.facility]+' 감귤밭 재현 이미지"></div><div class="exp-controls">'+exFacility.map((x,i)=>exBtn('facility',i,x,i===EX.facility)).join('')+exBtn('mulch','1','타이벡 추가',EX.mulch)+'</div><p>'+['하늘 아래에서 비·바람·햇빛을 받는 밭이에요.','지붕을 씌워 비를 줄이는 재배 환경이에요.','시설로 온도와 비바람을 관리하는 환경이에요.'][EX.facility]+(EX.mulch?' 흰 멀칭 시트를 더해 토양 수분과 빛을 관리하는 방식도 선택했어요.':'')+'</p>'+(EX.mulch&&EX.facility!==0?'<p class="exp-note">타이벡은 함께 적용 가능한 옵션이에요. 현재 배경은 해당 시설의 기본 모습을 보여 줘요.</p>':'')+'<p class="exp-note">재배방식의 개념을 재현한 이미지이며 실제 농장 설계가 아니에요.</p><button class="chip" data-jump="methods">기존 재배방식 안내</button></section><section class="exp-panel"><h3>감귤나무 성장 체험</h3><div class="exp-visual exp-growth" style="background-position:'+['0 0','50% 0','100% 0','0 100%','50% 100%','100% 100%'][EX.stage]+'" role="img" aria-label="'+exStages[EX.stage]+' 단계 풍경"></div><div class="exp-stage">'+exStages.map((x,i)=>'<span class="'+(i===EX.stage?'active':'')+'">'+x+'</span>').join('')+'</div><p><b>'+exStages[EX.stage]+'</b> · '+stageDesc[EX.stage]+'</p><div class="exp-form">'+exSelect('exWater',['부족','적정','과다'].map(x=>[x,x]),EX.water,'수분 조건')+exSelect('exSun',['부족','충분'].map(x=>[x,x]),EX.sun,'햇빛 조건')+'</div><p class="exp-result">'+(EX.water==='과다'?'물이 너무 많으면 뿌리 환경에 부담이 될 수 있어요.':EX.water==='부족'?'수분이 부족하면 생육에 부담이 될 수 있어요.':'적절한 수분 관리가 중요해요.')+' '+(EX.sun==='부족'?'빛이 부족하면 광합성에 영향을 줄 수 있어요.':'햇빛은 광합성에 필요해요.')+'</p><div class="exp-controls"><button class="go" data-ex-grow="1">'+(EX.stage===5?'다시 키우기':'다음 성장 단계')+'</button><button class="chip" data-ex-stage="0">초기화</button></div><p class="exp-note">시간 흐름을 단순화한 학습용 시뮬레이션으로 생산량이나 당도를 예측하지 않아요.</p><button class="chip" data-jump="market">실제 감귤 따기 체험 찾기</button></section></div>';
}
const EX_RECIPES=[
 ['감귤청','0 0',[['껍질 벗긴 감귤',500,'g'],['설탕',400,'g']],['감귤을 씻고 껍질을 벗긴 후 물기를 닦아요.','과육을 잘게 썰고 설탕과 섞어요.','깨끗한 용기에 담아 냉장 보관하고 가급적 빨리 먹어요.']],
 ['감귤잼','100% 0',[['감귤 과육',500,'g'],['설탕',250,'g'],['레몬즙',15,'g']],['감귤 과육과 설탕을 냄비에 넣어요.','약한 불에서 저으며 농도가 걸쭉해질 때까지 조려요.','레몬즙을 섞고 식힌 뒤 냉장 보관해요.']],
 ['감귤 에이드','0 100%',[['감귤 과육',500,'g'],['탄산수',750,'ml'],['설탕 또는 시럽',30,'g']],['감귤 과육을 으깨거나 즙을 내요.','컵에 얼음과 감귤즙, 원하는 만큼 시럽을 넣어요.','탄산수를 부어 바로 즐겨요.']],
 ['감귤 샐러드','100% 100%',[['감귤 과육',500,'g'],['샐러드 채소',300,'g'],['올리브오일',30,'g'],['레몬즙',15,'g']],['채소를 씻고 감귤을 한입 크기로 준비해요.','올리브오일과 레몬즙을 섞어요.','재료와 드레싱을 먹기 직전에 버무려요.']],
 ['감귤 주스','0 0',[['감귤 과육',500,'g']],['깨끗이 씻고 껍질과 씨를 제거해요.','착즙하거나 믹서로 갈아요.','원하는 농도에 따라 물을 넣고 바로 마셔요.']],
 ['감귤 말랭이','100% 0',[['감귤',500,'g']],['귤을 씻어 얇고 고르게 썰어요.','식품 건조기 사용 설명서의 과일 건조 방법을 따라 말려요.','완전히 식힌 뒤 냉장 보관하고 빠르게 먹어요.']],
 ['감귤 요거트 디저트','0 100%',[['감귤 과육',500,'g'],['플레인 요거트',500,'g'],['그래놀라',60,'g']],['감귤 껍질과 씨를 제거해요.','컵에 요거트와 감귤을 층층이 담아요.','그래놀라를 올려 바로 먹어요.']],
 ['감귤 드레싱','100% 100%',[['감귤 과육',500,'g'],['올리브오일',100,'g'],['레몬즙',25,'g']],['감귤 과육을 갈아 즙을 만들어요.','올리브오일과 레몬즙을 넣고 잘 섞어요.','샐러드에 곁들여 바로 사용해요.']]
];
function exKitchen(){const r=EX_RECIPES[EX.recipe];return '<section class="exp-panel"><div class="exp-controls">'+EX_RECIPES.map((x,i)=>exBtn('recipe',i,x[0],EX.recipe===i)).join('')+'</div><div class="exp-grid equal"><div><div class="exp-visual exp-food '+(EX.recipe>=4?'exp-food2':'')+'" style="background-position:'+r[1]+'" role="img" aria-label="'+r[0]+' 연출 이미지"></div><h3>'+r[0]+'</h3><p>가정에서 바로 활용하는 간단한 레시피예요.</p><div class="exp-form"><label>감귤 과육 무게 (g)<input id="exGrams" type="number" min="1" max="10000" step="10" value="'+EX.grams+'"></label></div><h3>재료 체크리스트</h3><ul class="exp-checklist">'+r[2].map((x,i)=>'<li><label><input type="checkbox" data-ex-check="'+i+'" '+(EX.checks.includes(i)?'checked':'')+'> '+x[0]+' <b data-ex-amount="'+i+'">'+Math.round(x[1]*EX.grams/500*10)/10+' '+x[2]+'</b></label></li>').join('')+'</ul><button class="go" data-ex-recipecopy="1">레시피 복사</button><p id="exCopyMsg" role="status" class="exp-note"></p></div><div><h3>만드는 방법</h3><ol class="exp-checklist">'+r[3].map(x=>'<li>'+x+'</li>').join('')+'</ol><p class="exp-note">단맛은 취향에 맞게 조절해요. 이 레시피는 상온 장기 보존용 통조림 제조법이 아니며 냉장 보관하고 신선할 때 드세요.</p><button class="chip" data-ex-view="market">감귤 고르러 가기</button></div></div></section>'}
function exPassport(){
 const rs=exRecords(),list=exList(),count=list.filter(v=>rs.some(r=>r.id===v.id)||(S.mine[v.id]||{}).t).length;
 const show=EX.passportFilter==='done'?list.filter(v=>rs.some(r=>r.id===v.id)||(S.mine[v.id]||{}).t):list;
 return '<section class="exp-panel"><h3>내가 만난 제주 감귤</h3><p>수집 '+count+' / '+list.length+'종</p><div class="exp-meter"><i style="width:'+(list.length?count/list.length*100:0)+'%"></i></div><div class="exp-controls">'+exBtn('passfilter','all','모든 감귤',EX.passportFilter==='all')+exBtn('passfilter','done','먹어본 귤',EX.passportFilter==='done')+'<button class="chip" data-jump="records">기존 내 기록</button></div><div class="exp-passport">'+show.map(v=>{const got=rs.some(r=>r.id===v.id)||(S.mine[v.id]||{}).t;return '<button class="exp-stamp '+(got?'collected':'')+'" data-ex-stamp="'+v.id+'">'+exArt(v)+'<strong>'+esc(exName(v))+'</strong><small>'+(got?'수집 완료':'미수집 · 기록하기')+'</small></button>'}).join('')+'</div></section><section class="exp-panel" id="exPassportForm"><h3>시식 기록 남기기</h3><p class="exp-note">체험 여권 기록은 이 브라우저에만 별도로 보관해요. 기존 계정 기록을 수정하거나 서버에 전송하지 않아요.</p><div class="exp-form">'+exSelect('exRecordFruit',exChoices(),EX.recordFruit,'감귤')+'<label>먹은 날짜<input id="exRecordDate" type="date" value="'+todayStr()+'"></label><label>장소<input id="exRecordPlace" maxlength="80" placeholder="시장 또는 농장"></label><label>만족도<select id="exRecordRating">'+exOpt([[5,'5 · 최고'],[4,'4 · 좋음'],[3,'3 · 보통'],[2,'2 · 아쉬움'],[1,'1 · 별로']],5)+'</select></label><label>가격 (원, 선택)<input id="exRecordPrice" type="number" min="0" max="10000000"></label><label>구매 무게 (kg, 선택)<input id="exRecordKg" type="number" min="0" step=".1" max="1000"></label><label>단맛<select id="exRecordSweet">'+exOpt([[1,'약함'],[2,'보통'],[3,'강함']],2)+'</select></label><label>신맛<select id="exRecordSour">'+exOpt([[1,'약함'],[2,'보통'],[3,'강함']],2)+'</select></label><label class="full">메모<textarea id="exRecordNote" maxlength="200" rows="3" placeholder="향, 식감, 다시 사고 싶은지"></textarea></label></div><button class="go" data-ex-record="1">여권에 저장</button><p id="exRecordMsg" role="status" class="exp-note"></p></section><section class="exp-panel"><h3>내 시식 노트</h3>'+ (rs.length?rs.slice().reverse().map(r=>'<div class="exp-cart-row"><div><b>'+esc(exName(exFruit(r.id)||{n:'감귤'}))+'</b> · '+esc(r.date||'')+' · '+esc(r.place||'장소 미입력')+'<br>만족도 '+esc(String(r.rating))+'/5 · '+(r.price?exMoney(r.price):'가격 미입력')+(r.kg?' · '+r.kg+'kg':'')+'<br>'+esc(r.note||'')+'</div><button class="chip" data-ex-recorddel="'+esc(r.key)+'">삭제</button></div>').join(''):'<p class="exp-empty">첫 번째 시식 기록을 남겨 보세요.</p>')+'<div class="exp-controls"><button class="chip" data-ex-export="1">기록 JSON 내보내기</button></div></section>';
}
const EX_LABELS=[[/타이[벡백]/,'타이벡','흰 시트로 토양 수분과 빛을 관리하는 재배방식. 품종명이 아니에요.'],[/비가림/,'비가림','비를 줄이는 지붕형 시설 재배 방식.'],[/무가온/,'무가온','별도의 난방을 하지 않는 시설 재배.'],[/하우스/,'하우스','시설에서 키우는 재배방식.'],[/노지/,'노지','하우스 없이 바깥에서 키운 방식.'],[/완숙/,'완숙','나무에서 충분히 익힌 뒤 수확하는 의미로 쓰여요.'],[/가정용|못난이/,'가정용','모양이나 흠집 등 상품 선별 기준에 따른 표시일 수 있어요.']];
function exInterpret(t){const hits=EX_LABELS.filter(x=>x[0].test(t)).map(x=>[x[1],x[2]]);const p=exList().filter(v=>t.includes(exName(v)));p.forEach(v=>hits.push([exName(v),v.d]));const m=t.match(/(\d+(?:\.\d+)?)\s*(?:브릭스|brix|°bx)/i);if(m)hits.push([m[1]+' °Bx','라벨에 적힌 당도 표시예요. 실제 과일마다 다를 수 있고 산도는 별도예요.']);const k=t.match(/(\d+(?:\.\d+)?)\s*(kg|킬로그램|g|그램)(?![a-z])/i);if(k)hits.push([k[1]+' '+k[2],'표시 중량이에요. 포장 포함 여부는 판매처에 확인하세요.']);return hits}
function exTravel(){return '<section class="exp-panel"><div class="exp-visual exp-scene" style="background-position:100% 100%" role="img" aria-label="제주 감귤 농장 재현 이미지"></div><h3>나의 감귤 여행 계획</h3><p>기존 귤도감에서 확인된 시장과 농장 정보를 사용해요. 실제 장날과 농장 정보는 기존 안내 페이지에서 자세히 확인해 주세요.</p><div class="exp-controls"><button class="go" data-tripgo="1">날짜별 장보기 계획 만들기</button><button class="chip" data-jump="market">시장 및 감귤 따기 체험</button><button class="chip" data-ex-view="market">가상 장보기</button></div></section><section class="exp-panel"><h3>감귤 여행에서 만나는 상품</h3><div class="exp-controls">'+['감귤 주스','감귤 과즐','감귤 초콜릿','감귤차','감귤 잼','향 제품'].map(x=>'<span class="chip">'+x+'</span>').join('')+'</div><p class="exp-note">실제 구매처 및 가격은 현장에서 확인해 주세요. 귤도감은 예약과 결제를 제공하지 않아요.</p><h3>중량별 가격 비교</h3><div class="exp-form"><label>상품 A 가격(원)<input type="number" id="exPriceA" min="0"></label><label>상품 A 무게(kg)<input type="number" id="exWeightA" min="0.1" step="0.1"></label><label>상품 B 가격(원)<input type="number" id="exPriceB" min="0"></label><label>상품 B 무게(kg)<input type="number" id="exWeightB" min="0.1" step="0.1"></label></div><button class="go" data-ex-pricecompare="1">kg당 가격 비교</button><p class="exp-result" id="exPriceResult" role="status">가격과 중량을 입력하세요.</p></section>'}
function exLabel(){const hits=exInterpret(EX.label);return '<section class="exp-panel"><h3>시장 감귤 상자에 뭐라고 적혀 있나요?</h3><div class="exp-form"><label class="full">라벨 문구<input id="exLabelInput" maxlength="160" value="'+esc(EX.label)+'" placeholder="노지 타이벡 13브릭스 3kg"></label></div><button class="go" data-ex-label="1">라벨 읽어보기</button><div class="exp-controls">'+['노지 타이벡 13브릭스 3kg','비가림 한라봉','가정용 레드향 3kg'].map(x=>exBtn('sample',x,x)).join('')+'</div>'+ (EX.label?(hits.length?hits.map(x=>'<div class="exp-result"><b>'+esc(x[0])+'</b><p>'+esc(x[1])+'</p></div>').join(''):'<p class="exp-empty">등록된 용어가 없어요. 기존 용어사전에서 확인하거나 판매처에 물어보세요.</p>'):'')+'<p class="exp-note">키워드 기반 안내이며 라벨의 진위나 실제 품질을 판별하지 않아요.</p><button class="chip" data-jump="guide">감귤 용어 사전</button></section>'}
const EX_QUIZ=[
 ['hal','꼭지가 돌출된 만감류를 찾아보세요.',['hal','red','chh'],'한라봉은 돌출된 꼭지가 특징이에요.'],
 ['red','붉은 과피와 씹히는 과육이 특징인 감귤은?',['hgh','red','kara'],'레드향은 붉은 과피와 씹히는 과육이 특징이에요.'],
 ['cheong','덜 익은 온주밀감으로, 재래종 청귤과 다른 것은?',['native','cheong','bt'],'풋귤은 미숙 온주밀감으로 재래종 청귤과 달라요.'],
 ['house','여름에도 만날 수 있는 온주밀감은?',['house','hal','kara'],'하우스감귤은 시설재배를 통해 여름에도 유통돼요.']
];
function exQuiz(){if(EX.quizIndex>=EX_QUIZ.length)return '<section class="exp-panel"><h3>퀴즈 완료</h3><div class="exp-big-number">'+EX.score+' / '+EX_QUIZ.length+'</div><p>제주 감귤을 더 알고 싶다면 도감에서 찾아보세요.</p><button class="go" data-ex-restart="1">다시 시작</button> <button class="chip" data-jump="varieties">도감 보기</button></section>';const q=EX_QUIZ[EX.quizIndex];return '<section class="exp-panel"><p class="exp-note">'+(EX.quizIndex+1)+' / '+EX_QUIZ.length+' · 맞힌 문제 '+EX.score+'</p><h3>'+q[1]+'</h3><div class="exp-shelf">'+q[2].map(id=>{const v=exFruit(id);return '<button class="exp-fruit" data-ex-answer="'+id+'" '+(EX.answer?'disabled':'')+'>'+exArt(v)+'<b>'+esc(exName(v))+'</b></button>'}).join('')+'</div>'+(EX.answer?'<div class="exp-result"><b>'+(EX.answer===q[0]?'정답이에요!':'정답은 '+esc(exName(exFruit(q[0])))+'이에요.')+'</b><p>'+q[3]+'</p><button class="chip" data-openfruit="'+q[0]+'">도감에서 확인</button></div><button class="go" data-ex-next="1">다음 문제</button>':'')+'</section>'}
function exValue(id){return document.getElementById(id)?.value||''}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.exEntry){EX.view=d.exEntry;if(S.tab==='home'){EX.month=S.sel;EX.season=S.sel}jump('experience');return}
 if(d.edScroll){const n=document.getElementById(d.edScroll);if(n&&n.scrollIntoView)n.scrollIntoView({behavior:'smooth',block:'start'});return}
 if(S.tab!=='experience')return;
 if(d.exView){exView(d.exView);return}
 if(d.exFruit){EX.fruit=d.exFruit}
 else if(d.exLabfruit){EX.compare[0]=d.exLabfruit;if(EX.compare[1]===EX.compare[0])EX.compare[1]=exList().find(v=>v.id!==EX.compare[0]).id;exView('lab');return}
 else if(d.exAdd){const kg=+exValue('exKg'),price=+exValue('exPrice');if(!exFruit(EX.fruit)||!Number.isFinite(kg)||kg<=0||kg>100||!Number.isFinite(price)||price<=0||price>1000000){document.getElementById('exMarketMsg').textContent='무게와 kg당 가격을 올바르게 입력해 주세요.';return}EX.cart.push({id:EX.fruit,name:exName(exFruit(EX.fruit)),kg,price,purpose:EX.purpose});EX.price=0}
 else if(d.exRemove!==undefined){EX.cart.splice(+d.exRemove,1)}
 else if(d.exCartcopy){exCopy(EX.cart.map(x=>x.name+' '+x.kg+'kg · '+exMoney(x.price*x.kg)).join('\n')+'\n합계 '+exMoney(EX.cart.reduce((s,x)=>s+x.price*x.kg,0)),document.getElementById('exCopyMsg'));return}
 else if(d.exZoom){b.classList.toggle('is-zoom');return}
 else if(d.exMonth){EX.season=+d.exMonth}
 else if(d.exSeasonmarket){EX.month=EX.season;exView('market');return}
 else if(d.exFacility!==undefined){EX.facility=+d.exFacility}
 else if(d.exMulch){EX.mulch=!EX.mulch}
 else if(d.exGrow){EX.stage=(EX.stage+1)%6}
 else if(d.exStage!==undefined){EX.stage=+d.exStage}
 else if(d.exRecipe!==undefined){EX.recipe=+d.exRecipe;EX.checks=[]}
 else if(d.exRecipecopy){const r=EX_RECIPES[EX.recipe];exCopy(r[0]+'\n'+r[2].map(x=>x[0]+' '+(Math.round(x[1]*EX.grams/500*10)/10)+x[2]).join('\n')+'\n'+r[3].join('\n'),document.getElementById('exCopyMsg'));return}
 else if(d.exPassfilter){EX.passportFilter=d.exPassfilter}
 else if(d.exStamp){EX.recordFruit=d.exStamp;renderExperience();document.getElementById('exPassportForm').scrollIntoView({behavior:'smooth'});return}
 else if(d.exRecord){const price=+exValue('exRecordPrice'),kg=+exValue('exRecordKg');if(price<0||kg<0||price>10000000||kg>1000){document.getElementById('exRecordMsg').textContent='가격과 무게를 확인해 주세요.';return}const r={key:String(Date.now())+'-'+Math.random().toString(36).slice(2,7),id:exValue('exRecordFruit'),date:exValue('exRecordDate')||todayStr(),place:exValue('exRecordPlace').trim(),rating:+exValue('exRecordRating'),price,kg,sweet:+exValue('exRecordSweet'),sour:+exValue('exRecordSour'),note:exValue('exRecordNote').trim()};if(!exFruit(r.id)||!exWrite([...exRecords(),r])){document.getElementById('exRecordMsg').textContent='기록을 저장하지 못했어요.';return}EX.recordFruit=r.id;renderExperience();document.getElementById('exRecordMsg').textContent='감귤 여권에 저장했어요.';return}
 else if(d.exRecorddel){if(confirm('이 시식 기록을 삭제할까요?'))exWrite(exRecords().filter(r=>r.key!==d.exRecorddel))}
 else if(d.exExport){exDownload(JSON.stringify(exRecords(),null,2),'감귤여권.json');return}
 else if(d.exPricecompare){const a=+exValue('exPriceA'),b=+exValue('exPriceB'),ak=+exValue('exWeightA'),bk=+exValue('exWeightB');document.getElementById('exPriceResult').textContent=a>0&&b>0&&ak>0&&bk>0&&[a,b,ak,bk].every(Number.isFinite)?'A '+exMoney(a/ak)+'/kg · B '+exMoney(b/bk)+'/kg · '+(a/ak===b/bk?'같은 단가예요.':a/ak<b/bk?'A가 kg당 '+exMoney(b/bk-a/ak)+' 저렴해요.':'B가 kg당 '+exMoney(a/ak-b/bk)+' 저렴해요.'):'두 상품의 가격과 무게를 모두 입력해 주세요.';return}
 else if(d.exLabel){EX.label=exValue('exLabelInput').trim()}
 else if(d.exSample){EX.label=d.exSample}
 else if(d.exAnswer&&!EX.answer){EX.answer=d.exAnswer;if(EX.answer===EX_QUIZ[EX.quizIndex][0])EX.score++}
 else if(d.exNext){EX.quizIndex++;EX.answer=null}
 else if(d.exRestart){EX.quizIndex=0;EX.answer=null;EX.score=0}
 else return;
 renderExperience();
});
document.addEventListener('input',e=>{
 if(S.tab!=='experience')return;const t=e.target,id=t.id,n=+t.value;
 if(id==='exSweet'||id==='exSour'){if(id==='exSweet')EX.sweet=n;else EX.sour=n;document.getElementById('exSweetO').textContent=EX.sweet+' °Bx';document.getElementById('exSourO').textContent=EX.sour.toFixed(1)+'%';document.getElementById('exRatio').textContent=(EX.sweet/EX.sour).toFixed(1);document.getElementById('exTaste').textContent=exTaste()}
 if(id==='exKg')EX.kg=n;if(id==='exPrice')EX.price=n;
 if(id==='exGrams'&&n>0&&n<=10000){EX.grams=n;document.querySelectorAll('[data-ex-amount]').forEach(x=>{const row=EX_RECIPES[EX.recipe][2][+x.dataset.exAmount];x.textContent=(Math.round(row[1]*n/500*10)/10)+' '+row[2]})}
});
document.addEventListener('change',e=>{
 if(S.tab!=='experience')return;const t=e.target,id=t.id,n=+t.value;
 if(id==='exMonth'){EX.month=n;EX.fruit=''}
 else if(id==='exBudget'&&Number.isFinite(n)&&n>=0&&n<=10000000)EX.budget=n;
 else if(id==='exCompare0'||id==='exCompare1'){const i=+id.slice(-1);if(EX.compare[1-i]===t.value)EX.compare[1-i]=EX.compare[i];EX.compare[i]=t.value}
 else if(id==='exPurpose'){EX.purpose=t.value;return}
 else if(id==='exSeason'){EX.season=n}
 else if(id==='exWater'){EX.water=t.value}
 else if(id==='exSun'){EX.sun=t.value}
 else if(t.dataset.exCheck!==undefined){const i=+t.dataset.exCheck;EX.checks=t.checked?[...EX.checks,i]:EX.checks.filter(x=>x!==i);return}
 else if(id==='exRecordFruit'){EX.recordFruit=t.value;return}
 else return;
 renderExperience();
});
