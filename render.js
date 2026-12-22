(() => {
'use strict';
const PALETTES=[
 {name:'old',paper:'#d7e0cb',grass:'#8daa75',grass2:'#a6b989',tree:'#537e5c',tree2:'#759f67',road:'#68736f',road2:'#747e79',walk:'#c9c7b6',walk2:'#dcd8c7',curb:'#ebe4ce',roof:['#a96d52','#c28c65','#867a64','#9b8d79','#af8b6e'],face:'#ae9680',sky:'#e3e9db',water:'#82b4c3'},
 {name:'modern',paper:'#d8e3e2',grass:'#a1b798',grass2:'#b9c9a7',tree:'#527f73',tree2:'#6ca392',road:'#687578',road2:'#738084',walk:'#c8d3cd',walk2:'#dee1dc',curb:'#edf1e8',roof:['#7a99aa','#89a7af','#adb4af','#9e9c90','#c6a48d'],face:'#9ba8a1',sky:'#edf4ef',water:'#80b7cc'},
 {name:'market',paper:'#ede1cb',grass:'#b0b17c',grass2:'#c1c292',tree:'#638658',tree2:'#83a367',road:'#79766c',road2:'#827e73',walk:'#d7c5ab',walk2:'#e9d7ba',curb:'#f6e7ca',roof:['#ac6c54','#b88b44','#8d857a','#baa489','#9d665a'],face:'#bd9d83',sky:'#f2e8d6',water:'#87b6c0'},
 {name:'river',paper:'#d5e1d7',grass:'#86ae90',grass2:'#a4c0a1',tree:'#497b66',tree2:'#6fa58a',road:'#647773',road2:'#748580',walk:'#c5d4c8',walk2:'#dce2cf',curb:'#ebede0',roof:['#547b8d','#92a2a1','#ab9a85','#6f8e8b','#998172'],face:'#93a79d',sky:'#e0eee5',water:'#6caabd'}
];
const profiles={walk:{color:'#f7b941',dark:'#983d12',short:'П'},wheel:{color:'#47d1dd',dark:'#116676',short:'Д'},bike:{color:'#8ee66f',dark:'#1d643f',short:'В'},delivery:{color:'#f4a376',dark:'#843d1d',short:'К'},bus:{color:'#c6a0ff',dark:'#6742a1',short:'Б'}};
const actions={crossing:'cross',sidewalk:'walk',planting:'leaf',gate:'gate',ramp:'ramp',stop:'stop',cycle:'bike',bike:'bike',shared:'shared',delivery:'truck',buslane:'bus',parking:'parking',path:'walk'};
function mix(hex,other,amount){const a=parseInt(hex.slice(1),16),b=parseInt(other.slice(1),16);return '#'+[16,8,0].map(k=>Math.round(((a>>k)&255)*(1-amount)+((b>>k)&255)*amount).toString(16).padStart(2,'0')).join('')}
const dark=(c,t=.2)=>mix(c,'#102821',t),light=(c,t=.25)=>mix(c,'#fff9e8',t);
function rand(x,y,seed=0){let n=Math.imul(x+13,374761393)^Math.imul(y+7,668265263)^Math.imul(seed+29,1274126177);n^=n>>>13;n=Math.imul(n,1274126177);return (n>>>0)/4294967296;}
function rounded(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();}
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
function round(c,x,y,w,h,r,fill,stroke=null,lw=.4){rounded(c,x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}}
function circle(c,x,y,r,fill,stroke=null,lw=.4){c.beginPath();c.arc(x,y,r,0,6.283185307);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}}
function poly(c,pts,fill,stroke=null,lw=.4){if(!pts.length)return;c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}}
function line(c,pts,col,w,dash=null){if(pts.length<2)return;c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);c.strokeStyle=col;c.lineWidth=w;c.lineJoin='round';c.lineCap='round';c.setLineDash(dash||[]);c.stroke();c.setLineDash([])}
const font=(c,size,weight=500)=>{c.font=(weight>=650?'bold ':'')+size+'px sans-serif';c.textAlign='center';c.textBaseline='middle';}
function text(c,s,x,y,size,color,weight=500){font(c,size,weight);c.fillStyle=color;c.fillText(s,x,y)}
function chooseTheme(level){const s=String(level.theme||level.chapter||'').toLowerCase();if(/river|water|набереж|річ|дніпр|порт/.test(s)||level.grid.some(r=>r.includes('w')))return PALETTES[3];if(/market|downtown|торг|рин|центр|histor|міст/.test(s))return PALETTES[2];if(/modern|school|transit|transport|new|cycle|station|сучас|школ|транс|район/.test(s))return PALETTES[1];return PALETTES[0]}
function charAt(g,x,y){return g[y]?.[x]||' '}
function isRoad(t){return 'rqdu'.includes(t)}
function isWalk(t){return 'sxvtb'.includes(t)}
function roadsAlong(g,x,y){const h=Number(isRoad(charAt(g,x-1,y)))+Number(isRoad(charAt(g,x+1,y))),v=Number(isRoad(charAt(g,x,y-1)))+Number(isRoad(charAt(g,x,y+1)));return {h,v,horizontal:h>=v}}
function walkAlong(g,x,y){const h=Number(isWalk(charAt(g,x-1,y)))+Number(isWalk(charAt(g,x+1,y))),v=Number(isWalk(charAt(g,x,y-1)))+Number(isWalk(charAt(g,x,y+1)));return h>=v}
const U=40;
function drawGrass(c,p,x,y,s,seed){let gx=x*s,gy=y*s;rect(c,gx,gy,s,s,rand(x,y,1)>.45?p.grass:p.grass2);
 c.globalAlpha=.25;for(let i=0;i<6;i++){const xx=gx+3+rand(x+i,y,4)*(s-7),yy=gy+3+rand(x,y+i,6)*(s-7);line(c,[[xx,yy],[xx+1.6,yy-2]],dark(p.grass,.3),.6)}c.globalAlpha=1;
 if(rand(x,y,seed)>.66)for(let i=0;i<3;i++){circle(c,gx+s*.24+rand(x,y,i+12)*s*.5,gy+s*.25+rand(y,x,i+9)*s*.5,.8,rand(x+i,y,6)>.6?'#e8ce8d':'#eff0c7');}}
