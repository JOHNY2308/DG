import {bearing,distance,valid} from './core.js?v=6512';
import {destinationPoint} from './placement.js?v=6512';
import {project,groundDrag,aimAtScreen,nudge,ray,twistAngle,teePadGeometry} from './field-geometry.js?v=6512';
import {readPatch,changePoint,writePatch,removePoint,applyPatch} from './field-patches.js?v=6512';
import {heightOf,validHeight,signedHeight} from './positioning.js?v=6512';
import {videoFrame,crop,matchTemplate} from './basket-vision.js?v=6512';
export function initFieldEditor({state,onCommit,onExit=()=>{},exportPatch,openMap,openPro,openNorth=()=>{},openPosition=()=>{},rotateNorth=()=>{},finishRotation=()=>{}}){
 const $=id=>document.getElementById(id),canvas=$('fieldCanvas'),g=canvas.getContext('2d');
 let active=false,number=null,kind='basket',draft=null,draftHeight=null,anchor=null,drag=null,cam=null,markers=[],template=null,suggestion=null,paintAt=0,renderOrigin=null,solo=false,smartView=false,fine=false;
 const fingers=new Map();let twist=null;
 canvas.addEventListener('beforexrselect',e=>e.preventDefault());$('fieldPanel').addEventListener('beforexrselect',e=>e.preventDefault());
 const layers={allTees:true,allBaskets:true,teeBeams:true,basketBeams:true};
 const msg=t=>{$('fieldStatus').textContent=t};
 const selected=()=>state().route.find(h=>String(h.number)===String(number));
 const origin=()=>anchor??state().position;
 const point=()=>draft??selected()?.[kind];
 const z=()=>draftHeight??heightOf(selected(),kind);
 const pending=()=>!!draft;
 const demoPoint=(s,n,k)=>s.base?.find(h=>String(h.number)===String(n))?.[k];
 const demoCount=s=>s.route.reduce((total,h)=>total+['tee','basket'].filter(k=>{const p=demoPoint(s,h.number,k);return valid(p)&&(distance(p,h[k])>.005||Math.abs(heightOf(s.base.find(b=>String(b.number)===String(h.number)),k)-heightOf(h,k))>.005)}).length,0);
 const changed=(s,n,k)=>s.demo?valid(demoPoint(s,n,k))&&(distance(demoPoint(s,n,k),selected()?.[k])>.005||Math.abs(heightOf(s.base.find(b=>String(b.number)===String(n)),k)-heightOf(selected(),k))>.005):readPatch(s.layout).changes.some(c=>c.number===String(n)&&c.kind===k);
 function clearPending(){draft=null;draftHeight=null;drag=null;suggestion=null;sync()}
 function discard(){if(draft&&!confirm('Отменить неподтверждённое перемещение?'))return false;clearPending();return true}
 function choose(n,k=kind){if(String(n)===String(number)&&k===kind)return true;if(!discard())return false;if(String(n)!==String(number)||k==='tee')anchor=null;number=String(n);kind=k;sync();return true}
 function sync(){
  const s=state(),h=selected();if(!h)return;const p=point(),o=origin(),m=valid(o)&&valid(p)?distance(o,p):null;
  $('fieldHole').value=String(number);$('fieldTee').setAttribute('aria-pressed',String(kind==='tee'));$('fieldBasket').setAttribute('aria-pressed',String(kind==='basket'));
  $('fieldSmart').setAttribute('aria-pressed',String(smartView));$('fieldSolo').setAttribute('aria-pressed',String(solo));$('fieldSolo').textContent=solo?'Только цель':'Все цели';
  $('fieldSelection').textContent=(kind==='tee'?'ТИ ':'Корзина ')+number+' · '+(m===null?'—':m.toFixed(1)+' м')+(draft?' · предпросмотр':'');
  $('fieldShift').textContent=(draft?'Сдвиг: '+distance(h[kind],draft).toFixed(1)+' м · Δ высоты '+signedHeight(z()-heightOf(h,kind)):'Изменений нет')+' · Отметка парка '+signedHeight(z());
  if(document.activeElement!==$('fieldHeight'))$('fieldHeight').value=z().toFixed(2);
  $('fieldConfirmPoint').disabled=!draft||!s.base?.length;$('fieldCancelPoint').disabled=!draft;$('fieldUndoPoint').disabled=!changed(s,number,kind);
  $('fieldAnchor').textContent=anchor?'✓ Стою на ТИ · снять':'Стою на ТИ';$('fieldAnchor').disabled=kind==='tee';$('fieldAnchor').setAttribute('aria-pressed',String(!!anchor));
  $('fieldPatchCount').textContent=s.demo?'Демо: '+demoCount(s)+' правок':'Патч: '+readPatch(s.layout).changes.length+' точек';$('fieldExport').hidden=!!s.demo;
  $('fieldRange').disabled=m===null;$('fieldRange').value=m===null?'':m.toFixed(1);
  $('fieldUseMatch').disabled=!suggestion;const lite=s.mode==='lite';$('fieldVisionBox').hidden=!lite;
  $('fieldPro').hidden=s.mode==='pro-active'||s.mode==='pro-starting'||s.mode==='pro-paused'||$('xrStart').disabled;
  for(const id of ['fieldStepLeft','fieldStepRight','fieldStepNear','fieldStepFar'])$(id).disabled=!valid(o)||!valid(p);$('fieldAim').disabled=!cam||!valid(o)||!valid(p);
 }
 function open(initialKind='basket',only=false){
  const s=state();if(!s.active||!s.route.length)return false;if(active)return choose(s.hole?.number??number,initialKind);
  active=true;number=String(s.hole?.number??s.route[0].number);kind=initialKind==='tee'?'tee':'basket';draft=draftHeight=anchor=drag=suggestion=cam=null;markers=[];template=null;solo=only;smartView=false;fingers.clear();twist=null;
  $('fieldHole').replaceChildren(...s.route.map(h=>new Option('Отрезок '+h.number,String(h.number))));$('fieldPanel').hidden=false;canvas.hidden=false;document.body.classList.add('field-editing');const conflicts=!s.demo&&s.base?.length?applyPatch(s.base,readPatch(s.layout)).conflicts.length:0;msg(conflicts?('Конфликт патча: '+conflicts+' точек пропущены. Проверьте и подтвердите новые координаты.'):(s.demo?'Демо: реальные координаты не изменятся. ':'')+'1 палец — земля; 2 параллельно ↑↓ — высота; вращение — компас.');sync();return true;
 }
 function close(force=false){if(!active)return true;if(!force&&!discard())return false;active=false;fingers.clear();twist=null;draft=draftHeight=anchor=drag=cam=suggestion=template=null;markers=[];canvas.hidden=true;$('fieldPanel').hidden=true;document.body.classList.remove('field-editing');onExit();return true}
 function setDraft(p){if(!valid(p))return;draft=p.slice();suggestion=null;sync()}
 function setHeight(h){if(!validHeight(h)||!valid(point()))return;draft=point().slice();draftHeight=Math.round(h*100)/100;suggestion=null;sync()}
 function save(){const s=state(),h=selected();if(!draft||!h||!s.base?.length)return;if(!s.demo&&draftHeight!==null&&!s.elevationKnown&&!confirm('Ноль высоты не подтверждён. Сохранить условную отметку?'))return;if(!s.demo&&distance(h[kind],draft)>25&&!confirm('Сдвиг больше 25 м. Вы уверены, что меняете реальную координату, а не направление компаса?'))return;const other=h[kind==='tee'?'basket':'tee'];if(valid(other)&&distance(other,draft)<1){msg('ТИ и корзина не могут совпадать.');return}try{if(s.demo){onCommit({demo:true,number,kind,to:draft.slice(),height:draftHeight??heightOf(h,kind)});clearPending();msg('✓ Демо-точка подтверждена. Реальный парк не изменён.');return}const patch=changePoint(readPatch(s.layout),s.base,number,kind,draft,draftHeight??undefined);writePatch(patch);onCommit(patch);clearPending();msg('✓ Координата подтверждена. Исходный Metrix не изменён.')}catch(e){msg(e.message)}}
 function undo(){const s=state();if(!confirm('Вернуть исходную координату выбранной точки?'))return;try{if(s.demo){const to=demoPoint(s,number,kind);if(valid(to))onCommit({demo:true,number,kind,to:to.slice(),height:heightOf(s.base.find(b=>String(b.number)===String(number)),kind)});clearPending();msg('Исходная демо-точка восстановлена');return}const p=removePoint(readPatch(s.layout),number,kind);writePatch(p);onCommit(p);clearPending();msg('Исходная координата восстановлена')}catch(e){msg(e.message)}}
 function render(nextCam){
  if(!active)return;if(!nextCam&&drag){draft=drag.previous;draftHeight=drag.previousHeight;drag=null;sync()}cam=nextCam;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const dpr=Math.min(globalThis.devicePixelRatio||1,2);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);markers=[];const s=state(),o=origin();renderOrigin=valid(o)?o.slice():null;
  if(performance.now()-paintAt>350){paintAt=performance.now();if(!drag&&document.activeElement!==$('fieldRange')&&document.activeElement!==$('fieldHeight'))sync();$('fieldTracking').textContent=cam?(cam.kind==='pro'?'AR Pro · настоящие 3D-объекты':'AR Lite · приблизительная проекция')+(anchor?' · от ТИ':s.demo?' · демо-позиция':s.accuracy!=null?' · GPS ±'+Math.round(s.accuracy)+' м':' · GPS'):'Ожидаем камеру, компас и GPS';}
  if(!cam||!renderOrigin)return;
  const items=[],worldItems=[];
  for(const hole of s.route){for(const k of ['tee','basket']){
   const chosen=String(hole.number)===String(number)&&k===kind;
   const same=String(hole.number)===String(number);const showIcon=smartView?same:chosen||(!solo&&(k==='tee'?layers.allTees:layers.allBaskets));
   const beam=smartView?(same&&k==='basket'):(chosen&&cam.kind==='pro')||(!solo&&(k==='tee'?layers.teeBeams:layers.basketBeams));
   if(!showIcon&&!beam)continue;
   const p=chosen&&draft?draft:hole[k];if(!valid(p))continue;
   const m=distance(o,p),scale=Math.max(1,Math.min(3,m/45)),beamPoint=k==='tee'&&valid(hole.basket)?destinationPoint(p,bearing(p,hole.basket),1.35):p;
   const elev=chosen?z():heightOf(hole,k),base=project(cam,o,p,elev),pad=k==='tee'&&cam.kind==='lite'?teePadGeometry(cam,o,{...hole,tee:p},elev):null,mid=project(cam,o,p,elev+(k==='tee'?0:1.15))||(pad?.front?{...pad.front,range:m}:null),beamBase=beam?project(cam,o,beamPoint,elev):null,beamTop=beam?project(cam,o,beamPoint,elev+(cam.kind==='pro'?8*scale:12)):null;
   if(cam.kind==='pro')worldItems.push({number:String(hole.number),hole,k,p,showIcon,beam,chosen,height:elev});
   if(!mid&&!beamBase&&!beamTop)continue;
   items.push({hole,k,p,base,mid,pad,chosen,showIcon,beam,beamBase,beamTop,m});
  }}
  items.sort((a,b)=>a.chosen?1:b.chosen?-1:b.m-a.m);
  for(const a of items){const {hole,k,base,mid,pad,chosen,showIcon,beam,beamBase,beamTop,m}=a,col=k==='tee'?'#caff58':'#50e5ff';
   if(cam.kind==='pro'){
    // WebXR draws the real 3D geometry. The canvas is only hit testing, labels and selection.
    const x=mid?.x??beamBase?.x??beamTop.x,y=mid?.y??beamBase?.y??beamTop.y;
    if(chosen||showIcon){g.save();const label=(k==='tee'?'ТИ ':'К ')+hole.number+' · '+Math.round(m)+' м';g.font=(chosen?'bold 13px':'600 11px')+' system-ui';g.textAlign='center';const width=g.measureText?.(label)?.width??label.length*7;g.fillStyle='#102029dc';g.fillRect(x-width/2-5,y-37,width+10,18);g.fillStyle=col;g.fillText(label,x,y-24);if(chosen&&mid){g.strokeStyle='#fff';g.setLineDash([4,3]);g.beginPath();g.arc(x,y,22,0,Math.PI*2);g.stroke();g.setLineDash([])}g.restore()}
    markers.push({number:String(hole.number),kind:k,x,y,beamBase,beamTop,showIcon});continue;
   }
   if(!mid)continue;const x=mid.x,y=mid.y;
   if(beam&&base&&beamTop){g.save();g.strokeStyle=col;g.globalAlpha=chosen?.82:.35;g.lineWidth=chosen?5:3;g.shadowColor=col;g.shadowBlur=15;g.beginPath();g.moveTo(base.x,base.y);g.lineTo(beamTop.x,beamTop.y);g.stroke();g.restore()}
   if(!showIcon){if(beamBase&&beamTop)markers.push({number:String(hole.number),kind:k,x,y,beamBase,beamTop,showIcon});continue}g.save();g.strokeStyle=col;g.fillStyle=col;g.shadowColor='#080c11';g.shadowBlur=5;g.lineWidth=chosen?3:2;
   if(k==='tee'){if(pad){g.beginPath();pad.vertices.forEach((v,i)=>i?g.lineTo(v.x,v.y):g.moveTo(v.x,v.y));g.closePath();g.stroke();if(pad.front&&pad.back){g.beginPath();g.moveTo(pad.back.x,pad.back.y);g.lineTo(pad.front.x,pad.front.y);g.stroke()}}}else{g.beginPath();g.ellipse(x,y-5,10,4,0,0,7);g.moveTo(x-10,y-5);g.lineTo(x-5,y+7);g.lineTo(x+5,y+7);g.lineTo(x+10,y-5);g.moveTo(x,y+7);g.lineTo(x,y+15);g.stroke()}
   if(chosen){g.strokeStyle='#fff';g.setLineDash([4,3]);g.beginPath();g.arc(x,y,22,0,7);g.stroke();g.setLineDash([])}
   const label=(k==='tee'?'ТИ ':'К ')+hole.number+' · '+Math.round(mid.range)+' м';g.font=(chosen?'bold 13px':'600 11px')+' system-ui';g.textAlign='center';g.fillStyle='#102029dc';const width=g.measureText?.(label)?.width??label.length*7;g.fillRect(x-width/2-5,y-37,width+10,18);g.fillStyle=col;g.fillText(label,x,y-24);g.restore();markers.push({number:String(hole.number),kind:k,x,y,beamBase,beamTop,showIcon});
  }
  g.save();g.strokeStyle='#ffffffb0';g.lineWidth=1;g.beginPath();g.moveTo(w/2-9,h/2);g.lineTo(w/2+9,h/2);g.moveTo(w/2,h/2-9);g.lineTo(w/2,h/2+9);g.stroke();if(s.mode==='lite'&&$('fieldMore').open){const fw=w*.10,fh=h*20/Math.max(80,Math.min(260,Math.round(160*h/w)));g.setLineDash([3,3]);g.strokeRect((w-fw)/2,(h-fh)/2,fw,fh)}g.restore();
  if(suggestion&&performance.now()-suggestion.at<4000){const a=project(cam,o,suggestion.point,z()+1.15);if(a){g.strokeStyle='#ffce65';g.lineWidth=2;g.strokeRect(a.x-18,a.y-18,36,36);g.fillStyle='#ffce65';g.font='12px system-ui';g.fillText('Похожий объект',a.x-35,a.y-24)}}else if(suggestion){suggestion=null;$('fieldUseMatch').disabled=true}
  if(cam.kind==='pro')return {origin:renderOrigin,items:worldItems};
 }
 canvas.onpointerdown=e=>{
  if(!active||!cam||!renderOrigin||!valid(point())||e.button>0)return;const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
  fingers.set(e.pointerId,{x,y});canvas.setPointerCapture?.(e.pointerId);
  if(fingers.size===2){if(drag){draft=drag.previous;draftHeight=drag.previousHeight;drag=null;sync()}const [a,b]=[...fingers.values()];twist={dx:b.x-a.x,dy:b.y-a.y,midY:(a.y+b.y)/2,a:{...a},b:{...b},lastAngle:0,type:null,startHeight:z()};e.preventDefault();return}if(fingers.size>2)return;
  const segmentDistance=(a,b)=>{if(!a||!b)return Infinity;const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a.x-t*dx,y-a.y-t*dy)};
  const match=markers.map(m=>({...m,d:Math.min(m.showIcon?Math.hypot(m.x-x,m.y-y):Infinity,segmentDistance(m.beamBase,m.beamTop))})).filter(m=>m.d<34).sort((a,b)=>a.d-b.d)[0];if(match&&!choose(match.number,match.kind)){fingers.delete(e.pointerId);return;}
  const o=origin();if(!valid(o))return;drag={id:e.pointerId,x,y,initial:point().slice(),origin:o.slice(),camera:cam,previous:draft?.slice()??null,previousHeight:draftHeight,changed:false};canvas.setPointerCapture?.(e.pointerId);e.preventDefault();
 };
 canvas.onpointermove=e=>{if(!fingers.has(e.pointerId))return;const r=canvas.getBoundingClientRect(),end={x:e.clientX-r.left,y:e.clientY-r.top};fingers.set(e.pointerId,end);
  if(twist){updateTwoFinger(false);e.preventDefault();return}
  if(!drag||e.pointerId!==drag.id)return;if(!drag.changed&&Math.hypot(end.x-drag.x,end.y-drag.y)<4)return;drag.changed=true;setDraft(groundDrag(drag.camera,drag.origin,drag.initial,drag,end,{fine,rangeLock:$('fieldLockRange').checked}));msg('Перетаскивание: подтвердите, когда метка совпадёт с целью.');e.preventDefault()};
 function updateTwoFinger(final){
  if(!twist||fingers.size!==2)return;
  const [a,b]=[...fingers.values()],v={dx:b.x-a.x,dy:b.y-a.y},dy=(a.y+b.y)/2-twist.midY;
  if(Math.hypot(v.dx,v.dy)<20||Math.hypot(twist.dx,twist.dy)<20)return;
  const angle=twistAngle(twist,v),da=Math.hypot(a.x-twist.a.x,a.y-twist.a.y),db=Math.hypot(b.x-twist.b.x,b.y-twist.b.y);
  if(!twist.type&&(final||(da>3&&db>3))){
   if(Math.abs(dy)>5&&Math.abs(angle)<9&&Math.abs((a.y-twist.a.y)-(b.y-twist.b.y))<Math.max(8,Math.abs(dy)*.8))twist.type='height';
   else if(Math.abs(angle)>7)twist.type='rotate';
  }
  if(twist.type==='height'){const delta=Math.max(-8,Math.min(8,-dy/(fine?160:40)));setHeight(Math.max(-300,Math.min(300,twist.startHeight+delta)));msg('Высота '+signedHeight(z())+' · подтвердите точку или отмените.')}
  else if(twist.type==='rotate'){const delta=twistAngle({dx:Math.cos(twist.lastAngle*Math.PI/180),dy:Math.sin(twist.lastAngle*Math.PI/180)},{dx:Math.cos(angle*Math.PI/180),dy:Math.sin(angle*Math.PI/180)});if(Math.abs(delta)<60){rotateNorth(-delta);msg('Поворот AR: географические координаты не меняются.')}twist.lastAngle=angle}
 }
 canvas.onpointerup=e=>{if(twist)updateTwoFinger(true);fingers.delete(e.pointerId);if(twist){if(fingers.size<2){twist=null;finishRotation();}return}if(drag?.id===e.pointerId){drag=null;sync()}};
 canvas.onpointercancel=()=>{fingers.clear();twist=null;if(drag){draft=drag.previous;draftHeight=drag.previousHeight;drag=null;sync()}};
 $('fieldSolo').onclick=()=>{smartView=false;solo=!solo;sync()};$('fieldSmart').onclick=()=>{smartView=!smartView;solo=false;sync()};
 $('fieldHole').onchange=()=>{if(!choose($('fieldHole').value))sync()};$('fieldTee').onclick=()=>choose(number,'tee');$('fieldBasket').onclick=()=>choose(number,'basket');
 $('fieldAnchor').onclick=()=>{if(anchor){anchor=null;msg('Привязка снята · используем GPS')}else {if(kind==='tee')return;if(!selected()?.tee)return;if(valid(state().position)&&distance(state().position,selected().tee)>25&&!confirm('GPS показывает, что вы далеко от ТИ. Использовать её как точку наблюдения?'))return;anchor=selected().tee.slice();msg('Наблюдатель привязан к координате ТИ. Не уходите с неё, пока корректируете корзину.')}sync()};
 $('fieldAim').onclick=()=>{if(cam&&valid(origin())&&valid(point()))setDraft(aimAtScreen(cam,origin(),point(),cam.w/2,cam.h/2))};
 $('fieldRange').onchange=()=>{const r=Number($('fieldRange').value),o=origin();if(r>=.5&&r<=50000&&valid(o)&&valid(point()))setDraft(destinationPoint(o,bearing(o,point()),r));else{msg('Дальность: 0,5–50000 м');sync()}};
 for(const [id,delta] of [['fieldStepLeft',-90],['fieldStepRight',90],['fieldStepNear',180],['fieldStepFar',0]])$(id).onclick=()=>{if(valid(origin())&&valid(point()))setDraft(nudge(point(),(cam?ray(cam,cam.cx,cam.cy).az:bearing(origin(),point()))+delta,fine?.25:1))};
 $('fieldConfirmPoint').onclick=save;$('fieldCancelPoint').onclick=()=>{clearPending();msg('Предпросмотр отменён')};$('fieldUndoPoint').onclick=undo;$('fieldClose').onclick=()=>close();$('fieldExport').onclick=()=>exportPatch();$('fieldMap').onclick=openMap;$('fieldPro').onclick=openPro;
 for(const [id,key] of [['fieldAllTees','allTees'],['fieldAllBaskets','allBaskets'],['fieldTeeBeams','teeBeams'],['fieldBasketBeams','basketBeams']]){$(id).checked=layers[key];$(id).onchange=()=>layers[key]=$(id).checked}
 const aimHeight=$('fieldAimHeight');if(aimHeight)aimHeight.onclick=()=>{if(!cam||!valid(origin())||!valid(point()))return;const r=distance(origin(),point()),v=ray(cam,cam.w/2,cam.h/2);if(v.horizontal<.05)return;const h=cam.height+r*v.up/v.horizontal-(kind==='basket'?1.15:0);if(validHeight(h)){setHeight(h);msg('Высота по прицелу · дальность сохранена. Подтвердите точку.')}else msg('Недопустимая высота')};
 $('fieldHeightDown').onclick=()=>setHeight(z()-.1);$('fieldHeightUp').onclick=()=>setHeight(z()+.1);$('fieldHeight').onchange=()=>{const v=Number($('fieldHeight').value);if($('fieldHeight').value!==''&&validHeight(v))setHeight(v);else{msg('Допустимая высота −300…+300 м');sync()}};
 $('fieldLockRange').checked=false; $('fieldFine').onclick=()=>{fine=!fine;$('fieldFine').textContent=fine?'Шаг: 25 см':'Шаг: 1 м';$('fieldFine').setAttribute('aria-pressed',String(fine))};$('fieldNorth').onclick=openNorth;$('fieldPosition').onclick=openPosition;
 $('fieldSample').onclick=()=>{try{if(state().mode!=='lite'||!cam)throw Error('Образец доступен только в AR Lite с камерой');const img=videoFrame($('camera'),cam.w,cam.h),w=16,h=20;template=crop(img,(img.width-w)/2,(img.height-h)/2,w,h);if(!template)throw Error('Не удалось получить образец');msg('Образец центра кадра захвачен. Наведите камеру и нажмите «Найти похожую».')}catch(e){msg(e.message)}};
 $('fieldSearch').onclick=()=>{try{if(!template)throw Error('Сначала снимите образец корзины в центре прицела');if(state().mode!=='lite'||!cam||!valid(origin())||kind!=='basket')throw Error('Выберите корзину в AR Lite');const img=videoFrame($('camera'),cam.w,cam.h),m=matchTemplate(img,template);if(!m){suggestion=null;sync();msg('Уверенного совпадения нет. Используйте ручное перетаскивание.');return}const x=(m.x+m.w/2)/img.width*cam.w,y=(m.y+m.h/2)/img.height*cam.h;suggestion={point:aimAtScreen(cam,origin(),point(),x,y),at:performance.now()};sync();msg('Найден похожий образец ('+Math.round(m.score*100)+'%). Проверить и применить подсказку?')}catch(e){msg(e.message)}};
 $('fieldUseMatch').onclick=()=>{if(suggestion&&performance.now()-suggestion.at<4000){setDraft(suggestion.point);msg('Подсказка перенесена в предпросмотр. Сравните с настоящей корзиной и подтвердите.')}else{suggestion=null;sync();msg('Подсказка устарела, повторите поиск')}};
 return {open,close,render,isActive:()=>active,sync};
}
