import {capture,gray} from './diagnostic.js?v=6512'
let next=null
export function requestScan(type){next=type}
export function consumeScan(){const mode=next;next=null;return mode}
export function selector(sphere){
 const cells=new Set();let last=null
 return (p,accept=false)=>{
  const row=p.pitch< -15?-1:p.pitch>15?1:0
  const col=Math.round((p.yaw+360)/30)%12,key=row+':'+col
  const enough=!last||Math.hypot(last.x-p.x,last.z-p.z)>.65||Math.abs((last.yaw-p.yaw+540)%360-180)>23
  const wanted=sphere?!cells.has(key)&&Math.abs(p.pitch)<60:enough
  if(accept&&wanted){cells.add(key);last=p}
  const missing=[0,-1,1].find(r=>Array.from({length:12},(_,i)=>i).some(i=>!cells.has(r+':'+i)))
  return {wanted,covered:cells.size,key,missing}
 }
}
export function scanner65(mode,session,t,button,guide,preview){
 const sphere=mode==='PhotoSphere',pick=selector(sphere)
 let paused=false,busy=false,closed=false,stamp=-Infinity,total=0
 const log=(event,data)=>t.add(performance.now(),{event,...data},true)
 button.hidden=guide.hidden=false
 button.textContent='Ⅱ Пауза'
 guide.textContent='Подтвердите пол. Затем камера начнёт снимать автоматически.'
 button.onclick=()=>{paused=!paused;log('scan-pause',{paused});button.textContent=paused?'▶ Продолжить':'Ⅱ Пауза';guide.textContent=paused?'Пауза · скачайте Все тесты ZIP':'Медленно перемещайте телефон'}
 session.addEventListener('end',()=>{closed=true;session.cancelPhoto?.()},{once:true})
 return (p,pitch)=>{
  if(closed||busy||paused||!Number.isFinite(pitch)||p.at-stamp<900)return
  const view={...p,pitch,points:undefined}
  if(!pick(view).wanted)return
  busy=true;stamp=p.at
  const ok=session.photoCapture(f=>{
   busy=false;if(closed||paused)return
   if(f.error){guide.textContent=f.error;log('capture-error',f);return}
   const q=f.quality
   if(q.clipped>.55||q.sharpness<12||!f.rawPose){
    guide.textContent=!f.rawPose?'Удерживайте телефон · ожидаем позу':'Остановитесь и наведите на детали при хорошем свете'
    log('scan-rejected',{quality:q,sync:!!f.rawPose});return
   }
   const rp=f.rawPose,v={...view,at:rp.at,x:rp.p[0],y:rp.p[1],z:rp.p[2],yaw:rp.yaw,q:rp.q}
   const result=pick(v,true);if(!result.wanted)return
   const id=capture(t,f,'keyframe',v,p.points);total++
   log('keyframe',{id,cell:result.key,quality:q,clock:f.clock,lag:f.readAt-f.requested})
   preview.hidden=false;preview.width=f.w;preview.height=f.h;preview.style.objectFit='contain';preview.getContext('2d').drawImage(gray(f),0,0)
   guide.textContent=sphere?total+'/36 · '+(result.missing===0?'повернитесь медленно на уровне глаз':result.missing===-1?'наклоните вниз на 30° и повторите круг':'поднимите на 30° и повторите круг'):total+' фото · шагайте медленно, меняйте ракурс'
   if(total>=(sphere?36:60)){paused=true;button.hidden=true;guide.textContent='Серия готова · '+total+' фото. Скачайте ZIP и завершите демо.'}
  })
  if(!ok){busy=false;guide.textContent='Снимок недоступен';log('capture-error',{reason:'busy or unavailable'})}
 }
}
