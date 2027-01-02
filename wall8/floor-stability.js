// A floor reference belongs to one XR world, not to the current camera height.
// XR8 positions and cloud points are not independent ground truth. Only a user-confirmed
// patch with repeated, common, spatially distributed landmark IDs is eligible for a small
// optional frame translation. Never integrate IMU into absolute height.
const finite=p=>p&&[p.x,p.y,p.z].every(Number.isFinite)
const copy=p=>finite(p)?{x:p.x,y:p.y,z:p.z}:null
const median=a=>{const b=[...a].sort((x,y)=>x-y);return b[Math.floor(b.length/2)]}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const FLOOR_STABILITY_VERSION=2
export function verticalIMU(m,time){
 if(!m||!Number.isFinite(m.time)||Math.abs(time-m.time)>200||!Array.isArray(m.accel)||!Array.isArray(m.gravityIncluded)||m.accel.length!==3||m.gravityIncluded.length!==3)return null
 const g=m.gravityIncluded.map((v,i)=>v-m.accel[i]),n=Math.hypot(...g)
 if(![...g,...m.accel].every(Number.isFinite)||n<6||n>14)return null
 return {acceleration:m.accel.reduce((s,v,i)=>s+v*g[i]/n,0),gravity:n,ageMs:Math.round(time-m.time)}
}
export function floorReference(point,points,correction=0){
 const ref=new Map()
 if(!finite(point))return ref
 for(const p of points||[]){
  if(p?.id==null||!finite(p)||typeof p.id==='object')continue
  const y=p.y+correction
  if(Math.abs(y-point.y)<=.075&&Math.hypot(p.x-point.x,p.z-point.z)<=.95)ref.set(p.id,{x:p.x,y,z:p.z})
  if(ref.size>=120)break
 }
 return ref
}
export function commonFloorShift(ref,points){
 if(ref.size<10)return {reason:'reference-sparse',count:ref.size}
 const pairs=[],seen=new Set()
 for(const p of points||[]){
  const q=ref.get(p?.id)
  if(q&&!seen.has(p.id)&&finite(p)){seen.add(p.id);pairs.push({q,dy:p.y-q.y,horizontal:Math.hypot(p.x-q.x,p.z-q.z)})}
 }
 if(pairs.length<10)return {reason:'few-common-floor-points',count:pairs.length}
 const center=median(pairs.map(p=>p.dy)),good=pairs.filter(p=>p.horizontal<.045&&Math.abs(p.dy-center)<.035)
 if(good.length<10||good.length<pairs.length*.8)return {reason:'floor-geometry-changed',count:good.length,matched:pairs.length}
 const minX=Math.min(...good.map(p=>p.q.x)),maxX=Math.max(...good.map(p=>p.q.x)),minZ=Math.min(...good.map(p=>p.q.z)),maxZ=Math.max(...good.map(p=>p.q.z))
 if(maxX-minX<.25||maxZ-minZ<.25)return {reason:'floor-points-narrow',count:good.length}
 const mx=good.reduce((s,p)=>s+p.q.x,0)/good.length,mz=good.reduce((s,p)=>s+p.q.z,0)/good.length
 const cov=good.reduce((a,p)=>{const x=p.q.x-mx,z=p.q.z-mz;return [a[0]+x*x,a[1]+z*z,a[2]+x*z]},[0,0,0]).map(v=>v/good.length)
 if(cov[0]*cov[1]-cov[2]**2<.00006)return {reason:'floor-points-collinear',count:good.length}
 const dy=median(good.map(p=>p.dy)),mad=median(good.map(p=>Math.abs(p.dy-dy)))
 if(mad>.018)return {reason:'floor-residual-high',count:good.length,mad}
 return {reason:'common-floor-shift',count:good.length,matched:pairs.length,dy,mad}
}
export class FloorStability{
 constructor({compensate=false,visualMode=false,observeOnly=false}={}){this.compensate=compensate;this.visualMode=visualMode;this.observeOnly=observeOnly;this.resetWorld()}
 resetWorld(){
  this.plane=null;this.reference=new Map();this.scanning=false;this.uncertain=false;this.alertReason=null;this.uncertainAt=-Infinity;this.applied=0;this.target=0;this.last=null;this.lastPoints=[];this.lastAt=null;this.lastCheck=-Infinity;this.verifiedAt=-Infinity;this.votes=[];this.evidence=null;this.epoch=(this.epoch||0)+1;this.planeRevision=0;this.appliedFrames=0
 }
 beginScan(){this.scanning=true;this.target=this.applied;this.votes=[];this.evidence=null;this.verifiedAt=-Infinity}
 cancelScan(){this.scanning=false;this.target=this.applied;this.votes=[];this.verifiedAt=-Infinity;this.last=null}
 confirm(point,time,method='plane'){
  if(!finite(point)||!Number.isFinite(time))return false
  this.plane={point:{...copy(point),normalY:Number.isFinite(point.normalY)?point.normalY:1,normal:finite(point.normal)?copy(point.normal):{x:0,y:1,z:0}},confirmed:true,method,time,referencePose:copy(this.last),epoch:this.epoch,revision:++this.planeRevision}
  this.reference=floorReference(point,this.lastPoints,this.applied);this.scanning=false;this.uncertain=false;this.alertReason=null;this.last=null;this.target=this.applied;this.votes=[];this.evidence=null;this.lastCheck=-Infinity;this.verifiedAt=-Infinity;return true
 }
 estimate(y,time,method='estimate'){
  if(!Number.isFinite(y))return false
  this.plane={point:{x:null,y,z:null,normalY:1},confirmed:false,method,time,epoch:this.epoch,revision:++this.planeRevision};this.reference=new Map();this.scanning=false;this.uncertain=false;this.alertReason=null;this.last=null;this.target=this.applied;this.votes=[];this.evidence=null;this.verifiedAt=-Infinity;return true
 }
 markUncertain(reason){if(!this.uncertain){this.alertReason=reason;this.uncertainAt=this.lastAt??-Infinity;}this.uncertain=true;this.target=this.applied;this.votes=[];this.verifiedAt=-Infinity}
 step({time,raw,pose,points=[],status,imu,engineCorrection=0,visual=null}={}){
  const dt=this.lastAt===null?0:clamp((time-this.lastAt)/1000,0,.1);this.lastAt=time
  let decision='waiting-pose',delta=0,stepY=null
  const imuInfo=verticalIMU(imu,time),good=finite(pose)&&status==='NORMAL'
  // An independently reobserved physical patch may recover a lost scene.
  if(this.visualMode&&good&&visual?.state==='verified'&&visual.verifiedLinks>=2&&visual.verifiedCaptureTime>this.uncertainAt&&time-visual.verifiedCaptureTime<500&&visual.localizedPosition&&Math.hypot(pose.x-visual.localizedPosition[0],pose.y-visual.localizedPosition[1],pose.z-visual.localizedPosition[2])<.20&&this.uncertain&&!this.scanning){this.uncertain=false;this.alertReason=null;this.last=null}
  if(good){
   this.lastPoints=points
   if(this.last){
    const elapsed=(time-this.last.time)/1000;stepY=pose.y-this.last.y
    // Only detect discontinuities, not height limits. A normal smooth raise or a hill
    // is preserved, however high the phone is. With an unobserved gap, do not claim drift.
    if(!this.scanning&&elapsed>0&&elapsed<=.55&&Math.abs(stepY)>Math.max(.28,3.5*elapsed+.10))this.markUncertain('vertical-pose-discontinuity')
    if(!this.scanning&&elapsed>.55&&this.plane?.confirmed&&Math.abs(stepY)>.45)this.markUncertain('vertical-gap-confirm-floor')
   }
   this.last={...copy(pose),time}
   if(this.scanning)decision='explicit-floor-scan'
   else if(this.uncertain)decision=this.alertReason||'floor-low-confidence'
   else if(!this.plane?.confirmed)decision='floor-unconfirmed'
   else{
    decision=this.evidence?.reason||'watching-confirmed-floor'
    if(time-this.lastCheck>=250){
     this.lastCheck=time
     const evidence=commonFloorShift(this.reference,points);this.evidence=evidence
     if(!this.observeOnly&&!this.visualMode&&evidence.reason==='common-floor-shift'&&engineCorrection<=.001){
      const target=-evidence.dy,residual=target-this.applied
      if(Math.abs(residual)<.025){this.votes=[];this.target=this.applied;decision='floor-aligned'}
      else{
       const consistent=this.votes.length&&Math.abs(this.votes.at(-1).target-target)<.025&&time-this.votes.at(-1).time<=500
       if(!consistent)this.votes=[]
       this.votes.push({target,time});if(this.votes.length>4)this.votes.shift()
       decision='checking-common-floor'
       if(this.votes.length>=3&&time-this.votes[0].time>=500){
        if(Math.abs(residual)>.20||Math.abs(target)>.5){this.markUncertain('floor-reference-shift-large');decision=this.alertReason}
        else if(Math.abs(residual)>=.045){
         if(this.compensate){this.target=target;this.verifiedAt=time;decision='verified-floor-translation'}
         else{this.markUncertain('classic-floor-shift-confirm-manually');decision=this.alertReason}
        }
       }
      }
     }else{this.votes=[];this.target=this.applied;decision=engineCorrection>.001?'engine-correction-already-active':evidence.reason}
    }
    if(!this.observeOnly&&!this.visualMode&&!this.uncertain&&this.compensate&&time-this.verifiedAt<=800){
     const before=this.applied;this.applied+=clamp(this.target-this.applied,-.045*dt,.045*dt);delta=this.applied-before;if(Math.abs(delta)>1e-8){this.appliedFrames++;decision='applying-verified-floor-translation'}
    }else this.target=this.applied
   }
  }else if(!this.scanning){this.target=this.applied;this.votes=[];this.verifiedAt=-Infinity}
  if(this.visualMode&&good&&this.plane?.confirmed&&!this.scanning&&!this.uncertain)decision=visual?.reason||'visual-reference-unavailable'
  const floor=this.plane?{...this.plane,point:{...this.plane.point}}:null,corrected=good?{...copy(pose),y:pose.y+this.applied}:null
  const normal=floor?.point.normal,localHeight=corrected&&floor?.confirmed&&normal?.y>.9&&Math.hypot(corrected.x-floor.point.x,corrected.z-floor.point.z)<=1.5?corrected.y-floor.point.y+(normal.x*(corrected.x-floor.point.x)+normal.z*(corrected.z-floor.point.z))/normal.y:null
  return {version:FLOOR_STABILITY_VERSION,localHeight,confidence:!good?'tracking-lost':this.scanning?'scanning':this.uncertain?'uncertain':floor?.confirmed?(this.visualMode?(visual?.state==='verified'?'confirmed':visual?.state==='correcting'?'correcting':'unverified'):'confirmed'):'estimated',reason:decision,confirmed:!!floor?.confirmed,needsRebind:this.uncertain&&!this.scanning,floor,raw:copy(raw),base:copy(pose),corrected,height:corrected&&floor?corrected.y-floor.point.y:null,stepY,imu:imuInfo,referencePoints:this.reference.size,referenceVerified:this.visualMode?visual?.state==='verified':this.evidence?.reason==='common-floor-shift'&&time-this.lastCheck<=350&&Math.abs((this.evidence?.dy||0)+this.applied)<.045,evidence:this.evidence,applied:this.visualMode?(visual?.shift?.y||0):this.applied,target:this.visualMode?(visual?.target?.y||0):this.target,appliedDelta:this.visualMode?(visual?.delta?.y||0):delta,appliedFrames:this.visualMode?(visual?.verticalFrames||0):this.appliedFrames,visual,visualShift:visual?.shift??null}
 }
}
// All values remain distinct. An explicit rebind changes only the floor datum;
// it must not reset saved scope offsets, the world X/Z anchor, or heading.
export function rebindFloor(point,playerElevation,prior){
 if(!finite(point)||!Number.isFinite(playerElevation))return null
 return {floor:point.y,datum:point.y-playerElevation,trim:Number.isFinite(prior?.trim)?prior.trim:0,origin:prior?.origin??null,offset:prior?.offset??null,visual:prior?.visual??null}
}
