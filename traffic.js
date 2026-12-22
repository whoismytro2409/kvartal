/* Квартал — discrete, deterministic demonstration traffic model.
 * 60 model seconds, 0.25 s ticks, grid-tile distances. Not a traffic-engineering forecast.
 * Separate from puzzle accessibility/score: vehicle crossing continuity treats zebra x
 * as a road segment ONLY on an axis with permitted road tiles beyond both ends. */
(function(global){
'use strict';
const STEP=.25,TICKS=240,DURATION=TICKS*STEP,DIRS=[[1,0],[0,1],[-1,0],[0,-1]];
const ROAD={car:new Set('ru'),bus:new Set('ruq'),delivery:new Set('rduq')};
const colors={car:'#5186b1',bus:'#df9945',delivery:'#f2e8d8'};
const cache=new WeakMap();
const hash=(x,y)=>((x*73856093)^(y*19349663))>>>0;
const tile=(grid,x,y)=>grid[y]?.[x]||'';
const key=(x,y)=>x+','+y;
const axis=(dx,dy)=>dy?1:0;
const heading=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
const normPeriod=p=>p==='offpeak'?'offpeak':'peak';
function crossAxis(grid,x,y,type,ax){
 if(tile(grid,x,y)!=='x')return false;
 const [dx,dy]=DIRS[ax];
 for(const sign of [1,-1]){let nx=x+dx*sign,ny=y+dy*sign;while(tile(grid,nx,ny)==='x'){nx+=dx*sign;ny+=dy*sign}
  if(!ROAD[type].has(tile(grid,nx,ny)))return false}
 return true;
}
function validCell(grid,x,y,type){return ROAD[type].has(tile(grid,x,y))||crossAxis(grid,x,y,type,0)||crossAxis(grid,x,y,type,1)}
function edge(grid,a,b,type){
 const [x,y]=a,[nx,ny]=b,dx=nx-x,dy=ny-y;if(Math.abs(dx)+Math.abs(dy)!==1)return false;
 const ax=axis(dx,dy);
 return (ROAD[type].has(tile(grid,x,y))||crossAxis(grid,x,y,type,ax))&&(ROAD[type].has(tile(grid,nx,ny))||crossAxis(grid,nx,ny,type,ax))
}
function shortest(grid,a,b,type){
 if(!validCell(grid,a[0],a[1],type)||!validCell(grid,b[0],b[1],type))return [];
 const q=[a],parents=new Map([[key(...a),null]]),end=key(...b);
 for(let i=0;i<q.length;i++){
  const p=q[i];if(key(...p)===end)break;
  for(const d of DIRS){const n=[p[0]+d[0],p[1]+d[1]],k=key(...n);if(!parents.has(k)&&edge(grid,p,n,type)){parents.set(k,p);q.push(n)}}
 }
 if(!parents.has(end))return [];
 const path=[];for(let p=b;p;p=parents.get(key(...p)))path.push(p);return path.reverse();
}
function components(grid,type){
 const out=[],seen=new Set();
 for(let y=0;y<grid.length;y++)for(let x=0;x<grid[y].length;x++){
  if(!validCell(grid,x,y,type)||seen.has(key(x,y)))continue;
  const comp=[[x,y]];seen.add(key(x,y));
  for(let i=0;i<comp.length;i++)for(const d of DIRS){const a=comp[i],b=[a[0]+d[0],a[1]+d[1]],k=key(...b);if(!seen.has(k)&&edge(grid,a,b,type)){seen.add(k);comp.push(b)}}
  if(comp.length>1)out.push(comp);
 }
 return out;
}
function backgroundPaths(grid,type){
 const width=grid[0]?.length||0,height=grid.length;
 return components(grid,type).map(comp=>{
  const boundary=comp.filter(([x,y])=>x===0||x===width-1||y===0||y===height-1);
  const candidates=(boundary.length>1?boundary:comp).slice().sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
  // Fixed orientation for background traffic; one dominant OD per component.
  const start=candidates[0];let best=[];
  for(const end of candidates){const p=shortest(grid,start,end,type);if(p.length>best.length)best=p}
  if(best.length<2)for(const end of comp){const p=shortest(grid,start,end,type);if(p.length>best.length)best=p}
  return best;
 }).filter(p=>p.length>1)
}
function sources(level,ev,grid){
 // Demand endpoints come from the original level, not the evolving design.
 // The same requested trips are attempted before/after each intervention.
 const original=level.grid||grid,res=level.residents||[],out={car:[],bus:[],delivery:[]};
 for(const type of ['car','bus','delivery']){
   const commuters=res.filter(r=>r.profile===type);
   const landmarks=level.landmarks||[],enabled=type==='car'||commuters.length||original.some(r=>r.includes(type==='bus'?'q':'d'))||landmarks.some(l=>type==='bus'?['stop','station'].includes(l.type):l.type==='market');
   if(!enabled)continue;
   const od=commuters.length?commuters.map(r=>[r.start,r.goal]):backgroundPaths(original,type).map(p=>[p[0],p.at(-1)]);
   out[type]=od.map(([start,end])=>shortest(grid,start,end,type));
 }
 return out
}
function simulation(level,ev,period){
 const grid=ev.grid||level.grid||[],peak=period==='peak',paths=sources(level,ev,grid);
 const events=[],pedEvents=[],signalCells=[];
 for(let y=0;y<grid.length;y++)for(let x=0;x<grid[y].length;x++)if(tile(grid,x,y)==='x'&&Object.keys(ROAD).some(type=>crossAxis(grid,x,y,type,0)||crossAxis(grid,x,y,type,1)))signalCells.push({x,y,offset:hash(x,y)%24,priority:DIRS.some(d=>tile(grid,x+d[0],y+d[1])==='q')});
 const signalBy=new Map(signalCells.map(s=>[key(s.x,s.y),s]));
 const periodTicks={car:peak?9:22,bus:peak?32:52,delivery:peak?38:68};
 for(const type of ['car','bus','delivery']){
   if(!paths[type].length)continue;
   const index=['car','bus','delivery'].indexOf(type),interval=periodTicks[type];
   // Scale requests by number of independent connections, within a bounded model.
   const count=Math.min(4,paths[type].length);
   for(let tick=2+index*3,n=0;tick<TICKS;tick+=Math.max(5,Math.round(interval/count)),n++){
     const path=paths[type][n%paths[type].length];
     events.push({id:type+'-'+n,type,path,tick});
   }
 }
 const walkRoutes=(level.residents||[]).filter(r=>['walk','wheel','bike'].includes(r.profile)).map(r=>{const e=(ev.routes||[]).find(x=>x.id===r.id);return {id:r.id,profile:r.profile,path:e?.reachable&&e.path?.length?e.path:[]}});
 for(const [i,r] of walkRoutes.entries()){
   const interval=peak?28:56;
   for(let tick=1+i*3,n=0;tick<TICKS;tick+=interval,n++)pedEvents.push({id:r.id+'-'+n,profile:r.profile,path:r.path,tick})
 }
 events.sort((a,b)=>a.tick-b.tick||a.id.localeCompare(b.id));
 pedEvents.sort((a,b)=>a.tick-b.tick);
 const vehicles=[],pending=[],pedestrians=[],frames=[],signalsFrames=[];
 let entered=0,completed=0,unserved=0,busTrips=0,deliveryTrips=0,pedestrianTrips=0,pedestrianUnserved=0,bikeTrips=0,waitTicks=0,pedWait=0,conflicts=0,uncontrolledConflicts=0,priorityPasses=0,maxQueue=0,ei=0,pi=0;
 const vehWait=()=>{waitTicks++};
 function vehicleHeading(v){return heading(v.path[v.pos],v.path[Math.min(v.pos+1,v.path.length-1)])}
 function directionVector(v,pos){const from=pos>0?v.path[pos-1]:v.path[0],to=pos>0?v.path[pos]:v.path[1];return [to[0]-from[0],to[1]-from[1]]}
 function axisAt(v,pos){const [dx,dy]=directionVector(v,pos);return axis(dx,dy)}
 function directionAt(v,pos){const [dx,dy]=directionVector(v,pos);return Math.sign(dx||dy)}
 // Same-direction occupancy and perpendicular movements conflict; opposite directions
 // can coexist on a two-way road cell. This avoids artificial head-on gridlocks.
 function occupied(v,pos){
   const [x,y]=v.path[pos],ax=axisAt(v,pos),dir=directionAt(v,pos);
   return vehicles.some(o=>o!==v&&o.path[o.pos][0]===x&&o.path[o.pos][1]===y&&(axisAt(o,o.pos)!==ax||directionAt(o,o.pos)===dir))
 }
 for(let tick=0;tick<TICKS;tick++){
  while(ei<events.length&&events[ei].tick===tick){const event=events[ei++];if(event.path.length<2){unserved++;continue}pending.push({...event,pos:0,ready:tick,encounter:null,wait:0})}
  while(pi<pedEvents.length&&pedEvents[pi].tick===tick){const event=pedEvents[pi++];if(!event.path.length){pedestrianUnserved++;continue}pedestrians.push({...event,pos:0,ready:tick})}
  const signalStates=signalCells.map(s=>{const phase=(tick+s.offset)%24;return {x:s.x,y:s.y,green:phase<16,vehicleGreen:phase<16,pedGreen:phase>=16,priority:false}});
  const states=new Map(signalStates.map(s=>[key(s.x,s.y),s]));
  const pedestriansHere=new Set(pedestrians.map(p=>key(...p.path[p.pos])));
  // Bus priority can extend vehicle green through first two red ticks only if
  // no pedestrian occupies or is waiting to enter the crossing.
  for(const v of vehicles)if(v.type==='bus'&&v.ready<=tick&&v.pos+1<v.path.length){
    const dest=v.path[v.pos+1],k=key(...dest),s=signalBy.get(k),state=states.get(k);
    const phase=s?(tick+s.offset)%24:0;
    if(s?.priority&&state&&!state.green&&phase<18&&!pedestriansHere.has(k)&&!pedestrians.some(p=>p.pos+1<p.path.length&&key(...p.path[p.pos+1])===k)){
      state.green=state.vehicleGreen=true;state.pedGreen=false;state.priority=true;
    }
  }
  for(let i=pedestrians.length-1;i>=0;i--){
    const p=pedestrians[i];
    if(p.pos===p.path.length-1){pedestrianTrips++;if(p.profile==='bike')bikeTrips++;pedestrians.splice(i,1);continue}
    if(p.ready>tick)continue;
    const nxt=p.path[p.pos+1],sig=states.get(key(...nxt));
    if(sig?.vehicleGreen){pedWait++;continue}
    // Grid shared street / zebra: pedestrians have priority but don't enter an
    // already occupied traffic cell this tick.
    if(['u','x'].includes(tile(grid,...nxt))&&vehicles.some(v=>key(...v.path[v.pos])===key(...nxt))){pedWait++;continue}
    p.pos++;p.ready=tick+(p.profile==='wheel'?4:p.profile==='bike'?2:3)
  }
  const pedOccupied=new Set(pedestrians.map(p=>key(...p.path[p.pos])));
  for(let i=0;i<pending.length;){
    const v=pending[i];
    if(occupied(v,0)){v.wait++;vehWait();i++;continue}
    pending.splice(i,1);vehicles.push(v);entered++;v.ready=tick+1
  }
  // Resolve trips already at their destination, then move ready vehicles.
  for(let i=vehicles.length-1;i>=0;i--){const v=vehicles[i];if(v.pos===v.path.length-1){completed++;if(v.type==='bus')busTrips++;if(v.type==='delivery')deliveryTrips++;vehicles.splice(i,1)}}
  const ordered=vehicles.slice().sort((a,b)=>(b.type==='bus'&&tile(grid,...b.path[b.pos])==='q'?1:0)-(a.type==='bus'&&tile(grid,...a.path[a.pos])==='q'?1:0)||b.wait-a.wait||a.tick-b.tick||a.id.localeCompare(b.id));
  for(const v of ordered){
    if(v.ready>tick)continue;const nxt=v.path[v.pos+1],k=key(...nxt),t=tile(grid,...nxt),sig=states.get(k);
    const hasPed=['u','x'].includes(t)&&pedOccupied.has(k);
    if(hasPed&&v.encounter!==k){conflicts++;if(!sig)uncontrolledConflicts++;v.encounter=k}
    if(hasPed||sig&&!sig.vehicleGreen||occupied(v,v.pos+1)){v.wait++;vehWait();continue}
    if(v.type==='bus'&&sig?.priority)priorityPasses++;
    v.pos++;v.encounter=null;
    v.ready=tick+(v.type==='bus'?(t==='q'?2:4):v.type==='delivery'?4:t==='u'?4:3)
  }
  maxQueue=Math.max(maxQueue,pending.length+vehicles.filter(v=>v.wait>0&&v.ready<=tick).length);
  frames.push(vehicles.map(v=>{const [x,y]=v.path[v.pos],angle=vehicleHeading(v);return {id:v.id,x,y,angle,heading:angle,profile:v.type,type:v.type,color:colors[v.type]}}));
  signalsFrames.push(signalStates);
 }
 const demand=events.length,pedestrianDemand=pedEvents.length;
 const metrics={period,modelSeconds:DURATION,demand,vehicles:completed,vehicleTrips:completed,entered,queued:demand-completed-unserved,unfinished:demand-completed,unserved,busTrips,deliveryTrips,
  pedestrianTrips,bikeTrips,pedestrianDemand,pedestrianUnserved,delay:demand-unserved>0?Math.round(waitTicks*STEP/(demand-unserved)*10)/10:0,
  pedestrianDelay:pedestrianDemand-pedestrianUnserved>0?Math.round(pedWait*STEP/(pedestrianDemand-pedestrianUnserved)*10)/10:0,conflicts,uncontrolledConflicts,priorityPasses,maxQueue,
  crossings:signalCells.length,signals:signalCells.length,geometryRoutes:Object.values(paths).reduce((n,p)=>n+p.length,0)};
 return {metrics,frames,signalsFrames}
}
function get(level,ev,period){
 period=normPeriod(period);if(!ev)ev={grid:level.grid,routes:[]};
 const signature=JSON.stringify([period,ev.grid,ev.routes?.map(r=>[r.id,r.profile,r.reachable,r.path]),level.landmarks,level.residents?.map(r=>r.profile)]);
 let map=cache.get(level);if(!map){map=new Map();cache.set(level,map)}
 if(map.has(signature)){const v=map.get(signature);map.delete(signature);map.set(signature,v);return v}
 const result=simulation(level,ev,period);map.set(signature,result);if(map.size>12)map.delete(map.keys().next().value);return result
}
function analyze(level,ev,period='peak'){return {...get(level,ev,period).metrics}}
function sample(level,ev,time=0,period='peak'){
 const r=get(level,ev,period),fraction=((Number.isFinite(time)?time:0)%60000+60000)%60000/250,index=Math.min(TICKS-1,Math.floor(fraction)),f=fraction-index;
 const frame=r.frames[index],next=r.frames[index+1]||frame,nextBy=new Map(next.map(v=>[v.id,v]));
 const vehicles=frame.map(v=>{const n=nextBy.get(v.id);if(!n)return {...v};const dx=n.x-v.x,dy=n.y-v.y;if(Math.abs(dx)+Math.abs(dy)!==1)return {...v};const angle=Math.atan2(dy,dx);return {...v,x:v.x+dx*f,y:v.y+dy*f,angle,heading:angle}});
 return {period:normPeriod(period),vehicles,signals:r.signalsFrames[index].map(s=>({...s})),time:time};
}
global.KVTraffic={analyze,sample};
})(typeof window==='undefined'?globalThis:window);
