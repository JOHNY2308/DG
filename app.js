import {pinch} from './pinch.js?v=453';
var rehearsal=false;
import {clampPitch,teeVisibility} from './ar-calibration.js?v=453';
import {fit,calibrate,xy} from './park-calibration.js?v=453';
import {distance,bearing,normalize,cycle} from './core.js?v=453';
import {wrap,norm,pose,quaternionPose} from './sensors.js?v=453';
import {destinationPoint,localTeeFromHit} from './placement.js?v=453';
import {CHECKPOINT_KEY,encodeCheckpoint,decodeCheckpoint} from './checkpoint.js?v=453';
import {validateFloorMemory} from './floor-memory.js?v=453';
import {readParks,complete,LAYER_KEY} from './park-store.js?v=453';
import {tileURL,credit} from './map-layer.js?v=453';
import {initParkEditor} from './park-editor.js?v=453';
import {readPatch,writePatch,applyPatch,importPatch,mergePatch} from './field-patches.js?v=453';
import {initFieldEditor} from './field-editor.js?v=453';
import {gpsSample,freshGPS,assessGPS,localStep,heightOf,validHeight,signedHeight} from './positioning.js?v=453';
import {liteCamera,xrCamera,project,hitTarget} from './field-geometry.js?v=453';

const $=id=>document.getElementById(id), video=$('camera'),canvas=$('ar'),c=canvas.getContext('2d');let active=false,stream,watch,absoluteSensor,heading=null,pitch=0,source='',last=0,rawRelative=null,offset=null,relativeLast=0,accuracy=null,target=90,index=0,phase=0,session=0;let raw='';let xrHeading=null;let localPristine=true,localEpoch=0,virtualMotion={east:0,north:0};let xrRunning=false,simRevision=0,mode='none',xrController=null,trackingActive=false,trackingEpoch=0;
let realPosition=null,simPosition=null,simMode='local',demoAnchor=null,zoom=17,mapCenter=null;let holes=[],route=[],demo=true,position=null,arrived=false,mapOpen=false,loading=0;
let verticalCalibration=clampPitch(localStorage.getItem("dg-vertical-calibration")??0),smartTargets=localStorage.getItem("dg-smart-targets")!=="0";
function syncARCalibration(){for(const id of ["verticalQuick"]){$(id).value=verticalCalibration}for(const id of ["verticalValue","verticalQuickValue"])$(id).textContent=verticalCalibration.toFixed(1)+"°";$("smartTargets").checked=smartTargets}
let savedAngle=null,fadeIndex=1
function previewAngle(n){
 verticalCalibration=clampPitch(Math.round(n*10)/10)
 syncARCalibration()
}
function openVisor(){
 if(savedAngle!==null)return
 savedAngle=verticalCalibration
 $('panel').close()
 $('visor').hidden=false
}
function endVisor(save=false){
 if(savedAngle===null)return
 if(save){
  localStorage.setItem('dg-vertical-calibration',String(verticalCalibration))
  logAction('Общая высота меток',{before:savedAngle,after:verticalCalibration})
 }else previewAngle(savedAngle)
 savedAngle=null
 $('visor').hidden=true
}
$('vOpen').onclick=$('vQuick').onclick=openVisor
$('verticalQuick').oninput=e=>previewAngle(+e.target.value)
$('vUp').onclick=()=>previewAngle(verticalCalibration+.1)
$('vDown').onclick=()=>previewAngle(verticalCalibration-.1)
$('verticalReset').onclick=()=>previewAngle(0)
$('vSave').onclick=()=>endVisor(true)
$('vCancel').onclick=()=>endVisor()
$('vFade').onclick=()=>{
 const pct=[30,65,95][fadeIndex=(fadeIndex+1)%3]
 $('vPanel').style.backgroundColor='rgba(12,28,37,'+pct/100+')'
 $('vFade').textContent='Фон '+pct+'%'
}
$('vMove').onclick=()=>{
 const up=$('visor').dataset.up!=='yes'
 $('visor').dataset.up=up?'yes':'no'
 $('vMove').textContent=up?'Панель ↓':'Панель ↑'
}
function targetInfo(){
 const p=route[index]?.[phase?'basket':'tee']
 const auto=!!(position&&p)
 $('target').hidden=auto
 $('targetText').textContent=auto?'Направление к цели · '+Math.round(bearing(position,p))%360+'° от севера · автоматически':'Направление без позиции · '+$('target').value+'° от севера'
}
$("smartTargets").onchange=()=>{smartTargets=$("smartTargets").checked;localStorage.setItem("dg-smart-targets",smartTargets?"1":"0")};syncARCalibration();
let lastCheckpoint=0,floorMemory=null,demoBase=[];
let positionMode='auto',rawGPS=null,lastGoodGPS=null,gpsWhy='Ожидаем GPS',gpsStreak=0,anchorRevision=0,playerElevation=0,elevationKnown=false,localNeedsAnchor=false,xrTrack='none',mapPick=false,mapCandidate=null;

let baseHeading=null,headingBias=0,manualNorth=false,northCommand=null,northSerial=0,scanSectors=null,scanStarted=0,lastNorthSample=null;
const cloneRoute=r=>r.map(h=>({...h,tee:h.tee.slice(),basket:h.basket.slice()}));
function saveCheckpoint(force=false){if(rehearsal)return;
 if(!active||!route.length||(!force&&performance.now()-lastCheckpoint<1000))return;lastCheckpoint=performance.now();
 try{const raw=encodeCheckpoint({active,route,demoBase,index,phase,demo,position,positionMode,playerElevation,elevationKnown,simMode,mode,localPristine,localEpoch,virtualMotion,floorMemory,zoom,layout:$('layout').value,simOpen:!$('sim').hidden,voice:$('voice').checked});if(raw)sessionStorage.setItem(CHECKPOINT_KEY,raw)}catch{}
}
function clearCheckpoint(){floorMemory=null;try{sessionStorage.removeItem(CHECKPOINT_KEY)}catch{}}
const save=()=>{if(rehearsal)return;if(!demo)localStorage.setItem('dg15-round',JSON.stringify({layout:$('layout').value,route,index,phase}));saveCheckpoint(true);};
let cameraEpoch=0,cameraTask=null,cameraReady=false,cameraState='idle',cameraError='';
function cameraLive(){return !!(cameraReady&&stream&&stream.getTracks().some(t=>(!t.kind||t.kind==='video')&&t.readyState!=='ended'&&!t.muted)&&video.paused!==true)}
function syncModeUI(){
 document.body.classList.toggle('pro-paused',active&&mode==='pro-paused');
 $('xrResumePanel').hidden=!(active&&mode==='pro-paused');
 $('cameraRetryInline').hidden=!(active&&mode==='lite'&&!cameraLive()&&cameraState!=='starting'&&!document.hidden);
}
function setMode(next){mode=next;xrRunning=next==='pro-active'||next==='pro-starting';syncModeUI();saveCheckpoint(true)}
function setCameraState(next,message=''){cameraState=next;cameraError=message;$('cameraStatus').textContent=message||({idle:'Камера выключена',paused:'Камера приостановлена',starting:'Камера запускается…',ready:'Камера активна',error:'Камера недоступна'})[next];syncModeUI()}
function stopCamera(next='paused'){
 cameraEpoch++;cameraTask=null;cameraReady=false;const old=stream;stream=null;video.srcObject=null;old?.getTracks().forEach(t=>{try{t.stop()}catch{}});setCameraState(next);
}
function wantsLite(){return active&&mode==='lite'&&!document.hidden}
export function pauseForXR(){northCommand=null;setMode('pro-starting');xrHeading=null;stopCamera('paused');$('cameraStatus').textContent='Камера управляется AR Pro'}
export function markXRReady(roundId){if(active&&(roundId===undefined||roundId===session)){setMode('pro-active');syncWakeLock()}}
export function rememberFloor(memory){if(active){floorMemory=validateFloorMemory(memory);saveCheckpoint(true)}}
$('scanLaunch').checked=localStorage.getItem('dg-scan-launch')==='1'
$('scanLaunch').onchange=()=>localStorage.setItem('dg-scan-launch',$('scanLaunch').checked?'1':'0')
function canRestoreFloor(){return !!($('fastFloor').checked&&validateFloorMemory(floorMemory))}
function resumeFloorMessage(){return canRestoreFloor()?'Высота пола сохранена. Навигация возобновится без обязательного сканирования.':$('scanLaunch').checked?'Сначала понадобится подтвердить пол.':'AR Pro откроется без замера пола.'}
$('fastFloor').checked=localStorage.getItem('dg-fast-floor')!=='0';
$('fastFloor').onchange=()=>{localStorage.setItem('dg-fast-floor',$('fastFloor').checked?'1':'0');saveCheckpoint(true)};
export function handleXREnd({reason='interrupted',message='',roundId}={}){
 if(roundId!==undefined&&roundId!==session)return;endVisor();$("aimOverlay").hidden=true;$("fixDialog").close();if(positionMode==='local'){localNeedsAnchor=true;xrTrack='lost'}xrHeading=null;northCommand=null;if(baseHeading===null)manualNorth=false;if(!active||reason==='stopped'){setMode('none');return}
 if(reason==='lite'){switchToLite();return}
 stopCamera('paused');$('panel').close();$('mapDialog').close();$('holeDialog').close();mapOpen=false;setMode('pro-paused');
 $('resumeDetail').textContent=reason==='error'?'AR Pro не запустилась. '+(message||'Попробуйте ещё раз.'):'Браузер завершил AR-сессию. Ти, цель и прогресс сохранены. '+resumeFloorMessage();
 syncWakeLock();
}
function switchToLite(){waitingForPro=false;if(!active)return;setMode('lite');if(wantsLite())camera();syncWakeLock()}
$('resumeLite').onclick=switchToLite;
$('cameraRetryInline').onclick=()=>camera(true);
let wakeLock=null,wakePending=false,wakeEpoch=0;
$('keepAwake').checked=localStorage.getItem('dg-keep-awake')!=='0';
async function syncWakeLock(forceRelease=false){
 const want=!forceRelease&&active&&$('keepAwake').checked&&!document.hidden;
 if(!want){wakeEpoch++;const old=wakeLock;wakeLock=null;if(old)try{await old.release()}catch{}$('wakeStatus').textContent='';return}
 if(!navigator.wakeLock?.request){$('wakeStatus').textContent='Удержание экрана не поддерживается браузером';return}
 if(wakeLock&&!wakeLock.released||wakePending)return;
 wakePending=true;const epoch=wakeEpoch;try{const lock=await navigator.wakeLock.request('screen');
  if(epoch!==wakeEpoch||!active||!$('keepAwake').checked||document.hidden){await lock.release();return}
  wakeLock=lock;$('wakeStatus').textContent='Экран не будет гаснуть автоматически (если разрешает система)';
  lock.addEventListener?.('release',()=>{if(wakeLock===lock){wakeLock=null;$('wakeStatus').textContent='Удержание экрана снято системой'}});
 }catch{$('wakeStatus').textContent='Система не разрешила удержание экрана'}finally{wakePending=false;if(epoch!==wakeEpoch&&active&&$('keepAwake').checked&&!document.hidden)syncWakeLock()}
}
$('keepAwake').onchange=()=>{localStorage.setItem('dg-keep-awake',$('keepAwake').checked?'1':'0');syncWakeLock()};