function drawTile(c,g,p,x,y,s){const t=g[y][x],X=x*s,Y=y*s;const n=rand(x,y,44);
 if(t==='.'||t==='#'||t==='g'){drawGrass(c,p,x,y,s,22);if(t==='g'){rect(c,X+1,Y+1,s-2,s-2,mix(p.grass2,p.walk,.4))}return;}
 if(t==='w'){rect(c,X,Y,s,s,mix(p.water,'#d6e7d6',n*.1));for(let z=0;z<3;z++){let a=Y+7+z*s*.28;line(c,[[X+4,a],[X+s*.28,a-1],[X+s*.52,a],[X+s-5,a-1]],'rgba(238,251,239,.27)',1.2)}for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]])if(charAt(g,x+dx,y+dy)!=='w'){if(dx)rect(c,X+(dx>0?s-2.5:0),Y,2.5,s,p.curb);else rect(c,X,Y+(dy>0?s-2.5:0),s,2.5,p.curb)}return}
 if(t==='s'||t==='v'||t==='t'||t==='b'){const col=t==='b'?'#7a9a85':t==='v'?mix(p.walk,'#b3aa85',.25):p.walk;rect(c,X,Y,s,s,n>.6?light(col,.1):col);
  // paving joints and curb against roadway
  if(t!=='b')for(let q=1;q<4;q++){line(c,[[X+q*s/4,Y],[X+q*s/4,Y+s]],dark(col,.11),.32);line(c,[[X,Y+q*s/4],[X+s,Y+q*s/4]],dark(col,.10),.32)}
  for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){const z=charAt(g,x+dx,y+dy);if(isRoad(z)||z==='p'||z==='.'||z==='w'){const k=z==='.'?1.1:2.1;if(dx)rect(c,X+(dx>0?s-k:0),Y,k,s,p.curb);else rect(c,X,Y+(dy>0?s-k:0),s,k,p.curb)}}
  if(t==='b'){const h=walkAlong(g,x,y);line(c,h?[[X,Y+2],[X+s,Y+2]]:[[X+2,Y],[X+2,Y+s]],'#b8d9ad',1.0);line(c,h?[[X,Y+s-2],[X+s,Y+s-2]]:[[X+s-2,Y],[X+s-2,Y+s]],'#b8d9ad',1.0);bikeGlyph(c,X+s/2,Y+s/2,5,'#eef6db')}
  if(t==='t'){rect(c,X+3,Y+2,s-6,s-4,dark(p.walk,.06));for(let i=0;i<6;i++){const yy=Y+4+i*(s-8)/6;rect(c,X+5,yy,s-10,2,light(p.walk,.2));rect(c,X+5,yy+2,s-10,1,dark(p.walk,.26));}line(c,[[X+6,Y+3],[X+6,Y+s-3]],'#697e75',1.4);line(c,[[X+s-6,Y+3],[X+s-6,Y+s-3]],'#697e75',1.4)}
  if(t==='v'){for(let i=0;i<3;i++)circle(c,X+5+i*12,Y+3,.55,dark(p.walk,.16))}
  return;
 }
 if(t==='r'||t==='q'||t==='d'||t==='u'||t==='x'||t==='p'){
  let col=t==='u'?mix(p.walk,p.road,.28):t==='d'?mix(p.road,'#92968b',.24):t==='q'?mix(p.road,'#8b6866',.44):p.road;
  rect(c,X,Y,s,s,n>.74?light(col,.035):col);
  const a=roadsAlong(g,x,y);
  if(t==='u'){for(let i=0;i<5;i++)line(c,[[X+i*8,Y],[X+i*8,Y+s]],dark(col,.13),.5,[3,3]);line(c,[[X+3,Y+3],[X+s-3,Y+3]],p.curb,.8);line(c,[[X+3,Y+s-3],[X+s-3,Y+s-3]],p.curb,.8)}
  else if(t==='x'){const h=a.horizontal;for(let i=0;i<6;i++){if(h)rect(c,X+3,Y+3+i*(s-7)/6,s-6,3.1,'#eee8d6');else rect(c,X+3+i*(s-7)/6,Y+3,3.1,s-6,'#eee8d6');}return}
  else if(t==='p'){rect(c,X+1,Y+1,s-2,s-2,dark(col,.12));const h=walkAlong(g,x,y);line(c,h?[[X+1,Y+2],[X+1,Y+s-2]]:[[X+2,Y+1],[X+s-2,Y+1]],'#dadccf',1.3);line(c,h?[[X+s-1,Y+2],[X+s-1,Y+s-2]]:[[X+2,Y+s-1],[X+s-2,Y+s-1]],'#dadccf',1.3);car(c,X+s/2,Y+s/2,h?0:Math.PI/2,['#aec8c9','#d0b587','#b7816f','#9ca6c1','#eee6d4'][Math.floor(n*5)],13,25);return}
  else if(a.h&&a.v){/* keep intersections clean */}else if(a.h||a.v){
   const h=a.horizontal;if(t==='r'||t==='q')line(c,h?[[X+3,Y+s/2],[X+s-3,Y+s/2]]:[[X+s/2,Y+3],[X+s/2,Y+s-3]],t==='q'?'#f5c69f':'#e1ddca',.9,[5,5]);
   if(t==='q'){text(c,'А',X+s/2,Y+s/2+7,8,'#f0d7bb',800)}
   if(t==='d'){line(c,h?[[X+2,Y+4],[X+s-2,Y+4]]:[[X+4,Y+2],[X+4,Y+s-2]],'#c7c7b8',.7,[2,2]);}
  }
  return;
 }
 rect(c,X,Y,s,s,p.paper);
}
function car(c,x,y,angle,col,w=11,l=22,isBus=false){c.save();c.translate(x,y);c.rotate(angle);round(c,-l/2+1,-w/2+2,l,w,2.7,'#213a3540');round(c,-l/2,-w/2,l,w,2.5,col,dark(col,.36),.65);round(c,-l*.19,-w*.36,l*.42,w*.72,1.3,dark(col,.46));rect(c,-l*.12,-w*.34,l*.22,w*.68,light(col,.12));rect(c,l*.30,-w*.34,l*.07,w*.68,'#617479');rect(c,-l*.43,-w*.3,1.5,2,'#bc5e4f');rect(c,-l*.43,w*.3-2,1.5,2,'#bc5e4f');rect(c,l*.42,-w*.3,1.2,2,'#fbedd1');rect(c,l*.42,w*.3-2,1.2,2,'#fbedd1');if(isBus){for(let i=0;i<3;i++)rect(c,-l*.35+i*l*.21,-w*.47,l*.15,2.2,'#334f50');rect(c,l*.35,-w*.35,2,w*.7,'#577777')};c.restore()}
function bikeGlyph(c,x,y,r,col){circle(c,x-r*.7,y+r*.25,r*.44,null,col,1);circle(c,x+r*.7,y+r*.25,r*.44,null,col,1);line(c,[[x-r*.7,y+r*.25],[x-r*.1,y-r*.65],[x+r*.7,y+r*.25],[x-r*.2,y+r*.25],[x-r*.1,y-r*.65]],col,.9);line(c,[[x+r*.3,y-r*.8],[x+r*.55,y+r*.2]],col,1);}
function tree(c,p,x,y,r,seed=0){const cc=seed%2?p.tree:p.tree2;
 circle(c,x+3.3,y+4.4,r*.93,'#233c3940');circle(c,x,y,r*.9,dark(cc,.26));circle(c,x-2,y-2,r*.74,cc);circle(c,x+r*.25,y-r*.24,r*.53,light(cc,.13));circle(c,x-r*.36,y-r*.33,r*.45,light(cc,.17));circle(c,x+r*.1,y+r*.36,r*.47,dark(cc,.08));circle(c,x-1.9,y-2.1,1.9,light(cc,.28));}
