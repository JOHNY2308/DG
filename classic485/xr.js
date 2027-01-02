import {surfaceLayer} from './surface.js?v=485'
import {xrCamera,ray} from './field-geometry.js?v=485';
import {makeSurvey} from './survey.js?v=485';
import {teeVisibility,shiftProjection} from './ar-calibration.js?v=485';
import {WorldAnchor,motionCheck} from './world-anchor.js?v=485';
import {Telemetry} from './telemetry.js?v=485';
import {heightOf,elevationDatum} from './positioning.js?v=485';
import {updateGround,updateHeading,groundConfidence} from './terrain.js?v=485';
import {distance,bearing} from './core.js?v=485';
import {worldVector,geoVector} from './spatial.js?v=485';
import {FloorScanner,isFloorCandidate} from './floor-scan.js?v=485';
import {makeTeeAnchor,anchoredPosition} from './placement.js?v=485';
import {validateFloorMemory,captureFloorMemory,restoreFloorEstimate,compareFloorEstimate} from './floor-memory.js?v=485';
export async function initXR({pauseCamera,resumeCamera,onSessionReady=()=>{},rememberFloor=()=>{},beginDemo,state,movePhysical,alignLocal,reportHeading,placeLocalTee=()=>null,fieldFrame=()=>{},navFrame=()=>{},reportTracking=()=>{},reportElevation=()=>{},loadThree=()=>import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js')}){
 const $=id=>document.getElementById(id), start=$('xrStart'), nav=$('xrNav'), status=$('xrStatus'), resumeButton=$('resumeXR'), tools=$('xrTools'), hint=$('xrHint'), diag=$('xrDiag');
 let T,supported=false;try{supported=!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-ar');if(supported)T=await loadThree()}catch(e){status.textContent=e.message}
 start.disabled=!T;nav.hidden=!T;resumeButton.disabled=!T;if(!T){status.textContent='AR Pro недоступен · используйте AR Lite';if(state().mode==='pro-paused')$('resumeDetail').textContent='AR Pro сейчас недоступна на этом устройстве. Раунд сохранён; можно явно выбрать AR Lite.';return {end(){}}}status.textContent='AR Pro доступен · навигация с распознаванием пола';
 let running=false,endActive=null;let telemetry=new Telemetry(),imu=null;
 let readYaw=null,sightYaw=null;const record=(action,details={})=>{if(running)telemetry.add(performance.now(),{action,details},true)};
 const motionSample=e=>{
   const vector=(v,keys)=>v&&keys.every(k=>Number.isFinite(v[k]))?keys.map(k=>v[k]):null;
   imu={time:performance.now(),gyro:vector(e.rotationRate,['alpha','beta','gamma']),accel:vector(e.acceleration,['x','y','z']),gravityIncluded:vector(e.accelerationIncludingGravity,['x','y','z'])}
 };
 const mark=$('xrBug'),download=$('xrLog');if(mark)mark.onclick=()=>{telemetry.mark(performance.now());mark.textContent='✓ Баг '+telemetry.marks.length};if(download)download.onclick=()=>telemetry.download();
 async function launch(fromSetup){
  if(running||(!fromSetup&&!state().active))return;
  const autoScan=!!state().scanLaunch;const resuming=!fromSetup&&state().mode==='pro-paused';const savedAtLaunch=resuming&&state().fastFloor?validateFloorMemory(state().floorMemory):null;running=true;
  let session,renderer,source,scene,cleaned=false,endRequested=false,endReason='interrupted',endMessage='',roundId;
  let survey=null,tagFloor=null,tagPending=!!state().tagFix
  const tagTools=$('tagTools')
  if(tagTools){tagTools.hidden=true;$('dismissTag').onclick=()=>{tagTools.hidden=true}}
  const cleanup=()=>{
   if(cleaned)return;cleaned=true;readYaw=null;globalThis.removeEventListener?.('devicemotion',motionSample);imu=null;running=false;endActive=null;
   if(tagTools)tagTools.hidden=true;survey?.stop();if($("surveyBox"))$("surveyBox").hidden=true;
   try{source?.cancel()}catch{}try{renderer?.setAnimationLoop(null)}catch{}
   scene?.traverse(o=>{try{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}}catch{}});
   try{renderer?.dispose()}catch{}renderer?.domElement.remove();document.body.classList.remove('xr-active');document.body.classList.remove('floor-scanning');
   $('floorScanPanel').hidden=true;$('floorConfirm').disabled=true;$('teeOnFloor').hidden=true;tools.hidden=true;nav.hidden=false;resumeButton.disabled=false;
   resumeCamera({reason:endReason,message:endMessage,roundId});
  };
  const requestEnd=(reason='interrupted')=>{
   if(cleaned)return;if(endRequested){if(reason==='stopped')endReason='stopped';return}endRequested=true;endReason=reason;
   if(session)session.end().then(cleanup,cleanup);
  };
  endActive=requestEnd;resumeButton.disabled=true;
 try{if(fromSetup)beginDemo();roundId=state().roundId;pauseCamera();document.body.classList.add('xr-active');tools.hidden=false;$('teeOnFloor').hidden=true;nav.hidden=true;hint.textContent=autoScan?'Поиск пола':'Запуск AR Pro';if(autoScan)document.body.classList.add('floor-scanning');$('floorScanPanel').hidden=!autoScan;$('floorConfirm').disabled=true;$('floorConfirm').textContent='Ожидаем поверхность…';$('floorScanPanel').dataset.stage='searching';$('floorStage').textContent=savedAtLaunch?'Восстанавливаем высоту пола':'Ищем поверхность';$('floorInstruction').textContent='Держите телефон на высоте груди и наведите камеру на открытый пол рядом с собой.';$('floorMeasure').textContent='Ожидаем данные камеры';$('floorProgress').value=0;
 session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['dom-overlay'],optionalFeatures:['hit-test','local-floor'],domOverlay:{root:document.querySelector('main')}});session.addEventListener('end',()=>queueMicrotask(cleanup),{once:true});if(endRequested||!state().active){if(!state().active)endReason='stopped';await session.end().catch(()=>{});cleanup();return}document.querySelector('main').addEventListener('beforexrselect',blockSelect);function blockSelect(e){if(e.target.closest('button,dialog,canvas,a,input,select'))e.preventDefault()}session.addEventListener('end',()=>document.querySelector('main').removeEventListener('beforexrselect',blockSelect),{once:true});
 scene=new T.Scene();const camera=new T.PerspectiveCamera();renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.xr.enabled=true;renderer.setClearColor(0,0);renderer.xr.setReferenceSpaceType('local');renderer.setSize(innerWidth,innerHeight);renderer.domElement.style.cssText='position:fixed;inset:0;pointer-events:none';document.body.append(renderer.domElement);await renderer.xr.setSession(session);if(cleaned||endRequested)return;const ref=renderer.xr.getReferenceSpace(),viewer=await session.requestReferenceSpace('viewer');if(cleaned||endRequested)return;if(autoScan)try{source=await session.requestHitTestSource({space:viewer})}catch{}if(cleaned||endRequested){try{source?.cancel()}catch{}return}
 // Keep the renderer in its established local space. A local-floor pose, where
 // supported, is only a supplementary estimate of the browser's floor plane.
 let floorRef=null;try{floorRef=await session.requestReferenceSpace('local-floor')}catch{}
 if(cleaned||endRequested)return;
 const browserFloor=(frame,viewerY)=>{try{const y=floorRef&&frame.getViewerPose(floorRef)?.transform?.position?.y;return Number.isFinite(y)?viewerY-y:null}catch{return null}};
 // Marker in the XR world, not a 2D screen overlay. The center is the measured point.
 const reticle=new T.Group();reticle.name='floorMarker';reticle.visible=false;
 const markerMaterial=new T.MeshBasicMaterial({color:0xffcf66,side:T.DoubleSide,depthTest:false,depthWrite:false});
 const addMarker=(geometry,material,y,order)=>{const mesh=new T.Mesh(geometry,material);mesh.position.y=y;mesh.renderOrder=order;reticle.add(mesh);return mesh};
 const flat=g=>g.rotateX(-Math.PI/2);
 addMarker(flat(new T.RingGeometry(.145,.235,64)),new T.MeshBasicMaterial({color:0x10201e,side:T.DoubleSide,transparent:true,opacity:.85,depthTest:false,depthWrite:false}),.012,990);
 addMarker(flat(new T.RingGeometry(.165,.215,64)),markerMaterial,.015,991);
 addMarker(flat(new T.CircleGeometry(.15,48)),new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,transparent:true,opacity:.12,depthTest:false,depthWrite:false}),.013,990);
 addMarker(new T.SphereGeometry(.035,16,12),markerMaterial,.04,992);
 addMarker(new T.SphereGeometry(.016,12,8),new T.MeshBasicMaterial({color:0xffffff,depthTest:false,depthWrite:false}),.071,993);
 scene.add(reticle);
 const group=new T.Group();group.name='tee';scene.add(group);group.visible=false;const pad=new T.Group();pad.name='teePad';group.add(pad);
 // All visual layers sit within 8 mm of the measured surface, not on a raised platform.
 const contact=new T.Mesh(new T.PlaneGeometry(1.54,3.04).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x122014,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}));contact.name='teeContact';contact.position.y=.001;pad.add(contact);
 const plane=new T.PlaneGeometry(1.5,3).rotateX(-Math.PI/2);const fill=new T.Mesh(plane,new T.MeshBasicMaterial({color:0x8dbf35,transparent:true,opacity:.29,side:T.DoubleSide,depthWrite:false}));fill.name='teeFill';fill.position.y=.003;pad.add(fill);
 const border=new T.LineSegments(new T.EdgesGeometry(plane),new T.LineBasicMaterial({color:0xcaff58}));border.position.y=.005;pad.add(border);
 const cv=document.createElement('canvas');cv.width=512;cv.height=1024;const g=cv.getContext('2d'),tex=new T.CanvasTexture(cv);const label=new T.Mesh(plane,new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));label.name='teeLabel';label.position.y=.008;pad.add(label);
 const beam=new T.Group();beam.name='teeBeam';group.add(beam);for(let i=0;i<4;i++){const mesh=new T.Mesh(new T.CylinderGeometry(.065+i*.055,.065+i*.055,8,32,1,true),new T.MeshBasicMaterial({color:0xcaff58,transparent:true,opacity:.085-i*.017,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));mesh.position.y=4;beam.add(mesh)}
 const basket=new T.Group();basket.name='basket';scene.add(basket);const metal=new T.MeshBasicMaterial({color:0x50e5ff,wireframe:true});for(const [r1,r2,h,y] of [[.035,.035,1.5,.75],[.32,.22,.25,.85],[.29,.29,.12,1.45],[.26,.12,.48,1.17]]){const m=new T.Mesh(new T.CylinderGeometry(r1,r2,h,20),metal);m.position.y=y;basket.add(m)}
 const blueBeam=beam.clone(true);blueBeam.children.forEach(m=>{m.material=m.material.clone();m.material.color.setHex(0x50e5ff)});blueBeam.name='basketBeam';scene.add(blueBeam);basket.visible=blueBeam.visible=false;
 // Field editor reuses the actual navigation meshes, rather than drawing a
 // different schematic on top of the XR camera. Only the selection is 2D.
 const fieldWorld=new T.Group();fieldWorld.name='fieldWorld';fieldWorld.visible=false;scene.add(fieldWorld);
 const fieldObjects=new Map();
 const scaleBeam=(node,m)=>{const width=Math.max(1,Math.min(12,m/12));node.scale.set(width,Math.max(1,Math.min(3,m/45)),width)};
 const paintTeeLabel=(ctx,texture,h)=>{ctx.clearRect(0,0,512,1024);ctx.fillStyle='#d8ff80';ctx.textAlign='center';ctx.font='bold 180px sans-serif';ctx.fillText(String(h.number).padStart(2,'0'),256,480);ctx.font='bold 60px sans-serif';ctx.fillText('PAR '+h.par+' · '+h.length+' м',256,590);texture.needsUpdate=true};
 function renderFieldWorld(data,viewer,offset,floor){
  fieldWorld.visible=!!(data&&Number.isFinite(offset)&&Number.isFinite(floor));
  for(const entry of fieldObjects.values())entry.root.visible=false;
  if(!fieldWorld.visible)return;
  for(const item of data.items){
   const {number,k,p,hole,showIcon,beam:showBeam}=item,key=k+':'+number;
   let entry=fieldObjects.get(key);
   if(!entry){
    const root=new T.Group();root.name='field-'+k+'-'+number;
    const icon=(k==='tee'?pad:basket).clone(true),pillar=(k==='tee'?beam:blueBeam).clone(true);
    pillar.children.forEach((m,i)=>{m.material=m.material.clone();m.material.opacity=.085-i*.017});root.add(icon,pillar);fieldWorld.add(root);
    entry={root,icon,pillar,labelKey:null};
    if(k==='tee'){
     const cv=document.createElement('canvas');cv.width=512;cv.height=1024;
     const texture=new T.CanvasTexture(cv),labelMesh=icon.children.at(-1);
     labelMesh.material=labelMesh.material.clone();labelMesh.material.map=texture;
     entry.ctx=cv.getContext('2d');entry.texture=texture;
    }
    fieldObjects.set(key,entry);
   }
   const m=distance(data.origin,p),[x,z]=worldVector(bearing(data.origin,p),m,offset);
   const fixed=world.origin?world.project(p):[viewer.x+x,viewer.z+z];entry.root.position.set(fixed[0],floor+(Number.isFinite(item.height)?item.height:heightOf(hole,k)),fixed[1]);entry.root.visible=true;
   // Both parts share a parent: the luminous pillar moves with the basket or tee.
   entry.icon.position.set(0,0,0);entry.icon.visible=showIcon;
   entry.pillar.position.set(0,0,k==='tee'?-1.35:0);entry.pillar.visible=showBeam;scaleBeam(entry.pillar,m);
   entry.root.rotation.y=k==='tee'?-(bearing(p,hole.basket)+offset)*Math.PI/180:0;
   if(k==='tee'){
    const labelKey=[hole.number,hole.par,hole.length].join(':');
    if(entry.labelKey!==labelKey){paintTeeLabel(entry.ctx,entry.texture,hole);entry.labelKey=labelKey}
   }
  }
 }
 const arrows=[];for(let i=0;i<3;i++){const sh=new T.Shape();sh.moveTo(-.22,0);sh.lineTo(0,.24);sh.lineTo(.22,0);sh.lineTo(.22,-.1);sh.lineTo(0,.13);sh.lineTo(-.22,-.1);sh.closePath();const m=new T.Mesh(new T.ShapeGeometry(sh).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xcaff58,side:T.DoubleSide,transparent:true,opacity:.8}));scene.add(m);arrows.push(m)}
 let restoreProjection=null, reachedKey=null, reachedTee=false, wasBasket=false;
 scene.onBeforeRender=(_r,_s,cam)=>{restoreProjection?.();restoreProjection=shiftProjection(cam,state().verticalCalibration??0)};
 scene.onAfterRender=()=>{restoreProjection?.();restoreProjection=null};
 let waking=!!state().localNeedsAnchor,restoredUntil=0;const world=new WorldAnchor();let steady=null,recoverPending=false;let recovery=null,worldKey=null,blocked=false;const scanner=new FloorScanner(),scanPanel=$('floorScanPanel'),stageEl=$('floorStage'),instruction=$('floorInstruction'),measure=$('floorMeasure'),progress=$('floorProgress'),confirmBtn=$('floorConfirm');
 let initialized=false,floor=null,confirmedFloor=null,offset=null,previous=null,key='',frames=0,hits=0,lastUI=0,lastFrame=0,groundPoint=null,groundSamples=[],manualAlign=false,lastViewer=null,lastViewerAt=0,lastGoodYaw=null,markerUntil=0,confirmedAt=0,localAnchor=null,showReference=false,pendingPlacement=false,floorMode='none',restorePending=null,restoreMethod='',mismatch=null,mismatchUntil=0,lastBrowserFloor=null,lastNorthSerial=state().northCommand?.id??0,datum=null,lastAnchorRevision=state().anchorRevision,localGroundSamples=[];
 const setText=(el,value)=>{if(el.textContent!==value)el.textContent=value};
 const setFloorMode=mode=>{floorMode=mode;hint.dataset.floor=mode};
 const syncReferenceUI=()=>{const el=$('xrShowMark');el.setAttribute('aria-pressed',String(showReference));setText(el,showReference?'Скрыть точку замера':'Показать точку замера')};
 const syncPlacementUI=(st)=>{$('teeOnFloor').hidden=!(st.demo&&st.simMode==='local'&&floor!==null&&scanner.snapshot().stage==='confirmed');$('teeOnFloor').disabled=!lastViewer||floor===null};
 const hideNavigation=()=>{fieldWorld.visible=false;group.visible=basket.visible=blueBeam.visible=false;arrows.forEach(a=>a.visible=false)};
 const setScanUI=(snap,viewer,lost=false)=>{
  const stage=lost?'lost':snap.stage;
  if(scanPanel.dataset.stage!==stage)scanPanel.dataset.stage=stage;
  confirmBtn.disabled=stage!=='ready';
  setText(confirmBtn,stage==='ready'?'✓ Это пол — подтвердить':stage==='stabilizing'?'Удерживайте телефон…':stage==='lost'?'Ожидаем трекинг…':'Ожидаем поверхность…');
  if(Math.abs(Number(progress.value)-snap.progress)>.005||snap.progress===0||snap.progress===1)progress.value=snap.progress;
  const messages={
   lost:['Камера потеряла поверхность','Медленно перемещайте телефон. Дождитесь восстановления трекинга.'],
   searching:['Ищем поверхность','Держите телефон на высоте груди. Наведите прицел на открытый пол в 1–3 м от себя.'],
   stabilizing:['Поверхность замечена','Жёлтый кружок — измеряемая точка. Удерживайте телефон спокойно.'],
   ready:['Поверхность найдена','Зелёный кружок показывает место измерения. Если это действительно пол, подтвердите.']
  };
  if(messages[stage]){setText(stageEl,messages[stage][0]);setText(instruction,messages[stage][1])}
  if(tagFloor!==null&&snap.point&&viewer&&!lost){
   const delta=100*(snap.point.y-tagFloor)
   setText(measure,'Камера над полом '+(viewer.y-snap.point.y).toFixed(2)+' м · пол '+(delta>=0?'выше':'ниже')+' оценки ArUco на '+Math.abs(delta).toFixed(0)+' см')
   if(stage==='ready')setText(confirmBtn,'Использовать измеренный пол')
   return
  }
  setText(measure,snap.point&&viewer?'Камера над точкой: '+(viewer.y-snap.point.y).toFixed(2)+' м · '+(stage==='ready'?'готово':Math.round(snap.progress*100)+'%'):(lost?'Временно нет трекинга':'Ожидаем горизонтальную поверхность ниже камеры'));
 };
 readYaw=()=>lastViewer&&floor!==null&&session.visibilityState==='visible'&&lastViewer.horizontal>.45&&performance.now()-lastViewerAt<350?lastViewer.yaw:null;
 if($("surveyBox"))survey=makeSurvey($,session,viewer,ref,surfaceLayer(T,scene));
 const startScan=async(placeAfter=false)=>{
  if(tagFloor!==null&&$('skipFloor'))$('skipFloor').textContent='Оставить высоту по ArUco';
  record('Поиск пола');
  if(!source){
   try{source=await session.requestHitTestSource({space:viewer})}catch{setText(hint,'Замер недоступен · используем оценку');return}
   if(cleaned||endRequested){source?.cancel();return}
  }
  estimatePending=false;pendingPlacement=placeAfter===true;restorePending=null;restoreMethod='';mismatch=null;mismatchUntil=0;setFloorMode('none');scanner.reset();floor=null;confirmedFloor=null;previous=null;groundPoint=null;groundSamples=[];lastViewer=null;markerUntil=0;confirmedAt=0;reticle.visible=false;hideNavigation();
  document.body.classList.add('floor-scanning');scanPanel.hidden=false;$('teeOnFloor').hidden=true;setScanUI(scanner.snapshot(),null);
  setText(hint,'Поиск пола · ожидаем подтверждение');
 };
 const drawMarker=(snap,time)=>{
  const show=!!snap.point&&(snap.stage==='stabilizing'||snap.stage==='ready'||(snap.stage==='confirmed'&&(showReference||time<markerUntil)));
  reticle.visible=show;if(!show)return;
  reticle.position.set(snap.point.x,snap.point.y+.012,snap.point.z);
  markerMaterial.color.setHex(snap.stage==='stabilizing'?0xffcf66:floorMode==='auto'?0x50e5ff:0xcaff58);
 };
 const placeOnMeasuredPoint=()=>{
  const st=state(),hit=scanner.snapshot().point;
  if(!st.demo||st.simMode!=='local'||floor===null||scanner.snapshot().stage!=='confirmed'||!hit||!lastViewer||offset===null)return false;
  const viewer=lastViewer.p,m=Math.hypot(hit.x-viewer.x,hit.z-viewer.z);
  // If the player has walked away, ask for a new nearby measurement instead.
  if(m>4.5||performance.now()-lastViewerAt>500){startScan(true);return false}
  const h=placeLocalTee({viewer,hit,offset});if(!h)return false;
  const next=state();localAnchor=makeTeeAnchor(hit,h,next.localEpoch,next.virtualMotion,offset);
  showReference=true;markerUntil=performance.now()+8000;syncReferenceUI();drawMarker(scanner.snapshot(),performance.now());
  setText(hint,'✓ ТИ на точке замера');return true;
 };
 $('teeOnFloor').onclick=placeOnMeasuredPoint;
 $('xrShowMark').onclick=()=>{showReference=!showReference;if(!showReference)markerUntil=0;syncReferenceUI();if(floorMode==='restored')reticle.visible=false;else drawMarker(scanner.snapshot(),performance.now())};
 syncReferenceUI();
 const acceptFloor=()=>{
  if(!lastViewer||performance.now()-lastViewerAt>500){scanner.loseTracking();setScanUI(scanner.snapshot(),null,true);reticle.visible=false;return}
  const point=scanner.confirm();if(!point)return;
  if(tagFloor!==null){
   record('Сверка пола с ArUco',{delta:point.y-tagFloor})
   tagFloor=null
   if($('skipFloor'))$('skipFloor').textContent='Продолжить в AR Pro без замера'
  }
  $('xrShowMark').disabled=false;record('Подтверждение пола',{y:point.y});floor=confirmedFloor=point.y;groundPoint=[point.x,point.z];groundSamples=[];setFloorMode('manual');const memory=captureFloorMemory(lastViewer.p.y,point.y,lastBrowserFloor);rememberFloor(memory);const st=state();datum=elevationDatum(floor,st.playerElevation??0);
  if(offset===null)offset=(lastGoodYaw??lastViewer.yaw)-(st.heading??0);
  previous=[lastViewer.p.x,lastViewer.p.z];reportHeading?.((lastViewer.yaw-offset+720)%360);
  const autoPlace=!resuming&&!initialized&&st.demo&&st.simMode==='local'&&st.localPristine;
  if(!initialized){initialized=true;if(!resuming)alignLocal()}
  markerUntil=performance.now()+4500;confirmedAt=performance.now();
  drawMarker(scanner.snapshot(),performance.now());scanPanel.hidden=true;confirmBtn.disabled=true;document.body.classList.remove('floor-scanning');
  setText(hint,'✓ Пол подтверждён');
  syncPlacementUI(state());const shouldPlace=autoPlace||pendingPlacement;pendingPlacement=false;if(shouldPlace)placeOnMeasuredPoint();
  navigator.vibrate?.(70);
 };
 const beginRestore=(memory)=>{
  startScan();const m=validateFloorMemory(memory);if(!m)return;
  restorePending=m;setText(stageEl,'Восстанавливаем высоту пола');setText(instruction,'Сохраняем положение цели. Ожидаем первый кадр камеры…');
  setText(measure,'Сохранённая высота камеры: '+m.cameraHeight.toFixed(2)+' м');
 };
 const applyRestoredFloor=(p,yaw,browserY)=>{
  const estimate=restoreFloorEstimate(restorePending,p.y,browserY);restorePending=null;if(!estimate)return false;
  floor=estimate.y;confirmedFloor=null;groundPoint=null;groundSamples=[];restoreMethod=estimate.method;setFloorMode('restored');scanner.reset();
  const st=state();datum=elevationDatum(floor,st.playerElevation??0);if(offset===null)offset=(lastGoodYaw??yaw)-(st.heading??0);
  previous=[p.x,p.z];initialized=true;pendingPlacement=false;scanPanel.hidden=true;confirmBtn.disabled=true;document.body.classList.remove('floor-scanning');
  setText(hint,'↻ Высота восстановлена · оценка');syncPlacementUI(st);return true;
 };
 $('xrAlign').onclick=()=>{manualAlign=true;$('panel').close()};
 let estimatePending=false
 const quickStart=()=>{
  source?.cancel();source=null;estimatePending=true;restorePending=null;pendingPlacement=false
  scanner.reset();groundPoint=null;confirmedFloor=null;localAnchor=null;reticle.visible=false;previous=null
  floor=null;datum=null;scanPanel.hidden=true;document.body.classList.remove('floor-scanning')
  setFloorMode('estimate');$('xrShowMark').disabled=true;setText(hint,'Высота приблизительная')
 }
 const skip=document.getElementById('skipFloor')
 if(skip)skip.onclick=quickStart
 $('xrReset').onclick=startScan;$('xrResetSettings').onclick=()=>{$('panel').close();startScan()};
 $('floorRetry').onclick=startScan;confirmBtn.onclick=acceptFloor;
 const exit=()=>{if($('panel').open)$('panel').close();requestEnd('lite')};
 $('xrExit').onclick=exit;$('floorCancel').onclick=exit;
 // Reference-space reset can move every XR point; require a fresh measured point
 // instead of trusting an old absolute height. Do not reset the round.
 ref.addEventListener?.('reset',()=>{tagFloor=null;if(tagTools)tagTools.hidden=true;recovery=null;world.reset();worldKey=null;blocked=false;telemetry.add(performance.now(),{event:'reference-reset'},true);reportTracking('lost');datum=null;offset=null;lastGoodYaw=null;localAnchor=null;const st=state();if(!autoScan||!source)quickStart();else if((floor!==null||restorePending)&&st.fastFloor&&validateFloorMemory(st.floorMemory))beginRestore(st.floorMemory);else startScan()});
 if(!autoScan||!source)quickStart();else if(savedAtLaunch)beginRestore(savedAtLaunch);else startScan();
 session.addEventListener('visibilitychange',()=>{
  if(session.visibilityState!=='visible'&&state().positionMode==='local'&&world.origin){
   waking=true;steady=null;reportTracking('lost')
  }
  // The same XR session can be hidden temporarily without ending. Do not start Lite.
  recovery??=lastViewer?.p;previous=null;lastViewer=null;lastFrame=0;
  if(session.visibilityState!=='visible'){reticle.visible=false;hideNavigation();if(estimatePending){setText(hint,'Запускаем отслеживание…')}else if(floor===null){scanner.loseTracking();setScanUI(scanner.snapshot(),null,true)}else{if(floorMode==='restored')scanner.reset();setText(hint,'AR Pro приостановлена · ожидаем возвращения')}}
  else if(floor!==null)setText(hint,floorMode==='restored'?'↻ Высота восстановлена · оценка':'AR Pro восстановлена');
 });
 telemetry.add(performance.now(),{event:'session-start'},true);
 globalThis.addEventListener?.('devicemotion',motionSample);
 onSessionReady(roundId);
 renderer.setAnimationLoop((time,frame)=>{
  if(!frame)return;frames++;const dt=lastFrame?Math.min(.1,(time-lastFrame)/1000):0;lastFrame=time;
  const st=state();if(!st.active){requestEnd('stopped');return}if(session.visibilityState==='hidden'){if(world.origin&&st.positionMode==='local')waking=true;steady=null;reportTracking(world.origin?'lost':'initializing');fieldFrame(null);navFrame(null);previous=null;lastViewer=null;hideNavigation();reticle.visible=false;return}
  const pose=frame.getViewerPose(ref);
  if(!pose){steady=null;recovery??=lastViewer?.p;telemetry.add(time,{event:world.origin?'pose-lost':'pose-warmup'});reportTracking(world.origin?'lost':'initializing');fieldFrame(null);navFrame(null);lastViewer=null;previous=null;reticle.visible=false;hideNavigation();syncPlacementUI(st);if(estimatePending){setText(hint,'Запускаем отслеживание…')}else if(floor===null){scanner.loseTracking();setScanUI(scanner.snapshot(),null,true)}else setText(hint,'Трекинг потерян · двигайте телефоном');renderer.render(scene,camera);return}
  survey?.tick(frame,time);
  const p=pose.transform.position,q=pose.transform.orientation,dir=new T.Vector3(0,0,-1).applyQuaternion(new T.Quaternion(q.x,q.y,q.z,q.w));
  const yaw=Math.atan2(dir.x,-dir.z)*180/Math.PI,horizontal=Math.hypot(dir.x,dir.z);
  const optics=xrCamera(pose,0,0,2,2,st.verticalCalibration??0)
  const sight=optics&&ray(optics,1,1)
  sightYaw=sight?.horizontal>.45?sight.az:null
  lastViewer={p:{x:p.x,y:p.y,z:p.z},yaw,horizontal};lastViewerAt=performance.now();lastBrowserFloor=browserFloor(frame,p.y);
  if(horizontal>.45)lastGoodYaw=yaw;
  const good=st.fresh&&st.heading!==null&&['Компас','Абсолютный датчик','Компас iOS','Калиброванный'].includes(st.source)&&horizontal>.65;
  if(tagPending&&st.tagFix&&horizontal>.45){
   tagPending=false
   const auto=Number.isFinite(st.tagHeading)
   if(auto)offset=yaw-st.tagHeading
   if(Date.now()-st.tagFix.time<30000)tagFloor=p.y-st.tagFix.camera
   if(tagTools){
    tagTools.hidden=false;$('alignTag').hidden=false
    $('tagHint').textContent=auto?'Курс по ArUco · при необходимости уточните по центру':'Совместите крест с центром ArUco и подтвердите'
   }
   record('Привязка ArUco',{auto,heading:st.tagHeading,camera:st.tagFix.camera,error:st.tagFix.err})
  }
  if(offset===null&&good)offset=yaw-st.heading;
  if(offset!==null&&horizontal>.25)reportHeading?.((yaw-offset+720)%360);
  let sample=null;
  if(estimatePending){
   const memory=st.fastFloor?validateFloorMemory(st.floorMemory):null
   floor=tagFloor??(p.y-(memory?.cameraHeight??1.5));datum=elevationDatum(floor,st.playerElevation??0)
   if(offset===null)offset=(lastGoodYaw??yaw)-(st.heading??0)
   previous=[p.x,p.z];estimatePending=false;initialized=true
   record('Высота без замера',{height:p.y-floor})
  }
  for(const r of source&&(floor===null||autoScan)?frame.getHitTestResults(source):[]){
   const hp=r.getPose(ref);if(!hp)continue;hits++;const a=hp.transform.matrix;
   const candidate={x:a[12],y:a[13],z:a[14],normalY:a[5]};
   if(isFloorCandidate(candidate,p)){sample=candidate;break}
  }
  if(floor===null&&restorePending)applyRestoredFloor(p,yaw,lastBrowserFloor);
  if(floor===null){
   reportTracking('scanning');fieldFrame(null);navFrame(null);const snap=scanner.ingest(sample,p,time);
   setScanUI(snap,p);drawMarker(snap,performance.now());hideNavigation();
   if(time-lastUI>400){lastUI=time;setText(diag,'XR '+frames+' · попадания '+hits+' · '+snap.stage)}
   renderer.render(scene,camera);return;
  }
  if(!blocked&&!st.localNeedsAnchor&&!recoverPending)reportTracking('tracking');
  // A new manual anchor defines the coordinate of the next valid viewer pose,
  // not a displacement from the previous GPS or an earlier XR position.
  if(st.anchorRevision!==lastAnchorRevision){lastAnchorRevision=st.anchorRevision;previous=[p.x,p.z];localAnchor=null;localGroundSamples=[];
   if(st.positionMode==='local'){const level=floor;
    datum=elevationDatum(level,st.playerElevation??0);floor=level;confirmedFloor=level;
   }else datum=elevationDatum(floor,st.playerElevation??0);
  }
  if(datum===null)datum=elevationDatum(floor,st.playerElevation??0);
  if(st.northCommand&&st.northCommand.id!==lastNorthSerial&&horizontal>.45){
   lastNorthSerial=st.northCommand.id;localAnchor=null;previous=[p.x,p.z];
   if(st.northCommand.auto){if(good)offset=yaw-st.heading;else manualAlign=true}
   else if(Number.isFinite(st.northCommand.heading)){offset=(st.northCommand.yaw??yaw)-st.northCommand.heading;manualAlign=false}
   if(offset!==null)reportHeading?.((yaw-offset+720)%360);
  }else if(good&&manualAlign){offset=yaw-st.heading;manualAlign=false;previous=[p.x,p.z]}
  // North is fixed until an explicit alignment command.
  const revision=JSON.stringify([st.anchorRevision,st.northCommand?.id,st.simRevision,st.localEpoch,offset]);
  if(worldKey!==revision){recovery=null;world.reset();worldKey=revision;blocked=false;previous=[p.x,p.z]}
  if(!world.origin&&st.position&&offset!==null)world.bind(st.position,p,offset);
  if(recovery){
   const delta=Math.hypot(p.x-recovery.x,p.y-recovery.y,p.z-recovery.z);
   recovery=null;
   if(!st.demo&&world.origin&&!(delta<=1))blocked=true;
   telemetry.add(time,{event:'pose-return',delta,blocked},true);
  }
  const motion=motionCheck(previous,p,dt);
  if(!motion.ok&&!blocked){blocked=true;telemetry.add(time,{event:'pose-jump',m:motion.m},true)}
  const restoreLocal=st.positionMode==='local'&&st.localNeedsAnchor&&(waking||!blocked)
  if((st.rehearsal||restoreLocal)&&st.position&&offset!==null&&(blocked||st.localNeedsAnchor||recoverPending)){
   if(!steady||Math.hypot(p.x-steady.x,p.y-steady.y,p.z-steady.z)>.22){
    steady={x:p.x,y:p.y,z:p.z,time,count:0}
   }
   if(++steady.count<5||time-steady.time<350){
    recoverPending=true
    reportTracking('restoring');hideNavigation();navFrame(null);fieldFrame(null)
    setText(hint,'Возвращаю метки · удерживайте телефон неподвижно')
    renderer.render(scene,camera);return
   }
   world.bind(st.position,p,offset);previous=[p.x,p.z];localAnchor=null
   blocked=false;recoverPending=false;steady=null;recovery=null
   waking=false;restoredUntil=time+5000;reportTracking('recovered')
   telemetry.add(time,{event:st.rehearsal?'rehearsal-rebind':'local-rebind',position:st.position},true)
   setText(hint,'Метки восстановлены · позиция приблизительная')
  }
  if(!st.localNeedsAnchor&&!st.rehearsal){waking=false;recoverPending=false;steady=null}
  if(blocked){reportTracking('lost');hideNavigation();navFrame(null);fieldFrame(null);setText(hint,'Скачок XR · уточните север или положение');renderer.render(scene,camera);return}
  if(previous&&world.origin&&!st.localNeedsAnchor){const [az,m]=geoVector(p.x-previous[0],p.z-previous[1],offset);if(m>.001)movePhysical(az,m)}
  previous=[p.x,p.z];const now=state(),h=now.hole;const ready=!!(world.origin&&now.position&&h&&!(now.positionMode==='local'&&now.localNeedsAnchor));
  const logFrame={hole:h?.number,phase:now.phase,tracking:now.xrTrack,gpsWhy:now.gpsWhy,anchorRevision:now.anchorRevision,imu:imu&&Math.abs(time-imu.time)<500?imu:null,camera:{x:p.x,y:p.y,z:p.z},quaternion:{x:q.x,y:q.y,z:q.z,w:q.w},yaw,offset,heading:st.heading,gps:st.rawGPS,position:now.position,motion:motion.m,floor,datum,targets:ready&&h.tee&&h.basket?{tee:world.project(h.tee),basket:world.project(h.basket)}:null,surface:sample?{x:sample.x,y:sample.y,z:sample.z}:null,pitch:Math.asin(Math.max(-1,Math.min(1,dir.y)))*180/Math.PI,floorMode,verticalCalibration:now.verticalCalibration??0,viewport:pose.views?.map(v=>{const r=session.renderState?.baseLayer?.getViewport?.(v);return r?[r.x,r.y,r.width,r.height]:null}),screen:[globalThis.innerWidth,globalThis.innerHeight],projection:pose.views?.map(v=>Array.from(v.projectionMatrix??[]))};
  syncPlacementUI(now);hideNavigation();if(floorMode==='restored')reticle.visible=false;else drawMarker(scanner.snapshot(),performance.now());
 const modelDatum=datum??floor;
 if(now.fieldMode){navFrame(null);renderFieldWorld(fieldFrame(ready?pose:null,offset,modelDatum),p,offset,modelDatum);telemetry.add(time,{...logFrame,rendered: [...fieldWorld.children].filter(o=>o.visible).map(o=>({name:o.name,x:o.position.x,y:o.position.y,z:o.position.z}))});renderer.render(scene,camera);return;}
 navFrame(ready?pose:null,offset,modelDatum);
 if(ready){const dest=now.phase?h.basket:h.tee,d=distance(now.position,dest),az=bearing(now.position,dest);const place=(obj,point,k)=>{const [x,z]=world.project(point);obj.position.set(x,modelDatum+heightOf(h,k),z);return Math.hypot(x-p.x,z-p.z)};let td=place(group,h.tee,'tee');const bd=place(basket,h.basket,'basket'),locked=anchoredPosition(localAnchor,now,modelDatum+heightOf(h,'tee'));
 if(locked){group.position.set(locked.x,locked.y,locked.z);td=Math.hypot(locked.x-p.x,locked.z-p.z)}
 const smart=now.smartTargets!==false, holeKey=String(h.number);if(reachedKey!==holeKey){reachedKey=holeKey;reachedTee=false}if(wasBasket&&!now.phase)reachedTee=false;wasBasket=!!now.phase;if(smart&&td<=2)reachedTee=true;const alpha=smart?teeVisibility(td,now.phase,reachedTee):Number(!now.phase);group.visible=td<150;pad.visible=true;beam.visible=alpha>0;beam.children.forEach((m,i)=>{m.material.opacity=(.085-i*.017)*alpha});beam.position.z=-1.35;group.rotation.y=-(bearing(h.tee,h.basket)+offset)*Math.PI/180;basket.visible=bd<150;blueBeam.position.copy(basket.position);blueBeam.visible=(smart||!!now.phase)&&bd<150;for(const [obj,m] of [[beam,td],[blueBeam,bd]]){scaleBeam(obj,m)}const k=[h.number,h.par,h.length].join(':');if(k!==key){key=k;paintTeeLabel(g,tex,h)}arrows.forEach((a,i)=>{const m=2+i*2;a.visible=d>m+1;const [ax,az2]=worldVector(az,m,offset);a.position.set(p.x+ax,floor+.04,p.z+az2);a.rotation.y=-(az+offset)*Math.PI/180;a.material.color.setHex(now.phase?0x50e5ff:0xcaff58)})}

 telemetry.add(time,{...logFrame,rendered:ready?{tee:{x:group.position.x,y:group.position.y,z:group.position.z},basket:{x:basket.position.x,y:basket.position.y,z:basket.position.z}}:null});
 if(time-lastUI>400){
   lastUI=time;const dest=now.hole&&(now.phase?now.hole.basket:now.hole.tee);
   const dv=dest&&now.position?worldVector(bearing(now.position,dest),distance(now.position,dest),offset??0):null;
   const gd=dv&&groundPoint?Math.hypot(p.x+dv[0]-groundPoint[0],p.z+dv[1]-groundPoint[1]):Infinity;
   const lock=anchoredPosition(localAnchor,now,floor),refPoint=scanner.snapshot().point;
   const overlap=lock&&refPoint&&Math.hypot(lock.x-refPoint.x,lock.z-refPoint.z)<.06;
   const heightDiff=ready&&confirmedFloor!==null?((group.position.y-confirmedFloor)*100).toFixed(1):'—';
   setText(diag,`Δ XR ${motion.m.toFixed(3)} м · GPS ±${now.rawGPS?.accuracy?.toFixed(1)??"—"} м · XR ${frames} · поверхности ${hits} · высота камеры ${(p.y-floor).toFixed(2)} м · ${floorMode}${restoreMethod?' / '+restoreMethod:''} · Δ основание ТИ к замеру ${heightDiff} см · наклон ${(Math.asin(Math.max(-1,Math.min(1,dir.y)))*180/Math.PI).toFixed(0)}°`);
   if(tagFloor!==null)setText(hint,'Высота по ArUco · для сверки нажмите «Найти пол»');else if(time<restoredUntil)setText(hint,'Метки возвращены · если шли, нажмите «Я не здесь»');else if(floorMode==='estimate')setText(hint,'Высота приблизительная');else if(floorMode==='restored'){
    const differs=mismatch!==null&&performance.now()<mismatchUntil;
    setText(hint,differs?'↻ Высота по памяти · замер отличается на '+Math.round(Math.abs(mismatch)*100)+' см · уточните пол':'↻ Высота восстановлена · приблизительно');
   }else if(floorMode==='auto')setText(hint,lock?'↻ ТИ · высота уточнена автоматически':'↻ Пол уточнён по камере · авто');
   else setText(hint,overlap?'✓ ТИ на точке замера · Δ '+heightDiff+' см':lock?'✓ Тестовая ТИ · высота замера':performance.now()-confirmedAt<4500?'✓ Пол подтверждён':'✓ Пол подтверждён · цель: '+groundConfidence(gd)+(manualAlign?' · ожидаем компас':''));
  }
  renderer.render(scene,camera)
 });
 }catch(e){if(cleaned)return;if(!endRequested){endReason='error';endMessage=e.message||String(e)}try{await session?.end()}catch{}cleanup();status.textContent='AR Pro: '+endMessage;hint.textContent=endMessage} }
 start.onclick=()=>launch(true);nav.onclick=()=>launch(false);resumeButton.onclick=()=>launch(false);
 return {record,readSight:()=>Number.isFinite(readYaw?.())?sightYaw:null,readYaw:()=>readYaw?.(),end:(reason='interrupted')=>endActive?.(reason)};
}
