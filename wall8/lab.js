import {requestScan} from './scan65.js?v=6512'
export const methods=[
['Метрический масштаб','Проверьте 2 м с Absolute вместо Responsive.'],
['Две высоты','До старта измерьте высоту объектива в двух положениях. Калибруем все три оси.'],
['Обновляемые опоры','Идите медленно вдоль стены с деталями. Сравните с №5. Сдвиги теперь суммируются в журнале.'],
['Замыкание траектории','Нужно повторно узнавать место после исчезновения точек. Сравнения одних ID недостаточно.'],
['Фиксированные опоры','Покажите фактурный участок, отойдите и вернитесь к нему.'],
['RANSAC для сдвига','Подавляет выбросы среди общих точек. Поворот и масштаб не меняет.'],
['Сначала измерить пол','При старте подтвердите сетку. Не назначает точку центром ТИ.'],
['Сверка с гироскопом','В демо сочетание только №7 и №8 включает поправку поворота. В остальных режимах только диагностика.'],
['Поправка по 2 м','Нажмите «Тест 2 м», пройдите А–Б–А–Б. Примените поправку вручную.'],
['Стабилизация высоты пола','При поиске пола берём медиану замеров одной поверхности. После подтверждения уровень фиксирован.'],
['Ключевые кадры','Нужно синхронизировать кадры камеры и позы. Запись изображения пока не ведётся.'],
['ORB','Нужны ключевые кадры и проверка скорости на телефоне.'],
['PnP','Нужны проверенные пары пикселей и точек пространства.'],
['Фильтр Калмана','Сначала нужно оценить шум и зависимость измерений движка и датчиков.'],
['Удержание в покое','Остановитесь на 5 с. При тихих датчиках удерживает позицию в пределах 1,5 см.'],
['Компенсация задержки','Нужно установить время экспозиции относительно данных датчиков.'],
['One Euro','Медленно сдвиньте телефон, затем резко. Сравните дрожание и задержку.'],
['Цепочка якорей','Нужны координаты контрольных мест и надёжная передача привязки между ними.'],
['ArUco','Доступно вручную через поиск по коду. Для автоматической коррекции нужны установленные метки и их ориентация.'],
['Собственная одометрия','Это отдельный движок со своим трекингом и калибровкой камеры.'],
['Нативный пол Y=0','Без расчётной высоты и поправок.'],
['Фиксированный XYZ','ТИ использует исходную высоту подтверждённой точки.'],
['Контроль 360°','GPS выключен, север фиксирован, три неподвижные метки.'],
['Photo Anchor','Сравнение двух кадров без коррекции сцены.'],
['Photo Sphere','12 направлений, локальное сравнение.'],
['Multi-position','Кадры из трёх позиций, локальное сравнение.']
]
export const available=[1,2,3,5,6,7,8,9,10,15,17,21,22,23,24,25,26]
export function toggle(ids,id,on,solo){
 let next=ids.filter(n=>n!==id)
 if(!on)return next
 if(solo)return [id]
 for(const group of [[3,5,6],[15,17]])if(group.includes(id))next=next.filter(n=>!group.includes(n))
 return next.concat(id).sort((a,b)=>a-b)
}
const key='dg-wall8-lab-640'
export function prefs(){
 try{
 const p=JSON.parse(globalThis.localStorage?.getItem(key))
 if(p?.active&&Array.isArray(p.ids))return {active:true,solo:p.solo!==false,ids:p.ids.filter(n=>available.includes(n)).reduce((a,n)=>toggle(a,n,true,p.solo!==false),[])}
 }catch{}
 return {active:false,ids:[],solo:true}
}
export function mount(){
 const el=id=>document.getElementById(id)
 if(!el('labRows')?.querySelectorAll)return
 let p=prefs()
 function show(save=true){
 if(save)try{localStorage.setItem(key,JSON.stringify(p))}catch{}
 el('labSolo').checked=p.solo
 el('labActive').textContent=!p.active?'Обычные настройки':p.ids.length?'Тест · № '+p.ids.join(', '):'Контроль · без поправок'
 el('labLabel').textContent=el('labActive').textContent
 el('labRows').innerHTML=methods.map(([name,help],i)=>'<label><span>'+(i+1)+' · '+name+'</span>'+(available.includes(i+1)?'<input type="checkbox" value="'+(i+1)+'" '+(p.ids.includes(i+1)?'checked':'')+'>':'<small>'+(i===18?'Вручную':'Отложено')+'</small>')+'<small>'+help+'</small></label>').join('')
 }
 el('labRows').onchange=e=>{const n=Number(e.target.value);if(available.includes(n)){p.active=true;p.ids=toggle(p.ids,n,e.target.checked,p.solo);show()}}
 el('labSolo').onchange=e=>{p.solo=e.target.checked;if(p.solo)p.ids=p.ids.slice(-1);show()}
 el('labOff').onclick=()=>{p={active:true,ids:[],solo:true};show()}
 el('labNormal').onclick=()=>{p={active:false,ids:[],solo:true};show();el('labMenu').close()}
 function run(ids,scan=null){
  const start=el('xrStart')
  if(start.disabled||typeof start.onclick!=='function'){
   el('customWarning').textContent=el('labWarning').textContent=el('xrStatus').textContent||'Камера ещё не готова. Повторите через несколько секунд.'
   return
  }
  if(ids)p={active:true,solo:false,ids}
  show()
  if(prefs().active!==p.active||JSON.stringify(prefs().ids)!==JSON.stringify(p.ids)){
   el('customWarning').textContent=el('labWarning').textContent='Браузер не сохранил настройки. Разрешите хранение данных сайта.'
   return
  }
  el('labMenu').close()
  requestScan(scan);start.onclick('laboratory')
 }
 for(const [id,ids] of [['runSphere',[7,23,25]],['runMulti',[7,23,26]],['runPhoto',[7,23,24]],['runTurnControl',[7,23]],['runNative',[1,21]],['runResponsive',[21]],['runRansac',[7]],['runXYZ',[7,22]],['runMetricFloor',[2,7]]])if(el(id))el(id).onclick=()=>run(ids)
 if(el('captureSphere'))el('captureSphere').onclick=()=>run([7,23,25],'PhotoSphere')
 if(el('captureWalk'))el('captureWalk').onclick=()=>run([7,23,26],'Park Scanner')
 if(el('runStable'))el('runStable').onclick=()=>run([7,10])
 if(el('runTurn'))el('runTurn').onclick=()=>run([7,8])
 el('runPair').onclick=()=>run([6,7])
 el('runFloor').onclick=()=>run([7])
 el('runMedian').onclick=()=>run([6,7,10])
 el('runCustom').onclick=()=>run()
 el('labOpen').onclick=()=>{el('customWarning').textContent=el('labWarning').textContent='';el('labMenu').showModal();el('labMenu').scrollTop=0}
 el('labClose').onclick=()=>el('labMenu').close()
 show(false)
}
export function verticalFit(a,b,c,hi,lo){
 const d=(a+c)/2-b,k=(hi-lo)/d
 return [a,b,c,hi,lo,k].every(Number.isFinite)&&hi<=2.3&&lo>=.25&&hi-lo>=.45&&Math.abs(a-c)<.08&&k>=.55&&k<=1.8?k:null
}
export function planeMedian(){
 let ys=[]
 return m=>{
 if(!m){ys=[];return m}
 const y=m.hit.y
 if(Math.abs(y-ys.at(-1))>.08)ys=[]
 ys.push(y);ys=ys.slice(-7)
 return {...m,hit:{...m.hit,y:[...ys].sort((a,b)=>a-b)[ys.length>>1]}}
 }
}
export function motionFilter(ids){
 let last,raw,t,speed=0,quiet=0
 return (p,now,imu)=>{
 const dt=(now-t)/1000;t=now
 const jump=last?Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z):0
 if(!last||!(dt>0&&dt<.2)||jump>.16){quiet=speed=0;last=raw={...p};return p}
 if(ids.includes(15)){
 const still=imu?.gyro&&imu?.accel&&now-imu.time<150&&Math.hypot(...imu.gyro)<2&&Math.hypot(...imu.accel)<.12
 quiet=still?quiet+dt:0
 if(quiet>.25&&jump<.015)return {...last}
 }
 if(ids.includes(17)){
 const v=Math.hypot(p.x-raw.x,p.y-raw.y,p.z-raw.z)/dt
 const alpha=f=>1/(1+1/(2*Math.PI*f*dt))
 speed+=alpha(1)*(v-speed)
 const k=alpha(3+12*speed)
 raw={...p}
 for(const a of ['x','y','z'])p[a]=last[a]+k*(p[a]-last[a])
 }
 last={...p};return p
 }
}
export function gyroCheck(){
 let prev
 return (q,t,imu)=>{
 const old=prev;prev=q?{q:{...q},t}:null
 if(!old||!q||!imu?.gyro||t-imu.time>150||t<=old.t||t-old.t>150)return null
 const dot=Math.abs(['x','y','z','w'].reduce((n,k)=>n+old.q[k]*q[k],0))
 return {cameraDegSec:2*Math.acos(Math.min(1,dot))*180000/Math.PI/(t-old.t),gyroDegSec:Math.hypot(...imu.gyro)}
 }
}
export function heights(session,done,record){
 const el=id=>document.getElementById(id),box=el('twoLevels')
 let samples=[],taken=[],stamp=0,ended=false,hi,lo
 box.hidden=false
 const text=s=>el('levelHelp').textContent=s
 function reset(){taken=[];samples=[];text('Держите объектив на верхней отметке. Смотрите на фактурную стену.')}
 function finish(){if(ended)return;ended=true;box.hidden=true;done()}
 reset()
 session.addEventListener('end',()=>{box.hidden=true;ended=true},{once:true})
 el('levelSkip').onclick=finish
 el('levelReset').onclick=reset
 el('levelTake').onclick=()=>{
 if(samples.length<8||performance.now()-stamp>200||Math.max(...samples)-Math.min(...samples)>.035){text('Удерживайте телефон неподвижно на '+(taken.length===1?'нижней':'верхней')+' отметке.');return}
 if(!taken.length){
 hi=Number(el('levelHi').value)/100;lo=Number(el('levelLo').value)/100
 if(!(hi<=2.3&&lo>=.25&&hi-lo>=.45)){text('Введите высоты от 25 до 230 см с разницей от 45 см.');return}
 }
 taken.push([...samples].sort((a,b)=>a-b)[4]);samples=[]
 if(taken.length<3){text(taken.length===1?'Опустите объектив до '+lo*100+' см. Сохраните направление.':'Верните объектив на '+hi*100+' см.');return}
 const k=verticalFit(...taken,hi,lo)
 record('Две высоты',{taken,hi,lo,k})
 if(!k||!session.setVertical(k,hi)){const values=taken.map(v=>Math.round(v*100)).join('/');reset();text('Замеры расходятся: верх/низ/верх '+values+' см. Повторите с верхней отметки.');return}
 finish()
 }
 return p=>{
 if(ended)return
 if(!p||performance.now()-stamp>400){if(taken.length)reset();samples=[];stamp=performance.now();if(!p)return}
 stamp=performance.now();samples.push(p.y);samples=samples.slice(-8)
 }
}