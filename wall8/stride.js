const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function evaluate([start,b,back,end]){
 const first=gap(start,b),second=gap(back,end),drift=gap(start,back),repeat=gap(b,end)
 const mean=(first+second)/2
 const factor=2/mean
 const ok=Number.isFinite(factor)&&factor>=.5&&factor<=5&&Math.max(drift,repeat,Math.abs(first-second))<=mean*.15
 return {first,second,drift,repeat,ok,factor}
}
export function scaled(p,pivot,k){
 return {x:pivot.x+(p.x-pivot.x)*k,y:p.y,z:pivot.z+(p.z-pivot.z)*k}
}
export function setupStride(session,record){
 const $=id=>document.getElementById(id)
 const open=$('strideOpen'),box=$('strideBox'),step=$('strideStep'),note=$('strideNote')
 const prompts=['Отмерьте 2 м по прямой. Встаньте в начале. Держите телефон перед собой на одной высоте.','Пройдите до конца 2 м. Остановитесь над отметкой.','Вернитесь в начало. На отметке держите телефон как в начале.','Ещё раз пройдите те же 2 м.','Вернитесь в начало, чтобы применить поправку.']
 const labels=['Я в начале','Я в конце','Я снова в начале','Я снова в конце','Проверить и применить']
 let points=[],result=null,latest=null,stamp=0,applying=false
 function close(){box.hidden=true;open.hidden=false;points=[];result=null;applying=false}
 function prompt(){note.textContent=prompts[points.length];step.textContent=labels[points.length]}
 function retry(msg){points=[];result=null;note.textContent=msg;step.textContent='Начать заново';step.onclick=begin}
 function begin(){close();open.hidden=true;box.hidden=false;step.onclick=measure;prompt()}
 function measure(){
  if(!latest||performance.now()-stamp>400){retry('Нет свежих данных камеры.');return}
  if(points.length===4){
   if(gap(points[0],latest)*result.factor>.30){retry('Старт сместился больше чем на 30 см. Поправка отменена.');return}
   session.correctStride(result.factor)
   record('Поправка движения',{...result,points})
   applying=true;note.textContent='Поправка ×'+result.factor.toFixed(2)+' до выхода из AR. Пройдите 2 м ещё раз и повторите проверку.'
   step.textContent='Готово';step.onclick=close;return
  }
  points.push({...latest});prompt()
  if(points.length===4){
   result=evaluate(points);record('Проверка 2 м',result)
   const summary='Камера измерила '+result.first.toFixed(2)+' и '+result.second.toFixed(2)+' м. '
   if(!result.ok){retry(summary+'Нестабильное движение. Поправка не применена.');return}
   note.textContent=summary+prompts[4]+' ×'+result.factor.toFixed(2)
  }
 }
 open.hidden=false;open.onclick=begin
 $('strideCancel').onclick=close
 session.addEventListener('end',()=>{close();open.hidden=true},{once:true})
 return (p)=>{
  latest=p;stamp=performance.now()
  if(!box.hidden&&!applying){
   if(!p&&points.length)retry('Трекинг прервался. Замер остановлен.')
   $('strideDistance').textContent=p&&points.length?'От старта '+gap(points[0],p).toFixed(2)+' м':''
  }
 }
}
