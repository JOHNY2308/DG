import {catalogUI} from './catalog-ui.js?v=641'
import {en,translate} from './language.js?v=641'
import {ios,clipURL} from './ios-ar.js?v=641'
const wallMode=false
const classicMode=new URLSearchParams(globalThis.location?.search).get('engine')==='485'
import {catalogRequest,publishable,keyFor} from './shared.js?v=641'
import {routeScanner} from './route-scan.js?v=641'
let roundKey=null,manualPoint=null,scanning=false,scanPro=false
import {orientation,transfer} from './tag-pose.js?v=641'
let tagFix=null,tagMotion=null
window.addEventListener('deviceorientation',e=>{tagMotion=orientation(e)})
import {pinch} from './pinch.js?v=641';
import {encodePark,decodePark} from './guest.js?v=641'
let teeSelection=0;var rehearsal=false;
import {clampPitch,teeVisibility} from './ar-calibration.js?v=641';
import {fit,calibrate,xy} from './park-calibration.js?v=641';
import {distance,bearing,normalize,cycle} from './core.js?v=641';
import {wrap,norm,pose,quaternionPose} from './sensors.js?v=641';
import {destinationPoint,localTeeFromHit} from './placement.js?v=641';
import {CHECKPOINT_KEY as baseCheckpoint,encodeCheckpoint,decodeCheckpoint} from './checkpoint.js?v=641';
import {validateFloorMemory} from './floor-memory.js?v=641';
import {readParks,complete,LAYER_KEY} from './park-store.js?v=641';
import {tileURL,credit} from './map-layer.js?v=641';
import {initParkEditor} from './park-editor.js?v=641';
import {readPatch,writePatch,applyPatch,importPatch,mergePatch} from './field-patches.js?v=641';
import {initFieldEditor} from './field-editor.js?v=641';
import {gpsSample,freshGPS,assessGPS,localStep,heightOf,validHeight,signedHeight} from './positioning.js?v=641';
import {liteCamera,xrCamera,project,hitTarget,teePadGeometry,liteGuide} from './field-geometry.js?v=641';
import {optics,cameraFor} from './lite-vision.js?v=641';

const $=id=>document.getElementById(id), video=$('camera'),canvas=$('ar'),c=canvas.getContext('2d');let active=false,stream,watch,absoluteSensor,heading=null,pitch=0,source='',last=0,rawRelative=null,offset=null,relativeLast=0,accuracy=null,target=90,index=0,phase=0,session=0;let raw='';let xrHeading=null;let localPristine=true,localEpoch=0,virtualMotion={east:0,north:0};let xrRunning=false,simRevision=0,mode='none',xrController=null,trackingActive=false,trackingEpoch=0;
let realPosition=null,simPosition=null,simMode='local',demoAnchor=null,zoom=17,mapCenter=null;let holes=[],route=[],demo=true,position=null,arrived=false,mapOpen=false,loading=0;
const horizonKey=wallMode?'dg-vertical-xr8':classicMode?'dg-vertical-485':'dg-vertical-calibration'
// Keep the legacy limit available, but require confirmation before reapplying.
const backupKey=horizonKey+'-before601'
if(!wallMode&&!classicMode&&Math.abs(Number(localStorage.getItem(horizonKey)))===8&&localStorage.getItem(backupKey)==null){
 localStorage.setItem(backupKey,localStorage.getItem(horizonKey))
 localStorage.setItem(horizonKey,'0')
}
const legacyAngle=localStorage.getItem(backupKey)
$('restoreLegacy').hidden=legacyAngle==null
$('restoreLegacy').textContent='Вернуть '+legacyAngle+'°'
$('restoreLegacy').onclick=()=>previewAngle(Number(legacyAngle))
let verticalCalibration=clampPitch(localStorage.getItem(horizonKey)??0),smartTargets=localStorage.getItem("dg-smart-targets")!=="0";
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
  localStorage.setItem(horizonKey,String(verticalCalibration))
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
const CHECKPOINT_KEY=baseCheckpoint+(wallMode?'-wall8':classicMode?'-485':'')
let lastCheckpoint=0,floorMemory=null,demoBase=[];
let positionMode='auto',rawGPS=null,lastGoodGPS=null,gpsWhy='Ожидаем GPS',gpsStreak=0,anchorRevision=0,playerElevation=0,elevationKnown=false,localNeedsAnchor=false,xrTrack='none',mapPick=false,mapCandidate=null;

let baseHeading=null,headingBias=0,manualNorth=false,northCommand=null,northSerial=0,scanSectors=null,scanStarted=0,lastNorthSample=null;
const cloneRoute=r=>r.map(h=>({...h,tee:h.tee.slice(),basket:h.basket.slice()}));
function saveCheckpoint(force=false){if(rehearsal)return;
 if(!active||!route.length||(!force&&performance.now()-lastCheckpoint<1000))return;lastCheckpoint=performance.now();
 try{const raw=encodeCheckpoint({active,route,demoBase,index,phase,demo,position,positionMode,playerElevation,elevationKnown,simMode,mode,localPristine,localEpoch,virtualMotion,floorMemory,zoom,layout:$('layout').value,courseTitle:$('courseTitle').textContent.replace(/^◉\s*/,''),simOpen:!$('sim').hidden,voice:$('voice').checked});if(raw)sessionStorage.setItem(CHECKPOINT_KEY,raw)}catch{}
}
function clearCheckpoint(){floorMemory=null;try{sessionStorage.removeItem(CHECKPOINT_KEY)}catch{}}
const save=()=>{if(rehearsal)return;if(!demo)localStorage.setItem('dg15-round',JSON.stringify({layout:$('layout').value,courseTitle:$('courseTitle').textContent.replace(/^◉\s*/,''),route,index,phase}));saveCheckpoint(true);};
let cameraEpoch=0,cameraTask=null,cameraReady=false,cameraState='idle',cameraError='';
import {atFrame,quiet,restFilter,walkCheck} from './motion6.js?v=641'
import {reserveSensor,bridgeHeading} from './reserve.js?v=641'
let reserveOn=localStorage.getItem('dg-reserve-602')==='1',reserve=reserveSensor(),bridge=null
function toggleReserve(value){
 reserveOn=value;bridge=null;reserve=reserveSensor()
 for(const id of ['expHome','expRound'])$(id).checked=value
}
toggleReserve(reserveOn)
for(const id of ['expHome','expRound'])$(id).onchange=()=>{
 toggleReserve($(id).checked);localStorage.setItem('dg-reserve-602',reserveOn?'1':'0')
}
function reserveFrame(){
 if(!reserveOn||!active||!(mode==='lite'||wallMode&&mode==='pro-active')||!position){bridge=null;return null}
 const now=performance.now(),sensor=now-last<350?heading:null,read=reserve.read()
 const wall=mode==='pro-active',vision=visionActive()
 const key=[session,mode,anchorRevision,visionEpoch,source].join('/')
 if(bridge?.key!==key)bridge=null
 const az=wall?xrHeading:vision?visionHeading():heading
 const live=wall?wallBound&&xrTrack==='tracking'&&!localNeedsAnchor:vision?visionReady():positionMode!=='local'||!bridge
 if(live&&Number.isFinite(az)&&Number.isFinite(sensor)){
  bridge={key,az,sensor,t:now,...read};return null
 }
 if(!bridge||wall&&xrTrack!=='interrupted'||vision&&visionReady())return null
 const steps=read.steps-bridge.steps
 if(!wall&&!vision&&steps<2&&sensor!=null)return null
 const dir=bridgeHeading(bridge,read,sensor,now)
 if(dir===null)return {text:'Нет курса · уточните место'}
 const point=route[index]?.[phase?'basket':'tee']
 if(!point)return null
 const diff=wrap(bearing(position,point)-dir)
 const arrow=distance(position,point)<1?'Рядом':Math.abs(diff)<10?'↑':(diff>0?'→ ':'← ')+Math.round(Math.abs(diff))+'°'
 return {dir:norm(dir),text:'≈ '+(phase?'Корзина ':'ТИ ')+route[index].number+' '+arrow+' · '+(steps?'шагов ≈ '+steps:'позиция сохранена')}
}
let liteRun=null,liteMessage='',liteUntil=0,history6=[],frame6=null,motion6=null,rest6=restFilter()
$('liteRun').onclick=()=>{if(!visionReady())return;liteRun=walkCheck();liteUntil=0;liteMessage='Встаньте на А';$('litePlusDialog').close()}
globalThis.addEventListener?.('devicemotion',e=>{
 if(reserveOn&&active&&(mode==='lite'||wallMode&&mode==='pro-active'))reserve.push(e,performance.now())
 if(!visionActive())return
 const a=e.acceleration,g=e.rotationRate
 motion6={time:performance.now(),accel:a&&[a.x,a.y,a.z],gyro:g&&[g.alpha,g.beta,g.gamma]}
})
function watchFrames(epoch){
 if(!video.requestVideoFrameCallback||!visionActive()||epoch!==visionEpoch)return
 video.requestVideoFrameCallback((now,m)=>{
  if(epoch!==visionEpoch||!visionActive())return
  frame6={t:m.captureTime??m.presentationTime??now,kind:m.captureTime!=null?'capture':'presentation',media:m.mediaTime}
  watchFrames(epoch)
 })
}
let visionOn=false,visionWorker=null,visionEpoch=0,visionBusy=false,visionOrigin=null,visionReport=null,visionState='search',visionFrameAt=-Infinity,visionRequested=-Infinity,visionVideoTime=-1,visionSample=null,visionLog=[],visionSession=0,visionHome=false,visionBreak=false,rawHeading=null,cameraRoll=0
let visionHeight=Math.max(.6,Math.min(2.2,Number(localStorage.getItem('dg-lite-height'))||1.5)),visionFov=Math.max(45,Math.min(110,Number(localStorage.getItem('dg-lite-fov'))||72))
$('liteHeight').value=Math.round(visionHeight*100);$('liteFov').value=visionFov
function visionActive(){return visionOn&&active&&mode==='lite'}
function visionReady(){return visionActive()&&visionState==='tracking'&&!visionBreak&&performance.now()-visionFrameAt<450}
function visionHeading(){return norm((rawHeading??heading??0)+headingBias-(visionReport?.yaw??0)*180/Math.PI)}
function viewCamera(az,w,h){
 if(!visionActive()||!video.videoWidth||!video.videoHeight)return liteCamera(az,pitch,w,h,(floorMemory?.cameraHeight??1.5)+playerElevation)
 return cameraFor({heading:az,pitch,roll:cameraRoll,height:(visionReport?.height??visionHeight)+playerElevation},w,h,optics(w,h,video.videoWidth,video.videoHeight,visionFov))
}
function visionRecord(event,data={}){
 if(!visionOn&&event!=='disabled')return
 if(visionLog.length>=18000)visionLog.splice(0,1000)
 visionLog.push({time:Math.round(performance.now()),event,epoch:visionEpoch,...data})
}
function visionText(){
 if(visionReady()&&(liteRun||performance.now()<liteUntil)&&liteMessage)return liteMessage
 if(visionState==='tracking'&&!visionReady())return 'Ожидаем свежий кадр · метки скрыты'
 return ({returning:'Верните камеру к прежнему участку пола',search:'Наклоните камеру на землю',floor:'Наклоните камеру на землю',texture:'Мало деталей · наведите на текстуру',lost:'Метки скрыты · верните камеру к земле',reanchor:'Трекинг потерян · укажите место заново',tracking:'Точек '+(visionReport?.count??0)+' · путь '+(visionReport?.path??0).toFixed(1)+' м',error:'Трекинг недоступен · откройте настройки',waiting:'Ожидаем камеру и датчики'})[visionState]??'Ожидаем камеру'
}
function stopVisionWorker(){visionEpoch++;visionWorker?.terminate();visionWorker=null;visionBusy=false;visionHome=false}
function resetVision(){
 if(!visionOn)return
 visionEpoch++;visionBusy=false;visionBreak=false;visionState='search';visionReport=null;visionFrameAt=-Infinity;visionRequested=-Infinity;visionVideoTime=-1
 history6=[];frame6=null;motion6=null;rest6=restFilter();liteRun=null;liteUntil=0;watchFrames(visionEpoch)
 visionOrigin=position?.slice()??null;visionRecord('anchor',{position:visionOrigin,height:visionHeight,fov:visionFov})
 if(visionWorker)visionWorker.postMessage({type:'reset',epoch:visionEpoch,height:visionHeight})
}
function interruptVision(){
 if(!visionOn)return
 if(visionReport?.ever){visionBreak=true;visionState='reanchor';localNeedsAnchor=true;visionRecord('camera-interrupted')}
 stopVisionWorker()
}
function disableVision(){
 if(!visionOn)return
 $('litePlaceInline').hidden=true;$('liteAim').hidden=true;$('homeTargets').textContent='Дома · цели 2–5 м';
 visionRecord('disabled');visionOn=false;stopVisionWorker();visionReport=null;visionBreak=false
}
function startVisionWorker(){
 if(visionWorker)return true
 if(typeof Worker==='undefined'){visionState='error';return false}
 try{
  visionWorker=new Worker(new URL('./lite-vision-worker.js?v=641',import.meta.url),{type:'module'})
  visionWorker.onmessage=({data:m})=>{
   if(m.epoch!==visionEpoch||!visionActive())return
   visionBusy=false
   if(m.error){visionState='error';visionBreak=true;visionRecord('error',{message:m.error});return}
   const r=m.result;
   if(visionBreak||!visionOrigin)return
   visionReport=r;visionState=r.status;visionFrameAt=m.frameTime
   if(liteRun&&r.status!=='tracking')liteRun(null,performance.now())
   if(r.status==='tracking'){
    const now=performance.now(),input={x:r.e,y:r.height,z:r.n},filtered=rest6(input,now,quiet(motion6,now))
    r.restHeld=filtered!==input;r.e=filtered.x;r.n=filtered.z;r.height=filtered.y
    if(liteRun){
     const result=liteRun(filtered,now);liteMessage=result.text
     if(result.done){visionRecord('auto-2m',result);liteRun=null;liteUntil=now+12000}
    }
    const meters=Math.hypot(r.e,r.n),az=Math.atan2(r.e,r.n)*180/Math.PI
    position=destinationPoint(visionOrigin,az,meters);if(demo)simPosition=position
    positionMode='local';gpsWhy='Камера Lite+ · GPS для сравнения';localNeedsAnchor=false;localPristine=false
   }else if(r.status==='reanchor'){visionBreak=true;localNeedsAnchor=true}
   visionRecord('frame',{...r,sync:m.sync,imu:motion6,processing:Math.round(m.processing),heading:rawHeading,pitch,roll:cameraRoll,position:position?.slice()})
  }
  visionWorker.onerror=e=>{visionBusy=false;visionState='error';visionBreak=true;visionRecord('worker-error',{message:e.message});stopVisionWorker()}
  visionWorker.postMessage({type:'reset',epoch:visionEpoch,height:visionHeight});return true
 }catch(e){visionState='error';visionRecord('worker-error',{message:e.message});return false}
}
function visionFrame(w,h){
 if(!visionActive()||visionBreak||!w||!h)return
 if(!position||!cameraLive()||!video.videoWidth||!video.videoHeight||heading===null||performance.now()-last>550||(!demo&&source==='Относительный'&&!manualNorth)){visionState='waiting';return}
 if(w>h){visionState='floor';return}
 const now=performance.now()
 if(visionBusy){if(now-visionRequested>1800){visionBreak=true;localNeedsAnchor=true;visionState='reanchor';stopVisionWorker();visionRecord('worker-timeout')}return}
 if(now-visionRequested<90||video.currentTime===visionVideoTime)return
 if(!visionOrigin)visionOrigin=position.slice()
 if(visionHome){visionHome=false;$('homeTargets').onclick()}
 if(!startVisionWorker())return
 try{
  const sw=Math.max(80,Math.round(460*w/h)),sh=460
  if(!visionSample)visionSample=document.createElement('canvas')
  if(visionSample.width!==sw||visionSample.height!==sh){visionSample.width=sw;visionSample.height=sh}
  const ctx=visionSample.getContext('2d',{willReadFrequently:true}),scale=Math.max(sw/video.videoWidth,sh/video.videoHeight),vw=video.videoWidth*scale,vh=video.videoHeight*scale
  ctx.drawImage(video,(sw-vw)/2,(sh-vh)/2,vw,vh)
  const data=ctx.getImageData(0,0,sw,sh).data
  visionRequested=now;visionVideoTime=video.currentTime;visionBusy=true
  const stamp=frame6&&Math.abs(frame6.media-video.currentTime)<.09&&now-frame6.t>=0&&now-frame6.t<250?frame6:null
  const aligned=stamp&&atFrame(history6,stamp.t)
  const sensor=aligned&&Math.abs(aligned.t-stamp.t)<65?aligned:{heading:rawHeading??heading,pitch,roll:cameraRoll,t:last}
  visionWorker.postMessage({type:'frame',sync:{source:stamp?.kind??'arrival',age:now-(stamp?.t??now),sensorDelta:sensor.t-(stamp?.t??now),sensor},epoch:visionEpoch,pixels:data.buffer,w:sw,h:sh,focal:optics(sw,sh,video.videoWidth,video.videoHeight,visionFov),orientation:{heading:norm(sensor.heading+headingBias),pitch:sensor.pitch,roll:sensor.roll},time:now},[data.buffer])
 }catch(e){visionState='error';visionBreak=true;visionRecord('capture-error',{message:e.message});stopVisionWorker()}
}
function beginVision(isDemo){
 if(active||(!isDemo&&!holes.length))return
 visionLog=[];visionSession=Date.now();begin(isDemo,undefined,false,false,true)
 setAnchor(isDemo?position:route[index].tee,isDemo?0:heightOf(route[index],'tee'),isDemo||Number.isFinite(route[index].teeHeight))
 visionHome=isDemo
}
function openVisionSettings(){
 $('liteRun').disabled=!visionReady();$('panel').close();$('litePlusInfo').textContent=visionOn&&liteUntil>0?liteMessage:visionOn?'Lite+ · '+visionText():'Включить оценку движения камерой. Нужна известная стартовая точка.'
 $('litePlusApply').disabled=mode!=='lite'||!position||(!demo&&localNeedsAnchor);$('litePlusOff').hidden=!visionOn;$('litePlace').hidden=!demo||!visionOn
 openPanel('litePlusDialog')
}
$('goLitePlus').onclick=()=>beginVision(false);$('demoLitePlus').onclick=()=>beginVision(true)
$('litePlusSettings').onclick=openVisionSettings
$('litePlusClose').onclick=()=>$('litePlusDialog').close()
$('litePlusAnchor').onclick=()=>{$('litePlusDialog').close();openPosition()}
$('litePlusApply').onclick=()=>{
 if(!active||mode!=='lite'||!position||(!demo&&localNeedsAnchor))return
 const h=Number($('liteHeight').value)/100,f=Number($('liteFov').value)
 if(!(h>=.6&&h<=2.2&&f>=45&&f<=110)){alert('Высота 60–220 см, угол 45–110°');return}
 if(!demo&&positionMode!=='local'||!demo&&localNeedsAnchor){$('litePlusDialog').close();openPosition();return}
 visionHeight=h;visionFov=f;localStorage.setItem('dg-lite-height',String(h));localStorage.setItem('dg-lite-fov',String(f))
 if(!visionOn){visionLog=[];visionSession=Date.now();visionOn=true}
 setAnchor(position,playerElevation,elevationKnown);$('litePlusDialog').close()
}
$('litePlusOff').onclick=()=>{disableVision();$('litePlusDialog').close();refreshPositionUI()}
function canResumeVision(){return visionActive()&&position&&['returning','reanchor'].includes(visionState)}
$('litePlaceInline').onclick=()=>{
 if(canResumeVision()){
  visionRecord('stationary-confirmed')
  setAnchor(position,playerElevation,elevationKnown)
  return
 }
 if(!demo||!visionReady()||!position)return
 const cam=viewCamera(visionHeading(),canvas.clientWidth,canvas.clientHeight),[e,u,n]=cam.toGeo(0,0,1)
 const m=cam.height*Math.hypot(e,n)/-u
 if(!(u<-.15&&m>=.5&&m<=6)){alert('Наведите центр экрана на землю в 0,5–6 метрах');return}
 const az=norm(Math.atan2(e,n)*180/Math.PI),tee=shift(position,az,m),h=route[index],next={...h,tee,basket:shift(tee,az,3),length:3}
 route[index]=next;demoBase=demoBase.map(b=>String(b.number)===String(h.number)?cloneRoute([next])[0]:b);arrived=false;updateNavigation();$('litePlusDialog').close()
}
$('litePlusJournal').onclick=()=>{
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({version:'6.4.1',started:visionSession,height:visionHeight,fov:visionFov,rows:visionLog},null,2)],{type:'application/json'}));a.href=url;a.download='discgolf-lite-plus-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}