function bench(c,x,y,h=true){c.save();c.translate(x,y);if(!h)c.rotate(Math.PI/2);round(c,-5,-1,12,4,1,'#26352a35');rect(c,-5,-4,2,8,'#485e51');rect(c,3,-4,2,8,'#485e51');round(c,-6,-4,12,5,1.2,'#b58860','#785c49',.5);line(c,[[-5,-1],[5,-1]],'#d7b491',.7);c.restore()}
function fence(c,g,x,y,s){const X=x*s,Y=y*s,h=walkAlong(g,x,y);let pts=h?[[X+4,Y+s/2],[X+s-4,Y+s/2]]:[[X+s/2,Y+4],[X+s/2,Y+s-4]];line(c,pts,'#526950',3);line(c,pts,'#c2c5a2',1.2);for(let i=0;i<6;i++){const px=h?X+4+i*(s-8)/5:X+s/2,py=h?Y+s/2:Y+4+i*(s-8)/5;rect(c,px-1.1,py-2.8,2.2,5.6,'#394d42')}}
function roofBlocks(g){let seen=Array.from({length:g.length},()=>Array(g[0].length).fill(false)),out=[];for(let y=0;y<g.length;y++)for(let x=0;x<g[0].length;x++){if(g[y][x]!=='#'||seen[y][x])continue;let w=1,h=1;while(w<4&&g[y][x+w]==='#'&&!seen[y][x+w])w++;outer:while(h<3&&y+h<g.length){for(let i=0;i<w;i++)if(g[y+h][x+i]!=='#'||seen[y+h][x+i])break outer;h++;}for(let a=y;a<y+h;a++)for(let b=x;b<x+w;b++)seen[a][b]=true;out.push({x,y,w,h})}return out}
function building(c,p,B,landmarks){const s=U,n=rand(B.x,B.y,7),z=8+n*5,X=B.x*s+3,Y=B.y*s+3+z,W=B.w*s-6,H=B.h*s-6-z;const lm=landmarks.find(L=>B.x<=L.x&&B.x+B.w>L.x&&B.y<=L.y&&B.y+B.h>L.y),type=lm?.type||'house';let roof=p.roof[Math.floor(n*p.roof.length)],wall=p.face;
 if(type==='school')roof='#b7a46e';if(type==='hospital')roof='#8ba6a3';if(type==='market')roof='#b78767';if(type==='office')roof='#8197a0';
 // occlusion and wall extrusion
 round(c,X+3,Y+6,W+2,H+3,2.8,'#20382c32');round(c,X+1,Y+2,W+1,H+1,1.8,'#1b322725');
 poly(c,[[X,Y-z],[X+W,Y-z],[X+W,Y+H],[X,Y+H]],wall);
 poly(c,[[X+W,Y-z],[X+W+1.4,Y+H-z],[X+W,Y+H],[X+W-2,Y+H]],dark(wall,.25));
 rect(c,X+1,Y+H-z+1,W-2,z-1,light(wall,.07));rect(c,X+1,Y+H-1.4,W-2,1.4,dark(wall,.3));
 let count=Math.max(2,Math.floor(W/10));for(let i=0;i<count;i++){let xx=X+5+(i+.5)*(W-10)/count;rect(c,xx-2.5,Y+H-z+2,5,z-4,'#495d60');rect(c,xx-2.3,Y+H-z+2,2,z-4,'#8da1a0');rect(c,xx-3,Y+H-2.2,6,.85,'#d9c8aa')}
 // Raised roof silhouette with subtle highlight and roof forms.
 round(c,X,Y-z,W,H,1.8,roof,dark(roof,.26),.85);
 rect(c,X+1.5,Y-z+1.5,W-3,H-3,light(roof,.05));rect(c,X+1.5,Y-z+1.5,W-3,1.35,light(roof,.36));rect(c,X+W-2.6,Y-z+2,1.2,H-3,dark(roof,.18));
 if(type==='house'&&n>.25){const ridgeY=Y-z+H*.48;poly(c,[[X+2,Y-z+2],[X+W-2,Y-z+2],[X+W-4,ridgeY],[X+4,ridgeY]],light(roof,.18));poly(c,[[X+4,ridgeY],[X+W-4,ridgeY],[X+W-2,Y-z+H-2],[X+2,Y-z+H-2]],dark(roof,.12));line(c,[[X+4,ridgeY],[X+W-4,ridgeY]],dark(roof,.29),.75);for(let i=1;i<6;i++)line(c,[[X+3,Y-z+H*i/6],[X+W-3,Y-z+H*i/6]],'rgba(255,255,240,.11)',.45);
  for(let i=0;i<Math.min(3,B.w);i++){const xx=X+W*.23+i*W*.29;round(c,xx,Y-z+H*.25,4.2,4.8,.6,dark(roof,.28));rect(c,xx-.7,Y-z+H*.25-.7,5.6,1.6,light(roof,.24));}
 }else{
  round(c,X+3,Y-z+3,W-6,H-6,2,null,light(roof,.26),1.2);
  const area=Math.min(W,H);if(area>22){const cx=X+W*.66,cy=Y-z+H*.28;round(c,cx-5,cy-4,9,8,1.2,dark(roof,.28));round(c,cx-6,cy-5,9,8,1.2,light(roof,.32),dark(roof,.2),.5);for(let i=0;i<3;i++)line(c,[[cx-4,cy-3+i*2],[cx+1,cy-3+i*2]],dark(roof,.28),.55);}
  if(n>.6&&W>50){round(c,X+8,Y-z+H*.39,17,11,1.1,'#446577','#284955',.65);line(c,[[X+16,Y-z+H*.39],[X+16,Y-z+H*.39+11]],'#7995a1',.6);line(c,[[X+8,Y-z+H*.39+5.5],[X+25,Y-z+H*.39+5.5]],'#7995a1',.6);}
 }
 if(type==='hospital'){round(c,X+W*.23,Y-z+H*.38,13,13,2,'#f5eee2');rect(c,X+W*.23+5,Y-z+H*.38+2,3,9,'#bd5b52');rect(c,X+W*.23+2,Y-z+H*.38+5,9,3,'#bd5b52')}
 if(type==='school'){round(c,X+W*.27,Y-z+H*.3,13,10,1.4,'#f4e4b8');line(c,[[X+W*.27+6.5,Y-z+H*.3+1],[X+W*.27+6.5,Y-z+H*.3+9]],'#9f8b5c',.8);}
 if(type==='market'){for(let i=0;i<Math.floor(W/7);i++)rect(c,X+3+i*7,Y+H-z-1,7,2.5,i%2?'#e9c18e':'#a75d4d')}
}
function landmark(c,l,p,g){const x=(l.x+.5)*U,y=(l.y+.5)*U,t=charAt(g,l.x,l.y);if(l.type==='stop'||l.type==='station'){round(c,x-12,y-6,24,12,2,'#253e3940');round(c,x-12,y-8,23,11,2,l.type==='stop'?'#78a59e':'#788fa3','#e3e4cd',.8);rect(c,x-9,y-5,18,3,'#d8eee5');if(l.type==='stop')text(c,'А',x,y+1.2,7,'#213f37',800);}
 if(l.type==='park'&&t==='.')bench(c,x,y+9,true);
 if(l.label){let label=String(l.label).replace(/\s+/g,' ');const len=Math.min(label.length,25);if(label.length>25)label=label.slice(0,23)+'…';font(c,8.6,760);const w=Math.min(100,Math.max(30,c.measureText(label).width+10));let yy=Math.max(9,Math.min(g.length*U-9,y+(t==='#'?-1:U*.40))),xx=Math.max(w/2+2,Math.min(g[0].length*U-w/2-2,x));round(c,xx-w/2,yy-6,w,12,3,'#283c33dc','#f4f2e155',.4);text(c,label,xx,yy,8.2,'#fcf8e9',740)}
}
function drawScenery(c,g,p,level){let H=g.length,W=g[0].length;const landmarks=level.landmarks||[];
 // ground first, then greenery, building roofs sorted by y, and place signs
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)drawTile(c,g,p,x,y,U);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const t=g[y][x],n=rand(x,y,29),X=x*U,Y=y*U;
  if(t==='.'&&n>.19){const r=7+rand(x,y,13)*5;tree(c,p,X+12+n*13,Y+14+rand(y,x,32)*10,r,Math.round(n*10));if(n>.82)tree(c,p,X+8,Y+30,5.2,0)}
  if(t==='v'&&n>.75)bench(c,X+U*.25,Y+U*.75,walkAlong(g,x,y));
  if(t==='g')fence(c,g,x,y,U);
  if((t==='r'||t==='q'||t==='d')&&n>.89){const dir=roadsAlong(g,x,y);if(!(dir.h&&dir.v))car(c,X+U*.56,Y+U*.66,dir.horizontal?0:Math.PI/2,t==='q'?'#d9a95c':['#c2d9c6','#b27d68','#aebec9'][Math.floor(n*10)%3],t==='q'?12:8,t==='q'?28:19,t==='q')}
  if(t==='s'&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>charAt(g,x+dx,y+dy)==='x')){const a=[[1,0],[-1,0],[0,1],[0,-1]].find(([dx,dy])=>charAt(g,x+dx,y+dy)==='x');const qx=X+U/2+a[0]*14,qy=Y+U/2+a[1]*14;round(c,qx-5,qy-5,10,10,1.2,'#d4b66c');for(let i=-3;i<=3;i+=3)for(let j=-3;j<=3;j+=3)circle(c,qx+i,qy+j,.65,'#b79d61');}
  if(t==='s'&&rand(x,y,14)>.91){round(c,X+2,Y+2,4,4,1,'#6f7c6e');circle(c,X+4,Y+3,2,'#d7cfad');}
 }
 for(const b of roofBlocks(g).sort((a,b)=>a.y-b.y||a.x-b.x))building(c,p,b,landmarks);
 for(const l of landmarks)landmark(c,l,p,g);
}
function actionGlyph(c,type,x,y,col){const k=actions[type]||'plus';const L=(pts,w=1.7)=>line(c,pts.map(([a,b])=>[x+a,y+b]),col,w);
 if(k==='cross'){for(let i=-2;i<=2;i++)rect(c,x+i*3-1,y-5,2,10,col)}
 else if(k==='walk'){circle(c,x,y-4,2,col);L([[0,-1],[0,2],[-3,6]]);L([[0,2],[4,5]]);L([[-4,1],[0,0],[4,2]])}
 else if(k==='leaf'){poly(c,[[x-5,y+4],[x-4,y-2],[x,y-5],[x+5,y-6],[x+5,y],[x+1,y+4]],col);line(c,[[x-5,y+5],[x+3,y-3]],'#567741',1)}
 else if(k==='gate'){L([[-5,6],[-5,-5],[5,-5],[5,6]]);L([[-2,5],[-2,-5]]);L([[2,5],[2,-5]])}
 else if(k==='ramp'){L([[-6,5],[5,5],[5,-5],[-6,5]]);L([[-3,1],[4,1]])}
 else if(k==='bike'){bikeGlyph(c,x,y,5.5,col)}
 else if(k==='parking'){text(c,'Р',x,y+.4,13,col,850)}
 else if(k==='stop'){round(c,x-4,y-7,8,8,1,col);rect(c,x-1,y+1,2,6,col)}
 else if(k==='truck'||k==='bus'){round(c,x-6,y-4.5,12,9,1.8,null,col,1.4);rect(c,x-4,y-3,8,4,col);circle(c,x-3.4,y+5,1.5,col);circle(c,x+3.4,y+5,1.5,col)}
 else if(k==='shared'){L([[-6,-2],[5,-2],[2,-5]]);L([[6,2],[-5,2],[-2,5]])}
 else{L([[-5,0],[5,0]],2);L([[0,-5],[0,5]],2)}
}
function drawActions(c,level,opts,screenScale){const active=new Set(opts.activeIds||[]);for(const a of level.actions||[]){const x=(a.site[0]+.5)*U,y=(a.site[1]+.5)*U,isActive=active.has(a.id),selected=opts.selectedActionId===a.id,rr=screenScale<.66?14.0:12.5;const base=isActive?'#bcef81':'#315649';
 if(selected){circle(c,x,y,rr+5,'#ffffd94b','#fff1af',2);circle(c,x,y,rr+2.5,null,'#214c3f',.8)}
 circle(c,x+1.8,y+2.8,rr+1,'#172f2a60');circle(c,x,y,rr,base,'#fff9e7',selected?2.3:1.8);actionGlyph(c,a.type,x,y,isActive?'#193e2e':'#f9f5d9');if(isActive){circle(c,x+rr*.72,y-rr*.72,4.5,'#22654b','#f4f7dd',.6);line(c,[[x+rr*.72-2,y-rr*.72],[x+rr*.72-.4,y-rr*.72+1.5],[x+rr*.72+2,y-rr*.72-1.8]],'#fffbe8',1.1);}
 }}