let mapLayer=localStorage.getItem(LAYER_KEY)==='satellite'?'satellite':'street';
function setMapLayer(next){mapLayer=next==='satellite'?'satellite':'street';try{localStorage.setItem(LAYER_KEY,mapLayer)}catch{}updateLayerUI();if(active){mapDraw();if(mapOpen)drawMap()}}
function updateLayerUI(){credit($('miniCredit'),mapLayer,true);credit($('attribution'),mapLayer);$('mapLayer').textContent=mapLayer==='satellite'?'Карта':'Спутник';$('settingsLayer').textContent='Карта: '+(mapLayer==='satellite'?'Спутник':'OSM')}
$('mapLayer').onclick=$('settingsLayer').onclick=()=>setMapLayer(mapLayer==='satellite'?'street':'satellite');updateLayerUI();
const builtIns=[['42807','Pro Tour · 42807'],['40885','Дворец пионеров · 40885 (нет данных)']];
const parkById=id=>readParks().find(p=>p.id===id);
const courseName=id=>parkById(id)?.name??builtIns.find(x=>x[0]===id)?.[1]??id;
function refreshLayouts(selected=$('layout').value){const list=$('layout');list.replaceChildren();for(const [id,name] of builtIns)list.add(new Option(name,id));for(const p of readParks())list.add(new Option(p.name+(complete(p)?'':' · черновик'),p.id));list.value=builtIns.some(x=>x[0]===selected)||parkById(selected)?selected:'42807'}
const editor=initParkEditor({getLayer:()=>mapLayer,setLayer:setMapLayer,onSaved:p=>{refreshLayouts(p?.id??'42807');try{localStorage.setItem('dg-layout-selected',$('layout').value)}catch{}load()}});
$('newPark').onclick=()=>editor.open();$('editPark').onclick=()=>{const p=parkById($('layout').value);if(p)editor.open(p)};
refreshLayouts(localStorage.getItem('dg-layout-selected')||$('layout').value);
let baseHoles=[],baseId=null;
function patchStatus(result){const p=readPatch($('layout').value),n=result?.conflicts?.length??0;$('patchStatus').textContent='Локальный патч: '+p.changes.length+' точек'+(n?' · '+n+' конфликт(ов): исходные координаты изменились, эти правки не применены.':'');return n}
function applyCurrentPatch(p=readPatch($('layout').value),refreshRoute=false){
 if(baseId!==$('layout').value||!baseHoles.length)return;
 const result=applyPatch(baseHoles,p);holes=result.holes;patchStatus(result);
 if(refreshRoute&&active&&!demo){const by=new Map(holes.map(h=>[String(h.number),h]));route=route.map(h=>by.get(String(h.number))??h);updateNavigation();save();if(mapOpen)drawMap()}
 return result;
}
function downloadPatch(){try{const p=readPatch($('layout').value);if(!p.changes.length){alert('Нет сохранённых правок');return}const url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='patch-'+p.layout+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200)}catch(e){alert(e.message)}}
function commitField(p){
 if(p.demo)logAction("Правка демо",{number:p.number,kind:p.kind,to:p.to});
 if(!p.demo){const result=applyCurrentPatch(p,true);logAction('Правка парка',{changes:p.changes});return result}
 if(!demo)return;
 route=route.map(h=>{if(String(h.number)!==String(p.number))return h;const a={...h,[p.kind]:p.to.slice(),...(validHeight(p.height)?{[p.kind+'Height']:p.height}:{})};if(distance(a.tee,a.basket)<1)throw Error('ТИ и корзина не могут совпадать');if(distance(a[p.kind],h[p.kind])>.005)a.length=Math.round(distance(a.tee,a.basket));return a});
 localPristine=false;arrived=false;mapCenter=null;updateNavigation();saveCheckpoint(true);if(mapOpen)drawMap();
}
const field=initFieldEditor({state:()=>({active,demo,route,hole:route[index],mode,position,accuracy,positionMode,playerElevation,elevationKnown,layout:$('layout').value,base:demo?demoBase:baseId===$('layout').value?baseHoles:[]}),onCommit:commitField,exportPatch:downloadPatch,openMap,openPro:()=>$('xrNav').onclick?.(),openNorth,openPosition,rotateNorth:delta=>adjustNorth(delta)});
function openCorrection(kind,solo=true){if(!active)return false;if(demo)localPristine=false;return field.open(kind,solo)}
$('correctTee').onclick=()=>openCorrection('tee');$('correctBasket').onclick=()=>openCorrection('basket');
$('fieldStart').onclick=()=>{startPreferred();if(active)field.open()};$('fieldOpen').onclick=()=>openCorrection(phase?'basket':'tee',false);$('patchExportSetup').onclick=downloadPatch;$('patchImportSetup').onclick=()=>$('patchFile').click();
let calDraft=null,calOriginal=null,calLayout=null;
function calOpen(){if(demo&&active){alert('Калибровка доступна только для реального парка');return}if(!baseHoles.length||baseId!==$('layout').value){alert('Сначала загрузите парк');return}if(field.isActive()&&!field.close())return;calLayout=baseId;calOriginal=readPatch(calLayout);calDraft=null;$('parkCalApply').disabled=true;const box=$('parkCalControls');box.replaceChildren();for(const c of calOriginal.changes){const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.checked=c.source==='manual';i.disabled=c.source==='auto';i.dataset.key=c.number+'|'+c.kind;l.append(i,c.source==='auto'?' Расчёт · ':c.source==='legacy'?' Проверьте · ':' Вручную · ', ' Отрезок '+c.number+' · '+(c.kind==='tee'?'ТИ':'корзина'));box.append(l)}for(const [id,v] of [['Angle',0],['East',0],['North',0],['Scale',1]])$('parkCal'+id).value=v;$('parkCalStatus').textContent='Опор: '+box.querySelectorAll('input:checked').length+' · поворот вокруг первой ТИ исходного парка';openPanel('parkCalDialog')}
function calControls(){return calOriginal.changes.filter(c=>Array.from($('parkCalControls').querySelectorAll('input')).some(i=>i.checked&&i.dataset.key===c.number+'|'+c.kind))}
function calPreview(){try{const t={angle:Number($('parkCalAngle').value),east:Number($('parkCalEast').value),north:Number($('parkCalNorth').value),scale:Number($('parkCalScale').value)};if(!Object.values(t).every(Number.isFinite)||t.scale<.8||t.scale>1.2||Math.hypot(t.east,t.north)>1000)throw Error('Проверьте параметры');const controls=calControls();if($('parkCalTerrain').checked&&controls.filter(c=>Number.isFinite(c.toHeight)).length<3)throw Error('Нужно минимум 3 опоры с высотой');calDraft=calibrate(baseHoles,calOriginal,t,{locked:$('parkCalLock').checked,terrain:$('parkCalTerrain').checked,controls});const before=applyPatch(baseHoles,calOriginal).holes,after=applyPatch(baseHoles,calDraft).holes;const a=before.flatMap(h=>[h.tee,h.basket]).map(p=>xy(baseHoles[0].tee,p)),b=after.flatMap(h=>[h.tee,h.basket]).map(p=>xy(baseHoles[0].tee,p));const all=[...a,...b],xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),minX=Math.min(...xs),minY=Math.min(...ys),scale=Math.min(270/Math.max(1,Math.max(...xs)-minX),190/Math.max(1,Math.max(...ys)-minY));const g=$('parkCalCanvas').getContext('2d');g.clearRect(0,0,300,220);for(const [arr,color] of [[a,'#ff987d'],[b,'#caff58']]){g.fillStyle=color;for(const p of arr){g.beginPath();g.arc(15+(p[0]-minX)*scale,205-(p[1]-minY)*scale,3,0,Math.PI*2);g.fill()}}$('parkCalStatus').textContent='Оранжевый: до · зелёный: после. Точек в патче: '+calDraft.changes.length;$('parkCalApply').disabled=false}catch(e){calDraft=null;$('parkCalApply').disabled=true;$('parkCalStatus').textContent=e.message}}
$('parkCalSetup').onclick=calOpen;$('parkCalField').onclick=calOpen;$('parkCalClose').onclick=()=>$('parkCalDialog').close();$('parkCalPreview').onclick=calPreview;
$('parkCalFit').onclick=()=>{try{const t=fit(calControls(),baseHoles[0].tee,$('parkCalAllowScale').checked);for(const [id,v] of Object.entries({Angle:t.angle,East:t.east,North:t.north,Scale:t.scale}))$('parkCal'+id).value=v.toFixed(5);calPreview();$('parkCalStatus').textContent+=' · RMS опор '+t.rms.toFixed(2)+' м'}catch(e){$('parkCalStatus').textContent=e.message}};
$('parkCalDialog').addEventListener('input',()=>{calDraft=null;$('parkCalApply').disabled=true});
$('parkCalApply').onclick=()=>{try{if(!calDraft||baseId!==calLayout||JSON.stringify(readPatch(calLayout).changes)!==JSON.stringify(calOriginal.changes))throw Error('Патч изменился, откройте калибровку заново');if(!confirm('Сохранить калибровку парка?'))return;localStorage.setItem('dg-cal-undo-'+calLayout,JSON.stringify(calOriginal));writePatch(calDraft);applyCurrentPatch(calDraft,true);$('parkCalDialog').close()}catch(e){$('parkCalStatus').textContent=e.message}};
$('parkCalUndo').onclick=()=>{try{const raw=localStorage.getItem('dg-cal-undo-'+calLayout);if(!raw)throw Error('Нет резервной копии');if(!confirm('Восстановить патч до калибровки? Последующие правки также будут отменены.'))return;const p=importPatch(JSON.parse(raw),calLayout);writePatch(p);applyCurrentPatch(p,true);localStorage.removeItem('dg-cal-undo-'+calLayout);$('parkCalDialog').close()}catch(e){$('parkCalStatus').textContent=e.message}};
$('patchFile').onchange=async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>1000000)throw Error('Файл слишком большой');const p=importPatch(JSON.parse(await f.text()),$('layout').value);if(readPatch($('layout').value).changes.length&&!confirm('Объединить патч с текущими правками? Точки из файла заменят совпадающие локальные.'))return;writePatch(mergePatch(readPatch($('layout').value),p));await load();}catch(err){$('patchStatus').textContent=err.message}finally{e.target.value=''}};
function options(){ $('start').replaceChildren();holes.forEach((h,i)=>$('start').add(new Option(h.number,i)));$('goLite').disabled=$('go').disabled=$('startLocal').disabled=!holes.length;$('fieldStart').disabled=!holes.length; }
async function load(){const id=$('layout').value,token=++loading;holes=[];baseHoles=[];baseId=null;options();patchStatus();$('dataStatus').textContent='Загрузка '+id;const p=parkById(id);$('editPark').hidden=!p;try{let a;if(p){if(!complete(p))throw Error('Черновик: заполните координаты ТИ и корзин.');a=p.holes}else{let r=await fetch('./courses/'+id+'.json',{cache:'no-store'});if(!r.ok)throw Error('Координаты ещё не синхронизированы. Импортируйте лейаут из Metrix.');a=normalize(await r.json());if(!a.every(h=>h.tee&&h.basket))throw Error('Не все координаты заполнены')}if(token!==loading)return;baseHoles=a;baseId=id;const patched=applyCurrentPatch(undefined,active&&!demo);options();$('dataStatus').textContent=holes.length+' отрезков · '+holes.reduce((s,h)=>s+h.length,0)+' м · PAR '+holes.reduce((s,h)=>s+h.par,0)+(patched?.applied?' · патч '+patched.applied+' т.':'')+(patched?.conflicts.length?' · конфликт патча '+patched.conflicts.length:'');}catch(e){if(token!==loading)return;$('dataStatus').textContent=e.message;}}
$('load').onclick=load;$('layout').onchange=()=>{try{localStorage.setItem('dg-layout-selected',$('layout').value)}catch{}load()};load();
$('resume').hidden=!localStorage.getItem('dg15-round');$('resume').onclick=()=>{try{let r=JSON.parse(localStorage.getItem('dg15-round'));if(!r.route?.length)throw Error();if($('layout').value!==r.layout){$('layout').value=r.layout;load()}startPreferred(r)}catch{ $('dataStatus').textContent='Не удалось восстановить раунд';}};
$('demo').onclick=()=>begin(true);$('mapButton').onclick=openMap;$('mini').onclick=openMap;
function announce(t){if($('voice').checked&&'speechSynthesis'in window){let u=new SpeechSynthesisUtterance(t);u.lang='ru-RU';speechSynthesis.speak(u)}}
let miniKey='';
function mapDraw(){const el=$('mini'),g=el.getContext('2d'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;const r=Math.min(devicePixelRatio||1,2);el.width=w*r;el.height=h*r;g.scale(r,r);if(!position||!route[index]?.tee)return;const goal=phase?route[index].basket:route[index].tee,meters=distance(position,goal),radius=Math.max(25,Math.min(230,Math.max(meters,distance(position,route[index].tee),distance(position,route[index].basket))*1.22)),z=Math.max(3,Math.min(19,Math.floor(Math.log2(156543.03392*Math.cos(position[0]*Math.PI/180)*w/(2*radius))))),center=merc(position,z),left=center[0]-w/2,top=center[1]-h/2,tx=Math.floor(left/256),ty=Math.floor(top/256),nx=Math.ceil((left+w)/256),ny=Math.ceil((top+h)/256),key=[mapLayer,z,tx,ty,nx,ny].join(':');const tiles=$('miniTiles');if(key!==miniKey){miniKey=key;tiles.replaceChildren();const n=2**z;for(let x=tx;x<nx;x++)for(let y=ty;y<ny;y++){if(y<0||y>=n)continue;const im=new Image();im.alt='';im.dataset.x=x;im.dataset.y=y;im.src=tileURL(mapLayer,z,x,y);tiles.append(im)}}for(const im of tiles.children){im.style.left=(+im.dataset.x*256-left)+'px';im.style.top=(+im.dataset.y*256-top)+'px'}const xy=p=>{const q=merc(p,z);return [q[0]-left,q[1]-top]};function dot(p,col,r){const [x,y]=xy(p);g.fillStyle=col;g.strokeStyle='#18262d';g.lineWidth=1.5;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.stroke()}const [gx,gy]=xy(goal);g.strokeStyle=phase?'#50e5ff':'#a5d52d';g.lineWidth=2;g.setLineDash([4,3]);g.beginPath();g.moveTo(w/2,h/2);g.lineTo(gx,gy);g.stroke();g.setLineDash([]);for(const q of route){dot(q.tee,'#caff58',3);dot(q.basket,'#50e5ff',3)}const selected=route[index];const [tx2,ty2]=xy(selected.tee),[bx,by]=xy(selected.basket);g.strokeStyle='#fff9';g.lineWidth=1.5;g.beginPath();g.moveTo(tx2,ty2);g.lineTo(bx,by);g.stroke();dot(selected.tee,'#caff58',6);dot(selected.basket,'#50e5ff',6);g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(gx,gy,9,0,Math.PI*2);g.stroke();const az=xrRunning?xrHeading??heading:heading;if(az!==null){g.save();g.translate(w/2,h/2);g.rotate(az*Math.PI/180);g.fillStyle='#2196ff';g.beginPath();g.moveTo(0,-14);g.lineTo(-5,-5);g.lineTo(5,-5);g.closePath();g.fill();g.restore()}dot(position,'#2196ff',5);}

function accept(p,s){if(p.quality<.15)return;if(source==='Абсолютный датчик'&&s!=='Абсолютный датчик'&&performance.now()-last<1500)return;if(s==='Относительный'&&source&&source!=='Относительный'&&performance.now()-last<1500)return;baseHeading=baseHeading===null?p.heading:norm(baseHeading+wrap(p.heading-baseHeading)*.24);heading=norm(baseHeading+headingBias);pitch=p.pitch;source=s;last=performance.now();if(scanSectors&&p.quality>.65&&s!=='Относительный'){scanSectors.add(Math.floor(norm(p.heading)/45));lastNorthSample=p.heading;refreshNorth();}}
function orient(e){if(!active||![e.alpha,e.beta,e.gamma].every(Number.isFinite))return;let p=pose(e.alpha,e.beta,e.gamma);raw=`${e.type}: α ${e.alpha.toFixed(1)} β ${e.beta.toFixed(1)} γ ${e.gamma.toFixed(1)} · absolute=${e.absolute}`;if(Number.isFinite(e.webkitCompassHeading)){accept({...p,heading:e.webkitCompassHeading},'Компас iOS');return}if(e.absolute||e.type==='deviceorientationabsolute'){accept(p,'Компас');return}rawRelative=p;relativeLast=performance.now();accept({...p,heading:norm(p.heading+(offset??0))},offset===null?'Относительный':'Калиброванный');}
async function sensors(epoch){
 window.addEventListener('deviceorientation',orient);window.addEventListener('deviceorientationabsolute',orient);
 try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission){let result=await DeviceOrientationEvent.requestPermission();if(result!=='granted')throw Error('Разрешение отклонено')}}catch(e){$('sensorStatus').textContent=e.message}
 if(!active||!trackingActive||epoch!==trackingEpoch)return;
 try{if('AbsoluteOrientationSensor'in window){absoluteSensor=new AbsoluteOrientationSensor({frequency:30,referenceFrame:'device'});absoluteSensor.onreading=()=>{if(active&&trackingActive&&epoch===trackingEpoch)accept(quaternionPose(absoluteSensor.quaternion),'Абсолютный датчик')};absoluteSensor.onerror=e=>{$('sensorStatus').textContent=e.error?.message||'AbsoluteOrientationSensor недоступен'};absoluteSensor.start()}}catch(e){$('sensorStatus').textContent=e.message}
}
function startTracking(){
 if(!active||trackingActive)return;trackingActive=true;const epoch=++trackingEpoch;sensors(epoch);
 if(navigator.geolocation)watch=navigator.geolocation.watchPosition(p=>{
  if(!active||!trackingActive||epoch!==trackingEpoch)return;
  const sample=gpsSample(p.coords,Number.isFinite(p.timestamp)?p.timestamp:Date.now());
  if(!sample){gpsWhy='Некорректный GPS';refreshPositionUI();return}
  rawGPS=sample;accuracy=sample.accuracy;realPosition=sample.point;
  const decision=freshGPS(sample)?assessGPS(sample,lastGoodGPS,route,positionMode):{ok:false,why:'Устаревший GPS'};
  if(!demo){
   if(positionMode==='local'){
    const near=position&&distance(position,sample.point)<=Math.max(20,sample.accuracy*2)&&sample.accuracy<=25&&freshGPS(sample);
    gpsStreak=near?gpsStreak+1:0;gpsWhy=near?(gpsStreak>=3?'GPS снова рядом · можно сравнить и вернуться':'GPS рядом · проверяем стабильность'):'GPS не совпадает с локальным положением';
   }else if(mode==='pro-active'&&position){gpsWhy='AR Pro · GPS только диагностика';}else if(decision.ok){position=sample.point.slice();lastGoodGPS=sample;gpsWhy=decision.why;gpsStreak++}
   else{gpsWhy=decision.why;gpsStreak=0;}
  }else if(simMode==='local'&&!demoAnchor&&mode==='lite'&&localPristine&&!field.isActive()&&positionMode!=='local')makeLocal();
  logAction('Замер GPS',{reason:gpsWhy,accuracy,positionMode});refreshPositionUI();
 },e=>{gpsWhy='GPS недоступен';gpsStreak=0;refreshPositionUI()},{enableHighAccuracy:true,maximumAge:0,timeout:12000});
}
function stopTracking(){trackingActive=false;trackingEpoch++;absoluteSensor?.stop();absoluteSensor=null;window.removeEventListener('deviceorientation',orient);window.removeEventListener('deviceorientationabsolute',orient);if(watch!=null)navigator.geolocation?.clearWatch(watch);watch=null}
async function camera(force=false){
 if(!wantsLite())return;if(!force&&cameraTask)return cameraTask;if(!force&&cameraLive())return;
 stopCamera('starting');const token=cameraEpoch,valid=()=>token===cameraEpoch&&wantsLite();
 const task=(async()=>{let s;
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Требуется HTTPS и доступ к камере');
   const acquire=async()=>{try{return await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280}}})}catch(e){if(!['NotFoundError','OverconstrainedError'].includes(e.name))throw e;return navigator.mediaDevices.getUserMedia({audio:false,video:true})}};
   try{s=await acquire()}catch(e){if(!['NotReadableError','AbortError'].includes(e.name)||!valid())throw e;await new Promise(r=>setTimeout(r,350));if(!valid())return;s=await acquire()}
   if(!valid()){s.getTracks().forEach(t=>t.stop());return}
   stream=s;video.srcObject=s;
   const current=()=>token===cameraEpoch&&stream===s&&active&&mode==='lite';
   for(const track of s.getTracks()){
    track.addEventListener?.('ended',()=>{if(current()){stopCamera('error');setCameraState('error','Камера остановлена системой. Нажмите «Включить камеру».')}});
    track.addEventListener?.('mute',()=>{if(current()){cameraReady=false;setCameraState('paused','Поток камеры временно приостановлен')}});
    track.addEventListener?.('unmute',()=>{if(current()&&wantsLite())video.play().then(()=>{if(current()){cameraReady=true;setCameraState('ready')}}).catch(()=>{if(current())setCameraState('error','Не удалось возобновить видео')})});
   }
   await video.play();
   if(!valid()){s.getTracks().forEach(t=>t.stop());return}
   cameraReady=true;setCameraState('ready');
  }catch(e){if(s&&stream===s){stream=null;video.srcObject=null;s.getTracks().forEach(t=>t.stop())}if(token===cameraEpoch){cameraReady=false;setCameraState(wantsLite()?'error':'paused',e.message||'Камера недоступна')}}
  finally{if(token===cameraEpoch)cameraTask=null}
 })();cameraTask=task;return task;
}
$('go').onclick=()=>startPreferred();
$('goLite').onclick=()=>begin(false);
$('startLocal').onclick=()=>{
 if(!holes.length||active)return
 startPreferred()
 const h=route[index]
 setAnchor(h.tee,heightOf(h,'tee'),Number.isFinite(h.teeHeight)||String(h.number)==='1')
 if(mode==='lite'){openPosition();$('fixStart').onclick()}
};
let waitingForPro=false
function launchPreferred(){
 if(!active)return
 if(typeof $('xrNav').onclick==='function'&&navigator.xr){$('xrNav').onclick();return}
 if(navigator.xr&&!xrController){
  waitingForPro=true;setMode('pro-paused');$('resumeDetail').textContent='Загружаем AR Pro…';return
 }
 switchToLite()
}
function startPreferred(resume){
 if(active||(!resume&&!holes.length))return
 begin(false,resume,true)
 launchPreferred()
}
function begin(isDemo,resume,spatial=false,mapFirst=false){
 if(active||(!isDemo&&!resume&&!holes.length))return;
 const restored=resume?.kind==='active';demo=isDemo;route=resume?.route??(demo?[]:cycle(holes,+$('start').value));active=true;session++;
 mode=mapFirst?'map-first':spatial?(restored?'pro-paused':'pro-starting'):'lite';xrRunning=mode==='pro-starting';index=resume?.index??0;phase=resume?.phase??0;arrived=false;
 positionMode=restored&&resume.positionMode==='local'?'local':restored&&resume.positionMode==='gps'?'gps':'auto';rawGPS=lastGoodGPS=null;gpsStreak=0;gpsWhy='Ожидаем GPS';anchorRevision++;localNeedsAnchor=positionMode==='local';xrTrack='none';playerElevation=restored&&validHeight(resume.playerElevation)?resume.playerElevation:0;elevationKnown=!!(restored&&resume.elevationKnown);
 position=restored&&(demo||positionMode==='local')?resume.position:null;simPosition=position;demoAnchor=restored&&demo?position:null;simMode=restored?resume.simMode:'local';
 floorMemory=restored?validateFloorMemory(resume.floorMemory):null;localPristine=restored?resume.localPristine:true;localEpoch=restored?resume.localEpoch:localEpoch;virtualMotion=restored?resume.virtualMotion:{east:0,north:0};zoom=restored?resume.zoom:17;
 $('sim').hidden=!(restored&&demo&&resume.simOpen);$('simToggle').hidden=!demo;$('homeTargets').hidden=!demo;if(demo&&!restored)makeLocal();else demoBase=demo?cloneRoute(resume.demoBase??route):[];
 $('courseTitle').textContent=demo?(simMode==='park'?'◉ Демо / '+courseName($('layout').value):'◉ discgolf.me / Демо'):'◉ '+courseName($('layout').value);
 $('fieldOpen').hidden=false;if(restored)$('voice').checked=resume.voice;
 heading=null;baseHeading=null;headingBias=0;manualNorth=false;northCommand=null;scanSectors=null;source='';offset=null;rawRelative=null;accuracy=null;$('setup').hidden=true;$('nav').hidden=false;
 if(mode==='pro-paused')$('resumeDetail').textContent='Раунд восстановлен после перезагрузки. '+resumeFloorMessage();
 updateNavigation();syncModeUI();save();startTracking();if(mode==='lite')camera();syncWakeLock();
}
$('simToggle').onclick=()=>{$('sim').hidden=!$('sim').hidden};$('settings').onclick=()=>{targetInfo();openPanel('panel')};$('close').onclick=()=>$('panel').close();$('retry').onclick=()=>{if(mode==='lite')camera(true);else $('cameraStatus').textContent='Камера управляется AR Pro. Для перезапуска возобновите AR Pro или выберите AR Lite.'};$('target').oninput=e=>{target=+e.target.value;targetInfo()};$('calibrate').onclick=()=>{$('panel').close();openNorth()};function selectTarget(nextPhase,voice=true){if(!route[index])return;phase=nextPhase;arrived=false;localPristine=false;save();updateNavigation();if(voice)announce(phase?'К корзине':'К ти');}
$('teeTarget').onclick=()=>selectTarget(0);$('basketTarget').onclick=()=>selectTarget(1);
$('next').onclick=()=>{if(rehearsal)setAnchor(route[index][phase?'basket':'tee']);if(phase===0){selectTarget(1);return}if(index+1>=route.length){if(!demo&&!rehearsal)localStorage.removeItem('dg15-round');stop();return}index++;phase=0;arrived=false;localPristine=false;save();updateNavigation();announce('Следующая ти')};
function updateNavigation(){const h=route[index];if(!h)return;const set=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value};
set('progress',index+1+'/'+route.length);set('holeLabel','ТИ '+h.number);set('holeMeta','PAR '+h.par+' · '+h.length+' м');
set('teeLabel','ТИ '+h.number);set('basketLabel','Корзина '+h.number);
set('teeDist',position?Math.round(distance(position,h.tee))+' м':'— м');set('basketDist',position?Math.round(distance(position,h.basket))+' м':'— м');
 for(const k of ['tee','basket']){const measured=Number.isFinite(h[k+'Height'])||(String(h.number)==='1'&&k==='tee');const z=heightOf(h,k);set(k+'HeightLabel',measured?'Отм. '+signedHeight(z)+(elevationKnown?' · Δ '+signedHeight(z-playerElevation):''):'');}