function cameraLive(){return !!(cameraReady&&stream&&stream.getTracks().some(t=>(!t.kind||t.kind==='video')&&t.readyState!=='ended'&&!t.muted)&&video.paused!==true)}
let room=null,wallBound=false,wallSince=0
function pendingWall(){
 return wallMode&&active&&xrRunning&&(!wallBound||xrTrack!=='tracking'||localNeedsAnchor)
}
let liteFallback=''
function startupUI(){
 if(!wallMode){document.body.classList.remove('wall-wait');return}
 const waiting=pendingWall(),starting=waiting&&!wallBound&&xrTrack!=='scanning'&&!document.body.classList.contains('floor-scanning')
 $('warm').hidden=!starting
 $('next').hidden=starting
 $('next').disabled=waiting&&!wallBound
 document.body.classList.toggle('wall-wait',!!starting)
 if(!starting)return
 const sec=Math.max(0,Math.floor((performance.now()-wallSince)/1000))
 const camera=mode==='pro-starting'
 for(const id of ['roomProgress','roomInfo','roomCapture','roomRestart','roomMeasure','roomMotion','warmLite'])$(id).hidden=true
 $('roomSkip').hidden=false
 $('roomSkip').disabled=false
 $('warmPosition').hidden=!!position||camera
 setTextIfChanged('warmTitle',camera?'Включаем камеру':!position?'Укажите своё место':'Запуск AR Pro · '+sec+' с')
 setTextIfChanged('warmHelp',camera?'Разрешите камеру. Без ручной проверки пространства.':!position?'Выберите точку старта на карте.':'Метки появятся автоматически при первой надёжной позе. Если движок не справится, можно продолжить в Lite.')
 $('warm').classList.remove('guideOn')
}
$('warmPosition').onclick=()=>openPosition()
$('roomSkip').onclick=()=>{if(xrController?.end)xrController.end('lite');else switchToLite()}
$('roomMotion').onclick=async()=>{
 const b=$('roomMotion')
 try{
  const permission=await globalThis.DeviceMotionEvent.requestPermission()
  b.textContent=permission==='granted'?'Доступ есть · ждём данные':'Разрешите движение в настройках браузера'
 }catch{b.textContent='Доступ не получен · повторить'}
}
$('warmMap').onclick=()=>openMap()
$('warmLite').onclick=()=>{if(xrController?.end)xrController.end('lite');else switchToLite()}
function syncModeUI(){
 startupUI()
 document.body.classList.toggle('pro-paused',active&&mode==='pro-paused');
 $('xrResumePanel').hidden=!(active&&mode==='pro-paused');
 $('cameraRetryInline').hidden=!(active&&mode==='lite'&&!cameraLive()&&cameraState!=='starting'&&!document.hidden);
}
function setMode(next){mode=next;xrRunning=next==='pro-active'||next==='pro-starting';syncModeUI();saveCheckpoint(true)}
function setCameraState(next,message=''){cameraState=next;cameraError=message;$('cameraStatus').textContent=message||({idle:'Камера выключена',paused:'Камера приостановлена',starting:'Камера запускается…',ready:'Камера активна',error:'Камера недоступна'})[next];syncModeUI()}
function stopCamera(next='paused'){
 if(cameraReady&&visionActive())interruptVision();cameraEpoch++;cameraTask=null;cameraReady=false;const old=stream;stream=null;video.srcObject=null;old?.getTracks().forEach(t=>{try{t.stop()}catch{}});setCameraState(next);
}
function wantsLite(){return !scanning&&active&&mode==='lite'&&!document.hidden}
export function pauseForXR(){disableVision();liteFallback='';if(wallMode){room=null;$('roomMotion').textContent='Разрешить доступ к движению';wallSince=performance.now();wallBound=false;xrTrack='initializing';arrived=false;}northCommand=null;setMode('pro-starting');xrHeading=null;stopCamera('paused');$('cameraStatus').textContent='Камера управляется AR Pro'}
export function markXRReady(roundId){if(active&&(roundId===undefined||roundId===session)){setMode('pro-active');syncWakeLock()
 const kind=homeTest;homeTest=''
 if(['survey','measure','drift'].includes(kind))$('surveyToggle').onclick(kind)}}
