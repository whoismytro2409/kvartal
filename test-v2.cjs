/* Independent engine/level QA, run node test-v2.cjs. No browser needed. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const window={},ctx={window,console};for(const f of ['levels.js','cities.js','engine.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
const L=window.KV_LEVELS,E=window.KVEngine;assert(Array.isArray(L));assert.equal(L.length,48);assert.equal(new Set(L.map(l=>l.id)).size,48);const legacy=['school','courtyard','market-crossings','ramp','stop','clinic','cycle','delivery','square','bus-priority','waterfront','station'];for(const id of legacy)assert(L.some(l=>l.id===id),'legacy level disappeared: '+id);
const legacyGold={school:5,courtyard:3,'market-crossings':4,ramp:3,stop:4,clinic:4,cycle:5,delivery:5,square:5,'bus-priority':4,waterfront:4,station:6};
for(const id of legacy){const old=L.find(l=>l.id===id);const sol=E.solve(old);assert.equal(sol.spent,legacyGold[id],'legacy gold cost changed '+id);assert.equal(sol.stars,3);}
const pass={walk:'sxvtu',wheel:'sxvu',bike:'sxvbu',delivery:'rdqu',bus:'rqu'};
const directions=[[1,0],[-1,0],[0,1],[0,-1]];
function bfs(grid,r){
 const [x,y]=r.start,[gx,gy]=r.goal;
 const valid=(x,y)=>y>=0&&y<grid.length&&x>=0&&x<grid[0].length&&pass[r.profile].includes(grid[y][x]);
 if(!valid(x,y)||!valid(gx,gy))return null;
 const todo=[[x,y,0]],seen=new Set([x+','+y]);
 for(let n=0;n<todo.length;n++){
  const [cx,cy,d]=todo[n];if(cx===gx&&cy===gy)return d;
  for(const [dx,dy] of directions){let a=cx+dx,b=cy+dy,k=a+','+b;if(valid(a,b)&&!seen.has(k)){seen.add(k);todo.push([a,b,d+1]);}}
 }
 return null;
}
function independent(level,ids){
 const grid=level.grid.map(s=>s.split('')),actions=level.actions.filter(a=>ids.includes(a.id)),spent=actions.reduce((v,a)=>v+a.cost,0);
 const ordered=[],map=new Map(actions.map(a=>[a.id,a]));const ancestors=a=>new Set((a.requires||[]).flatMap(k=>[k,...(map.has(k)?ancestors(map.get(k)):[])]));
 function visit(a){if(ordered.includes(a))return;for(const k of a.requires||[]){if(map.has(k))visit(map.get(k))};ordered.push(a)}for(const a of actions)visit(a);
 let blocked=false;const touched=new Map();for(const a of ordered)for(const c of a.changes){const key=c.x+','+c.y;const prev=touched.get(key);if(prev&&!ancestors(a).has(prev))blocked=true;touched.set(key,a.id);grid[c.y][c.x]=c.to;}
 const dist=level.residents.map(r=>bfs(grid,r)),met=level.residents.map((r,i)=>dist[i]!==null&&dist[i]<=r.maxSteps);
 const valid=actions.every(a=>(a.requires||[]).every(k=>ids.includes(k)));
 return {grid:grid.map(a=>a.join('')),spent,dist,met,blocked,success:!blocked&&valid&&spent<=level.budget&&level.residents.every((r,i)=>!r.required||met[i])};
}
let combinations=0,threeStars=0;
for(const level of L){
 assert.deepEqual(Array.from(E.validate(level)),[],'Invalid '+level.id);
 assert(level.residents.some(r=>r.required),level.id+' lacks required routes');
 assert(!E.evaluate(level,[]).success,level.id+' baseline already succeeds');
 assert(!independent(level,[]).success,level.id+' baseline independent succeeds');
 assert(level.actions.length<=15,'QA max combinations exceeded');
 let bestCost=Infinity,bestStars=0,bestStarCost=Infinity,successes=0;
 let gold=Infinity;for(let mask=0;mask<(1<<level.actions.length);mask++){const ids=level.actions.filter((_,i)=>mask&(1<<i)).map(a=>a.id);const t=independent(level,ids);if(t.success&&t.met.every(Boolean))gold=Math.min(gold,t.spent);}
 for(let mask=0;mask<(1<<level.actions.length);mask++){
  const ids=level.actions.filter((_,i)=>mask&(1<<i)).map(a=>a.id);
  // Only dependency-valid subsets are player-reachable.
  if(!level.actions.filter(a=>ids.includes(a.id)).every(a=>(a.requires||[]).every(k=>ids.includes(k))))continue;
  const x=E.evaluate(level,ids),truth=independent(level,ids);combinations++;
  if(truth.blocked||truth.spent>level.budget){assert.equal(x.success,false);assert.equal(x.stars,0);assert(x.invalidReason);continue;}
  assert.deepEqual(Array.from(x.grid),Array.from(truth.grid),'grid '+level.id);
  assert.equal(x.spent,truth.spent,'cost '+level.id);
  assert.equal(x.remaining,level.budget-truth.spent);
  assert.equal(x.success,truth.success,'success '+level.id+' '+ids);
  for(const [i,r] of level.residents.entries()){
   const rr=x.routes.find(x=>x.id===r.id);assert(rr,'missing resident '+r.id);
   assert.equal(rr.steps,truth.dist[i],'distance '+level.id+'/'+r.id+' '+ids);
   assert.equal(rr.reachable,truth.dist[i]!==null);
   assert.equal(rr.met,truth.met[i]);
   if(rr.reachable){assert.equal(rr.path.length,rr.steps+1);assert.equal(String(rr.path[0]),String(r.start));assert.equal(String(rr.path.at(-1)),String(r.goal));for(let j=0;j<rr.path.length;j++){const [a,b]=rr.path[j];assert(pass[r.profile].includes(truth.grid[b][a]),'illegal path tile '+r.profile);if(j){const [c,d]=rr.path[j-1];assert.equal(Math.abs(a-c)+Math.abs(b-d),1,'nonorthogonal path');}}}
  }
  if(x.success){successes++;bestCost=Math.min(bestCost,x.spent);const allBonus=level.residents.every((r,i)=>r.required||truth.met[i]);const expectedStars=allBonus?(x.spent===gold?3:2):1;assert.equal(x.stars,expectedStars);if(x.stars>bestStars){bestStars=x.stars;bestStarCost=x.spent;}else if(x.stars===bestStars)bestStarCost=Math.min(bestStarCost,x.spent);}else assert.equal(x.stars,0);
  // Toggle valid result has symmetric undo unless a dependent becomes invalid.
  for(const a of level.actions){
   const before=ids.slice(),next=E.canToggle(level,ids,a.id);assert.deepEqual(ids,before);
   if(next.ok){assert(next.activeIds.includes(a.id)!==ids.includes(a.id));const proposed=independent(level,next.activeIds);assert(proposed.spent<=level.budget);assert(level.actions.filter(a=>next.activeIds.includes(a.id)).every(a=>(a.requires||[]).every(k=>next.activeIds.includes(k))));}
  }
 }
 assert(successes>0,level.id+' no successful combinations');const solved=E.solve(level);assert(solved,level.id+' solve null');assert(E.evaluate(level,solved.ids).success);assert.equal(solved.spent,E.evaluate(level,solved.ids).spent);assert.equal(solved.stars,E.evaluate(level,solved.ids).stars);assert.equal(solved.stars,bestStars,'solver misses max stars');assert.equal(solved.spent,bestStarCost,'solver misses cheapest max-star option');if(bestStars===3)threeStars++;
 console.log(level.id,level.title,'success combinations',successes,'min cost',bestCost,'max stars',bestStars,'solution',solved.ids.join(','));
}
assert.equal(threeStars,48,'Every campaign level must allow 3 stars');
console.log('PASS 2.0: '+L.length+' levels, '+combinations+' valid action subsets and independently recomputed BFS routes; every level initially fails, is solvable and admits three stars.');
const T={id:'QA',title:'QA',budget:5,grid:['srs','###','srs'],residents:[{id:'r',profile:'walk',start:[0,0],goal:[2,0],maxSteps:2,required:true}],actions:[{id:'zebra',cost:2,label:'Zebra',site:[1,0],changes:[{x:1,y:0,to:'x'}]},{id:'bad',cost:6,label:'Too expensive',site:[1,2],changes:[{x:1,y:2,to:'x'}]}]};
const initial=JSON.stringify(T);
assert.equal(E.evaluate(T,[]).routes[0].reachable,false);
assert.equal(E.evaluate(T,['zebra']).success,true);
assert.equal(E.evaluate(T,['zebra']).routes[0].steps,2);
assert.equal(E.evaluate(T,['zebra']).stars,3);
assert.equal(E.evaluate(T,['zebra','bad']).success,false);
assert.equal(E.evaluate(T,['zebra','zebra']).success,false);
assert.equal(E.evaluate(T,['missing']).success,false);
assert.equal(E.canToggle(T,[],'bad').ok,false);
assert.equal(E.canToggle(T,['zebra'],'zebra').ok,true);
assert.equal(E.evaluate(T,E.canToggle(T,['zebra'],'zebra').activeIds).success,false);
assert.equal(JSON.stringify(T),initial);
console.log('PASS: forbidden pedestrian road crossing, legal zebra, budget/duplicate/unknown action safeguards, undo and immutable level data.');
// Data integrity: the first campaign is unchanged, all new boards have immutable scenario data.
assert.equal(L.find(l=>l.id==='school').budget,5);
assert(L.find(l=>l.id==='school').actions.some(a=>a.id==='cross'&&a.cost===3));
const newLevels=L.filter(l=>!legacy.includes(l.id));assert.equal(newLevels.length,36);
assert.equal(new Set(newLevels.map(l=>l.grid.join('|'))).size,36,'new campaigns must not duplicate boards');
console.log('PASS: legacy twelve IDs/gold costs unchanged; 36 distinct new boards.');
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'traffic.js'),'utf8'),ctx);
const traffic=window.KVTraffic,roadType={car:'rux',bus:'ruqx',delivery:'rduqx'};
let trafficCases=0;
for(const level of L){
 const before=E.evaluate(level,[]),after=E.evaluate(level,E.solve(level).ids);for(const p of ['peak','offpeak']){const b=traffic.analyze(level,before,p),a=traffic.analyze(level,after,p);assert.equal(a.demand,b.demand,'before/after demand changed '+level.id);assert.equal(a.pedestrianDemand,b.pedestrianDemand,'before/after pedestrian demand changed '+level.id)}
 for(const ev of [before,after]){
  const peak=traffic.analyze(level,ev,'peak'),off=traffic.analyze(level,ev,'offpeak');
  assert(peak.demand>=off.demand,'peak demand below offpeak: '+level.id);
  for(const [period,m] of [['peak',peak],['offpeak',off]]){
   assert.equal(m.period,period);assert.equal(m.modelSeconds,60);
   for(const key of Object.keys(m))if(typeof m[key]==='number')assert(Number.isFinite(m[key])&&m[key]>=0,key+' bad metric '+level.id);
   assert(m.vehicles<=m.entered&&m.entered<=m.demand);assert.equal(m.vehicles+m.queued+m.unserved,m.demand);assert(m.busTrips+m.deliveryTrips<=m.vehicles);assert(m.uncontrolledConflicts<=m.conflicts);assert(m.pedestrianTrips<=m.pedestrianDemand);
   assert.equal(JSON.stringify(m),JSON.stringify(traffic.analyze(level,ev,period)),'non-deterministic metrics');
   for(const time of [0,2500,15000,30000,59750]){
    const snap=traffic.sample(level,ev,time,period),seen=new Set();
    for(const v of snap.vehicles){
     assert(Number.isFinite(v.x)&&Number.isFinite(v.y));assert(Number.isInteger(v.x)&&Number.isInteger(v.y),'frame should align to exact cells');
     assert(v.y>=0&&v.y<ev.grid.length&&v.x>=0&&v.x<ev.grid[0].length);
     assert(roadType[v.type].includes(ev.grid[v.y][v.x]),'vehicle off-road '+level.id+' '+v.type);
     const k=v.x+','+v.y;assert(!seen.has(k),'two vehicles on one cell '+level.id+' '+time);seen.add(k);
    }
   }
   trafficCases++;
  }
 }
}
console.log('PASS: '+trafficCases+' traffic metrics cases, deterministic, consistent demand/trips/queue/conflicts and road-legal sampled vehicle positions.');
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'render.js'),'utf8'),ctx);
const R=window.KVRenderer;
const fakeContext=()=>new Proxy({}, {get:(t,k)=>k in t?t[k]:(k==='measureText'?v=>({width:String(v).length*6}):/Gradient/.test(String(k))?()=>({addColorStop(){}}):()=>{}),set:(t,k,v)=>(t[k]=v,true)});
let renderCases=0;
for(const level of L)for(const [width,height] of [[290,245],[390,330],[900,540]])for(const dpr of [1,3])for(const camera of ['top','iso']){
 ctx.devicePixelRatio=dpr;const c=fakeContext(),canvas={clientWidth:width,clientHeight:height,getBoundingClientRect:()=>({width,height}),getContext:()=>c};
 const r=R.create(canvas);assert.equal(r.hit(3,3),null);
 const sol=E.solve(level),ev=E.evaluate(level,sol.ids);
 r.draw(level,ev,{camera,weather:renderCases%3===1?'rain':renderCases%3===2?'snow':'clear',daytime:renderCases%2?'night':'day',traffic:traffic.sample(level,ev,5000),activeIds:sol.ids,selectedResidentId:level.residents[0].id,selectedActionId:level.actions[0].id,showRoutes:true,running:true,time:1200,animate:.8,diagnosisTiles:[[0,0]]});
 assert.equal(canvas.width,width*dpr);assert.equal(canvas.height,height*dpr);
 const H=level.grid.length,W=level.grid[0].length,iso=camera==='iso',pad=Math.max(9,Math.min(width,height)*(iso?.028:.025)),minX=iso?-H*40*.86:0,maxX=iso?W*40*.86:W*40,minY=iso?-42:0,maxY=iso?(W+H)*40*.55:H*40,scale=Math.max(.05,Math.min((width-pad*2)/(maxX-minX),(height-pad*2)/(maxY-minY))),ox=(width-(maxX+minX)*scale)/2,oy=(height-(maxY+minY)*scale)/2;
 for(let x=0;x<W;x++)for(let y=0;y<H;y++){let px=iso?((x+.5)-(y+.5))*40*.86:(x+.5)*40,py=iso?((x+.5)+(y+.5))*40*.55:(y+.5)*40,h=r.hit(ox+px*scale,oy+py*scale);assert.equal(h?.x,x,'x hit '+level.id+' '+camera);assert.equal(h?.y,y,'y hit '+level.id+' '+camera);}
 assert.equal(r.hit(-10,-10),null);assert.equal(r.hit(NaN,1),null);renderCases++;
}
console.log('PASS: '+renderCases+' draw/camera/DPR/viewport/weather/day cases and all tile-center hits.');
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'sandbox.js'),'utf8'),ctx);
const S=window.KVSandbox;
assert(S.validateMap(S.example(20,20)).ok);assert(S.validateMap(S.example(5,5,true)).ok);assert(!S.validateMap({grid:['xx'],residents:[]}).ok);assert(!S.validateMap({grid:['.....','.....','.....','.....','???..'],residents:[]}).ok);
let map=S.example(5,5,true);assert.equal(S.analyze(map,E).metrics.cells,25);assert.equal(S.analyze(map,E).metrics.green,100);assert.equal(S.setTile(map,-1,1,'s'),false);
for(let x=0;x<5;x++)assert(S.setTile(map,x,2,'s'));const resident=S.route(map,'walk','Тестовий мешканець');map.residents.push(resident);let sb=S.analyze(map,E);assert.equal(sb.metrics.reachable,1);assert.equal(sb.ev.routes[0].steps,4);assert.equal(S.setTile(map,2,2,'r'),true);assert.equal(S.analyze(map,E).metrics.reachable,0);assert(S.setTile(map,2,2,'x'));assert.equal(S.analyze(map,E).metrics.reachable,1);assert(S.validateMap(map).ok);let bad=JSON.parse(JSON.stringify(map));bad.residents[0].start=[99,99];assert(!S.validateMap(bad).ok);bad=JSON.parse(JSON.stringify(map));bad.residents.push(bad.residents[0]);assert(!S.validateMap(bad).ok);assert(S.validateMap(JSON.parse(JSON.stringify(map))).ok);
console.log('PASS: sandbox dimensions, validation, tile edits, live route block/restore, statistics and JSON round trip.');
// Browserless UI test through actual delegated event handlers. Canvas geometry separately verified above.
function loadUI(initial=''){
 const storage={KV_PROGRESS_1:initial};let els={},listeners={},overlay=null,frames=[];
 function node(){return {innerHTML:'',textContent:'',dataset:{},style:{},value:'',classList:{add(){},remove(){},toggle(){}},isConnected:true,handlers:{},setAttribute(){},focus(){},remove(){overlay=null;this.isConnected=false},addEventListener(n,f){this.handlers[n]=f},removeEventListener(n){delete this.handlers[n]},contains(){return true},querySelector(k){return this.children[k]??(this.children[k]=node())},children:{},querySelectorAll(){return []},getBoundingClientRect(){return {left:11,top:12}},setPointerCapture(){},releasePointerCapture(){}}}
 const document={body:{append(el){overlay=el}},activeElement:node(),documentElement:{dataset:{}},getElementById:id=>els[id]??(els[id]=node()),querySelector:sel=>sel==='.overlay'?overlay:els[sel]??(els[sel]=node()),querySelectorAll:()=>[],createElement:()=>node(),addEventListener(n,f){listeners[n]=f}};
 const w={scrollTo(){},matchMedia:()=>({matches:true}),addEventListener(){},removeEventListener(){},KVSound:{mute(){},unlock(){},play(){}},KVRenderer:{create:()=>({draw(){},hit(x,y){return {x,y}}})}};
 const cx={window:w,document,console,localStorage:{getItem:k=>storage[k]||null,setItem:(k,v)=>{storage[k]=v}},cancelAnimationFrame(){},requestAnimationFrame:f=>(frames.push(f),frames.length),performance:{now:()=>100},clearTimeout(){},setTimeout:()=>1};
 for(const f of ['levels.js','cities.js','engine.js','traffic.js','sandbox.js','game.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,f),'utf8'),cx);
 const click=(a,id)=>listeners.click({target:{closest:()=>({dataset:{kv:a,id}})}});
 return {w,els,click,state:()=>JSON.parse(storage.KV_PROGRESS_1||'{}'),sandbox:()=>JSON.parse(storage.KV_SANDBOX_2||'{}'),frames,runFrame:()=>frames.shift()?.(100),overlay:()=>overlay,key:k=>listeners.keydown({key:k,preventDefault(){}})};
}
let ui=loadUI(JSON.stringify({records:{school:{stars:3,spent:5}},drafts:{school:['cross','sidewalk']},last:'school',sound:false,motion:false}));
assert(ui.els.app.innerHTML.includes('Місто починається'));ui.click('city-all');assert.equal((ui.els.app.innerHTML.match(/class="level-card"/g)||[]).length,48);
for(const city of ['Київ','Львів','Одеса','Дніпро']){ui.click('filter-city',city);assert.equal((ui.els.app.innerHTML.match(/class="level-card"/g)||[]).length,9,'city filter '+city);}
ui.click('filter-city','Основи');assert.equal((ui.els.app.innerHTML.match(/class="level-card"/g)||[]).length,12);ui.click('level','school');ui.click('start');assert.deepEqual(ui.state().drafts.school,['cross','sidewalk']);assert.equal(ui.state().records.school.stars,3);assert.equal(ui.state().sound,false);
ui.click('reset');ui.click('run');ui.runFrame();assert(ui.overlay().innerHTML.includes('Спробуй іще'));assert.equal(ui.state().records.school.stars,3,'failed rerun erased legacy record');ui.key('Escape');ui.click('undo');assert.deepEqual(ui.state().drafts.school,['cross','sidewalk']);
ui.click('camera');assert.equal(ui.state().camera,'top');ui.click('camera');assert.equal(ui.state().camera,'iso');ui.click('period');assert.equal(ui.state().period,'offpeak');ui.click('daytime');assert(ui.els['daytime-label'].textContent.includes('Ніч'));ui.click('weather');assert.equal(ui.els['weather-label'].textContent,'Дощ');ui.click('traffic-open');ui.click('before');assert(ui.els['board-label'].textContent.includes('ДО ЗМІН'));ui.click('after');ui.click('run');ui.runFrame();assert(ui.overlay().innerHTML.includes('Чудова робота'));ui.click('close');
ui.click('inspect-campaign');ui.click('level','school');ui.click('start');assert(ui.els['board-label'].textContent.includes('ДІАГНОСТИКА'));ui.click('run');assert(ui.els['kv-toast'].textContent.includes('познач'));let site=L.find(l=>l.id==='school').actions[0].site;ui.els['city-canvas'].handlers.pointerup({button:0,clientX:site[0]+11,clientY:site[1]+12});ui.click('run');assert(!ui.els['board-label'].textContent.includes('ДІАГНОСТИКА'));
for(const id of ['cross','sidewalk'])ui.click('toggle',id);ui.click('run');ui.runFrame();assert(ui.overlay().innerHTML.includes('Чудова робота'));assert.equal(ui.state().inspectRecords.school.stars,3);assert.equal(ui.state().records.school.stars,3);assert.deepEqual(ui.state().drafts.school,['cross','sidewalk']);
ui.click('close');ui.click('sandbox');assert(ui.els.app.innerHTML.includes('Пісочниця')||ui.els.app.innerHTML.includes('Редактор'));assert.equal(ui.els.app.dataset.screen,'sandbox');console.log('PASS: 2.0 UI legacy record/draft preserved, 48-level picker/city filters, camera/time/weather/period/before-after, independent inspector progress, sandbox launch.');
