// Reject physically implausible poses before they can alter the park anchor.
// A short interruption does not invalidate the world. Only a verified return
// to the same coordinate system can resume position updates.
export const recoveryTimeout=6500
const valid=p=>p&&[p.x,p.y,p.z].every(Number.isFinite)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const planar=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const features=points=>new Map((points??[]).filter(p=>p?.id!=null&&valid(p)).map(p=>[p.id,{x:p.x,y:p.y,z:p.z}]))
// Stationary common landmarks, not a fit to camera motion. Reject shifted,
// scaled or poorly distributed clouds. Missing IDs never imply continuity.
export function sameLandmarks(before,after){
 if(before.size<12)return false
 const pairs=[]
 for(const [id,p] of after){const q=before.get(id);if(q)pairs.push({q,error:dist(p,q)})}
 if(pairs.length<12)return false
 const good=pairs.filter(p=>p.error<=.065)
 if(good.length<12||good.length<pairs.length*.85)return false
 const rms=Math.sqrt(good.reduce((s,p)=>s+p.error*p.error,0)/good.length)
 if(rms>.035)return false
 // Require a two-dimensional distribution, not repeated points along one edge.
 const a=good[0].q,b=good.reduce((p,v)=>dist(a,v.q)>dist(a,p)?v.q:p,a)
 const length=dist(a,b);if(length<.7)return false
 const u=[b.x-a.x,b.y-a.y,b.z-a.z]
 return good.some(({q})=>{
  const v=[q.x-a.x,q.y-a.y,q.z-a.z]
  return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/length>.25
 })
}
export function trackingGuard(allowReserve=true,{verticalMonitor=false}={}){
 let first=null,last=null,lastTime=null,started=null,badSince=null,rejects=[],seenTime=null,reference=new Map(),referenceTime=null
 function resetPause(){started=null;badSince=null;rejects=[];seenTime=null}
 function inspect(time,p,points,visualVerified=false){
  started??=time
  rejects=rejects.filter(v=>time-v.time<10000)
  const interval=seenTime===null?0:Math.min(200,Math.max(0,time-seenTime));seenTime=time
  let why='',distance=last&&valid(p)?dist(last,p):null,continuity=false
  if(!valid(p))why='no-pose'
  else if(last){
   const dt=Math.max(.016,Math.min(.25,(time-lastTime)/1000))
   const max=badSince!==null?.85:Math.max(.32,dt*3.2+.12)
   if((verticalMonitor?planar(last,p):distance)>max){
    // If the player really moved while tracking was interrupted, common
    // fixed 3D landmarks can prove that the local axes have not shifted.
    const elapsed=(time-lastTime)/1000
    const cap=Math.min(4,.5+Math.max(0,elapsed)*1.8)
    continuity=badSince!==null&&distance<=cap&&time-referenceTime<=recoveryTimeout&&sameLandmarks(reference,features(points))
    if(!continuity&&visualVerified){continuity=true}else if(!continuity)why='pose-jump'
   }
   const rise=Math.abs(p.y-first.y),travel=planar(first,p)
   if(!verticalMonitor&&rise>1.3&&rise>travel*.65+.55)why='vertical-drift'
  }
  if(why){
   badSince??=time;rejects.push({time,interval})
   const reserve=allowReserve&&last&&why==='no-pose'&&globalThis.localStorage?.getItem?.('wall8-dg-reserve-602')==='1'
   const fallback=reserve?time-badSince>=15000:last?time-badSince>=recoveryTimeout||rejects.reduce((sum,v)=>sum+v.interval,0)>=recoveryTimeout:time-started>=12000
   return {ok:false,fallback,reason:why,distance,elapsed:time-badSince}
  }
  first??={...p};last={...p};lastTime=time;const recovered=badSince!==null;badSince=null
  // Save only trusted pose frames; sparse clouds retain the last good set.
  if(points?.length>=12&&(referenceTime===null||time-referenceTime>=200||recovered)){
   const f=features(points);if(f.size>=12){reference=f;referenceTime=time}
  }
  return {ok:true,fallback:false,distance,reason:'',recovered,continuity}
 }
 return {inspect,resetPause}
}