export function rememberFloor(memory){if(active){floorMemory=validateFloorMemory(memory);saveCheckpoint(true)}}
$('scanLaunch').checked=localStorage.getItem('dg-webxr-floor-start-631')!=='0'
$('scanLaunch').onchange=()=>localStorage.setItem('dg-webxr-floor-start-631',$('scanLaunch').checked?'1':'0')
function canRestoreFloor(){return !!($('fastFloor').checked&&validateFloorMemory(floorMemory))}
function resumeFloorMessage(){return canRestoreFloor()?'Высота пола сохранена. Навигация возобновится без обязательного сканирования.':$('scanLaunch').checked?'Сначала понадобится подтвердить пол.':'AR Pro откроется без замера пола.'}
$('fastFloor').checked=localStorage.getItem('dg-fast-floor')!=='0';
$('fastFloor').onchange=()=>{localStorage.setItem('dg-fast-floor',$('fastFloor').checked?'1':'0');saveCheckpoint(true)};
export function handleXREnd({reason='interrupted',message='',roundId}={}){
 tagFix=null
 homeTest=''
 if(roundId!==undefined&&roundId!==session)return;endVisor();$("aimOverlay").hidden=true;$("fixDialog").close();if(positionMode==='local'&&!(ios&&reason==='error'&&mode==='pro-starting')){localNeedsAnchor=true;xrTrack='lost'}xrHeading=null;northCommand=null;if(baseHeading===null)manualNorth=false;if(!active||reason==='stopped'){setMode('none');return}
 if(ios&&reason==='error'&&!demo)return offerPlus(message)
 if(reason==='lite'){liteFallback=' ';switchToLite();return}
 if(reason==='tracking-fallback')liteFallback=message||'AR Pro потерял трекинг'
 if(scanning){setMode('pro-paused');showRoundScanner();return}
 stopCamera('paused');$('panel').close();$('mapDialog').close();$('holeDialog').close();mapOpen=false;setMode('pro-paused');
 $('resumeDetail').textContent=reason==='tracking-fallback'?(liteFallback+'. Возобновите AR Pro или выберите Lite для примерного направления.'):reason==='error'?'AR Pro не запустилась. '+(message||'Попробуйте ещё раз.'):'Браузер завершил AR-сессию. Ти, цель и прогресс сохранены. '+resumeFloorMessage();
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
const builtIns=[['42807','Palace of Pioneers → Pro Tour · 42807']];
let shared=[],revision=null,sharing=false
const parkById=id=>shared.find(p=>p.id===id)??readParks().find(p=>p.id===id);
const rawName=id=>parkById(id)?.name??builtIns.find(x=>x[0]===id)?.[1]??id;
const parents=new Map([['42807','Palace of Pioneers']])
function fullName(id,name){
 const parent=parents.get(keyFor(id))
 return parent&&!name.includes('→')&&!name.toLowerCase().includes(parent.toLowerCase())?parent+' → '+name:name
}
const courseName=id=>fullName(id||'42807',rawName(id||'42807'))||'Парк диск-гольфа'
function refreshLayouts(selected=$('layout').value){const list=$('layout');list.replaceChildren();for(const p of shared)list.add(new Option('Общий · '+p.name,p.id));for(const [id,name] of builtIns)list.add(new Option(name,id));for(const p of readParks())list.add(new Option(p.name+(complete(p)?'':' · черновик'),p.id));list.value=builtIns.some(x=>x[0]===selected)||parkById(selected)?selected:'42807'}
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
function openCorrection(kind,solo=true){if(!active)return false;if(mode==='lite'&&positionMode==='local'&&(localNeedsAnchor||visionActive()&&!visionReady())&&!demo){openPosition();return false;}if(demo)localPristine=false;return field.open(kind,solo)}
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
function options(){ $('start').replaceChildren();holes.forEach((h,i)=>$('start').add(new Option(h.number,i)));$('goLitePlus').disabled=$('goLite').disabled=$('go').disabled=$('startLocal').disabled=!holes.length;$('fieldStart').disabled=!holes.length; }
async function load(){const id=$('layout').value,token=++loading;holes=[];baseHoles=[];baseId=null;options();patchStatus();$('dataStatus').textContent='Загрузка '+id;const p=parkById(id);$('editPark').hidden=!p||id.startsWith('public-');try{let a;if(p){if(!complete(p))throw Error('Черновик: заполните координаты ТИ и корзин.');a=p.holes}else{let r=await fetch('./courses/'+id+'.json',{cache:'no-store'});if(!r.ok)throw Error('Координаты ещё не синхронизированы. Импортируйте лейаут из Metrix.');a=normalize(await r.json());if(!a.every(h=>h.tee&&h.basket))throw Error('Не все координаты заполнены')}if(token!==loading)return;if(!chosenPublic&&(!chosenLocal||chosenLocal===id))$('parkHero').textContent=courseName(id);baseHoles=a;baseId=id;const patched=applyCurrentPatch(undefined,active&&!demo&&!rehearsal);options();$('dataStatus').textContent=holes.length+' отрезков · '+holes.reduce((s,h)=>s+h.length,0)+' м · PAR '+holes.reduce((s,h)=>s+h.par,0)+(patched?.applied?' · патч '+patched.applied+' т.':'')+(patched?.conflicts.length?' · конфликт патча '+patched.conflicts.length:'');}catch(e){if(token!==loading)return;$('dataStatus').textContent=e.message;}}
$('load').onclick=load;$('layout').onchange=()=>{try{localStorage.setItem('dg-layout-selected',$('layout').value)}catch{}load()};load();
$('resume').hidden=!localStorage.getItem('dg15-round');$('resume').onclick=()=>{try{let r=JSON.parse(localStorage.getItem('dg15-round'));if(!r.route?.length)throw Error();if($('layout').value!==r.layout){$('layout').value=r.layout;load()}startPreferred(r)}catch{ $('dataStatus').textContent='Не удалось восстановить раунд';}};
$('demo').onclick=()=>begin(true);$('mapButton').onclick=openMap;$('mini').onclick=openMap;
function announce(t){if($('voice').checked&&'speechSynthesis'in window){let u=new SpeechSynthesisUtterance(translate(t));u.lang=en?'en-US':'ru-RU';speechSynthesis.speak(u)}}
let miniKey='';
function mapDraw(){const el=$('mini'),g=el.getContext('2d'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;const r=Math.min(devicePixelRatio||1,2);el.width=w*r;el.height=h*r;g.scale(r,r);if(!position||!route[index]?.tee)return;const goal=phase?route[index].basket:route[index].tee,meters=distance(position,goal),radius=Math.max(25,Math.min(230,Math.max(meters,distance(position,route[index].tee),distance(position,route[index].basket))*1.22)),z=Math.max(3,Math.min(19,Math.floor(Math.log2(156543.03392*Math.cos(position[0]*Math.PI/180)*w/(2*radius))))),center=merc(position,z),left=center[0]-w/2,top=center[1]-h/2,tx=Math.floor(left/256),ty=Math.floor(top/256),nx=Math.ceil((left+w)/256),ny=Math.ceil((top+h)/256),key=[mapLayer,z,tx,ty,nx,ny].join(':');const tiles=$('miniTiles');if(key!==miniKey){miniKey=key;tiles.replaceChildren();const n=2**z;for(let x=tx;x<nx;x++)for(let y=ty;y<ny;y++){if(y<0||y>=n)continue;const im=new Image();im.alt='';im.dataset.x=x;im.dataset.y=y;im.src=tileURL(mapLayer,z,x,y);tiles.append(im)}}for(const im of tiles.children){im.style.left=(+im.dataset.x*256-left)+'px';im.style.top=(+im.dataset.y*256-top)+'px'}const xy=p=>{const q=merc(p,z);return [q[0]-left,q[1]-top]};function dot(p,col,r){const [x,y]=xy(p);g.fillStyle=col;g.strokeStyle='#18262d';g.lineWidth=1.5;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.stroke()}const [gx,gy]=xy(goal);g.strokeStyle=phase?'#50e5ff':'#a5d52d';g.lineWidth=2;g.setLineDash([4,3]);g.beginPath();g.moveTo(w/2,h/2);g.lineTo(gx,gy);g.stroke();g.setLineDash([]);for(const q of route){dot(q.tee,'#caff58',3);dot(q.basket,'#50e5ff',3)}const selected=route[index];const [tx2,ty2]=xy(selected.tee),[bx,by]=xy(selected.basket);g.strokeStyle='#fff9';g.lineWidth=1.5;g.beginPath();g.moveTo(tx2,ty2);g.lineTo(bx,by);g.stroke();dot(selected.tee,'#caff58',6);dot(selected.basket,'#50e5ff',6);g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(gx,gy,9,0,Math.PI*2);g.stroke();const az=visionActive()?visionHeading():xrRunning?xrHeading??heading:heading;if(az!==null){g.save();g.translate(w/2,h/2);g.rotate(az*Math.PI/180);g.fillStyle='#2196ff';g.beginPath();g.moveTo(0,-14);g.lineTo(-5,-5);g.lineTo(5,-5);g.closePath();g.fill();g.restore()}drawSources(dot,true);}

function accept(p,s,stamp){if(p.quality<.15)return;if(source==='Абсолютный датчик'&&s!=='Абсолютный датчик'&&performance.now()-last<1500)return;if(s==='Относительный'&&source&&source!=='Относительный'&&performance.now()-last<1500)return;baseHeading=baseHeading===null?p.heading:norm(baseHeading+wrap(p.heading-baseHeading)*.24);heading=norm(baseHeading+headingBias);pitch=p.pitch;rawHeading=p.heading;cameraRoll=p.roll??0;source=s;last=performance.now();if(visionActive()){
 const t=Number.isFinite(stamp)&&Math.abs(stamp-last)<300?stamp:last
 if(history6.at(-1)?.t>=t||history6.at(-1)?.source!==s)history6=[]
 history6.push({t,source:s,heading:p.heading,pitch,roll:cameraRoll});if(history6.length>48)history6.shift()
}if(scanSectors&&p.quality>.65&&s!=='Относительный'){scanSectors.add(Math.floor(norm(p.heading)/45));lastNorthSample=p.heading;refreshNorth();}}
function orient(e){if(!active||![e.alpha,e.beta,e.gamma].every(Number.isFinite))return;let p=pose(e.alpha,e.beta,e.gamma);raw=`${e.type}: α ${e.alpha.toFixed(1)} β ${e.beta.toFixed(1)} γ ${e.gamma.toFixed(1)} · absolute=${e.absolute}`;if(Number.isFinite(e.webkitCompassHeading)){accept({...p,heading:e.webkitCompassHeading},'Компас iOS',e.timeStamp);return}if(e.absolute||e.type==='deviceorientationabsolute'){accept(p,'Компас',e.timeStamp);return}rawRelative=p;relativeLast=performance.now();accept({...p,heading:norm(p.heading+(offset??0))},offset===null?'Относительный':'Калиброванный');}
async function sensors(epoch){
 window.addEventListener('deviceorientation',orient);window.addEventListener('deviceorientationabsolute',orient);
 try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission){let result=await DeviceOrientationEvent.requestPermission();if(result!=='granted')throw Error('Разрешение отклонено')}}catch(e){$('sensorStatus').textContent=e.message}
 if(!active||!trackingActive||epoch!==trackingEpoch)return;
 try{if('AbsoluteOrientationSensor'in window){absoluteSensor=new AbsoluteOrientationSensor({frequency:30,referenceFrame:'device'});absoluteSensor.onreading=()=>{if(active&&trackingActive&&epoch===trackingEpoch)accept(quaternionPose(absoluteSensor.quaternion),'Абсолютный датчик',absoluteSensor.timestamp)};absoluteSensor.onerror=e=>{$('sensorStatus').textContent=e.error?.message||'AbsoluteOrientationSensor недоступен'};absoluteSensor.start()}}catch(e){$('sensorStatus').textContent=e.message}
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
    const near=position&&distance(position,sample.point)<=Math.max(5,sample.accuracy)&&sample.accuracy<=15&&freshGPS(sample);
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
function needsClip(){
 return ios&&!navigator.xr?.requestSession&&!new URLSearchParams(location.search).has('needle')
}
function launchClip(name,list,key,startLite){
 const dialog=$('needleChoice'),a=$('openNeedle')
 a.hidden=false
 try{
  const link=new URL(location.pathname,location.origin)
  const snapshot=encodePark(name,list,list[0].tee,101,key)
  decodePark(snapshot)
  link.searchParams.set('startTee','1')
  link.hash='park='+snapshot
  a.href=clipURL(link.href)
  $('clipMessage').textContent='ТИ '+list[0].number+' · Подтвердите запуск Needle Go. Если карточка не появилась, повторите запуск или выберите Lite+.'
 }catch{
  a.hidden=true
  $('clipMessage').textContent='Не удалось передать схему в Needle. Можно запустить Lite+.'
 }
 $('stayLite').onclick=()=>{dialog.close();preferLite=true;startLite()}
 openPanel('needleChoice')
 if(!a.hidden)a.click()
}
function startLocalRound(){
 if(!holes.length||active)return
 begin(false,undefined,true)
 const h=route[index]
 setAnchor(h.tee,heightOf(h,'tee'),Number.isFinite(h.teeHeight)||String(h.number)==='1')
 launchPreferred()
 if(mode==='lite'&&!visionOn){openPosition();$('fixStart').onclick()}
}
$('startLocal').onclick=()=>{
 if(!active&&holes.length&&needsClip())return launchClip(courseName(baseId),cycle(holes,+$('start').value),keyFor(baseId),startLocalRound)
 startLocalRound()
};
let waitingForPro=false,noticeTimer,preferLite=false,offered=''
function offerPlus(why){
 if(!active)return
 waitingForPro=false;if(ios)$('resumeLite').hidden=false
 offered=why||'WebXR недоступен'
 setMode('pro-paused')
 $('resumeDetail').textContent=offered+' · Переключиться на Lite+?'
 $('resumeLite').textContent='Перейти в Lite+'
 $('resumeLite').onclick=()=>{if(active)fallbackPlus(offered)}
}
function fallbackPlus(why){
 if(!active)return
 $('resumeLite').onclick=switchToLite;$('resumeLite').textContent='Перейти в AR Lite'
 visionLog=[];visionSession=Date.now();visionOn=true;visionHome=false
 switchToLite();resetVision()
 const text='Lite+ · '+(why||'WebXR недоступен')
 $('iosNotice').textContent=text;$('iosNotice').hidden=false
 $('xrStatus').textContent=text
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('iosNotice').hidden=true,6500)
}
function launchPreferred(){
 if(!active)return
 if(ios&&preferLite)return fallbackPlus('выбран в Safari')
 if(ios&&xrController&&typeof $('xrNav').onclick!=='function')return offerPlus(xrController.unavailable)

 if(typeof $('xrNav').onclick==='function'&&(wallMode||navigator.xr)){$('xrNav').onclick();return}
 if((ios||wallMode||navigator.xr)&&!xrController){
  waitingForPro=true;if(ios)$('resumeLite').hidden=true;setMode('pro-paused');$('resumeDetail').textContent='Загружаем AR Pro…';return
 }
 switchToLite()
}
function startPreferred(resume){
 if(active||(!resume&&!holes.length))return
 begin(false,resume,true)
 launchPreferred()
}
function begin(isDemo,resume,spatial=false,mapFirst=false,vision=false){
 if(active||(!isDemo&&!resume&&!holes.length))return;
 disableVision();visionOn=vision;visionBreak=false;visionReport=null;visionState='search';roundKey=keyFor($('layout').value);manualPoint=null
 const restored=resume?.kind==='active';demo=isDemo;route=resume?.route??(demo?[]:cycle(holes,+$('start').value));active=true;session++;
 liteFallback='';mode=mapFirst?'map-first':spatial?(restored?'pro-paused':'pro-starting'):'lite';xrRunning=mode==='pro-starting';index=resume?.index??0;phase=resume?.phase??0;arrived=false;
 positionMode=restored&&resume.positionMode==='local'?'local':restored&&resume.positionMode==='gps'?'gps':'auto';rawGPS=lastGoodGPS=null;gpsStreak=0;gpsWhy='Ожидаем GPS';anchorRevision++;localNeedsAnchor=positionMode==='local';xrTrack='none';playerElevation=restored&&validHeight(resume.playerElevation)?resume.playerElevation:0;elevationKnown=!!(restored&&resume.elevationKnown);
 position=restored&&(demo||positionMode==='local')?resume.position:null;if(positionMode==='local'&&position)manualPoint={point:position.slice(),z:playerElevation,known:elevationKnown};simPosition=position;demoAnchor=restored&&demo?position:null;simMode=restored?resume.simMode:'local';
 floorMemory=restored?validateFloorMemory(resume.floorMemory):null;localPristine=restored?resume.localPristine:true;localEpoch=restored?resume.localEpoch:localEpoch;virtualMotion=restored?resume.virtualMotion:{east:0,north:0};zoom=restored?resume.zoom:17;
 $('sim').hidden=!(restored&&demo&&resume.simOpen);$('simToggle').hidden=!demo;$('homeTargets').hidden=!demo;if(demo&&!restored)makeLocal();else demoBase=demo?cloneRoute(resume.demoBase??route):[];
 $('courseTitle').textContent=demo?(simMode==='park'?'◉ Демо / '+courseName($('layout').value):'◉ discgolf.me / Демо'):'◉ '+(resume?.courseTitle||courseName(resume?.layout||$('layout').value));
 $('fieldOpen').hidden=false;if(restored)$('voice').checked=resume.voice;
 heading=null;rawHeading=null;cameraRoll=0;baseHeading=null;headingBias=0;manualNorth=false;northCommand=null;scanSectors=null;source='';offset=null;rawRelative=null;accuracy=null;$('setup').hidden=true;$('nav').hidden=false;
 if(mode==='pro-paused')$('resumeDetail').textContent='Раунд восстановлен после перезагрузки. '+resumeFloorMessage();
 updateNavigation();syncModeUI();save();startTracking();if(mode==='lite')camera();syncWakeLock();
}
$('simToggle').onclick=()=>{$('sim').hidden=!$('sim').hidden};$('settings').onclick=()=>{targetInfo();openPanel('panel')};$('close').onclick=()=>$('panel').close();$('retry').onclick=()=>{if(mode==='lite')camera(true);else $('cameraStatus').textContent='Камера управляется AR Pro. Для перезапуска возобновите AR Pro или выберите AR Lite.'};$('target').oninput=e=>{target=+e.target.value;targetInfo()};$('calibrate').onclick=()=>{$('panel').close();openNorth()};function selectTarget(nextPhase,voice=true){if(!route[index])return;if(!nextPhase)teeSelection++;phase=nextPhase;arrived=false;localPristine=false;save();updateNavigation();if(voice)announce(phase?'К корзине':'К ти');}
$('teeTarget').onclick=()=>selectTarget(0);$('basketTarget').onclick=()=>selectTarget(1);
$('next').onclick=()=>{if(rehearsal)setAnchor(route[index][phase?'basket':'tee']);if(phase===0){selectTarget(1);return}if(index+1>=route.length){if(!demo&&!rehearsal)localStorage.removeItem('dg15-round');stop();return}index++;phase=0;arrived=false;localPristine=false;save();updateNavigation();announce('Следующая ти')};
function updateNavigation(){const h=route[index];if(!h)return;const set=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value};
set('progress',index+1+'/'+route.length);set('holeLabel','ТИ '+h.number);set('holeMeta','PAR '+h.par+' · '+h.length+' м');
set('teeLabel','ТИ '+h.number);set('basketLabel','Корзина '+h.number);
const hideDistance=(pendingWall()&&!wallBound)||wallMode&&mode==='map-first';set('teeDist',!hideDistance&&position?Math.round(distance(position,h.tee))+' м':'— м');set('basketDist',!hideDistance&&position?Math.round(distance(position,h.basket))+' м':'— м');
 for(const k of ['tee','basket']){const measured=Number.isFinite(h[k+'Height'])||(String(h.number)==='1'&&k==='tee');const z=heightOf(h,k);set(k+'HeightLabel',measured?'Отм. '+signedHeight(z)+(elevationKnown?' · Δ '+signedHeight(z-playerElevation):''):'');}