function routePoints(path,offset){return path.map(([x,y])=>[(x+.5)*U+offset[0],(y+.5)*U+offset[1]])}
function drawWalker(c,pt,profile,color,ang,scale=1){let [x,y]=pt;c.save();c.translate(x,y);c.rotate(ang);c.scale(scale,scale);
 circle(c,1.5,2.1,6.1,'#1e392f44');
 if(profile==='bus'||profile==='delivery'){car(c,0,0,0,color,profile==='bus'?10:9,profile==='bus'?24:17,profile==='bus');c.restore();return}
 if(profile==='wheel'){circle(c,-2,0,4.9,'#edf6e7','#243d39',1.2);circle(c,2,0,3.8,color,'#243d39',.8);rect(c,-2,-4,6,7,color);circle(c,2,0,2.6,'#f2cfaa')}
 else if(profile==='bike'){c.rotate(Math.PI/2);bikeGlyph(c,0,0,5.8,'#173d36');circle(c,0,0,4.2,color,'#f8f7e7',1);circle(c,0,-3,2.5,'#efd0a2','#375344',.5)}
 else{line(c,[[-3,1],[-5,-1]],'#35433b',1.5);line(c,[[2,1],[4,2]],'#35433b',1.5);round(c,-4,-5,9,10,3,color,'#263f35',.85);circle(c,4,0,3.1,'#f1cba0','#554a36',.65);}
 c.restore();}
const offs=[[0,0],[-3,2],[3,-2],[-4,-4],[4,4],[0,5]];
function drawRoutes(c,level,ev,opts){if(opts.showRoutes===false)return;const rs=ev.routes||[];const sel=opts.selectedResidentId;const residents=level.residents||[];const before=!!opts.before;
 for(let n=0;n<rs.length;n++){const r=rs[n],person=residents.find(a=>String(a.id)===String(r.id));if(!person)continue;const p=profiles[r.profile||person.profile]||profiles.walk,col=person.color||p.color,selected=!sel||String(sel)===String(r.id);if(!r.path?.length||!r.reachable)continue;const off=offs[n%offs.length],pts=routePoints(r.path,off);
  c.save();c.globalAlpha=sel&&!selected ? .42 : 1;line(c,pts,'#18382f9d',selected?7:4);line(c,pts,'#f9f6dc',selected?4.9:3.1);line(c,pts,col,selected?3.4:2.25,before?[4,5]:null);c.restore();
  if(!before&&opts.running&&pts.length){const animated=Number(opts.animate),time=Number(opts.time);const progress=Number.isFinite(animated)?animated:Number.isFinite(time)?time/2000:0;const f=Math.max(0,Math.min(1,progress)),t=f*Math.max(0,pts.length-1),j=Math.min(pts.length-1,Math.floor(t)),j2=Math.min(pts.length-1,j+1),a=pts[j],b=pts[j2],k=t-j;drawWalker(c,[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],r.profile||person.profile,col,Math.atan2(b[1]-a[1],b[0]-a[0]),selected?1.1:.85);}
 }
 // markers are always readable, even if unreachable
 for(let n=0;n<residents.length;n++){const p=residents[n],profile=profiles[p.profile]||profiles.walk,col=p.color||profile.color,active=String(sel)===String(p.id),opacity=sel&&!active ? .63 : 1;let [sx,sy]=routePoints([p.start],offs[n%offs.length])[0],[gx,gy]=routePoints([p.goal],offs[n%offs.length])[0];c.save();c.globalAlpha=opacity;
  circle(c,sx,sy,active?9.8:8.5,col,'#183d32',1.1);circle(c,sx,sy,active?9.8:8.5,null,'#fff5d9',.9);text(c,profile.short,sx,sy+.3,9,'#183d32',850);
  // destination pin, not another start marker
  poly(c,[[gx,gy+9],[gx-6.5,gy-1],[gx-6.5,gy-5],[gx-2.7,gy-8],[gx+2.7,gy-8],[gx+6.5,gy-5],[gx+6.5,gy-1]],col,'#173b31',1.1);circle(c,gx,gy-2,2.9,'#fff7e7','#173b31',.65);
  if(active){const name=String(p.name||'').split(' ')[0].slice(0,16);font(c,9,700);let w=Math.max(25,c.measureText(name).width+10);const nx=Math.max(w/2+2,Math.min(level.grid[0].length*U-w/2-2,sx)),ny=Math.max(2,Math.min(level.grid.length*U-14,sy-25)),tx=Math.max(17,Math.min(level.grid[0].length*U-17,gx)),ty=Math.max(2,Math.min(level.grid.length*U-13,gy+12));round(c,nx-w/2,ny,w,12,3,'#153a2ee6');text(c,name,nx,ny+6,9,'#fdf7e3',750);round(c,tx-15,ty,30,11,3,'#153a2ee6');text(c,'Мета',tx,ty+5.5,8.4,'#fdf7e3',720)}
 c.restore();}
}

