/* Independent engine/level QA, run node test-game.cjs. No browser needed. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const window={},ctx={window,console};for(const f of ['levels.js','engine.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
const L=window.KV_LEVELS,E=window.KVEngine;assert(Array.isArray(L));assert.equal(L.length,12);assert.equal(new Set(L.map(l=>l.id)).size,12);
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
assert.equal(threeStars,12,'Every campaign level must allow 3 stars');
console.log('PASS: '+L.length+' levels, '+combinations+' valid action subsets and independently recomputed BFS routes; every level initially fails, is solvable and admits three stars.');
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
