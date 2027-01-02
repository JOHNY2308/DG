import {features,matchMap} from './photo-worker.js?v=6512'
export function replay(photos,progress=()=>{}){
 const refs=[],results=[]
 for(const [i,p] of photos.entries()){
  const pose={...p.pose,photoId:p.id},frame={w:p.w,h:p.h,pixels:p.pixels,pose}
  const pool=refs.filter(a=>a.w===p.w&&a.h===p.h)
  if(pool.length){
   const start=performance.now(),best=matchMap(pool,frame)
   const {reference,current,n,matches,accepted,rotation3d,model}=best
   const dt=performance.now()-start
   results.push({a:reference.photoId,b:current.photoId,n,matches,accepted,model,vision:rotation3d,rawYaw:best.yawResidual,rawDistance:best.positionResidual,processingMs:dt,applied:false})
  }
  refs.push({...frame,features:features(p.pixels,p.w,p.h)})
  progress(i+1,photos.length)
 }
 return results
}
if(typeof self!=='undefined')self.onmessage=({data})=>{
 try{self.postMessage({results:replay(data,(step,count)=>self.postMessage({step,count}))})}
 catch(e){self.postMessage({error:e.message})}
}
