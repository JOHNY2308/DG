import {retain,capture,downloadAll,listSessions,readSession,erase,save,gray} from './diagnostic.js?v=6512'
import {Telemetry} from './telemetry.js?v=6512'
import {snapshot} from './snapshot.js?v=6512'
const $=id=>document.getElementById(id)
const dialog=$('archiveDialog'),note=$('archiveStatus'),video=$('checkVideo'),ghost=$('ghostCanvas'),panel=$('checkPanel')
let t,stream,worker,epoch=0,photos=[],mode,selected,raf,handle,ref,timeout
function msg(s){note.textContent=s}
function stop(){
 epoch++;clearTimeout(timeout);cancelAnimationFrame(raf);clearInterval(handle);stream?.getTracks().forEach(x=>x.stop());stream=null;worker?.terminate();worker=null;video.srcObject=null;video.style.opacity='1';layer=null
 t?.add(performance.now(),{event:'session-end'},true);t=null;panel.hidden=true
 $('checkCamera').disabled=false;$('ghostStart').disabled=false
}
async function refresh(){
 const list=await listSessions()
 const sel=$('archiveSelect');sel.replaceChildren()
 for(const id of list.reverse())sel.add(new Option(new Date(id.slice(0,24)).toLocaleString('ru-RU')+' · '+id.slice(-4),id))
 const usage=await navigator.storage?.estimate?.()
 msg(list.length+' сессий на устройстве'+(usage?' · весь сайт '+(usage.usage/1e6).toFixed(1)+' МБ':''))
 await load()
}
async function load(){
 selected=null;photos=[];$('archiveThumbs').replaceChildren()
 const id=$('archiveSelect').value
 $('archiveData').textContent=''
 for(const k of ['singleZip','deleteOne','pointExport'])$(k).disabled=!id
 if(!id){ref=null;return}
 const data=await readSession(id);if(id!==$('archiveSelect').value)return
 selected=data;photos=data.photos
 $('archiveData').textContent=(data.profile?.mode||'Профиль '+(data.profile?.ids?.join(', ')||'Classic'))+' · '+photos.length+' фото · '+data.frames.length+' кадров · '+data.imu.length+' IMU'
 for(const [i,p] of photos.entries()){
  const b=document.createElement('button');b.append(gray(p),document.createTextNode('#'+p.id));b.onclick=()=>{ref=p;for(const child of b.parentNode.children)child.setAttribute('aria-pressed',String(child===b));msg('Эталон №'+p.id+' · откройте «Призрак»')};$('archiveThumbs').append(b)
 }
 ref=photos[0];$('archiveThumbs').firstChild?.setAttribute('aria-pressed','true')
 draw()
}
let angle=0,tilt=.8,zoom=1
function cloud(){
 const map=new Map()
 for(const f of selected?.frames||[])for(const [id,x,y,z] of f.points||[])if([x,y,z].every(Number.isFinite))map.set(id??[x,y,z].join(),[x,y,z])
 return [...map.values()]
}
function draw(){
 const c=$('cloudView65'),ctx=c.getContext('2d'),poses=selected?.frames.filter(f=>f.raw)||[],points=cloud();c.hidden=!poses.length
 $('pointExport').disabled=!points.length
 if(!poses.length)return
 ctx.fillStyle='#101824';ctx.fillRect(0,0,c.width,c.height)
 const origin=poses[0].raw
 function project(x,y,z){x-=origin.x;y-=origin.y;z-=origin.z;const ca=Math.cos(angle),sa=Math.sin(angle);return [320+zoom*45*(ca*x+sa*z),180+zoom*45*(Math.sin(tilt)*(ca*z-sa*x)-Math.cos(tilt)*y)]}
 ctx.fillStyle='#69dded';for(const p of points)ctx.fillRect(...project(...p),2,2)
 ctx.strokeStyle='#c2fb73';ctx.lineWidth=3;ctx.beginPath()
 for(const {raw:p} of poses)ctx.lineTo(...project(p.x,p.y,p.z))
 ctx.stroke();ctx.fillStyle='white';ctx.font='19px sans-serif';ctx.fillText('XR8 · '+points.length+' точек · траектория камеры',15,30)
}
$('cloudView65').onpointerdown=e=>{const c=e.currentTarget;c.setPointerCapture(e.pointerId);c.onpointermove=p=>{angle+=p.movementX*.01;tilt+=p.movementY*.01;draw()};c.onlostpointercapture=()=>c.onpointermove=null}
$('top65').onclick=()=>{angle=0;tilt=Math.PI/2;draw()}
$('zoom65').oninput=e=>{zoom=+e.target.value;draw()}
$('pointExport').onclick=()=>{const p=cloud();save(new Blob(['ply\nformat ascii 1.0\ncomment XR8 raw observations\nelement vertex '+p.length+'\nproperty float x\nproperty float y\nproperty float z\nend_header\n'+p.map(v=>v.join(' ')).join('\n')]),'xr8-points.ply')}
let layer,dx65=0,dy65=0,drag65
function transform65(){return {scale:+$('scale65').value/100,dx:dx65,dy:dy65,alpha:+$('alpha65').value,edges:$('edges65').checked}}
function overlay(){
 if(!ref)return
 layer=gray(ref)
 if($('edges65').checked){
  const g=layer.getContext('2d'),a=g.getImageData(0,0,ref.w,ref.h),p=ref.pixels
  for(let i=0;i<p.length;i++){
   a.data[4*i]=70;a.data[4*i+1]=255;a.data[4*i+2]=180;a.data[4*i+3]=Math.abs(p[i]-p[i+1])+Math.abs(p[i]-p[i+ref.w])>42?255:0
  }
  g.putImageData(a,0,0)
 }
}
function draw65(){
 if(!stream||mode!=='Ghost')return
 raf=requestAnimationFrame(draw65)
 paint65()
}
function paint65(){
 if(video.readyState<2||!video.videoWidth)return
 const g=ghost.getContext('2d'),w=ghost.width,h=ghost.height
 const k=Math.min(w/video.videoWidth,h/video.videoHeight),vw=k*video.videoWidth,vh=k*video.videoHeight
 g.fillStyle='#080f1c';g.fillRect(0,0,w,h)
 g.drawImage(video,(w-vw)/2,(h-vh)/2,vw,vh)
 const {scale,dx,dy,alpha}=transform65()
 g.save();g.globalAlpha=alpha
 g.drawImage(layer,(w-w*scale)/2+dx,(h-h*scale)/2+dy,w*scale,h*scale);g.restore()
}
function reset65(){
 dx65=dy65=0;drag65=null;$('scale65').value=100;$('reset65').textContent='100% ↺'
}
$('reset65').onclick=reset65
$('scale65').oninput=()=>{$('reset65').textContent=$('scale65').value+'% ↺'}
$('edges65').onchange=overlay
ghost.onpointerdown=e=>{
 const b=ghost.getBoundingClientRect()
 drag65={id:e.pointerId,x:e.clientX,y:e.clientY,dx:dx65,dy:dy65,k:Math.max(ghost.width/b.width,ghost.height/b.height)}
 ghost.setPointerCapture(e.pointerId)
}
ghost.onpointermove=e=>{
 const a=drag65;if(!a||a.id!==e.pointerId)return
 dx65=Math.max(-ghost.width/2,Math.min(ghost.width/2,a.dx+(e.clientX-a.x)*a.k))
 dy65=Math.max(-ghost.height/2,Math.min(ghost.height/2,a.dy+(e.clientY-a.y)*a.k))
}
ghost.onlostpointercapture=()=>drag65=null
async function start(kind){
 stop();const current=epoch;mode=kind
 if(kind==='Ghost'&&!ref){msg('Выберите снимок из сессии с фото или сначала выполните G0.');return}
 if(document.body.classList.contains('xr-active')){msg('Сначала завершите AR.');return}
 dialog.scrollTop=0;$('checkPreview').replaceChildren()
 t=new Telemetry();t.profile={mode:kind,active:true,ids:[],reference:kind==='Ghost'?[selected.id,ref.id]:null};retain(t)
 const log=(event,data={})=>t?.add(performance.now(),{event,...data},true)
 const fail=e=>{if(epoch!==current)return;log('camera-error',{message:e.message});msg(e.name==='NotAllowedError'?'Нет доступа к камере. Разрешите камеру для сайта и повторите тест.':'Сбой записан. '+e.message);stop()}
 $('checkCamera').disabled=$('ghostStart').disabled=true;panel.hidden=false;ghost.hidden=kind!=='Ghost';$('ghostSettings').hidden=ghost.hidden;$('shot65').disabled=true
 msg('1/3 · Разрешите камеру')
 try{
  const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
  if(epoch!==current){s.getTracks().forEach(x=>x.stop());return}
  stream=s;video.srcObject=s;await video.play();if(epoch!==current)return
  log('stream-ready',{width:video.videoWidth,height:video.videoHeight})
  video.style.opacity=kind==='Ghost'?'0':'1'
  if(kind==='Ghost'){
   ghost.width=ref.w;ghost.height=ref.h;reset65();$('edges65').checked=false;$('alpha65').value=.45
   overlay();draw65()
   log('overlay-geometry',{reference:[ref.w,ref.h],video:[video.videoWidth,video.videoHeight],canvas:[ghost.width,ghost.height],camera:s.getVideoTracks()[0]?.getSettings?.().zoom})
  }
  worker=new Worker(new URL('./photo-worker.js?v=6512',import.meta.url),{type:'module'})
  worker.onerror=e=>{log('worker-error',{message:e.message});msg('Ошибка Worker. Снимок сохранён.');$('shot65').disabled=false}
  worker.onmessage=({data:m})=>{
   clearTimeout(timeout);log('worker-'+m.kind,{result:m});$('shot65').disabled=false
   if(m.kind==='error'){msg('Ошибка обработки · '+m.error);return}
   if(m.kind==='anchor'){msg(kind==='G0'?'3/3 · Кадр и Worker готовы · '+m.featureCount+' признаков. Скачайте ZIP.':'2/3 · Сдвиньте фото пальцем или измените масштаб. Затем «Снять»');return}
   msg('3/3 · '+m.n+' из '+m.matches+' совпадений · '+(m.accepted?'кадры похожи':'слабое совпадение')+' · без коррекции AR')
   t.add(performance.now(),{action:'photo-match',details:m},true)
  }
  const send=(kind,p,photoId)=>{worker.postMessage({kind,pixels:p.pixels,w:p.w,h:p.h,pose:{photoId,projection:null}});timeout=setTimeout(()=>{if(current===epoch){log('worker-timeout');msg('Worker не ответил. Выгрузите ZIP.');stop()}},8000)}
  if(kind==='Ghost'){const id=capture(t,{...ref,composite:undefined,overlay:undefined},'reference',ref.pose,ref.points);send('anchor',ref,id)}
  else{$('shot65').disabled=false;msg('2/3 · Наведите на предмет с деталями и нажмите «Снять»')}
  $('shot65').onclick=()=>{
   $('shot65').disabled=true;const requested=performance.now();let used=false
   const grab=async(_,meta={})=>{
    if(used||epoch!==current)return;used=true
    try{
     const readAt=performance.now(),isGhost=kind==='Ghost',overlayState=isGhost?transform65():null
     const p=snapshot(video,meta,isGhost?Math.max(ref.w,ref.h):640,isGhost)
     if(isGhost){
      paint65()
      p.composite=await new Promise(ok=>ghost.toBlob(ok,'image/png'))
      if(!p.composite)log('overlay-error',{message:'PNG недоступен'})
     }
     p.color=await p.color;if(current!==epoch)return
     if(kind==='Ghost'&&(ref.w!==p.w||ref.h!==p.h)){log('geometry-error',{reference:[ref.w,ref.h],stream:[p.width,p.height]});msg((p.width>p.height)!==(ref.w>ref.h)?'Поверните телефон как при съёмке эталона и повторите снимок.':'Разные пропорции кадра. Выберите эталон с тем же форматом камеры.');$('shot65').disabled=false;return}
     const id=capture(t,{...p,overlay:overlayState,requested,readAt,encodedAt:performance.now()},kind==='G0'?'anchor':'match',null,[])
     $('checkPreview').replaceChildren(gray(p));log('photo-capture',{id,source:p.source,quality:p.quality,meta,requested,readAt,overlay:overlayState,edges:$('edges65').checked})
     send(kind==='G0'?'anchor':'match',p,id)
    }catch(e){fail(e)}
   }
   video.requestVideoFrameCallback?.(grab);setTimeout(grab,240)
  }
 }catch(e){fail(e)}
}
function bind(id,fn){$(id).onclick=async()=>{try{await fn()}catch(e){msg(e.message)}}}
bind('archiveOpen',async()=>{dialog.showModal();await refresh()})
bind('archiveHome',$('archiveOpen').onclick)
bind('checkCamera',()=>start('G0'));bind('ghostStart',()=>start('Ghost'))
bind('stopCheck',async()=>{stop();await refresh()})
bind('deleteOne',async()=>{if(confirm('Удалить выбранную сессию и её фото с телефона?')){await erase($('archiveSelect').value);await refresh()}})
$('archiveSelect').onchange=()=>load().catch(e=>msg(e.message))
bind('closeArchive',()=>dialog.close());dialog.onclose=stop
window.addEventListener('pagehide',stop)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&t)stop()})
for(const id of ['fullDiagnostics','fullDiagnosticsHome','fullDiagnosticsLive','zipLab','zipFloor','zipArchive','singleZip','zipWarm']){
 const b=$(id);if(!b)continue
 b.onclick=async()=>{if(b.disabled)return;const title=b.textContent;b.disabled=true;b.textContent='Собираю ZIP…'
 try{await downloadAll(id==='singleZip'?$('archiveSelect').value:undefined);b.textContent='✓ ZIP · Загрузки'}
 catch(e){alert(e.message);b.textContent=title}
 finally{b.disabled=false;setTimeout(()=>{b.textContent=title},3000)}}
}
let replayWorker
$('replay65').onclick=()=>{
 if(replayWorker){replayWorker.terminate();replayWorker=null;$('replay65').textContent='Повторить анализ';msg('Анализ остановлен');return}
 if(photos.length<2){msg('Выберите запись с двумя или более снимками');return}
 const id=selected.id
 try{
  const w=replayWorker=new Worker(new URL('./replay65.js?v=6512',import.meta.url),{type:'module'})
  $('replay65').textContent='Остановить анализ'
  const finish=()=>{w.terminate();replayWorker=null;$('replay65').textContent='Повторить анализ'}
  w.onerror=e=>{msg('Сбой анализа · '+e.message);finish()}
  w.onmessage=async({data})=>{
   if(data.step){msg('Сравниваю кадры · '+data.step+' / '+data.count);return}
   finish()
   if(data.error){msg(data.error);return}
   const runs=data.results,ok=runs.filter(r=>r.accepted).length
   try{
    const {appendReplay}=await import('./diagnostic.js?v=6512')
    await appendReplay(id,runs)
    msg('Сравнений '+runs.length+' · уверенных по 2D '+ok+'. Результат добавлен в ZIP. Коррекции отключены.')
   }catch(e){msg(e.message)}
  }
  w.postMessage(photos.map(({id,w,h,pixels,pose})=>({id,w,h,pixels,pose})))
 }catch(e){msg(e.message);replayWorker=null}
}
dialog.addEventListener('close',()=>{if(replayWorker)$('replay65').click()})
