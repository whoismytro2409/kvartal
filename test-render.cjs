/* Mock Canvas geometry regression; actual artwork/interaction is validated in a browser separately. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const window={},ctx={window,console,devicePixelRatio:1};const fakeContext=()=>new Proxy({}, {get:(t,k)=>k in t?t[k]:(k==='measureText'?v=>({width:String(v).length*6}):/Gradient/.test(String(k))?()=>({addColorStop(){}}):()=>{}),set:(t,k,v)=>(t[k]=v,true)});
for(const f of ['engine.js','levels.js','render.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
const L=window.KV_LEVELS,E=window.KVEngine,R=window.KVRenderer;
let tested=0;
for(const level of L)for(const [width,height] of [[290,320],[360,420],[390,330],[800,540],[960,620]])for(const dpr of [1,2,3]){
 ctx.devicePixelRatio=dpr;const c=fakeContext(),canvas={clientWidth:width,clientHeight:height,getBoundingClientRect:()=>({width,height}),getContext:()=>c};
 const r=R.create(canvas);assert.equal(r.hit(3,3),null);
 let sol=E.solve(level),ev=E.evaluate(level,sol.ids);r.draw(level,ev,{activeIds:sol.ids,selectedResidentId:level.residents[0].id,selectedActionId:level.actions[0].id,showRoutes:true,running:true,time:1.2,animate:1});
 assert.equal(canvas.width,width*dpr);assert.equal(canvas.height,height*dpr);
 const H=level.grid.length,W=level.grid[0].length,pad=Math.max(9,Math.min(width,height)*.025),scale=Math.max(.05,Math.min((width-pad*2)/W,(height-pad*2)/H)),ox=(width-W*scale)/2,oy=(height-H*scale)/2;
 for(let x=0;x<W;x++)for(let y=0;y<H;y++){let h=r.hit(ox+(x+.5)*scale,oy+(y+.5)*scale);assert.equal(h.x,x);assert.equal(h.y,y);}
 assert.equal(r.hit(ox-1,oy),null);assert.equal(r.hit(ox+W*scale+1,oy+1),null);assert.equal(r.hit(NaN,1),null);tested++;
}
console.log('PASS: '+tested+' renderer combinations, 5 CSS viewport sizes × DPR1/2/3 ×12 levels, all tile-center hits, invalid margins, backing resolution and animated draw.');
