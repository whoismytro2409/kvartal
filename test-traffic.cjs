const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx={window:{}};vm.createContext(ctx);for(const f of ['levels.js','engine.js','traffic.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
const {KV_LEVELS:L,KVTraffic:T,KVEngine:E}=ctx.window,plain=x=>JSON.parse(JSON.stringify(x));
const road={car:'ru',bus:'ruq',delivery:'rduq'};
let sampleChecks=0;
function isCross(grid,x,y,type){
 for(const [dx,dy] of [[1,0],[0,1]]){
  const both=[1,-1].every(sign=>{let a=x+dx*sign,b=y+dy*sign;while(grid[b]?.[a]==='x'){a+=dx*sign;b+=dy*sign}return !!grid[b]?.[a]&&road[type].includes(grid[b][a])});
  if(both)return true
 }
 return false
}
function checkSample(level,ev,period,t){
 const s=T.sample(level,ev,t,period),grid=ev.grid;
 for(const v of s.vehicles){
  assert(Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.angle));assert(road[v.type]);
  // The interpolation travels only along one orthogonal edge at a time.
  assert(Math.abs(v.x-Math.round(v.x))<1e-8||Math.abs(v.y-Math.round(v.y))<1e-8);
  for(const [x,y] of [[Math.floor(v.x),Math.floor(v.y)],[Math.ceil(v.x),Math.ceil(v.y)]]){
   const t=grid[y]?.[x];assert(t&& (road[v.type].includes(t)||t==='x'&&isCross(grid,x,y,v.type)),level.id+' '+v.type+' driving on '+t+' at '+x+','+y)
  }
  sampleChecks++
 }
 for(const sig of s.signals){assert.equal(ev.grid[sig.y][sig.x],'x');assert.equal(sig.vehicleGreen,sig.green);assert.notEqual(sig.vehicleGreen,sig.pedGreen)}
}
for(const l of L){
 const original=JSON.stringify(l),before=E.evaluate(l,[]),after=E.evaluate(l,E.solve(l).ids);
 for(const period of ['peak','offpeak']){
  const b=T.analyze(l,before,period),a=T.analyze(l,after,period);
  assert.equal(a.demand,b.demand,l.id+' equal vehicle demand');assert.equal(a.pedestrianDemand,b.pedestrianDemand,l.id+' equal pedestrian demand');
  assert.equal(a.vehicles+a.unserved+a.queued,a.demand);assert.equal(b.vehicles+b.unserved+b.queued,b.demand);
  for(const x of [b,a]){assert(x.delay>=0&&x.conflicts>=0&&x.vehicles>=x.busTrips&&x.vehicles>=x.deliveryTrips&&x.conflicts>=x.uncontrolledConflicts);assert(x.pedestrianTrips+x.pedestrianUnserved<=x.pedestrianDemand)}
  assert.deepEqual(plain(a),plain(T.analyze(l,after,period)));assert.deepEqual(plain(b),plain(T.analyze(l,before,period)));
  for(let t=0;t<60000;t+=337){checkSample(l,before,period,t);checkSample(l,after,period,t)}
 }
 const peak=T.analyze(l,after,'peak'),off=T.analyze(l,after,'offpeak');
 assert(peak.demand>=off.demand&&peak.pedestrianDemand>=off.pedestrianDemand);if(off.demand)assert(peak.demand>off.demand);
 assert.equal(JSON.stringify(l),original);
}
for(const [id,metric] of [['school','pedestrianTrips'],['ramp','pedestrianTrips'],['delivery','deliveryTrips'],['bus-priority','busTrips'],['station','busTrips']]){
 const l=L.find(l=>l.id===id),b=T.analyze(l,E.evaluate(l,[])),a=T.analyze(l,E.evaluate(l,E.solve(l).ids));assert(a[metric]>b[metric],id+' '+metric);
 console.log(id+': '+metric+' '+b[metric]+' → '+a[metric]+', demand '+b.demand+' fixed');
}
const school=L.find(l=>l.id==='school'),ev=E.evaluate(school,E.solve(school).ids);
const a=T.sample(school,ev,0),b=T.sample(school,ev,60000);assert.deepEqual(plain(a.vehicles),plain(b.vehicles));assert.deepEqual(plain(a.signals),plain(b.signals));
let greens=new Set();for(let t=0;t<6000;t+=250)for(const s of T.sample(school,ev,t).signals)greens.add(s.green);assert.equal(greens.size,2);
let m=T.analyze(school,ev);m.demand=-5;assert(T.analyze(school,ev).demand>=0);
const s=T.sample(school,ev,5111);if(s.vehicles.length){let x=s.vehicles[0].x;s.vehicles[0].x=-10;assert.equal(T.sample(school,ev,5111).vehicles[0].x,x)}
const original={id:'test',grid:['rxxr','....','sxxs','....','qqqq'],residents:[],landmarks:[{type:'stop'}]};
const e={grid:original.grid,routes:[]};assert(T.analyze(original,e).signals===2); // sidewalk x has no road continuity
for(let t=0;t<60000;t+=250){let sample=T.sample(original,e,t);assert(sample.vehicles.every(v=>Math.round(v.y)!==2));}
console.log('PASS: 12 levels × before/after × 2 periods, deterministic fixed demand, improvements, '+sampleChecks+' vehicle frame positions on valid roads, cycle signals, no sidewalk driving, immutable outputs');