refreshPositionUI();
 $('teeTarget').setAttribute('aria-pressed',String(phase===0));$('basketTarget').setAttribute('aria-pressed',String(phase===1));
$('next').classList.toggle('basket-phase',!!phase);set('next',phase?(index+1===route.length?'Завершить раунд ✓':'Следующая ти →'):'Я на ти → к корзине');set('resumeSummary','ТИ '+h.number+' · цель: '+(phase?'корзина':'ти')+' · '+indexLabel());saveCheckpoint();}
function indexLabel(){return (index+1)+'/'+route.length}

function stop(){preferLite=false;if(ios){$('resumeLite').hidden=false;$('resumeLite').onclick=switchToLite;$('resumeLite').textContent='Перейти в AR Lite'}disableVision();if(scanning){scanning=false;roundReader.close()}tagFix=null;$('helloPark').hidden=true;$('walk').hidden=true;homeTest="";waitingForPro=false;rehearsal=false;document.body.classList.remove("training");endVisor();$("fixDialog").close();$("aimOverlay").hidden=true;field.close(true);active=false;session++;clearCheckpoint();$('positionDialog').close();mapPick=false;mapCandidate=null;$('mapPositionPick').hidden=true;$('northDialog').close();$('testGuide').close();navHits=[];cancelHold();xrController?.end('stopped');stopCamera('idle');stopTracking();setMode('none');syncWakeLock();$('panel').close();$('mapDialog').close();$('holeDialog').close();mapOpen=false;$('nav').hidden=true;$('setup').hidden=false;$('resume').hidden=!localStorage.getItem('dg15-round');checkUpdate()}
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
function renderNavHits(pose,offset,floor){if(wallMode&&pose)wallBound=true;navHits=[];if(!pose||field.isActive()||!position||!route[index]){cancelHold();return}const cam=xrCamera(pose,offset,floor,touch.clientWidth,touch.clientHeight,verticalCalibration);if(!cam)return;const h=route[index];for(const k of ['tee','basket']){const m=distance(position,h[k]);if(m>=150)continue;const elev=heightOf(h,k),point=project(cam,position,h[k],elev+(k==='tee'?0:1.15)),beam=smartTargets?(k==='basket'||(!phase&&m>2)):k===(phase?'basket':'tee'),bp=k==='tee'?shift(h.tee,bearing(h.tee,h.basket),1.35):h.basket;navHits.push({kind:k,point,base:beam?project(cam,position,bp,elev):null,top:beam?project(cam,position,bp,elev+8*Math.max(1,Math.min(3,m/45))):null})}}
function currentNorth(){return visionActive()&&heading!==null?visionHeading():mode==='pro-active'&&xrHeading!==null?xrHeading:heading}
function applyNorth(degrees){
 const next=norm(degrees);if(baseHeading===null&&mode!=='pro-active'){ $('northQuality').textContent='Нет датчика ориентации. Невозможно удержать направление без трекинга.';return false}
 if(baseHeading!==null){headingBias=wrap(next-baseHeading);heading=next}
 logAction('Ручной север',{degrees:next});manualNorth=true;northCommand={id:++northSerial,heading:next};if(mode==='pro-active')xrHeading=next;if(visionActive()&&!visionBreak)resetVision();refreshNorth();return true;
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
$('homeTargets').onclick=()=>{if(!active||!demo||!position)return;const h=route[index],az=currentNorth()??0;if(visionActive()){setAnchor(position,0,true);visionHome=false;}
 const next={...h,tee:shift(position,az,2),basket:shift(position,az,5),length:3};
 route[index]=next;demoBase=demoBase.map(b=>String(b.number)===String(h.number)?cloneRoute([next])[0]:b);
 localPristine=false;arrived=false;mapCenter=null;updateNavigation();saveCheckpoint(true);
};
const checkIds=['check1','check2','check3','check4','check5'];const notesKey='dg-field-checklist-1'
function testGuide(){
 $('northDialog').close();$('panel').close()
 const g=$('testGuide');if(!g.open)openPanel('testGuide')
 g.scrollTop=0;checkProgress()
}
function checkProgress(){
 $('testGuideProgress').textContent='Выполнено '+checkIds.filter(id=>$(id).checked).length+' / 5'
}
function rememberChecks(){
 checkProgress();$('reportText').hidden=true;$('reportStatus').textContent=''
 try{localStorage.setItem(notesKey,JSON.stringify({done:checkIds.map(id=>$(id).checked),notes:$('testNotes').value}))}
 catch{$('reportStatus').textContent='Нет доступа к памяти. Скопируйте отчёт до выхода.'}
}
try{const saved=JSON.parse(localStorage.getItem(notesKey));if(saved){checkIds.forEach((id,i)=>$(id).checked=!!saved.done[i]);$('testNotes').value=saved.notes||''}}catch{}
for(const id of checkIds)$(id).onchange=rememberChecks
$('testNotes').oninput=rememberChecks
$('testOpen').onclick=$('testGuideOpen').onclick=testGuide
$('checksDone').onclick=$('testClose').onclick=()=>$('testGuide').close()
$('testReport').onclick=async()=>{
 const names=['Позиция','Компас','Прицел','Редактор','GPS']
 const context=[]
 if(active&&route[index]){refreshNorth();refreshPositionUI();context.push('Отрезок '+route[index].number+' · '+$('northStatus').textContent,$('positionStatus').textContent,$('positionGPS').textContent,$('playerElevation').textContent)}
 const report=['DiscGolf AR '+BUILD,...context,...checkIds.map((id,i)=>($(id).checked?'✓ ':'□ ')+names[i]),$('testNotes').value].join('\n')
 try{await navigator.clipboard.writeText(report);$('reportStatus').textContent='Результаты скопированы'}
 catch{const box=$('reportText');box.hidden=false;box.value=report;box.select?.();$('reportStatus').textContent='Скопируйте выделенный текст вручную'}
}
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
let teeSight=false
$('fixStart').onclick=()=>prepareFix(false)
$('teeSight').onclick=()=>prepareFix(true)
function prepareFix(direct){
 const current=route[index]
 if(direct&&(!current?.tee||!current.basket||distance(current.tee,current.basket)<5)){
  alert('Нужны ТИ и корзина с координатами на расстоянии от 5 м');return
 }
 if(field.isActive()){alert('Сначала завершите редактирование точки');return}
 teeSight=direct
 for(const id of ['fixHere','fixLook']){
  const s=$(id);s.replaceChildren()
  route.forEach((h,n)=>{for(const k of ['tee','basket'])if(h[k])s.add(new Option((k==='tee'?'ТИ ':'Корзина ')+h.number,n+':'+k))})
  s.value=index+':'+((id==='fixHere')===(direct?false:!!phase)?'basket':'tee')
  s.onchange=showFix
 }
 $('positionDialog').close()
 if(direct){$('northDialog').close();$('panel').close();$('fixAim').onclick();return}
 showFix();openPanel('fixDialog')
}
$('fixDone').onclick=()=>$('fixDialog').close()
$('fixCancel').onclick=()=>{$('fixDialog').close();openPosition()}
$('fixAim').onclick=()=>{
 showFix();if($('fixAim').disabled)return
 $('fixDialog').close()
 $('aimLabel').textContent='Стойте у '+landmark('fixHere').name+' · наведите центр на '+landmark('fixLook').name
 if(teeSight){
  const h=route[index]
  $('aimLabel').textContent='ТИ '+h.number+' → корзина '+h.number+' · '+Math.round(distance(h.tee,h.basket))+' м по координатам схемы. Из центра ТИ наведите прицел на середину верхнего обода корзины.'
 }
 $('aimOverlay').hidden=false
}
$('aimBack').onclick=()=>{$('aimOverlay').hidden=true;if(teeSight){teeSight=false;openNorth();return}showFix();openPanel('fixDialog')}
function applyFix(aim){
 const a=landmark('fixHere'),b=landmark('fixLook')
 if(!active||!a||!b)return
 const gap=position?distance(position,a.p):null
 if(aim){
  if(distance(a.p,b.p)<5)return
  const yaw=mode==='pro-active'?(xrController?.readSight?.()??xrController?.readYaw?.()):null
  if(mode==='pro-active'&&!Number.isFinite(yaw)){$('aimLabel').textContent='Поднимите камеру и дождитесь трекинга · '+b.name;return}
  if(!applyNorth(bearing(a.p,b.p))){$('aimLabel').textContent='Нет датчика направления. Используйте AR Pro';return}
  if(Number.isFinite(yaw))northCommand.yaw=yaw
 }else if(!confirm((gap===null?'Установить позицию':'Сдвиг позиции на '+gap.toFixed(1)+' м')+' · '+a.name+'? Направление останется прежним.'))return
 setAnchor(a.p,heightOf(a.h,a.k),Number.isFinite(a.h[a.k+'Height'])||String(a.h.number)==='1'&&a.k==='tee')
 if(teeSight){teeSight=false;selectTarget(1)}
 logAction('Контрольная точка',{here:a.name,look:aim?b.name:null,gap})
 $('aimOverlay').hidden=true;$('fixDialog').close()
}
$('aimOK').onclick=()=>applyFix(true)
$('alignTag').onclick=()=>{
 if(!tagFix||!position)return
 const yaw=xrController?.readSight?.()??xrController?.readYaw?.()
 if(!Number.isFinite(yaw)){ $('tagHint').textContent='Держите телефон вертикально и дождитесь трекинга';return }
 const az=bearing(position,tagFix.origin)
 if(applyNorth(az)){
  northCommand.yaw=yaw
  $('tagHint').textContent='Направление по метке · проверьте пол'
  $('alignTag').hidden=true
 }
}
$('fixOnly').onclick=()=>applyFix(false)

function refreshPositionUI(){if($('panel').open)targetInfo();
 const local=positionMode==='local',ready=mode==='pro-active'&&xrTrack==='tracking'&&!localNeedsAnchor;
 const posLabel=visionActive()?(visionReady()?'Lite+ · камера':'Lite+ · приблизительно'):pendingWall()&&!wallBound?'Подготовка AR':local?(ready?'AR без GPS':localNeedsAnchor?(mode==='lite'?'Последняя позиция':'Нужна привязка'):'Точка зафиксирована'):positionMode==='gps'?'GPS вручную':'GPS авто';
 setTextIfChanged('gps',posLabel+(local||accuracy===null?'':' · ±'+Math.round(accuracy)+' м'));
 setTextIfChanged('playerElevation','Высота '+(elevationKnown?'≈ '+signedHeight(playerElevation):positionMode==='local'?'≈ '+signedHeight(playerElevation)+'*':'—'));
 setTextIfChanged('positionStatus',posLabel+(demo?' · демо':'')+(local&&mode!=='pro-active'&&!visionActive()?' · без движения в Lite':'')+(localNeedsAnchor?' · повторите привязку':'')+(local&&!elevationKnown?' · * ноль высоты условный':''));
 const gap=rawGPS&&position?distance(rawGPS.point,position):null;
 setTextIfChanged('positionGPS',(rawGPS?'Системная позиция ±'+Math.round(rawGPS.accuracy)+' м':'Системной позиции нет')+' · '+gpsWhy+(gap!==null?' · разница '+Math.round(gap)+' м':''));
 $('positionGPSReturn').disabled=demo||!freshGPS(rawGPS);
}
const roundReader=routeScanner($,p=>{
 scanning=false
 if(!active)return
 if(p){
  setAnchor(p.point,p.tag.height??0,Number.isFinite(p.tag.height))
  tagFix=p.fix
  if(p.fix&&!scanPro)applyNorth(p.fix.heading)
 }
 if(scanPro)$('resumeXR').onclick()
 else switchToLite()
})
function showRoundScanner(){
 const h=route[index]
 roundReader.open({key:roundKey,position,target:phase?h.basket:h.tee,targetName:(phase?'Корзина ':'ТИ ')+h.number})
}
$('scanHere').onclick=$('scanNorth').onclick=()=>{
 if(demo||field.isActive()){alert('Сканирование доступно в раунде выбранного парка вне редактора.');return}
 if(!active||scanning)return
 scanPro=mode==='pro-active'
 if(!scanPro&&mode!=='lite'){alert('Сначала возобновите камеру');return}
 $('positionDialog').close();$('northDialog').close();$('panel').close()
 scanning=true;saveCheckpoint(true)
 if(scanPro)xrController.end('scan')
 else{stopCamera('paused');showRoundScanner()}
}
function drawSources(dot,mini){
 const local=positionMode==='local',r=mini?5:8
 if(!demo){
  if(rawGPS)dot(rawGPS.point,freshGPS(rawGPS)?'#ffab31':'#a78862',r+2)
  if(manualPoint)dot(manualPoint.point,'#3574ff',r+1)
 }
 if(position){dot(position,'#ffffff',r);dot(position,local||demo?'#3574ff':'#ffab31',r-2)}
}
function compareUI(){
 $('compareBar').hidden=mapPick||demo||mode==='map-first'
 if($('compareBar').hidden)return
 const local=positionMode==='local',fresh=freshGPS(rawGPS),manual=manualPoint?.point
 const age=rawGPS?Math.max(0,Math.round((Date.now()-rawGPS.at)/1000)):0
 const gap=rawGPS&&(local?position:manual)?distance(rawGPS.point,local?position:manual):null
 $('mapManual').textContent=local?(xrRunning?'✓ Ручная + AR':'✓ Ручная'):manual?'● Вернуть точку':'● Указать точку'
 $('mapGPS').textContent=local?'● Взять GPS':positionMode==='gps'?'✓ GPS':'✓ GPS авто'
 $('mapGPS').disabled=!fresh
 $('mapBoth').disabled=!rawGPS||!manual
 const verdict=!fresh?'Замер устарел':rawGPS.accuracy>15?'Низкая точность':local&&gap!==null&&gpsStreak>=3&&gap<=Math.max(5,rawGPS.accuracy)?'3 замера рядом':gap!=null&&gap>Math.max(5,rawGPS.accuracy)?'Позиции расходятся':local?'Сравниваем…':'Белый контур — вы'
 $('compareHint').textContent=rawGPS?'GPS ±'+Math.round(rawGPS.accuracy)+' м · '+age+' с'+(gap==null?'':' · разница '+Math.round(gap)+' м')+' · '+verdict:'Ждём GPS · нажмите синюю кнопку для ручной точки'
}
$('mapBoth').onclick=()=>{
 if(!manualPoint||!rawGPS)return
 const p=[manualPoint.point,rawGPS.point,...(position?[position]:[])]
 mapCenter=[0,1].map(k=>p.reduce((a,b)=>a+b[k],0)/p.length)
 zoom=19
 while(zoom>3&&p.some(a=>merc(a,zoom).some((n,k)=>Math.abs(n-merc(mapCenter,zoom)[k])>[osm.clientWidth,osm.clientHeight][k]*.32)))zoom--
 drawMap()
}
$('mapGPS').onclick=()=>{
 if(!freshGPS(rawGPS))return
 const verdict=assessGPS(rawGPS,null,route)
 if(!verdict.ok){$('compareHint').textContent=verdict.why+' · привязка сохранена';return}
 $('positionGPSReturn').onclick(true);drawMap()
}
$('mapManual').onclick=()=>{
 if(manualPoint&&positionMode!=='local'){
  const {point,z,known}=manualPoint
  if(position&&distance(point,position)>20&&!confirm('Вернуться к сохранённой точке? Проверьте, что вы всё ещё там.'))return
  setAnchor(point,z,known);drawMap()
 }else {$('anchorElevation').value='';$('anchorMap').onclick()}
}
function openPosition(){
 if(!active||!route.length)return;
 $('anchorHole').replaceChildren();for(const h of route)$('anchorHole').add(new Option('Отрезок '+h.number,String(h.number)));
 $('anchorHole').value=String(route[index].number);$('anchorElevation').value='';refreshPositionUI();openPanel('positionDialog');
}
function setAnchor(point,z=0,known=false){
 if(mode!=='map-first')tagFix=null
 if(!active||!Array.isArray(point)||!point.every(Number.isFinite))return;
 gpsStreak=0;manualPoint={point:point.slice(),z,known};logAction('Привязка игрока',{before:position,after:point,height:z});gpsWhy='GPS только для сравнения';position=point.slice();if(demo)simPosition=position;positionMode='local';liteFallback='';localPristine=false;playerElevation=validHeight(z)?z:0;elevationKnown=known;anchorRevision++;localNeedsAnchor=false;arrived=false;mapCenter=null;
 resetVision();refreshPositionUI();updateNavigation();saveCheckpoint(true);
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
$('positionGPSReturn').onclick=(filtered=false)=>{if(demo||!freshGPS(rawGPS))return;const gap=position?distance(position,rawGPS.point):null;if(gap!==null&&(gap>20||rawGPS.accuracy>25)&&!confirm('GPS отличается на '+Math.round(gap)+' м. Переключиться несмотря на расхождение?'))return;
 disableVision();tagFix=null;logAction('Возврат к GPS');positionMode=filtered===true?'auto':'gps';liteFallback='';position=rawGPS.point.slice();lastGoodGPS=rawGPS;localNeedsAnchor=false;anchorRevision++;playerElevation=0;elevationKnown=false;gpsWhy=filtered===true?'GPS с фильтром скачков':'GPS включён вручную';mapCenter=null;arrived=false;refreshPositionUI();updateNavigation();saveCheckpoint(true);$('positionDialog').close()};
$('positionAuto').onclick=()=>{if(positionMode==='local'&&!demo){if(!freshGPS(rawGPS)){alert('Свежего GPS нет. Локальная позиция сохранена.');return}const result=assessGPS(rawGPS,null,route);if(!result.ok){alert(result.why+'. Локальная позиция сохранена.');return}if(position&&distance(position,rawGPS.point)>25&&!confirm('Авто GPS отличается. Переключиться?'))return;position=rawGPS.point.slice();lastGoodGPS=rawGPS;playerElevation=0;elevationKnown=false}
 disableVision();tagFix=null;logAction('Авто GPS');positionMode='auto';liteFallback='';localNeedsAnchor=false;anchorRevision++;gpsWhy='Фильтрация GPS включена';refreshPositionUI();saveCheckpoint(true);$('positionDialog').close()};
function trackLocal(status){
 if((rehearsal||positionMode==='local')&&status==='recovered'){localNeedsAnchor=false;status='tracking'}
 if(xrTrack===status)return;xrTrack=status;if(positionMode==='local'&&status==='lost')localNeedsAnchor=true;refreshPositionUI()}
function reportLocalElevation(z,known){if(validHeight(z)&&positionMode==='local'&&!localNeedsAnchor&&known){playerElevation=z}}
let compassKey='',compassAt=-Infinity
function clearCompass(){if(compassKey){$('scale').textContent='';compassKey=''}}
function renderCompass(az,color){
 const scale=$('scale'),w=scale.clientWidth,key=[Math.round(az),color,w].join(':')
 if(key===compassKey||(compassKey&&performance.now()-compassAt<100))return
 compassKey=key;compassAt=performance.now();scale.textContent=''
 for(let i=-4;i<=4;i++){
  const a=norm(Math.round(az/15)*15+i*15),x=w/2+wrap(a-az)*w/130
  const el=document.createElement('span');el.style.cssText='position:absolute;left:'+x+'px;top:6px;transform:translateX(-50%);font-size:10px;text-align:center;'
  el.textContent=({0:'N',90:'E',180:'S',270:'W'})[a]??a
  const tick=document.createElement('div');tick.style.cssText='height:9px;width:1px;background:white;margin:4px auto';el.append(tick);scale.append(el)
 }
 const marker=document.createElement('span');marker.style.cssText='position:absolute;left:50%;bottom:0;color:'+color+';transform:translateX(-50%)';marker.textContent='◆';scale.append(marker)
}
let lastMap=0;function frame(){requestAnimationFrame(frame);let w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(devicePixelRatio,2);if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)}c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,w,h);if(!active)return;visionFrame(w,h);const demoVision=demo&&visionActive();const resumeVision=canResumeVision();$('litePlaceInline').hidden=!demoVision&&!resumeVision;$('litePlaceInline').disabled=!resumeVision&&!visionReady();setTextIfChanged('litePlaceInline',resumeVision?'Я не двигался':'ТИ по прицелу');$('liteAim').hidden=!demoVision||!visionReady()||field.isActive()||$('litePlusDialog').open;if(demoVision)setTextIfChanged('homeTargets','Новый тест · 2/5 м');startupUI();if(mode!=='pro-active')navHits=[];if($('northDialog').open)refreshNorth();if(field.isActive()){if(performance.now()-lastMap>250){updateNavigation();mapDraw();if(mapOpen)drawMap();lastMap=performance.now()}if(mode==='lite'){const fresh=heading!==null&&performance.now()-last<2500&&(source!=='Относительный'||demo||manualNorth);field.render(cameraLive()&&fresh&&position&&!(positionMode==='local'&&localNeedsAnchor)&&(!visionActive()||visionReady())?viewCamera(visionActive()?visionHeading():heading,$('fieldCanvas').clientWidth,$('fieldCanvas').clientHeight):null)}else if(mode!=='pro-active')field.render(null);return;}let fresh=(xrRunning&&xrHeading!==null)||heading!==null&&performance.now()-last<2500;let displayHeading=visionActive()?visionHeading():(xrRunning?xrHeading??heading:heading)??0;let color=phase?'#50e5ff':'#cefa59';let hole=route[index],meters=null;if(!hole)return;if(position&&hole.tee){let point=phase?hole.basket:hole.tee;target=bearing(position,point);meters=distance(position,point);if(!pendingWall()&&mode!=='map-first'&&!arrived&&meters<=(demo?1.5:7)&&(demo&&!visionActive()||visionReady()||(positionMode==='local'&&!localNeedsAnchor&&mode==='pro-active')||(positionMode!=='local'&&accuracy!==null&&accuracy<=10))){if(!(wallMode&&rehearsal&&positionMode==='local'&&manualPoint&&distance(manualPoint.point,point)<.5)){arrived=true;navigator.vibrate?.(150);announce('Вы у цели')}}}if(performance.now()-lastMap>250){updateNavigation();mapDraw();lastMap=performance.now();if(mapOpen)drawMap()}const backup=reserveFrame()
 if(backup&&mode==='pro-active'){
  if($('xrHint').textContent?.includes('/6 с'))setTextIfChanged('xrHint','Покажите знакомые детали · поиск до 15 с')
  setTextIfChanged('edgeHint','');setTextIfChanged('notice',backup.text)
  if(backup.dir!=null)renderCompass(backup.dir,color);else clearCompass()
  return
 }
 if(backup&&mode==='lite'&&cameraLive()&&!mapOpen){
  setTextIfChanged('notice',backup.text);setTextIfChanged('edgeHint','')
  if(backup.dir!=null){renderCompass(backup.dir,color);drawLiteTargets(hole,backup.dir,w,h,true)}else clearCompass()
  return
 }
 if(pendingWall()){
 setTextIfChanged('edgeHint','')
 setTextIfChanged('notice',xrTrack==='height-invalid'?'Высота потеряна · найдите пол заново':xrTrack==='scanning'?'Проверьте точку на полу':xrTrack==='interrupted'?'Восстанавливаем камеру · место сохранено':!wallBound?'Метки ещё не привязаны':localNeedsAnchor?'Проверьте позицию · «Я не здесь»':'Восстанавливаем метки')
 return
}
 setTextIfChanged('source',fresh?source:'Нет датчика');setTextIfChanged('raw',raw);setTextIfChanged('notice',mode==='pro-paused'?'AR Pro приостановлена':mode==='lite'&&!cameraLive()?(cameraState==='starting'?'AR Lite · запуск камеры…':cameraState==='paused'?'AR Lite · камера приостановлена':'AR Lite · включите камеру'):!fresh?'Ожидаем датчики':source==='Относительный'&&!xrRunning&&!manualNorth?'Относительный курс · тест': !position?'GPS не принят · уточните позицию':visionActive()?'Lite+ · '+visionText():mode==='lite'&&positionMode==='local'&&localNeedsAnchor?'Lite · последняя позиция · приблизительно':mode==='lite'&&liteFallback.trim()?'Lite · приблизительное направление':positionMode==='local'&&localNeedsAnchor?(xrTrack==='restoring'?'Возвращаю метки · замрите на секунду':'Перепривяжитесь · позиция заморожена'):`${wallMode&&rehearsal&&positionMode==='local'&&!phase&&meters<.5?'Старт по схеме · ':arrived?'Вы у цели · ':''}${phase?'Корзина':'Ти'} ${hole.number} · ${Math.round(meters)} м · PAR ${hole.par} / ${hole.length} м`);if(mode==='pro-paused'||(mode==='lite'&&!cameraLive())){clearCompass();setTextIfChanged('edgeHint','');return}if((!fresh&&!demo)||(!demo&&(!position||(!xrRunning&&source==='Относительный'&&!manualNorth)))){clearCompass();setTextIfChanged('edgeHint','');return;}let d=wrap(target-displayHeading);renderCompass(displayHeading,color);
