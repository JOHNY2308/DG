// Startup sanity check. Not a metric accuracy estimate or a floor detector.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function spatialStart(){
 let start=null,last=null,away=false,held=null,peak=0,base=null,previous=null,count=0
 function reset(){start=last=held=base=previous=null;away=false;peak=count=0}
 return function check(t,p,points,gyro,skip=false){
  const valid=p&&[p.x,p.y,p.z].every(Number.isFinite)
  const cloud=new Map(points.filter(v=>v.id!=null&&[v.x,v.y,v.z].every(Number.isFinite)).map(v=>[v.id,v]))
  const n=cloud.size
  let common=0,drift=null,d=0
  const result=(step,progress)=>({step,progress,n,common,d,peak,drift,ready:step==='ready'||step==='skip'})
  if(!valid){reset();return result('engine',0)}
  if(skip)return result('skip',100)
  if(last!=null&&(t-last>450||gap(previous,p)>.24||Math.abs(previous.y-p.y)>.22))reset()
  if(n<12){reset();return result('detail',10)}
  if(!start){start={...p};base=cloud}
  const dt=t-last
  last=t
  const delta=previous?Math.hypot(gap(previous,p),previous.y-p.y):0
  previous={...p}
  const errors=[]
  for(const [id,q] of cloud){
   const b=base.get(id)
   if(b)errors.push(Math.hypot(gap(q,b),q.y-b.y))
  }
  common=errors.length
  if(common>=8)drift=errors.sort((a,b)=>a-b)[common>>1]
  d=gap(start,p);peak=Math.max(d,peak)
  if(d>.8||Math.abs(start.y-p.y)>.38){reset();return result('restart',10)}
  if(!away&&d>=.18)away=true
  if(!away)return result('move',20+Math.floor(30*d/.18))
  if(d>.095){held=null;count=0;return result('back',55)}
  if(common<8||drift>.07){reset();return result('restart',10)}
  if(delta>Math.max(.009,dt*.00012)||gyro&&Math.hypot(...gyro)>14){
    held=null;count=0;return result('hold',75)
  }
  held??=t
  if(++count>=6&&t-held>=550)return result('ready',100)
  return result('hold',75+Math.min(24,Math.floor((t-held)/23)))
 }
}

// Explicit, metric startup calibration. A texture-rich scene is useful, but
// neither feature count nor an IMU reading establishes metric translation.
export function guidedSpatialStart(reference=1){
 let step='intro',a=null,b=null,last=null,stableAt=null,lastT=null,error='',accepted=false
 const valid=p=>p&&[p.x,p.y,p.z].every(Number.isFinite)
 const reset=(why='')=>{step='intro';a=b=null;error=why;stableAt=null}
 return (t,p,points=[],gyro=null,action=null)=>{
  if(accepted)return {step:'accepted',ready:true,progress:100,n:points.length}
  if(!valid(p)){
   if(a)reset('Трекинг прервался. Начните замер заново.')
   last=null;lastT=null;stableAt=null
   return {step:'engine',ready:false,progress:5,n:points.length,canCapture:false,error}
  }
  if(last&&(t-lastT>650||Math.hypot(gap(last,p),p.y-last.y)>.35)) reset('Координаты камеры скачут. Повторите замер.')
  const still=last&&t-lastT<650&&Math.hypot(gap(last,p),p.y-last.y)<.018&&(!gyro||Math.hypot(...gyro)<20)
  stableAt=still?(stableAt??t):t
  last={...p};lastT=t
  const canCapture=t-stableAt>=280
  let factor=null,ready=false
  if(action==='restart')reset()
  if(action==='skip'&&canCapture){ready=true;factor=1}
  if(action==='measure'&&step==='intro'){step='a';error=''}
  if(action==='capture'&&canCapture){
   if(step==='a'){a={...p};step='b';error=''}
   else if(step==='b'){
    const d=gap(a,p),k=reference/d
    if(d<.045||!Number.isFinite(k)||k<.2||k>20)error='Движок почти не видит шаг или масштаб вне диапазона. Перейдите к месту с деталями и повторите.'
    else{b={...p};step='c';error=''}
   }else if(step==='c'){
    const d=gap(a,b),k=reference/d
    const closure=gap(a,p)*k,vertical=Math.abs(a.y-p.y)*k
    if(closure>.25||vertical>.30)error='Возврат расходится со стартом. Попробуйте ещё раз или начните замер заново.'
    else{ready=true;factor=k}
   }
  }
  const d=a?gap(a,p):0
  if(ready){accepted=true;return {step:'accepted',ready:true,factor,reference,measured:a&&b?gap(a,b):null,closure:a?gap(a,p):null,progress:100,n:points.length,canCapture,error:''}}
  return {step,ready:false,progress:{intro:15,a:30,b:55,c:80}[step],n:points.length,canCapture,d,measured:a&&b?gap(a,b):null,error}
 }
}
