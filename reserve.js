// Short orientation bridge. Never writes coordinates or anchors.
export function reserveSensor(){
 let last=null,peak=null,previous=-Infinity,steps=0,turn=0,gyroAt=-Infinity
 function push(e,t){
  const dt=last==null?0:(t-last)/1000;last=t
  const g=e.accelerationIncludingGravity,r=e.rotationRate,a=e.acceleration
  if(g&&r&&[g.x,g.y,g.z,r.beta,r.gamma,r.alpha].every(Number.isFinite)&&dt>0&&dt<.12){
   const len=Math.hypot(g.x,g.y,g.z)
   if(len>7&&len<13){
    // Use the device's vertical Y axis for an upright portrait phone.
    if(Math.abs(g.y)/len>.55){turn-=r.gamma*dt;gyroAt=t}
   }
  }
  if(!a||![a.x,a.y,a.z].every(Number.isFinite))return
  const mag=Math.hypot(a.x,a.y,a.z)
  if(dt>.2)peak=null
  if(mag>1.65&&mag<8&&t-previous>320&&peak===null)peak=t
  if(peak!==null&&t-peak>300)peak=null
  if(peak!==null&&mag<.85&&t-peak>=35){steps++;previous=t;peak=null}
 }
 return {push,read:()=>({steps,turn,gyroAt})}
}
export function bridgeHeading(base,sensor,current,t){
 if(!base)return null
 if(Number.isFinite(current)&&Number.isFinite(base.sensor))return base.az+((current-base.sensor+540)%360-180)
 if(t-base.t<1000&&sensor.gyroAt>base.t&&t-sensor.gyroAt<120)return base.az+sensor.turn-base.turn
 return null
}