if(xrRunning){setTextIfChanged('edgeHint',Math.abs(d)>42&&meters>1?(d>0?'→':'←')+' '+Math.round(meters??0)+' м':'');return;}
 $('edgeHint').textContent='';if(mode!=='lite'||!cameraLive()||!position)return;
 drawLiteTargets(hole,displayHeading,w,h);
}
function drawLiteTargets(hole,az,w,h,backup=false){
 if(!w||!h)return;
 const cam=viewCamera(az,w,h)
 // Keep directional badges in the unobstructed part of the view.
 const n=$('notice').getBoundingClientRect(), footer=document.querySelector?.('#nav footer')?.getBoundingClientRect?.()
 const top=Math.max(h*.24,Math.min(h*.43,(n.bottom??0)+40))
 const bottom=Math.max(top+24,Math.min(h*.70,(footer?.top??h*.70)-35))
 const margin=Math.min(77,w*.25), bounds={left:margin,right:w-margin,top,bottom:Math.min(h-22,bottom)}
 const activeKind=phase?'basket':'tee',approx=backup||positionMode==='local'&&localNeedsAnchor||!!liteFallback.trim()||visionActive()&&!visionReady(),geometry=!backup&&(!visionActive()||visionReady())
 let labels=[]
 for(const kind of [phase?'tee':'basket',activeKind]){
  if(kind!==activeKind&&!smartTargets)continue
  const col=kind==='tee'?'#cefa59':'#50e5ff',selected=kind===activeKind
  const g=liteGuide(cam,position,hole[kind],heightOf(hole,kind)+(kind==='basket'?1.0:0),bounds,az,kind)
  if(!g)continue
  if(geometry&&kind==='tee'&&(g.type==='point'||g.type==='near'||g.arrow==='↓')&&g.range<30)drawLitePad(hole,az,w,h,col,approx)
  const {x,range}=g,y=geometry?g.y:(bounds.top+bounds.bottom)/2
  // Use a marker for direction even when true metric geometry is behind the view.
  // Never draw a floor/beam at a clamped position.
  let labelY=y-22
  const foot=geometry&&project(cam,position,hole[kind],heightOf(hole,kind))
  if(geometry&&foot&&(g.type==='point'||kind==='tee'&&foot&&foot.x>0&&foot.x<w&&foot.y>top&&foot.y<h*1.12)){
   const x=kind==='tee'?foot.x:g.x,y=kind==='tee'?foot.y:g.y
   const beam=kind==='basket'||kind==='tee'&&(!phase&&(smartTargets?teeVisibility(range,0):1)>0)
   if(beam){
    c.save();c.globalAlpha=(selected?.9:.62)*(approx?.77:1)*(kind==='tee'&&smartTargets?teeVisibility(range,0):1)
    const bw=Math.max(9,Math.min(37,680/(range+10))),bh=Math.min(h*.22,Math.max(58,350/(1+range/50)))
    const grad=c.createLinearGradient(x-bw,0,x+bw,0);grad.addColorStop(0,'transparent');grad.addColorStop(.5,col+'bb');grad.addColorStop(1,'transparent')
    c.fillStyle=grad;c.fillRect(x-bw,Math.max(top-35,y-bh),bw*2,Math.max(0,y-Math.max(top-35,y-bh)));c.restore()
   }
  }else if(!geometry&&kind==='tee'&&selected&&range>5&&g.type==='point'){
   c.save();c.fillStyle=col;c.globalAlpha=.7
   for(let j=8;j<Math.min(86,bottom-y);j+=10)c.fillRect(x-2,y+j,4,6)
   c.restore()
  }
  if(geometry&&g.type==='point'){
   c.save();c.strokeStyle=col;c.fillStyle=col;c.lineWidth=2;c.shadowColor=col;c.shadowBlur=6
   if(kind==='basket'){c.beginPath();c.ellipse(x,y-5,11,4,0,2*Math.PI);c.stroke();c.beginPath();c.moveTo(x-11,y-5);c.lineTo(x-5,y+7);c.lineTo(x+5,y+7);c.lineTo(x+11,y-5);c.moveTo(x,y+7);c.lineTo(x,y+18);c.stroke()}
   else if(range>=30){c.beginPath();c.ellipse(x,y,13,5,0,0,Math.PI*2);c.stroke()}
   c.restore()
   navHits.push({kind,point:{x,y},radius:28})
  }else labelY=y;
  const title=(g.arrow?g.arrow+' ':'')+(kind==='tee'?'ТИ ':'Корзина ')+hole.number+' · '+(approx?'≈':'')+Math.round(range)+' м'
  // If both indicators coincide, offset only the label, not physical geometry.
  if(labels.some(l=>Math.abs(l.x-x)<150&&Math.abs(l.y-labelY)<32))labelY+=labelY+33<bounds.bottom?33:-33
  labelY=Math.max(top-16,Math.min(bottom,labelY));labels.push({x,y:labelY})
  c.save();c.font='600 12px system-ui';c.textAlign='center';c.textBaseline='middle'
  const tw=Math.min(w-8,(c.measureText(title)?.width??title.length*7)+16)
  const lx=Math.max(tw/2+4,Math.min(w-tw/2-4,x))
  c.fillStyle=selected?'#101b1bed':'#101b1bbd';c.strokeStyle=col;c.lineWidth=selected?1.5:1
  if(c.roundRect){c.beginPath();c.roundRect(lx-tw/2,labelY-12,tw,24,12);c.fill();c.stroke()}else{c.fillRect(lx-tw/2,labelY-12,tw,24);c.strokeRect(lx-tw/2,labelY-12,tw,24)}
  c.fillStyle=col;c.fillText(title,lx,labelY)
  c.restore()
 }
}
// AR Lite is a compass/pitch projection only, not a measured floor.
function drawLitePad(hole,az,w,h,color,approx=false){
 const cam=viewCamera(az,w,h)
 const pad=teePadGeometry(cam,position,hole,heightOf(hole,'tee'))
 if(!pad)return
 c.save();if(approx)c.globalAlpha=.65;c.strokeStyle=color;c.fillStyle=color+'33';c.lineWidth=2;c.beginPath()
 pad.vertices.forEach((v,i)=>i?c.lineTo(v.x,v.y):c.moveTo(v.x,v.y));c.closePath();c.fill();c.stroke()
 if(pad.front&&pad.back){const {front:f,back:b}=pad,dx=f.x-b.x,dy=f.y-b.y,len=Math.hypot(dx,dy)
 if(len>5){c.beginPath();c.moveTo(b.x,b.y);c.lineTo(f.x,f.y);c.stroke();c.fillStyle=color;c.beginPath();const k=Math.min(12,len*.45);c.moveTo(f.x,f.y);c.lineTo(f.x-dx/len*k-dy/len*k*.55,f.y-dy/len*k+dx/len*k*.55);c.lineTo(f.x-dx/len*k+dy/len*k*.55,f.y-dy/len*k-dx/len*k*.55);c.closePath();c.fill()}}
 if(pad.center){c.fillStyle=color;c.textAlign='center';c.font='bold 14px system-ui';c.fillText(String(hole.number).padStart(2,'0'),pad.center.x,pad.center.y);navHits.push({kind:'tee',point:pad.center,radius:34})}
 c.restore()
}
function chevron(x,y,s,color){c.save();c.translate(x,y);c.fillStyle=color;c.shadowColor=color;c.shadowBlur=9;c.beginPath();c.moveTo(-s,0);c.lineTo(0,-s*.55);c.lineTo(s,0);c.lineTo(s,s*.28);c.lineTo(0,-s*.25);c.lineTo(-s,s*.28);c.closePath();c.fill();c.restore()}frame();
function shift(p,az,m){return destinationPoint(p,az,m)}
function makeLocal(){positionMode='auto';localNeedsAnchor=false;playerElevation=0;elevationKnown=true;anchorRevision++;localPristine=true;localEpoch++;virtualMotion={east:0,north:0};simRevision++;let p=realPosition??[55.71,37.54];demoAnchor=realPosition;simPosition=p.slice();position=simPosition;let az=(xrRunning?xrHeading??heading:heading)??0;route=Array.from({length:18},(_,i)=>{let tee=shift(p,az,8+i*100);return {number:i+1,par:3,length:87,tee,basket:shift(tee,az,87)}});demoBase=cloneRoute(route);index=0;phase=0;arrived=false;mapCenter=null;if(visionActive())setAnchor(position,0,true);updateNavigation();saveCheckpoint(true);}
$('local').onclick=()=>{simMode='local';makeLocal();$('courseTitle').textContent='◉ discgolf.me / Демо'};$('teleport').onclick=async()=>{try{const selected=$('layout').value,p=parkById(selected);let parkHoles;if(p){if(!complete(p))throw Error('Парк ещё не заполнен');parkHoles=p.holes}else{let r=await fetch('./courses/'+selected+'.json',{cache:'no-store'});if(!r.ok)throw Error('Нет координат выбранного поля');parkHoles=normalize(await r.json());if(!parkHoles.every(h=>h.tee&&h.basket))throw Error('Не все координаты заполнены')}route=cloneRoute(applyPatch(parkHoles,readPatch(selected)).holes);demoBase=cloneRoute(route);positionMode='auto';localNeedsAnchor=false;playerElevation=0;elevationKnown=false;anchorRevision++;simMode='park';localEpoch++;virtualMotion={east:0,north:0};simRevision++;index=0;phase=0;arrived=false;position=simPosition=shift(route[0].tee,180,15);mapCenter=null;zoom=17;localPristine=false;updateNavigation();$('courseTitle').textContent='◉ Демо / '+courseName($('layout').value);saveCheckpoint(true);if(mapOpen)drawMap()}catch(e){$('notice').textContent=e.message}};
document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{if(!demo||!position)return;localPristine=false;const az=(xrRunning?xrHeading??heading??0:heading??0)+Number(b.dataset.move),a=az*Math.PI/180;virtualMotion={east:virtualMotion.east+2*Math.sin(a),north:virtualMotion.north+2*Math.cos(a)};position=simPosition=shift(position,az,2);simRevision++;arrived=false;mapCenter=null;if(visionActive())resetVision();updateNavigation();saveCheckpoint(true)});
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
function openMap(){mapOpen=true;compareUI();mapCenter=mapPick?(position??route[index]?.tee):null;openPanel('mapDialog');drawMap()}$('mapClose').onclick=()=>$('mapDialog').close();$('mapDialog').onclose=()=>{mapOpen=false;mapPick=false;mapCandidate=null;$('mapPositionPick').hidden=true};$('zoomIn').onclick=()=>{zoom=Math.min(19,zoom+1);drawMap()};$('zoomOut').onclick=()=>{zoom=Math.max(3,zoom-1);drawMap()};$('centerMap').onclick=()=>{mapCenter=null;drawMap()};let tileKey='',drag=null;let osm=$('osm');osm.onpointerdown=e=>{if(e.target.closest('button,a'))return;drag=[e.clientX,e.clientY,merc(mapCenter??position??route[index].tee,zoom)];osm.setPointerCapture(e.pointerId)};osm.onpointermove=e=>{if(!drag)return;mapCenter=unmerc([drag[2][0]-e.clientX+drag[0],drag[2][1]-e.clientY+drag[1]],zoom);drawMap()};osm.onpointerup=e=>{if(mapPick&&drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<8){const r=osm.getBoundingClientRect(),c=merc(mapCenter??position??route[index].tee,zoom);mapCandidate=unmerc([c[0]+e.clientX-r.left-osm.clientWidth/2,c[1]+e.clientY-r.top-osm.clientHeight/2],zoom);$('mapPickConfirm').disabled=false;$('mapPickText').textContent='Положение выбрано · подтвердите';drawMap()}drag=null};osm.onpointercancel=()=>drag=null;osm.onwheel=e=>{e.preventDefault();zoom=Math.max(3,Math.min(19,zoom+(e.deltaY<0?1:-1)));drawMap()};
pinch(osm,()=>({z:zoom,center:merc(mapCenter??position??route[index].tee,zoom)}),(z,c)=>{zoom=z;mapCenter=unmerc(c,z);drawMap()});
function drawMap(){if(!route.length||!route[index].tee)return;let w=osm.clientWidth,h=osm.clientHeight;if(!w||!h)return;let center=merc(mapCenter??position??route[index].tee,zoom),left=center[0]-w/2,top=center[1]-h/2,tx=Math.floor(left/256),ty=Math.floor(top/256),nx=Math.ceil((left+w)/256),ny=Math.ceil((top+h)/256),key=[mapLayer,zoom,tx,ty,nx,ny].join(':');let tiles=$('tiles');if(key!==tileKey){tileKey=key;tiles.replaceChildren();let n=2**zoom;for(let x=tx;x<nx;x++)for(let y=ty;y<ny;y++){if(y<0||y>=n)continue;let im=new Image();im.src=tileURL(mapLayer,zoom,x,y);im.dataset.x=x;im.dataset.y=y;im.alt='';tiles.append(im)}}for(let im of tiles.children){im.style.left=(+im.dataset.x*256-left)+'px';im.style.top=(+im.dataset.y*256-top)+'px'}let el=$('mapOverlay'),g=el.getContext('2d');el.width=w*2;el.height=h*2;g.scale(2,2);let xy=p=>{let q=merc(p,zoom);return [q[0]-left,q[1]-top]};function dot(p,col,r,label){let [x,y]=xy(p);g.fillStyle=col;g.strokeStyle='#18262d';g.lineWidth=2;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();if(label){g.fillStyle='#172015';g.font='bold 10px system-ui';g.textAlign='center';g.fillText(label,x,y+3)}}route.forEach(q=>{let a=xy(q.tee),b=xy(q.basket);g.strokeStyle='#729a27';g.lineWidth=2;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();dot(q.tee,'#caff58',9,q.number);dot(q.basket,'#50e5ff',5)});if(mapPick&&mapCandidate)dot(mapCandidate,'#f7f7ff',9);const selected=route[index];dot(selected.tee,'#caff58',12,selected.number);dot(selected.basket,'#50e5ff',9,selected.number);const [x,y]=xy(phase?selected.basket:selected.tee);g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.arc(x,y,16,0,2*Math.PI);g.stroke();drawSources(dot,false);compareUI()}
import(classicMode?'./classic485/xr.js?v=641':'./xr.js?v=641').then(m=>m.initXR({pinPlayer:(point,z)=>setAnchor(point,z,true),onRoom:info=>{room=info},pauseCamera:pauseForXR,resumeCamera:handleXREnd,onSessionReady:markXRReady,rememberFloor,beginDemo:()=>begin(true,null,true),navFrame:renderNavHits,reportTracking:trackLocal,reportElevation:reportLocalElevation,fieldFrame:(pose,offset,floor)=>{if(field.isActive()){return field.render(pose&&position?xrCamera(pose,offset,floor,$('fieldCanvas').clientWidth,$('fieldCanvas').clientHeight,verticalCalibration):null)}},state:()=>({tagFix,tagHeading:tagFix?transfer(tagFix,tagMotion):null,scanLaunch:tagFix?false:homeTest?homeTest==='floor':$('scanLaunch').checked,wallFloorRequested:homeTest==='floor',rehearsal,verticalCalibration,smartTargets,teeSelection,fieldMode:field.isActive(),active,demo,position,positionMode,anchorRevision,simRevision,rawGPS,gpsWhy,xrTrack,playerElevation,elevationKnown,localNeedsAnchor,heading,source,manualNorth,northCommand,fresh:heading!==null&&performance.now()-last<2500,hole:route[index],phase,simMode,localPristine,localEpoch,virtualMotion,mode,roundId:session,floorMemory,fastFloor:$('fastFloor').checked}),placeLocalTee:({viewer,hit,offset})=>{if(!active||!demo||simMode!=='local'||!position||!route[index])return null;const h=localTeeFromHit(position,route[index],viewer,hit,offset);route[index]=h;demoBase=demoBase.map(b=>String(b.number)===String(h.number)?cloneRoute([h])[0]:b);localPristine=false;arrived=false;mapCenter=null;updateNavigation();saveCheckpoint(true);return h},reportHeading:(a)=>{xrHeading=a},syncLocal:point=>{if(positionMode==="local"&&position&&!localNeedsAnchor&&!demo){position=point;localPristine=false}},movePhysical:(az,m)=>{if(position&&!localNeedsAnchor){localPristine=false;position=localStep(position,az,m);if(demo)simPosition=position;}},alignLocal:()=>{if(demo&&simMode==='local'&&localPristine)makeLocal()}})).then(controller=>{
 xrController=controller
 if(wallMode)$('wallMode').textContent=typeof $('xrNav').onclick==='function'?'8th Wall готов · вернуться к обычному режиму':'Нет 8th Wall · вернуться к обычному режиму'
 const supported=typeof $('xrNav').onclick==='function'
 if(ios)$('engineLabel').textContent=supported?'WebXR готов · AR Pro':'iOS · Lite+'
 $('go').textContent=supported?'Начать · AR Pro':ios?'Начать · Lite+':'Начать · AR Lite'
 $('goLite').hidden=!supported
 if(waitingForPro&&active){
  waitingForPro=false;if(ios)$('resumeLite').hidden=false
  if(!supported)ios?offerPlus(controller.unavailable):switchToLite()
  else if(navigator.userActivation?.isActive)launchPreferred()
  else $('resumeDetail').textContent='AR Pro готов. Нажмите «Продолжить AR Pro» для запуска камеры.'
 }
}).catch(e=>{xrController={unavailable:e.message};if(waitingForPro&&active)ios?offerPlus(e.message):switchToLite();$('xrStatus').textContent=e.message; if(mode==='pro-paused')$('resumeDetail').textContent='AR Pro не загрузилась: '+e.message});
const BUILD='6.4.1';
let refreshing=false,homeTest=''
$('homeChecks').onclick=testGuide
$('surveyFloor').onclick=()=>$('xrResetSettings').onclick()
function runExperiment(kind){
 if(active)return
 if($('xrStart').disabled||!$('xrStart').onclick){$('homeTestStatus').textContent=$('xrStatus').textContent||'AR Pro загружается. Попробуйте ещё раз.';$('homeTestStatus').scrollIntoView?.({block:'center'});return}
 $('homeTestStatus').textContent='';homeTest=kind
 $('xrStart').onclick()
}
$('homeDrift').onclick=()=>runExperiment('drift')
$('homeMeasure').onclick=()=>runExperiment('measure')
$('homeSurvey').onclick=()=>runExperiment('survey')
$('homeFloor').onclick=()=>runExperiment('floor')

