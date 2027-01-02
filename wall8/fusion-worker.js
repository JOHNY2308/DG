import {features,pairs,fit} from './photo-worker.js?v=6512'
export function matcher(){
 const refs=[]
 let serial=0
 return m=>{
  const {w,h,pixels,pose}=m
  const f=features(pixels,w,h)
  if(f.length<45)return {kind:'weak',features:f.length}
  const candidates=[]
  for(const a of refs){
   if(a.w!==w||a.h!==h||a.pose.source!==pose.source)continue
   const distance=Math.hypot(...pose.p.map((x,i)=>x-a.pose.p[i]))
   if(distance>2.5)continue
   const matches=pairs(a.features,f)
   if(matches.length<14)continue
   const model=fit(matches)
   if(!model)continue
   const {inliers,scale,c,s,tx,ty,rotation}=model
   const cells=new Set(inliers.map(({a:[x,y]})=>Math.floor(4*x/w)+4*Math.floor(4*y/h))).size
   const center=Math.hypot((c-1)*w/2-s*h/2+tx,s*w/2+(c-1)*h/2+ty)/Math.min(w,h)
   const errors=inliers.map(({a:[x,y],b:[u,v]})=>Math.hypot(c*x-s*y+tx-u,s*x+c*y+ty-v)).sort((a,b)=>a-b)
   candidates.push({id:a.id,reference:a.pose,n:inliers.length,ratio:inliers.length/matches.length,cells,center,scale,rotation,distance,median:errors[Math.floor(errors.length/2)]})
  }
  candidates.sort((a,b)=>b.n-a.n)
  const best=candidates[0]
  if(best?.n>=14)return {...best,kind:'match',second:candidates[1]?.n||0}
  const prev=refs.at(-1)
  if(prev&&pose.time-prev.pose.time<1300)return {kind:'wait'}
  if(prev&&Math.abs((pose.yaw-prev.pose.yaw+540)%360-180)<18&&Math.hypot(...pose.p.map((x,i)=>x-prev.pose.p[i]))<.65)return {kind:'wait'}
  refs.push({id:++serial,w,h,features:f,pose})
  if(refs.length>10)refs.splice(1,1)
  return {kind:'anchor',id:serial,count:refs.length,features:f.length}
 }
}
if(typeof self!=='undefined'){
 let run=matcher()
 self.onmessage=({data})=>{if(data.reset){run=matcher();return}try{self.postMessage(run(data))}catch(e){self.postMessage({kind:'error',message:e.message})}}
}
