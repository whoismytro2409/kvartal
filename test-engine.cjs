const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const sandbox={window:{}};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(__dirname,'engine.js'),'utf8'),sandbox);
const E=sandbox.window.KVEngine, plain=x=>JSON.parse(JSON.stringify(x));
const resident=(id,profile,start,goal,maxSteps=999,required=true)=>({id,name:id,role:'test',profile,start,goal,maxSteps,required});
const action=(id,cost,site,changes,requires=[])=>({id,label:id,type:'test',cost,site,changes,requires,description:'test'});
const level={id:'unit',budget:10,grid:['ssgss','s###s','stbvs','rddqr','uuuuu'],residents:[resident('wheel','wheel',[0,0],[4,0],4),resident('walk','walk',[0,0],[1,2],999),resident('bike','bike',[0,2],[3,2],3,false)],actions:[
 action('gate',3,[2,0],[{x:2,y:0,to:'s'}]),action('ramp',2,[1,2],[{x:1,y:2,to:'s'}]),action('lane',3,[2,2],[{x:2,y:2,to:'u'}],['ramp']),action('fence',2,[3,0],[{x:2,y:0,to:'g'}]),action('expensive',11,[4,1],[{x:4,y:1,to:'u'}])
]};
assert.deepEqual(plain(E.validate(level)),[]);
const original=JSON.stringify(level);
let before=E.evaluate(level,[]);assert(!before.success);assert.equal(before.routes[0].steps, null);assert(before.routes[1].reachable);assert(!before.routes[2].reachable);
let selected=[];let gate=E.canToggle(level,selected,'gate');assert(gate.ok);assert.deepEqual(selected,[]);assert.deepEqual(plain(gate.activeIds),['gate']);
let eval1=E.evaluate(level,gate.activeIds);assert(eval1.success);assert.equal(eval1.stars,1);assert.equal(eval1.routes[0].steps,4);assert.deepEqual(plain(eval1.routes[0].path),[[0,0],[1,0],[2,0],[3,0],[4,0]]);
assert(!E.canToggle(level,gate.activeIds,'fence').ok);
assert(!E.canToggle(level,gate.activeIds,'expensive').ok);
assert(!E.canToggle(level,gate.activeIds,'lane').ok);
let ramp=E.canToggle(level,gate.activeIds,'ramp');assert(ramp.ok);let eval2=E.evaluate(level,ramp.activeIds);assert(eval2.success);assert.equal(eval2.stars,3);assert.deepEqual(plain(eval2.routes[2].path),[[0,2],[1,2],[2,2],[3,2]]);
let lane=E.canToggle(level,ramp.activeIds,'lane');assert(lane.ok);assert.equal(E.evaluate(level,lane.activeIds).stars,2);assert.equal(E.evaluate(level,lane.activeIds).goldCost,5);assert(!E.canToggle(level,lane.activeIds,'ramp').ok);
let undo=E.canToggle(level,lane.activeIds,'lane');assert(undo.ok);assert.deepEqual(plain(undo.activeIds),['gate','ramp']);assert.deepEqual(plain(E.evaluate(level,undo.activeIds)),plain(eval2));
assert(!E.evaluate(level,['expensive']).success);assert(!E.evaluate(level,['gate','fence']).success);assert(!E.evaluate(level,['bogus']).success);assert(!E.evaluate(level,['gate','gate']).success);
assert.deepEqual(plain(E.solve(level)),{ids:['gate','ramp'],spent:5,stars:3});
assert.equal(JSON.stringify(level),original);
const pass={walk:'sxtvu',wheel:'sxvu',bike:'sxvbu',delivery:'rduq',bus:'ruq'};
for(const profile of Object.keys(pass))for(const tile of '#.sxrtgpvbd uwq'.replace(/ /g,'')){
 const l={id:'test',budget:0,grid:['u'+tile+'u'],residents:[resident(profile,profile,[0,0],[2,0])],actions:[]};
 const r=E.evaluate(l,[]).routes[0];assert.equal(r.reachable,pass[profile].includes(tile),profile+' '+tile);
 // Start or end on blocked tile must not be treated as accessible.
 l.residents[0].start=[1,0]; l.residents[0].goal=[1,0];const s=E.evaluate(l,[]).routes[0];assert.equal(s.reachable,pass[profile].includes(tile),profile+' endpoint '+tile);
 if(s.reachable)assert.equal(s.steps,0);else assert.equal(s.steps,null);
}
const diag={id:'diagonal',budget:0,grid:['s#','#s'],residents:[resident('walk','walk',[0,0],[1,1])],actions:[]};
assert(!E.evaluate(diag).routes[0].reachable);
const dependency={id:'dependency',budget:10,grid:['sgs'],residents:[resident('a','wheel',[0,0],[2,0])],actions:[action('one',2,[0,0],[{x:1,y:0,to:'t'}]),action('two',3,[1,0],[{x:1,y:0,to:'s'}],['one'])]};
assert(E.evaluate(dependency,['two','one']).success);assert.deepEqual(plain(E.solve(dependency)),{ids:['one','two'],spent:5,stars:3});
const cyc=plain(dependency);cyc.actions[0].requires=['two'];assert(E.validate(cyc).some(e=>e.includes('Циклічна')));assert.equal(E.solve(cyc),null);
const goldBad=plain(level);goldBad.goldCost=6;assert(E.validate(goldBad).some(e=>e.includes('золота')||e.includes('Золота')));
const goldGood=plain(level);goldGood.goldCost=5;assert.deepEqual(plain(E.validate(goldGood)),[]);
const bad=plain(level);bad.grid=['s','ss'];assert(E.validate(bad).length);
const cap={id:'cap',budget:10,grid:['sgs'],residents:[resident('a','wheel',[0,0],[2,0],1)],actions:[action('open',10,[1,0],[{x:1,y:0,to:'s'}])]};
assert.equal(E.solve(cap),null);cap.residents[0].maxSteps=2;assert.equal(E.solve(cap).stars,3);cap.budget=13;assert.equal(E.solve(cap).stars,3);
console.log('PASS: 5 profiles × 14 tile types and both endpoints; orthogonal BFS, exact path lengths, budget, conflict, prerequisite, immutability, undo, dependency override, required/optional goals, stars and exhaustive optimum');
// Independent repeated relaxation oracle over deterministic mixed-tile grids.
let rnd=37517;const rand=n=>{rnd=(Math.imul(rnd,1664525)+1013904223)>>>0;return rnd%n};
for(let k=0;k<300;k++){
 const alphabet='#.sxrtgpvbduwq',w=3+rand(5),h=3+rand(5),g=Array.from({length:h},()=>Array.from({length:w},()=>alphabet[rand(alphabet.length)]).join(''));
 const profile=Object.keys(pass)[k%5],start=[rand(w),rand(h)],goal=[rand(w),rand(h)];
 const dist=Array.from({length:h},()=>Array(w).fill(Infinity));
 if(pass[profile].includes(g[start[1]][start[0]]))dist[start[1]][start[0]]=0;
 for(let i=0;i<w*h;i++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(!pass[profile].includes(g[y][x]))continue;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(g[y+dy]?.[x+dx]&&pass[profile].includes(g[y+dy][x+dx]))dist[y][x]=Math.min(dist[y][x],dist[y+dy][x+dx]+1);
 }
 const expected=Number.isFinite(dist[goal[1]][goal[0]])?dist[goal[1]][goal[0]]:null;
 const actual=E.evaluate({id:'oracle',budget:0,grid:g,residents:[resident('r',profile,start,goal)],actions:[]}).routes[0].steps;
 assert.equal(actual,expected,'oracle '+k);
}
console.log('PASS: independent relaxation oracle agrees with BFS on 300 mixed-profile grids');
if(fs.existsSync(path.join(__dirname,'levels.js'))){
 vm.runInContext(fs.readFileSync(path.join(__dirname,'levels.js'),'utf8'),sandbox);
 const levels=sandbox.window.KV_LEVELS;
 assert.equal(levels.length,12);
 const ids=new Set();
 for(const l of levels){
   assert(!ids.has(l.id),'duplicate level ID '+l.id);ids.add(l.id);
   const issues=E.validate(l);assert.deepEqual(plain(issues),[],l.id+' '+issues.join(' | '));
   const solution=E.solve(l);assert(solution,'No solution '+l.id);
   const result=E.evaluate(l,solution.ids);assert(result.success&&result.stars===solution.stars&&result.spent===solution.spent);assert.equal(solution.stars,3,'No gold solution '+l.id);assert.equal(result.goldCost,solution.spent);if(l.goldCost!==undefined)assert.equal(l.goldCost,result.goldCost);
   for(const route of result.routes) {
     if(!route.reachable)continue;
     assert.equal(route.steps,route.path.length-1);
     const r=l.residents.find(r=>r.id===route.id);assert.deepEqual(plain(route.path[0]),plain(r.start));assert.deepEqual(plain(route.path.at(-1)),plain(r.goal));
     for(let i=0;i<route.path.length;i++){let p=route.path[i];assert(pass[r.profile].includes(result.grid[p[1]][p[0]]));if(i){const prev=route.path[i-1];assert.equal(Math.abs(p[0]-prev[0])+Math.abs(p[1]-prev[1]),1)}}
   }
   console.log(l.id+': '+solution.stars+'★ '+solution.spent+'/'+l.budget+' — '+solution.ids.join(', '));
 }
}
