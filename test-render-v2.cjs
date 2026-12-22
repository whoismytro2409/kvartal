const fs=require('fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas');
let ctx={window:{},console,devicePixelRatio:1,OffscreenCanvas:class {constructor(w,h){return createCanvas(w,h)}}};vm.createContext(ctx);
for(const f of ['levels.js','cities.js','engine.js','render.js','traffic.js'])if(fs.existsSync(f))vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const {KV_LEVELS:L,KVEngine:E,KVRenderer:R,KVTraffic:T}=ctx.window, levels=[...L,...(ctx.window.KV_CITY_LEVELS||[])];
let count=0;
for(const [w,h,dpr] of [[320,450,1],[390,500,3],[960,620,2]])for(let n=0;n<levels.length;n++){
 const l=levels[n],sol=E.solve(l),ev=E.evaluate(l,sol?.ids||[]),c=createCanvas(w,h);c.clientWidth=w;c.clientHeight=h;ctx.devicePixelRatio=dpr;const r=R.create(c),W=l.grid[0].length,H=l.grid.length,styles=['Київ','Львів','Одеса','Дніпро'],p={...l,city:l.city||styles[n%4]},opts={camera:'iso',weather:n%3===0?'clear':n%3===1?'rain':'snow',daytime:n%3===1?'night':'day',time:700,animate:.35,running:true,activeIds:sol?.ids||[],selectedResidentId:l.residents[0]?.id,selectedActionId:l.actions[0]?.id,showRoutes:true,traffic:T?.sample(l,ev,700,'peak')};
 r.draw(p,ev,opts);assert.equal(c.width,w*dpr);assert.equal(c.height,h*dpr);
 const minX=-H*40*.86,maxX=W*40*.86,minY=-42,maxY=(W+H)*40*.55,pad=Math.max(9,Math.min(w,h)*.028),scale=Math.min((w-pad*2)/(maxX-minX),(h-pad*2)/(maxY-minY)),ox=(w-(maxX+minX)*scale)/2,oy=(h-(maxY+minY)*scale)/2;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let h=r.hit(ox+((x+.5)-(y+.5))*40*.86*scale,oy+(x+y+1)*40*.55*scale);assert.equal(h.x,x);assert.equal(h.y,y);}
 assert.equal(r.hit(0,0),null);assert.equal(r.hit(NaN,1),null);count++;
 if(w===390&&n<4)fs.writeFileSync('/tmp/iso-level-'+n+'.png',c.toBuffer('image/png'));
 const first=c.toBuffer('image/png');r.draw(p,ev,{...opts,time:1500,animate:.75});assert.notDeepEqual(c.toBuffer('image/png'),first);
 r.draw(p,ev,{...opts,camera:'top',showActions:false,showRoutes:false,diagnosisTiles:[[1,1]]});
 const topPad=Math.max(9,Math.min(w,h)*.025),s2=Math.min((w-2*topPad)/(W*40),(h-2*topPad)/(H*40)),x2=(w-W*40*s2)/2,y2=(h-H*40*s2)/2;let h2=r.hit(x2+1.5*40*s2,y2+1.5*40*s2);assert.equal(h2.x,1);assert.equal(h2.y,1);
}
console.log('PASS',count,'native Canvas iso/top combinations with actual frame rendering and inverse tile center hit tests.');