const entryHash=globalThis.location?.hash||''
const basketEntry=entryHash==='#basket-1'||entryHash.startsWith('#park=')||entryHash.startsWith('#public=')
function signLink(scan=false){
 const id=$('layout').value
 if(!holes.length||baseId!==id){
  if(scan){location.href='./marker.html?v=641';return}
  alert('Выберите парк со всеми координатами');return
 }
 const key=keyFor(id)
 location.href='./marker.html?v=641'+(scan?'#scan=':'#make=')+encodePark(courseName(id),holes,0,1,key)
}
$('scanSign').onclick=()=>signLink(true)
$('signPark').onclick=()=>signLink()
let importReturn=null
function fillSigns(){
 const select=$('signSelect');select.replaceChildren()
 for(const p of shared)select.add(new Option('Общий · '+p.name,p.id))
 for(const [id,name] of builtIns)select.add(new Option(name,id))
 for(const park of readParks().filter(complete))select.add(new Option(park.name,park.id))
 select.value=$('layout').value
}
function openSigns(){fillSigns();openPanel('signChoose')}
function openOrganizer(){const select=$('publishSelect');select.replaceChildren();for(const [id,name] of builtIns)select.add(new Option(name,id));for(const p of readParks().filter(complete))select.add(new Option(p.name,p.id));select.value=$('layout').value.startsWith('public-')?'42807':$('layout').value;if(!select.value)select.value='42807';openPanel('publishMenu');refreshShared()}
function returnImport(){const dest=importReturn;importReturn=null;if(dest==='signChoose')openSigns();if(dest==='publishMenu')openOrganizer()}
function importFrom(dest){importReturn=dest;$(dest).close();$('importOpen').click()}
$('makeSigns').onclick=openSigns
$('organizerOpen').onclick=$('publishFromPark').onclick=openOrganizer
$('publishClose').onclick=()=>$('publishMenu').close()
$('publishImport').onclick=()=>importFrom('publishMenu')
$('signImport').onclick=()=>importFrom('signChoose')
$('importClose').addEventListener('click',returnImport)
$('metrixDialog').addEventListener('cancel',()=>{setTimeout(returnImport,0)})
$('parkEditor').addEventListener('close',returnImport)
$('publishSelect').onchange=async()=>{$('layout').value=$('publishSelect').value;await load()}

