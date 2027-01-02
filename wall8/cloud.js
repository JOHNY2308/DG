import {withinHeight} from './ground.js?v=6512'
// Local, near-horizontal RANSAC fit. Never extrapolate a patch across the room.
export function patch(points,p,d,height=null,radius=.45){
 if(d.y>-.18)return null
 const a=points.filter(v=>{
  const drop=p.y-v.y,t=-drop/d.y
  return withinHeight(drop,height)&&Math.hypot(v.x-p.x-t*d.x,v.z-p.z-t*d.z)<radius
 }).slice(0,600)
 if(a.length<9)return null
 let seed=217,best=null
 const pick=()=>a[(seed=seed*16807%2147483647)%a.length]
 for(let i=0;i<72;i++){
  const u=pick(),v=pick(),w=pick(),x=v.x-u.x,y=v.y-u.y,z=v.z-u.z,l=w.x-u.x,m=w.y-u.y,n=w.z-u.z
  const det=x*n-z*l
  if(Math.abs(det)<.045)continue
  const b=(y*n-z*m)/det,c=(x*m-y*l)/det
  if(Math.hypot(b,c)>.23)continue
  const h=u.y-b*u.x-c*u.z,t=(h+b*p.x+c*p.z-p.y)/(d.y-b*d.x-c*d.z)
  if(!(t>0&&t<5))continue
  if(!withinHeight(-d.y*t,height))continue
  const hit={x:p.x+d.x*t,y:p.y+d.y*t,z:p.z+d.z*t,normalY:1/Math.hypot(1,b,c)}
  let closest=Infinity,count=0,xx=0,zz=0,xz=0,sx=0,sz=0,near=0,error=0
  for(const s of a){
   const e=Math.abs(s.y-h-b*s.x-c*s.z)
   if(e>.045)continue
   const dx=s.x-hit.x,dz=s.z-hit.z
   closest=Math.min(closest,Math.hypot(dx,dz));if(dx*dx+dz*dz<.22*.22)near++
   count++;xx+=dx*dx;zz+=dz*dz;xz+=dx*dz;sx+=dx;sz+=dz;error+=e
  }
  if(count<9||near<3||closest>.14||count<a.length*.35)continue
  if((xx-sx*sx/count)*(zz-sz*sz/count)-(xz-sx*sz/count)**2<.001*count*count)continue
  if(!best||count>best.count||count===best.count&&error<best.error)best={hit,count,error,b,c}
 }
 return best
}
export function cloudView(T,scene){
 const geo=new T.BufferGeometry(),buf=new T.BufferAttribute(new Float32Array(3600),3)
 geo.setAttribute('position',buf)
 const dots=new T.Points(geo,new T.PointsMaterial({color:0x72ffff,size:5,sizeAttenuation:false,transparent:true,opacity:.85,depthTest:false}))
 const grid=new T.GridHelper(.3,3,0x93ffbe,0x93ffbe)
 grid.material.transparent=true;grid.material.opacity=.68
 dots.frustumCulled=false;dots.visible=grid.visible=false;scene.add(dots,grid)
 return (points,plane)=>{
  const n=Math.min(points?.length||0,1200)
  for(let i=0;i<n;i++){const p=points[i];buf.setXYZ(i,p.x,p.y,p.z)}
  dots.visible=!!n;buf.needsUpdate=!!n;geo.setDrawRange(0,n)
  grid.visible=!!plane
  if(plane){
   grid.position.copy(plane.hit)
   grid.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-plane.b,1,-plane.c).normalize())
  }
 }
}
// Compare a subset of common landmark distances, independent of camera motion.
export function consistency(){
 let ref=null
 return (points,time)=>{
  const pts=points.filter(p=>p.id!=null)
  if(!ref||time-ref.time>3000){ref={time,pts:pts.slice(0,40)};return null}
  const map=new Map(pts.map(p=>[p.id,p])),r=[]
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
  for(let i=0;i<Math.floor(ref.pts.length/2);i++){
   const a=ref.pts[i],b=ref.pts[ref.pts.length-1-i]
   if(!b||!map.has(a.id)||!map.has(b.id)||dist(a,b)<.35)continue
   r.push(dist(map.get(a.id),map.get(b.id))/dist(a,b))
  }
  if(r.length<4)return null
  return r.sort((a,b)=>a-b)[Math.floor(r.length/2)]
 }
}

export function floorChoices(points,p,d,expected){
 if(d.y>-.18)return []
 const local=points.filter(v=>{
  const drop=p.y-v.y,t=-drop/d.y
  return withinHeight(drop,null)&&Math.hypot(v.x-p.x-t*d.x,v.z-p.z-t*d.z)<.6
 })
 const fits=[]
 for(let i=3;i<=13;i++){
  const band=local.filter(v=>Math.abs(p.y-v.y-i*.2)<.18)
  if(band.length<9)continue
  const m=patch(band,p,d,null,.6)
  if(!m||m.hit.normalY<.975)continue
  const drop=p.y-m.hit.y,range=Math.hypot(m.hit.x-p.x,m.hit.z-p.z)
  if(range<.3||range>4.5)continue
  m.score=Math.log(m.count)-12*m.error/m.count-Math.abs(drop-(expected||1.5))
  fits.push(m)
 }
 const out=[]
 for(const m of fits.sort((a,b)=>b.score-a.score))
  if(!out.some(n=>Math.abs(m.hit.y-n.hit.y)<.1))out.push(m)
 return out
}
