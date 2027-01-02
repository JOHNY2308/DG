// Fixed, user-confirmed floor coordinates + independent image measurements.
// XR8 quaternion and calibrated DISPLAY projection are used for rays; XR8
// translation/worldPoints are not used to solve the camera position after anchoring.
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),norm=a=>Math.hypot(...a),unit=a=>mul(a,1/norm(a)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const arr=p=>Array.isArray(p)?p:[p.x,p.y,p.z]
export const obj=p=>({x:p[0],y:p[1],z:p[2]})
const valid3=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
const med=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)]
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(a,b))))*180/Math.PI
export function rotate(v,q){const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)))}
export function cameraRay(x,y,m){const {w,h,projection:p,q}=m;return unit(rotate([(2*(x+.5)/w-1+p[8])/p[0],(1-2*(y+.5)/h+p[9])/p[5],-1],q))}
export function projectPixel(point,position,m){
 const q=m.q,v=rotate(sub(point,position),[-q[0],-q[1],-q[2],q[3]]),d=-v[2],p=m.projection
 if(d<=.03)return null
 return [(v[0]*p[0]/d-p[8]+1)*m.w/2-.5,(1-v[1]*p[5]/d+p[9])*m.h/2-.5]
}
export function planePoint(x,y,m,position,plane){
 const ray=cameraRay(x,y,m),n=plane.normal,den=dot(ray,n)
 if(den>-.20)return null
 const t=dot(sub(plane.point,position),n)/den
 return t>.25&&t<7?add(position,mul(ray,t)):null
}
export function validFrame(m){
 const p=m.projection,q=m.q
 return m.w>=150&&m.h>=150&&m.w<=640&&m.h<=640&&valid3(m.position)&&p?.length===16&&p.every(Number.isFinite)&&p[0]>.3&&p[5]>.3&&Math.abs(p[11]+1)<.01&&q?.length===4&&q.every(Number.isFinite)&&Math.abs(norm(q)-1)<.02
}
function solve3(A,b){
 A=A.map((r,i)=>[...r,b[i]])
 for(let k=0;k<3;k++){
  let j=k;for(let i=k+1;i<3;i++)if(Math.abs(A[i][k])>Math.abs(A[j][k]))j=i
  ;[A[k],A[j]]=[A[j],A[k]]
  if(Math.abs(A[k][k])<1e-8)return null
  A[k]=mul(A[k],1/A[k][k])
  for(let i=0;i<3;i++)if(i!==k)A[i]=sub(A[i],mul(A[k],A[i][k]))
 }
 return A.map(r=>r[3])
}
// Intersect observed bearing rays. A true movement of the phone changes these
// bearings and yields the new real relative position instead of freezing height.
function least(matches){
 const A=Array.from({length:3},()=>[0,0,0]),b=[0,0,0]
 for(const {world,ray:r} of matches)for(let i=0;i<3;i++)for(let j=0;j<3;j++){const v=+(i===j)-r[i]*r[j];A[i][j]+=v;b[i]+=v*world[j]}
 return solve3(A,b)
}
function residual(m,c,frame){
 const p=projectPixel(m.world,c,frame)
 return p?Math.hypot(p[0]-m.pixel[0],p[1]-m.pixel[1]):Infinity
}
function geometry(m,frame){
 const x=m.map(v=>v.pixel[0]),y=m.map(v=>v.pixel[1])
 const a=Math.max(...x)-Math.min(...x),b=Math.max(...y)-Math.min(...y)
 const cx=x.reduce((s,v)=>s+v,0)/x.length,cy=y.reduce((s,v)=>s+v,0)/y.length
 const xx=x.reduce((s,v)=>s+(v-cx)**2,0)/x.length,yy=y.reduce((s,v)=>s+(v-cy)**2,0)/y.length,xy=x.reduce((s,v,i)=>s+(v-cx)*(y[i]-cy),0)/x.length
 return {width:a,height:b,cells:new Set(m.map(v=>Math.floor(6*v.pixel[0]/frame.w)+6*Math.floor(6*v.pixel[1]/frame.h))).size,minor:Math.sqrt(Math.max(0,(xx+yy-Math.hypot(xx-yy,2*xy))/2))}
}
export function solveVisual(matches,frame,plane){
 if(!validFrame(frame)||matches.length<12)return null
 const r=matches.filter(m=>valid3(m.world)&&m.pixel?.every(Number.isFinite)).map(m=>({...m,ray:cameraRay(...m.pixel,frame)}))
 if(r.length<12)return null
 let best=null,seed=8237;const pick=()=>r[(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%r.length]
 for(let i=0;i<96;i++){
  const a=pick(),b=pick(),c=pick()
  if(a===b||b===c||a===c||angle(a.ray,b.ray)<5||norm(sub(a.world,b.world))<.2)continue
  const p=least([a,b,c]);if(!valid3(p)||dot(sub(p,plane.point),plane.normal)<.15)continue
  const inliers=r.filter(m=>residual(m,p,frame)<3.0)
  if(!best||inliers.length>best.length)best=inliers
 }
 if(!best||best.length<12||best.length<r.length*.65)return null
 const c=least(best);if(!valid3(c))return null
 const inliers=r.filter(m=>residual(m,c,frame)<2.8),geo=geometry(inliers,frame),errors=inliers.map(m=>residual(m,c,frame))
 const position=least(inliers)
 if(!valid3(position)||inliers.length<12||inliers.length<r.length*.65||geo.width<frame.w*.10||geo.height<frame.h*.10||geo.minor<Math.min(frame.w,frame.h)*.025||geo.cells<4||med(errors)>1.65||dot(sub(position,plane.point),plane.normal)<.15)return null
 // Hold out alternate observations: avoid a false pose supported only by a small cluster.
 const held=least(inliers.filter((_,i)=>i%2===0))
 if(!valid3(held)||norm(sub(held,position))>.065||med(inliers.filter((_,i)=>i%2).map(m=>residual(m,held,frame)))>2.2)return null
 return {position,n:inliers.length,ratio:inliers.length/r.length,median:med(errors),geo,inliers}
}
