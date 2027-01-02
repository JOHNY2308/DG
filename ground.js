// Coordinates are metres. This prior is used only when a camera height was specified.
export function withinHeight(drop,h){
 return Number.isFinite(drop)&&drop>=.6&&drop<=2.5&&(!h||Math.abs(drop-h)<=Math.min(.34,h*.24))
}
export function trusted(hit,p,h){
 return !!hit&&withinHeight(p.y-hit.y,h)&&hit.normalY>=.975
}
// Keep XZ and the scene datum untouched. Use recent local plane heights
// when available. Relax toward the configured carrying height if evidence expires.
export function heightFilter(h){
 let samples=[],last=-Infinity,t=null,current=h
 return (time,measurement)=>{
  const dt=t===null?0:Math.min(.15,Math.max(0,(time-t)/1000));t=time
  if(time-last>550)samples=[]
  if(withinHeight(measurement,h)&&time-last>=90){
   last=time;samples.push(measurement);if(samples.length>5)samples.shift()
  }
  const sorted=samples.slice().sort((a,b)=>a-b)
  const reliable=sorted.length>=3&&sorted.at(-1)-sorted[0]<.10
  const target=reliable?sorted[Math.floor(sorted.length/2)]:h
  current+=(target-current)*(1-Math.exp(-dt/(reliable ? .32 : 1.5)))
  return {value:current,source:reliable?'plane':'reference'}
 }
}

// A surface observation is evidence about the floor, never a camera pose.
export function inspectGround(viewer,level,estimate){
 const measured=viewer.y-level
 const conflict=estimate?.source==='plane'&&Math.abs(measured-estimate.value)>.4
 return {measured,conflict,invalid:!Number.isFinite(measured)||measured<.1||measured>2.8}
}
export function reanchorFloor(level,viewer,expected,changed){
 if(changed&&expected&&inspectGround(viewer,level).invalid)return viewer.y-expected
 return level
}
