// Planar visual odometry. Features are projected onto an assumed horizontal
// plane and retained in local metre coordinates until they leave the image.
// No IMU acceleration integration, no automatic re-anchor after loss.
import {liteCamera} from './field-geometry.js?v=6512'
const rad=Math.PI/180,clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export function optics(w,h,vw,vh,fov=72){
 const cover=Math.max(w/vw,h/vh)
 return Math.max(vw,vh)*cover/(2*Math.tan(fov*rad/2))
}
export function cameraFor(p,w,h,f){
 return liteCamera(p.heading,p.pitch,w,h,p.height,{focal:f,roll:p.roll??0})
}
function unitGround(cam,x,y){
 const [e,u,n]=cam.toGeo((x-cam.cx)/cam.fx,(cam.cy-y)/cam.fy,1)
 if(u>=-.18)return null
 const v=[-e/u,-n/u]
 return Math.hypot(...v)<3.8?v:null
}
export function gray(rgba,w,h){const data=new Uint8Array(w*h);for(let i=0,j=0;i<data.length;i++,j+=4)data[i]=(77*rgba[j]+150*rgba[j+1]+29*rgba[j+2])>>8;return {w,h,data}}
function down(f){
 const w=f.w>>1,h=f.h>>1,d=new Uint8Array(w*h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=2*y*f.w+2*x;d[y*w+x]=(f.data[i]+f.data[i+1]+f.data[i+f.w]+f.data[i+f.w+1])>>2}
 return {w,h,data:d}
}
function pyramid(f){const a=down(f);return [f,a,down(a)]}
const at=(f,x,y)=>{const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,i=b*f.w+a;return (f.data[i]*(1-u)+f.data[i+1]*u)*(1-v)+(f.data[i+f.w]*(1-u)+f.data[i+f.w+1]*u)*v}
function patch(f,x,y,r){
 if(x<r+1||y<r+1||x>=f.w-r-2||y>=f.h-r-2)return null
 const a=[];let s=0,q=0
 for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const v=at(f,x+i,y+j);a.push(v);s+=v;q+=v*v}
 const mean=s/a.length,sd=Math.sqrt(Math.max(0,q/a.length-mean*mean))
 if(sd<5)return null
 return {a,mean,sd}
}
function cost(ref,f,x,y,r){
 if(x<r+1||y<r+1||x>=f.w-r-2||y>=f.h-r-2)return Infinity
 let sum=0,sq=0,cross=0,k=0
 for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){let b=at(f,x+i,y+j);sum+=b;sq+=b*b;cross+=(ref.a[k++]-ref.mean)*b}
 const sd=Math.sqrt(Math.max(0,sq/k-(sum/k)**2))
 if(sd<4)return Infinity
 return 1-cross/(k*ref.sd*sd)
}
function locate(a,b,x,y,guessX=x,guessY=y){
 let u=guessX,v=guessY,value=Infinity
 for(let level=2;level>=0;level--){
  const m=1<<level,r=level===0?3:2,ref=patch(a[level],x/m,y/m,r)
  if(!ref){if(level===0)return null;continue}
  let best=Infinity,bx=u/m,by=v/m
  const rad=level===2?5:3
  for(let j=-rad;j<=rad;j++)for(let i=-rad;i<=rad;i++){let xx=u/m+i,yy=v/m+j,d=cost(ref,b[level],xx,yy,r);if(d<best){best=d;bx=xx;by=yy}}
  if(!Number.isFinite(best))return null
  if(level===0){
   u=bx;v=by
   // subpixel refinement around the integer candidate
   for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){let xx=bx+i*.25,yy=by+j*.25,d=cost(ref,b[level],xx,yy,r);if(d<best){best=d;u=xx;v=yy}}
   if(best>=.36)return null
   const out=cost(ref,b[level],u,v,r)
   if(out>best+.00001){u=bx;v=by}
   value=best
  }else{u=bx*m;v=by*m}
 }
 return Number.isFinite(value)?{x:u,y:v,error:value}:null
}
function match(a,b,p,guess){
 const q=locate(a,b,p.x,p.y,guess?.x??p.x,guess?.y??p.y)
 if(!q)return null
 const back=locate(b,a,q.x,q.y,p.x,p.y)
 return back&&Math.hypot(back.x-p.x,back.y-p.y)<=1.6?q:null
}
function features(f,cam,existing=[],limit=54){
 let candidates=[]
 for(let y=Math.max(9,Math.floor(f.h*.43));y<f.h-9;y+=3)for(let x=9;x<f.w-9;x+=3){
  if(!unitGround(cam,x,y))continue
  let xx=0,yy=0,xy=0
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
   let k=(y+j)*f.w+x+i,gx=f.data[k+1]-f.data[k-1],gy=f.data[k+f.w]-f.data[k-f.w]
   xx+=gx*gx;yy+=gy*gy;xy+=gx*gy
  }
  const score=(xx+yy-Math.hypot(xx-yy,2*xy))/50
  if(score>80)candidates.push({x,y,score})
 }
 candidates.sort((a,b)=>b.score-a.score)
 const result=existing.slice(),spacing=Math.max(9,Math.min(f.w,f.h)/14)
 for(const p of candidates){
  if(result.length>=limit)break
  if(!result.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<spacing))result.push(p)
 }
 return result
}
function predict(cam,world,p){
 const [x,y,z]=cam.toCamera(world[0]-p.e,-p.height,world[1]-p.n)
 return z>.12?{x:cam.cx+cam.fx*x/z,y:cam.cy-cam.fy*y/z}:null
}
// Robust similarity alignment of unit-height ground rays and local world points.
// scale = actual camera height over the assumed plane. The 2D rotation
// absorbs small compass yaw errors. RANSAC rejects moving/non-planar features.
export function solveGround(pairs,prior,dt=.1){
 if(pairs.length<9)return null
 let best=null,seed=521
 const err=(p,q)=>Math.hypot(p.world[0]-(q.e+q.a*p.ray[0]-q.b*p.ray[1]),p.world[1]-(q.n+q.b*p.ray[0]+q.a*p.ray[1]))
 const allowed=q=>{
  const h=Math.hypot(q.a,q.b),yaw=Math.atan2(q.b,q.a)
  return h>=.55&&h<=2.4&&Math.abs(h-prior.height)<=.13+Math.min(1.0,dt)*.9&&Math.abs(delta(yaw,prior.yaw))<(.12+Math.min(dt,1)*.5)&&Math.hypot(q.e-prior.e,q.n-prior.n)<=.12+Math.min(dt,1.8)*3.2
 }
 for(let i=0;i<Math.min(150,pairs.length*4);i++){
  seed=seed*16807%2147483647;const p=pairs[seed%pairs.length]
  seed=seed*16807%2147483647;const q=pairs[seed%pairs.length]
  const u=q.ray[0]-p.ray[0],v=q.ray[1]-p.ray[1],x=q.world[0]-p.world[0],y=q.world[1]-p.world[1],d=u*u+v*v
  if(d<.12)continue
  const a=(x*u+y*v)/d,b=(y*u-x*v)/d
  const fit={a,b,e:p.world[0]-a*p.ray[0]+b*p.ray[1],n:p.world[1]-b*p.ray[0]-a*p.ray[1]}
  if(!allowed(fit))continue
  const inliers=pairs.filter(p=>err(p,fit)<.06+Math.hypot(...p.ray)*.018)
  const score=inliers.length
  if(!best||score>best.inliers.length)best={fit,inliers}
 }
 if(!best||best.inliers.length<Math.max(9,Math.ceil(pairs.length*.65)))return null
 const inliers=best.inliers,N=inliers.length
 const mean=k=>inliers.reduce((a,p)=>[a[0]+p[k][0]/N,a[1]+p[k][1]/N],[0,0])
 const [u,v]=mean('ray'),[x,y]=mean('world')
 let d=0,A=0,B=0,xx=0,yy=0,xy=0
 for(const p of inliers){let i=p.ray[0]-u,j=p.ray[1]-v,k=p.world[0]-x,l=p.world[1]-y;d+=i*i+j*j;A+=i*k+j*l;B+=i*l-j*k;xx+=i*i;yy+=j*j;xy+=i*j}
 if(d<.2||(xx*yy-xy*xy)/(N*N)<.00025)return null
 const a=A/d,b=B/d,fit={a,b,e:x-a*u+b*v,n:y-b*u-a*v}
 const rms=Math.sqrt(inliers.reduce((s,p)=>s+err(p,fit)**2,0)/N)
 if(!allowed(fit)||rms>.095)return null
 return {e:fit.e,n:fit.n,height:Math.hypot(a,b),yaw:Math.atan2(b,a),count:N,rms,inliers}
}
export class FloorTracker{
 constructor(height=1.5){this.reset(height)}
 reset(height=1.5){this.height=height;this.candidate=null;this.ref=null;this.pose={e:0,n:0,height,yaw:0};this.lost=0;this.path=0;this.ever=false;this.status='search';this.tracks=[]}
 step(f,orientation,focal,time){
  const cam=cameraFor({...orientation,height:this.pose.height},f.w,f.h,focal)
  const raw={...orientation,height:this.pose.height},pyr=pyramid(f)
  if(!this.ref){
   if(orientation.pitch> -10){this.status='floor';return this.result()}
   const pts=features(f,cam)
   if(pts.length<14){this.status='texture';return this.result()}
   this.tracks=pts.map(p=>{const [e,n]=unitGround(cam,p.x,p.y);return {...p,world:[e*this.height,n*this.height]}})
   this.ref={pyr,time,raw,focal};this.status='tracking';this.ever=true;return this.result()
  }
  const elapsed=(time-this.ref.time)/1000
  // Once a lengthy gap occurs, the old coordinate frame cannot be assumed.
  if(elapsed>15||f.w!==this.ref.pyr[0].w||f.h!==this.ref.pyr[0].h||Math.abs(focal-this.ref.focal)>.5){this.status='reanchor';return this.result()}
  // Compare to the last accepted image even after a look away.
  const returning=elapsed>2.2
  if(returning&&(orientation.pitch>-6||Math.abs(delta(orientation.heading*rad,this.ref.raw.heading*rad))>.55)){
   this.status='returning';return this.result(0)
  }
  const predicted=cameraFor({...orientation,heading:orientation.heading-this.pose.yaw/rad,height:this.pose.height},f.w,f.h,focal)
  let pairs=[]
  for(const p of this.tracks){
   const q=match(this.ref.pyr,pyr,p,predict(predicted,p.world,this.pose))
   if(!q||q.y<f.h*.36)continue
   const ray=unitGround(cam,q.x,q.y)
   if(ray)pairs.push({...q,ray,world:p.world})
  }
  const solved=solveGround(pairs,this.pose,Math.max(.03,elapsed))
  if(returning){
   const ok=solved&&solved.count>=16&&solved.count>=pairs.length*.75&&solved.rms<.04&&Math.hypot(solved.e-this.pose.e,solved.n-this.pose.n)<.4&&Math.abs(solved.height-this.pose.height)<.18&&Math.abs(delta(solved.yaw,this.pose.yaw))<.12
   const prev=this.candidate
   this.candidate=ok?{...solved,time}:null
   if(!ok||!prev||time-prev.time>500||Math.hypot(prev.e-solved.e,prev.n-solved.n)>.08){
    this.status='returning';return this.result(pairs.length)
   }
  }
  this.candidate=null
  if(!solved){this.status='lost';this.lost++;return this.result(pairs.length)}
  // Retain original world coordinates of common features. Create new
  // landmarks only from the accepted pose, keeping the local origin fixed.
  const prior=this.pose;this.pose={e:solved.e,n:solved.n,height:solved.height,yaw:solved.yaw}
  this.path+=Math.hypot(prior.e-solved.e,prior.n-solved.n)
  const a=Math.cos(solved.yaw)*solved.height,b=Math.sin(solved.yaw)*solved.height
  const pts=features(f,cam,solved.inliers.map(p=>({x:p.x,y:p.y,world:p.world})))
  this.tracks=pts.map(p=>{if(p.world)return p;const [e,n]=unitGround(cam,p.x,p.y);return {...p,world:[solved.e+a*e-b*n,solved.n+b*e+a*n]}})
  this.ref={pyr,time,raw,focal};this.status='tracking';return this.result(solved.count,solved.rms)
 }
 result(count=this.tracks.length,rms=null){return {...this.pose,status:this.status,count,rms,path:this.path,lost:this.lost,ever:this.ever}}
}
