import {turnAssist} from './turn.js?v=6512'
const wrap=a=>(a+540)%360-180
export function gate(){
 let votes=[]
 return (m,p)=>{
  const reject=reason=>{votes=[];return {reason}}
  if(m.kind!=='match')return reject(m.kind)
  const a=m.reference
  if(!a||![m.n,m.second,m.ratio,m.cells,m.median,m.distance,m.center,m.scale,m.rotation,...[a,p].flatMap(v=>[v.time,v.travel,v.yaw,v.applied,v.predict,v.pitch])].every(Number.isFinite))return reject("invalid")
  if(p.time-a.time<3500||Math.abs(p.travel-a.travel)<45)return reject('no-return')
  if(m.n<24||m.n<m.second*1.35||m.ratio<.65||m.cells<6||m.median>1.8)return reject('weak-geometry')
  // Only accept a near repeat of the original line of sight. No uncalibrated focal length assumption.
  if(m.distance>.65||m.center>.026||Math.abs(m.scale-1)>.055||Math.abs(m.rotation)>4||Math.abs(p.pitch-a.pitch)>4)return reject('different-view')
  const delta=wrap(a.yaw+a.applied-p.yaw-p.applied)
  if(Math.abs(delta)<3)return reject('aligned')
  const gyro=wrap(p.predict-a.predict+a.applied-p.applied)
  if(!p.imu||!a.imu||p.epoch!==a.epoch||Math.abs(gyro-delta)>Math.max(3,Math.abs(delta)*.23)||Math.abs(gyro)<2)return reject('gyro-disagrees')
  if(Math.abs(delta)>90)return reject('too-large')
  if(votes.some(v=>v.id!==m.id||Math.abs(v.delta-delta)>2||p.time-v.t>3000))votes=[]
  votes.push({id:m.id,delta,t:p.time})
  if(votes.length<3)return {reason:'checking',count:votes.length,delta}
  const sorted=votes.map(x=>x.delta).sort((a,b)=>a-b);votes=[]
  return {reason:'verified',delta:sorted[1]}
 }
}
// Integrate only rotated increments. Changing heading does not teleport the viewer.
export function headingFrame(){
 let angle=0,target=0,old=null,last=0,appliedDelta=0
 return {
  set(degrees){if(Number.isFinite(degrees))target=degrees},
  get angle(){return angle},get target(){return target},
  get appliedDelta(){return appliedDelta},
  update(p,time){
   const cap=Math.min(60,Math.max(0,time-last))*.024;last=time
   appliedDelta=Math.max(-cap,Math.min(cap,target-angle));angle+=appliedDelta
   const r=angle*Math.PI/180,C=Math.cos(r),S=Math.sin(r)
   const x=old?old.x+C*(p.x-old.p.x)-S*(p.z-old.p.z):p.x
   const z=old?old.z+S*(p.x-old.p.x)+C*(p.z-old.p.z):p.z
   old={x,z,p:{...p},C,S}
  },
  point(p){
   if(!old)return p
   const {C,S,x,z}=old,dx=p.x-old.p.x,dz=p.z-old.p.z
   return {...p,x:x+C*dx-S*dz,z:z+S*dx+C*dz}
  }
 }
}
export function startFusion(session,record,ui){
 const imu=turnAssist(),frame=session.headingFrame
 let worker,busy=false,closed=false,stamp=-Infinity,timeout,current,vote=gate(),latest,travel=0,prev,epoch=0,accepted=0,paused=false,history=[],lastImu=-Infinity,steady=0,usable=false,proposals=0,appliedFrames=0,lastDecision=null,lastDecisionAt=-Infinity,decision='initializing'
 const status=s=>{if(ui)ui.textContent=s}
 function why(reason,extra={},time=performance.now()){
  decision=reason;if((reason!==lastDecision&&time-lastDecisionAt>=350)||time-lastDecisionAt>=2000||['verified-yaw-target','rejected-frame-quality-or-time','camera-frame-unavailable'].includes(reason)&&reason!==lastDecision){record('fusion-decision',{reason,...extra,applied:frame.angle,target:frame.target,proposals,appliedFrames});lastDecision=reason;lastDecisionAt=time}
 }
 function sampleLog(raw,time,extra={}){if(raw)raw.fusion={...extra,time,applied:frame.angle,target:frame.target,appliedDelta:frame.appliedDelta||0,accepted,proposals,appliedFrames,decision}}
 function halt(reason){
  if(closed)return
  closed=true;clearTimeout(timeout);worker?.terminate();session.cancelPhoto();record('fusion-stop',{reason})
  status('XR8 · '+reason)
 }
 function reset(){worker?.postMessage({reset:true});epoch++;vote=gate();imu.reset();prev=null;steady=0;current=null;accepted=0}
 function toggle(){
  paused=!paused;reset()
  if(paused){frame.set(0);status('Fusion на паузе · вернуть');record('fusion-off',{})}
  else status('Fusion · ищу ориентиры')
 }
 if(ui){ui.hidden=false;ui.onclick=toggle}
 session.addEventListener('end',()=>{halt('завершено');if(ui){ui.hidden=true;ui.onclick=null}},{once:true})
 session.addEventListener('visibilitychange',reset)
 try{worker=new Worker(new URL('./fusion-worker.js?v=6512',import.meta.url),{type:'module'})}catch{halt('нет Worker');return}
 worker.onerror=()=>halt('ошибка анализа')
 worker.onmessage=({data:m})=>{
  busy=false;clearTimeout(timeout)
  if(closed||paused||!usable||!current||current.epoch!==epoch){why('stale-worker-or-floor');return}
  if(m.kind==='error'){halt('ошибка анализа');return}
  if(performance.now()-current.time>1300||!latest||Math.abs(wrap(latest.yaw-current.yaw))>3||!steady){vote=gate();why('stale-view');return}
  const v=vote(m,current)
  record('fusion-observation',{match:m,pose:current,decision:v});why(v.reason)
  if(v.reason==='verified'&&Math.abs(frame.target-frame.angle)<.05){
   if(Math.abs(v.delta)>12){
    const proposal=current,at=performance.now()
    status('Применить '+Math.round(v.delta)+'°?')
    if(ui)ui.onclick=()=>{
     ui.onclick=toggle
     if(!usable||epoch!==proposal.epoch||performance.now()-at>4500||!latest||Math.abs(wrap(latest.yaw-proposal.yaw))>4){status('Fusion · проверьте снова');return}
     apply(v.delta)
    }
    stamp=at+4000
   }else apply(v.delta)
  }else if(v.reason==='checking')status('Проверка '+v.count+'/3')
  else if(m.kind==='anchor')status('Fusion · ориентиров '+m.count)
  else if(v.reason==='aligned')status('Fusion · совпало')
  else if(m.kind==='match')status('Fusion · без сдвига')
 }
 function apply(delta){
  if(!usable||paused||closed){why('application-not-authorized-by-current-floor');return}
  const next=frame.angle+delta
  if(Math.abs(next)>100){status('Fusion · предел');return}
  stamp=performance.now()+5000;history.push(frame.angle);frame.set(next);accepted++;proposals++
  record('fusion-yaw-proposed',{delta,target:next,accepted:true});why('verified-yaw-target');status('Поворот '+Math.round(delta)+'° · отменить')
  if(ui)ui.onclick=()=>{frame.set(history.pop()??0);record('fusion-undo',{target:frame.target});paused=true;reset();ui.onclick=toggle;status('Пауза · вернуть Fusion')}
 }
 return {
  sample(m){if(!closed&&!paused&&m?.gyro&&m.gravityIncluded){if(m.time-lastImu>250&&prev)reset();lastImu=m.time;imu.sample(m)}},
  reset,
  tick(raw,time,canUse,notReadyReason='pose-or-anchor-not-ready'){
   usable=!!canUse&&!!raw?.rotation
   const moved=Math.abs(frame.appliedDelta||0)>1e-8
   if(moved&&!paused&&!closed&&usable)appliedFrames++
   if(closed||paused){why(closed?'stopped':'paused-user-control',{},time);sampleLog(raw,time,{manualUndo:paused&&moved});return}
   if(!usable){if(prev)reset();frame.set(frame.angle);why(notReadyReason,{},time);sampleLog(raw,time);return}
   const {x,y,z,w}=raw.rotation
   const yaw=Math.atan2(-2*(x*z+w*y),1-2*(x*x+y*y))*180/Math.PI
   const pitch=Math.asin(Math.max(-1,Math.min(1,2*(w*x-y*z))))*180/Math.PI
   const u=imu.update(raw.position,raw.rotation,time)
   const change=prev?Math.abs(wrap(yaw-prev.yaw)):0
   travel+=change
   const quiet=prev&&time-prev.time<200&&change<.025*(time-prev.time)&&Math.abs(pitch-prev.pitch)<2
   steady=quiet?steady||time:0
   latest=prev={time,yaw,pitch,epoch,travel,predict:u.angle,applied:frame.angle,imu:time-lastImu<180}
   const waiting=!steady||time-steady<140?'not-steady':busy?'worker-busy':time-stamp<680?'capture-throttle':Math.abs(pitch)>65?'pitch-too-steep':Math.abs(frame.angle-frame.target)>.1?'applying-yaw':null
   if(waiting){why(waiting,{},time);sampleLog(raw,time,latest);return}
   why('requesting-frame',{},time);sampleLog(raw,time,latest)
   stamp=time;busy=true;const e=epoch
   if(ui)ui.onclick=toggle
   timeout=setTimeout(()=>halt('нет кадров'),4500)
   if(!session.photoCapture(f=>{
    if(closed)return
    if(f.error){halt('нет изображения');return}
    const p=f.rawPose
    if(e!==epoch||paused||!p||!steady||f.quality.sharpness<12||f.quality.clipped>.55||Math.abs(wrap(latest.yaw-p.yaw))>2||Math.abs(f.readAt-f.frameTime)>160){
     busy=false;clearTimeout(timeout);vote=gate();why('rejected-frame-quality-or-time',{sharpness:f.quality?.sharpness,clipped:f.quality?.clipped,delay:f.readAt-f.frameTime});return
    }
    current={...latest,p:p.p,yaw:p.yaw,time:f.frameTime,source:f.source,clock:f.clock}
    worker.postMessage({w:f.w,h:f.h,pixels:f.pixels,pose:current},[f.pixels.buffer])
   })){busy=false;clearTimeout(timeout);why('camera-frame-unavailable')}
  }
 }
}
