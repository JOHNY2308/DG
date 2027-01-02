import {replay} from './replay.js?v=641'
const $=id=>document.getElementById(id),num=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—'
let frames=[],index=0,local=false,timer,at,start
const colors=['#68e4ff','#ffb67c','#caff69','#dfabff']
const charts=[
 ['Путь · м',['xr','g'],['XR','GPS']],
 ['Высота в XR · м',['cam','floor','datum','target'],['Камера','Пол','Ноль','Корзина']],
 ['Направление · °',['course','heading'],['XR','Компас']],
 ['Корзина · % экрана',['screen'],['Y']],
 ['Гироскоп · °/с',['gyro'],['Модуль']],
 ['Ускорение без тяжести · м/с²',['acc'],['Модуль']]]
for(const [title] of charts){const card=document.createElement('article');card.innerHTML='<h2>'+title+'</h2><small></small><canvas></canvas>';document.querySelector('main').append(card)}
function stop(){clearInterval(timer);timer=null;$('play').textContent='▶'}
function openLog(log,name){
 stop();const data=replay(log);frames=data.frames;index=0
 $('lab').hidden=false;$('notice').textContent=name+' · '+frames.length+' кадров · '+data.events.length+' событий'
 $('seek').max=frames.length-1
 $('events').replaceChildren(new Option('Перейти к событию или метке',''))
 for(const e of data.events)$('events').add(new Option(num((frames[e.i].time-frames[0].time)/1000)+' с · '+e.label,e.i))
 draw()
}
function draw(){
 if(!frames.length)return
 const f=frames[index],r=f.raw
 $('seek').value=index;$('clock').textContent=num((f.time-frames[0].time)/1000)+' с'
 $('state').textContent=(r.event||r.tracking||'Кадр')+' · Отрезок '+(r.hole??'—')+' · GPS ±'+num(r.gps?.accuracy,0)+' м · Расхождение '+num(f.diff)+' м · '+(r.gpsWhy||'Нет решения в журнале')+($('mode').value==='filtered'?' · Фильтр: '+f.why:'')
 document.querySelector('pre').textContent=JSON.stringify({...r,actions:f.actions},null,2)
 const part=local?frames.filter(v=>Math.abs(v.time-f.time)<=10000):frames
 charts[0][1][1]=$('mode').value
 charts.forEach(([,keys,labels],k)=>{
 const card=document.querySelectorAll('article')[k],cv=card.querySelector('canvas'),ctx=cv.getContext('2d'),w=cv.clientWidth,h=220
 cv.width=w*2;cv.height=h*2;ctx.scale(2,2)
 const legend=card.querySelector('small');legend.replaceChildren()
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity
 const series=keys.map((key,j)=>{
 const s=document.createElement('span');s.style.color=colors[j];s.textContent='● '+labels[j]+' '+(k?num(f[key],2):'')+'  ';legend.append(s)
 return part.map(v=>{const [x,y]=k?[(v.time-frames[0].time)/1000,v[key]]:v[key]??[]
 if(!Number.isFinite(x)||!Number.isFinite(y))return null
 xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);return [x,y,v.segment,v===f]})})
 ctx.fillStyle='#aec3cd';ctx.font='11px system-ui'
 if(!isFinite(xmin)){ctx.fillText('Нет данных в записи',14,110);return}
 const sx=(w-68)/Math.max(.01,xmax-xmin),sy=(h-45)/Math.max(.01,ymax-ymin)
 const X=x=>w/2+18+(x-(xmin+xmax)/2)*(k?sx:Math.min(sx,sy)),Y=y=>h/2-5+(k===3?1:-1)*(y-(ymin+ymax)/2)*(k?sy:Math.min(sx,sy))
 for(let a=0;a<=4;a++){const y=ymin+(ymax-ymin)*a/4;if(a&&ymax===ymin)break;ctx.fillStyle='#2e444c';ctx.fillRect(48,Y(y),w-55,1);ctx.fillStyle='#b8cbd0';ctx.fillText(num(y,2),1,Y(y)+3)}
 ctx.fillText(num(xmin)+(k?' с':' м'),42,h-4);ctx.fillText(num(xmax)+(k?' с':' м'),w-58,h-4)
 if(k){ctx.fillStyle='#ffffff88';ctx.fillRect(X((f.time-frames[0].time)/1000),8,1,h-30)}
 series.forEach((points,j)=>{ctx.beginPath();ctx.strokeStyle=colors[j];ctx.lineWidth=2;let prev,mark
 for(const p of points){if(p){const x=X(p[0]),y=Y(p[1]);if(prev&&prev[2]===p[2]&&!(k===2&&Math.abs(prev[1]-p[1])>180))ctx.lineTo(x,y);else ctx.moveTo(x,y);if(p[3])mark=[x,y]}prev=p}
 ctx.stroke();if(mark){ctx.beginPath();ctx.fillStyle=colors[j];ctx.arc(...mark,4,0,Math.PI*2);ctx.fill()}})
 })
}
function seek(t){let l=0,h=frames.length-1;while(l<h){const mid=(l+h)>>1;if(frames[mid].time<t)l=mid+1;else h=mid}index=l;draw()}
$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>80000000)throw Error('Файл больше 80 МБ');openLog(JSON.parse(await file.text()),file.name)}catch(err){stop();$('lab').hidden=true;$('notice').textContent='Не удалось открыть журнал. '+err.message}e.target.value=''}
$('example').onclick=()=>openLog({marks:[13500],rows:Array.from({length:301},(_,i)=>{
 const t=i/10,bad=t>=12&&t<17
 return {time:i*100,hole:5,camera:{x:2*Math.sin(t/4),y:1.6+.04*Math.sin(t*7),z:-t},position:[55.7,37.55],gps:{point:[55.7+Math.floor(t)/111200,37.55+(bad?.0005:0)],accuracy:bad?100:6},offset:0,yaw:15,heading:t>20?45:15,floor:t>22?.4:0,datum:0,rendered:{basket:{x:0,y:0,z:-40}},quaternion:{x:0,y:0,z:0,w:1},projection:[[1,0,0,0,0,1.7,0,0,0,0]],imu:{gyro:[0,0,Math.sin(t)*20],accel:[0,0,Math.cos(t)]}}
})},'Синтетический пример')
$('play').onclick=()=>{if(timer)return stop();if(index===frames.length-1)index=0;at=frames[index].time;start=performance.now();$('play').textContent='Ⅱ';timer=setInterval(()=>{seek(at+(performance.now()-start)*Number($('speed').value));if(index===frames.length-1)stop()},100)}
$('speed').onchange=()=>{at=frames[index].time;start=performance.now()}
$('seek').oninput=e=>{stop();index=+e.target.value;draw()}
$('events').onchange=e=>{if(e.target.value==='')return;stop();index=+e.target.value;e.target.selectedIndex=0;draw()}
for(const [id,d] of [['back',-5000],['fwd',5000]])$(id).onclick=()=>{stop();seek(frames[index].time+d)}
$('mode').onchange=draw;$('window').onclick=()=>{local=!local;$('window').textContent=local?'Вся запись':'Окно ±10 с';draw()}
window.onresize=draw