refreshPositionUI();
 $('teeTarget').setAttribute('aria-pressed',String(phase===0));$('basketTarget').setAttribute('aria-pressed',String(phase===1));
$('next').classList.toggle('basket-phase',!!phase);set('next',phase?(index+1===route.length?'Завершить раунд ✓':'Следующая ти →'):'Я на ти → к корзине');set('resumeSummary','ТИ '+h.number+' · цель: '+(phase?'корзина':'ти')+' · '+indexLabel());saveCheckpoint();}
function indexLabel(){return (index+1)+'/'+route.length}

function stop(){waitingForPro=false;rehearsal=false;document.body.classList.remove("training");endVisor();$("fixDialog").close();$("aimOverlay").hidden=true;field.close(true);active=false;session++;clearCheckpoint();$('positionDialog').close();mapPick=false;mapCandidate=null;$('mapPositionPick').hidden=true;$('northDialog').close();$('testGuide').close();navHits=[];cancelHold();xrController?.end('stopped');stopCamera('idle');stopTracking();setMode('none');syncWakeLock();$('panel').close();$('mapDialog').close();$('holeDialog').close();mapOpen=false;$('nav').hidden=true;$('setup').hidden=false;$('resume').hidden=!localStorage.getItem('dg15-round')}
$('back').onclick=()=>{if(field.isActive()&&!field.close())return;stop()};
document.addEventListener('visibilitychange',()=>{
 if(!active)return;
 if(document.hidden){navHits=[];cancelHold();saveCheckpoint(true);if(mode==='lite')stopCamera('paused');syncWakeLock()}
 else{startTracking();if(mode==='lite')camera();syncModeUI();syncWakeLock()}
});
document.addEventListener('freeze',()=>saveCheckpoint(true));
window.addEventListener('pagehide',()=>{
 if(!active)return;saveCheckpoint(true);stopCamera('paused');stopTracking();syncWakeLock(true);
 if(xrRunning)xrController?.end('interrupted');
});
window.addEventListener('pageshow',()=>{if(!active)return;startTracking();if(mode==='lite')camera();syncModeUI();syncWakeLock()});
// Normal-mode hit testing is deliberately independent of persistent coordinate edits.
let navHits=[],hold=null;const touch=$('navTouch');
function cancelHold(){if(hold)clearTimeout(hold.timer);hold=null}
touch.oncontextmenu=e=>e.preventDefault();touch.onpointerdown=e=>{
 if(field.isActive()||!active||e.button>0)return;const r=touch.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,hit=hitTarget(navHits,x,y);if(!hit)return;
 cancelHold();const h={id:e.pointerId,x,y,kind:hit.kind,timer:null};hold=h;touch.setPointerCapture?.(e.pointerId);h.timer=setTimeout(()=>{if(hold===h&&active&&!field.isActive()&&hitTarget(navHits,h.x,h.y)?.kind===h.kind){hold=null;openCorrection(h.kind);navigator.vibrate?.(35)}},550);e.preventDefault();
};
touch.onpointermove=e=>{if(!hold||hold.id!==e.pointerId)return;const r=touch.getBoundingClientRect();if(Math.hypot(e.clientX-r.left-hold.x,e.clientY-r.top-hold.y)>12)cancelHold()};
touch.onpointerup=touch.onpointercancel=cancelHold;
function renderNavHits(pose,offset,floor){navHits=[];if(!pose||field.isActive()||!position||!route[index]){cancelHold();return}const cam=xrCamera(pose,offset,floor,touch.clientWidth,touch.clientHeight,verticalCalibration);if(!cam)return;const h=route[index];for(const k of ['tee','basket']){const m=distance(position,h[k]);if(m>=150)continue;const elev=heightOf(h,k),point=project(cam,position,h[k],elev+(k==='tee'?0:1.15)),beam=smartTargets?(k==='basket'||(!phase&&m>2)):k===(phase?'basket':'tee'),bp=k==='tee'?shift(h.tee,bearing(h.tee,h.basket),1.35):h.basket;navHits.push({kind:k,point,base:beam?project(cam,position,bp,elev):null,top:beam?project(cam,position,bp,elev+8*Math.max(1,Math.min(3,m/45))):null})}}
function currentNorth(){return mode==='pro-active'&&xrHeading!==null?xrHeading:heading}
function applyNorth(degrees){
 const next=norm(degrees);if(baseHeading===null&&mode!=='pro-active'){ $('northQuality').textContent='Нет датчика ориентации. Невозможно удержать направление без трекинга.';return false}
 if(baseHeading!==null){headingBias=wrap(next-baseHeading);heading=next}
 logAction('Ручной север',{degrees:next});manualNorth=true;northCommand={id:++northSerial,heading:next};if(mode==='pro-active')xrHeading=next;refreshNorth();return true;
}
function adjustNorth(delta){const h=currentNorth();if(h!==null&&Number.isFinite(h))applyNorth(h+delta)}
function refreshNorth(){
 const h=currentNorth(),fresh=heading!==null&&performance.now()-last<2500;
 $('northStatus').textContent=(h===null?'Направление неизвестно':Math.round(norm(h))+'°')+' · '+(manualNorth?'ручная привязка':fresh?source:mode==='pro-active'?'визуальный трекинг':'датчик недоступен');
 $('northApply').disabled=baseHeading===null&&mode!=='pro-active';
 $('northMinus').disabled=$('northPlus').disabled=h===null;
 if(scanSectors){$('northProgress').value=scanSectors.size;$('northQuality').textContent=scanSectors.size===8?'Полный оборот зарегистрирован. Абсолютная точность не подтверждена — сравните с известной целью.':scanSectors.size+' / 8 секторов · '+(performance.now()-scanStarted>15000&&scanSectors.size<3?'мало данных; проверьте права и датчик':'медленно повернитесь, удерживая камеру горизонтально');if(scanSectors.size===8)scanSectors=null;}
}
function openNorth(){const select=$('northHole');select.replaceChildren();for(const h of route)select.add(new Option('Отрезок '+h.number,String(h.number)));select.value=String(route[index]?.number??'');const h=currentNorth();$('northDegrees').value=h===null?'0':String(Math.round(norm(h))%360);refreshNorth();if(!$('northDialog').open)$('northDialog').show()}
$('northOpen').onclick=openNorth;$('northClose').onclick=()=>$('northDialog').close();
$('northApply').onclick=()=>{const n=Number($('northDegrees').value);if($('northDegrees').value!==''&&n>=0&&n<360){if(applyNorth(n))$('northDialog').close()}else $('northQuality').textContent='Введите азимут 0–359°'};
$('northScan').onclick=()=>{scanSectors=new Set;scanStarted=performance.now();lastNorthSample=null;$('northProgress').value=0;refreshNorth()};
$('northMinus').onclick=()=>adjustNorth(-1);$('northPlus').onclick=()=>adjustNorth(1);
$('northAuto').onclick=()=>{manualNorth=false;headingBias=0;heading=baseHeading;logAction('Автоматический север');northCommand={id:++northSerial,auto:true};$('northQuality').textContent='Автоматический север снова включён';refreshNorth()};
function alignKnown(k){
 const h=route.find(h=>String(h.number)===$('northHole').value)??route[index],p=h?.[k];if(!position||!p){$('northQuality').textContent='Нет позиции или координат цели';return}
 const m=distance(position,p);if(m<5||(!demo&&positionMode!=='local'&&(accuracy==null||m<Math.max(15,accuracy*3)))){$('northQuality').textContent='Слишком близко или GPS неточен: отойдите от цели, чтобы направление можно было определить.';return}
 if(applyNorth(bearing(position,p)))$('northDialog').close();
}
$('northAimTee').onclick=()=>alignKnown('tee');$('northAimBasket').onclick=()=>alignKnown('basket');
$('homeTargets').onclick=()=>{if(!active||!demo||!position)return;const h=route[index],az=currentNorth()??0;
 const next={...h,tee:shift(position,az,2),basket:shift(position,az,5),length:3};
 route[index]=next;demoBase=demoBase.map(b=>String(b.number)===String(h.number)?cloneRoute([next])[0]:b);
 localPristine=false;arrived=false;mapCenter=null;updateNavigation();saveCheckpoint(true);
};
const checkIds=['check1','check2','check3','check4','check5'];function testGuide(){ $('northDialog').close();$('panel').close();const g=$('testGuide');if(!g.open)openPanel('testGuide')}
function checkProgress(){ $('testGuideProgress').textContent=checkIds.filter(id=>$(id).checked).length+' / 5'}
for(const id of checkIds)$(id).onchange=checkProgress;
$('testOpen').onclick=$('testGuideOpen').onclick=testGuide;$('testClose').onclick=()=>$('testGuide').close();
$('testReport').onclick=async()=>{refreshNorth();refreshPositionUI();const report=['DiscGolf AR · '+(demo?'Демо':'Парк')+' · '+mode,'Отрезок '+(route[index]?.number??'—')+' · '+$('northStatus').textContent,$('positionStatus').textContent,$('positionGPS').textContent,$('playerElevation').textContent,...checkIds.map((id,i)=>( $(id).checked?'✓':'□')+' Проверка '+(i+1)),$('testNotes').value].join('\n');try{await navigator.clipboard.writeText(report);$('testGuideProgress').textContent='Результаты скопированы'}catch{$('testNotes').value=report;$('testGuideProgress').textContent='Выделите и скопируйте текст заметок вручную'}};
function setTextIfChanged(id,value){const e=$(id);if(e.textContent!==value)e.textContent=value}
function logAction(action,details={}){xrController?.record?.(action,details)}
function landmark(select){
 const [n,k]=$(select).value.split(':')
 const h=route[Number(n)]
 return h?.[k]?{h,k,p:h[k],name:(k==='tee'?'ТИ ':'Корзина ')+h.number}:null
}
function showFix(){
 const a=landmark('fixHere'),b=landmark('fixLook')
 if(!a||!b)return
 const d=distance(a.p,b.p),gap=position?distance(position,a.p):null
 $('fixInfo').textContent=(gap===null?'Позиция ещё не задана':'До опоры по приложению '+gap.toFixed(1)+' м')+' · '+(d<5?'Выберите ориентир дальше 5 м':'До ориентира '+Math.round(d)+' м')
 $('fixAim').disabled=d<5
}
$('fixStart').onclick=()=>{
 if(field.isActive()){alert('Сначала завершите редактирование точки');return}
 for(const id of ['fixHere','fixLook']){
  const s=$(id);s.replaceChildren()
  route.forEach((h,n)=>{for(const k of ['tee','basket'])if(h[k])s.add(new Option((k==='tee'?'ТИ ':'Корзина ')+h.number,n+':'+k))})
  s.value=index+':'+((id==='fixHere')===!!phase?'basket':'tee')
  s.onchange=showFix
 }
 $('positionDialog').close();showFix();openPanel('fixDialog')
}
$('fixDone').onclick=()=>$('fixDialog').close()
$('fixCancel').onclick=()=>{$('fixDialog').close();openPosition()}
$('fixAim').onclick=()=>{
 showFix();if($('fixAim').disabled)return
 $('fixDialog').close()
 $('aimLabel').textContent='Стойте у '+landmark('fixHere').name+' · наведите центр на '+landmark('fixLook').name
 $('aimOverlay').hidden=false
}
$('aimBack').onclick=()=>{$('aimOverlay').hidden=true;showFix();openPanel('fixDialog')}
function applyFix(aim){
 const a=landmark('fixHere'),b=landmark('fixLook')
 if(!active||!a||!b)return
 const gap=position?distance(position,a.p):null
 if(aim){
  if(distance(a.p,b.p)<5)return
  const yaw=mode==='pro-active'?xrController?.readYaw?.():null
  if(mode==='pro-active'&&!Number.isFinite(yaw)){$('aimLabel').textContent='Поднимите камеру и дождитесь трекинга · '+b.name;return}
  if(!applyNorth(bearing(a.p,b.p))){$('aimLabel').textContent='Нет датчика направления. Используйте AR Pro';return}
  if(Number.isFinite(yaw))northCommand.yaw=yaw
 }else if(!confirm((gap===null?'Установить позицию':'Сдвиг позиции на '+gap.toFixed(1)+' м')+' · '+a.name+'? Направление останется прежним.'))return
 setAnchor(a.p,heightOf(a.h,a.k),Number.isFinite(a.h[a.k+'Height'])||String(a.h.number)==='1'&&a.k==='tee')
 logAction('Контрольная точка',{here:a.name,look:aim?b.name:null,gap})
 $('aimOverlay').hidden=true;$('fixDialog').close()
}
$('aimOK').onclick=()=>applyFix(true)
$('fixOnly').onclick=()=>applyFix(false)

