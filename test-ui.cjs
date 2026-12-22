const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
function load(initial=''){
 let stored=initial,elems={},listeners={},overlay=null,frames=[];
 function node(){return {innerHTML:'',textContent:'',dataset:{},classList:{add(){},remove(){},toggle(){}},isConnected:true,handlers:{},setAttribute(){},focus(){},remove(){overlay=null;this.isConnected=false},addEventListener(n,f){this.handlers[n]=f},querySelector(){return node()},querySelectorAll(){return []},getBoundingClientRect(){return {left:11,top:12}}}}
 const document={body:{append(el){overlay=el}},activeElement:node(),documentElement:{dataset:{}},getElementById:id=>elems[id]??(elems[id]=node()),querySelector:sel=>sel==='.overlay'?overlay:elems[sel]??(elems[sel]=node()),querySelectorAll:()=>[],createElement:()=>node(),addEventListener(n,f){listeners[n]=f}};
 const window={scrollTo(){},matchMedia:()=>({matches:true}),addEventListener(){},removeEventListener(){},KVSound:{mute(){},unlock(){},play(){}},KVRenderer:{create:()=>({draw(){},hit(x,y){return {x,y}}})}};
 const ctx={window,document,console,localStorage:{getItem:()=>stored,setItem:(k,v)=>{assert.equal(k,'KV_PROGRESS_1');stored=v}},cancelAnimationFrame(){},requestAnimationFrame:f=>(frames.push(f),frames.length),performance:{now:()=>100},clearTimeout(){},setTimeout:()=>1};
 for(const f of ['levels.js','engine.js','game.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 const click=(a,id)=>listeners.click({target:{closest:()=>({dataset:{kv:a,id}})}});
 return {window,elems,click,stored:()=>JSON.parse(stored||'{}'),runFrame:()=>frames.shift()?.(100),overlay:()=>overlay,key:k=>listeners.keydown({key:k,preventDefault(){}})};
}
let t=load(),l=t.window.KV_LEVELS[0],eng=t.window.KVEngine,sol=eng.solve(l);
assert(t.elems.app.innerHTML.includes('Місто починається'));t.click('campaign');assert.equal((t.elems.app.innerHTML.match(/class="level-card"/g)||[]).length,12);
t.click('level',l.id);assert(t.elems.app.innerHTML.includes(l.title));t.click('start');assert(t.elems.app.innerHTML.includes('city-canvas'));
t.click('run');t.runFrame();assert(t.overlay().innerHTML.includes('Спробуй іще'));assert(!t.stored().records?.[l.id]);t.key('Escape');assert.equal(t.overlay(),null);
const first=l.actions.find(a=>a.id===sol.ids[0]);t.elems['city-canvas'].handlers.pointerup({button:0,clientX:first.site[0]+11,clientY:first.site[1]+12});assert(t.stored().drafts[l.id].includes(first.id));
t.click('undo');assert.equal(t.stored().drafts[l.id].length,0);
for(const id of sol.ids)t.click('toggle',id);
assert.deepEqual(t.stored().drafts[l.id],Array.from(sol.ids));
t.click('before');assert.equal(t.elems['board-label'].textContent,'КВАРТАЛ ДО ЗМІН');t.click('after');t.click('run');t.runFrame();assert(t.overlay().innerHTML.includes('Чудова робота'));assert.equal(t.stored().records[l.id].stars,sol.stars);assert.equal(t.stored().records[l.id].spent,sol.spent);
t.click('close');t.click('reset');assert.equal(t.stored().drafts[l.id].length,0);t.click('undo');assert.deepEqual(t.stored().drafts[l.id],Array.from(sol.ids));
const old=t.stored(),reloaded=load(JSON.stringify(old));reloaded.click('campaign');assert(reloaded.elems.app.innerHTML.includes('1 / 12'));reloaded.click('level',l.id);reloaded.click('start');assert(reloaded.elems['panel-content'].innerHTML.includes('aria-pressed="true"'));reloaded.click('run');reloaded.runFrame();assert(reloaded.overlay().innerHTML.includes('Чудова робота'));
console.log('PASS: home, 12-level picker, first brief, failed run no record, map pointer through input handler, undo, valid plan, before/after, stars, reset+undo, resume saved plan.');
const corrupt=load(JSON.stringify({sound:'no',motion:[],last:'unavailable',records:{[l.id]:{stars:99,spent:-10},unavailable:{stars:3,spent:2}},drafts:{[l.id]:{not:'array'}}}));corrupt.click('campaign');assert(corrupt.elems.app.innerHTML.includes('0 / 12'));corrupt.click('level',l.id);corrupt.click('start');assert(corrupt.elems['panel-content'].innerHTML.includes('aria-pressed="false"'));assert.equal(corrupt.stored().sound,true);assert.equal(corrupt.stored().motion,true);assert.equal(Object.keys(corrupt.stored().records).length,0);
const stale=load(JSON.stringify({drafts:{[l.id]:['missing',sol.ids[0],sol.ids[0],...sol.ids.slice(1)]}}));stale.click('level',l.id);stale.click('start');assert.deepEqual(stale.stored().drafts[l.id],Array.from(sol.ids));console.log('PASS: malformed records, draft nonarrays, unknown level IDs, bad settings, unknown/duplicate action IDs sanitized.');
