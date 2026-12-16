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
vm.createContext(c);
const run=s=>vm.runInContext(s,c);for(const m of source.matchAll(/<script>([\s\S]*?)<\/script>/g))run(m[1]);
assert.match(get('homeCards').innerHTML,/노지감귤/); assert.match(get('homeCards').innerHTML,/황금향/);
assert.match(get('homeCards').innerHTML,/images\/bt.jpg/);
for(const t of tabs){ t.onclick();assert.equal(get('p-'+t.dataset.tab).hidden,false);assert.equal(t.attrs['aria-selected'],'true'); }
run('S.sel=7;renderHome()');assert.match(get('homeCards').innerHTML,/하우스감귤/);assert.doesNotMatch(get('homeCards').innerHTML,/노지감귤/);
get('homeSearch').value='하우스';run('renderHome()');assert.match(get('homeCards').innerHTML,/하우스감귤/);get('homeSearch').value='';
run("S.sel=12;quiz={t:'sweet',p:['gift']};renderQuiz()");assert.match(get('quiz').innerHTML,/이 귤들이 잘 맞을 거예요/);assert.match(get('quiz').innerHTML,/data-qshop=/);
run("S.tab='varieties';S.view='all';render()");get('query').value='한라봉';run('renderVarieties()');assert.match(get('list').innerHTML,/한라봉/);
get('query').value='';get('category').value='rare';run('renderVarieties()');assert.match(get('list').innerHTML,/달코미/);get('category').value='';
run("S.view='table';renderVarieties()");assert.match(get('list').innerHTML,/class="mx"/);
run("S.view='all';S.cmp=['bt','hal'];renderVarieties()");assert.match(get('cmpPanel').innerHTML,/나란히 놓고 볼까요/);assert.match(get('cmpPanel').innerHTML,/한라봉/);
run("S.mine.bt={r:4,t:true,m:'테스트'};S.buys.push({id:'test',v:'bt',vn:'노지감귤',price:12000,kg:2,shop:'테스트 시장'});save();S.tab='records';render()");
assert.match(get('p-records').innerHTML,/12,000원/);assert.match(get('p-records').innerHTML,/테스트 시장/);assert.ok(storage.get('gyul-v1'));
run("S.tab='market';marketFruit='hal';render()");assert.match(get('p-market').innerHTML,/한라봉 사러 가는 길/);assert.match(get('p-market').innerHTML,/map.naver.com/);
run("S.tab='wiki';render()");get('wikiName').value='테스트';get('wikiText').value='제보 내용';get('wikiType').value='품종 정보 수정';for(const cb of listeners.click)cb({target:{closest:s=>s==='button'?{id:'wikiSave',dataset:{}}:null}});assert.match(storage.get('gyul-wiki-drafts'),/제보 내용/);
for(const m of source.matchAll(/images\/([\w-]+\.jpg)/g))assert.ok(fs.existsSync(path.join(__dirname,'../images',m[1])),m[1]);
console.log('PASS: 7 tabs, home month/search, quiz, catalogue search/rare/table, compare, records/storage, market links, wiki draft, local images.');
