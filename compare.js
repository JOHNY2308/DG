import {findRun} from './engine-compare.js?v=641'
const $=id=>document.getElementById(id)
const data=[null,null], f=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—'
const rows=[
 ['Версия',r=>r.version],['Исходный путь A→Б, м',r=>f(r.source?.out)],['После поправок A→Б, м',r=>f(r.accepted.out)],
 ['Обратно Б→А, м',r=>f(r.accepted.back)],['Ошибка 2 м, см',r=>f((r.accepted.out-r.expected)*100,1)],
 ['Исходный возврат, см',r=>f(r.source?.closure*100,1)],['Возврат после поправок, см',r=>f(r.accepted.closure*100,1)],
 ['Вертик. дрейф, см',r=>f(r.accepted.height*100,1)],['Поворот при возврате, °',r=>f(r.accepted.rotation,1)],
 ['Гориз. FOV, °',r=>f(r.optics?.fovX,1)],['Вертик. FOV, °',r=>f(r.optics?.fovY,1)],['Буфер, px',r=>r.buffer?.join(' × ')||'—'],
 ['Частота motion браузера, Гц',r=>f(r.motionHz,1)],['Гироскоп (3 замера)',r=>r.gyro+'/3'],['Ускорение (3 замера)',r=>r.accel+'/3']
]
function draw(){
 const body=$('results');body.replaceChildren()
 for(const [name,get] of rows){
  const tr=document.createElement('tr')
  for(const value of [name,...data.map(r=>r?get(r):'—')]){
   const td=document.createElement('td');td.textContent=value??'—';tr.append(td)
  }body.append(tr)
 }
}
for(const [i,id,status,engine] of [[0,'google','gStatus','webxr'],[1,'wall','wStatus','8thwall']]){
 $(id).onchange=async()=>{
  data[i]=null
  try{
   const log=JSON.parse(await $(id).files[0].text()),r=findRun(log)
   if(!r)throw Error('Нет завершённого теста 2 м')
   if(r.engine!==engine)throw Error('Выберите журнал нужного движка')
   data[i]=r;$(status).textContent='Загружен · '+r.version
  }catch(e){$(status).textContent=e.message}
  draw()
 }
}draw()
