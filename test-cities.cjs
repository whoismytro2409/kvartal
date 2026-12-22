'use strict';
const assert=require('node:assert/strict');global.window={};require('./levels.js');const legacy=window.KV_LEVELS.map(l=>l.id);require('./cities.js');require('./engine.js');
const levels=window.KV_LEVELS,E=window.KVEngine,pass={walk:'sxtvu',wheel:'sxvu',bike:'sxvbu',delivery:'rduq',bus:'ruq'};
assert.equal(levels.length,48);assert.deepEqual(levels.slice(0,12).map(l=>l.id),legacy);
assert.equal(new Set(levels.map(l=>l.id)).size,48);
const added=levels.slice(12);assert.equal(new Set(added.map(l=>l.grid.join('/'))).size,36);
for(const city of ['Київ','Львів','Одеса','Дніпро'])assert.equal(added.filter(l=>l.city===city).length,9);
function independentPath(g,r){const a=r.start,b=r.goal,p=pass[r.profile];if(!p.includes(g[a[1]][a[0]])||!p.includes(g[b[1]][b[0]]))return null;const queue=[[...a,0]],seen=new Set([a.join(',')]);for(let n=0;n<queue.length;n++){const[x,y,d]=queue[n];if(x===b[0]&&y===b[1])return d;for(const[dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy,k=X+','+Y;if(g[Y]?.[X]!==undefined&&p.includes(g[Y][X])&&!seen.has(k)){seen.add(k);queue.push([X,Y,d+1]);}}}return null;}
let total=0;for(const l of added){
 assert.deepEqual(E.validate(l),[],l.id);assert(!E.evaluate(l,[]).success,l.id+' initial');
 const solution=E.solve(l);assert(solution&&solution.stars===3,l.id+' optimal');
 let min=Infinity,feasible=0;for(let mask=0;mask<2**l.actions.length;mask++){
 const actions=l.actions.filter((_,i)=>mask>>i&1),cost=actions.reduce((n,a)=>n+a.cost,0);if(cost>l.budget)continue;
 const g=l.grid.map(r=>[...r]);for(const a of actions)for(const c of a.changes)g[c.y][c.x]=c.to;
 const expect=l.residents.map(r=>independentPath(g,r)),met=expect.map((n,i)=>n!==null&&n<=l.residents[i].maxSteps);
 const result=E.evaluate(l,actions.map(a=>a.id));assert.deepEqual(result.routes.map(r=>r.steps),expect,l.id+' route');assert.deepEqual(result.routes.map(r=>r.met),met,l.id+' route goal');
 if(met.every((m,i)=>m||l.residents[i].required===false))feasible++;if(met.every(Boolean))min=Math.min(min,cost);
 total++;
 }
 assert(feasible>0);assert.equal(solution.spent,min,l.id+' optimum');console.log(l.id,solution.spent+'/'+l.budget,solution.stars+'★',feasible+' solutions');
}
console.log('PASS 36 unique layouts; 9 per city; '+total+' independent budget-valid subset checks; 48 campaign levels.');