$('signClose').onclick=()=>$('signChoose').close()
$('signNext').onclick=async()=>{
 if(!$('signSelect').value)return
 $('layout').value=$('signSelect').value;await load();signLink()
}
function versionStatus(msg){
 for(const id of ['homeUpdate','roundUpdate'])$(id).textContent='v'+BUILD+' · '+msg
}
let checking=false
async function checkUpdate(manual=false){
 if(checking)return
 checking=true;versionStatus('Проверяю…')
 try{
  const r=await fetch('./version.json?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(7000)})
  if(!r.ok)throw Error()
  const {version}=await r.json()
  if(!/^\d+\.\d+\.\d+$/.test(version))throw Error()
  if(version===BUILD){versionStatus('Актуально · Проверить ↻');return}
  if(version.localeCompare(BUILD,'en',{numeric:true})<0){versionStatus('Сервер отстаёт · Проверить ↻');return}
  versionStatus('Доступна '+version+(active?' · После раунда':' · Обновить ↻'))
  if(active||document.querySelector?.('dialog[open]')||globalThis.location?.hash==="#basket-1"||(!manual&&(document.hidden||document.querySelector?.('dialog[open],details[open]'))))return
  const u=new URL(location.href)
  if(!manual&&u.searchParams.get('update')===version)return
  u.searchParams.set('update',version);u.searchParams.set('t',Date.now())
  location.replace(u.href)
 }catch{versionStatus('Нет связи с сервером · Повторить ↻')}
 finally{checking=false}
}
$('homeUpdate').onclick=$('roundUpdate').onclick=()=>checkUpdate(true)
if(globalThis.window?.location)window.setInterval(()=>{if(!document.hidden)checkUpdate()},120000)
$('refreshApp').onclick=()=>checkUpdate(true);
if('serviceWorker'in navigator){navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(console.warn);navigator.serviceWorker.addEventListener('controllerchange',()=>{if(refreshing)return;refreshing=true;checkUpdate()});}
function restoreActiveRound(){let cp=null;try{cp=decodeCheckpoint(sessionStorage.getItem(CHECKPOINT_KEY))}catch{}if(!cp)return;if($('layout').value!==cp.layout){$('layout').value=cp.layout;load()}begin(cp.demo,cp,cp.mode==='pro')}
if(!basketEntry)restoreActiveRound();checkUpdate();document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkUpdate()});


