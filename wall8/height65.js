const clamp=n=>Math.round(n)
const fmt=n=>(n>0?'+':'')+n+' см'
export function heightControl(id,storage){
 const key='dg.wall8.visualHeight.v1.'+encodeURIComponent(id)
 let values={},draft=null
 try{values=JSON.parse(storage().getItem(key)||'{}')||{};if(typeof values!=='object'||Array.isArray(values))values={}}catch{}
 function read(k){return Number.isInteger(values[k])?clamp(values[k]):0}
 function value(k){return draft?.key===k?draft.cm:read(k)}
 const offset=(hole,kind)=> (value('park')+(kind==='tee'?value('tees')+value('tee-'+hole):0))/100
 return {offset,snapshot(hole){return {scopeCm:{park:value('park'),tees:value('tees'),single:hole==null?null:value('tee-'+hole)},savedCm:{park:read('park'),tees:read('tees'),single:hole==null?null:read('tee-'+hole)},teeMeters:hole==null?null:offset(hole,'tee'),basketMeters:offset(hole,'basket'),draft:draft?{...draft}:null}},begin(k){draft={key:k,cm:read(k)};return draft.cm},
 change(n){if(draft&&Number.isFinite(n))draft.cm=clamp(n);return draft?.cm},
 cancel(){draft=null},
 save(){
  if(!draft)return
  const next={...values,[draft.key]:draft.cm}
  if(!draft.cm)delete next[draft.key]
  storage().setItem(key,JSON.stringify(next));values=next;draft=null
 }}
}
export function attachHeight({id,state,record,projectHeight}){
 const c=heightControl(id,()=>localStorage),$=s=>document.getElementById(s)
 const dialog=$('height65'),open=$('height65Open')
 if(!dialog?.showModal||!open)return c
 const scope=$('height65Scope'),pad=$('height65Pad'),help=$('height65Help')
 let num,cm=0,drag=null
 function preview(n){
  if(!Number.isFinite(n))n=cm
  cm=c.change(n)
  $('height65Value').textContent=fmt(cm)
  $('height65Input').value=String(cm)
  const total=Math.round(c.offset(num,'tee')*100)
  help.textContent='Итого ТИ '+num+' · '+fmt(total)+'  /  Корзины · '+fmt(Math.round(c.offset(num,'basket')*100))
  pad.setAttribute('aria-valuenow',String(cm))
 }
 function start(){
  drag=null
  preview(c.begin(scope.value==='single'?'tee-'+num:scope.value))
 }
 // A viewport rotation can suppress the compatibility click immediately after a drag.
 for(const b of dialog.querySelectorAll?.('button')||[]){
  let press
  b.ontouchstart=e=>{press=e.touches.length===1?e.touches[0]:null}
  b.ontouchend=e=>{
   const end=e.changedTouches[0]
   if(!press||!end||!e.cancelable||Math.hypot(end.clientX-press.clientX,end.clientY-press.clientY)>9)return
   press=null;e.preventDefault();b.click()
  }
 }
 open.disabled=false
 open.onclick=()=>{
  const h=state().hole
  if(!h)return
  num=h.number
  scope.options[0].textContent='Только ТИ '+num
  scope.selectedIndex=0
  $('panel').close()
  start();dialog.showModal()
  record('height-open',{id,num})
 }
 scope.onchange=start
 pad.onpointerdown=e=>{
  if(drag||!e.isPrimary)return
  pad.setPointerCapture(e.pointerId);drag={id:e.pointerId,y:e.clientY,startY:e.clientY,cm,before:c.snapshot(num),projection:true};record('height-drag-start',{id,num,scope:scope.value,before:drag.before})
 }
 pad.onpointermove=e=>{if(drag?.id===e.pointerId){const dy=e.clientY-drag.y;const delta=projectHeight?.(dy);if(!Number.isFinite(delta)){drag.projection=false;if(projectHeight){help.textContent='Не вижу ТИ для точного жеста. Наведите камеру на ТИ или используйте кнопки/число.';drag.y=e.clientY;return}}preview(cm+(Number.isFinite(delta)?delta:-dy/3));drag.y=e.clientY}}
 function endDrag(reason){if(!drag)return;record('height-drag-end',{id,num,scope:scope.value,before:drag.before,after:c.snapshot(num),pixels:drag.y-drag.startY,projection:drag.projection,reason});drag=null}
 pad.onpointerup=e=>{if(drag?.id===e.pointerId)endDrag('release')}
 pad.onpointercancel=e=>{if(drag?.id===e.pointerId)endDrag('cancel')}
 pad.onlostpointercapture=()=>endDrag('lost-capture')
 pad.onkeydown=e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();preview(cm+(e.key==='ArrowUp'?1:-1))}}
 $('height65Input').onchange=e=>preview(e.target.valueAsNumber)
 $('height65Down10').onclick=()=>preview(cm-10)
 $('height65Up10').onclick=()=>preview(cm+10)
 $('height65Down').onclick=()=>preview(cm-1)
 $('height65Up').onclick=()=>preview(cm+1)
 $('height65Reset').onclick=()=>preview(0)
 $('height65Cancel').onclick=()=>{endDrag('cancel-dialog');record('height-cancel',{id,num,scope:scope.value,draft:c.snapshot(num)});c.cancel();dialog.close()}
 dialog.oncancel=()=>{endDrag('cancel-dialog');record('height-cancel',{id,num,scope:scope.value,draft:c.snapshot(num)});c.cancel()}
 dialog.onclose=()=>{endDrag('closed');c.cancel()}
 $('height65Save').onclick=()=>{
  if(state().hole?.number!==num){c.cancel();dialog.close();return}
  endDrag('save');const before=c.snapshot(num);try{c.save()}catch{help.textContent='Нет доступа к памяти. Поправка не сохранена.';return}
  record('height-save',{id,num,scope:scope.value,cm,before,after:c.snapshot(num),tee:c.offset(num,'tee'),basket:c.offset(num,'basket')})
  dialog.close()
 }
 c.dispose=()=>{c.cancel();if(dialog.open)dialog.close();open.disabled=true;open.onclick=null}
 return c
}
