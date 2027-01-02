import {effectiveVertical} from './game-experiments.js?v=6512'
import {localVisual} from './local-visual-control.js?v=6512'
import {FloorStability} from './floor-stability.js?v=6512'
import {gameProfile} from './game-profile.js?v=6512'
import {headingFrame} from './fusion.js?v=6512'
import {source} from './snapshot.js?v=6512'
import {turnAssist} from './turn.js?v=6512'
import {prefs,motionFilter} from './lab.js?v=6512'
import {rolling,consensus} from './rolling.js?v=6512'
import {cameraPose} from './engine-compare.js?v=6512'
import {landmarks} from './landmarks.js?v=6512'
import {consistency} from './cloud.js?v=6512'
import {scaled} from './stride.js?v=6512'
// Adapt XR8 poses and feature hits to the same scene loop as WebXR.
export const enabled=true
function script(src,slam=false){
 return new Promise((ok,fail)=>{
  const s=document.createElement('script')
  s.src=src
  if(slam)s.dataset.preloadChunks='slam'
  s.onload=ok;s.onerror=()=>fail(Error('Не загружен '+src))
  document.head.append(s)
 })
}
export async function prepare(){
 if(!window.THREE)await script('./engine/three.js')
 if(!window.XR8)await script('./engine/xr.js',true)
 if(!window.XR8)await new Promise((ok,fail)=>{
  const id=setTimeout(()=>fail(Error('8th Wall недоступен')),15000)
  window.addEventListener('xrloaded',()=>{clearTimeout(id);ok()},{once:true})
 })
 return window.THREE
}
export function openWall(defer=false,signal,lab=gameProfile()){
 const ids=lab.ids,settings=lab.active?null:lab.settings
 const game=!!settings,verticalMode=game?effectiveVertical(settings):'legacy'
 let liveFilter=game?settings.filter:null,filter=motionFilter(ids)
 const filterIds=mode=>mode==='still'?[15]:mode==='euro'?[17]:[]
 if(game)filter=motionFilter(filterIds(liveFilter))
 const byHeight=game?settings.scale==='responsive':lab.active?!ids.includes(1):document.getElementById('scaleType').value==='responsive'
 const height=(game?settings.heightCm:Number(document.getElementById('heightCm').value))/100
 const mode=byHeight?'responsive':'absolute'

 const X=window.XR8, canvas=document.createElement('canvas')
 canvas.id='wallCamera'
 document.body.prepend(canvas)
 const resize=()=>{
  const scale=Math.min(devicePixelRatio||1,2)
  canvas.width=Math.round(innerWidth*scale);canvas.height=Math.round(innerHeight*scale)
 }
 resize()
 const session=new EventTarget(),ref=new EventTarget()
 let loop,ended=false,started=false,timer,cam
 const fusion=lab.mode==="fusion"
 const stability=lab.active?null:new FloorStability({compensate:game?verticalMode==='floor':fusion,visualMode:game&&verticalMode==='image',observeOnly:game&&verticalMode==='xyz'});session.floorStability=stability
 // alpha.10 image correction is never started by default and cannot compete
 // with Fusion yaw: the settings normalizer disallows that combination.
 const visual=game&&verticalMode==='image'&&!fusion?localVisual(canvas):null
 session.updateGameLive=next=>{if(!game)return false;if(next.filter!==liveFilter){liveFilter=next.filter;filter=motionFilter(filterIds(liveFilter))}return true}
 const photo=fusion||ids.some(i=>[24,25,26].includes(i));const snaps=source(fusion)
 session.photoCapture=cb=>photo&&snaps.take(cb)
 session.cancelPhoto=snaps.cancel

 let scale=1,pivot={x:0,z:0},raw=null,yScale=1,yPivot=0,yTranslation=0
 let turn=null
 const heading=fusion?(session.headingFrame=headingFrame()):null
 session.enableTurn=()=>{turn=turnAssist()}
 session.motionTurn=m=>turn?.sample(m)
 const project=p=>scaled(p,pivot,scale)
 const translation={x:0,z:0}
 const adaptive=game?settings.lock==='rolling':lab.active?ids.includes(3):document.getElementById('rollingLock')?.checked===true
 const lock=(game?settings.lock==='consensus':ids.includes(6))?consensus():adaptive?rolling():landmarks(game?settings.lock==='fixed':lab.active?ids.includes(5):!!document.getElementById("sceneLock")?.checked)
 session.startReference=()=>{defer=false;lock.reset(true);lastLockXYZ={x:0,y:0,z:0}}
 session.resetLandmarks=()=>lock.reset()
 const base=p=>{const a=project(p);a.x+=translation.x;a.z+=translation.z;a.y=yPivot+(p.y-yPivot)*yScale+yTranslation;return turn?turn.point(a):heading?heading.point(a):a}
 // Keep the established horizontal lock. In gameplay, vertical translation is
 // controlled exclusively by the confirmed-floor monitor, never an old 3D lock.
 const lockPoint=p=>{const out=lock.apply(p);return stability&&!(game&&verticalMode==='xyz')?{...out,y:p.y}:out}
 const corrected=p=>lockPoint(base(p))
 let lastLockXYZ={x:0,y:0,z:0}
 // Metric calibration may only be applied before the first geographic anchor.
 session.calibrateStart=factor=>{
  if(!defer||!raw||!Number.isFinite(factor)||factor<.2||factor>20)return false
  const keep=base(raw)
  pivot={...raw};scale*=factor
  translation.x=keep.x-raw.x;translation.z=keep.z-raw.z
  yPivot=raw.y;yScale*=factor;yTranslation=keep.y-raw.y
  session.scaleInfo.factor=scale
  lock.reset()
  return true
 }
 session.correctStride=factor=>{
  if(!raw||!(factor>=.5&&factor<=5))return
  const keep=base(raw);lock.reset()
  pivot={...raw};scale*=factor
  translation.x=keep.x-raw.x;translation.z=keep.z-raw.z
 }
 session.setVertical=(k,h)=>{
  if(!defer||!raw||!Number.isFinite(k))return false
  const keep=base(raw);pivot={...raw};scale*=k;translation.x=keep.x-raw.x;translation.z=keep.z-raw.z;
  yPivot=raw.y;yTranslation=h-raw.y;yScale*=k
  session.scaleInfo.height=h;session.scaleInfo.vertical=yScale;session.scaleInfo.factor=scale;lock.reset();return true
 }
 session.scaleInfo={lab,mode,adaptive,verticalMode,lock:game?settings.lock:null,height:Number.isFinite(height)&&height>=.7&&height<=2?height:null}
 session.visibilityState='visible'
 session.requestReferenceSpace=async kind=>kind==='local-floor'?null:ref
 session.requestHitTestSource=async()=>({cancel(){}})
 const visibility=()=>{
  session.visibilityState=document.hidden?'hidden':'visible'
  if(document.hidden)visual?.pause()
  session.dispatchEvent(new Event('visibilitychange'))
 }
 document.addEventListener('visibilitychange',visibility)
 window.addEventListener('resize',resize)
 const close=()=>session.end()
 window.addEventListener('pagehide',close)
 return new Promise((ok,fail)=>{
  session.end=async()=>{
   if(ended)return
   ended=true;visual?.close();snaps.close();clearTimeout(timer);loop=null
   document.removeEventListener('visibilitychange',visibility)
   window.removeEventListener('resize',resize)
   window.removeEventListener('pagehide',close)
   signal?.removeEventListener('abort',close)
   try{X.stop()}catch{}
   try{X.clearCameraPipelineModules()}catch{}
   canvas.remove()
   session.dispatchEvent(new Event('end'))
   if(!started)fail(Error('Не удалось запустить 8th Wall. Проверьте камеру и датчики.'))
  }
  const error=e=>{if(!ended){console.warn(e);session.end()}}
  timer=setTimeout(()=>error('Нет камеры'),20000)
  const check=consistency()
  let correctedFrames=0,totalCorrection=0,lastFrameAt=null,fps=null
 const pipeline={
   name:'dg-pro',
   onStart(){
    if(ended)return
    const {scene,camera}=X.Threejs.xrScene()
    cam=camera
    if(byHeight){
     try{
      camera.position.set(0,height,0)
      X.XrController.updateCameraProjectionMatrix({cam:{pixelRectWidth:canvas.width,pixelRectHeight:canvas.height,nearClipPlane:.01,farClipPlane:1000},origin:{x:0,y:height,z:0},facing:{x:0,y:0,z:0,w:1}})
     }catch(e){error(e);return}
    }
    const renderer={domElement:canvas,setAnimationLoop(fn){loop=fn},dispose(){},render(){}}
    // XR8.Threejs performs the actual render after onUpdate.
    clearTimeout(timer);started=true
    ok({session,renderer,scene,camera,ref,viewer:ref})
   },
   onCameraStatusChange({status}){if(status==='failed')error(status)},
   onException:error,
   onUpdate({processCpuResult,processGpuResult,frameStartResult}){
    if(!loop||ended)return
    const r=processCpuResult?.reality
    if(photo)snaps.tick(r,processCpuResult?.camerapixelarray??processCpuResult?.cameraPixelArray??processGpuResult?.camerapixelarray,cameraPose({position:r?.position,orientation:r?.rotation}))

    const rawTracking=cameraPose({position:r?.position,orientation:r?.rotation})?syncCamera(cam,r):null
    if(heading&&rawTracking?.rotation){
     if(stability&&(!stability.plane?.confirmed||stability.uncertain||stability.scanning))heading.set(heading.angle)
     heading.update(project(rawTracking.position),performance.now())
     const q=rawTracking.rotation,r=-heading.angle*Math.PI/360,c=Math.cos(r),s=Math.sin(r)
     cam.quaternion.set(c*q.x+s*q.z,c*q.y+s*q.w,c*q.z-s*q.x,c*q.w-s*q.y).normalize()
    }
    if(turn&&rawTracking?.rotation){
     const u=turn.update(project(rawTracking.position),rawTracking.rotation,performance.now())
     rawTracking.turn=u
     const q=rawTracking.rotation,r=-u.angle*Math.PI/360,c=Math.cos(r),s=Math.sin(r)
     cam.quaternion.set(c*q.x+s*q.z,c*q.y+s*q.w,c*q.z-s*q.x,c*q.w-s*q.y).normalize()
    }else turn?.reset()
    const now=performance.now(),dt=lastFrameAt===null?null:now-lastFrameAt;lastFrameAt=now; if(dt>0&&dt<1000)fps=fps===null?1000/dt:fps*.95+1000/dt*.05
    const samples=[]
    for(const v of r?.worldPoints||[]){
     const p=v.position
     if(!p||![p.x,p.y,p.z].every(Number.isFinite)||v.confidence===0)continue
     samples.push({...base(p),id:v.id})
     if(samples.length>=1200)break
    }
    const registration=rawTracking&&!defer&&r.trackingStatus==='NORMAL'&&r.trackingReason!=='INITIALIZING'?lock.update(samples,performance.now()):null
    if(stability&&registration){
     const x=Number(registration.x)||0,y=Number(registration.y)||0,z=Number(registration.z)||0,allowY=game&&verticalMode==='xyz'
     const applied={x:-x,y:allowY?-y:0,z:-z},delta={x:applied.x-lastLockXYZ.x,y:applied.y-lastLockXYZ.y,z:applied.z-lastLockXYZ.z}
     registration.requestedY=registration.y;registration.requestedApplied=registration.applied
     registration.actualShift=applied;registration.actualDelta=delta;registration.applied=Math.hypot(delta.x,delta.y,delta.z);if(!allowY)registration.y=0;lastLockXYZ=applied
    }
    const basePoints=samples.map(lockPoint)
    let vertical=null,basePose=null,visualState=null,points=basePoints
    if(rawTracking){
     if(registration?.applied>0){correctedFrames++;totalCorrection+=registration.applied}
     if(registration)Object.assign(registration,{correctedFrames,totalCorrection})
     rawTracking.landmarks=registration
     if(registration?.state!=='off')rawTracking.features=samples.slice(0,adaptive?60:20).map(p=>[p.id,Math.round(p.x*1000),Math.round(p.y*1000),Math.round(p.z*1000)])
     raw=rawTracking.position
     const c=corrected(raw)
     if(!defer&&r.trackingStatus==='NORMAL'&&(game?liveFilter!=='off':ids.includes(15)||ids.includes(17))){
      const next=filter({...c},performance.now(),session.latestMotion)
      rawTracking.filterDelta=Math.hypot(c.x-next.x,c.y-next.y,c.z-next.z)
      Object.assign(c,next)
     }
     basePose={x:c.x,y:c.y,z:c.z}
     if(visual){
      visualState=visual.step({time:now,floor:stability.plane,scanning:stability.scanning||session.visibilityState!=='visible',status:r.trackingStatus,videoTime:frameStartResult?.videoTime,repeatFrame:frameStartResult?.repeatFrame===true,base:basePose,q:[cam.quaternion.x,cam.quaternion.y,cam.quaternion.z,cam.quaternion.w],projection:cam.projectionMatrix.elements.slice(),points:basePoints})
      const shift=visualState.shift,apply=p=>({...p,x:p.x+shift.x,y:p.y+shift.y,z:p.z+shift.z}),adjusted=apply(basePose)
      points=basePoints.map(apply)
      vertical=stability.step({time:now,raw,pose:adjusted,points,status:r.trackingStatus,imu:session.latestMotion,engineCorrection:registration?.applied||0,visual:visualState})
      cam.position.set(adjusted.x,adjusted.y,adjusted.z)
     }else{
      vertical=stability?.step({time:now,raw,pose:basePose,points:basePoints,status:r.trackingStatus,imu:session.latestMotion,engineCorrection:registration?.applied||0})??null
      cam.position.set(c.x,c.y+(vertical?.applied||0),c.z)
      if(vertical?.applied)points=basePoints.map(p=>({...p,y:p.y+vertical.applied}))
     }
     cam.updateMatrixWorld(true)
     rawTracking.scale=scale;rawTracking.verticalScale=yScale;rawTracking.setup={...session.scaleInfo}
     if(vertical)rawTracking.floorStability=vertical
    }else if(stability){visual?.step({time:now,floor:stability.plane,scanning:stability.scanning,status:'LOST'});vertical=stability.step({time:now,raw:r?.position,status:r?.trackingStatus,imu:session.latestMotion})}
    const transform={position:cam.position.clone(),orientation:cam.quaternion.clone()}
    const pose=rawTracking&&r.trackingStatus==='NORMAL'&&r.trackingReason!=='INITIALIZING'?{transform,views:[{transform,projectionMatrix:cam.projectionMatrix.elements.slice()}]}:null
    const ratio=pose?check(points,performance.now()):null
    const diff=r?.intrinsics?.length===16?Math.max(...[0,5,8,9].map(i=>Math.abs(cam.projectionMatrix.elements[i]-r.intrinsics[i]))):null
    const quality={game:game?{scale:mode,lock:settings.lock,vertical:verticalMode,filter:liveFilter}:null,visualReference:visualState,landmarks:registration,count:points.length,enginePointCount:r?.worldPoints?.length??0,pointLimit:1200,fps,frameMs:dt,ratio,intrinsicsDelta:diff,rawProjection:r?.intrinsics?.length===16?Array.from(r.intrinsics):null,status:r?.trackingStatus,reason:r?.trackingReason}
    let hits
    const frame={points,quality,rawTracking,vertical,trackingReason:r?.trackingReason,trackingStatus:r?.trackingStatus,getViewerPose:()=>pose,getHitTestResults(){
     if(hits)return hits
     hits=[]
     try{
      for(const h of X.XrController.hitTest(.5,.5,['FEATURE_POINT'])){
       const p=h.position&&corrected(h.position)
       if(p&&visualState?.shift){p.x+=visualState.shift.x;p.y+=visualState.shift.y;p.z+=visualState.shift.z}else if(p&&vertical)p.y+=vertical.applied
       if(!p||![p.x,p.y,p.z].every(Number.isFinite))continue
       // Feature points have no reliable plane normal. User confirmation required.
       const matrix=[1,0,0,0,0,1,0,0,0,0,1,0,p.x,p.y,p.z,1]
       hits.push({getPose:()=>({transform:{matrix,position:p}})})
      }
     }catch{}
     return hits
    }}
    try{loop(performance.now(),frame)}catch(e){error(e)}
   }
  }
  if(signal?.aborted){session.end();return}
  signal?.addEventListener('abort',close,{once:true})
  try{
   X.XrController.configure({scale:mode,disableWorldTracking:false,enableWorldPoints:true})
   X.addCameraPipelineModules([X.GlTextureRenderer.pipelineModule(),...(visual?[{name:'dg-local-visual-background',onRender:()=>visual.capture()}]:[]),X.Threejs.pipelineModule(),X.XrController.pipelineModule(),...(!fusion&&photo&&X.CameraPixelArray?.pipelineModule?[X.CameraPixelArray.pipelineModule({luminance:true,maxDimension:640})]:[]),pipeline])
   Promise.resolve(X.run({canvas})).catch(error)
  }catch(e){error(e)}
 })
}

// Consume one synchronized XR8 sample for rendering, map motion and hit selection.
export function syncCamera(cam,r){
 const p=r?.position,q=r?.rotation
 if(!p||r.trackingStatus!=='NORMAL'||r.trackingReason==='INITIALIZING'||![p.x,p.y,p.z].every(Number.isFinite))return null
 const before={x:cam.position.x,y:cam.position.y,z:cam.position.z}
 cam.position.set(p.x,p.y,p.z)
 if(q&&[q.x,q.y,q.z,q.w].every(Number.isFinite)&&Math.hypot(q.x,q.y,q.z,q.w)>.9)
  cam.quaternion.set(q.x,q.y,q.z,q.w).normalize()
 cam.updateMatrixWorld(true)
 return {position:{x:p.x,y:p.y,z:p.z},rotation:q?{x:q.x,y:q.y,z:q.z,w:q.w}:null,before,status:r.trackingStatus,reason:r.trackingReason}
}