/* Isometric camera: true orthographic world projection with vertical building depth. */
const ISO_X=.86,ISO_Y=.55,ISO_Z=1;
const CITY_STYLE={
 kyiv:{name:'kyiv',paper:'#b9cdb3',grass:'#8ea971',grass2:'#adc18d',tree:'#507955',tree2:'#779a5e',road:'#697572',road2:'#7e8b82',walk:'#c8c8b4',walk2:'#dfdac5',curb:'#f0ead4',roof:['#839790','#b4b09c','#829ea6','#a9a592','#849287'],face:'#d6ccad',sky:'#e1e9dc',water:'#78aebe',architecture:'slab'},
 lviv:{name:'lviv',paper:'#d6c9ac',grass:'#8eaa78',grass2:'#aab88a',tree:'#5b8053',tree2:'#82a36b',road:'#747970',road2:'#87887d',walk:'#d0c4ad',walk2:'#ebe0c7',curb:'#f5ead2',roof:['#ac6650','#b77d5e','#8d5646','#bd945e','#8b7462'],face:'#d5b899',sky:'#eee6d3',water:'#81b2ba',architecture:'gable'},
 odesa:{name:'odesa',paper:'#e0d3b9',grass:'#a6b080',grass2:'#c3c499',tree:'#6d8c5a',tree2:'#90a66c',road:'#77756c',road2:'#868477',walk:'#ded0b5',walk2:'#f1e1c4',curb:'#f7edd5',roof:['#ad8265','#c29b76','#b27860','#9e9e8c','#b3a896'],face:'#e4c8a3',sky:'#f4e6ce',water:'#65abbf',architecture:'classical'},
 dnipro:{name:'dnipro',paper:'#c9d8c9',grass:'#93ab87',grass2:'#b1c4a1',tree:'#507f6c',tree2:'#78a58a',road:'#647580',road2:'#798b90',walk:'#bfcec6',walk2:'#dce3d8',curb:'#e5ece0',roof:['#66869a','#839da6','#667c88','#a0aeae','#9e9793'],face:'#b6c4c3',sky:'#dce6e6',water:'#69a7bd',architecture:'industrial'}
};
function cityPalette(level){const t=String(level.city||level.theme||'').toLowerCase();const id=/київ|kyiv|kiev/.test(t)?'kyiv':/львів|lviv/.test(t)?'lviv':/одеса|odes(s)?a/.test(t)?'odesa':/дніпро|dnipro/.test(t)?'dnipro':null;return id?CITY_STYLE[id]:chooseTheme(level)}
function climate(p,opts){if(opts.weather==='snow'){return {...p,grass:mix(p.grass,'#f4f7ef',.76),grass2:mix(p.grass2,'#ffffff',.75),walk:mix(p.walk,'#edf5f0',.43),curb:'#f6f7ef',road:mix(p.road,'#b0c3ca',.25),tree:mix(p.tree,'#edf5ef',.42),tree2:mix(p.tree2,'#eaf2ec',.5),sky:'#e2ebe9'}}if(opts.weather==='rain')return {...p,grass:dark(p.grass,.14),grass2:dark(p.grass2,.12),road:dark(p.road,.12),walk:dark(p.walk,.1),water:mix(p.water,'#6e8d9c',.25),sky:mix(p.sky,'#a7b5bb',.45)};return p;}
const isoP=(x,y,z=0)=>[(x-y)*ISO_X,(x+y)*ISO_Y-z*ISO_Z];
function izpoly(c,points,fill,stroke=null,lw=.45){poly(c,points.map(p=>isoP(...p)),fill,stroke,lw)}
function izline(c,points,color,width=.6,dash=null){line(c,points.map(p=>isoP(...p)),color,width,dash)}
function isoBox(c,x,y,w,d,z,h,roof,wall){const a=[x,y,z],b=[x+w,y,z],cc=[x+w,y+d,z],dd=[x,y+d,z],A=[x,y,z+h],B=[x+w,y,z+h],C=[x+w,y+d,z+h],D=[x,y+d,z+h];izpoly(c,[b,cc,C,B],dark(wall,.18),dark(wall,.35),.5);izpoly(c,[dd,cc,C,D],wall,dark(wall,.23),.5);izpoly(c,[A,B,C,D],roof,dark(roof,.28),.7);}
function isoTree(c,p,x,y,r,seed,opts){let [sx,sy]=isoP(x,y,0);c.save();c.translate(sx,sy);c.scale(1,.56);circle(c,3.2,4.4,r*1.12,'#18372d35');c.restore();line(c,[[sx,sy],[sx,sy-r*1.6]],'#7b6650',1.6);
 const col=seed%2?p.tree:p.tree2,cy=sy-r*1.65;circle(c,sx+2,cy+3,r*1.04,dark(col,.3));circle(c,sx-1,cy-1,r, col);circle(c,sx-r*.42,cy-r*.35,r*.58,light(col,.21));circle(c,sx+r*.39,cy-r*.25,r*.63,light(col,.12));circle(c,sx+r*.26,cy+r*.42,r*.55,dark(col,.12));circle(c,sx-r*.28,cy-r*.48,r*.2,light(col,.32));if(opts.weather==='snow'){circle(c,sx-r*.25,cy-r*.52,r*.45,'#f5f5ebd9');circle(c,sx+r*.42,cy-r*.24,r*.28,'#f6f7eecb')}}
