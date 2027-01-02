import {pinch} from './pinch.js?v=6512';
import {complete,emptyHole,newPark,readParks,savePark,deletePark,fetchMetrix,importParkJSON,normalizePark} from './park-store.js?v=6512';
import {merc,unmerc,viewport,tileURL,credit} from './map-layer.js?v=6512';
import {distance} from './core.js?v=6512';
export function initParkEditor({getLayer,setLayer,onSaved}){
 const $=id=>document.getElementById(id);
 let draft=null,selected=0,target='tee',center=[55.70429,37.55693],zoom=17,drag=null,fix=null,gpsToken=0,dirty=false,tilesKey='',importing=false;
 const map=$('editorMap'),tileDiv=$('editorTiles'),canvas=$('editorOverlay');
 const status=t=>{$('parkStatus').textContent=t};
 function open(p){draft=p?JSON.parse(JSON.stringify(p)):newPark();selected=0;target='tee';dirty=false;fix=null;gpsToken++;$('parkName').value=draft.name;const point=draft.holes.find(h=>h.tee||h.basket);center=(point?.tee??point?.basket??[55.70429,37.55693]).slice();zoom=17;$('parkEditor').showModal();status('Нажмите на карту или используйте GPS.');refresh();if(!point)locate(false)}
 function setTarget(t){gpsToken++;target=t;refresh()}
 function refresh(){if(!draft)return;const h=draft.holes[selected];$('parkHole').textContent='ТИ '+h.number+' · '+(selected+1)+'/'+draft.holes.length;$('parkPar').value=String(h.par);
 $('editTee').textContent='ТИ '+(h.tee?'✓':'＋');$('editBasket').textContent='Корзина '+(h.basket?'✓':'＋');$('editTee').setAttribute('aria-pressed',String(target==='tee'));$('editBasket').setAttribute('aria-pressed',String(target==='basket'));$('parkLength').textContent=h.tee&&h.basket?Math.round(distance(h.tee,h.basket))+' м по координатам':'Расстояние после двух точек';
 $('parkCounts').textContent=draft.holes.filter(x=>x.tee&&x.basket&&distance(x.tee,x.basket)>=1).length+' / '+draft.holes.length+' готовы';$('parkRemove').disabled=draft.holes.length<=1;$('parkAdd').disabled=draft.holes.length>=100;$('parkClear').disabled=!h[target];$('parkDelete').hidden=!readParks().some(p=>p.id===draft.id);
 $('parkList').replaceChildren(...draft.holes.map((h,i)=>{const b=document.createElement('button');b.type='button';b.textContent=h.number+(h.tee&&h.basket?' ✓':' ·');b.setAttribute('aria-pressed',String(i===selected));b.onclick=()=>choose(i);return b}));$('parkLayer').textContent=getLayer()==='satellite'?'Карта':'Спутник';draw()}
 function choose(i){gpsToken++;selected=(i+draft.holes.length)%draft.holes.length;const h=draft.holes[selected];target=h.tee&&!h.basket?'basket':'tee';if(h[target]||h.tee||h.basket)center=(h[target]??h.tee??h.basket).slice();refresh()}
 function place(point){gpsToken++;const h=draft.holes[selected];h[target]=point.slice();h.lengthSource='gps';h.length=h.tee&&h.basket?Math.round(distance(h.tee,h.basket)):0;dirty=true;status((target==='tee'?'ТИ':'Корзина')+' отмечена. '+(h.tee&&h.basket?'Можно сохранять или добавить отрезок.':'Выберите вторую точку.'));if(target==='tee'&&!h.basket)target='basket';refresh()}
 function draw(){if(!draft||!$('parkEditor').open)return;const w=map.clientWidth,h=map.clientHeight;if(!w||!h)return;const v=viewport(center,zoom,w,h),tx=Math.floor(v.left/256),ty=Math.floor(v.top/256),nx=Math.ceil((v.left+w)/256),ny=Math.ceil((v.top+h)/256),key=[getLayer(),zoom,tx,ty,nx,ny].join(':');if(key!==tilesKey){tilesKey=key;tileDiv.replaceChildren();for(let x=tx;x<nx;x++)for(let y=ty;y<ny;y++){if(y<0||y>=2**zoom)continue;const im=new Image();im.alt='';im.dataset.x=x;im.dataset.y=y;im.src=tileURL(getLayer(),zoom,x,y);tileDiv.append(im)}}for(const im of tileDiv.children){im.style.left=(+im.dataset.x*256-v.left)+'px';im.style.top=(+im.dataset.y*256-v.top)+'px'}
 const r=Math.min(globalThis.devicePixelRatio||1,2),g=canvas.getContext('2d');canvas.width=w*r;canvas.height=h*r;g.scale(r,r);
 function dot(p,color,label,active){const [x,y]=v.project(p);g.beginPath();g.arc(x,y,active?12:8,0,Math.PI*2);g.fillStyle=color;g.fill();g.strokeStyle=active?'#fff':'#142127';g.lineWidth=active?3:2;g.stroke();g.font='bold 11px system-ui';g.textAlign='center';g.fillStyle='#13202a';g.fillText(label,x,y+4)}
 draft.holes.forEach((p,i)=>{const active=i===selected;if(p.tee&&p.basket){g.beginPath();g.moveTo(...v.project(p.tee));g.lineTo(...v.project(p.basket));g.strokeStyle=active?'#cbff58':'#caff5880';g.lineWidth=active?3:1.5;g.stroke()}if(p.tee)dot(p.tee,'#caff58',p.number,active&&target==='tee');if(p.basket)dot(p.basket,'#50e5ff',p.number,active&&target==='basket')});if(fix){const xy=v.project(fix.point),radius=fix.accuracy/(156543.03392*Math.cos(fix.point[0]*Math.PI/180)/2**zoom);g.beginPath();g.arc(...xy,Math.min(1000,radius),0,7);g.fillStyle='#2196ff22';g.fill();dot(fix.point,'#2196ff','',false)}credit($('editorCredit'),getLayer());
 }
 function locate(mark){if(!navigator.geolocation){status('Геолокация недоступна');return}const t=++gpsToken;const i=selected,kind=target;status('Получаем GPS…');navigator.geolocation.getCurrentPosition(p=>{if(t!==gpsToken||!$('parkEditor').open)return;fix={point:[p.coords.latitude,p.coords.longitude],accuracy:p.coords.accuracy};center=fix.point.slice();zoom=18;
 if(mark){if(i!==selected||kind!==target){status('Цель изменилась — нажмите GPS ещё раз');refresh();return}if(fix.accuracy>20&&!confirm('Точность GPS ±'+Math.round(fix.accuracy)+' м. Всё равно отметить?')){status('GPS ±'+Math.round(fix.accuracy)+' м. Переместите карту или повторите.');refresh();return}place(fix.point);status('Точка записана по GPS ±'+Math.round(fix.accuracy)+' м')}else{status('GPS ±'+Math.round(fix.accuracy)+' м · выберите точку на карте');refresh()}
 },e=>{if(t===gpsToken&&$('parkEditor').open)status('GPS: '+e.message+'. Можно поставить точку на карте.')},{enableHighAccuracy:true,timeout:15000,maximumAge:0})}
 map.onpointerdown=e=>{if(e.target.closest('button,a'))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,origin:merc(center,zoom),moved:false};map.setPointerCapture(e.pointerId)};
 map.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>6)drag.moved=true;if(drag.moved){gpsToken++;center=unmerc([drag.origin[0]-dx,drag.origin[1]-dy],zoom);draw()}};
 map.onpointerup=e=>{if(!drag||drag.id!==e.pointerId)return;const a=drag;drag=null;if(!a.moved){const rect=map.getBoundingClientRect();place(viewport(center,zoom,map.clientWidth,map.clientHeight).point(e.clientX-rect.left,e.clientY-rect.top))}};map.onpointercancel=()=>drag=null;
 pinch(map,()=>({z:zoom,center:merc(center,zoom)}),(z,c)=>{gpsToken++;zoom=z;center=unmerc(c,z);draw()});
 function changeZoom(n){zoom=Math.max(3,Math.min(19,zoom+n));draw()}
 map.onwheel=e=>{e.preventDefault();changeZoom(e.deltaY<0?1:-1)};
 $('parkZoomIn').onclick=()=>changeZoom(1);$('parkZoomOut').onclick=()=>changeZoom(-1);$('parkGpsCenter').onclick=()=>locate(false);$('parkGpsMark').onclick=()=>locate(true);$('parkCenterMark').onclick=()=>place(center);
 $('parkLayer').onclick=()=>{setLayer(getLayer()==='satellite'?'street':'satellite');refresh()};$('editTee').onclick=()=>setTarget('tee');$('editBasket').onclick=()=>setTarget('basket');$('parkPrev').onclick=()=>choose(selected-1);$('parkNext').onclick=()=>choose(selected+1);
 $('parkName').oninput=()=>{draft.name=$('parkName').value;dirty=true};$('parkPar').onchange=()=>{draft.holes[selected].par=Number($('parkPar').value);dirty=true;refresh()};
 $('parkAdd').onclick=()=>{if(draft.holes.length>=100)return;let n=1;while(draft.holes.some(h=>String(h.number)===String(n)))n++;draft.holes.push(emptyHole(n));dirty=true;choose(draft.holes.length-1);status('Поставьте ТИ нового отрезка')};
 $('parkRemove').onclick=()=>{if(draft.holes.length<=1||!confirm('Удалить этот отрезок?'))return;draft.holes.splice(selected,1);dirty=true;choose(Math.min(selected,draft.holes.length-1))};
 $('parkClear').onclick=()=>{draft.holes[selected][target]=null;draft.holes[selected].lengthSource='gps';draft.holes[selected].length=0;dirty=true;refresh()};
 $('parkSave').onclick=()=>{try{const p=savePark({...draft,name:$('parkName').value});dirty=false;draft=p;onSaved(p);status(complete(p)?'Парк сохранён и готов к навигации.':'Черновик сохранён. Заполните все точки перед запуском.');$('parkEditor').close()}catch(e){status(e.message)}};
 $('parkDelete').onclick=()=>{if(!confirm('Удалить сохранённый парк?'))return;try{deletePark(draft.id);dirty=false;onSaved(null);$('parkEditor').close()}catch(e){status(e.message)}};
 function close(){if(!dirty||confirm('Закрыть без сохранения изменений?'))$('parkEditor').close()}
 $('parkClose').onclick=close;$('parkEditor').addEventListener('cancel',e=>{e.preventDefault();close()});$('parkEditor').onclose=()=>{gpsToken++;draft=null;drag=null};
 $('parkShare').onclick=async()=>{
 try{const park=normalizePark({...draft,name:$('parkName').value});
 const files=[new File([JSON.stringify({schema:1,park})],park.id+'.json',{type:'application/json'})];
 if(navigator.canShare?.({files}))await navigator.share({files,title:park.name});
 else status('Отправка недоступна. Скачайте парк и отправьте файл.');
 }catch(e){if(e.name!=='AbortError')status(e.message)}
 };
 $('parkExport').onclick=()=>{try{const park=normalizePark({...draft,name:$('parkName').value});const blob=new Blob([JSON.stringify({schema:1,park},null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=park.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}catch(e){status(e.message)}};
 $('parkImportFile').onchange=async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>1000000)throw Error('Файл слишком большой');const p=importParkJSON(JSON.parse(await f.text()));if(readParks().some(x=>x.id===p.id)&&!confirm('Заменить существующий парк?'))return;$('metrixDialog').close();open(p);dirty=true;status('Проверьте точки и сохраните парк')}catch(e){$('importStatus').textContent=e.message}finally{e.target.value=''}};
 const codeKey='dg-metrix-integration-code';
 function restoreCode(){try{$('metrixCode').value=localStorage.getItem(codeKey)||''}catch{}$('metrixCodeState').textContent=$('metrixCode').value?'Код сохранён в этом браузере. Можно заменить.':'Код хранится только в этом браузере.'}
 $('forgetMetrixCode').onclick=()=>{try{localStorage.removeItem(codeKey)}catch{}$('metrixCode').value='';restoreCode()};
 $('importOpen').onclick=()=>{restoreCode();$('importStatus').textContent='';$('metrixDialog').showModal()};$('importClose').onclick=()=>$('metrixDialog').close();
 $('importMetrix').onclick=async()=>{if(importing)return;importing=true;$('importMetrix').disabled=true;$('importStatus').textContent='Получаем координаты…';try{const code=$('metrixCode').value.trim();const p=await fetchMetrix($('metrixLink').value,code);if(code){try{localStorage.setItem(codeKey,code)}catch{}};if(readParks().some(x=>x.id===p.id)&&!confirm('Заменить сохранённый лейаут данными Metrix?'))return;if(!$('metrixDialog').open)return;$('metrixDialog').close();open(p);dirty=true;status(complete(p)?'Metrix: все точки получены. Проверьте и сохраните.':'Metrix: часть координат отсутствует. Добавьте их вручную.')}catch(e){$('importStatus').textContent=e.message}finally{importing=false;$('importMetrix').disabled=false}};
 window.addEventListener('resize',()=>{if($('parkEditor').open)draw()});
 return {open,refresh};
}
