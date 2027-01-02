import {en} from './language.js?v=641'
import {catalogRequest,keyFor} from './shared.js?v=641'
import {readParks,complete,LAYER_KEY} from './park-store.js?v=641'
import {readPatch,applyPatch} from './field-patches.js?v=641'
import {normalize} from './core.js?v=641'
import {estimate,steady,validMount,orientation} from './tag-pose.js?v=641'
import {bearing,distance} from './core.js?v=641'
let layer=globalThis.localStorage?.getItem(LAYER_KEY)==='satellite'?'satellite':'street',directionOrigin,orienting=false,reading=null,series=[]
window.addEventListener?.('deviceorientation',e=>{reading=orientation(e)})
import {encodePark,decodePark} from './guest.js?v=641'
import {pattern,detect} from './aruco.js?v=641'
import QR from './qr.js?v=641'
import {pinch} from './pinch.js?v=641'
import {merc,unmerc,viewport,tileURL,credit} from './map-layer.js?v=641'
const $=id=>document.getElementById(id),msg=t=>$('status').textContent=t
let mode=location.hash.split('=')[0],raw=location.hash.slice(mode.length+1),make=mode==='#make',entry=mode==='#entry'
const link=(page,fragment)=>new URL('./'+(page==='index'&&new URLSearchParams(location.search).get('engine')==='8'?'wall8.html?engine=8':page+'.html')+'#'+fragment,location.href).href
let park,point,center,z=17
function payload(i){return encodePark(park.name,park.holes,i,i+1,park.key)}
function square(size,fn){
 const c=document.createElement('canvas'),s=Math.floor(1500/(size+8))
 c.width=c.height=s*(size+8)
 const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black'
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(fn(y,x))g.fillRect((x+4)*s,(y+4)*s,s,s)
 return c
}
function tag(id){
 const grid=pattern(id),c=document.createElement('canvas');c.width=c.height=1350
 const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,1350,1350);g.fillStyle='black'
 grid.forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='0')g.fillRect(150+x*150,150+y*150,150,150)}))
 return c
}
function generate(){
 const choice=String($('where').value),custom=choice==='map',tee=choice.startsWith('tee-'),n=Number(choice.replace('tee-',''))
 const i=custom?point:tee?park.holes[n].tee:n
 $('pinFields').hidden=!custom||orienting
 $('pick').hidden=!custom&&!orienting
 for(const k of ['save','sheet','qr','tag','try'])$(k).hidden=true
 if(custom){if(!orienting)drawMap();if(!point){msg('Выберите точку на карте');return}}
 try{
  const id=custom?Number($('pinNumber').value):tee?101+n:n+1
  if(custom&&(!Number.isInteger(id)||id<201||id>1023))throw Error('Выберите номер от 201 до 1023')
  const placeName=custom?$('pinName').value.trim():tee?'ТИ №'+park.holes[n].number:''
  const mount=$('usePose').checked?[Number($('size').value)/100,Number($('height').value)/100,(Number($('az').value)+180)%360,Number($('tilt').value)]:null
  if(mount&&(!validMount(mount)||Number($('az').value)<0||Number($('az').value)>=360||['size','height','az','tilt'].some(k=>!$(k).value)))throw Error('Заполните установку: сторона 4–200 см, высота 0–500 см, направление 0–359°, наклон ±60°')
  const data=encodePark(park.name,park.holes,i,id,park.key,mount,placeName),label=decodePark(data).label
  const url=link('marker','entry='+data)
  if(url.length>2940)throw Error('Схема слишком большая для одного QR. Выберите более короткую схему.')
  const code=new QR(-1,1);code.addData(url);code.make()
  const qr=square(code.moduleCount,(y,x)=>code.modules[y][x]),ar=tag(id)
  const sheet=$('sheet');sheet.width=3200;sheet.height=2120
  const g=sheet.getContext('2d');g.fillStyle='white';g.fillRect(0,0,3200,2120);g.fillStyle='#13233a';g.textAlign='center'
  g.font='bold 92px sans-serif';g.fillText(park.name+' · '+label,1600,145,3060)
  g.font='68px sans-serif';g.fillText(en?'1. Scan QR with camera':'1. Откройте QR камерой',800,315);g.fillText((en?'2. Aim at ArUco #':'2. Наведите на ArUco №')+id,2400,315)
  g.drawImage(qr,800-qr.width/2,1120-qr.height/2);g.drawImage(ar,1725,445)
  g.fillText('disc​golf.me   /   '+park.key+(en?'   ·   Start at tee ':'   ·   Начало игры — ТИ ')+park.holes[0].number,1600,2000,3100)
  for(const [k,c] of [['save',sheet],['tag',ar],['qr',qr]]){
   $(k).href=c.toDataURL();$(k).download=park.key+'-'+id+'-'+k+'.png'
  }
  $('try').href=url
  $('info').textContent=label+' · ArUco №'+id
  for(const k of ['save','sheet','qr','tag','try'])$(k).hidden=false
  msg('Табличка готова · старт с ТИ '+park.holes[0].number)
 }catch(e){msg(e.message)}
}
const map=$('map');let tileCache=new Map()
let reference=null,refWatch=null
function stopRef(){
 if(refWatch!==null)navigator.geolocation.clearWatch(refWatch)
 refWatch=null;reference=null
 $('refGPS').textContent='Показать меня на карте · GPS'
 $('refStatus').textContent='GPS выключен'
 drawMap()
}
$('refGPS').onclick=()=>{
 if(refWatch!==null)return stopRef()
 if(!navigator.geolocation){$('refStatus').textContent='GPS недоступен';return}
 $('refGPS').textContent='Скрыть моё положение'
 $('refStatus').textContent='Уточняем положение…'
 refWatch=navigator.geolocation.watchPosition(({coords})=>{
  if(refWatch===null)return
  reference={p:[coords.latitude,coords.longitude],accuracy:coords.accuracy}
  drawMap()
 },()=>{stopRef();$('refStatus').textContent='Не удалось определить место. Проверьте разрешение на геолокацию.'},{enableHighAccuracy:true,maximumAge:3000,timeout:15000})
}
globalThis.addEventListener?.('pagehide',()=>{if(refWatch!==null)stopRef()})
function drawMap(){
 const w=map.clientWidth,h=map.clientHeight;if(!w||!h||!center)return;const v=viewport(center,z,w,h)
 map.replaceChildren();const nextTiles=new Map()
 function put(el,x,y){el.style.left=x+'px';el.style.top=y+'px';map.append(el)}
 for(let x=Math.floor(v.left/256);x*256<v.left+w;x++)for(let y=Math.floor(v.top/256);y*256<v.top+h;y++){
  if(y<0||y>=2**z)continue;const key=[layer,z,x,y].join(':');const img=tileCache.get(key)||new Image();img.width=img.height=256;img.alt="";img.style.maxWidth="none";img.style.maxHeight="none";img.onerror=()=>{if(layer==='satellite')img.src=tileURL('street',z,x,y);img.onerror=null};if(!tileCache.has(key))img.src=tileURL(layer,z,x,y);nextTiles.set(key,img);put(img,x*256-v.left,y*256-v.top)
 }
 tileCache=nextTiles;
 function dot(p,t,c){const b=document.createElement('b');b.textContent=t;b.style.background=c;put(b,...v.project(p))}
 park.holes.forEach(h=>{dot(h.tee,'Т'+h.number,'#186033');dot(h.basket,'К'+h.number,'#1551bd')})
 if(orienting){
  const [x,y]=v.project(directionOrigin);dot(directionOrigin,'▣','#cf2954');
  if($('az').value!==''&&Number.isFinite(Number($('az').value))){
   const a=Number($('az').value)*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a);
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width',w);svg.setAttribute('height',h);svg.style.left='0';svg.style.top='0';
   const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d',`M ${x-dx*75} ${y-dy*75} L ${x-dx*12} ${y-dy*12} M ${x-dx*24-dy*7} ${y-dy*24+dx*7} L ${x-dx*12} ${y-dy*12} L ${x-dx*24+dy*7} ${y-dy*24-dx*7}`);line.setAttribute('stroke','#19e5ff');line.setAttribute('stroke-width','4');line.setAttribute('fill','none');svg.append(line);map.append(svg);dot(unmerc([v.left+x-dx*75,v.top+y-dy*75],z),'Игрок','#1768db');
  }
 }else if(point){dot(point,'✚','#d6334a');$('coord').textContent=point.map(x=>x.toFixed(6)).join(', ')}
 if(reference){
  const [x,y]=v.project(reference.p),target=orienting?directionOrigin:point
  const inside=x>=0&&x<w&&y>=0&&y<h
  if(inside){
   const b=document.createElement('b');b.textContent='';b.style.cssText='width:24px;height:24px;background:#ffdc5122;border:3px solid #ffdc51;box-shadow:0 0 0 1px #432b10,0 1px 5px #0009'
   put(b,x,y)
  }
  $('refStatus').textContent='Я · GPS ±'+Math.ceil(reference.accuracy)+' м'+(target?' · до таблички ≈ '+Math.round(distance(reference.p,target))+' м':'')+(inside?'':' · за краем карты')+' · только для сверки'
 }

}
let down
map.onpointercancel=()=>{down=null}
map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY,...merc(center,z)]}
map.onpointermove=e=>{if(!down)return;const [x,y,a,b]=down;if(Math.hypot(x-e.clientX,y-e.clientY)>7){down.moved=true;center=unmerc([a+x-e.clientX,b+y-e.clientY],z);drawMap()}}
map.onpointerup=e=>{
 if(!down)return
 const [x,y,a,b]=down,r=map.getBoundingClientRect(),moved=down.moved;down=null
 if(moved||Math.hypot(x-e.clientX,y-e.clientY)>7){center=unmerc([a+x-e.clientX,b+y-e.clientY],z);drawMap();return}
 const chosen=unmerc([a+e.clientX-r.left-r.width/2,b+e.clientY-r.top-r.height/2],z)
 if(orienting){
  if(distance(directionOrigin,chosen)<3){msg('Выберите ориентир дальше 3 метров');return}
  $('az').value=String((Math.round(bearing(directionOrigin,chosen))+180)%360);$('orientHint').textContent='Камера игрока: '+$('az').value+'° · лицо таблички: '+((Number($('az').value)+180)%360)+'°';$('usePose').checked=true
 }else {resetGPS();point=chosen}
 generate();if(orienting)drawMap()
}
pinch(map,()=>({z,center:merc(center,z)}),(next,c)=>{z=next;center=unmerc(c,z);drawMap()},10,()=>layer==='satellite'?18:19)
function layerUI(){credit($('signCredit'),layer);$('signLayer').textContent=layer==='street'?'Спутник':'Обычная карта'}
layerUI();$('signLayer').onclick=()=>{layer=layer==='street'?'satellite':'street';if(layer==='satellite')z=Math.min(18,z);try{localStorage.setItem(LAYER_KEY,layer)}catch{}layerUI();drawMap()}
$('plus').onclick=()=>{z=Math.min(layer==='satellite'?18:19,z+1);drawMap()}
$('minus').onclick=()=>{z=Math.max(10,z-1);drawMap()}
$('orient').onclick=()=>{
 const choice=String($('where').value)
 const origin=choice==='map'?point:choice.startsWith('tee-')?park.holes[Number(choice.slice(4))].tee:park.holes[Number(choice)].basket
 if(!origin){msg('Сначала поставьте точку');return}
 directionOrigin=center=origin;layer='street';layerUI();z=layer==='satellite'?18:19;$('pinFields').hidden=true;orienting=true;$('pick').hidden=false;drawMap();$('mapInstruction').textContent='Коснитесь места, где стоит игрок. Стрелка направлена на табличку.';msg('Выберите место игрока перед табличкой');map.scrollIntoView({block:'center'})
}
for(const k of ['size','height','az','tilt','usePose','pinName','pinNumber'])$(k).onchange=()=>{generate();if(orienting)drawMap()}
let gpsCandidate=null,gpsEpoch=0
function resetGPS(){gpsEpoch++;gpsCandidate=null;$('gpsUse').hidden=true;$('gpsLocate').disabled=false;$('gpsInfo').textContent=''}
$('gpsLocate').onclick=()=>{
 resetGPS();const token=gpsEpoch
 if(!navigator.geolocation){$('gpsInfo').textContent='Геолокация недоступна. Выберите точку вручную.';return}
 $('gpsLocate').disabled=true;$('gpsInfo').textContent='Оставайтесь у таблички. Уточняем GPS…'
 navigator.geolocation.getCurrentPosition(r=>{
  if(token!==gpsEpoch)return
  $('gpsLocate').disabled=false
  const p=[r.coords.latitude,r.coords.longitude],acc=r.coords.accuracy
  const nearest=Math.min(...park.holes.flatMap(h=>[distance(h.tee,p),distance(h.basket,p)]))
  if(nearest>1000||acc>50||Date.now()-r.timestamp>20000){
   $('gpsInfo').textContent='Сомнительная позиция. До ближайшей ТИ или корзины '+Math.round(nearest)+' м, точность ±'+Math.round(acc)+' м. Отметьте место на карте.';return
  }
  gpsCandidate={p,time:r.timestamp};$('gpsUse').hidden=false
  $('gpsInfo').textContent='GPS ±'+Math.round(acc)+' м · до ближайшей ТИ или корзины '+Math.round(nearest)+' м. После принятия проверьте крест на карте и при необходимости поправьте касанием.'
 },()=>{if(token===gpsEpoch){resetGPS();$('gpsInfo').textContent='GPS недоступен. Проверьте разрешение или нажмите на карту.'}},{enableHighAccuracy:true,maximumAge:0,timeout:12000})
}
$('gpsUse').onclick=()=>{
 if(!gpsCandidate||Date.now()-gpsCandidate.time>60000){resetGPS();$('gpsInfo').textContent='Замер устарел, повторите';return}
 point=center=gpsCandidate.p;z=layer==='satellite'?18:19;resetGPS();generate();map.scrollIntoView({block:'center'})
}
function init(){
 if(raw)park=decodePark(raw)
 $('park').textContent=park?park.name+' · '+(/^\d+$/.test(park.key)?'Metrix №'+park.key:'Мой парк'):'Проверка ArUco №42 · Пионеры'
 if(make){
  $('title').textContent='QR и ArUco для парка';$('maker').hidden=false
  $('where').replaceChildren()
  point=directionOrigin=down=null;orienting=false;z=17
  $('usePose').checked=true
  for(const k of ['pinName','pinNumber','size','height','az','tilt'])$(k).value=$(k).defaultValue??''
  $('coord').textContent=$('orientHint').textContent=''
  park.holes.forEach((h,i)=>$('where').add(new Option('Корзина №'+h.number,i)))
  park.holes.forEach((h,i)=>$('where').add(new Option('ТИ №'+h.number,'tee-'+i)))
  $('where').add(new Option('Своя точка · карта или GPS','map'))
  center=park.holes[0].tee;$('where').onchange=()=>{resetGPS();orienting=false;$('usePose').checked=true;$('az').value='';$('orientHint').textContent='';$('mapInstruction').textContent='Коснитесь карты для установки точки.';generate()};generate();return
 }
 $('reader').hidden=false
 $('options').hidden=true;$('fallback').hidden=true;$('diagnostic').textContent=''
 $('help').textContent=entry?'Добро пожаловать! Нажмите «Включить камеру» и наведите её на квадрат ArUco №'+park.id+' рядом с QR. Держите в кадре белую рамку.':'Выберите схему и наведите камеру на ArUco корзины или ТИ. Для отдельной точки или привязки направления откройте QR таблички.'
 if(entry){
  if(validMount(park.mount)){$('options').hidden=false;$('method').value='xr'}
  $('park').textContent+=' · '+park.label
  $('fallback').hidden=false;$('fallback').href=link('index','park='+raw);$('fallback').textContent='Я здесь · '+park.label+' → открыть карту без сканирования'
 }
 if(!raw&&!mode&&!$('legacyLink')){$('reader').insertAdjacentHTML('afterend','<a id="legacyLink" class="btn" href="./marker.html#legacy">Тестовые метки №42</a>')}
 if(mode==='#legacy'){
  const qr=new QR(-1,1);qr.addData(link('index','basket-1'));qr.make()
  document.body.append(tag(42),square(qr.moduleCount,(y,x)=>qr.modules[y][x]))
 }
}
try{init()}catch(e){msg('Ошибка схемы. '+e.message)}
const v=document.querySelector('video'),view=$('view'),g=view.getContext('2d',{willReadFrequently:true})
let detector,timer,epoch=0,last=-1,hits=0
try{detector=new BarcodeDetector({formats:['qr_code']})}catch{}
function stop(){epoch++;clearTimeout(timer);v.srcObject?.getTracks().forEach(t=>t.stop());v.srcObject=null;view.hidden=true;$('start').textContent='Включить камеру';hits=0}
function go(url){stop();location.replace(url)}
async function loop(seq){
 if(seq!==epoch)return
 view.width=480;view.height=Math.round(480*v.videoHeight/v.videoWidth);view.hidden=false;g.drawImage(v,0,0,480,view.height)
  if(!entry&&detector)try{
   const codes=await detector.detect(v)
   if(seq!==epoch)return
   for(const c of codes){
    const u=new URL(c.rawValue)
    if(u.origin===location.origin&&u.hash.startsWith('#entry=')){
     decodePark(u.hash.slice(7));return go(link('marker',u.hash.slice(1)))
    }
   }
  }catch{if(seq!==epoch)return}
 const hit=detect(g.getImageData(0,0,480,view.height))
 if(hit){
  g.strokeStyle='#00f3ab';g.lineWidth=4;g.beginPath();hit.corners.forEach(p=>g.lineTo(...p));g.closePath();g.stroke()
  hits=hit.id===last?hits+1:1;last=hit.id
  let data
  if(entry&&last===park.id)data=raw
  else if(!entry&&park){
   if(last>=1&&last<=park.holes.length)data=payload(last-1)
   else if(last>=101&&last<=100+park.holes.length){const h=park.holes[last-101];data=encodePark(park.name,park.holes,h.tee,last,park.key,null,'ТИ №'+h.number)}
  }
  const legacy=!park&&last===42
  msg(data||legacy?'Метка №'+last+' · удерживайте…':'Метка №'+last+' не подходит. Проверьте парк и QR.')
  if(entry&&data&&validMount(park.mount)&&$('method').value!=='point'){
   const size=Math.min(...hit.corners.map(([x,y],j)=>Math.hypot(x-hit.corners[(j+1)%4][0],y-hit.corners[(j+1)%4][1])))
   const p=size>=90&&estimate(hit.corners,view.width,view.height,park.mount,Number($('fov').value))
   if(!p){series=[];msg('Подойдите ближе и держите метку прямо');return timer=setTimeout(()=>loop(seq),150)}
   series.push(p);series=series.slice(-6)
   const ready=steady(series)
   let details='До метки '+p.range.toFixed(2)+' м · высота камеры '+p.camera.toFixed(2)+' м · курс '+Math.round(p.heading)+'° · ошибка проекции '+p.err.toFixed(1)+' px'
   const real=Number($('knownRange')?.value?.replace(',','.'))
   if(ready&&real>0&&real<=6)details+=' · отклонение '+((p.range/real-1)*100).toFixed(1)+'% (только проверка камеры, без изменения масштаба AR)'
   $('diagnostic').textContent=details
   msg(ready?'Стабильно · '+details:'Держите неподвижно · '+details)
   if(ready&&$('method').value==='xr'){
    const transfer=btoa(JSON.stringify({...p,time:Date.now(),sensor:reading}))
    return go(link('index','park='+data+'.'+transfer))
   }
  }else if(hits>=3&&(data||legacy))return go(link('index',legacy?'basket-1':'park='+data))
 }else{
  hits=0;series=[]

 }
 if(seq===epoch)timer=setTimeout(()=>loop(seq),150)
}
$('start').onclick=async()=>{
 if(v.srcObject){stop();msg('Камера выключена');return}
 const seq=++epoch
 try{
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
  if(seq!==epoch){stream.getTracks().forEach(t=>t.stop());return}
  v.srcObject=stream;await v.play();if(seq!==epoch)return
  $('start').textContent='Остановить';msg(entry?'Ищу ArUco №'+park.id:detector?'Ищу QR или ArUco':'Ищу ArUco · QR откройте штатной камерой')
  loop(seq)
 }catch{if(seq===epoch){stop();msg('Закройте AR и разрешите доступ к камере')}}
}
$('check').onclick=()=>{stop();const c=tag(park?.id??42);msg('Самотест · метка №'+detect(c.getContext('2d').getImageData(0,0,c.width,c.height))?.id)}
window.onpagehide=stop;document.onvisibilitychange=()=>{if(document.hidden)stop()}

