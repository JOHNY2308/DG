import {wrap,norm,pose} from './sensors.js?v=6512'
const rad=Math.PI/180
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const mul=(a,s)=>a.map(x=>x*s)
const unit=a=>mul(a,1/Math.hypot(...a))
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
export function validMount(m){
 return Array.isArray(m)&&m.length===4&&m.every(Number.isFinite)&&m[0]>=.04&&m[0]<=2&&m[1]>=0&&m[1]<=5&&m[2]>=0&&m[2]<360&&Math.abs(m[3])<=60
}
// Planar homography from canonical corners. Camera axes right/down/forward.
export function estimate(corners,w,h,m,fov=68){
 if(!validMount(m)||!(fov>=35&&fov<=110))return null
 const [size,height,az,tilt]=m,f=Math.max(w,h)/2/Math.tan(fov*rad/2)
 const sq=[[-1,-1],[1,-1],[1,1],[-1,1]].map(p=>mul(p,size/2)),a=[]
 sq.forEach(([x,y],i)=>{
  const u=(corners[i][0]-w/2)/f,v=(corners[i][1]-h/2)/f
  a.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v])
 })
 for(let i=0;i<8;i++){
  for(let j=i+1;j<8;j++)if(Math.abs(a[j][i])>Math.abs(a[i][i]))[a[i],a[j]]=[a[j],a[i]]
  if(Math.abs(a[i][i])<1e-10)return null
  a[i]=mul(a[i],1/a[i][i])
  for(let j=0;j<8;j++)if(i!==j)a[j]=a[j].map((x,k)=>x-a[j][i]*a[i][k])
 }
 const [a1,b1,c1,a2,b2,c2,a3,b3]=a.map(r=>r[8])
 const A=[a1,a2,a3],B=[b1,b2,b3],X=unit(A),Y=unit(B.map((v,i)=>v-X[i]*dot(B,X))),Z=cross(X,Y)
 const t=mul([c1,c2,1],2/(Math.hypot(...A)+Math.hypot(...B)))
 const err=Math.sqrt(sq.reduce((s,[x,y],i)=>{
  const [u,v,z]=t.map((e,j)=>e+x*X[j]+y*Y[j])
  return s+(w/2+f*u/z-corners[i][0])**2+(h/2+f*v/z-corners[i][1])**2
 },0)/4)
 const c=Math.cos(tilt*rad),s=Math.sin(tilt*rad)
 function world(x,y,z){
  const front=y*s-z*c
  return [front*Math.sin(az*rad)-x*Math.cos(az*rad),front*Math.cos(az*rad)+x*Math.sin(az*rad),-y*c-z*s]
 }
 const [east,north,up]=world(...[X,Y,Z].map(axis=>-dot(axis,t)))
 const [e,n]=world(X[2],Y[2],Z[2])
 const range=Math.hypot(...t),camera=height+up,heading=norm(Math.atan2(e,n)/rad)
 if(!(err<3&&Z[2]>.5&&camera>.25&&camera<3&&range<6&&Math.hypot(e,n)>.55))return null
 return {east,north,camera,heading,range,err}
}
export function steady(samples){
 const last=samples.at(-1)
 return samples.length>=6&&samples.every(p=>Math.abs(wrap(p.heading-last.heading))<4&&Math.hypot(p.east-last.east,p.north-last.north,p.camera-last.camera)<.08)
}
export function orientation(e){
 if(![e.alpha,e.beta,e.gamma].every(Number.isFinite))return null
 const p=pose(e.alpha,e.beta,e.gamma)
 return p.quality>.55?{angle:p.heading,time:Date.now(),absolute:!!e.absolute}:null
}
export function transfer(p,sample){
 if(!p?.sensor||!sample||p.sensor.absolute!==sample.absolute||Date.now()-p.sensor.time>15000||Date.now()-sample.time>750)return null
 const delta=wrap(sample.angle-p.sensor.angle)
 return Math.abs(delta)<25?norm(p.heading+delta):null
}