function isoFacade(c,p,x,y,w,d,h,wall,type,n,opts){const floors=Math.max(1,Math.floor(h/7));const frontCols=Math.max(2,Math.floor(w/(type==='house'?10:9))),sideCols=Math.max(1,Math.floor(d/10));for(let f=0;f<floors;f++){
 const z=3+f*(h-5)/Math.max(1,floors),hh=Math.min(4.6,(h-5)/Math.max(1,floors)*.72);
 if(hh<1.1)continue;
 for(let j=0;j<frontCols;j++){let xx=x+3+(j+.3)*(w-6)/frontCols,ww=Math.min(5.5,(w-6)/frontCols*.55);const warm=opts.daytime==='night'&&rand(Math.round(x+j),f,17)>.48,fill=warm?'#ffe3a0':'#526d73';izpoly(c,[[xx,y+d+.16,z],[xx+ww,y+d+.16,z],[xx+ww,y+d+.16,z+hh],[xx,y+d+.16,z+hh]],fill,dark(wall,.26),.42);if(!warm)izpoly(c,[[xx+.45,y+d+.19,z+.25],[xx+ww*.45,y+d+.19,z+.25],[xx+ww*.45,y+d+.19,z+hh-.3],[xx+.45,y+d+.19,z+hh-.3]],'#9bb2ab');izline(c,[[xx-.45,y+d+.18,z-.2],[xx+ww+.45,y+d+.18,z-.2]],light(wall,.33),.65);}
 for(let j=0;j<sideCols;j++){let yy=y+3+(j+.3)*(d-6)/sideCols,ww=Math.min(5.1,(d-6)/sideCols*.55),warm=opts.daytime==='night'&&rand(Math.round(y+j),f,23)>.6;izpoly(c,[[x+w+.17,yy,z],[x+w+.17,yy+ww,z],[x+w+.17,yy+ww,z+hh],[x+w+.17,yy,z+hh]],warm?'#ffcf84':'#4e6669',dark(wall,.28),.4);}
 if(type!=='house'||p.architecture==='classical'){izline(c,[[x,y+d+.05,z-1],[x+w,y+d+.05,z-1]],light(wall,.32),.7);izline(c,[[x+w+.05,y,z-1],[x+w+.05,y+d,z-1]],dark(wall,.1),.7);}
 }
 // Door + entrance canopy. Classical Odessa buildings have column accents.
 const doorX=x+w*.49;izpoly(c,[[doorX-2,y+d+.3,0],[doorX+3,y+d+.3,0],[doorX+3,y+d+.3,5.5],[doorX-2,y+d+.3,5.5]],'#52665d',dark(wall,.36),.5);
 if(p.architecture==='classical'&&(type==='office'||type==='school'||type==='house')){for(let j=1;j<=4;j++){const xx=x+3+j*(w-6)/5;izline(c,[[xx,y+d+.5,0],[xx,y+d+.5,h*.94]],light(wall,.35),1.2)}}
}
function isoBuilding(c,p,B,landmarks,opts){const n=rand(B.x,B.y,77),lm=landmarks.find(L=>B.x<=L.x&&B.x+B.w>L.x&&B.y<=L.y&&B.y+B.h>L.y),type=lm?.type||'house',x=B.x*U+3,y=B.y*U+3,w=B.w*U-6,d=B.h*U-6;
 let h=(p.architecture==='industrial'?19:p.architecture==='slab'?16:12)+Math.floor(n*12),wall=p.face,roof=p.roof[Math.floor(n*p.roof.length)];if(type==='school'){h=14;wall='#d9c39a';roof='#b3a06f'}if(type==='hospital'){h=18;wall='#d8ded0';roof='#88a7a4'}if(type==='market'){h=11;wall='#d0b49a';roof='#b7815d'}if(type==='station'){h=20;wall='#d0d0b7';roof='#869aa3'}if(type==='office')h+=6;
 if(opts.weather==='snow')roof=mix(roof,'#eef3eb',.74);
 // Contact shadow projected onto the ground.
 izpoly(c,[[x+2,y+3,0],[x+w+7,y+3,0],[x+w+7,y+d+7,0],[x+2,y+d+7,0]],'#1a362d34');
 isoBox(c,x,y,w,d,0,h,roof,wall);isoFacade(c,p,x,y,w,d,h,wall,type,n,opts);
 const gable=type==='house'&&(p.architecture==='gable'||(p.architecture!=='industrial'&&p.architecture!=='slab'&&n>.25));
 const eave=h+1;
 if(gable){const ridge=eave+Math.min(14,d*.18);
  izpoly(c,[[x-1.2,y+d+1.2,eave],[x+w+1.2,y+d+1.2,eave],[x+w+1.2,y+d*.5,ridge],[x-1.2,y+d*.5,ridge]],roof,dark(roof,.25),.7);
  izpoly(c,[[x-1.2,y-1.2,eave],[x+w+1.2,y-1.2,eave],[x+w+1.2,y+d*.5,ridge],[x-1.2,y+d*.5,ridge]],light(roof,.16),dark(roof,.24),.6);
  izpoly(c,[[x+w+1.1,y-1.2,eave],[x+w+1.1,y+d+1.2,eave],[x+w+1.1,y+d*.5,ridge]],dark(wall,.08),dark(wall,.26),.6);
  izline(c,[[x-1.2,y+d*.5,ridge],[x+w+1.2,y+d*.5,ridge]],light(roof,.35),1.15);
  for(let j=1;j<Math.max(3,Math.floor(w/9));j++){const xx=x+j*9;if(xx<x+w-2)izline(c,[[xx,y+d+1.1,eave],[xx,y+d*.5,ridge]],dark(roof,.13),.4)}
  for(let j=0;j<Math.min(3,B.w);j++){const xx=x+w*.2+j*w*.28;const yy=y+d*.46;isoBox(c,xx,yy,3.5,3.7,ridge-1,5.3,light(roof,.18),dark(roof,.19));}
 }else{
  isoBox(c,x-1,y-1,w+2,d+2,h-.1,1.4,light(roof,.09),dark(roof,.15));
  izline(c,[[x+3,y+3,h+1.5],[x+w-3,y+3,h+1.5],[x+w-3,y+d-3,h+1.5],[x+3,y+d-3,h+1.5],[x+3,y+3,h+1.5]],light(roof,.36),.9);
  if(w>24&&d>24){isoBox(c,x+w*.66,y+d*.2,9,7,h+1.4,3.1,light(roof,.36),dark(roof,.08));for(let i=0;i<3;i++)izline(c,[[x+w*.66+2,y+d*.2+1+i*2,h+4.6],[x+w*.66+7,y+d*.2+1+i*2,h+4.6]],dark(roof,.26),.55)}
  if((p.architecture==='industrial'||p.architecture==='slab')&&w>45){isoBox(c,x+w*.14,y+d*.38,18,12,h+1.4,1.1,'#486d81','#365866');izline(c,[[x+w*.14+9,y+d*.38,h+2.6],[x+w*.14+9,y+d*.38+12,h+2.6]],'#94b0bc',.65);}
 }
 if(type==='hospital'){let xx=x+w*.3,yy=y+d*.36,z=h+2;izpoly(c,[[xx,yy,z],[xx+13,yy,z],[xx+13,yy+13,z],[xx,yy+13,z]],'#f7f3e7');izpoly(c,[[xx+5,yy+2,z+.1],[xx+8,yy+2,z+.1],[xx+8,yy+11,z+.1],[xx+5,yy+11,z+.1]],'#bc5649');izpoly(c,[[xx+2,yy+5,z+.1],[xx+11,yy+5,z+.1],[xx+11,yy+8,z+.1],[xx+2,yy+8,z+.1]],'#bc5649');}
 if(type==='school'){const xx=x+w*.3,yy=y+d*.35;isoBox(c,xx,yy,13,7,h+1.2,1.2,'#f4e5bb','#d7c7a1');izline(c,[[xx+6.5,yy+.5,h+2.5],[xx+6.5,yy+6.5,h+2.5]],'#8f825e',.7);}
 if(type==='market'){for(let i=0;i<Math.floor(w/6);i++){const xx=x+2+i*6;izpoly(c,[[xx,y+d,h-3],[xx+6,y+d,h-3],[xx+6,y+d+4,h-5],[xx,y+d+4,h-5]],i%2?'#ecd2a4':'#b96d55',null);}}
 return h;
}
function isoCar(c,x,y,angle,col,w=9,l=21,bus=false){const p=(a,b,z)=>[x+a*Math.cos(angle)-b*Math.sin(angle),y+a*Math.sin(angle)+b*Math.cos(angle),z],V=(a,b,z)=>isoP(...p(a,b,z)),z=bus?8:4.8;let a=V(-l/2,-w/2,0),b=V(l/2,-w/2,0),d=V(-l/2,w/2,0),cc=V(l/2,w/2,0),A=V(-l/2,-w/2,z),B=V(l/2,-w/2,z),C=V(l/2,w/2,z),D=V(-l/2,w/2,z);
 poly(c,[a,b,cc,d],'#1e302c50');poly(c,[b,cc,C,B],dark(col,.28),'#31443b',.55);poly(c,[d,cc,C,D],dark(col,.15),'#31443b',.55);poly(c,[A,B,C,D],col,'#30433a',.6);
 poly(c,[V(l*.2,-w*.4,z+.1),V(l*.36,-w*.4,z+.1),V(l*.36,w*.4,z+.1),V(l*.2,w*.4,z+.1)],'#4f7276');
 poly(c,[V(-l*.36,-w*.39,z+.1),V(-l*.22,-w*.39,z+.1),V(-l*.22,w*.39,z+.1),V(-l*.36,w*.39,z+.1)],'#668286');
 if(bus){for(let i=0;i<4;i++){let q=-l*.42+i*l*.20;poly(c,[V(q,w*.505,3.4),V(q+l*.14,w*.505,3.4),V(q+l*.14,w*.505,6.8),V(q,w*.505,6.8)],'#a7c1bc',null);}}
}
function isoGround(c,g,p,level,opts){
 // Flat paving projected as diamonds. Tile boundaries remain exact.
 c.save();c.transform(ISO_X,ISO_Y,-ISO_X,ISO_Y,0,0);for(let y=0;y<g.length;y++)for(let x=0;x<g[y].length;x++)drawTile(c,g,p,x,y,U);
 for(let x=1;x<g[0].length;x++)line(c,[[x*U,0],[x*U,g.length*U]],'#173a291c',.4);for(let y=1;y<g.length;y++)line(c,[[0,y*U],[g[0].length*U,y*U]],'#173a291c',.4);c.restore();
}
function isoScenery(c,g,p,level,opts){isoGround(c,g,p,level,opts);const objects=[],marks=level.landmarks||[],W=g[0].length,H=g.length;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const t=g[y][x],n=rand(x,y,17),X=x*U,Y=y*U;
 if(t==='.'&&n>.19)objects.push({depth:x+y+1,draw:()=>{const xx=X+12+n*12,yy=Y+12+rand(y,x,31)*15;isoTree(c,p,xx,yy,8+rand(x,y,21)*4,Math.round(n*10),opts);if(n>.86)isoTree(c,p,X+6,Y+31,5,1,opts)}});
 if(t==='g')objects.push({depth:x+y+1,draw:()=>{const h=walkAlong(g,x,y);const a=[X+(h?4:20),Y+(h?20:4)],b=[X+(h?36:20),Y+(h?20:36)];izline(c,[[...a,1],[...b,1]],'#4a6656',2);izline(c,[[...a,6],[...b,6]],'#8ca181',1.2);for(let i=0;i<5;i++){const xx=a[0]+(b[0]-a[0])*i/4,yy=a[1]+(b[1]-a[1])*i/4;izline(c,[[xx,yy,0],[xx,yy,7]],'#47614c',1.4)}}});
 if(t==='v'&&n>.77)objects.push({depth:x+y+1,draw:()=>isoBox(c,X+4,Y+26,12,4,0,3,'#b9906d','#786c59')});
 if(t==='s'&&n>.94)objects.push({depth:x+y+1,draw:()=>{const [sx,sy]=isoP(X+4,Y+6,0);line(c,[[sx,sy],[sx,sy-12]],'#445e55',1.3);circle(c,sx+1.2,sy-12,2.4,opts.daytime==='night'?'#fce2a1':'#d9dccc','#506b60',.7)}});
 }
 for(const b of roofBlocks(g)){objects.push({depth:b.x+b.y+b.w+b.h,draw:()=>isoBuilding(c,p,b,marks,opts)});}
 for(const l of marks)if(l.type==='stop'||l.type==='station'&&charAt(g,l.x,l.y)!=='#'){objects.push({depth:l.x+l.y+1.4,draw:()=>{const x=l.x*U+7,y=l.y*U+13;isoBox(c,x,y,23,11,0,8,l.type==='stop'?'#78a59e':'#8299a3','#b5ccc1');izline(c,[[x,y+11,5],[x+23,y+11,5]],'#f7efe0',1.5)}})}
 objects.sort((a,b)=>a.depth-b.depth);for(const o of objects)o.draw();
 if(opts.daytime==='night'){// subtle dusk grading after solid scenery, windows retain warm detail
  c.save();c.globalAlpha=.29;izpoly(c,[[0,0,42],[W*U,0,42],[W*U,H*U,0],[0,H*U,0]],'#173348');c.restore();
 }
}
function projectedLabel(c,label,x,y,color,size=11,limits){font(c,size,700);let w=Math.max(20,c.measureText(label).width+10);if(limits){x=Math.max(limits.x0+w/2,Math.min(limits.x1-w/2,x));y=Math.max(limits.y0+8,Math.min(limits.y1-8,y));}round(c,x-w/2,y-8,w,16,4,'#1a3831df','#f3ebd34a',.45);text(c,label,x,y,size,color,700)}
function isoLabels(c,level,opts,scale){if(scale<.32)return;const W=level.grid[0].length*U,H=level.grid.length*U,lim={x0:-H*ISO_X+8,x1:W*ISO_X-8,y0:-25,y1:(W+H)*ISO_Y};for(const l of level.landmarks||[]){if(!l.label)continue;let label=String(l.label).slice(0,23),[x,y]=isoP((l.x+.5)*U,(l.y+.5)*U,charAt(level.grid,l.x,l.y)==='#'?20:3);projectedLabel(c,label,x,y-5,'#fff8e5',Math.max(10,Math.min(13,7/scale)),lim)}}
function isoRoute(c,level,ev,opts,scale){if(opts.showRoutes===false)return;const selected=opts.selectedResidentId,rs=ev.routes||[],people=level.residents||[],before=!!opts.before;
 for(let n=0;n<rs.length;n++){const r=rs[n],p=people.find(x=>String(x.id)===String(r.id));if(!p||!r.reachable||!r.path?.length)continue;const prof=profiles[r.profile||p.profile]||profiles.walk,col=p.color||prof.color,sel=!selected||String(selected)===String(p.id),off=offs[n%offs.length],pts=routePoints(r.path,off).map(([x,y])=>isoP(x,y,1.5));c.save();c.globalAlpha=sel?1:.42;line(c,pts,'#173a329c',sel?8:4.6);line(c,pts,'#fbf9df',sel?5.3:3.2);line(c,pts,col,sel?3.8:2.35,before?[4,5]:null);c.restore();
 if(!before&&opts.running){const progress=Math.max(0,Math.min(1,Number.isFinite(Number(opts.animate))?Number(opts.animate):Number(opts.time)/2000||0)),path=routePoints(r.path,off),t=progress*(path.length-1),j=Math.floor(t),a=path[j],b=path[Math.min(path.length-1,j+1)],k=t-j,xx=a[0]+(b[0]-a[0])*k,yy=a[1]+(b[1]-a[1])*k,angle=Math.atan2(b[1]-a[1],b[0]-a[0]);if(['delivery','bus'].includes(r.profile||p.profile))isoCar(c,xx,yy,angle,col,9,r.profile==='bus'?24:17,r.profile==='bus');else drawWalker(c,isoP(xx,yy,3),r.profile||p.profile,col,Math.atan2(ISO_Y*(b[0]-a[0]+b[1]-a[1]),ISO_X*(b[0]-a[0]-b[1]+a[1])),sel?1.2:.9);}
 }
 for(let n=0;n<people.length;n++){const p=people[n],pro=profiles[p.profile]||profiles.walk,col=p.color||pro.color,sel=String(selected)===String(p.id),off=offs[n%offs.length],[sx,sy]=isoP(...routePoints([p.start],off)[0],1),[gx,gy]=isoP(...routePoints([p.goal],off)[0],1);const r=Math.max(8,Math.min(12,5.6/scale));c.save();c.globalAlpha=selected&&!sel ? .69 : 1;circle(c,sx,sy,r,col,'#133d31',1.3);circle(c,sx,sy,r,null,'#f8f6dd',1.2);text(c,pro.short,sx,sy+.2,Math.max(10,r), '#193d33',800);poly(c,[[gx,gy+r],[gx-r*.82,gy],[gx-r*.7,gy-r*.55],[gx,gy-r],[gx+r*.7,gy-r*.55],[gx+r*.82,gy]],col,'#183a30',1.25);circle(c,gx,gy-r*.2,r*.27,'#fff8df','#183c30',.85);if(sel){projectedLabel(c,String(p.name||'').split(' ')[0],sx,sy-r-10,'#fff8e5',Math.max(11,r));projectedLabel(c,'Мета',gx,gy+r+11,'#fff8e5',Math.max(10,r*.9));}c.restore();}
}
function isoActions(c,level,opts,scale){const active=new Set(opts.activeIds||[]);for(const a of level.actions||[]){const [x,y]=isoP((a.site[0]+.5)*U,(a.site[1]+.5)*U,0),on=active.has(a.id),sel=opts.selectedActionId===a.id,r=Math.max(12,Math.min(19,9/scale));if(sel){circle(c,x,y,r+5,'#fcefb54f','#fff0a5',1.7);circle(c,x,y,r+2.3,null,'#23483b',.9);}circle(c,x+1.8,y+2.8,r+1,'#19362e65');circle(c,x,y,r,on?'#b9e88a':'#234a3d','#fff7e3',sel?2.5:1.8);c.save();c.translate(x,y);c.scale(r/12,r/12);actionGlyph(c,a.type,0,0,on?'#183b2d':'#f8f5de');c.restore();if(on){circle(c,x+r*.72,y-r*.72,4.5,'#22644a','#fffbed',.6);line(c,[[x+r*.72-2,y-r*.72],[x+r*.72-.4,y-r*.72+1.5],[x+r*.72+2,y-r*.72-1.8]],'#fffbe8',1.1);}}}
function trafficPositions(level,g,opts){let t=opts.traffic;if(!t)return [];if(Array.isArray(t))return t;if(Array.isArray(t.vehicles))return t.vehicles;return [];}
function drawTraffic(c,level,g,opts,iso){for(const a of trafficPositions(level,g,opts)){const x=Number(a.x),y=Number(a.y);if(!Number.isFinite(x)||!Number.isFinite(y))continue;const kind=a.profile||a.type||a.kind||'car',heading=Number(a.heading??a.angle)||0,bus=kind==='bus'||kind==='transit'||kind==='tram',col=a.color||(bus?'#e7bf61':kind==='delivery'||kind==='truck'?'#d7c0a6':'#8daac1');const xx=(x+.5)*U,yy=(y+.5)*U;if(iso)isoCar(c,xx,yy,heading,col,bus?11:8,bus?27:19,bus);else car(c,xx,yy,heading,col,bus?11:8,bus?27:19,bus);}}
function drawSignals(c,opts,iso){const signals=opts.signals||opts.traffic?.signals||[];for(const s of signals){const x=(s.x+.23)*U,y=(s.y+.23)*U,[sx,sy]=iso?isoP(x,y,0):[x,y];line(c,[[sx,sy+4],[sx,sy-8]],'#334b42',1.4);round(c,sx-3,sy-14,6,10,1.6,'#23372f','#ece8d1',.5);circle(c,sx,sy-11.4,1.8,(s.vehicleGreen??s.green)?'#6c4541':'#ff826c');circle(c,sx,sy-6.8,1.8,(s.vehicleGreen??s.green)?'#9ce77e':'#4f7159');}}
function cursorMark(c,opts,iso){const cursor=opts.editorCursor;if(!cursor)return;const x=Number(cursor.x??cursor[0]),y=Number(cursor.y??cursor[1]);if(!Number.isInteger(x)||!Number.isInteger(y))return;const X=x*U,Y=y*U;if(iso)izpoly(c,[[X+1,Y+1,1],[X+U-1,Y+1,1],[X+U-1,Y+U-1,1],[X+1,Y+U-1,1]],'#bcec6e35','#ecfaad',2.7);else round(c,X+1,Y+1,U-2,U-2,4,'#bcec6e35','#ecfaad',2.7);}
function diagnosis(c,opts,iso){for(const tile of opts.diagnosisTiles||[]){const x=Number(tile[0]??tile.x),y=Number(tile[1]??tile.y);if(!Number.isFinite(x)||!Number.isFinite(y))continue;const X=x*U,Y=y*U;if(iso){izpoly(c,[[X+1,Y+1,1],[X+U-1,Y+1,1],[X+U-1,Y+U-1,1],[X+1,Y+U-1,1]],'#ffcf6e70','#ffe6a1',2.6);const [sx,sy]=isoP(X+20,Y+20);circle(c,sx,sy,9,'#d58c3a','#fff9d9',1.1);text(c,'!',sx,sy,12,'#fff9e2',800);}else{round(c,X+1,Y+1,U-2,U-2,5,'#ffcf6e70','#ffe6a1',2.6);circle(c,X+20,Y+20,9,'#d58c3a','#fff9d9',1.1);text(c,'!',X+20,Y+20,12,'#fff9e2',800)}}}
function weatherFX(c,width,height,opts){if(opts.weather!=='rain'&&opts.weather!=='snow')return;const now=(Number(opts.time)||0)/1000,motion=opts.animate!==0;let count=opts.weather==='rain'?Math.ceil(width*height/2800):Math.ceil(width*height/2300);c.save();for(let i=0;i<count;i++){let x=(rand(i,5,11)*width+(motion?now*(opts.weather==='rain'?40:9):0))%width,y=(rand(i,8,16)*height+(motion?now*(opts.weather==='rain'?136:17):0))%height;if(opts.weather==='rain')line(c,[[x,y],[x-3,y+9]],'#e8f4ff42',.8);else circle(c,x,y,1+rand(i,5,3)*1.3,'#fffdf5c3');}c.restore();}