if(document.querySelector?.('.hub')){
 let startAtTee=null
 $('playScan').onclick=async(arg)=>{
  $('playScan').disabled=true
  try{
   const [incoming,tagSample]=(arg?.snapshot||'').split('.')
   let park
   if(arg?.publicPark||(!incoming&&!arg?.legacy&&chosenPublic)){
    const p=arg?.publicPark||chosenPublic
    park={name:fullName(p.id,p.name),holes:p.holes,origin:p.holes[0].tee,key:keyFor(p.id)}
   }else if(incoming){
    park=decodePark(incoming)
   }else{
    if(arg?.legacy){$('layout').value='42807';await load()}else if(chosenLocal&&baseId!==chosenLocal){$('layout').value=chosenLocal;await load()}
    if(!holes.length||baseId!==$('layout').value)throw Error('Выберите готовую схему или дождитесь загрузки')
    park={name:courseName(baseId),holes,origin:arg?.legacy?holes[0].basket:holes[0].tee,key:keyFor(baseId)}
   }
   rehearsal=true;document.body.classList.add('training')
   begin(false,{route:park.holes},false,true)
   roundKey=park.key
   $('courseTitle').textContent='◉ '+park.name
   tagFix=null
   if(incoming&&tagSample&&park.mount)try{
    const fix=JSON.parse(atob(tagSample))
    if(fix&&Date.now()>=fix.time&&Date.now()-fix.time<10000&&[fix.north,fix.east,fix.camera,fix.heading].every(Number.isFinite)&&fix.camera>.25&&fix.camera<3&&Math.hypot(fix.north,fix.east)<6){
     tagFix={...fix,origin:park.origin}
    }
   }catch{}
   const startPoint=tagFix?destinationPoint(park.origin,Math.atan2(tagFix.east,tagFix.north)*180/Math.PI,Math.hypot(tagFix.east,tagFix.north)):park.origin
   if(incoming||arg?.legacy)setAnchor(startPoint,park.height??0,Number.isFinite(park.height))
   else {
    const h=route[0]
    setAnchor(h.tee,heightOf(h,'tee'),Number.isFinite(h.teeHeight)||String(h.number)==='1')
   }
   zoom=18
   $('helloTitle').textContent=park.name+' · '+park.label
   $('helloGuide').textContent='Вы здесь. Идите к ТИ '+route[0].number+' — площадке первого броска. До неё '+Math.round(distance(park.origin,route[0].tee))+' м по прямой. Выбирайте безопасную дорожку.'
   if(tagFix){const corrected=transfer(tagFix,tagMotion);if(Number.isFinite(corrected))applyNorth(corrected)}
   if(tagFix)$('helloGuide').textContent='До ТИ '+route[0].number+' около '+Math.round(distance(startPoint,route[0].tee))+' м. Оставайтесь на месте и держите камеру на метке, пока запускается AR.'
   if(arg?.publicStart||(!incoming&&!arg?.legacy)){
    $('helloTitle').textContent=park.name+' · '+route.length+' отр.'
    $('helloGuide').textContent='Стартовая позиция — ТИ '+route[0].number+'. Если откроется замер, наведите камеру на ровную землю рядом. ТИ останется на месте по схеме. Голубая метка указывает корзину. Если стоите в другом месте, нажмите «Я не здесь».'
   }
   if(wallMode&&!incoming&&!arg?.legacy)$('helloGuide').textContent='Старт по схеме — ТИ '+route[0].number+'. Встаньте на неё. Камера отследит движение, но не проверит, где вы стоите. В другом месте нажмите «Я не здесь».'
   $('helloPark').hidden=false
   $('walk').textContent='К ТИ '+route[0].number+' · включить камеру →'
   if(wallMode&&!incoming&&!arg?.legacy)$('walk').textContent='Запустить камеру · ТИ '+route[0].number
   if(incoming&&arg?.publicStart&&new URLSearchParams(location.search).get('startTee')==='1'){
    $('helloPark').hidden=true
    launchPreferred()
    return
   }
   startAtTee=needsClip()&&!incoming&&!arg?.legacy?()=>launchClip(park.name,route,park.key,enterGame):null
   if(startAtTee){
    $('walk').textContent='Начать с ТИ '+route[0].number+' · Needle ↗'
    $('helloGuide').textContent='Встаньте на ТИ '+route[0].number+'. При старте схема передаётся в Needle Go.'
   }
   $('walk').hidden=false;openMap()
   const points=[park.origin,...route.flatMap(h=>[h.tee,h.basket])]
   mapCenter=[0,1].map(k=>{const a=points.map(p=>p[k]);return (Math.min(...a)+Math.max(...a))/2})
   while(zoom>10&&points.some(p=>merc(p,zoom).some((n,k)=>Math.abs(n-merc(mapCenter,zoom)[k])>[osm.clientWidth,osm.clientHeight][k]*.41)))zoom--
   drawMap()
  }catch(e){$('scanError').textContent=e.message}
  finally{$('playScan').disabled=false}
 }
 if(basketEntry&&!entryHash.startsWith('#public=')){
  history.replaceState(null,'',location.pathname+location.search)
  $('playScan').onclick(entryHash==='#basket-1'?{legacy:true}:{snapshot:entryHash.slice(6),publicStart:new URLSearchParams(location.search).has('needle')})
 }
 const leaveOverview=()=>{if(active&&rehearsal&&mode==='map-first')launchPreferred()}
 function enterGame(){$('mapDialog').close();leaveOverview()}
 $('walk').onclick=()=>startAtTee?startAtTee():enterGame()
 $('mapClose').onclick=()=>{if(startAtTee&&mode==='map-first'){startAtTee=null;stop();return}enterGame()}
 $('mapDialog').addEventListener('close',()=>{if(startAtTee&&mode==='map-first'){startAtTee=null;stop();return}startAtTee=null;leaveOverview()})
 $('mapDialog').addEventListener('close',()=>{$('helloPark').hidden=true;$('walk').hidden=true})
 catalogUI(id=>{$('metrixDialog').close();refreshLayouts(id);$('layout').onchange();returnImport()})
}

var chosenPublic=null,chosenLocal=null,playChoiceEpoch=0;
function playPublic(p){
 if(active)return;
 ++playChoiceEpoch;chosenLocal=null;chosenPublic=p;$('community').close();$('parkHero').textContent=fullName(p.id,p.name);$('playScan').hidden=false;
}
function renderPlayChoices(){
 const list=$('localPlayList');list.replaceChildren();
 const seen=new Set(shared.map(p=>keyFor(p.id)))
 let count=0
 for(const [id,name] of [...readParks().filter(complete).map(p=>[p.id,p.name]),...builtIns]){
  if(seen.has(keyFor(id)))continue
  seen.add(keyFor(id));count++
  const b=document.createElement('button');b.textContent=fullName(id,name)+' →';b.onclick=async()=>{
   const epoch=++playChoiceEpoch;chosenPublic=null;chosenLocal=id;$('playScan').hidden=true;$('layout').value=id;await load();
   if(epoch!==playChoiceEpoch||baseId!==id||!holes.length)return;
   $('community').close();$('parkHero').textContent=courseName(id);$('playScan').hidden=false;
  };list.append(b);
 }
 $('otherSchemes').hidden=!count
}

function showParks(){renderPlayChoices();openPanel('community');refreshShared()}
$('choosePlayPark').onclick=showParks
$('closePlayPark').onclick=()=>$('community').close();
function renderShared(data){
 shared=data.parks;revision=data.revision;renderPlayChoices()
 const status=$('serverState')
 status.textContent='Подключено · общих схем: '+shared.length+(data.writable?'':' · PHP не может записать в dg-data')
 const list=$('sharedList');list.replaceChildren()
 for(const p of shared){
  const button=document.createElement('button')
  button.textContent=fullName(p.id,p.name)+' · '+p.holes.length+' отр. →'
  if(button.dataset)button.dataset.parkId=p.id
  button.onclick=()=>playPublic(p)
  list.append(button)
 }
 if(!shared.length)list.textContent='Общих схем пока нет.'
 if(!active){
  const saved=localStorage.getItem('dg-layout-selected')
  const current=$('layout').value
  const next=shared.some(p=>p.id===saved)&&current==='42807'?saved:current
  refreshLayouts(next)
  if(next!==current||next.startsWith('public-'))load()
 }
}
async function refreshShared(){
 if(sharing||active)return
 sharing=true;$('serverState').textContent='Проверяем сервер…'
 try{
  const data=await catalogRequest()
  renderShared(data)
  if(entryHash.startsWith('#public=')&&location.hash===entryHash){
   const park=shared.find(p=>p.id===entryHash.slice(8))
   if(park){history.replaceState(null,'',location.pathname+location.search);$('playScan').onclick({publicPark:park,publicStart:true})}
   else $('scanError').textContent='Эта схема отсутствует в общем каталоге.'
  }
 }catch(e){revision=null;$('serverState').textContent=e.message;if(entryHash.startsWith('#public='))$('scanError').textContent='Нет связи с каталогом парков'}
 finally{sharing=false;$('publishOne').disabled=$('publishMany').disabled=revision===null}
}
async function publish(all){
 if(sharing||revision===null)return
 const status=$('pubMessage'),id=$('layout').value
 try{
  let batch
  if(all){
   batch=readParks().filter(complete).map(p=>{
    const result=applyPatch(p.holes,readPatch(p.id))
    if(result.conflicts.length)throw Error('Проверьте конфликт правок: '+p.name)
    return publishable(p.id,p.name,result.holes)
   })
  }else{
   if(id.startsWith('public-'))throw Error('Выберите оригинал в разделе своих парков')
   if(!holes.length||id!==baseId)throw Error('Сначала загрузите готовую схему')
   if(applyPatch(baseHoles,readPatch(id)).conflicts.length)throw Error('Сначала разрешите конфликт правок')
   batch=[publishable(id,courseName(id),holes)]
  }
  if(!batch.length)throw Error('Нет готовых локальных парков')
  if(!$('publishKey').value.trim())throw Error('Введите ключ организатора')
  if(!confirm('Сделать доступными всем?\n'+batch.map(p=>(shared.some(q=>q.id==='public-'+p.id)?'Обновить: ':'Добавить: ')+p.name).join('\n')))return
  sharing=true;status.textContent='Сохраняем на сервере…'
  const result=await catalogRequest({revision,parks:batch},$('publishKey').value)
  $('publishKey').value='';renderShared(result)
  status.textContent='Опубликовано схем: '+batch.length+'. Их видно на главной странице.'
  if(batch.length===1){
   const link=document.createElement('a');link.textContent='Открыть страницу игрока ↗'
   link.href=new URL('./index.html#public=public-'+batch[0].id,location.href).href;link.target='_blank';link.rel='noopener';status.append(document.createElement('br'),link)
  }
 }catch(e){status.textContent=e.message}
 finally{sharing=false}
}
$('reloadCatalog').onclick=refreshShared
$('publishOne').onclick=async()=>{if($('publishSelect').value){$('layout').value=$('publishSelect').value;await load()}return publish(false)}
$('publishMany').onclick=()=>publish(true)
if(globalThis.location?.protocol?.startsWith('http')){
 refreshShared()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!active)refreshShared()})
}

fetch('./catalog.json').then(r=>r.json()).then(rows=>{
 if(!Array.isArray(rows))return
 for(const [id,name] of rows)if(name.includes('→'))parents.set(String(id),name.split('→')[0].trim())
 if($('community').open)renderPlayChoices()
 for(const b of Array.from($('sharedList').children||[])){
  const p=shared.find(p=>p.id===b.dataset?.parkId)
  if(p)b.textContent=fullName(p.id,p.name)+' · '+p.holes.length+' отр. →'
 }
 if(chosenPublic)$('parkHero').textContent=fullName(chosenPublic.id,chosenPublic.name)
 else if(chosenLocal)$('parkHero').textContent=courseName(chosenLocal)
}).catch(()=>{})

$('trial8').onclick=()=>{
 try{
  const selected=chosenPublic?.holes??holes
  const name=chosenPublic?fullName(chosenPublic.id,chosenPublic.name):courseName(baseId||'42807')
  sessionStorage.setItem('dg-trial8',JSON.stringify({name,holes:selected}))
  location.assign('./trial.html?v=641')
 }catch{$('trialNote').textContent='Не удалось открыть тест. Разрешите сайту временное хранение данных.'}
}

if(ios){
 $('closeNeedle').onclick=()=>$('needleChoice').close()
}
$('sceneLock').checked=localStorage.getItem('dg-xr8-lock')!=='0'
function chooseLock(){
 $('sceneLock').disabled=$('rollingLock').checked
 localStorage.setItem('dg-xr8-rolling',$('rollingLock').checked?'1':'0')
}
$('rollingLock').checked=localStorage.getItem('dg-xr8-rolling')==='1'
$('sceneLock').disabled=$('rollingLock').checked
$('rollingLock').onchange=chooseLock
$('sceneLock').onchange=()=>localStorage.setItem('dg-xr8-lock',$('sceneLock').checked?'1':'0')
$('classicMode').onclick=()=>{
 const link=new URL('./index.html',location.href)
 link.search=location.search;link.hash=location.hash
 if(classicMode)link.searchParams.delete('engine')
 else link.searchParams.set('engine','485')
 location.assign(link.href)
}
if(classicMode){
 $('classicMode').textContent='Вернуться к текущему WebXR'
 $('compareOpen').hidden=true
 for(const id of ['quickDownload','lastDownload'])$(id).onclick=()=>$('xrLog').onclick?.()
}
$('wallMode').onclick=()=>{
 const link=new URL(location.href)
 link.pathname=new URL(wallMode?'./index.html':'./wall8.html',location.href).pathname
 if(wallMode)link.searchParams.delete('engine')
 else link.searchParams.set('engine','8')
 location.assign(link.href)
}
$('engineLabel').textContent=wallMode?'8th Wall · тест':classicMode?'WebXR · 4.8.5':'WebXR · AR';
if(wallMode)$('wallMode').textContent='Загружаю 8th Wall… · отменить'

if(wallMode){
 $('scaleChoice').hidden=false
 const updateScale=()=>{
  $('heightControls').hidden=false
  $('heightText').textContent=$('heightCm').value+' см'
 }
 $('scaleType').onchange=$('heightCm').oninput=updateScale
 updateScale()
}
