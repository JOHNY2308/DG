// DeviceMotion acceleration excludes gravity. Never integrate it into distance.
export function quiet(m,t){
 return !!m&&t>=m.time&&t-m.time<130&&[m.accel,m.gyro].every(a=>a?.length===3&&a.every(Number.isFinite))&&Math.hypot(...m.accel)<.24&&Math.hypot(...m.gyro)<2.2
}
export function restFilter(){
 let start=null,base=null,last=null
 return (p,t,still)=>{
  if(!still||last===null||t-last>240||t<=last||Math.hypot(p.x-base.x,p.y-base.y,p.z-base.z)>.018){base={...p};start=t}
  last=t
  return still&&t-start>=280?{...base}:p
 }
}
export function atFrame(history,t){
 const b=history.findIndex(x=>x.t>=t)
 if(b<=0)return b===0?history[0]:history.at(-1)
 const a=history[b-1],z=history[b],u=(t-a.t)/(z.t-a.t||1)
 const mix=k=>a[k]+u*((z[k]-a[k]+540)%360-180)
 return {heading:(mix('heading')+360)%360,pitch:mix('pitch'),roll:mix('roll'),t}
}
export function walkCheck(){
 let points=[],hold=null,armed=true,last
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 return (p,t)=>{
  if(!p||last!=null&&t-last>650){points=[];hold=null;armed=true}
  last=t
  if(!p)return {text:'Жду привязку · начните с А'}
  if(!armed&&dist(p,points.at(-1))>.55)armed=true
  if(!armed||!hold||dist(hold,p)>.045||Math.abs(hold.y-p.y)>.05)hold={...p,t}
  if(armed&&t-hold.t>=800){
   points.push({...p});armed=false
   if(points.length===3){
    const [a,b,c]=points,out=dist(a,b),back=dist(b,c),closure=dist(a,c)
    return {out,back,closure,done:true,text:'А → Б '+out.toFixed(2)+' м · Б → А '+back.toFixed(2)+' м · ошибка возврата '+Math.round(closure*100)+' см · ошибка масштаба '+Math.round((out/2-1)*100)+'%'}
   }
  }
  return {text:['Стойте на А 1 с','Пройдите до Б (2 м) и остановитесь на 1 с','Вернитесь на А и остановитесь на 1 с'][points.length]}
 }
}
