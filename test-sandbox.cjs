const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const folder=__dirname;
class Target {
  constructor(){this.handlers={};this.dataset={};this.value='';this.checked=true;this.isConnected=true;this.innerHTML='';}
  addEventListener(n,f){(this.handlers[n]??=[]).push(f);}
  removeEventListener(n,f){this.handlers[n]=(this.handlers[n]||[]).filter(x=>x!==f);}
  trigger(n,e={}){for(const fn of this.handlers[n]||[])fn({target:this,preventDefault(){},...e});}
  setAttribute(k,v){this[k]=v;}
  focus(){}
  setPointerCapture(){}
  getBoundingClientRect(){return {left:0,top:0,width:120,height:100};}
  closest(){return this;}
}
class Root extends Target {
  constructor(){super();this.nodes={};}
  querySelector(s){return this.nodes[s]??=new Target();}
  querySelectorAll(){return [];}
  contains(){return true;}
}
const root=new Root(),win=new Target(),memory={},frames=new Map();let next=1,draws=[],closed=0;
win.confirm=()=>true;win.KVSound={play(){},unlock(){}};
win.KVRenderer={create(){return {draw(l,e,o){draws.push({l:JSON.parse(JSON.stringify(l)),e,o});},hit(x,y){return {x:Math.floor(x/10),y:Math.floor(y/10)};}};}};
const ctx={window:win,document:{getElementById:id=>id==='app'?root:null},localStorage:{getItem:k=>memory[k]??null,setItem:(k,v)=>memory[k]=String(v)},requestAnimationFrame(fn){let id=next++;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),setTimeout,clearTimeout,ResizeObserver:class{observe(){}disconnect(){}}};
vm.createContext(ctx);for(const file of ['engine.js','traffic.js','sandbox.js'])vm.runInContext(fs.readFileSync(path.join(folder,file),'utf8'),ctx,{filename:file});
const S=win.KVSandbox,E=win.KVEngine,log=()=>JSON.parse(memory.KV_SANDBOX_2||'{}');
function flush(){let q=[...frames.entries()];frames.clear();for(const [,fn] of q)fn();}
const click=(key,value)=>{let b=new Target();b.dataset[key]=value;root.trigger('click',{target:b});flush();};
function ok(v){return JSON.parse(JSON.stringify(v));}
// Pure model and route validation.
let m=S.example(12,10);
assert.equal(m.grid.length,10);assert.equal(m.grid[0].length,12);
assert(S.validateMap(m).ok);assert(!S.validateMap({...m,grid:['?']}).ok);
assert(!S.validateMap({...m,residents:[{id:'x',profile:'__proto__',start:[0,0],goal:[1,1]}]}).ok);
assert(!S.validateMap({...m,residents:[{id:'x',profile:'walk',start:[100,0],goal:[1,1]}]}).ok);
let duplicate=ok(m.residents[0]);assert(!S.validateMap({...m,residents:[duplicate,duplicate]}).ok);
assert(!S.validateMap({...m,residents:Array.from({length:13},(_,i)=>({...duplicate,id:'r'+i}))}).ok);
let before=m.grid[0];assert(S.setTile(m,1,0,'w'));assert.equal(m.grid[0][1],'w');assert(!S.setTile(m,-1,0,'s'));assert(!S.setTile(m,1,0,'?'));assert(!S.setTile(m,1,0,'w'));assert.notEqual(before,m.grid[0]);
let blank=S.example(6,6,true);assert.equal(blank.residents.length,0);assert.equal(S.analyze(blank,E).metrics.green,100);
let test=S.example(5,5,true);test.grid=['sssss','.....','.....','.....','.....'];test.residents=[{id:'a',profile:'wheel',name:'A',start:[0,0],goal:[4,0],maxSteps:999,required:true},{id:'b',profile:'walk',name:'B',start:[0,0],goal:[4,0],maxSteps:999,required:true}];
let analysis=S.analyze(test,E);assert.equal(analysis.metrics.reachable,2);assert.equal(analysis.metrics.mean,4);assert.equal(analysis.metrics.peak,2);assert.equal(analysis.metrics.shared,5);assert.equal(analysis.metrics.accessible,20);
S.setTile(test,2,0,'t');analysis=S.analyze(test,E);assert.equal(analysis.metrics.reachable,1);assert.equal(analysis.ev.routes[0].reachable,false);
assert.equal(S.route(test,'invalid'),null);assert.equal(S.route(test,'bike','test').profile,'bike');
// Open real entry point with mocked DOM and renderer.
assert(S.open({onExit:()=>closed++}));flush();assert(root.innerHTML.includes('Пісочниця'));assert(draws.length>0);
click('sbView','iso');assert.equal(draws.at(-1).o.camera,'iso');assert.equal(log().view,'iso');
win.matchMedia=()=>({matches:true});click('sbAction','traffic');assert(draws.at(-1).o.traffic);assert(root.querySelector('#sb-traffic-result').innerHTML.includes('Завершені поїздки'));
click('sbBrush','w');click('sbMove','1,0');click('sbAction','apply');assert.equal(log().draft.grid[0][1],'w');
click('sbAction','undo');assert.equal(log().draft.grid[0][1],'s');
const canvas=root.querySelector('#sb-canvas');
root.trigger('pointerdown',{target:canvas,button:0,pointerId:1,clientX:20,clientY:10});
root.trigger('pointermove',{target:canvas,pointerId:1,clientX:60,clientY:10});
root.trigger('pointerup',{target:canvas,pointerId:1});flush();
assert.equal(log().draft.grid[1].slice(2,7),'wwwww');click('sbAction','undo');assert.notEqual(log().draft.grid[1].slice(2,7),'wwwww');
root.querySelector('#sb-name').value='Тестова карта';click('sbAction','save');assert.equal(log().maps[0].map.name,'Тестова карта');
click('sbAction','blank');assert.equal(log().draft.residents.length,0);
root.querySelector('#sb-load').value=log().maps[0].id;click('sbAction','load');assert.equal(log().draft.name,'Тестова карта');
let count=log().draft.residents.length;
root.trigger('submit',{target:{id:'sb-route-form',elements:{profile:{value:'bike'},name:{value:'Парк'}}}});flush();assert.equal(log().draft.residents.length,count+1);
click('sbAction','goal');click('sbAction','apply');assert.deepEqual(log().draft.residents.at(-1).goal,[0,0]);
click('sbAction','exit');assert.equal(closed,1);assert.equal((root.handlers.click||[]).length,0);assert.equal((win.handlers.resize||[]).length,0);
assert(S.open());flush();assert.equal(draws.at(-1).l.residents.length,count+1);S.close();assert.equal(root.handlers.click.length,0);
console.log('PASS: sandbox import validation, dimensions, tile edits, resident routes and overlap metrics; editor entry, camera, brush, undo, drag, named save/load, route creation, goal edit, traffic simulation, reopen, cleanup.');
