import {codes} from './regions.js?v=641'
import {readParks,complete} from './park-store.js?v=641'
import {inspect} from './course-check.js?v=641'
import {en} from './language.js?v=641'
const T=(ru,eng)=>en?eng:ru
const $=id=>document.getElementById(id)
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}
const get=k=>{try{return localStorage.getItem(k)}catch{return null}}
export function catalogUI(use){
 if(typeof Worker==='undefined'||!document.querySelector?.('#country640'))return
 const dlg=$('metrixDialog'),select=$('country640'),status=$('catalogStatus'),out=$('results'),input=$('findPark'),hint=$('geo640'),diag=$('stats640')
 let names
 try{names=new Intl.DisplayNames([en?'en':'ru'],{type:'region'})}catch{}
 const label=c=>names?.of(c)||c
 for(const c of codes.slice().sort((a,b)=>label(a).localeCompare(label(b),en?'en':'ru')))select.add(new Option(label(c)+' · '+c,c))
 let worker,epoch=0,token=0,page=0,timer,ready={},control,visible=[],remote='',errors=0,auto=!codes.includes(get('dg640-manual')),queryId=0
 select.value=auto?(codes.includes(get('dg640-last'))?get('dg640-last'):'RU'):get('dg640-manual')
 const mode=()=>{hint.textContent=auto?T('Авто · по GPS','Auto · GPS'):T('Выбрано вручную','Manual selection')}
 const init=()=>{
  if(worker)return true
  try{
   worker=new Worker(new URL('./courses-worker.js?v=641',import.meta.url),{type:'module'})
   worker.onmessage=({data})=>receive(data)
   worker.onerror=()=>{status.textContent=T('Каталог не загрузился. Вставьте ссылку ниже.','Catalog unavailable. Paste a link below.');worker?.terminate();worker=null}
   return true
  }catch{status.textContent=T('Используйте ссылку или JSON','Use a link or JSON');return false}
 }
 function query(){return {q:input.value.trim(),filter:$('filter640').value,sort:$('sort640').value,page,id:++queryId}}
 function refresh(){worker?.postMessage({type:'query',epoch,query:query()})}
 function stop(){control?.abort();control=null;$('batch640').disabled=false;$('stop640').hidden=true}
 function load(force=false){
  stop();clearTimeout(timer);page=0;epoch++;visible=[];out.replaceChildren();$('pager640').hidden=true;diag.textContent=''
  if(!init())return
  const country=select.value
  status.textContent=label(country)+T(' · загружаем…',' · loading…')
  ready={'42807':{name:'Palace of Pioneers → Pro Tour',id:'42807',country:'RU',n:18}}
  for(const p of readParks())if(p.metrixId&&complete(p)&&p.id==='metrix-'+p.metrixId)ready[p.metrixId]={name:p.name,id:p.id,n:p.holes.length,country:get('dg640-origin-'+p.metrixId)}
  worker.postMessage({type:'load',epoch,country,force,remote,ready,query:query()})
 }
 function locate(){
  auto=true;save('dg640-manual','');const own=++token
  hint.textContent=T('Определяем страну…','Locating country…')
  const fail=()=>{if(token===own)hint.textContent=T('GPS недоступен · выберите страну','GPS unavailable · select country')}
  if(!navigator.geolocation)return fail()
  navigator.geolocation.getCurrentPosition(({coords:c})=>{
   if(own!==token||!auto)return
   if(c.accuracy>50000)return fail()
   worker?.postMessage({type:'locate',token:own,lat:c.latitude,lng:c.longitude})
  },fail,{enableHighAccuracy:false,timeout:6500,maximumAge:300000})
 }
 const states={full:T('Карта проверена','Verified map'),none:T('Нет координат','No coordinates'),part:T('Частичная карта','Partial map'),unknown:T('Не проверено','Unchecked')}
 function receive(d){
  if(d.type==='geo'){
   if(!auto||token!==d.token)return
   if(!codes.includes(d.code)){hint.textContent=T('Граница не определена · выберите страну','No match · select country');return}
   mode();save('dg640-last',d.code)
   if(select.value!==d.code){select.value=d.code;remote='';load()}
   return
  }
  if(d.type==='cleared'){if(d.ok){errors=0;load(true)}else status.textContent=T('Хранилище недоступно','Storage unavailable');return}
  if(d.epoch!==epoch||d.type!=='results'||d.id!==queryId)return
  const {info:i}=d
  const src={cache:T('из кэша','cached'),snapshot:T('встроенный список','bundled'),remote:'Metrix · '+remote,live:'Metrix',loading:T('обновление…','loading…'),offline:T('нет связи','offline')}
  status.textContent=label(d.country)+' · '+d.count+' / '+d.size+' · '+src[i.status]+(i.error?' · '+i.error:'')
  if(i.error&&!d.size)status.textContent+=T(' · Проверьте сеть или вставьте ссылку',' · Check network or paste URL')
  diag.textContent=[T('Проверено','Checked')+' '+d.checked+'/'+d.size,T('Ответ','Response')+' '+(i.ms??'—')+' ms',T('Обработка','Processing')+' '+(i.parse??'—')+' ms',T('Поиск','Search')+' '+i.render+' ms',T('Размер списка','List size')+' '+(i.bytes?Math.round(i.bytes/1024)+' KB':'—'),T('Ошибки','Errors')+' '+(errors+(i.error?1:0)),i.db?'IndexedDB':'RAM'].join(' · ')
  page=d.page;visible=d.items
  const scroll=out.scrollTop;out.replaceChildren()
  for(const x of d.items){
   const row=document.createElement('div'),b=document.createElement('button'),sub=document.createElement('small')
   row.className='course640';b.textContent=x.name+(x.city?' · '+x.city:'')
   sub.textContent='#'+x.id+' · '+(x.local?T('На устройстве','On device'):states[x.state])+(x.total?' · '+x.n+'/'+x.total:'')+(x.warnings?T(' · сверить длину',' · check length'):'')
   sub.className=x.state;b.append(sub);row.append(b)
   b.onclick=()=>{
    stop();token++
    if(x.local){use(ready[x.id].id);return}
    $('choice').textContent=x.name;$('manualImport').open=false;$('metrixLink').value='https://discgolfmetrix.com/course/'+x.id
    $('importStatus').textContent=$('metrixCode').value?T('Нажмите «Получить координаты»','Tap Get coordinates'):T('Введите код интеграции Metrix','Enter your Metrix integration code')
    $('importMetrix').scrollIntoView({block:'center'})
   }
   if(!x.local){
    const c=document.createElement('button');c.textContent=T('Проверить','Check');c.onclick=()=>check([x]);row.append(c)
   }
   out.append(row)
  }
  if(!d.count)out.textContent=T('Нет совпадений. Измените фильтр или поиск.','No matches. Change filters or search.')
  out.scrollTop=scroll
  $('pager640').hidden=d.count<=30;$('prev640').disabled=!page;$('next640').disabled=(page+1)*30>=d.count
  $('pages640').textContent=(page+1)+' / '+Math.ceil(d.count/30)
 }
 const show=t=>{$('checkMsg640').textContent=t}
 async function check(list){
  if(!list.length){show(T('Нет непроверенных схем на странице','No unchecked layouts on this page'));return}
  const code=$('metrixCode').value.trim()
  if(!code){show(T('Нужен интеграционный код Metrix','Metrix integration code required'));$('metrixCode').focus();return}
  stop();token++;control=new AbortController();const own=control
  $('batch640').disabled=true;$('stop640').hidden=false
  for(const [k,x] of list.entries()){
   if(own.signal.aborted)return
   show((k+1)+'/'+list.length+' · '+x.name)
   const u=new URL('https://discgolfmetrix.com/api.php');u.search=new URLSearchParams({content:'course',id:x.id,code})
   const task=new AbortController(),timeout=setTimeout(()=>task.abort(),15000)
   own.signal.addEventListener('abort',()=>task.abort(),{once:true})
   try{
    const r=await fetch(u,{signal:task.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
    if(!r.ok)throw Error('HTTP '+r.status)
    const result=inspect(await r.json(),x.id)
    if(own.signal.aborted)return
    worker?.postMessage({type:'check',id:x.id,result})
    save('dg640-origin-'+x.id,select.value)
    show((k+1)+'/'+list.length+' · '+x.name+' · '+states[result.state]+' '+result.n+'/'+result.total)
   }catch(e){
    if(own.signal.aborted)return
    errors++;refresh();show(T('Проверка остановлена. Проверьте код и сеть.','Check stopped. Verify code and connection.')+(/^HTTP \d+$/.test(e.message)?' '+e.message:''));break
   }finally{clearTimeout(timeout)}
   if(list.length>1)await new Promise(r=>setTimeout(r,650))
  }
  if(control===own)stop()
 }
 $('batch640').onclick=()=>check(visible.filter(x=>x.state==='unknown'))
 $('stop640').onclick=()=>{stop();show(T('Остановлено','Stopped'))}
 select.onchange=()=>{auto=false;token++;save('dg640-manual',select.value);mode();remote='';input.value='';show('');load()}
 $('locate640').onclick=locate
 $('reload640').onclick=()=>{remote='';load(true)}
 $('clear640').onclick=()=>{stop();token++;epoch++;worker?.postMessage({type:'clear'})}
 $('server640').onclick=()=>{if(input.value.trim().length<2){show(T('Введите от 2 букв','Enter at least 2 letters'));return}remote=input.value.trim();load(true)}
 input.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{page=0;out.scrollTop=0;if(remote){remote='';load()}else refresh()},300)}
 $('filter640').onchange=$('sort640').onchange=()=>{page=0;out.scrollTop=0;refresh()}
 for(const [id,n] of [['prev640',-1],['next640',1]])$(id).onclick=()=>{page+=n;out.scrollTop=0;refresh()}
 dlg.addEventListener('close',()=>{stop();token++;clearTimeout(timer);worker?.terminate();worker=null})
 $('importOpen').addEventListener('click',()=>{remote='';mode();show('');load();if(auto)locate()})
 window.addEventListener('dg-inspect',({detail:{data,id}})=>{
  if(!worker)return
  try{const result=inspect(data,id);save('dg640-origin-'+id,data.course?.CountryCode||select.value);worker.postMessage({type:'check',id,result})}catch{}
 })
}