function refreshPositionUI(){if($('panel').open)targetInfo();
 const local=positionMode==='local',ready=mode==='pro-active'&&xrTrack==='tracking'&&!localNeedsAnchor;
 const posLabel=local?(ready?'AR без GPS':localNeedsAnchor?'Нужна привязка':'Точка зафиксирована'):positionMode==='gps'?'GPS вручную':'GPS авто';
 setTextIfChanged('gps',posLabel+(local||accuracy===null?'':' · ±'+Math.round(accuracy)+' м'));
 setTextIfChanged('playerElevation','Высота '+(elevationKnown?'≈ '+signedHeight(playerElevation):positionMode==='local'?'≈ '+signedHeight(playerElevation)+'*':'—'));
 setTextIfChanged('positionStatus',posLabel+(demo?' · демо':'')+(local&&mode!=='pro-active'?' · без движения в Lite':'')+(localNeedsAnchor?' · повторите привязку':'')+(local&&!elevationKnown?' · * ноль высоты условный':''));
 const gap=rawGPS&&position?distance(rawGPS.point,position):null;
 setTextIfChanged('positionGPS',(rawGPS?'Системная позиция ±'+Math.round(rawGPS.accuracy)+' м':'Системной позиции нет')+' · '+gpsWhy+(gap!==null?' · разница '+Math.round(gap)+' м':''));
 $('positionGPSReturn').disabled=demo||!freshGPS(rawGPS);
}
function openPosition(){
 if(!active||!route.length)return;
 $('anchorHole').replaceChildren();for(const h of route)$('anchorHole').add(new Option('Отрезок '+h.number,String(h.number)));
 $('anchorHole').value=String(route[index].number);$('anchorElevation').value='';refreshPositionUI();openPanel('positionDialog');
}
function setAnchor(point,z=0,known=false){
 if(!active||!Array.isArray(point)||!point.every(Number.isFinite))return;
 logAction('Привязка игрока',{before:position,after:point,height:z});gpsWhy='GPS только для сравнения';position=point.slice();if(demo)simPosition=position;positionMode='local';localPristine=false;playerElevation=validHeight(z)?z:0;elevationKnown=known;anchorRevision++;localNeedsAnchor=false;arrived=false;mapCenter=null;
 refreshPositionUI();updateNavigation();saveCheckpoint(true);
}
function overrideHeight(){const raw=$('anchorElevation').value;return raw!==''&&validHeight(Number(raw))?Number(raw):null}
function anchorAt(kind){
 const h=route.find(h=>String(h.number)===$('anchorHole').value)??route[index];if(!h?.[kind])return;
 const z=overrideHeight();setAnchor(h[kind],z??heightOf(h,kind),z!==null||Number.isFinite(h[kind+'Height'])||String(h.number)==='1'&&kind==='tee');
 $('positionDialog').close();
}
$('positionOpen').onclick=openPosition;$('positionSettings').onclick=()=>{$('panel').close();openPosition()};$('positionClose').onclick=()=>$('positionDialog').close();
$('anchorTee').onclick=()=>anchorAt('tee');$('anchorBasket').onclick=()=>anchorAt('basket');
$('anchorMap').onclick=()=>{$('positionDialog').close();mapPick=true;mapCandidate=null;$('mapPositionPick').hidden=false;$('mapPickText').textContent='Тапните по своему положению';$('mapPickConfirm').disabled=true;openMap()};
$('mapPickConfirm').onclick=()=>{if(!mapCandidate)return;const z=overrideHeight();setAnchor(mapCandidate,z??playerElevation,z!==null);$('mapDialog').close()};
$('mapPickCancel').onclick=()=>{$('mapDialog').close()};
$('positionAlign').onclick=()=>{$('positionDialog').close();openNorth()};
$('positionGPSReturn').onclick=()=>{if(demo||!freshGPS(rawGPS))return;const gap=position?distance(position,rawGPS.point):null;if(gap!==null&&gap>20&&!confirm('GPS отличается на '+Math.round(gap)+' м. Переключиться несмотря на расхождение?'))return;
 logAction('Возврат к GPS');positionMode='gps';position=rawGPS.point.slice();lastGoodGPS=rawGPS;localNeedsAnchor=false;anchorRevision++;playerElevation=0;elevationKnown=false;gpsWhy='GPS включён вручную';mapCenter=null;arrived=false;refreshPositionUI();updateNavigation();saveCheckpoint(true);$('positionDialog').close()};
