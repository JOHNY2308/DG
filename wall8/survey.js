export function makeSurvey($,session,viewer,ref,layer){
 const toggle=$('surveyToggle'),save=$('surveySave'),info=$('surveyInfo'),hud=$('surveyHUD'),count=$('surveyCount')
 const pin=$('pinAB'),tip=$('surveyTip'),finish=$('surveyFinish')
 let kind='measure'
 function promptStep(){
  tip.textContent=kind==='survey'?'Медленно ведите прицел по полу. Для просмотра точек нажмите «Завершить».':first?(kind==='drift'?'Пройдите круг. Наведитесь на тот же угол и нажмите «Точка Б».':'Наведитесь на вторую точку и нажмите «Точка Б».'):result?(kind==='drift'?'А–Б показывает смещение. Чем ближе к нулю, тем лучше.':'А–Б — расстояние. Плюс означает, что Б выше А.'):(kind==='drift'?'Выберите заметный угол. Наведите прицел и нажмите «Точка А».':'Наведите прицел на начало отрезка и нажмите «Точка А».')
 }
 const card=$('surveyResult'),review=$('surveyReview'),value=$('surveyValue'),meaning=$('surveyMeaning')
 let pair=null
 review.hidden=true
 function display(){
  $('panel').close()
  if(!card.open)card.show()
  card.scrollTop=0
 }
 function finishTest(){stop();display()}
 finish.onclick=finishTest
 review.onclick=display
 $('surveyClose').onclick=()=>card.close()
 $('surveyExit').onclick=()=>{card.close();$('back').click()}
 $('surveyAgain').onclick=()=>toggle.onclick(kind)
 $('surveyExport').onclick=()=>save.onclick()
 let current=null,first=null,stamp=0,result=''
 pin.onclick=()=>{
  if(!current||performance.now()-stamp>500){count.textContent='Наведите на поверхность';return}
  if(!first){pair=null;first=current;result='А отмечена';pin.textContent='Точка Б';promptStep();return}
  const dx=current.x-first.x,dy=current.y-first.y,dz=current.z-first.z
  pair={a:first,b:current,d:Math.hypot(dx,dy,dz),dy,flat:Math.hypot(dx,dz)}
  result='А–Б '+Math.hypot(dx,dy,dz).toFixed(2)+' м · Δh '+(dy>=0?'+':'')+dy.toFixed(2)+' м'
  first=null;pin.textContent='Точка А';promptStep();count.textContent=result
 }
 let source=null,last=-Infinity,points=[],generation=0
 $('surveyBox').hidden=false
 save.disabled=true;info.textContent='До 10 000 точек за сеанс';toggle.textContent='Начать замер';toggle.disabled=false
 const plot=$('surveyPlot')
 plot.hidden=true
 function preview(){
  if(!points.length||!plot.getContext)return
  const g=plot.getContext('2d')
  plot.hidden=false;g.clearRect(0,0,320,180)
  const bounds=k=>[Math.min(...points.map(p=>p[k])),Math.max(...points.map(p=>p[k]))]
  const [x,X]=bounds('x'),[y,Y]=bounds('y'),[z,Z]=bounds('z')
  const scale=Math.min(300/Math.max(.1,X-x),160/Math.max(.1,Z-z))
  for(const p of points){
   g.fillStyle='hsl(165 90% '+(35+60*(p.y-y)/Math.max(.1,Y-y))+'%)'
   g.fillRect(158+(p.x-(x+X)/2)*scale,88+(p.z-(z+Z)/2)*scale,4,4)
  }
 }
 function stop(){
  layer?.clear();tip.hidden=finish.hidden=true
  if(!source)return
  plot.hidden=true;review.hidden=false
  $('surveyExport').hidden=!points.length
  $('surveyTitle').textContent=kind==='survey'?'Поверхности сверху':kind==='drift'?'Проверка дрейфа':'Расстояние А–Б'
  const m=n=>n.toFixed(2).replace('.',',')+' м'
  if(kind==='survey'&&points.length){
   preview()
   const span=k=>{const a=points.map(p=>p[k]);return m(Math.max(...a)-Math.min(...a))}
   value.textContent='Точек: '+points.length+' · охват '+span('x')+' × '+span('z')
   meaning.textContent='Квадраты показывают места, куда попадал прицел. Светлые точки выше, тёмные ниже. Разница высот '+span('y')+'. Пустые участки не измерены. Схема не меняет парк.'
  }else if(pair&&kind==='drift'){
   value.textContent='Расхождение '+(pair.d<.005?'менее 0,5 см':(pair.d*100).toFixed(1).replace('.',',')+' см')
   meaning.textContent='По горизонтали '+m(pair.flat)+', по вертикали '+m(Math.abs(pair.dy))+'. Если вы отметили одно и то же место, чем ближе результат к нулю, тем лучше. Влияет и точность наведения. Поворот компаса здесь не измеряется.'
  }else if(pair){
   value.textContent=m(pair.d)+' по прямой'
   meaning.textContent='По горизонтали '+m(pair.flat)+'. '+(Math.abs(pair.dy)<.005?'А и Б на одной высоте в пределах 0,5 см.':'Б '+(pair.dy>0?'выше':'ниже')+' А на '+m(Math.abs(pair.dy))+'.')+' Для проверки сравните с рулеткой.'
  }else{
   value.textContent=first?'Отмечена только точка А':'Нет замера'
   meaning.textContent=kind==='survey'?'Повторите сканирование при хорошем свете. Направьте камеру на пол с рисунком.':'Повторите тест и нажмите обе кнопки по очереди — сначала «Точка А», затем «Точка Б».'
  }
  pin.hidden=true;current=null;first=null;generation++;source?.cancel();source=null;hud.hidden=true;toggle.disabled=false;toggle.textContent='Начать новый замер'
  info.textContent=value.textContent
 }
 ref.addEventListener?.('reset',stop)
 toggle.onclick=async(mode)=>{
  if(source)return finishTest()
  if(points.length&&!card.open&&!confirm('Начать заново? Предыдущие точки будут удалены из памяти.'))return
  const serial=++generation;toggle.disabled=true
  try{
   const next=await session.requestHitTestSource({space:viewer})
   if(serial!==generation){next.cancel();return}
   card.close();review.hidden=true;pair=null;plot.hidden=true;source=next;points=[];result='';kind=typeof mode==='string'?mode:'measure';tip.hidden=finish.hidden=false;promptStep();pin.hidden=kind==='survey';pin.textContent='Точка А';save.disabled=true;toggle.disabled=false;toggle.textContent='Остановить замер'
   count.textContent='Ищу поверхность';hud.hidden=false;$('panel').close()
  }catch{if(serial===generation){stop();info.textContent='Поверхности недоступны на этом устройстве';$('xrHint').textContent=info.textContent}}
 }
 save.onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({space:'XR local',units:'m',kind,pair,points})],{type:'application/json'}))
  a.download='park-xyz-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 return {stop(){stop();card.close()},tick(frame,t){
  if(!source||t-last<160)return
  last=t
  const p=frame.getHitTestResults(source)[0]?.getPose(ref)?.transform.position
  if(!p){current=null;count.textContent='Нет поверхности';tip.textContent='Наведите на освещённый участок с рисунком. Медленно сместите телефон вбок.';return}
  if(!current)promptStep()
  const {x,y,z}=p,b=points.at(-1)
  if(![x,y,z].every(Number.isFinite))return
  current={x,y,z};stamp=performance.now()
  if(!b||Math.hypot(x-b.x,y-b.y,z-b.z)>.08){points.push({x,y,z,t});if(kind==="survey")layer?.hit(current)}
  save.disabled=false;info.textContent=count.textContent=('Точек · '+points.length)+(result?' · '+result:'')
  if(points.length>=10000)finishTest()
 }}
}
