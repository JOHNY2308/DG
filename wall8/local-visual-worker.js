import {features,pairs} from './photo-worker.js?v=6512'
import {validFrame,planePoint,solveVisual,projectPixel} from './local-visual.js?v=6512'
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
// Image matching is performed against the original physical texture and a
// bounded set of connected reference views, never a new unverified XR8 pose.
export function visualMapper(extract=features,match=pairs){
 let plane=null,refs=[],epoch=null,serial=0
 const key=(x,y)=>x+':'+y
 function pointsFor(f,m,position,prior=null){
  // Restrict initial anchors to the actually confirmed patch. New image
  // features are admitted only from a linked, observed continuation of it.
  const supported=m.support||[]
  return f.flatMap(v=>{
   const w=planePoint(v.x,v.y,m,position,plane)
   if(!w)return []
   if(!prior&&dist(w,plane.point)>1.15)return []
   if(prior&&!prior.some(x=>dist(x.world,w)<.50))return []
   // Require real observed floor points near that pixel; not a guessed
   // horizon, wall, table or independent new plane. No expansion by extrapolation.
   if(!supported.some(p=>Math.hypot(p[0]-v.x,p[1]-v.y)<Math.min(m.w,m.h)*.055))return []
   return [{...v,world:w}]
  })
 }
 return m=>{
  if(m.reset){plane=null;refs=[];epoch=m.epoch;return {kind:'reset',epoch}}
  if(!validFrame(m)||!m.pixels||m.pixels.length!==m.w*m.h)return {kind:'invalid-frame',epoch:m.epoch}
  if(epoch!==m.epoch){plane=m.plane;refs=[];epoch=m.epoch;serial=0}
  if(!plane?.point||!plane?.normal)return {kind:'no-plane',epoch}
  // Keep the worker bounded, and avoid features in letterbox margins.
  const f=extract(m.pixels,m.w,m.h).slice(0,240)
  if(!refs.length){
   // First samples only at the moment of confirmed floor, not arbitrarily
   // after the user has left the original area.
   if(!m.seed)return {kind:'no-initial-keyframe',epoch}
   const good=pointsFor(f,m,m.position)
   if(good.length<18)return {kind:'weak-floor-texture',features:good.length,epoch}
   refs.push({id:++serial,features:good,position:m.position,w:m.w,h:m.h,depth:0})
   return {kind:'anchored',features:good.length,refs:refs.length,epoch}
  }
  const candidates=[]
  // Original reference is always preserved. The most recent connected views
  // allow a continuous walk and return without learning raw XR drift.
  for(const a of refs.slice(0,1).concat(refs.slice(1).reverse().slice(0,3))){
   const byPixel=new Map(a.features.map(p=>[key(p.x,p.y),p.world]))
   const pairs=match(a.features,f).map(p=>({world:byPixel.get(key(...p.a)),pixel:p.b})).filter(p=>p.world)
   const v=solveVisual(pairs,m,plane)
   if(v)candidates.push({...v,ref:a})
  }
  candidates.sort((a,b)=>b.n-a.n||a.median-b.median)
  const best=candidates[0]
  if(!best)return {kind:'no-link',features:f.length,refs:refs.length,epoch}
  // Different views agreeing on the position are fine. Conflicting repeated
  // patterns are not evidence of position, even when one has more matches.
  if(candidates.some(v=>dist(v.position,best.position)>.18&&v.n>=best.n*.65))return {kind:'ambiguous-link',refs:refs.length,epoch}
  let added=0
  if(best.ref.depth<6&&best.n>=18&&best.ratio>=.75&&best.median<1.25&&dist(best.position,best.ref.position)>.22&&dist(best.position,refs.at(-1).position)>.16){
   const connected=pointsFor(f,m,best.position,best.inliers)
   if(connected.length>=22){
    // Retain original coordinates for all matched points, not re-estimated
    // coordinates for the same feature. Restrict depth/size of chained maps.
    const exact=new Map(best.inliers.map(p=>[key(...p.pixel),p.world]))
    for(const v of connected)if(exact.has(key(v.x,v.y)))v.world=exact.get(key(v.x,v.y))
    refs.push({id:++serial,features:connected,position:best.position,w:m.w,h:m.h,depth:best.ref.depth+1});if(refs.length>7)refs.splice(1,1);added=connected.length
   }
  }
  return {kind:'localized',position:best.position,n:best.n,ratio:best.ratio,median:best.median,geometry:best.geo,reference:best.ref.id,depth:best.ref.depth,refs:refs.length,added,epoch,time:m.time,correspondences:best.inliers.filter((_,i)=>i%Math.max(1,Math.ceil(best.inliers.length/36))===0).map(v=>({world:v.world,pixel:v.pixel}))}
 }
}
if(typeof self!=='undefined'&&typeof document==='undefined'){
 const run=visualMapper()
 self.onmessage=({data})=>{try{self.postMessage(run(data))}catch(e){self.postMessage({kind:'error',message:String(e),epoch:data.epoch})}}
}
