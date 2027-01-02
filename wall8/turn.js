// DeviceMotion axis order is inferred during each sustained turn.
// Rotate subsequent displacement, never orbit the camera about the world's origin.
export function turnAssist(){
 let baseline=0,prev=null,angle=0,last=null,A=0,B=0,total=0,mode='waiting',tail=0
 function sample({time,gyro,gravityIncluded:g}){
  const dt=last===null?0:(time-last)/1000;last=time
  const n=g&&Math.hypot(...g)
  if(!dt)return; if(!gyro||!(n>7&&n<13)||!(dt>0&&dt<.22)||!gyro.every(Number.isFinite)){last=null;return}
  const [a,b,c]=gyro,[x,y,z]=g
  A-=(a*x+b*y+c*z)*dt/n
  B-=(b*x+c*y+a*z)*dt/n
 }
 function reset(){baseline=angle;prev=null;A=B=total=tail=0;last=null;mode='waiting'}
 function update(p,q,t){
  const {x,y,z,w}=q,dx=-2*(x*z+w*y),dz=1-2*(x*x+y*y)
  const yaw=Math.atan2(dx,dz)*180/Math.PI
  const h=Math.hypot(dx,dz),old=prev
  const d=old?(yaw-old.yaw+540)%360-180:0
  if(!old||t-old.t>250||h<.45||old.h<.45||last===null||t-last>180||Math.abs(d)>45)reset()
  else{
   total+=d
   if(Math.abs(d)>0.012*(t-old.t))tail=t
   if(Math.abs(total)>22&&t-tail<400){
    const ref=Math.abs(A-total)<Math.abs(B-total)?A:B
    if(ref/total>.77&&ref/total<1.55){
     mode=ref===A?'xyz':'zxy'
     const cap=(t-old.t)*.036
     angle+=Math.max(-cap,Math.min(cap,(ref-total-angle+baseline)*Math.min(.8,(t-old.t)/150)))
    }else mode='disagree'
   }
   if(t-tail>=400||t-old.start>14000){baseline=angle;A=B=total=0;mode='idle'}
  }
  const r=angle*Math.PI/180,C=Math.cos(r),S=Math.sin(r)
  const cx=old?old.cx+C*(p.x-old.x)-S*(p.z-old.z):p.x
  const cz=old?old.cz+S*(p.x-old.x)+C*(p.z-old.z):p.z
  prev={x:p.x,z:p.z,cx,cz,yaw,h,t,start:old&&total!==0?old.start:t}
  return {angle,mode,A,B,total}
 }
 function point(p){
  if(!prev)return p
  const r=angle*Math.PI/180,C=Math.cos(r),S=Math.sin(r),x=p.x-prev.x,z=p.z-prev.z
  return {...p,x:prev.cx+C*x-S*z,z:prev.cz+S*x+C*z}
 }
 return {sample,reset,update,point}
}
