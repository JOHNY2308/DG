import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync('index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
for(const id of ['xrReset','xrResetSettings','xrAlign','xrExit','xrDiag','mapButton','miniWrap','miniTiles','miniCredit','mapDialog','zoomIn','zoomOut','centerMap','simToggle','local','teleport','prevHole','nextHole','chooseHole','teeTarget','basketTarget','go','demo','resume','refreshApp','retry','calibrate','next'])assert.ok(ids.includes(id),id);
let ctx=new Proxy({}, {get:(o,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):k in o?o[k]:()=>{}});
class El {
 constructor(id=''){this.id=id;this.textContent='';this.children=[];this.dataset={};this.style={};this.attributes={};this.handlers={};this.hidden=false;this.open=false;this.clientWidth=100;this.clientHeight=100;this.value='';this.classList={toggle(){},add(){},remove(){}}}
 addEventListener(type,fn,capture=false){(this.handlers[type]??=[]).push({fn,capture})}
 emit(type,ev={}){for(const {fn} of this.handlers[type]??[])fn(ev)}
 replaceChildren(...a){this.children=a}
 add(el){this.children.push(el)}
 append(...el){this.children.push(...el)}
 setAttribute(k,v){this.attributes[k]=v}
 show(){this.open=true}
 showModal(){this.open=true}
 close(){if(this.open){this.open=false;this.onclose?.()}}
 getBoundingClientRect(){return {left:0,top:0,width:this.clientWidth,height:this.clientHeight}}
 setPointerCapture(){}
 getContext(){return ctx}
 play(){return Promise.resolve()}
}
const els=Object.fromEntries(ids.map(id=>[id,new El(id)]));
const moves=[-90,0,180,90].map(m=>{const el=new El;el.dataset.move=m;return el});
const winHandlers={},docHandlers={};
globalThis.document={getElementById:id=>{assert.ok(els[id],'Missing DOM id '+id);return els[id]},createElement:()=>new El,querySelectorAll:s=>s==='[data-move]'?moves:[],hidden:false,addEventListener:(k,fn)=>(docHandlers[k]??=[]).push(fn),body:new El};
globalThis.window={addEventListener:(k,fn)=>winHandlers[k]=fn,removeEventListener:k=>delete winHandlers[k]};
let time=1000;Object.defineProperty(globalThis,'performance',{value:{now:()=>time}});
globalThis.devicePixelRatio=1;globalThis.Image=El;globalThis.Option=class{constructor(text,value){this.text=text;this.value=value}};
const tabStorage=new Map;globalThis.sessionStorage={getItem:k=>tabStorage.get(k)??null,setItem:(k,v)=>tabStorage.set(k,v),removeItem:k=>tabStorage.delete(k)};
const storage=new Map;globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
globalThis.fetch=async url=>({ok:!url.includes('40885'),json:async()=>JSON.parse(readFileSync(url.includes('version.json')?'version.json':'courses/42807.json','utf8'))});
let raf;globalThis.requestAnimationFrame=fn=>raf=fn;
let gps,stopped=0,opened=0,wakes=0,releases=0;
Object.defineProperty(globalThis,'navigator',{value:{mediaDevices:{getUserMedia:async()=>{opened++;return{getTracks:()=>[{stop(){stopped++}}]}}},geolocation:{watchPosition:f=>{gps=f;return 1},clearWatch(){},getCurrentPosition:f=>f({coords:{latitude:55.70429,longitude:37.55693,accuracy:7}})},vibrate(){},wakeLock:{request:async()=>{wakes++;return{released:false,async release(){if(!this.released){this.released=true;releases++}},addEventListener(){}}}},xr:{isSessionSupported:async()=>false}}});
globalThis.confirm=()=>false;globalThis.alert=()=>{};
els.layout.value='42807';els.start.value='0';
const settle=()=>new Promise(r=>setImmediate(r));
const click=id=>els[id].onclick();
const text=(id)=>els[id].textContent;
const pressed=id=>els[id].attributes['aria-pressed'];
const tick=()=>{time+=300;raf()};
document.querySelector=s=>s==='.hub'?{}:null
const app=await import('./app.js');await settle();await settle();
if(process.env.PRO_TEST){
 navigator.xr={};let launches=0
 els.xrNav.onclick=()=>{launches++;app.pauseForXR();app.markXRReady()}
 const path=process.env.PRO_TEST
 if(path==='qr'){await click('playScan');await settle();assert.equal(opened,0);assert.equal(launches,0);click('walk')}
 else click(path)
 await settle();assert.equal(launches,1);assert.equal(opened,0);console.log(path,'Pro only OK');process.exit(0)
}
if(process.env.QR_TEST){await click("playScan");await settle();tick();assert.ok(els.mapDialog.open,text("scanError"));click("walk");assert.equal(text("teeLabel"),"ТИ 1");assert.equal(text("basketDist"),"0 м");assert.equal(pressed("teeTarget"),"true");click("next");assert.equal(pressed("basketTarget"),"true");click("next");assert.equal(text("teeLabel"),"ТИ 2");console.log("QR OK");process.exit(0)}
assert.equal(els.start.children.length,18);
assert.match(text('dataStatus'),/18 отрезков · 1861 м · PAR 58/);
await click('demo');await settle();tick();
assert.equal(opened,1);assert.ok(wakes>0);assert.equal(text('holeLabel'),'ТИ 1');assert.equal(text('teeDist'),'8 м');assert.equal(text('basketDist'),'95 м');
assert.equal(pressed('teeTarget'),'true');assert.equal(pressed('basketTarget'),'false');
click('basketTarget');assert.equal(pressed('basketTarget'),'true');assert.match(text('next'),/Следующая ти/);
click('teeTarget');assert.equal(pressed('teeTarget'),'true');click('next');assert.equal(pressed('basketTarget'),'true');click('next');assert.equal(text('holeLabel'),'ТИ 2');assert.equal(pressed('teeTarget'),'true');
click('prevHole');click('prevHole');assert.equal(text('holeLabel'),'ТИ 18');click('nextHole');assert.equal(text('holeLabel'),'ТИ 1');
click('chooseHole');assert.equal(els.holeDialog.open,true);assert.equal(els.holeGrid.children.length,18);els.holeGrid.children[5].onclick();assert.equal(text('holeLabel'),'ТИ 6');assert.equal(els.holeDialog.open,false);
els.holesNav.emit('pointerdown',{pointerId:1,pointerType:'touch',clientX:240,clientY:100});els.holesNav.emit('pointerup',{pointerId:1,clientX:100,clientY:100,preventDefault(){}});assert.equal(text('holeLabel'),'ТИ 7');
click('local');let dist=text('teeDist');moves[1].onclick();assert.notEqual(text('teeDist'),dist);assert.equal(text('teeDist'),'6 м');moves[2].onclick();assert.equal(text('teeDist'),'8 м');
await click('teleport');assert.equal(text('holeLabel'),'ТИ 1');assert.equal(text('teeDist'),'15 м');click('nextHole');assert.equal(text('holeLabel'),'ТИ 2');assert.equal(text('teeDist'),'15 м');
tick();assert.ok(els.miniTiles.children.length);assert.ok(els.miniTiles.children.every(i=>i.src.startsWith('https://tile.openstreetmap.org/')));
click('mapButton');assert.equal(els.mapDialog.open,true);assert.ok(els.tiles.children.length);const tileURL=els.tiles.children[0].src;click('zoomIn');assert.notEqual(els.tiles.children[0].src,tileURL);click('zoomOut');click('centerMap');click('mapClose');assert.equal(els.mapDialog.open,false);
click('settings');assert.equal(els.panel.open,true);
const angleBefore=storage.get('dg-vertical-calibration')
click('vOpen');assert.equal(els.panel.open,false);assert.equal(els.visor.hidden,false)
els.verticalQuick.oninput({target:{value:'3.2'}});click('vUp');assert.equal(text('verticalQuickValue'),'3.3°')
click('vFade');click('vMove');assert.equal(els.visor.dataset.up,'yes');click('vCancel');assert.equal(storage.get('dg-vertical-calibration'),angleBefore)
click('vQuick');click('verticalReset');click('vDown');click('vSave');assert.equal(storage.get('dg-vertical-calibration'),'-0.1')
click('vQuick');click('verticalReset');click('vSave');click('settings');click('close');click('back');assert.equal(els.nav.hidden,true);assert.ok(stopped>0);
els.start.value='6';click('go');await settle();assert.equal(text('holeLabel'),'ТИ 7');assert.equal(text('progress'),'1/18');assert.equal(text('teeDist'),'— м');gps({coords:{latitude:55.71,longitude:37.54,accuracy:4}});tick();assert.match(text('teeDist'),/^\d+ м$/);click('basketTarget');assert.equal(JSON.parse(storage.get('dg15-round')).phase,1);click('back');click('resume');await settle();assert.equal(text('holeLabel'),'ТИ 7');assert.equal(pressed('basketTarget'),'true');click('back');
// Real app callbacks: an interrupted Pro session must never start Lite on unlock.
click('demo');await settle();click('nextHole');click('basketTarget');const oldHole=text('holeLabel'),oldDistance=text('basketDist');
app.pauseForXR();app.markXRReady();app.rememberFloor({schema:1,at:Date.now(),cameraHeight:1.38,browserOffset:.12});const beforeUnlock=opened;
document.hidden=true;for(const fn of docHandlers.visibilitychange)fn();
app.handleXREnd({reason:'interrupted'});assert.equal(els.xrResumePanel.hidden,false);assert.equal(els.cameraRetryInline.hidden,true);
document.hidden=false;for(const fn of docHandlers.visibilitychange)fn();await settle();tick();
assert.equal(opened,beforeUnlock,'must not open Lite camera on involuntary end');assert.equal(text('holeLabel'),oldHole);assert.equal(text('basketDist'),oldDistance);assert.equal(pressed('basketTarget'),'true');
assert.match(text('resumeSummary'),/ТИ 2 · цель: корзина/);assert.match(text('resumeDetail'),/Высота пола сохранена/);
let saved=JSON.parse(tabStorage.get('dg-active-round-v1'));assert.equal(saved.mode,'pro');assert.equal(saved.index,1);assert.equal(saved.phase,1);assert.equal(saved.floorMemory.cameraHeight,1.38);
app.pauseForXR();app.markXRReady();assert.equal(els.xrResumePanel.hidden,true);assert.equal(opened,beforeUnlock);
app.handleXREnd({reason:'error',message:'NotAllowedError'});assert.equal(els.xrResumePanel.hidden,false);assert.match(text('resumeDetail'),/NotAllowedError/);
click('resumeLite');await settle();tick();assert.equal(opened,beforeUnlock+1);assert.equal(els.xrResumePanel.hidden,true);assert.equal(text('holeLabel'),oldHole);
// Lite camera is stopped while hidden and reopened upon visibility.
document.hidden=true;for(const fn of docHandlers.visibilitychange)fn();assert.equal(els.camera.srcObject,null);assert.ok(releases>0);const beforeLite=opened;
document.hidden=false;for(const fn of docHandlers.visibilitychange)fn();await settle();tick();assert.equal(opened,beforeLite+1);assert.equal(els.cameraRetryInline.hidden,true);
// A camera request resolving after AR Pro takes over must release its stale track.
const getMedia=navigator.mediaDevices.getUserMedia;let resolveLate,lateStopped=0;
navigator.mediaDevices.getUserMedia=()=>new Promise(r=>resolveLate=r);
click('retry');app.pauseForXR();resolveLate({getTracks:()=>[{kind:'video',readyState:'live',stop(){lateStopped++}}]});await settle();assert.ok(lateStopped>0);assert.equal(els.camera.srcObject,null);
navigator.mediaDevices.getUserMedia=getMedia;
// Recreate the document's app module with the checkpoint saved before pagehide.
app.pauseForXR();app.markXRReady();winHandlers.pagehide();assert.equal(JSON.parse(tabStorage.get('dg-active-round-v1')).mode,'pro');
const beforeReload=opened;await import('./app.js?reload=1');await settle();await settle();tick();
assert.equal(els.xrResumePanel.hidden,false);assert.equal(text('holeLabel'),oldHole);assert.equal(pressed('basketTarget'),'true');assert.equal(text('basketDist'),oldDistance);assert.equal(opened,beforeReload);assert.equal(JSON.parse(tabStorage.get('dg-active-round-v1')).floorMemory.cameraHeight,1.38);
click('back');assert.equal(tabStorage.get('dg-active-round-v1'),undefined);
console.log('Lifecycle UI: lock/end/unlock stays Pro paused; explicit resumption or Lite, camera restart, pagehide and tab reload preserve hole, target and position; finishing clears checkpoint OK');
console.log('UI smoke: camera API mock, all 18 holes, custom start, direct targets, swipe, movement, local/park demo, both OSM tile layers, zoom, settings, save/resume OK');

// Park editor and shared basemap controls, exercised with DOM/GPS/network doubles.
click('newPark');assert.equal(els.parkEditor.open,true);assert.match(text('parkStatus'),/GPS ±7/);
els.parkName.value='Мой парк';els.parkName.oninput();click('parkGpsMark');assert.match(text('editTee'),/✓/);assert.equal(pressed('editBasket'),'true');
const tap=(x,y)=>{const event={pointerId:1,clientX:x,clientY:y,target:{closest:()=>false}};els.editorMap.onpointerdown(event);els.editorMap.onpointerup(event)};
tap(35,65);assert.match(text('editBasket'),/✓/);assert.match(text('parkCounts'),/1 \/ 1/);
click('parkLayer');assert.ok(els.editorTiles.children.every(x=>x.src.includes('arcgisonline')));assert.equal(storage.get('dg-map-layer'),'satellite');
click('parkAdd');click('parkCenterMark');click('parkSave');await settle();assert.match(text('dataStatus'),/Черновик/);assert.equal(els.go.disabled,true);const parkid=els.layout.value;
click('editPark');click('parkNext');tap(30,65);assert.match(text('parkCounts'),/2 \/ 2/);els.parkPar.value='4';els.parkPar.onchange();click('parkSave');await settle();
assert.equal(els.layout.value,parkid);assert.equal(els.start.children.length,2);assert.match(text('dataStatus'),/PAR 7/);
els.start.value='1';click('go');await settle();gps({coords:{latitude:55.70429,longitude:37.55693,accuracy:7}});tick();assert.equal(text('holeLabel'),'ТИ 2');assert.ok(els.miniTiles.children.every(x=>x.src.includes('arcgisonline')));
click('mapButton');assert.ok(els.tiles.children.every(x=>x.src.includes('arcgisonline')));click('mapLayer');assert.ok(els.tiles.children.every(x=>x.src.includes('openstreetmap')));assert.ok(els.miniTiles.children.every(x=>x.src.includes('openstreetmap')));click('mapClose');click('back');
click('importOpen');els.metrixLink.value='https://discgolfmetrix.com/course/42807';els.metrixCode.value='';await click('importMetrix');assert.equal(els.parkEditor.open,true);assert.match(text('parkCounts'),/18 \/ 18/);click('parkSave');await settle();assert.equal(els.layout.value,'metrix-42807');assert.equal(els.start.children.length,18);
console.log('Park editor UI mock: GPS, map tap, switch layer, draft, reopen, PAR, save, select, start 2, both nav maps and Metrix snapshot import OK');

// Real-course field editor UI integration (mock sensors/camera).
const {normalize,bearing,distance}=await import('./core.js');
const layout=normalize(JSON.parse(readFileSync('courses/42807.json','utf8')));
els.start.value='0';click('fieldStart');await settle();assert.equal(els.fieldPanel.hidden,false);assert.equal(els.fieldCanvas.hidden,false);
gps({coords:{latitude:layout[0].tee[0],longitude:layout[0].tee[1],accuracy:4}});
const a=bearing(layout[0].tee,layout[0].basket);winHandlers.deviceorientationabsolute({type:'deviceorientationabsolute',alpha:(360-a)%360,beta:90,gamma:0,absolute:true});
tick();click('fieldAnchor');assert.equal(pressed('fieldAnchor'),'true');tick();
const ev=(x,y)=>({pointerId:99,clientX:x,clientY:y,button:0,preventDefault(){}});
els.fieldCanvas.onpointerdown(ev(50,50));els.fieldCanvas.onpointermove(ev(68,50));els.fieldCanvas.onpointerup(ev(68,50));
assert.equal(els.fieldConfirmPoint.disabled,false);assert.equal(storage.get('dg-coordinate-patches-v1'),undefined,'unconfirmed preview must never persist');
click('fieldConfirmPoint');const patches=JSON.parse(storage.get('dg-coordinate-patches-v1'));assert.equal(patches['metrix-42807'].changes.length,1);
const patch=patches['metrix-42807'].changes[0];assert.equal(patch.kind,'basket');assert.ok(Math.abs(distance(patch.from,patch.to)-.45)<.01);
assert.deepEqual(patch.from,layout[0].basket);assert.equal(els.fieldConfirmPoint.disabled,true);
click('fieldClose');assert.equal(els.fieldPanel.hidden,true);assert.equal(els.nav.hidden,false);click('back');await click('load');await settle();assert.match(text('dataStatus'),/патч 1/);
console.log('Field editor UI mock: select basket, tee origin, finger drag, confirmation only, shared Metrix patch, return to standard navigation OK');

// Demo: same ground drag and private checkpoint, no shared course patch writes.
const realPatchBefore=storage.get('dg-coordinate-patches-v1');
click('demo');await settle();gps({coords:{latitude:55.71,longitude:37.54,accuracy:4}});winHandlers.deviceorientationabsolute({type:'deviceorientationabsolute',alpha:0,beta:90,gamma:0,absolute:true});tick();
const initialDemo=JSON.parse(tabStorage.get('dg-active-round-v1')).route[0];
click('correctTee');assert.equal(pressed('fieldTee'),'true');assert.equal(els.fieldPanel.hidden,false);tick();
els.fieldCanvas.onpointerdown(ev(50,50));els.fieldCanvas.onpointermove(ev(90,10));els.fieldCanvas.onpointerup(ev(90,10));
assert.equal(els.fieldConfirmPoint.disabled,false);click('fieldConfirmPoint');let demoSaved=JSON.parse(tabStorage.get('dg-active-round-v1'));
assert.ok(Math.abs(distance(initialDemo.tee,demoSaved.route[0].tee)-Math.sqrt(2))<.01);assert.deepEqual(initialDemo.basket,demoSaved.route[0].basket);assert.equal(storage.get('dg-coordinate-patches-v1'),realPatchBefore);
click('fieldClose');click('correctBasket');assert.equal(pressed('fieldBasket'),'true');tick();
click('fieldFine');els.fieldCanvas.onpointerdown(ev(50,50));els.fieldCanvas.onpointermove(ev(90,50));els.fieldCanvas.onpointerup(ev(90,50));click('fieldConfirmPoint');
demoSaved=JSON.parse(tabStorage.get('dg-active-round-v1'));assert.ok(Math.abs(distance(demoSaved.route[0].basket,initialDemo.basket)-.25)<.01);assert.equal(storage.get('dg-coordinate-patches-v1'),realPatchBefore);
globalThis.confirm=()=>true;click('fieldUndoPoint');assert.deepEqual(JSON.parse(tabStorage.get('dg-active-round-v1')).route[0].basket,initialDemo.basket);click('fieldClose');click('northOpen');els.northDegrees.value='80';click('northApply');click('northOpen');assert.match(text('northStatus'),/80°.*ручная/);click('northAuto');assert.match(text('northStatus'),/0°/);click('northClose');click('back');globalThis.confirm=()=>false;
console.log('Demo: direct corrections, bounded ground drag, 25 cm fine step, reset, manual compass and unchanged real patch OK');

// Home preset, long press into edit, twist is a compass operation by itself.
click('demo');await settle();winHandlers.deviceorientationabsolute({type:'deviceorientationabsolute',alpha:0,beta:90,gamma:0,absolute:true});click('homeTargets');tick();
assert.equal(text('teeDist'),'2 м');assert.equal(text('basketDist'),'5 м');
els.navTouch.onpointerdown(ev(50,70));await new Promise(r=>setTimeout(r,580));assert.equal(els.fieldPanel.hidden,false,'long press of visible marker enters editor');tick();
const fingerprint=JSON.stringify(JSON.parse(tabStorage.get('dg-active-round-v1')).route);
const finger=(id,x,y)=>({...ev(x,y),pointerId:id});
els.fieldCanvas.onpointerdown(finger(1,30,40));els.fieldCanvas.onpointerdown(finger(2,70,40));els.fieldCanvas.onpointermove(finger(2,70,50));els.fieldCanvas.onpointerup(finger(2,70,50));els.fieldCanvas.onpointerup(finger(1,30,40));
assert.equal(JSON.stringify(JSON.parse(tabStorage.get('dg-active-round-v1')).route),fingerprint,'twist does not alter coordinates');assert.match(text('northStatus'),/ручная/);assert.equal(els.fieldConfirmPoint.disabled,true);
click('fieldClose');click('northOpen');click('northScan');
for(let i=0;i<8;i++)winHandlers.deviceorientationabsolute({type:'deviceorientationabsolute',alpha:(360-(i*45+22.5))%360,beta:90,gamma:0,absolute:true});
assert.equal(els.northProgress.value,8);assert.match(text('northQuality'),/Абсолютная точность не подтверждена/);click('northAuto');click('northClose');click('back');
console.log('Home near targets, long press, two-finger compass twist without coordinate changes, eight compass sectors OK');

const patchFix=storage.get('dg-coordinate-patches-v1')
click('startLocal');await settle();assert.ok(els.fixDialog.open)
gps({coords:{latitude:59.9,longitude:30.3,accuracy:3}});tick()
assert.equal(text('teeDist'),'0 м')
winHandlers.deviceorientationabsolute({type:'deviceorientationabsolute',alpha:0,beta:90,gamma:0,absolute:true})
click('fixAim');assert.equal(els.aimOverlay.hidden,false);click('aimOK');assert.equal(els.aimOverlay.hidden,true)
assert.equal(storage.get('dg-coordinate-patches-v1'),patchFix)
assert.equal(JSON.parse(tabStorage.get('dg-active-round-v1')).positionMode,'local')
click('back')
// GPS filtering and local anchor on the real course (Lite freezes rather than fakes steps).
click('go');await settle();gps({coords:{latitude:layout[0].tee[0],longitude:layout[0].tee[1],accuracy:4}});tick();
const beforeJump=text('teeDist');gps({coords:{latitude:59.9,longitude:30.3,accuracy:3}});tick();assert.equal(text('teeDist'),beforeJump);assert.match(text('positionGPS'),/пределами парка/);
click('positionOpen');els.anchorHole.value=String(layout[0].number);click('anchorBasket');tick();assert.equal(text('basketDist'),'0 м');assert.match(text('positionStatus'),/зафиксирована/);
const anchor=JSON.parse(tabStorage.get('dg-active-round-v1'));assert.equal(anchor.positionMode,'local');assert.ok(anchor.position);
gps({coords:{latitude:59.9,longitude:30.3,accuracy:3}});tick();assert.equal(text('basketDist'),'0 м');assert.match(text('positionGPS'),/не совпадает/);
click('positionOpen');click('positionGPSReturn');assert.equal(JSON.parse(tabStorage.get('dg-active-round-v1')).positionMode,'local','declining bad GPS does not move player');
click('anchorMap');assert.equal(els.mapPositionPick.hidden,false);const pe={pointerId:1,clientX:50,clientY:50,target:{closest:()=>false}};els.osm.onpointerdown(pe);els.osm.onpointerup(pe);assert.equal(els.mapPickConfirm.disabled,false);click('mapPickConfirm');assert.equal(els.mapDialog.open,false);
const pLocal=JSON.parse(tabStorage.get('dg-active-round-v1')).position;gps({coords:{latitude:pLocal[0],longitude:pLocal[1],accuracy:3}});gps({coords:{latitude:pLocal[0],longitude:pLocal[1],accuracy:3}});gps({coords:{latitude:pLocal[0],longitude:pLocal[1],accuracy:3}});assert.match(text('positionGPS'),/GPS снова рядом/);
click('positionOpen');click('positionGPSReturn');assert.equal(JSON.parse(tabStorage.get('dg-active-round-v1')).positionMode,'gps');click('back');
console.log('Real position: reject remote spoof even with 3m claimed accuracy, basket/map manual anchor, ignore GPS, recovery advice, explicit GPS return OK');

// Elevation edits in demo, two-finger vertical gesture, no compass change, no real patch writes.
const patchBeforeHeight=storage.get('dg-coordinate-patches-v1');click('demo');await settle();winHandlers.deviceorientationabsolute({type:'deviceorientationabsolute',alpha:0,beta:90,gamma:0,absolute:true});click('homeTargets');tick();click('correctBasket');tick();
const oldH=JSON.parse(tabStorage.get('dg-active-round-v1')).route[0];click('fieldHeightUp');assert.equal(Number(els.fieldHeight.value),.1);click('fieldCancelPoint');assert.equal(Number(els.fieldHeight.value),0);
els.fieldCanvas.onpointerdown(finger(1,30,70));els.fieldCanvas.onpointerdown(finger(2,70,70));els.fieldCanvas.onpointermove(finger(1,30,30));els.fieldCanvas.onpointermove(finger(2,70,30));els.fieldCanvas.onpointerup(finger(2,70,30));els.fieldCanvas.onpointerup(finger(1,30,30));const expected=pressed('fieldFine')==='true'?.25:1;assert.equal(Number(els.fieldHeight.value),expected);click('fieldConfirmPoint');
const raised=JSON.parse(tabStorage.get('dg-active-round-v1')).route[0];assert.equal(raised.basketHeight,expected);assert.deepEqual(raised.basket,oldH.basket);assert.deepEqual(raised.tee,oldH.tee);assert.equal(storage.get('dg-coordinate-patches-v1'),patchBeforeHeight);click('fieldClose');assert.match(text('basketHeightLabel'),/Отм\./);click('back');
console.log('Elevation: precise ±10cm, cancel, parallel two-finger vertical gesture, independent coordinate, display and demo isolation OK');

// Direct editor/WebXR projection integration: no schematic draw in Pro, and
// touching the upper part of the actual luminous pillar selects and edits it.
const {initFieldEditor}=await import('./field-editor.js');
const {xrCamera,project}=await import('./field-geometry.js');
const {destinationPoint}=await import('./placement.js');
const origin=[55.71,37.54],testHoles=[
 {number:1,tee:destinationPoint(origin,0,10),basket:destinationPoint(origin,0,55),par:3,length:45},
 {number:2,tee:destinationPoint(origin,20,20),basket:destinationPoint(origin,20,65),par:3,length:45}
];
const editor=initFieldEditor({state:()=>({active:true,route:testHoles,hole:testHoles[0],mode:'pro-active',position:origin,layout:'test-pro',base:testHoles}),onCommit(){},exportPatch(){},openMap(){},openPro(){}});
els.fieldCanvas.clientWidth=400;els.fieldCanvas.clientHeight=800;editor.open();
const pose={views:[{projectionMatrix:[1.4,0,0,0,0,1.8,0,0,0,0,-1,-1,0,0,-.2,0],transform:{orientation:{x:0,y:0,z:0,w:1},position:{x:0,y:1.55,z:0}}}]};
const pro=xrCamera(pose,0,0,400,800);
let scene=editor.render(pro);assert.equal(scene.items.length,4);assert.ok(scene.items.find(x=>x.k==='basket'&&x.number==='2').beam);
const upper=project(pro,origin,testHoles[1].basket,8*Math.max(1,Math.min(3,65/45)));
els.fieldCanvas.onpointerdown(ev(upper.x,upper.y));assert.equal(els.fieldHole.value,'2');assert.equal(pressed('fieldBasket'),'true');
els.fieldCanvas.onpointermove(ev(upper.x+30,upper.y));els.fieldCanvas.onpointerup(ev(upper.x+30,upper.y));
scene=editor.render(pro);const draft=scene.items.find(x=>x.k==='basket'&&x.number==='2');assert.ok(Math.abs(distance(draft.p,testHoles[1].basket)-.75)<.01);assert.equal(storage.has('dg-coordinate-patches-v1'),true);
click('fieldSolo');scene=editor.render(pro);assert.equal(scene.items.length,1);assert.equal(scene.items[0].number,'2');assert.ok(scene.items[0].beam);assert.equal(pressed('fieldSolo'),'true');
click('fieldCancelPoint');scene=editor.render(pro);assert.deepEqual(scene.items[0].p,testHoles[1].basket);click('fieldSolo');assert.equal(editor.render(pro).items.length,4);
editor.close(true);console.log('AR Pro editor UI: all 3D targets, beam hit selection, drag preview, fixed range, solo, cancel OK');