$('positionAuto').onclick=()=>{if(positionMode==='local'&&!demo){if(!freshGPS(rawGPS)){alert('Свежего GPS нет. Локальная позиция сохранена.');return}const result=assessGPS(rawGPS,null,route);if(!result.ok){alert(result.why+'. Локальная позиция сохранена.');return}if(position&&distance(position,rawGPS.point)>25&&!confirm('Авто GPS отличается. Переключиться?'))return;position=rawGPS.point.slice();lastGoodGPS=rawGPS;playerElevation=0;elevationKnown=false}
 logAction('Авто GPS');positionMode='auto';localNeedsAnchor=false;anchorRevision++;gpsWhy='Фильтрация GPS включена';refreshPositionUI();saveCheckpoint(true);$('positionDialog').close()};
function trackLocal(status){
 if(rehearsal&&status==='recovered'){localNeedsAnchor=false;status='tracking'}
 if(xrTrack===status)return;xrTrack=status;if(positionMode==='local'&&status==='lost')localNeedsAnchor=true;refreshPositionUI()}
function reportLocalElevation(z,known){if(validHeight(z)&&positionMode==='local'&&!localNeedsAnchor&&known){playerElevation=z}}
let lastMap=0;function frame(){requestAnimationFrame(frame);let w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(devicePixelRatio,2);if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)}c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,w,h);if(!active)return;if(mode!=='pro-active')navHits=[];if($('northDialog').open)refreshNorth();if(field.isActive()){if(performance.now()-lastMap>250){updateNavigation();mapDraw();if(mapOpen)drawMap();lastMap=performance.now()}if(mode==='lite'){const fresh=heading!==null&&performance.now()-last<2500&&(source!=='Относительный'||demo||manualNorth);field.render(cameraLive()&&fresh&&position?liteCamera(heading,pitch,$('fieldCanvas').clientWidth,$('fieldCanvas').clientHeight,(floorMemory?.cameraHeight??1.5)+playerElevation):null)}else if(mode!=='pro-active')field.render(null);return;}let fresh=(xrRunning&&xrHeading!==null)||heading!==null&&performance.now()-last<2500;let displayHeading=(xrRunning?xrHeading??heading:heading)??0;let color=phase?'#50e5ff':'#cefa59';let hole=route[index],meters=null;if(!hole)return;if(position&&hole.tee){let point=phase?hole.basket:hole.tee;target=bearing(position,point);meters=distance(position,point);if(!arrived&&meters<=(demo?1.5:7)&&(demo||(positionMode==='local'&&!localNeedsAnchor&&mode==='pro-active')||(positionMode!=='local'&&accuracy!==null&&accuracy<=10))){arrived=true;navigator.vibrate?.(150);announce('Вы у цели')}}if(performance.now()-lastMap>250){updateNavigation();mapDraw();lastMap=performance.now();if(mapOpen)drawMap()}refreshPositionUI();$('source').textContent=fresh?source:'Нет датчика';$('raw').textContent=raw;$('notice').textContent=mode==='pro-paused'?'AR Pro приостановлена':mode==='lite'&&!cameraLive()?(cameraState==='starting'?'AR Lite · запуск камеры…':cameraState==='paused'?'AR Lite · камера приостановлена':'AR Lite · включите камеру'):!fresh?'Ожидаем датчики':source==='Относительный'&&!xrRunning&&!manualNorth?'Относительный курс · тест': !position?'GPS не принят · уточните позицию':positionMode==='local'&&localNeedsAnchor?'Перепривяжитесь · позиция заморожена':`${arrived?'Вы у цели · ':''}${phase?'Корзина':'Ти'} ${hole.number} · ${Math.round(meters)} м · PAR ${hole.par} / ${hole.length} м`;let scale=$('scale');scale.textContent='';if(mode==='pro-paused'||(mode==='lite'&&!cameraLive())){$('edgeHint').textContent='';syncModeUI();return}if((!fresh&&!demo)||(!demo&&(!position||(!xrRunning&&source==='Относительный'&&!manualNorth)))){$('edgeHint').textContent='';return;}let d=wrap(target-displayHeading);let sw=scale.clientWidth;for(let i=-4;i<=4;i++){let a=norm(Math.round(displayHeading/15)*15+i*15),x=sw/2+wrap(a-displayHeading)*sw/130;let el=document.createElement('span');el.style.cssText=`position:absolute;left:${x}px;top:6px;transform:translateX(-50%);font-size:10px;text-align:center;`;el.textContent=({0:'N',90:'E',180:'S',270:'W'})[a]??a;let tick=document.createElement('div');tick.style.cssText='height:9px;width:1px;background:white;margin:4px auto';el.append(tick);scale.append(el)}let marker=document.createElement('span');marker.style.cssText='position:absolute;left:50%;bottom:0;color:'+color+';transform:translateX(-50%)';marker.textContent='◆';scale.append(marker);
if(xrRunning){$('edgeHint').textContent=Math.abs(d)>42?(d>0?'→':'←')+' '+Math.round(meters??0)+' м':'';return;} $('edgeHint').textContent='';if(mode!=='lite'||!cameraLive())return;if(position)drawOtherTarget(hole,displayHeading,w,h);if(Math.abs(d)>42){c.save();c.translate(d>0?w-28:28,h*.48);c.rotate(d>0?Math.PI/2:-Math.PI/2);chevron(0,0,19,color);c.restore();return}let x=w/2+Math.tan(d*Math.PI/180)*w*.65;let horizon=Math.max(h*.25,Math.min(h*.57,h*.40+pitch*h/100));let bottom=Math.min(h*.76,h-125);let base=Math.min(h*.70,horizon+Math.max(28,140/(1+(meters??20)/12)))-Math.max(-h*.4,Math.min(h*.4,(heightOf(hole,phase?'basket':'tee')-playerElevation)*w*.65/Math.max(1,meters??20)));let beamH=Math.min(h*.38,Math.max(90,420/(1+(meters??20)/35)));let top=Math.max(110,base-beamH),bw=Math.max(12,Math.min(50,650/((meters??20)+10)));navHits.push({kind:phase?'basket':'tee',point:{x,y:base},base:{x,y:base},top:{x,y:top},radius:bw+15});let grad=c.createLinearGradient(x-bw,0,x+bw,0);grad.addColorStop(0,'transparent');grad.addColorStop(.5,color+'bb');grad.addColorStop(1,'transparent');c.fillStyle=grad;c.fillRect(x-bw,top,bw*2,base-top);c.strokeStyle=color;c.lineWidth=2;c.shadowColor=color;c.shadowBlur=16;c.beginPath();c.ellipse(x,base,bw*1.3,8,0,0,Math.PI*2);c.stroke();c.shadowBlur=0;if(!phase){let size=Math.max(22,Math.min(w*.38,850/((meters??10)+4)));let y=base+size*.7;c.fillStyle=color+'33';c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.moveTo(x-size*.55,base);c.lineTo(x+size*.55,base);c.lineTo(x+size,y);c.lineTo(x-size,y);c.closePath();c.fill();c.stroke();c.fillStyle=color;c.textAlign='center';c.font=`bold ${Math.max(12,size*.35)}px system-ui`;c.fillText(String(hole.number).padStart(2,'0'),x,base+size*.48)}if((meters??0)>8)for(let i=1;i<=2;i++){let t=i/3;chevron(x+(w/2-x)*t,base+(bottom-base)*t,15+15*t,color)}}
// AR Lite is a compass/pitch projection only, not a measured floor.
function drawOtherTarget(hole,az,w,h){const point=phase?hole.tee:hole.basket,m=distance(position,point),d=wrap(bearing(position,point)-az);if(Math.abs(d)>40||m>150)return;const x=w/2+Math.tan(d*Math.PI/180)*w*.65,horizon=Math.max(h*.25,Math.min(h*.57,h*.40+pitch*h/100)),y=Math.min(h*.70,horizon+Math.max(28,140/(1+m/12)))-Math.max(-h*.4,Math.min(h*.4,(heightOf(hole,phase?'tee':'basket')-playerElevation)*w*.65/Math.max(1,m))),color=phase?'#caff58':'#50e5ff';navHits.push({kind:phase?'tee':'basket',point:{x,y},radius:35});c.save();c.strokeStyle=color;c.fillStyle=color;c.lineWidth=2;c.globalAlpha=.85;if(phase){const size=Math.max(15,Math.min(w*.22,500/(m+5)));c.beginPath();c.moveTo(x-size*.55,y);c.lineTo(x+size*.55,y);c.lineTo(x+size,y+size*.7);c.lineTo(x-size,y+size*.7);c.closePath();c.stroke()}else{c.beginPath();c.ellipse(x,y-8,11,4,0,0,2*Math.PI);c.stroke();c.beginPath();c.moveTo(x-11,y-8);c.lineTo(x-5,y+5);c.lineTo(x+5,y+5);c.lineTo(x+11,y-8);c.moveTo(x,y+5);c.lineTo(x,y+16);c.stroke()}c.font='600 11px system-ui';c.textAlign='center';c.shadowColor='#081018';c.shadowBlur=5;c.fillText((phase?'ТИ ':'Корзина ')+hole.number+' · '+Math.round(m)+' м',x,y-14);c.restore()}
function chevron(x,y,s,color){c.save();c.translate(x,y);c.fillStyle=color;c.shadowColor=color;c.shadowBlur=9;c.beginPath();c.moveTo(-s,0);c.lineTo(0,-s*.55);c.lineTo(s,0);c.lineTo(s,s*.28);c.lineTo(0,-s*.25);c.lineTo(-s,s*.28);c.closePath();c.fill();c.restore()}frame();
function shift(p,az,m){return destinationPoint(p,az,m)}
function makeLocal(){positionMode='auto';localNeedsAnchor=false;playerElevation=0;elevationKnown=true;anchorRevision++;localPristine=true;localEpoch++;virtualMotion={east:0,north:0};simRevision++;let p=realPosition??[55.71,37.54];demoAnchor=realPosition;simPosition=p.slice();position=simPosition;let az=(xrRunning?xrHeading??heading:heading)??0;route=Array.from({length:18},(_,i)=>{let tee=shift(p,az,8+i*100);return {number:i+1,par:3,length:87,tee,basket:shift(tee,az,87)}});demoBase=cloneRoute(route);index=0;phase=0;arrived=false;mapCenter=null;updateNavigation();saveCheckpoint(true);}
$('local').onclick=()=>{simMode='local';makeLocal();$('courseTitle').textContent='◉ discgolf.me / Демо'};$('teleport').onclick=async()=>{try{const selected=$('layout').value,p=parkById(selected);let parkHoles;if(p){if(!complete(p))throw Error('Парк ещё не заполнен');parkHoles=p.holes}else{let r=await fetch('./courses/'+selected+'.json',{cache:'no-store'});if(!r.ok)throw Error('Нет координат выбранного поля');parkHoles=normalize(await r.json());if(!parkHoles.every(h=>h.tee&&h.basket))throw Error('Не все координаты заполнены')}route=cloneRoute(applyPatch(parkHoles,readPatch(selected)).holes);demoBase=cloneRoute(route);positionMode='auto';localNeedsAnchor=false;playerElevation=0;elevationKnown=false;anchorRevision++;simMode='park';localEpoch++;virtualMotion={east:0,north:0};simRevision++;index=0;phase=0;arrived=false;position=simPosition=shift(route[0].tee,180,15);mapCenter=null;zoom=17;localPristine=false;updateNavigation();$('courseTitle').textContent='◉ Демо / '+courseName($('layout').value);saveCheckpoint(true);if(mapOpen)drawMap()}catch(e){$('notice').textContent=e.message}};
document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{if(!demo||!position)return;localPristine=false;const az=(xrRunning?xrHeading??heading??0:heading??0)+Number(b.dataset.move),a=az*Math.PI/180;virtualMotion={east:virtualMotion.east+2*Math.sin(a),north:virtualMotion.north+2*Math.cos(a)};position=simPosition=shift(position,az,2);simRevision++;arrived=false;mapCenter=null;updateNavigation();saveCheckpoint(true)});
function selectHole(i){if(!route.length)return;index=(i+route.length)%route.length;phase=0;arrived=false;localPristine=false;save();$('holeDialog').close();if(demo&&simMode==='park'){simRevision++;position=simPosition=shift(route[index].tee,180,15);mapCenter=null}updateNavigation();saveCheckpoint(true)}
$('prevHole').onclick=()=>selectHole(index-1);$('nextHole').onclick=()=>selectHole(index+1);function picker(){$('holeGrid').replaceChildren(...route.map((h,i)=>{let b=document.createElement('button');b.textContent=h.number;b.setAttribute('aria-label','ТИ '+h.number);b.setAttribute('aria-current',i===index?'true':'false');b.onclick=()=>selectHole(i);return b}));openPanel('holeDialog')}$('chooseHole').onclick=picker;$('progress').onclick=picker;$('holeClose').onclick=()=>$('holeDialog').close();
let swipeStart=null,swipeEnds=0;const holeStrip=$('holesNav');
holeStrip.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;swipeStart={id:e.pointerId,x:e.clientX,y:e.clientY}});
holeStrip.addEventListener('pointerup',e=>{if(!swipeStart||e.pointerId!==swipeStart.id)return;const dx=e.clientX-swipeStart.x,dy=e.clientY-swipeStart.y;swipeStart=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5){swipeEnds=performance.now()+400;selectHole(index+(dx<0?1:-1));e.preventDefault()}});
holeStrip.addEventListener('pointercancel',()=>swipeStart=null);
holeStrip.addEventListener('click',e=>{if(performance.now()<swipeEnds){e.preventDefault();e.stopImmediatePropagation();swipeEnds=0}},true);
function merc(p,z){let n=256*2**z,lat=Math.max(-85,Math.min(85,p[0]))*Math.PI/180;return [(p[1]+180)/360*n,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*n]}
function unmerc(p,z){let n=256*2**z;return [Math.atan(Math.sinh(Math.PI*(1-2*p[1]/n)))*180/Math.PI,p[0]/n*360-180]}
function openPanel(id){const el=$(id);if(!el.open){if(xrRunning)el.show();else el.showModal()}}
function openMap(){mapOpen=true;mapCenter=mapPick?(position??route[index]?.tee):null;openPanel('mapDialog');drawMap()}$('mapClose').onclick=()=>$('mapDialog').close();$('mapDialog').onclose=()=>{mapOpen=false;mapPick=false;mapCandidate=null;$('mapPositionPick').hidden=true};$('zoomIn').onclick=()=>{zoom=Math.min(19,zoom+1);drawMap()};$('zoomOut').onclick=()=>{zoom=Math.max(3,zoom-1);drawMap()};$('centerMap').onclick=()=>{mapCenter=null;drawMap()};let tileKey='',drag=null;let osm=$('osm');osm.onpointerdown=e=>{if(e.target.closest('button,a'))return;drag=[e.clientX,e.clientY,merc(mapCenter??position??route[index].tee,zoom)];osm.setPointerCapture(e.pointerId)};osm.onpointermove=e=>{if(!drag)return;mapCenter=unmerc([drag[2][0]-e.clientX+drag[0],drag[2][1]-e.clientY+drag[1]],zoom);drawMap()};osm.onpointerup=e=>{if(mapPick&&drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<8){const r=osm.getBoundingClientRect(),c=merc(mapCenter??position??route[index].tee,zoom);mapCandidate=unmerc([c[0]+e.clientX-r.left-osm.clientWidth/2,c[1]+e.clientY-r.top-osm.clientHeight/2],zoom);$('mapPickConfirm').disabled=false;$('mapPickText').textContent='Положение выбрано · подтвердите';drawMap()}drag=null};osm.onpointercancel=()=>drag=null;osm.onwheel=e=>{e.preventDefault();zoom=Math.max(3,Math.min(19,zoom+(e.deltaY<0?1:-1)));drawMap()};
pinch(osm,()=>({z:zoom,center:merc(mapCenter??position??route[index].tee,zoom)}),(z,c)=>{zoom=z;mapCenter=unmerc(c,z);drawMap()});
function drawMap(){if(!route.length||!route[index].tee)return;let w=osm.clientWidth,h=osm.clientHeight;if(!w||!h)return;let center=merc(mapCenter??position??route[index].tee,zoom),left=center[0]-w/2,top=center[1]-h/2,tx=Math.floor(left/256),ty=Math.floor(top/256),nx=Math.ceil((left+w)/256),ny=Math.ceil((top+h)/256),key=[mapLayer,zoom,tx,ty,nx,ny].join(':');let tiles=$('tiles');if(key!==tileKey){tileKey=key;tiles.replaceChildren();let n=2**zoom;for(let x=tx;x<nx;x++)for(let y=ty;y<ny;y++){if(y<0||y>=n)continue;let im=new Image();im.src=tileURL(mapLayer,zoom,x,y);im.dataset.x=x;im.dataset.y=y;im.alt='';tiles.append(im)}}for(let im of tiles.children){im.style.left=(+im.dataset.x*256-left)+'px';im.style.top=(+im.dataset.y*256-top)+'px'}let el=$('mapOverlay'),g=el.getContext('2d');el.width=w*2;el.height=h*2;g.scale(2,2);let xy=p=>{let q=merc(p,zoom);return [q[0]-left,q[1]-top]};function dot(p,col,r,label){let [x,y]=xy(p);g.fillStyle=col;g.strokeStyle='#18262d';g.lineWidth=2;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();if(label){g.fillStyle='#172015';g.font='bold 10px system-ui';g.textAlign='center';g.fillText(label,x,y+3)}}(rehearsal?holes:route).forEach(q=>{let a=xy(q.tee),b=xy(q.basket);g.strokeStyle='#729a27';g.lineWidth=2;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();dot(q.tee,'#caff58',9,q.number);dot(q.basket,'#50e5ff',5)});if(rawGPS&&positionMode==='local'&&!demo)dot(rawGPS.point,'#f4af45',5);if(position)dot(position,'#2196ff',7);if(mapPick&&mapCandidate)dot(mapCandidate,'#f7f7ff',9);const selected=route[index];dot(selected.tee,'#caff58',12,selected.number);dot(selected.basket,'#50e5ff',9,selected.number);const [x,y]=xy(phase?selected.basket:selected.tee);g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.arc(x,y,16,0,2*Math.PI);g.stroke()}
import('./xr.js?v=453').then(m=>m.initXR({pauseCamera:pauseForXR,resumeCamera:handleXREnd,onSessionReady:markXRReady,rememberFloor,beginDemo:()=>begin(true,null,true),navFrame:renderNavHits,reportTracking:trackLocal,reportElevation:reportLocalElevation,fieldFrame:(pose,offset,floor)=>{if(field.isActive()){return field.render(pose&&position?xrCamera(pose,offset,floor,$('fieldCanvas').clientWidth,$('fieldCanvas').clientHeight,verticalCalibration):null)}},state:()=>({scanLaunch:$('scanLaunch').checked,rehearsal,verticalCalibration,smartTargets,fieldMode:field.isActive(),active,demo,position,positionMode,anchorRevision,simRevision,rawGPS,gpsWhy,xrTrack,playerElevation,elevationKnown,localNeedsAnchor,heading,source,manualNorth,northCommand,fresh:heading!==null&&performance.now()-last<2500,hole:route[index],phase,simMode,localPristine,localEpoch,virtualMotion,mode,roundId:session,floorMemory,fastFloor:$('fastFloor').checked}),placeLocalTee:({viewer,hit,offset})=>{if(!active||!demo||simMode!=='local'||!position||!route[index])return null;const h=localTeeFromHit(position,route[index],viewer,hit,offset);route[index]=h;demoBase=demoBase.map(b=>String(b.number)===String(h.number)?cloneRoute([h])[0]:b);localPristine=false;arrived=false;mapCenter=null;updateNavigation();saveCheckpoint(true);return h},reportHeading:(a)=>{xrHeading=a},movePhysical:(az,m)=>{if(position&&!localNeedsAnchor){localPristine=false;position=localStep(position,az,m);if(demo)simPosition=position;}},alignLocal:()=>{if(demo&&simMode==='local'&&localPristine)makeLocal()}})).then(controller=>{
 xrController=controller
 const supported=typeof $('xrNav').onclick==='function'
 $('go').textContent=supported?'Начать · AR Pro':'Начать · AR Lite'
 $('goLite').hidden=!supported
 if(waitingForPro&&active){
  waitingForPro=false
  if(!supported)switchToLite()
  else if(navigator.userActivation?.isActive)launchPreferred()
  else $('resumeDetail').textContent='AR Pro готов. Нажмите «Продолжить AR Pro» для запуска камеры.'
 }
}).catch(e=>{xrController={};if(waitingForPro&&active)switchToLite();$('xrStatus').textContent=e.message; if(mode==='pro-paused')$('resumeDetail').textContent='AR Pro не загрузилась: '+e.message});
const BUILD='4.5.3';
let refreshing=false;
async function checkUpdate(manual=false){if(active&&!manual)return;try{const r=await fetch('./version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const v=await r.json();if(v.version!==BUILD){if(manual||confirm('Доступна версия '+v.version+'. Обновить приложение?')){const u=new URL(location.href);u.searchParams.set('v',v.version);u.searchParams.set('t',Date.now());saveCheckpoint(true);location.replace(u.href);}}else if(manual){alert('Установлена актуальная версия '+BUILD)}}catch(e){if(manual)alert('Не удалось проверить обновление: '+e.message)}}
$('refreshApp').onclick=()=>checkUpdate(true);
if('serviceWorker'in navigator){navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(console.warn);navigator.serviceWorker.addEventListener('controllerchange',()=>{if(refreshing)return;refreshing=true;checkUpdate()});}
function restoreActiveRound(){let cp=null;try{cp=decodeCheckpoint(sessionStorage.getItem(CHECKPOINT_KEY))}catch{}if(!cp)return;if($('layout').value!==cp.layout){$('layout').value=cp.layout;load()}begin(cp.demo,cp,cp.mode==='pro')}
restoreActiveRound();checkUpdate();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!active)checkUpdate()});


