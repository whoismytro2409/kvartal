/* Квартал — детермінований рушій маршрутів. Відстані: кроки сітки, не метри. */
(function(global){
'use strict';
const TILE='#.sxrtgpvbduwq';
const PASS={
 walk:new Set('sxtvu'),
 wheel:new Set('sxvu'),
 bike:new Set('sxvbu'),
 delivery:new Set('rduq'),
 bus:new Set('ruq')
};
const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
const arr=x=>Array.isArray(x)?x:[];
const int=Number.isInteger;
const coordValid=(grid,p)=>Array.isArray(p)&&p.length===2&&int(p[0])&&int(p[1])&&p[1]>=0&&p[1]<grid.length&&p[0]>=0&&p[0]<(grid[p[1]]?.length||0);
function reason(text){return {ok:false,reason:text}}
function prepare(level,activeIds){
 const grid=arr(level?.grid),actions=arr(level?.actions),map=new Map(actions.map(a=>[a.id,a]));
 if(!Array.isArray(activeIds)||activeIds.some(x=>typeof x!=='string')||new Set(activeIds).size!==activeIds.length)return reason('Невірний перелік активних рішень.');
 const chosen=new Set(activeIds);
 for(const id of chosen){const a=map.get(id);if(!a)return reason('Рішення не знайдено.');if(!int(a.cost)||a.cost<0)return reason('Невірна вартість рішення.');for(const req of arr(a.requires)){if(!chosen.has(req))return reason('Спершу реалізуйте: '+(map.get(req)?.label||req)+'.')}}
 const spent=activeIds.reduce((sum,id)=>sum+map.get(id).cost,0);
 if(!Number.isFinite(level.budget)||spent>level.budget)return reason('Недостатньо балів бюджету.');
 // Topological order makes effects deterministic irrespective of toggle sequence.
 const ordered=[],visiting=new Set(),visited=new Set();
 function visit(id){if(visited.has(id))return true;if(visiting.has(id)||!map.has(id))return false;visiting.add(id);for(const req of arr(map.get(id).requires))if(!visit(req))return false;visiting.delete(id);visited.add(id);ordered.push(map.get(id));return true}
 for(const a of actions)if(chosen.has(a.id)&&!visit(a.id))return reason('Циклічна залежність рішень.');
 const ancestorCache=new Map();
 function ancestors(id){if(ancestorCache.has(id))return ancestorCache.get(id);const found=new Set();for(const req of arr(map.get(id).requires)){found.add(req);for(const prev of ancestors(req))found.add(prev)}ancestorCache.set(id,found);return found}
 const owners=new Map(),copies=grid.map(row=>typeof row==='string'?row.split(''):[]);
 for(const a of ordered){
   const seen=new Set();
   for(const c of arr(a.changes)){
     if(!c||!coordValid(grid,[c.x,c.y])||typeof c.to!=='string'||c.to.length!==1||!TILE.includes(c.to))return reason('Невірна зміна клітинки.');
     const key=c.x+','+c.y,previous=owners.get(key);
     if(seen.has(key))return reason('Рішення двічі змінює ту саму клітинку.');
     if(previous&&!ancestors(a.id).has(previous))return reason('Конфлікт з рішенням «'+(map.get(previous)?.label||previous)+'».');
     seen.add(key);owners.set(key,a.id);copies[c.y][c.x]=c.to;
   }
 }
 return {ok:true,spent,grid:copies.map(row=>row.join(''))};
}
function shortest(grid,resident){
 const pass=Object.hasOwn(PASS,resident.profile)?PASS[resident.profile]:null,start=resident.start,goal=resident.goal;
 const fail=()=>({path:[],steps:null,reachable:false,met:false});
 if(!pass||!coordValid(grid,start)||!coordValid(grid,goal)||!pass.has(grid[start[1]][start[0]])||!pass.has(grid[goal[1]][goal[0]]))return fail();
 const w=grid[0].length,h=grid.length,n=w*h;
 const st=start[1]*w+start[0],end=goal[1]*w+goal[0],parent=new Int32Array(n).fill(-1),queue=new Int32Array(n);
 let head=0,tail=1;queue[0]=st;parent[st]=st;
 while(head<tail){
   const idx=queue[head++];if(idx===end)break;
   const x=idx%w,y=Math.floor(idx/w);
   for(const [dx,dy] of dirs){const nx=x+dx,ny=y+dy;if(nx<0||nx>=w||ny<0||ny>=h||!pass.has(grid[ny]?.[nx]))continue;
     const next=ny*w+nx;if(parent[next]>=0)continue;parent[next]=idx;queue[tail++]=next;
   }
 }
 if(parent[end]<0)return fail();
 const path=[];let p=end;
 while(p!==st){path.push([p%w,Math.floor(p/w)]);p=parent[p]}
 path.push([start[0],start[1]]);path.reverse();
 const steps=path.length-1;
 return {path,steps,reachable:true,met:Number.isFinite(resident.maxSteps)&&steps<=resident.maxSteps};
}
// Gold is the least legal action cost that meets every route goal. Separate
// enumeration uses only prepare() and shortest(), never evaluate()/solve().
const goldCache=new WeakMap();
function minimumAllGoals(level){
 if(!level||typeof level!=='object'||!Array.isArray(level.actions)||level.actions.length>18)return null;
 const fingerprint=JSON.stringify([level.budget,level.grid,level.residents,level.actions]);
 const cached=goldCache.get(level);if(cached?.fingerprint===fingerprint)return cached.cost;
 let best=Infinity;const ids=[],actions=level.actions,residents=arr(level.residents);
 if(!residents.length)return null;
 function search(i,cost){
   if(cost>level.budget||cost>=best)return;
   if(i===actions.length){
     const p=prepare(level,ids);
     if(p.ok&&residents.every(r=>shortest(p.grid,r).met))best=cost;
     return;
   }
   search(i+1,cost);
   ids.push(actions[i].id);search(i+1,cost+actions[i].cost);ids.pop();
 }
 search(0,0);
 const cost=Number.isFinite(best)?best:null;goldCache.set(level,{fingerprint,cost});return cost;
}
function evaluate(level,activeIds=[]){
 const prep=prepare(level,activeIds),grid=prep.ok?prep.grid:arr(level?.grid).slice();
 const byId=new Map(arr(level?.actions).map(a=>[a.id,a]));
 const spent=prep.ok?prep.spent:[...new Set(arr(activeIds))].reduce((sum,id)=>sum+(Number.isFinite(byId.get(id)?.cost)?byId.get(id).cost:0),0);
 const routes=arr(level?.residents).map(r=>({id:r.id,profile:r.profile,required:r.required!==false,...shortest(grid,r)}));
 const requiredTotal=routes.filter(r=>r.required).length,requiredMet=routes.filter(r=>r.required&&r.met).length;
 const bonusTotal=routes.length-requiredTotal,bonusMet=routes.filter(r=>!r.required&&r.met).length;
 const remaining=(Number.isFinite(level?.budget)?level.budget:0)-spent;
 const success=prep.ok&&requiredTotal>0&&requiredMet===requiredTotal&&remaining>=0;
 const goldCost=minimumAllGoals(level);
 let stars=0;
 if(success){stars=1;if(bonusMet===bonusTotal){stars=2;if(goldCost!==null&&spent===goldCost)stars=3}}
 return {grid,spent,remaining,success,stars,goldCost,routes,requiredMet,requiredTotal,bonusMet,bonusTotal,...(prep.ok?{}:{invalidReason:prep.reason})};
}
function canToggle(level,activeIds,actionId){
 const original=arr(activeIds).slice(),a=arr(level?.actions).find(a=>a.id===actionId);
 if(!a)return {...reason('Рішення не знайдено.'),activeIds:original};
 const remove=original.includes(actionId);
 const next=remove?original.filter(id=>id!==actionId):[...original,actionId];
 if(remove){
    const dep=arr(level.actions).find(a=>next.includes(a.id)&&arr(a.requires).includes(actionId));
    if(dep)return {...reason('Спершу скасуйте «'+dep.label+'».'),activeIds:original};
 }
 const r=prepare(level,next);
 if(!r.ok)return {...r,activeIds:original};
 return {ok:true,reason:'',activeIds:next};
}
function solve(level){
 if(validate(level).length)return null;
 const actions=level.actions,n=actions.length;
 // Urban levels are deliberately small (<19 actions). Enumerate all subsets and
 // reject infeasible combinations. Prioritize stars, then the lowest legal cost.
 let best=null,ids=[];
 function visit(i,cost){
   if(cost>level.budget)return;
   if(best?.stars===3&&cost>best.spent)return; // nonnegative action costs
   if(i===n){
     const r=evaluate(level,ids);
     if(r.success&&(!best||r.stars>best.stars||r.stars===best.stars&&r.spent<best.spent))best={ids:ids.slice(),spent:r.spent,stars:r.stars};
     return;
   }
   visit(i+1,cost);
   ids.push(actions[i].id);visit(i+1,cost+actions[i].cost);ids.pop();
 }
 visit(0,0);return best;
}
function validate(level){
 const e=[];if(!level||typeof level!=='object')return ['Рівень не є об’єктом.'];
 if(typeof level.id!=='string'||!level.id.trim())e.push('Відсутній ID рівня.');
 const grid=level.grid;
 if(!Array.isArray(grid)||!grid.length||grid.length>80||typeof grid[0]!=='string'||!grid[0].length||grid[0].length>80||grid.some(row=>typeof row!=='string'||row.length!==grid[0].length||[...row].some(t=>!TILE.includes(t))))e.push('Невірна прямокутна сітка або невідомий тип клітинки.');
 const g=arr(grid);
 if(!int(level.budget)||level.budget<0)e.push('Невірний бюджет.');
 const residents=arr(level.residents),actions=arr(level.actions),residentIds=new Set(),actionIds=new Set(),siteKeys=new Set();
 if(!Array.isArray(level.residents)||!residents.length||!residents.some(r=>r&&r.required!==false))e.push('Потрібен принаймні один обов’язковий мешканець.');
 if(!Array.isArray(level.actions)||actions.length>18)e.push('Потрібен масив до 18 рішень.');
 for(const r of residents){
   if(!r||typeof r!=='object'){e.push('Невірний мешканець.');continue}
   if(typeof r.id!=='string'||!r.id||residentIds.has(r.id))e.push('Повторний або невірний ID мешканця: '+r.id);residentIds.add(r.id);
   if(!Object.hasOwn(PASS,r.profile))e.push('Невірний профіль мешканця «'+r.id+'».');
   if(!coordValid(g,r.start)||!coordValid(g,r.goal))e.push('Координати мешканця поза сіткою «'+r.id+'».');
   if(!int(r.maxSteps)||r.maxSteps<0)e.push('Невірний ліміт кроків «'+r.id+'».');
   if(r.required!==undefined&&typeof r.required!=='boolean')e.push('Невірна обов’язковість «'+r.id+'».');
 }
 for(const a of actions){
   if(!a||typeof a!=='object'){e.push('Невірне рішення.');continue}
   if(typeof a.id!=='string'||!a.id||actionIds.has(a.id))e.push('Повторний або невірний ID рішення: '+a.id);actionIds.add(a.id);
   if(typeof a.label!=='string'||!a.label.trim())e.push('Відсутня назва рішення «'+a.id+'».');
   if(!int(a.cost)||a.cost<0)e.push('Невірна вартість «'+a.id+'».');
   if(!coordValid(g,a.site))e.push('Маркер поза сіткою «'+a.id+'».');
   else {const key=a.site.join(',');if(siteKeys.has(key))e.push('Рішення мають однакові маркери '+key+'.');siteKeys.add(key)}
   if(a.requires!==undefined&&(!Array.isArray(a.requires)||a.requires.some(id=>typeof id!=='string')||new Set(a.requires).size!==a.requires.length))e.push('Невірні залежності «'+a.id+'».');
   if(!Array.isArray(a.changes)||!a.changes.length)e.push('Рішення не змінює клітинок «'+a.id+'».');
   const changed=new Set();
   for(const c of arr(a.changes)){if(!c||!coordValid(g,[c.x,c.y])||typeof c.to!=='string'||c.to.length!==1||!TILE.includes(c.to)){e.push('Невірна зміна клітинки «'+a.id+'».');continue}const key=c.x+','+c.y;if(changed.has(key))e.push('Повторна зміна клітинки «'+a.id+'».');changed.add(key)}
 }
 const map=new Map(actions.filter(a=>a&&typeof a==='object').map(a=>[a.id,a]));
 const visiting=new Set(),visited=new Set();
 function check(id){if(visited.has(id))return;if(visiting.has(id)){e.push('Циклічна залежність «'+id+'».');return}const a=map.get(id);if(!a){e.push('Невідома залежність «'+id+'».');return}visiting.add(id);for(const req of arr(a.requires))check(req);visiting.delete(id);visited.add(id)}
 for(const a of map.values())check(a.id);
 if(level.goldCost!==undefined){if(!int(level.goldCost)||level.goldCost<0||level.goldCost>level.budget)e.push('Невірна золота ціль.');else if(!e.length&&minimumAllGoals(level)!==level.goldCost)e.push('Золота ціль не відповідає оптимальній вартості.');}
 return [...new Set(e)];
}
global.KVEngine={evaluate,canToggle,solve,validate};
})(typeof window==='undefined'?globalThis:window);
