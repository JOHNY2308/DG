// Local diagnostic archive, ZIP store method (no network dependencies).
const enc=new TextEncoder();
function crc(b){let c=-1;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^-1)>>>0}
export function zip(entries){const parts=[],central=[];let offset=0,size=0;for(const [name,value,pack] of entries){const n=enc.encode(name),b=typeof value==='string'?enc.encode(value):value,c=pack?.crc??crc(b),original=pack?.size??b.length;const h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(8,pack?8:0,true);v.setUint32(14,c,true);v.setUint32(18,b.length,true);v.setUint32(22,original,true);v.setUint16(26,n.length,true);h.set(n,30);parts.push(h,b);const d=new Uint8Array(46+n.length),w=new DataView(d.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(10,pack?8:0,true);w.setUint32(16,c,true);w.setUint32(20,b.length,true);w.setUint32(24,original,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);d.set(n,46);central.push(d);size+=d.length;offset+=h.length+b.length}const e=new Uint8Array(22),v=new DataView(e.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);return new Blob([...parts,...central,e],{type:'application/zip'})}
const pending=new Map(), active=new Set()
let dbPromise,serial=0,writing=Promise.resolve(),failure=''
function db(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open('dg-wall8-archive-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('chunks')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 return dbPromise
}
function notice(msg){
 if(!globalThis.document?.getElementById)return
 for(const el of document.querySelectorAll?.('.archiveNote')||[])el.textContent=msg
}
async function commit(){
 if(!pending.size)return
 try{
  const d=await db(),batch=[...pending]
  await new Promise((ok,no)=>{
   const tx=d.transaction('chunks','readwrite')
   tx.oncomplete=ok;tx.onabort=()=>no(tx.error)
   for(const [k,v] of batch)tx.objectStore('chunks').put(v,k)
  })
  for(const [k,v] of batch)if(pending.get(k)===v)pending.delete(k)
  failure=''
 }catch(e){failure=e.message;notice('Нет автосохранения. Скачайте ZIP до выхода. '+failure)}
}
function flush(){
 for(const t of active){
  if(!t.buffer.length&&!t.motion.length&&!t.frames.length&&!t.images.length&&!t.dirty)continue
  const key=t.uid+'/'+String(t.part++).padStart(9,'0')
  pending.set(key,{id:t.uid,started:t.started,profile:t.profile,build:t.build,marks:t.marks.slice(),rows:t.buffer.splice(0),imu:t.motion.splice(0),frames:t.frames.splice(0),photos:t.images.splice(0)})
  t.dirty=false
 }
 writing=writing.then(commit,commit)
 return writing
}
if(globalThis.window?.indexedDB){
 window.addEventListener('pagehide',flush)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
 setInterval(flush,1500)
}
export function retain(t){
 if(t.uid)return
 Object.assign(t,{uid:t.started+'-'+(globalThis.crypto?.randomUUID?.()||++serial),part:0,buffer:[],motion:[],frames:[],images:[],dirty:true,photoCount:0})
 active.add(t)
 t.persist=row=>{t.buffer.push(row);if(row.event==='session-end'){flush();active.delete(t)}}
 flush()
}
export function capture(t,f,kind,pose,points){
 retain(t);const late=!active.has(t);if(late)active.add(t)
 const id=++t.photoCount
 const {pixels,...meta}=f
 t.images.push({...meta,id,kind,pose,points,pixels:pixels.slice()})
 flush()
 if(late)active.delete(t);return id
}
async function keys(){
 await flush()
 try{
  const d=await db()
  const k=await new Promise((ok,no)=>{const a=d.transaction('chunks').objectStore('chunks').getAllKeys();a.onsuccess=()=>ok(a.result);a.onerror=()=>no(a.error)})
  return [...new Set([...k,...pending.keys()])].sort()
 }catch(e){if(!pending.size)throw e;return [...pending.keys()].sort()}
}
export async function listSessions(){return [...new Set((await keys()).map(k=>k.split('/')[0]))]}
export async function readSession(id,all){
 const keysFor=(all||await keys()).filter(k=>k.startsWith(id+'/'))
 const t={id,replays:[],rows:[],imu:[],frames:[],photos:[]}
 for(const k of keysFor){
  let b=pending.get(k)
  if(!b){const d=await db();b=await new Promise((ok,no)=>{const a=d.transaction('chunks').objectStore('chunks').get(k);a.onsuccess=()=>ok(a.result);a.onerror=()=>no(a.error)})}
  if(!b)throw Error('Сессия изменена во время чтения')
  if(b.results){t.replays.push(b.results);continue}
  for(const key of ['profile','started','marks','build'])t[key]=b[key]
  for(const key of ['rows','imu','frames','photos'])t[key].push(...b[key])
 }
 return t
}
export async function erase(id){
 if([...active].some(t=>t.uid===id))throw Error('Сначала завершите тест')
 const ks=(await keys()).filter(k=>k.startsWith(id+'/')),d=await db()
 await new Promise((ok,no)=>{const tx=d.transaction('chunks','readwrite');tx.oncomplete=ok;tx.onabort=()=>no(tx.error);for(const k of ks)tx.objectStore('chunks').delete(k)})
 for(const k of ks)pending.delete(k)
}
export function gray(p){
 const c=document.createElement('canvas');c.width=p.w;c.height=p.h
 const ctx=c.getContext('2d'),im=ctx.createImageData(p.w,p.h)
 for(let i=0;i<p.pixels.length;i++){const j=i*4;im.data[j]=im.data[j+1]=im.data[j+2]=p.pixels[i];im.data[j+3]=255}
 ctx.putImageData(im,0,0);return c
}
async function encode(c,mime='image/png'){
 const b=await new Promise(ok=>c.toBlob(ok,mime,.91))
 if(!b)throw Error('Ошибка сохранения фото')
 return new Uint8Array(await b.arrayBuffer())
}
function plot(a,b,m,ghost){
 const c=document.createElement('canvas');c.width=b.w*(ghost?1:2);c.height=b.h
 const g=c.getContext('2d')
 if(ghost&&b.overlay){
  const {alpha,dx,dy,scale,edges}=b.overlay
  const layer=gray(a),ctx=layer.getContext('2d')
  if(edges){
   const im=ctx.getImageData(0,0,a.w,a.h),p=a.pixels
   for(let i=0;i<p.length;i++)im.data.set([70,255,180,Math.abs(p[i]-p[i+1])+Math.abs(p[i]-p[i+a.w])>42?255:0],4*i)
   ctx.putImageData(im,0,0)
  }
  g.drawImage(gray(b),0,0);g.globalAlpha=alpha;g.drawImage(layer,a.w*(1-scale)/2+dx,a.h*(1-scale)/2+dy,a.w*scale,a.h*scale);return c
 }
 g.drawImage(gray(a),0,0)
 if(ghost)g.globalAlpha=.5
 g.drawImage(gray(b),ghost?0:b.w,0)
 if(!ghost)for(const pair of m.model?.inliers||[]){g.strokeStyle='#55ffaa';g.beginPath();g.moveTo(...pair.a);g.lineTo(b.w+pair.b[0],pair.b[1]);g.stroke()}
 return c
}
export async function archive(only){
 const all=await keys(),ids=[...new Set(all.map(k=>k.split('/')[0]))].filter(i=>!only||only===i)
 if(!ids.length)throw Error('Пока нет записей. Запустите тест и повторите выгрузку.')
 const entries=[],manifest={version:'6.5.0-alpha.12',schema:2,sessions:ids.length,storageWarning:failure,tests:[],exported:new Date().toISOString()}
 let report='<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><style>body{background:#121c2c;color:white;font:16px system-ui;margin:5%}a{color:aquamarine}img{margin:4px}</style><h1>8th Wall · диагностика</h1><p>Задержка до получения изображения не равна времени экспозиции. Координаты XR8 не являются независимым эталоном. Источник версии старых записей может быть неизвестен; версия экспорта не означает версию сессии. Высота относительно подтверждённого пола отличается от сырой Y камеры.</p>'
 let size=0
 function add(path,value){const data=typeof value==='string'?enc.encode(value):value;size+=data.length;if(size>750e6||entries.length>=65000)throw Error('Большой архив. Скачайте сессии по отдельности.');entries.push([path,data])}
 for(const [i,id] of ids.entries()){
  notice('Сборка ZIP · '+(i+1)+' / '+ids.length)
  const startEntry=entries.length
  const {photos,frames,imu,replays,...t}=await readSession(id,all),dir='test-'+(i+1)+'/'
  const errors=t.rows.filter(r=>/error|rejected|lost|timeout|invalid|low-confidence/i.test(r.action||r.event||''))
  const matched=t.rows.filter(r=>r.quality?.landmarks)
  const summary={framesWithLandmarks:matched.length,correctedFrames:matched.reduce((n,r)=>Math.max(n,r.quality.landmarks.correctedFrames||0),0),floorConfirmed:t.rows.some(r=>r.action==='Подтверждение пола'),verticalAppliedFrames:frames.filter(f=>Math.abs(f.vertical?.delta||0)>1e-8).length,xyzAppliedFrames:frames.filter(f=>{const d=f.lock?.delta;return d&&Math.hypot(d.x,d.y,d.z)>1e-8}).length,xyzVerticalAppliedFrames:frames.filter(f=>Math.abs(f.lock?.delta?.y||0)>1e-8).length,visualAnchoredFrames:frames.filter(f=>f.vertical?.visual?.anchored).length,visualVerifiedFrames:frames.filter(f=>f.vertical?.visual?.state==='verified').length,visualCorrectedFrames:frames.filter(f=>{const d=f.vertical?.visual?.delta;return d&&Math.hypot(d.x,d.y,d.z)>1e-8}).length,fusionYawAppliedFrames:frames.reduce((n,f)=>Math.max(n,f.fusion?.appliedFrames||0),0),floorRebinds:t.rows.filter(r=>r.action==='floor-rebind-committed').length,rejectedSamples:t.rows.filter(r=>r.event==='tracking-rejected').length,photos:photos.length,frames:frames.length,imu:imu.length,errors:errors.length,ended:t.rows.some(r=>r.event==='session-end')}
  manifest.tests.push({id,dir,profile:t.profile,started:t.started,sourceVersion:t.build??null,...summary})
  const json=(name,o)=>add(dir+name+'.json',JSON.stringify(o))
  json('replay',replays)
  json('performance',{frames:frames.length,avgFrameHz:frames.length>1&&frames.at(-1).time>frames[0].time?1000*(frames.length-1)/(frames.at(-1).time-frames[0].time):null,photos:photos.map(p=>({id:p.id,readDelayMs:p.readAt-p.requested,encodeMs:p.encodedAt-p.readAt,clock:p.clock,quality:p.quality}))})
  json('telemetry',{...t,version:t.build??null,exportedBy:manifest.version,summary});json('imu',imu);json('frames',frames);json('errors',errors)
  json('trajectory',t.rows.filter(r=>r.camera).map(r=>({time:r.time,raw:r.rawTracking?.position,q:r.rawTracking?.rotation,camera:r.camera,orientation:r.quaternion,floor:r.floor,floorStability:r.floorStability,manualHeight:r.manualHeight,verticalCalibration:r.verticalCalibration,origin:r.origin,rendered:r.rendered})))
  report+='<h2>№ '+(i+1)+' · '+t.started+'</h2><p>Фото '+photos.length+' · позы '+frames.length+' · IMU '+imu.length+' · ошибки '+errors.length+' · пол '+(summary.floorConfirmed?'подтверждён':'без подтверждения')+'</p><p><a href="'+dir+'telemetry.json">Журнал</a> · <a href="'+dir+'errors.json">Ошибки</a></p>'
  if(typeof CompressionStream!=='undefined')for(let j=startEntry;j<entries.length;j++){
   const [key,raw]=entries[j]
   if(raw.length<1500)continue
   try{
    const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const packed=new Uint8Array(await new Response(stream).arrayBuffer())
    if(packed.length<raw.length){entries[j]=[key,packed,{crc:crc(raw),size:raw.length}];size-=raw.length-packed.length}
   }catch{}
  }
  if(replays.length)report+='<p><a href="'+dir+'replay.json">Повторный анализ · '+replays.length+'</a></p>'
  for(const p of photos){
   const {pixels,color,composite,...meta}=p,name='photo-'+p.id,c=gray(p)
   json(name,meta);add(dir+name+'.png',await encode(c))
   if(composite){
    const file=dir+'ghost-'+p.id+'.png'
    add(file,new Uint8Array(await composite.arrayBuffer()))
    report+='<p><a href="'+file+'">Наложение с экрана #'+p.id+'</a></p>'
   }
   if(color)add(dir+name+'.jpg',new Uint8Array(await color.arrayBuffer()))
   const small=document.createElement('canvas');small.width=128;small.height=Math.round(128*p.h/p.w);small.getContext('2d').drawImage(c,0,0,128,small.height)
   add(dir+name+'-thumb.jpg',await encode(small,'image/jpeg'))
   report+='<a href="'+dir+name+(color?'.jpg':'.png')+'"><img src="'+dir+name+'-thumb.jpg"></a>'
   await new Promise(r=>setTimeout(r,0))
  }
  for(const r of t.rows.filter(r=>r.action==='photo-match')){
   const m=r.details,a=photos.find(p=>p.id===m.reference?.photoId),b=photos.find(p=>p.id===m.current?.photoId)
   if(!a||!b)continue
   for(const type of ['matches','ghost']){
    if(type==='ghost'&&b.composite)continue
    const file=dir+type+'-'+b.id+'.png';add(file,await encode(plot(a,b,m,type==='ghost')))
    report+='<p><a href="'+file+'">'+type+' #'+b.id+'</a> · '+m.n+' / '+m.matches+'</p>'
   }
  }
 }
 add('manifest.json',JSON.stringify(manifest,null,2));add('report.html',report)
 return {blob:zip(entries),manifest}
}
export function save(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000)
}
export async function downloadAll(id){
 const {blob,manifest}=await archive(id)
 save(blob,'discgolf-diagnostics-'+Date.now()+'.zip')
 notice('ZIP · '+manifest.sessions+' сессий · '+manifest.tests.reduce((n,t)=>n+t.photos,0)+' фото · '+(blob.size/1e6).toFixed(1)+' МБ. Прикрепите из «Загрузок».')
}
export async function appendReplay(id,results){
 const ids=await listSessions()
 if(!ids.includes(id))throw Error('Сессия удалена')
 const name=id+'/replay-'+Date.now()
 pending.set(name,{id,results})
 await flush()
}
