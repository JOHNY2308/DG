import {locate} from './course-check.js?v=641'
let db,rows=[],checks={},ready={},country,epoch=0,controller,borders,info={},query={},source=[],remote=''
const send=x=>postMessage({...x,epoch})
const DAY=86400000
function cache(mode,key,value){
 return new Promise(resolve=>{
  try{
   if(!db)return resolve()
   const tx=db.transaction('catalog',mode==='get'?'readonly':'readwrite'),s=tx.objectStore('catalog')
   const r=mode==='get'?s.get(key):mode==='clear'?s.clear():s.put(value,key)
   tx.oncomplete=()=>resolve(mode==='get'?r.result:true)
   tx.onabort=tx.onerror=()=>resolve()
  }catch{resolve()}
 })
}
const opened=new Promise(resolve=>{
 try{
  const req=indexedDB.open('dg-country-catalog-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('catalog')
  req.onsuccess=()=>{db=req.result;resolve()}
  req.onerror=req.onblocked=()=>resolve()
 }catch{resolve()}
})
function prepare(){
 const map=new Map(source.map(([id,n,c])=>[id,[id,n,c]]))
 for(const [id,p] of Object.entries(ready))if(p.country===country&&!map.has(id))map.set(id,[id,p.name,''])
 rows=Array.from(map.values(),([id,name,city])=>({id,name,city,key:(name+' '+city+' '+id+(name.includes('Palace of Pioneers')?' дворец пионеров москва':'')).toLowerCase()}))
 render()
}
function render(){
 const {q='',filter='',sort='',page=0}=query,t=performance.now()
 let checked=0
 let list=[]
 for(const item of rows){
  const {id,name,city}=item,local=ready[id],v=checks[id],check=v&&Date.now()-v.date<30*DAY?v:null
  if(check||local)checked++
  if(!item.key.includes(q.toLowerCase().trim()))continue
  const state=local?'full':check?.state||'unknown'
  if(filter==='ready'?!local:filter&&state!==filter)continue
  list.push({id,name,city,state,local:!!local,n:local?.n??check?.n,total:local?.n??check?.total,warnings:check?.warnings})
 }
 if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name))
 else if(sort!=='default'){const rank={full:0,part:1,unknown:2,none:3};list.sort((a,b)=>rank[a.state]-rank[b.state])}
 const current=Math.max(0,Math.min(page,Math.ceil(list.length/30)-1))
 send({type:'results',id:query.id,country,items:list.slice(current*30,current*30+30),count:list.length,page:current,checked,size:rows.length,info:{...info,render:Math.round(performance.now()-t),db:!!db}})
}
async function load(m){
 controller?.abort();controller=new AbortController()
 const own=epoch=m.epoch,signal=controller.signal
 country=m.country;query=m.query;ready=m.ready;remote=m.remote||'';info={status:'loading'};source=[];rows=[]
 await opened
 const key='list-'+m.country
 const [saved,known]=await Promise.all([!remote&&cache('get',key),cache('get','checks')])
 if(epoch!==own)return
 checks=known||{}
 if(saved){source=saved.rows;info={...saved.info,status:'cache'};prepare();if(!m.force&&Date.now()-saved.date<DAY)return}
 else if(country==='RU'&&!remote){
  try{const local=await (await fetch('./catalog.json',{signal})).json();if(epoch!==own)return;source=local;info.status='snapshot'}catch{}
 }
 if(epoch!==own)return
 prepare()
 const timer=setTimeout(()=>controllerSame(),12000)
 function controllerSame(){if(epoch===own)controller.abort()}
 try{
  const u=new URL('https://discgolfmetrix.com/api.php')
  u.searchParams.set('content','courses_list');u.searchParams.set('country_code',country)
  if(remote)u.searchParams.set('name',remote+'%')
  const t=performance.now()
  const res=await fetch(u,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
  if(!res.ok)throw Error('HTTP '+res.status)
  const raw=await res.text(),now=performance.now(),data=JSON.parse(raw)
  if(epoch!==own)return
  if(!Array.isArray(data.courses)||data.Errors?.length)throw Error('Metrix')
  source=data.courses.filter(x=>+x.Type===2&&!x.Enddate&&/^\d+$/.test(x.ID)&&(!x.CountryCode||x.CountryCode===country)).map(x=>[String(x.ID),String(x.Fullname||x.Name||x.ID).replaceAll('&rarr;','→').replaceAll('&amp;','&'),String(x.City||'')])
  info={status:remote?'remote':'live',ms:Math.round(now-t),bytes:new Blob([JSON.stringify(source)]).size,parse:Math.round(performance.now()-now)}
  prepare()
  if(!remote)cache('put',key,{rows:source,info,date:Date.now()})
 }catch(e){if(epoch===own){info.error=signal.aborted?'Timeout':e.message.slice(0,35);info.status='offline';prepare()}}
 finally{clearTimeout(timer)}
}
onmessage=async({data:m})=>{
 if(m.type==='locate'){
  try{borders??=await (await fetch('./vendor/borders.json')).json();send({type:'geo',token:m.token,code:locate(borders,m.lat,m.lng)})}catch{send({type:'geo',token:m.token})}
 }else if(m.type==='load')load(m)
 else if(m.type==='clear'){epoch++;controller?.abort();await opened;const ok=await cache('clear');send({type:'cleared',ok})}
 else if(m.type==='check'){await opened;checks[m.id]=m.result;cache('put','checks',checks);render()}
 else if(m.type==='query'&&m.epoch===epoch){query=m.query;render()}
}