if(document.querySelector?.('.hub')){
 $('playScan').onclick=async()=>{
  $('playScan').disabled=true
  try{
   $('layout').value='42807';await load()
   if(baseId!=='42807'||!holes[0]?.tee||!holes[0]?.basket)throw Error('Не удалось открыть карту парка')
   $('start').value='0';rehearsal=true;document.body.classList.add('training')
   begin(false,null,false,true);route=holes.slice();index=0;phase=0;setAnchor(holes[0].basket,heightOf(holes[0],'basket'),Number.isFinite(holes[0].basketHeight));zoom=16
   $('walk').hidden=false;openMap()
   const points=holes.flatMap(h=>[h.tee,h.basket])
   mapCenter=[0,1].map(k=>{const a=points.map(p=>p[k]);return (Math.min(...a)+Math.max(...a))/2})
   while(zoom>10&&points.some(p=>merc(p,zoom).some((n,k)=>Math.abs(n-merc(mapCenter,zoom)[k])>[osm.clientWidth,osm.clientHeight][k]*.41)))zoom--
   drawMap()
  }catch(e){$('scanError').textContent=e.message}
  finally{$('playScan').disabled=false}
 }
 const leaveOverview=()=>{if(active&&rehearsal&&mode==='map-first')launchPreferred()}
 $('walk').onclick=()=>{$('mapDialog').close();leaveOverview()}
 $('mapClose').onclick=$('walk').onclick
 $('mapDialog').addEventListener('close',leaveOverview)
 $('mapDialog').addEventListener('close',()=>{$('walk').hidden=true})
 let catalog=[]
 function list(){
  const q=$('findPark').value.toLowerCase().trim()
  $('results').replaceChildren()
  for(const [id,name,city] of catalog.filter(([id,n,c])=>(n+' '+c+' '+id+(n.includes('Palace of Pioneers')?' дворец пионеров москва':'')).toLowerCase().includes(q)).slice(0,40)){
   const b=document.createElement('button')
   b.textContent=name+(city?' · '+city:'')
   b.onclick=()=>{
    if(id==='42807'){$('metrixDialog').close();$('layout').value=id;$('layout').onchange();return}
    $('choice').textContent=name;$('manualImport').open=false
    $('metrixLink').value='https://discgolfmetrix.com/course/'+id
    $('importStatus').textContent='Вставьте код интеграции для загрузки координат'
    $('metrixCode').focus();$('metrixCode').scrollIntoView({block:'center'})
   };$('results').append(b)
  }
  if(!$('results').childElementCount)$('results').textContent='Нет совпадений. Попробуйте другое название.'
 }
 $('findPark').oninput=list
 $('importOpen').addEventListener('click',async()=>{
  const status=$('catalogStatus')
  try{catalog=await (await fetch('./catalog.json')).json();status.textContent='Россия · сохранённый каталог';list()}catch{}
  try{
   const data=await (await fetch('https://discgolfmetrix.com/api.php?content=courses_list&country_code=RU',{credentials:'omit',signal:AbortSignal.timeout(8000)})).json()
   catalog=data.courses.filter(x=>+x.Type===2&&!x.Enddate&&/^\d+$/.test(x.ID)).map(x=>[String(x.ID),String(x.Fullname||x.Name).replaceAll('&rarr;','→'),x.City||''])
   status.textContent='Россия · '+catalog.length+' схем из Metrix';list()
  }catch{if(!catalog.length)status.textContent='Каталог недоступен. Откройте файл или вставьте ссылку.'}
 })
}