if(mode!=='#legacy'){
 const picker=$('schemePicker'),initial={raw,mode,entry}
 const title=(name,key)=>name+(/^\d+$/.test(key)?' · №'+key:'')
 picker.add(new Option(park?(entry?'Из QR · ':'')+title(park.name,park.key):'Тест · Пионеры №42','initial'))
 const choices=new Map()
 const add=(id,name,holes)=>{
  const key=keyFor(id)
  if(!entry&&park?.key===key&&!id.startsWith("public-"))return
  choices.set(id,{name,key,holes})
  picker.add(new Option(title(name,key),id))
 }
 add('42807','Дворец пионеров · Pro Tour')
 try{for(const p of readParks().filter(complete))add(p.id,p.name,p.holes)}catch{}
 if(globalThis.location?.protocol?.startsWith('http'))catalogRequest().then(data=>{
  for(const p of data.parks){
   choices.set(p.id,{name:p.name,key:keyFor(p.id),holes:p.holes})
   picker.add(new Option('Общий · '+p.name,p.id))
  }
 }).catch(()=>{})
 picker.value='initial';$('schemeRow').hidden=false
 let selected='initial'
 picker.onchange=async()=>{
  const id=picker.value
  if(make){resetGPS();$('maker').inert=true}else stop();picker.disabled=true;$('start').disabled=true;msg('Загружаю схему…')
  try{
   let next=initial
   if(id!=='initial'){
    const item=choices.get(id)
    let holes=item.holes
    if(!holes){
     const r=await fetch('./courses/42807.json',{cache:'no-store'})
     if(!r.ok)throw Error('Не удалось открыть встроенный парк')
     holes=normalize(await r.json())
    }
    try{holes=applyPatch(holes,readPatch(id)).holes}catch{}
    const data=encodePark(item.name,holes,0,1,item.key)
    decodePark(data)
    next={mode:make?'#make':'#scan',entry:false,raw:data}
   }
   raw=next.raw;mode=next.mode;entry=next.entry;park=null
   init();selected=id;if(!make)msg('Схема выбрана · включите камеру')
   try{history.replaceState(null,'',location.pathname+location.search+(raw?mode+'='+raw:''))}catch{}
  }catch(e){picker.value=selected;msg(e.message)}
  finally{if(make)$('maker').inert=false;picker.disabled=false;$('start').disabled=false}
 }
}
