/* Квартал 2.0 — fully local, accessible map editor. No external services. */
(function (global) {
  'use strict';
  const TILES = [
    ['#','Будівля','#bb977b','▦'], ['.','Зелень','#9dbd8c','●'],
    ['s','Тротуар','#ddd0b9','▤'], ['x','Перехід','#f7efda','▥'],
    ['r','Дорога','#62736d','═'], ['u','Спільна','#a8a596','≋'],
    ['b','Велосмуга','#6c9a7c','↔'], ['q','Автобусна','#b7836f','▣'],
    ['w','Вода','#83b4c4','≈'], ['v','Алея','#c1c9a1','◇'],
    ['t','Сходи','#d1b4a0','≡'], ['g','Огорожа','#647b5d','┼'],
    ['p','Паркування','#9d9c91','P'], ['d','Службова','#a2a4a0','⋯']
  ];
  const LABEL = Object.fromEntries(TILES.map(t=>[t[0],t[1]]));
  const TILESET = new Set(TILES.map(t=>t[0]));
  const PROFILES = {
    walk:{label:'Пішохід',style:'walk',color:'#a86a14',pass:'sxtvu'},
    wheel:{label:'Колісне крісло',style:'wheel',color:'#198696',pass:'sxvu'},
    bike:{label:'Велосипедист',style:'bike',color:'#367445',pass:'sxvbu'},
    delivery:{label:'Доставка',style:'delivery',color:'#a95d3e',pass:'rduq'},
    bus:{label:'Автобус',style:'bus',color:'#7953a7',pass:'ruq'}
  };
  const STORAGE='KV_SANDBOX_2', MAX_MAPS=18, MAX_RESIDENTS=12, MAX_HISTORY=48;
  const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clone=m=>JSON.parse(JSON.stringify(m));
  const short=(s,n,fallback='')=>typeof s==='string'?s.trim().slice(0,n)||fallback:fallback;
  const key=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function validCell(map,cell){return !!cell&&Array.isArray(cell)&&cell.length===2&&cell.every(Number.isInteger)&&cell[0]>=0&&cell[1]>=0&&cell[1]<map.grid.length&&cell[0]<map.grid[0].length;}
  function validateMap(raw) {
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return {ok:false,reason:'Невірна структура карти.'};
    const g=raw.grid;
    if(!Array.isArray(g)||g.length<5||g.length>20||typeof g[0]!=='string'||g[0].length<5||g[0].length>20)return {ok:false,reason:'Розмір має бути від 5×5 до 20×20.'};
    const w=g[0].length;
    if(g.some(row=>typeof row!=='string'||row.length!==w||[...row].some(c=>!TILESET.has(c))))return {ok:false,reason:'Карта містить невідомі клітинки або різну ширину рядків.'};
    if(!Array.isArray(raw.residents)||raw.residents.length>MAX_RESIDENTS)return {ok:false,reason:'Маршрутів може бути від 0 до 12.'};
    const result={name:short(raw.name,50,'Новий квартал'),grid:g.slice(),residents:[],theme:['old','modern','market','river'].includes(raw.theme)?raw.theme:'modern'};
    const ids=new Set();
    for (const r of raw.residents) {
      if(!r||typeof r!=='object'||!hasOwn(PROFILES,r.profile)||!validCell(result,r.start)||!validCell(result,r.goal))return {ok:false,reason:'Невірна точка або тип маршруту.'};
      const id=short(r.id,42,'');
      if(!id||ids.has(id))return {ok:false,reason:'Усі маршрути повинні мати різні ідентифікатори.'};
      ids.add(id);result.residents.push({id,name:short(r.name,38,PROFILES[r.profile].label),role:PROFILES[r.profile].label,profile:r.profile,start:r.start.slice(),goal:r.goal.slice(),maxSteps:999,required:true});
    }
    return {ok:true,map:result};
  }
  function example(width=12,height=10,blank=false){
    width=Math.max(5,Math.min(20,Math.round(Number(width)||12)));
    height=Math.max(5,Math.min(20,Math.round(Number(height)||10)));
    const x=Math.floor(width/2),y=Math.floor(height/2),rows=[];
    for(let yy=0;yy<height;yy++){let row='';for(let xx=0;xx<width;xx++){
      let c=blank?'.':'#';
      if(!blank){if(xx===x||yy===y)c='r';else if(xx===x-1||xx===x+1||yy===y-1||yy===y+1||xx===0||yy===0||xx===width-1||yy===height-1)c='s';else if(xx>x&&yy>y)c='.';if((xx===x&&yy===y+1)||(yy===y&&xx===x-1))c='x';}
      row+=c;
    }rows.push(row);}
    const residents=blank?[]:[{id:'r-walk',name:'До сусіднього будинку',role:'Пішохід',profile:'walk',start:[0,Math.max(0,y-1)],goal:[width-1,Math.max(0,y-1)],maxSteps:999,required:true},{id:'r-bus',name:'Міський автобус',role:'Автобус',profile:'bus',start:[x,0],goal:[width-1,y],maxSteps:999,required:true}];
    return {name:blank?'Чистий аркуш':'Мій квартал',grid:rows,residents,theme:'modern'};
  }
  function setTile(map,x,y,c){if(!TILESET.has(c)||!validCell(map,[x,y])||map.grid[y][x]===c)return false;map.grid[y]=map.grid[y].slice(0,x)+c+map.grid[y].slice(x+1);return true;}
  function levelFor(map){return {id:'sandbox-local',title:map.name,chapter:'Пісочниця',brief:'Власна карта',hint:'',lesson:'',grid:map.grid,budget:0,residents:map.residents,actions:[],landmarks:[],theme:map.theme};}
  function analyze(map,engine=global.KVEngine){
    const level=levelFor(map),ev=engine.evaluate(level,[]),cells=map.grid.length*map.grid[0].length,counts={};
    for(let row of map.grid)for(let t of row)counts[t]=(counts[t]||0)+1;
    const fraction=list=>Math.round(100*list.reduce((n,t)=>n+(counts[t]||0),0)/cells);
    const paths=ev.routes.filter(r=>r.reachable);
    const mean=paths.length?Math.round(paths.reduce((n,r)=>n+r.steps,0)/paths.length*10)/10:null;
    const flows=new Map();
    for(const r of paths)for(const [x,y] of r.path){const k=x+','+y;flows.set(k,(flows.get(k)||0)+1);}
    const peak=Math.max(0,...flows.values()),shared=[...flows.values()].filter(n=>n>1).length;
    return {level,ev,metrics:{cells,green:fraction(['.','v']),walkable:fraction(['s','x','t','v','u']),accessible:fraction(['s','x','v','u']),road:fraction(['r','q','d','u']),mean,peak,shared,reachable:paths.length,total:ev.routes.length}};
  }
  function route(map,profile='walk',name=''){
    if(!hasOwn(PROFILES,profile)||map.residents.length>=MAX_RESIDENTS)return null;
    const pass=PROFILES[profile].pass,coords=[];
    for(let y=0;y<map.grid.length;y++)for(let x=0;x<map.grid[0].length;x++)if(pass.includes(map.grid[y][x]))coords.push([x,y]);
    return {id:key(),name:short(name,38,PROFILES[profile].label+' '+(map.residents.length+1)),role:PROFILES[profile].label,profile,start:coords[0]||[0,0],goal:coords[coords.length-1]||[map.grid[0].length-1,map.grid.length-1],maxSteps:999,required:true};
  }
  function readStore(){
    let value={draft:null,maps:[],view:'top'};
    try{let raw=JSON.parse(localStorage.getItem(STORAGE)||'null');if(!raw||typeof raw!=='object')return value;let d=validateMap(raw.draft);if(d.ok)value.draft=d.map;value.view=raw.view==='iso'?'iso':'top';
      if(Array.isArray(raw.maps))for(const m of raw.maps.slice(0,MAX_MAPS)){let checked=validateMap(m?.map);if(checked.ok&&typeof m.id==='string'&&m.id.length<=60&&!value.maps.some(a=>a.id===m.id))value.maps.push({id:m.id,map:checked.map,updated:typeof m.updated==='number'?m.updated:0});}
    }catch(_){}return value;
  }
  let session=null;
  function open({onExit=()=>{}}={}){
    close();const root=document.getElementById('app');if(!root||!global.KVEngine||!global.KVRenderer)return false;
    const saved=readStore();
    let map=saved.draft||example(),maps=saved.maps,history=[],brush='s',mode='brush',selected=map.residents[0]?.id||null,cursor={x:0,y:0},view=saved.view,showRoutes=true,renderer=null,observer=null,canvas=null,stage=null,raf=0,drag=null,dead=false,trafficRun=null,trafficFrame=0;
    const listeners=[];
    const listen=(el,event,fn,opts)=>{if(!el)return;el.addEventListener(event,fn,opts);listeners.push(()=>el.removeEventListener(event,fn,opts));};
    const persist=()=>{try{localStorage.setItem(STORAGE,JSON.stringify({draft:map,maps,view}));return true;}catch(_){status('Не вдалося зберегти. Експортуйте карту, щоб не втратити її.');return false;}};
    const sound=n=>{try{global.KVSound?.unlock();global.KVSound?.play(n);}catch(_){}};
    function status(text){const el=root.querySelector('#sb-status');if(el)el.textContent=text;}
    function resetCursor(){cursor.x=Math.min(cursor.x,map.grid[0].length-1);cursor.y=Math.min(cursor.y,map.grid.length-1);}
    function stopTraffic(clear=true){if(trafficFrame){cancelAnimationFrame(trafficFrame);trafficFrame=0;}if(clear){trafficRun=null;const info=root.querySelector('#sb-traffic-result');if(info)info.textContent='Запустіть модель руху для поточної карти.';}const b=root.querySelector('[data-sb-action="traffic"]');if(b)b.textContent='▶ Моделювати рух';}
    function snapshot(){stopTraffic();history.push(clone(map));if(history.length>MAX_HISTORY)history.shift();}
    function draw(){if(dead||!renderer||!canvas?.isConnected)return;const a=analyze(map);renderer.draw(a.level,a.ev,{view,projection:view,camera:view,editorCursor:cursor,showRoutes,selectedResidentId:selected,activeIds:[],running:false,time:0,animate:0,before:false,traffic:trafficRun?global.KVTraffic?.sample(trafficRun.level,trafficRun.ev,trafficRun.elapsed,trafficRun.period):undefined});const r=map.residents.find(x=>x.id===selected);let current=root.querySelector('#sb-cursor');if(current)current.textContent='Клітинка '+(cursor.x+1)+', '+(cursor.y+1)+' · '+LABEL[map.grid[cursor.y][cursor.x]]+(mode==='start'?' · виберіть початок':mode==='goal'?' · виберіть фініш':'');let panel=root.querySelector('#sb-metrics');if(panel)panel.innerHTML=metricsMarkup(a.metrics);let routes=root.querySelector('#sb-routes');if(routes)routes.innerHTML=routeMarkup(a.ev.routes);let undo=root.querySelector('[data-sb-action="undo"]');if(undo)undo.disabled=!history.length;
      const choice=root.querySelector('#sb-route-select');if(choice&&r)choice.value=r.id;const profileChoice=root.querySelector('#sb-edit-profile');if(profileChoice){profileChoice.disabled=!r;if(r)profileChoice.value=r.profile;}
      const start=root.querySelector('[data-sb-action="start"]'),goal=root.querySelector('[data-sb-action="goal"]');
      if(start){start.disabled=!r;start.setAttribute('aria-pressed',String(mode==='start'));}if(goal){goal.disabled=!r;goal.setAttribute('aria-pressed',String(mode==='goal'));}
      for(const btn of root.querySelectorAll('[data-sb-brush]'))btn.setAttribute('aria-pressed',String(mode==='brush'&&btn.dataset.sbBrush===brush));
    }
    function queueDraw(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw();});}
    function metricsMarkup(m){const metric=(v,l)=>'<div><strong>'+escape(v)+'</strong><span>'+escape(l)+'</span></div>';return metric(m.reachable+'/'+m.total,'Доступні маршрути')+metric(m.mean===null?'—':m.mean,'Середня довжина, кроків')+metric(m.accessible+'%','Безбар’єрні клітинки')+metric(m.green+'%','Зелень і алеї')+metric(m.road+'%','Дорожня мережа')+metric(m.peak,'Макс. маршрутів у клітинці');}
    function routeMarkup(routes){if(!map.residents.length)return '<p class="sb-empty">Додайте свого першого мешканця або транспортний маршрут.</p>';return map.residents.map(r=>{const result=routes.find(a=>a.id===r.id);return '<div class="sb-route '+(selected===r.id?'selected':'')+'"><button type="button" data-sb-route="'+escape(r.id)+'" aria-pressed="'+String(selected===r.id)+'"><span class="sb-route-dot" style="--sb-route:'+PROFILES[r.profile].color+'"></span><span><strong>'+escape(r.name)+'</strong><small>'+escape(PROFILES[r.profile].label)+' · '+(r.start[0]+1)+','+(r.start[1]+1)+' → '+(r.goal[0]+1)+','+(r.goal[1]+1)+'</small></span><span class="sb-path '+(result?.reachable?'ok':'bad')+'">'+(result?.reachable?result.steps+' кроків':'Немає шляху')+'</span></button><button class="sb-del" type="button" data-sb-remove="'+escape(r.id)+'" aria-label="Видалити маршрут '+escape(r.name)+'">×</button></div>';}).join('');}
    function selectOptions(){return map.residents.map(r=>'<option value="'+escape(r.id)+'" '+(r.id===selected?'selected':'')+'>'+escape(r.name)+'</option>').join('');}
    function savedOptions(){return maps.map(m=>'<option value="'+escape(m.id)+'">'+escape(m.map.name)+' · '+m.map.grid[0].length+'×'+m.map.grid.length+'</option>').join('');}
    function render(){if(dead)return;stopTraffic();const w=map.grid[0].length,h=map.grid.length;root.dataset.screen='sandbox';
      if(observer){observer.disconnect();observer=null;}root.innerHTML='<section class="sb"><header class="sb-head"><button type="button" class="sb-back" data-sb-action="exit" aria-label="До головного меню">← <span>Головна</span></button><div class="sb-brand"><img src="brand.svg" alt=""><div><span>КВАРТАЛ / ЛАБОРАТОРІЯ</span><h1>Пісочниця</h1></div></div><div class="sb-saved"><span class="sb-local-dot"></span> Локальна карта</div></header><div class="sb-intro"><div><span class="sb-kicker">СВОБОДА ПЛАНУВАННЯ</span><h2>Місто у твоїх руках.</h2><p>Створи вулиці й квартали, додай мешканців та перевір, як вони дістаються до своїх цілей.</p></div><div class="sb-controls"><button type="button" data-sb-action="undo">↶ Скасувати</button><button type="button" data-sb-action="reset">↻ Почати заново</button></div></div><div class="sb-grid"><main class="sb-main"><div class="sb-map-card"><div class="sb-map-head"><label class="sb-name-label" for="sb-name"><span>НАЗВА КАРТИ</span><input id="sb-name" value="'+escape(map.name)+'" maxlength="50" aria-label="Назва карти"></label><div class="sb-map-view"><span>'+w+'×'+h+'</span><button type="button" data-sb-view="top" aria-pressed="'+(view==='top')+'">2D</button><button type="button" data-sb-view="iso" aria-pressed="'+(view==='iso')+'">Ізо</button></div></div><div class="sb-stage"><canvas id="sb-canvas" tabindex="0" role="application" aria-label="Редактор клітинок. Стрілки переміщують курсор, пробіл або Enter застосовує обраний інструмент."></canvas></div><div class="sb-map-foot"><span id="sb-cursor" aria-live="polite"></span><label><input type="checkbox" id="sb-show-routes" '+(showRoutes?'checked':'')+'> Маршрути</label></div><div class="sb-keyboard" aria-label="Клавіатурний інструмент"><span>Курсор</span><div><button type="button" data-sb-move="-1,0" aria-label="Ліворуч">←</button><button type="button" data-sb-move="0,-1" aria-label="Вгору">↑</button><button type="button" data-sb-move="0,1" aria-label="Вниз">↓</button><button type="button" data-sb-move="1,0" aria-label="Праворуч">→</button><button type="button" class="sb-primary" data-sb-action="apply">Застосувати</button></div></div></div><section class="sb-card sb-brushes"><div class="sb-card-title"><div><span>01 / РЕДАКТОР</span><h3>Інструменти</h3></div><p>Обери тип і торкайся клітинок.</p></div><div class="sb-palette">'+TILES.map(t=>'<button type="button" data-sb-brush="'+escape(t[0])+'" aria-pressed="'+(mode==='brush'&&brush===t[0])+'"><span class="sb-swatch" style="--sb-color:'+t[2]+'">'+escape(t[3])+'</span><span>'+escape(t[1])+'</span></button>').join('')+'</div></section><section class="sb-card sb-stats"><div class="sb-card-title"><div><span>02 / АНАЛІТИКА</span><h3>Показники кварталу</h3></div></div><div class="sb-metrics" id="sb-metrics"></div><p class="sb-note">Довжина — кроки сітки, не метри. Перетин маршрутів не є прогнозом руху чи заторів.</p><div class="sb-traffic"><div class="sb-card-title"><div><span>МОДЕЛЬ РУХУ</span><h3>Трафік кварталу</h3></div></div><div class="sb-traffic-controls"><label>Попит<select id="sb-period"><option value="peak">Година пік</option><option value="offpeak">Міжпік</option></select></label><button type="button" class="sb-primary" data-sb-action="traffic">▶ Моделювати рух</button></div><div class="sb-traffic-result" id="sb-traffic-result">Запустіть модель руху для поточної карти.</div><p class="sb-note">60 модельних секунд, анімація 4×. Демонстраційна модель попиту, не транспортний прогноз.</p></div></section></main><aside class="sb-side"><section class="sb-card"><div class="sb-card-title"><div><span>03 / МЕШКАНЦІ</span><h3>Маршрути</h3></div><span class="sb-number">'+map.residents.length+'/12</span></div><form id="sb-route-form"><label>Ім’я / призначення<input name="name" maxlength="38" placeholder="Наприклад, до школи"></label><label>Тип пересування<select name="profile">'+Object.entries(PROFILES).map(([k,v])=>'<option value="'+k+'">'+v.label+'</option>').join('')+'</select></label><button class="sb-primary" type="submit" '+(map.residents.length>=MAX_RESIDENTS?'disabled':'')+'>＋ Додати маршрут</button></form><div id="sb-routes" class="sb-routes"></div><div class="sb-edit-route"><label for="sb-route-select">Редагувати маршрут</label><select id="sb-route-select" '+(!map.residents.length?'disabled':'')+'><option value="" '+(!selected?'selected':'')+'>Оберіть маршрут</option>'+selectOptions()+'</select><label for="sb-edit-profile">Тип вибраного маршруту</label><select id="sb-edit-profile" '+(!selected?'disabled':'')+'>'+Object.entries(PROFILES).map(([k,v])=>'<option value="'+k+'" '+(map.residents.find(r=>r.id===selected)?.profile===k?'selected':'')+'>'+v.label+'</option>').join('')+'</select><div><button type="button" data-sb-action="start" aria-pressed="'+(mode==='start')+'" '+(!selected?'disabled':'')+'>◎ Початок</button><button type="button" data-sb-action="goal" aria-pressed="'+(mode==='goal')+'" '+(!selected?'disabled':'')+'>⚑ Фініш</button></div><p class="sb-note">Після вибору початку чи фінішу торкніться клітинки на карті.</p></div></section><section class="sb-card"><div class="sb-card-title"><div><span>04 / ТВОЇ КАРТИ</span><h3>Зберігання</h3></div><span class="sb-number">'+maps.length+'/'+MAX_MAPS+'</span></div><button type="button" data-sb-action="save" class="sb-primary sb-wide">Зберегти іменовану карту</button><label>Збережені карти<select id="sb-load" '+(!maps.length?'disabled':'')+'><option value="">Оберіть карту</option>'+savedOptions()+'</select></label><div class="sb-file-actions"><button type="button" data-sb-action="load" '+(!maps.length?'disabled':'')+'>Відкрити</button><button type="button" data-sb-action="delete" '+(!maps.length?'disabled':'')+'>Видалити</button></div><div class="sb-rule"></div><label>Розмір нової карти<select id="sb-size"><option value="10,10">10×10</option><option value="12,10" selected>12×10</option><option value="14,12">14×12</option><option value="16,14">16×14</option><option value="20,20">20×20</option></select></label><div class="sb-file-actions"><button type="button" data-sb-action="new">Нова схема</button><button type="button" data-sb-action="blank">Чиста карта</button></div><div class="sb-rule"></div><div class="sb-file-actions"><button type="button" data-sb-action="export">↓ JSON</button><label class="sb-file">↑ Імпорт JSON<input type="file" id="sb-import" accept=".json,application/json"></label></div><p class="sb-note">Карти доступні у цьому браузері. Експорт створює переносну резервну копію.</p></section></aside></div><div class="sb-status" id="sb-status" role="status" aria-live="polite"></div></section>';
      canvas=root.querySelector('#sb-canvas');stage=root.querySelector('.sb-stage');renderer=global.KVRenderer.create(canvas);
      if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(queueDraw);observer.observe(stage);}
      queueDraw();status('Редагування готове.');
    }
    function commit(){persist();queueDraw();}
    function apply(cell,fromDrag=false){
      if(!validCell(map,[cell.x,cell.y]))return false;
      cursor={x:cell.x,y:cell.y};
      if(mode==='brush'){
        if(map.grid[cell.y][cell.x]===brush){queueDraw();return false;}
        if(!fromDrag)snapshot();setTile(map,cell.x,cell.y,brush);
      }else{
        let r=map.residents.find(r=>r.id===selected);if(!r){mode='brush';queueDraw();return false;}
        if(r[mode][0]===cell.x&&r[mode][1]===cell.y){mode='brush';queueDraw();return false;}
        snapshot();r[mode]=[cell.x,cell.y];mode='brush';status('Точку маршруту оновлено.');
      }
      if(!fromDrag){sound('place');commit();}else queueDraw();
      return true;
    }
    function move(dx,dy){cursor.x=Math.max(0,Math.min(map.grid[0].length-1,cursor.x+dx));cursor.y=Math.max(0,Math.min(map.grid.length-1,cursor.y+dy));queueDraw();}
    function hit(ev){if(!canvas||!renderer)return null;const box=canvas.getBoundingClientRect();return renderer.hit(ev.clientX-box.left,ev.clientY-box.top);}
    function endDrag(){if(!drag)return;if(drag.changed)commit();drag=null;}
    function switchMap(next){snapshot();map=clone(next);selected=map.residents[0]?.id||null;mode='brush';cursor={x:0,y:0};persist();render();}
    function chooseSize(){const pair=(root.querySelector('#sb-size')?.value||'12,10').split(',').map(Number);return pair.length===2?pair:[12,10];}
    function showTrafficMetrics(t){const el=root.querySelector('#sb-traffic-result');if(!el)return;const m=t.metrics,progress=t.elapsed>=59999?60:Math.floor(Math.min(60,t.elapsed/1000));el.innerHTML='<div class="sb-sim-progress"><span>'+progress+' / 60 модел. с</span><progress max="60" value="'+progress+'"></progress></div><div class="sb-metrics">'+[['Завершені поїздки',m.vehicleTrips],['Автобусні поїздки',m.busTrips],['Сер. затримка, модел. с',m.delay],['Макс. черга',m.maxQueue],['Необслугований попит',m.unserved],['Конфлікти руху',m.conflicts]].map(([label,val])=>'<div><strong>'+escape(val??'—')+'</strong><span>'+escape(label)+'</span></div>').join('')+'</div>';}
    function traffic(which){
      if(!global.KVTraffic){status('Модель руху недоступна.');return;}
      if(trafficFrame){stopTraffic(false);status('Моделювання призупинено.');return;}
      const period=root.querySelector('#sb-period')?.value==='offpeak'?'offpeak':'peak',a=analyze(map);
      let metrics=global.KVTraffic.analyze(a.level,a.ev,period);trafficRun={level:a.level,ev:a.ev,period,metrics,elapsed:0,start:global.performance?.now?.()||Date.now()};
      const button=root.querySelector('[data-sb-action="traffic"]');
      const reduced=global.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||false;
      if(reduced){trafficRun.elapsed=59999;showTrafficMetrics(trafficRun);queueDraw();return;}
      if(button)button.textContent='Ⅱ Призупинити';showTrafficMetrics(trafficRun);sound('scan');
      function tick(now){if(dead||!trafficRun)return;let t=trafficRun;t.elapsed=Math.max(0,Math.min(59999,(now-t.start)*4));if(!Number.isFinite(t.elapsed))t.elapsed=0;renderer.draw(t.level,t.ev,{view,projection:view,camera:view,editorCursor:cursor,showRoutes,selectedResidentId:selected,activeIds:[],running:false,time:t.elapsed,animate:0,before:false,traffic:global.KVTraffic.sample(t.level,t.ev,t.elapsed,t.period)});showTrafficMetrics(t);if(t.elapsed<59999)trafficFrame=requestAnimationFrame(tick);else{trafficFrame=0;if(button)button.textContent='↻ Повторити';status('Моделювання завершено.');}}
      trafficFrame=requestAnimationFrame(tick);
    }
    function action(which){
      if(dead)return;
      if(which==='exit'){persist();close();onExit();return;}
      if(which==='traffic'){traffic(which);return;}
      if(which==='undo'){if(!history.length)return;map=history.pop();if(!map.residents.some(r=>r.id===selected))selected=map.residents[0]?.id||null;mode='brush';resetCursor();persist();sound('undo');render();return;}
      if(which==='apply'){apply(cursor);return;}
      if(which==='start'||which==='goal'){if(selected){mode=which;sound('tap');queueDraw();status(which==='start'?'Виберіть початкову клітинку.':'Виберіть клітинку фінішу.');}return;}
      if(which==='reset'||which==='new'||which==='blank'){if(!global.confirm('Створити нову карту? Поточну можна відновити дією «Скасувати».'))return;const size=which==='reset'?[map.grid[0].length,map.grid.length]:chooseSize();switchMap(example(size[0],size[1],which==='blank'));return;}
      if(which==='save'){let n=short(root.querySelector('#sb-name')?.value,50,'Мій квартал');map.name=n;
        let i=maps.findIndex(m=>m.map.name===n);if(i>=0&&!global.confirm('Оновити збережену карту «'+n+'»?'))return;
        if(i<0&&maps.length>=MAX_MAPS){status('Досягнуто ліміту збережених карт. Видаліть непотрібну або експортуйте.');return;}
        if(i>=0)maps[i]={id:maps[i].id,map:clone(map),updated:Date.now()};else maps.unshift({id:key(),map:clone(map),updated:Date.now()});if(persist()){sound('success');render();status('Карта «'+n+'» збережена.');}return;
      }
      let savedId=root.querySelector('#sb-load')?.value;let found=maps.find(m=>m.id===savedId);
      if(which==='load'){if(!found){status('Оберіть збережену карту.');return;}switchMap(found.map);status('Карта відкрита.');return;}
      if(which==='delete'){if(!found){status('Оберіть карту.');return;}if(!global.confirm('Видалити збережену карту «'+found.map.name+'»?'))return;maps=maps.filter(m=>m.id!==found.id);persist();render();status('Збережену копію видалено.');return;}
      if(which==='export'){try{const blob=new Blob([JSON.stringify({schema:'kvartal-sandbox/2',...map},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='kvartal-map.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('JSON підготовлено до завантаження.');}catch(_){status('Експорт недоступний у цьому браузері.');}return;}
    }
    // Delegated events stay attached to the editor root, independent from content re-renders.
    listen(root,'click',e=>{const el=e.target.closest?.('button');if(!el||!root.contains(el))return;const d=el.dataset;
      if(d.sbAction){action(d.sbAction);return;}
      if(d.sbBrush){brush=d.sbBrush;mode='brush';sound('tap');queueDraw();return;}
      if(d.sbMove){const [x,y]=d.sbMove.split(',').map(Number);move(x,y);return;}
      if(d.sbView){view=d.sbView==='iso'?'iso':'top';persist();for(const b of root.querySelectorAll('[data-sb-view]'))b.setAttribute('aria-pressed',String(b.dataset.sbView===view));queueDraw();return;}
      if(d.sbRoute){selected=d.sbRoute;mode='brush';queueDraw();return;}
      if(d.sbRemove){snapshot();map.residents=map.residents.filter(r=>r.id!==d.sbRemove);if(selected===d.sbRemove)selected=map.residents[0]?.id||null;mode='brush';persist();render();return;}
    });
    listen(root,'submit',e=>{if(e.target.id!=='sb-route-form')return;e.preventDefault();const f=e.target,entry=route(map,f.elements.profile.value,f.elements.name.value);if(!entry){status('Досягнуто ліміту маршрутів.');return;}snapshot();map.residents.push(entry);selected=entry.id;mode='start';persist();sound('place');render();status('Виберіть початок нового маршруту.');});
    listen(root,'change',async e=>{const el=e.target;if(el.id==='sb-name'){map.name=short(el.value,50,'Мій квартал');el.value=map.name;persist();}
      else if(el.id==='sb-route-select'){selected=el.value||null;mode='brush';queueDraw();}else if(el.id==='sb-edit-profile'){let r=map.residents.find(r=>r.id===selected);if(r&&hasOwn(PROFILES,el.value)&&r.profile!==el.value){snapshot();r.profile=el.value;r.role=PROFILES[el.value].label;commit();status('Тип маршруту змінено. Перевірте доступність точок.');}}
      else if(el.id==='sb-show-routes'){showRoutes=el.checked;queueDraw();}else if(el.id==='sb-period'){stopTraffic();queueDraw();}
      else if(el.id==='sb-import'){let f=el.files?.[0];if(!f)return;try{if(f.size>250000)throw Error('Файл перевищує 250 КБ.');let raw=JSON.parse(await f.text());let checked=validateMap(raw);if(!checked.ok)throw Error(checked.reason);if(dead)return;switchMap(checked.map);status('Карта імпортована. Можна скасувати імпорт.');}catch(err){if(!dead)status('Імпорт не виконано: '+(err.message||'помилка'));}finally{el.value='';}}
    });
    listen(root,'keydown',e=>{if(e.target!==canvas)return;const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(directions[e.key]){e.preventDefault();move(...directions[e.key]);}else if(e.key==='Enter'||e.key===' '){e.preventDefault();apply(cursor);}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();action('undo');}});
    listen(root,'pointerdown',e=>{if(e.target!==canvas||e.button>0)return;const c=hit(e);if(!c)return;e.preventDefault();canvas.focus({preventScroll:true});if(mode!=='brush'){apply(c);return;}snapshot();drag={pointer:e.pointerId,changed:false,last:null};try{canvas.setPointerCapture(e.pointerId);}catch(_){}let changed=apply(c,true);drag.changed=changed;drag.last=c;if(changed)sound('place');});
    listen(root,'pointermove',e=>{if(e.target!==canvas||!drag||drag.pointer!==e.pointerId)return;const c=hit(e);if(!c)return;let a=drag.last||c,dx=Math.abs(c.x-a.x),dy=Math.abs(c.y-a.y),sx=Math.sign(c.x-a.x),sy=Math.sign(c.y-a.y),err=dx-dy;
      // Bresenham fills skipped cells during fast pointer movement.
      let x=a.x,y=a.y;for(let guard=0;guard<45;guard++){if(apply({x,y},true))drag.changed=true;if(x===c.x&&y===c.y)break;let k=2*err;if(k>-dy){err-=dy;x+=sx;}if(k<dx){err+=dx;y+=sy;}}drag.last=c;});
    const finish=e=>{if(drag&&drag.pointer===e.pointerId){if(!drag.changed&&history.length)history.pop();endDrag();queueDraw();}};
    listen(root,'pointerup',finish);listen(root,'pointercancel',finish);listen(root,'lostpointercapture',finish);listen(global,'resize',queueDraw);
    session={close:()=>{dead=true;if(trafficFrame)cancelAnimationFrame(trafficFrame);trafficRun=null;if(observer)observer.disconnect();if(raf)cancelAnimationFrame(raf);if(drag?.changed)persist();listeners.forEach(fn=>fn());session=null;}};
    render();return true;
  }
  function close(){if(session)session.close();}
  global.KVSandbox={open,close,validateMap,example,setTile,analyze,route,levelFor};
})(window);
