import {decodePark} from './guest.js?v=6512'
import {estimate,validMount,steady,orientation} from './tag-pose.js?v=6512'
import {detect} from './aruco.js?v=6512'
import {distance} from './core.js?v=6512'
import {destinationPoint} from './placement.js?v=6512'
export function checkpointFromLink(text,key){
 const hash=new URL(text.trim()).hash
 if(!hash.startsWith('#entry='))throw Error('Нужен QR таблички')
 const park=decodePark(hash.slice(7))
 if(park.key!==key)throw Error('Другая схема: '+park.name+' · '+park.key+'. Позиция не изменена.')
 return park
}
export function correction(park,fix,from,target){
 const point=fix?destinationPoint(park.origin,Math.atan2(fix.east,fix.north)*180/Math.PI,Math.hypot(fix.north,fix.east)):park.origin
 return {point,shift:from?distance(from,point):null,before:from?distance(from,target):null,after:distance(point,target)}
}
export function routeScanner($,apply){
 const box=$('routeScan'),v=$('routeVideo'),hint=$('routeHint'),preview=$('routePreview')
 let epoch=0,timer,detector,ctx,reading,context,tag,proposal,series=[]
 const motion=e=>{reading=orientation(e)}
 function release(){
  epoch++;clearTimeout(timer);window.removeEventListener('deviceorientation',motion)
  v.srcObject?.getTracks().forEach(t=>t.stop());v.srcObject=null;v.hidden=true
 }
 function close(){release();box.close();context=tag=proposal=reading=null;$('routePaste').value=''}
 function show(fix){
  release()
  const delta=correction(tag,fix,context.position,context.target)
  proposal={...delta,fix,tag}
  const dist=n=>n==null?'—':n.toFixed(1)+' м'
  hint.textContent=tag.label+' · '+context.targetName+' останется целью'
  preview.textContent='Сдвиг позиции: '+dist(delta.shift)+'\nДо цели: '+dist(delta.before)+' → '+dist(delta.after)+'\n'+(fix?'Курс по ArUco ≈ '+Math.round(fix.heading)+'°. Оставайтесь на месте до запуска AR.':'Только позиция. Направление можно уточнить по ориентиру.')
  $('routeApply').hidden=false;$('routePoint').hidden=true;$('routeStart').hidden=false;$('routeStart').textContent='Сканировать заново'
 }
 function parse(text){
  tag=null;$('routePoint').hidden=true
  try{tag=checkpointFromLink(text,context.key)}catch(e){hint.textContent=e.message;return}
  series=[]
  if(!validMount(tag.mount)){show(null);return}
  hint.textContent=tag.label+' · приблизьте ArUco №'+tag.id+' к центру кадра. Держите телефон ровно.'
  $('routePoint').hidden=false
 }
 async function frame(id){
  if(epoch!==id||!context)return
  try{
   if(!tag&&detector){
    const codes=await detector.detect(v)
    if(epoch!==id)return
    if(codes.length){parse(codes[0].rawValue);if(epoch!==id)return}
   }else if(tag&&v.videoWidth){
    const c=ctx.canvas
    c.width=480;c.height=Math.round(480*v.videoHeight/v.videoWidth);ctx.drawImage(v,0,0,c.width,c.height)
    const hit=detect(ctx.getImageData(0,0,c.width,c.height))
    if(hit?.id===tag.id){
     const side=Math.min(...hit.corners.map(([x,y],j)=>Math.hypot(x-hit.corners[(j+1)%4][0],y-hit.corners[(j+1)%4][1])))
     const p=side>=90&&estimate(hit.corners,c.width,c.height,tag.mount,Number($('routeFov').value))
     if(p){
      series.push(p);series=series.slice(-6)
      hint.textContent='Метка №'+tag.id+' · '+p.range.toFixed(2)+' м · удерживайте телефон'
      if(steady(series))return show({...p,time:Date.now(),sensor:reading,origin:tag.origin})
     }else{series=[];hint.textContent='Подойдите ближе. Весь чёрный квадрат должен быть виден.'}
    }else{
     series=[]
     if(hit)hint.textContent='Нужна метка №'+tag.id+', в кадре №'+hit.id
    }
   }
  }catch{hint.textContent='Не удалось прочитать кадр. Попробуйте ссылку из QR.'}
  if(epoch===id)timer=setTimeout(()=>frame(id),160)
 }
 async function start(keep=false){
  release();const id=epoch
  if(!keep){tag=null;reading=null}
  proposal=null;series=[];preview.textContent='';$('routeApply').hidden=true;$('routePoint').hidden=!tag
  $('routeStart').hidden=true
  try{
   if(!tag){
    try{detector=new BarcodeDetector({formats:['qr_code']})}catch{throw Error('Браузер не читает QR. Скопируйте ссылку штатной камерой и вставьте ниже.')}
    hint.textContent='Наведите камеру на QR таблички. Схема '+context.key
   }
   window.addEventListener('deviceorientation',motion)
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
   if(id!==epoch){stream.getTracks().forEach(t=>t.stop());return}
   v.srcObject=stream;v.hidden=false;await v.play()
   if(id!==epoch)return
   ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});frame(id)
  }catch(e){if(epoch===id){release();hint.textContent=e.message;$('routeStart').hidden=false}}
 }
 $('routeRead').onclick=()=>{if(proposal)return;parse($('routePaste').value);if(tag&&!proposal&&!v.srcObject)start(true)}
 $('routeStart').onclick=()=>start()
 $('routePoint').onclick=()=>{if(tag)show(null)}
 $('routeApply').onclick=()=>{
  if(!proposal)return
  const p=proposal
  if(p.fix&&Date.now()-p.fix.time>15000){hint.textContent='Замер устарел. Повторите сканирование.';return}
  close();apply(p)
 }
 $('routeCancel').onclick=()=>{close();apply(null)}
 box.oncancel=e=>{e.preventDefault();$('routeCancel').onclick()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&context){release();$('routeStart').hidden=false}})
 return {close,open(data){context=data;preview.textContent='';box.showModal();start()}}
}
