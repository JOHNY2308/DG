// Common world-pose contract. Poses are camera-to-world, meters, right-handed.
const finite=(o,keys)=>o&&keys.every(k=>Number.isFinite(o[k]))
export function cameraPose(transform){
 const p=transform?.position,q=transform?.orientation
 if(!finite(p,['x','y','z'])||!finite(q,['x','y','z','w']))return null
 const len=Math.hypot(q.x,q.y,q.z,q.w)
 if(len<.9||len>1.1)return null
 return {p:[p.x,p.y,p.z],q:[q.x/len,q.y/len,q.z/len,q.w/len]}
}
export function cameraOptics(matrix){
 if(matrix?.length!==16||!Array.from(matrix).every(Number.isFinite)||matrix[0]<=0||matrix[5]<=0)return null
 const fov=(f,o)=>(Math.atan((1+o)/f)+Math.atan((1-o)/f))*180/Math.PI
 return {fovX:fov(matrix[0],matrix[8]),fovY:fov(matrix[5],matrix[9]),offset:[matrix[8],matrix[9]]}
}
export const gap=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]):null
export const planar=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[2]-b[2]):null
export function angle(a,b){
 return a&&b?2*Math.acos(Math.min(1,Math.abs(a.reduce((s,x,i)=>s+x*b[i],0))))*180/Math.PI:null
}
export function comparisonSample(pose,frame,canvas,imu,now){
 const accepted=cameraPose(pose?.transform)
 const raw=frame?.rawTracking
 // XR8's raw quaternion is from the exact same observation as its raw position.
 // WebXR exposes an estimated viewer pose, not raw sensors or feature points.
 const source=raw?cameraPose({position:raw.position,orientation:raw.rotation}):accepted
 const view=pose?.views?.[0]
 const matrix=view?.projectionMatrix
 return {source,accepted,optics:cameraOptics(matrix),matrix:matrix?.length===16?Array.from(matrix):null,
  buffer:canvas?[canvas.width,canvas.height]:null,screen:[globalThis.innerWidth,globalThis.innerHeight],
  estimated:typeof pose?.emulatedPosition==='boolean'?pose.emulatedPosition:null,
  motionHz:imu&&now-imu.time<500&&Number.isFinite(imu.hz)?imu.hz:null,gyro:imu&&now-imu.time<500?!!imu.gyro:false,accel:imu&&now-imu.time<500?!!(imu.accel||imu.gravityIncluded):false}
}
export function steadyCapture(){
 let window=[]
 return (time,sample)=>{
  if(!sample?.accepted){window=[];return false}
  window.push({time,p:sample.accepted.p,q:sample.accepted.q})
  window=window.filter(v=>time-v.time<=420)
  const first=window[0],last=window.at(-1)
  return last.time-first.time>=280&&window.length>=4&&window.every(v=>gap(first.p,v.p)<.035&&angle(first.q,v.q)<4)
 }
}
export function measureRun(points,expected=2){
 if(points.length!==3||points.some(s=>!s.accepted))return null
 const [a,b,c]=points
 const metric=key=>{
  const [p,q,r]=points.map(s=>s[key]?.p)
  return p&&q&&r?{out:planar(p,q),back:planar(q,r),closure:planar(p,r),height:r[1]-p[1],rotation:angle(points[0][key].q,points[2][key].q)}:null
 }
 const rates=points.map(s=>s.motionHz).filter(Number.isFinite)
 return {expected,source:metric('source'),accepted:metric('accepted'),optics:a.optics,buffer:a.buffer,motionHz:rates.length?rates.reduce((a,b)=>a+b)/rates.length:null,gyro:points.filter(s=>s.gyro).length,accel:points.filter(s=>s.accel).length}
}
export function findRun(log){
 const rows=Array.isArray(log?.rows)?log.rows:[]
 const result=rows.filter(r=>r.event==='engine-compare-complete'&&r.result?.accepted).at(-1)
 return result?{...result.result,engine:result.engine,version:log.version}:null
}
