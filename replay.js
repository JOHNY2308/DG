import {valid,bearing,distance} from './core.js?v=420'
import {rotate} from './field-geometry.js?v=420'
import {projectionShift} from './ar-calibration.js?v=420'
const finite=Number.isFinite,rad=Math.PI/180
const norm=a=>Array.isArray(a)&&a.length===3&&a.every(finite)?Math.hypot(...a):null
export function screenY(r){
 const p=r.rendered?.basket,c=r.camera,q=r.quaternion,m=r.projection?.[0]
 if(!p||!c||!q||!m)return null
 const [,y,z]=rotate([p.x-c.x,p.y-c.y,p.z-c.z],{x:-q.x,y:-q.y,z:-q.z,w:q.w})
 if(z>=-.01)return null
 const value=50*(1+m[9]-projectionShift(m[5],r.verticalCalibration??0)+y*m[5]/z)
 return finite(value)?value:null
}
export function replay(log){
 if(!Array.isArray(log?.rows)||!log.rows.length||log.rows.length>60000||log.rows.some(r=>!finite(r?.time)))throw Error('Нужен экспорт AR JSON с массивом rows')
 const actions=log.rows.filter(r=>r.action),samples=log.rows.filter(r=>!r.action);if(!samples.length)throw Error('Нет кадров AR');const rows=samples.slice().sort((a,b)=>a.time-b.time),events=[],frames=[]
 const origin=rows.find(r=>valid(r.position))?.position??rows.find(r=>valid(r.gps?.point))?.gps.point
 function xy(p){if(!origin||!valid(p))return null;const a=bearing(origin,p)*rad,d=distance(origin,p);return [d*Math.sin(a),d*Math.cos(a)]}
 let anchor,last,priorGPS,filtered,segment=0,loss=false,drift=false,lastBad=false
 for(const r of rows){
  const i=frames.length,add=label=>events.push({i,label}),g=xy(r.gps?.point),c=r.camera
  if(last&&valid(last.position)&&valid(r.position)&&distance(last.position,r.position)>2)add('Сдвиг позиции '+distance(last.position,r.position).toFixed(1)+' м')
  if(last?.targets&&r.targets)for(const k of ['tee','basket']){
   const a=last.targets[k],b=r.targets[k]
   if(Array.isArray(a)&&Array.isArray(b)&&Math.hypot(a[0]-b[0],a[1]-b[1])>1)add('Смена или сдвиг '+(k==='tee'?'ТИ':'корзины'))
  }
  const gap=last&&(r.time-last.time>1500||last.anchorRevision!==r.anchorRevision||last.offset!==r.offset)
  if(r.event&&!(loss&&r.event==='pose-lost'))add(String(r.event))
  if(gap||r.event){anchor=null;filtered=null;segment++;drift=false;priorGPS=null}
  loss=r.event==='pose-lost'
  if(!anchor&&c&&finite(r.offset)&&xy(r.position))anchor={c,p:xy(r.position),a:r.offset*rad}
  let xr=null
  if(anchor&&c){
   const {c:b,p,a}=anchor,x=c.x-b.x,z=c.z-b.z
   xr=[p[0]+x*Math.cos(a)+z*Math.sin(a),p[1]+x*Math.sin(a)-z*Math.cos(a)]
  }
  const sep=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  let why='Нет GPS'
  if(g){
   const jump=priorGPS&&sep(g,priorGPS)>20
   if(jump)add('Скачок GPS >20 м')
   const bad=!finite(r.gps.accuracy)||r.gps.accuracy>25
   if(bad&&!lastBad)add('GPS хуже ±25 м')
   lastBad=bad
   why=bad?'Точность вне допуска':jump?'Скачок':filtered&&sep(g,filtered)>20?'Вне 20 м от фильтра':'Принят'
   if(why==='Принят'&&(!priorGPS||sep(g,priorGPS)>0))filtered=filtered?filtered.map((v,k)=>v+.3*(g[k]-v)):g
   if(!filtered&&why==='Принят')filtered=g
   priorGPS=g
  }
  const prev=frames.at(-1)
  if(prev&&segment===prev.segment){
   if(xr&&prev.xr&&sep(xr,prev.xr)>1)add('Шаг XR >1 м')
   if(finite(r.floor)&&finite(last.floor)&&Math.abs(r.floor-last.floor)>.15)add('Пол изменился >15 см')
   if(finite(last.heading)&&finite(r.heading)&&finite(last.yaw)&&finite(r.yaw)&&Math.abs(((r.heading-last.heading-r.yaw+last.yaw+900)%360+360)%360-180)>15)add('Компас и XR расходятся >15°')
  }
  const diff=xr&&g?sep(xr,g):null
  if(diff>10&&!drift)add('XR и GPS расходятся >10 м')
  drift=diff>10
  frames.push({time:r.time,segment,g,xr,filtered,why,diff,cam:c?.y,floor:r.floor,datum:r.datum,target:r.rendered?.basket?.y,screen:screenY(r),gyro:norm(r.imu?.gyro),acc:norm(r.imu?.accel),heading:r.heading,course:finite(r.yaw)&&finite(r.offset)?(r.yaw-r.offset+720)%360:null,raw:r})
  last=r
 }
 for(const a of actions){
  let l=0,h=frames.length-1
  while(l<h){const mid=(l+h)>>1;if(frames[mid].time<a.time)l=mid+1;else h=mid}
  ;(frames[l].actions??=[]).push(a)
  if(a.action!=='Замер GPS')events.push({i:l,label:String(a.action)})
 }
 for(const time of (Array.isArray(log.marks)?log.marks:[]).slice(0,500).filter(finite)){
  const i=frames.findIndex(f=>f.time>=time)
  if(time>=frames[0].time)events.push({i:i<0?frames.length-1:i,label:'★ Баг'})
 }
 return {frames,events:events.sort((a,b)=>a.i-b.i)}
}
