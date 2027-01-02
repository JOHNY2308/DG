import {arr,obj,projectPixel,validFrame} from './local-visual.js?v=6512'
const norm=a=>Math.hypot(...a),minus=(a,b)=>a.map((v,i)=>v-b[i]),plus=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,n)=>a.map(v=>v*n),copy=a=>a.slice(),finite=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
const zero=()=>[0,0,0]
// A correction is measured at the camera frame's original timestamp, not
// applied as the worker's old absolute position to the current moving phone.
export class VisualCorrection{
 constructor(){this.shift=zero();this.target=zero();this.reset(0,0)}
 reset(epoch,time){this.epoch=epoch;this.seedUntil=time+2300;this.anchored=false;this.last=null;this.lastGood=-Infinity;this.verifiedCaptureTime=null;this.localizedPosition=null;this.lastAt=null;this.lastFrame=null;this.votes=[];this.target=copy(this.shift);this.reason='waiting-initial-image';this.stats={};this.appliedFrames=0;this.verticalFrames=0;this.n=0;this.observationId=0;this.pendingObservation=null}
 stop(reason='unverified'){this.votes=[];this.target=copy(this.shift);this.lastGood=-Infinity;this.reason=reason;this.pendingObservation=null}
 observation(m,frame,now){
  if(!frame||m.epoch!==this.epoch||frame.epoch!==this.epoch||now-frame.time>(m.kind==='anchored'?1200:650)||now<frame.time)return false
  this.lastFrame=frame.time;this.reason=m.kind;this.pendingObservation={id:++this.observationId,kind:m.kind,time:frame.time,finished:now,videoTime:frame.videoTime,w:frame.w,h:frame.h,base:frame.base,q:frame.q,projection:frame.projection,position:m.position??null,supportCount:frame.supportCount??null,correspondences:m.correspondences??[],reference:m.reference??null,refs:m.refs??0,n:m.n??m.features??0,median:m.median??null,ratio:m.ratio??null};this.stats={n:m.n??m.features??0,median:m.median??null,ratio:m.ratio??null,reference:m.reference??null,refs:m.refs??0,depth:m.depth??null,added:m.added??0,ms:Math.round(now-frame.time),geometry:m.geometry??null}
  if(m.kind==='anchored'){this.anchored=true;this.lastGood=-Infinity;return true}
  if(m.kind!=='localized'||!this.anchored||!finite(m.position)||!finite(frame.base)){this.votes=[];this.target=copy(this.shift);this.lastGood=-Infinity;return false}
  const target=minus(m.position,frame.base)
  // Large corrections are possible (the actual issue!) but not arbitrary:
  // two separate high-quality images must agree on the inferred correction.
  if(norm(minus(target,this.shift))>6){this.stop('correction-unbounded');return false}
  if(this.votes.length&& (frame.time-this.votes.at(-1).time>1000||norm(minus(target,this.votes.at(-1).target))>.15)){this.votes=[];this.target=copy(this.shift);this.lastGood=-Infinity}
  if(this.votes.length&&frame.time-this.votes.at(-1).time<85)return false
  this.votes.push({target,time:frame.time})
  if(this.votes.length>3)this.votes.shift()
  if(this.votes.length<2){this.reason='checking-second-image';return false}
  this.target=this.votes.reduce((s,v)=>plus(s,mul(v.target,1/this.votes.length)),zero());this.lastGood=now;this.verifiedCaptureTime=frame.time;this.localizedPosition=copy(m.position);this.n++;this.reason='verified-image-link';return true
 }
 step(time,active=true){
  const dt=this.lastAt===null?0:Math.min(.10,Math.max(0,(time-this.lastAt)/1000));this.lastAt=time
  const fresh=active&&time-this.lastGood<1100&&this.anchored
  const delta=zero();let residual=norm(minus(this.target,this.shift))
  if(fresh&&residual>.012){
   // Fast catch-up on metre-scale drift, gentle settling on small residuals.
   const step=Math.min(residual,Math.min(3.2,Math.max(.15,residual*6))*dt)
   const d=mul(minus(this.target,this.shift),step/residual)
   for(let i=0;i<3;i++){this.shift[i]+=d[i];delta[i]=d[i]}
   this.appliedFrames++;if(Math.abs(d[1])>1e-8)this.verticalFrames++
  }
  if(!fresh)this.target=copy(this.shift)
  residual=norm(minus(this.target,this.shift))
  const observation=this.pendingObservation;this.pendingObservation=null
  return {observation,observationId:this.observationId,state:fresh?(residual>.08?'correcting':'verified'):this.anchored?'unverified':'unanchored',reason:this.reason,anchored:this.anchored,epoch:this.epoch,shift:obj(this.shift),delta:obj(delta),target:obj(this.target),residual,age:Number.isFinite(this.lastGood)?Math.round(time-this.lastGood):null,verifiedLinks:this.n,verifiedCaptureTime:this.verifiedCaptureTime,localizedPosition:this.localizedPosition,appliedFrames:this.appliedFrames,verticalFrames:this.verticalFrames,...this.stats}
 }
}
// Use the camera background as actually drawn to the AR canvas, *before*
// Three.js draws virtual geometry. Thus no guessed video crop, FOV or rotation.
// Images remain in memory, are never uploaded, saved or included in diagnostics.
export function localVisual(canvas){
 const correction=new VisualCorrection()
 let worker=null,busy=false,pending=null,plane=null,revision=null,seq=0,stamp=-Infinity,meta=null,ctx=null,buffer=null,closed=false,retry=0,active=false,lastVideoTime=null
 function invalidate(reason){seq++;pending=null;busy=false;meta=null;correction.stop(reason);worker?.terminate();worker=null}
 function disabled(reason){invalidate(reason);correction.anchored=false;correction.seedUntil=-Infinity;correction.epoch=seq}
 function reset(floor,time){
  invalidate('new-floor-reference')
  revision=floor?floor.epoch+':'+floor.revision:null;lastVideoTime=null
  plane=floor?{point:arr(floor.point),normal:arr(floor.point.normal??{x:0,y:1,z:0}),seedPose:floor.referencePose?arr(floor.referencePose):null}:null
  correction.reset(seq,time)
 }
 function ensure(){
  if(worker||closed||performance.now()<retry)return !!worker
  try{
   worker=new Worker(new URL('./local-visual-worker.js?v=6512',import.meta.url),{type:'module'})
   const own=worker
   worker.onmessage=({data})=>{
    if(worker!==own)return
    const p=pending;pending=null;busy=false
    if((active&&!p?.invalid)||(data.kind==='anchored'&&p?.seed))correction.observation(data,p,performance.now())
   }
   worker.onerror=()=>{if(worker===own){disabled('vision-worker-error');retry=performance.now()+3000}}
   return true
  }catch{correction.stop('vision-worker-unavailable');retry=performance.now()+3000;return false}
 }
 function step({time,floor,scanning,status,base,position,q,projection,points,videoTime,repeatFrame=false}){
  const key=floor?.confirmed?floor.epoch+':'+floor.revision:null
  if(key!==revision)reset(key?floor:null,time)
  active=!!plane&&!scanning&&status==='NORMAL'
  if(scanning||status!=='NORMAL'){
   correction.stop(scanning?'scanning':'tracking-lost')
   if(pending)pending.invalid=true
   meta=null
   return correction.step(time,false)
  }
  if(!plane){meta=null;return correction.step(time,false)}
  // Drop rather than queue old images; a busy worker must not block rendering.
  if(busy&&pending&&time-pending.time>1300){disabled('vision-timeout');retry=time+1000}
  const current=plus(arr(base),correction.shift)
  meta={time,videoTime:Number.isFinite(videoTime)?videoTime:null,repeatFrame,epoch:seq,base:arr(base),position:current,offset:copy(correction.shift),q,projection,points,plane,seed:!correction.anchored&&time<=correction.seedUntil&&(!plane.seedPose||norm(minus(current,plane.seedPose))<.20)}
  return correction.step(time,true)
 }
 function capture(){
  if(closed||!meta||meta.repeatFrame||(meta.videoTime!==null&&meta.videoTime===lastVideoTime)||busy||meta.epoch!==seq||meta.time-stamp<175||performance.now()-meta.time>90||canvas.width<100||canvas.height<100)return
  if(!correction.anchored&&!meta.seed)return
  if(!ensure())return
  const k=Math.min(1,480/Math.max(canvas.width,canvas.height)),w=Math.round(canvas.width*k),h=Math.round(canvas.height*k)
  // Configuration/projection changes require a fresh compatible view. Do not
  // use a rotated/cropped raw video frame against a display projection.
  const m={...meta,w,h}
  if(!validFrame(m))return
  try{
   if(!buffer){buffer=document.createElement('canvas');ctx=buffer.getContext('2d',{willReadFrequently:true})}
   if(buffer.width!==w||buffer.height!==h){buffer.width=w;buffer.height=h}
   ctx.drawImage(canvas,0,0,w,h)
   const rgba=ctx.getImageData(0,0,w,h).data,pixels=new Uint8Array(w*h)
   let mean=0,energy=0
   for(let i=0;i<pixels.length;i++){const j=i*4;pixels[i]=(77*rgba[j]+150*rgba[j+1]+29*rgba[j+2])>>8;mean+=pixels[i];if(i%w)energy+=Math.abs(pixels[i]-pixels[i-1])}
   if(mean/pixels.length<8||mean/pixels.length>248||energy/pixels.length<1.6){correction.stop('camera-background-unusable');stamp=meta.time;return}
   // Pixel support is derived using exactly the current display camera.
   // In the initial frame only the user-confirmed patch may seed features.
   const n=plane.normal,p=plane.point,offset=m.offset
   const support=(m.points||[]).flatMap(v=>{
    const world=plus(arr(v),offset),d=minus(world,p)
    if(Math.abs(d.reduce((s,x,i)=>s+x*n[i],0))>.085)return []
    if(m.seed&&norm(d)>1.2)return []
    const xy=projectPixel(world,m.position,m)
    return xy&&xy[0]>=0&&xy[0]<w&&xy[1]>=0&&xy[1]<h?[xy]:[]
   }).slice(0,450)
   const {points,...payload}=m
   stamp=m.time;lastVideoTime=m.videoTime;pending={...payload,supportCount:support.length};busy=true
   worker.postMessage({...payload,support,pixels},[pixels.buffer])
  }catch{disabled('camera-background-read-failed');retry=performance.now()+2000}
 }
 return {step,capture,correction,reset,close(){closed=true;invalidate('closed')},pause(){active=false;meta=null;if(pending)pending.invalid=true;correction.stop('view-paused')}}
}