function create(canvas){const c=canvas.getContext('2d',{alpha:false});if(!c)throw new Error('Canvas 2D required');let geo=null,cached=null,cachedKey='',lastWidth=0,lastHeight=0;
 function draw(level,ev,opts={}){if(!level||!level.grid?.length||!ev)return;const g=ev.grid||level.grid,W=g[0].length,H=g.length;const bounds=canvas.getBoundingClientRect?.()||{};const width=canvas.clientWidth||bounds.width||320,height=canvas.clientHeight||bounds.height||450,dpr=Math.max(1,Math.min(3,globalThis.devicePixelRatio||1));const bw=Math.max(1,Math.round(width*dpr)),bh=Math.max(1,Math.round(height*dpr));
 if(canvas.width!==bw)canvas.width=bw;if(canvas.height!==bh)canvas.height=bh;
 c.setTransform(bw/width,0,0,bh/height,0,0);c.imageSmoothingEnabled=true;
 if((opts.camera||opts.view||opts.projection)==='iso'){
 const p=climate(cityPalette(level),opts),pad=Math.max(9,Math.min(width,height)*.028),minX=-H*U*ISO_X,maxX=W*U*ISO_X,minY=-42,maxY=(W+H)*U*ISO_Y,scale=Math.max(.05,Math.min((width-pad*2)/(maxX-minX),(height-pad*2)/(maxY-minY))),ox=(width-(maxX+minX)*scale)/2,oy=(height-(maxY+minY)*scale)/2;geo={ox,oy,scale,w:W,h:H,width,height,iso:true};
 const bg=opts.daytime==='night'?mix(p.sky,'#1b3240',.82):p.sky;rect(c,0,0,width,height,bg);c.save();c.translate(ox,oy);c.scale(scale,scale);
 // physical slab and shadow establish dimensionality without altering the grid.
 const a=isoP(0,0),b=isoP(W*U,0),d=isoP(0,H*U),cc=isoP(W*U,H*U),depth=12;
 c.save();c.shadowColor='#14352b55';c.shadowBlur=10;c.shadowOffsetY=7;poly(c,[a,b,cc,d],p.paper);c.restore();
 poly(c,[d,cc,[cc[0],cc[1]+depth],[d[0],d[1]+depth]],dark(p.paper,.23),'#5f75644f',.8);poly(c,[b,cc,[cc[0],cc[1]+depth],[b[0],b[1]+depth]],dark(p.paper,.35),'#5f75644f',.8);
 const key='iso:'+level.id+':'+g.join('|')+':'+p.name+':'+(opts.weather||'clear')+':'+(opts.daytime||'day');
 if(cachedKey!==key||!cached){let layer=null;try{const cw=Math.ceil(maxX-minX+4),ch=Math.ceil(maxY-minY+4);layer=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(cw*2,ch*2):globalThis.document?.createElement?.('canvas');if(layer){layer.width=cw*2;layer.height=ch*2;const lc=layer.getContext('2d');lc.setTransform(2,0,0,2,-(minX-2)*2,-(minY-2)*2);isoScenery(lc,g,p,level,opts)}}catch(_){layer=null}cached=layer;cachedKey=key;}
 if(cached)c.drawImage(cached,minX-2,minY-2,cached.width/2,cached.height/2);else isoScenery(c,g,p,level,opts);
 drawTraffic(c,level,g,opts,true);drawSignals(c,opts,true);isoLabels(c,level,opts,scale);isoRoute(c,level,ev,opts,scale);diagnosis(c,opts,true);cursorMark(c,opts,true);if(opts.showActions!==false)isoActions(c,level,opts,scale);
 c.restore();weatherFX(c,width,height,opts);return;
 }

 const pad=Math.max(9,Math.min(width,height)*.025),scale=Math.max(.05,Math.min((width-pad*2)/(W*U),(height-pad*2)/(H*U)));const ox=(width-W*U*scale)/2,oy=(height-H*U*scale)/2;geo={ox,oy,scale,w:W,h:H,width,height};
 const p=climate(cityPalette(level),opts);rect(c,0,0,width,height,opts.daytime==='night'?mix(p.sky,'#1b3240',.82):p.sky);
 // Patterned border mimics an urban model on a tabletop.
 c.save();c.shadowColor='#27413745';c.shadowBlur=10;c.shadowOffsetY=4;round(c,ox-2,oy-2,W*U*scale+4,H*U*scale+4,5,'#f4ecd7','#fcf9ec',1);c.restore();
 c.save();c.translate(ox,oy);c.scale(scale,scale);
 c.beginPath();c.rect(0,0,W*U,H*U);c.clip();
 const key='top:'+level.id+':'+g.join('|')+':'+p.name+':'+(opts.weather||'clear')+':'+(opts.daytime||'day');
 if(cachedKey!==key||!cached){let layer=null;try{layer=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(W*U*2,H*U*2):globalThis.document?.createElement?.('canvas');if(layer){layer.width=W*U*2;layer.height=H*U*2;const lc=layer.getContext('2d');lc.setTransform(2,0,0,2,0,0);drawScenery(lc,g,p,level);}}catch(_){layer=null}cached=layer;cachedKey=key;}
 if(cached)c.drawImage(cached,0,0,W*U,H*U);else drawScenery(c,g,p,level);
 // Fine grid separation remains subtle and routes do not change collision bounds.
 for(let x=1;x<W;x++)line(c,[[x*U,0],[x*U,H*U]],'#213c3012',.35);for(let y=1;y<H;y++)line(c,[[0,y*U],[W*U,y*U]],'#213c3012',.35);
 if(opts.daytime==='night')rect(c,0,0,W*U,H*U,'#18304355');drawTraffic(c,level,g,opts,false);drawSignals(c,opts,false);drawRoutes(c,level,ev,opts);diagnosis(c,opts,false);cursorMark(c,opts,false);if(opts.showActions!==false)drawActions(c,level,opts,scale);c.restore();
 // thin neutral frame; no artificial in-game HUD text competes with map.
 round(c,ox-1,oy-1,W*U*scale+2,H*U*scale+2,3,null,'#879a8c88',1);
 weatherFX(c,width,height,opts);lastWidth=width;lastHeight=height;
 }
 function hit(x,y){if(!geo||!Number.isFinite(x)||!Number.isFinite(y))return null;let xx,yy;if(geo.iso){const dx=(x-geo.ox)/geo.scale,dy=(y-geo.oy)/geo.scale;xx=(dx/ISO_X+dy/ISO_Y)/2/U;yy=(dy/ISO_Y-dx/ISO_X)/2/U;}else{xx=(x-geo.ox)/(geo.scale*U);yy=(y-geo.oy)/(geo.scale*U);}if(xx<0||yy<0||xx>=geo.w||yy>=geo.h)return null;return {x:Math.floor(xx),y:Math.floor(yy)};}
 return {draw,hit};
}
window.KVRenderer={create};
})();
