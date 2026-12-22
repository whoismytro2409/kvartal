/* Campaign-specific independent route enumeration and design regression tests. */
'use strict';
const assert=require('node:assert/strict');
global.window={};require('./levels.js');require('./engine.js');
const L=window.KV_LEVELS,E=window.KVEngine,pass={walk:'sxtvu',wheel:'sxvu',bike:'sxvbu',delivery:'rduq',bus:'ruq'};
function bfs(grid,r){const h=grid.length,w=grid[0].length,S=r.start,G=r.goal;if(!pass[r.profile].includes(grid[S[1]][S[0]])||!pass[r.profile].includes(grid[G[1]][G[0]]))return null;
 const visited=new Set([S.join(',')]),q=[[...S,0]];
 for(let head=0;head<q.length;head++){const [x,y,n]=q[head];if(x===G[0]&&y===G[1])return n;
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy,k=X+','+Y;if(X>=0&&X<w&&Y>=0&&Y<h&&!visited.has(k)&&pass[r.profile].includes(grid[Y][X])){visited.add(k);q.push([X,Y,n+1]);}}}
 return null;}
function expected(l,ids){let a=l.grid.map(x=>x.split(''));let cost=0;for(const id of ids){let v=l.actions.find(x=>x.id===id);cost+=v.cost;for(const c of v.changes)a[c.y][c.x]=c.to}
 let steps=l.residents.map(r=>bfs(a,r)),met=steps.map((n,i)=>n!==null&&n<=l.residents[i].maxSteps),success=cost<=l.budget&&met.every((m,i)=>m||!l.residents[i].required);return{steps,met,success,cost};}
assert.equal(L.length,12);assert.equal(new Set(L.map(l=>l.chapter)).size,3);let total=0;
for(const l of L){
 assert.deepEqual(E.validate(l),[],l.id);assert.equal(E.evaluate(l,[]).success,false,l.id+' baseline');
 const sites=l.actions.map(a=>a.site.join(','));assert.equal(new Set(sites).size,sites.length,l.id+' site collision');
 const changed=l.actions.flatMap(a=>a.changes.map(c=>c.x+','+c.y));assert.equal(new Set(changed).size,changed.length,l.id+' conflicting direct edit');
 const solved=E.solve(l);assert(solved,l.id+' has solution');
 let feasible=0;for(let mask=0;mask<(1<<l.actions.length);mask++){const ids=l.actions.filter((_,i)=>mask>>i&1).map(a=>a.id),a=expected(l,ids),b=E.evaluate(l,ids);
 // Engine rejects unaffordable selection, so compare only budget-valid subsets.
 if(a.cost>l.budget)continue;
 total++;assert.deepEqual(b.routes.map(r=>r.steps),a.steps,l.id+' length '+ids);assert.deepEqual(b.routes.map(r=>r.met),a.met,l.id+' met '+ids);assert.equal(b.success,a.success,l.id+' result '+ids);if(a.success)feasible++;}
 assert(feasible,l.id);assert(E.evaluate(l,solved.ids).routes.every(r=>r.met),l.id+' bonus goals feasible');
 console.log(l.id,solved.ids.join('+'),solved.spent+'/'+l.budget,solved.stars+'★',feasible+' feasible subsets');
}
const [school]=L;
assert.equal(school.budget,5);assert.equal(E.evaluate(school,['cross']).success,false);assert.equal(E.evaluate(school,['sidewalk']).success,false);assert.equal(E.evaluate(school,['cross','sidewalk']).success,true);assert.equal(E.canToggle(school,['green','cross'],'sidewalk').ok,false);
const ramp=L.find(l=>l.id==='ramp');assert.notEqual(E.evaluate(ramp,['detour']).routes[0].steps,null);assert(!E.evaluate(ramp,['detour']).success);assert(E.evaluate(ramp,['ramp']).success);
const delivery=L.find(l=>l.id==='delivery');assert(!E.evaluate(delivery,['loading','east']).success);assert(E.evaluate(delivery,['loading','shared']).success);
const bus=L.find(l=>l.id==='bus-priority');assert(E.evaluate(bus,['direct','walkway']).success);assert(E.evaluate(bus,['bypass','walkway']).success);assert(E.solve(bus).spent===4);
console.log('PASS independent BFS on '+total+' budget-legal subsets; chapter, tutorial, tradeoffs, optional goals, no duplicate sites.');
