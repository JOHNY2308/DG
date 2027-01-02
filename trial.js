import {distance} from './core.js?v=641'
const el=id=>document.getElementById(id),T=window.THREE
const park=JSON.parse(sessionStorage.getItem('dg-trial8')||'null')||{holes:[]}
el('park').textContent=park.holes.length?park.name:'Выберите парк в главном меню для теста на местности.'
park.holes.forEach((h,i)=>el('choice').add(new Option('ТИ '+h.number+' → корзина · '+Math.round(distance(h.tee,h.basket))+' м',i)))
let running=false,ready=false,origin,world,camera,hole,length,timer,failed=false
function stop(){
 clearTimeout(timer)
 if(running){running=false;try{XR8.stop()}catch{}}
}
function fail(msg){
 if(failed)return
 failed=true;stop()
 for(const id of ['panel','aim','view'])el(id).hidden=true
 el('setup').hidden=false
 el('error').textContent=msg+' Вернитесь в меню для обычной игры.'
 el('start').textContent='Попробовать снова'
 el('start').disabled=false
 el('start').onclick=()=>location.reload()
}
window.addEventListener('pagehide',stop)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ready&&running)fail('Тест приостановлен. После возврата нужна новая привязка.')})
function mesh(shape,color,x,y,z,opacity=1){
 const m=new T.Mesh(shape,new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1}))
 m.position.set(x,y,z);world.add(m);return m
}
function align(){
 if(!ready||!running)return
 if(origin){origin=null;world.clear();el('lock').textContent='Совместить с корзиной';return}
 const f=camera.getWorldDirection(new T.Vector3())
 if(Math.hypot(f.x,f.z)<.35){el('info').textContent='Поднимите телефон';return}
 origin=camera.position.clone()
 world.position.copy(origin);world.position.y-=Number(el('height').value)
 world.rotation.y=Math.atan2(-f.x,-f.z)
 const y=(hole?.basketHeight??0)-(hole?.teeHeight??0)
 const lime=0xc5ff42,cyan=0x31ecff
 mesh(new T.BoxGeometry(1.5,.025,3),lime,0,0,0,.32)
 for(const x of [-.75,.75])mesh(new T.BoxGeometry(.045,.035,3),lime,x,0,0)
 for(const z of [-1.5,1.5])mesh(new T.BoxGeometry(1.5,.035,.045),lime,0,0,z)
 mesh(new T.CylinderGeometry(.035,.035,1.4),cyan,0,y+.7,-length)
 mesh(new T.CylinderGeometry(.35,.27,.22,24),cyan,0,y+.78,-length,.85)
 for(const r of [.31,.65])mesh(new T.CylinderGeometry(r,r,12,24),cyan,0,y+6,-length,r<.4?.32:.12)
 mesh(new T.TorusGeometry(.34,.045,8,32),cyan,0,y+1.4,-length).rotation.x=Math.PI/2
 el('lock').textContent='Заново с ТИ'
}
el('lock').onclick=align
let last=0
const lab={
 name:'disc-golf-trial',
 onStart(){
  const xr=XR8.Threejs.xrScene()
  camera=xr.camera;camera.far=1000
  world=new T.Group();xr.scene.add(world)
  el('setup').hidden=true;el('panel').hidden=false;el('aim').hidden=false
  el('lock').disabled=true;el('info').textContent='Медленно поводите телефоном из стороны в сторону'
 },
 onUpdate({processCpuResult}){
  if(!running||!camera)return
  const pose=processCpuResult?.reality
  if(!pose?.position||pose.trackingStatus==='LIMITED'||pose.trackingStatus==='NOT_AVAILABLE'){
   world.visible=false;el('lock').disabled=true;el('info').textContent='Ищу ориентиры. Наведите камеру на контрастные детали.';return
  }
  clearTimeout(timer);ready=true;world.visible=true;el('lock').disabled=false
  if(performance.now()-last<150)return
  last=performance.now()
  const p=camera.position
  el('info').textContent=origin?'От ТИ '+Math.hypot(p.x-origin.x,p.z-origin.z).toFixed(1)+' м · пройдите пару шагов и вернитесь к старту':hole?'Совместите крест с реальной корзиной №'+hole.number:'Наведите крест вперёд. Корзина появится в 3 м.'
 },
 onCameraStatusChange({status}){if(status==='failed')fail('Камера недоступна.')},
 onException(e){console.error(e);fail('Ошибка движка или разрешений.')}
}
function init(){
 if(failed||!window.XR8)return
 clearTimeout(timer)
 const start=el('start')
 start.disabled=false;start.textContent='Включить камеру'
 start.onclick=async()=>{
  if(!el('height').value||!el('height').reportValidity())return
  hole=park.holes[Number(el('choice').value)]
  length=hole?distance(hole.tee,hole.basket):3
  start.disabled=true;start.textContent='Запуск…'
  try{
   running=true
   XR8.XrController.configure({scale:'absolute'})
   XR8.addCameraPipelineModules([XR8.GlTextureRenderer.pipelineModule(),XR8.Threejs.pipelineModule(),XR8.XrController.pipelineModule(),lab])
   el('view').hidden=false
   timer=setTimeout(()=>fail('Нет устойчивого трекинга. Проверьте свет и разрешения.'),45000)
   const resize=()=>{el("view").width=innerWidth;el("view").height=innerHeight};resize();window.addEventListener("resize",resize);await XR8.run({canvas:el('view')})
  }catch(e){console.error(e);fail('Запуск не удался. Проверьте доступ к камере и движению.')}
 }
}
timer=setTimeout(()=>fail('Движок не загрузился.'),30000)
if(window.XR8)init();else window.addEventListener('xrloaded',init,{once:true})
