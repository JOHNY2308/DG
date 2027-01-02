import {distance} from './core.js';
// Integration test: execute actual WebXR controller against mocked Three.js and XR frames.
// No claim of physical ARCore / browser testing.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initXR} from './xr.js';
import {localTeeFromHit,destinationPoint} from './placement.js';
const html=readFileSync('index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length);
class Vec {
 constructor(x=0,y=0,z=0){this.set(x,y,z)}
 set(x,y,z){Object.assign(this,{x,y,z});return this}
 copy(v){return this.set(v.x,v.y,v.z)}
 applyQuaternion(){return this}
}
class Color {constructor(hex){this.hex=hex}setHex(hex){this.hex=hex}}
class Mat{constructor(options={}){Object.assign(this,options);this.color=new Color(options.color)}clone(){return new Mat({...this,color:this.color.hex})}dispose(){}}
class Geometry{rotateX(){return this}dispose(){}}
class Obj {
 constructor(geometry,material){Object.assign(this,{geometry,material,visible:true,children:[],position:new Vec,rotation:new Vec,scale:new Vec})}
 add(...o){this.children.push(...o)}
 clone(){const c=new Obj(this.geometry,this.material);c.position.copy(this.position);c.children=this.children.map(x=>x.clone());return c}
 traverse(fn){fn(this);for(const x of this.children)x.traverse(fn)}
}
class Shape{moveTo(){}lineTo(){}closePath(){}}
class El extends EventTarget{constructor(id){super();this.id=id;this.hidden=false;this.disabled=false;this.textContent='';this.dataset={};this.style={};this.open=false;this.value=0}setAttribute(k,v){this[k]=v}getContext(){return{clearRect(){},fillText(){}}}close(){this.open=false}remove(){}}
const els=Object.fromEntries(ids.map(id=>[id,new El(id)]));
const main=new El('main'),classes=new Set;
globalThis.document={getElementById:id=>{assert.ok(els[id],'Missing DOM id '+id);return els[id]},querySelector:s=>main,createElement:()=>new El,body:{classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)},append(){}}};
let clock=0;Object.defineProperty(globalThis,'performance',{value:{now:()=>clock}});
globalThis.innerWidth=390;globalThis.innerHeight=844;
let lastRenderer;
class Renderer{
 constructor(){lastRenderer=this;this.domElement=new El;this.ref=new EventTarget;this.xr={setReferenceSpaceType(){},setSession:async()=>{},getReferenceSpace:()=>this.ref}}
 setClearColor(){}setSize(){}setAnimationLoop(fn){this.loop=fn}render(scene){this.scene=scene}dispose(){}
}
const T={Group:Obj,Scene:Obj,PerspectiveCamera:Obj,Mesh:Obj,LineSegments:Obj,WebGLRenderer:Renderer,MeshBasicMaterial:Mat,LineBasicMaterial:Mat,PlaneGeometry:Geometry,EdgesGeometry:Geometry,RingGeometry:Geometry,CircleGeometry:Geometry,SphereGeometry:Geometry,CylinderGeometry:Geometry,ShapeGeometry:Geometry,Shape,CanvasTexture:class{dispose(){}},Vector3:Vec,Quaternion:class{},DoubleSide:2,AdditiveBlending:2};
let xrSession,failRequest=false,withBrowserFloor=true,browserFloorY=0;
class Session extends EventTarget{visibilityState='visible';async requestReferenceSpace(type){if(type==='local-floor'&&!withBrowserFloor)throw Error('Unsupported');return{type}}async requestHitTestSource(){return{cancel(){}}}async end(){this.dispatchEvent(new Event('end'))}}
let vibrations=0;
Object.defineProperty(globalThis,'navigator',{value:{xr:{isSessionSupported:async()=>true,requestSession:async()=>{if(failRequest)throw Error('Mock camera unavailable');xrSession=new Session;return xrSession}},vibrate(){vibrations++}}});
globalThis.alert=(e)=>{throw Error(e)};
let tagFix=null,tagHeading=null,scanLaunch=true,rehearsal=false,fieldMode=false,fieldFrames=0,lastFieldPose=null,fieldData=null,manualNorth=false,northCommand=null,demoMode=true,positionMode='auto',anchorRevision=0,playerElevation=0,localNeedsAnchor=false,trackStatus='none';
let mode='lite',endReasons=[],readyCalls=0,fastFloor=false,floorMemory=null,memoryWrites=0;
let active=true,phase=1,aligns=0,pauses=0,resumes=0,begins=0,moves=0,placements=0,simMode='park',localPristine=false,localEpoch=1,virtualMotion={east:0,north:0};
let position=[55.71,37.54],hole={number:6,par:3,length:87,tee:[55.71005,37.54],basket:[55.71084,37.54]};
const controller=await initXR({pinPlayer:p=>{position=p;anchorRevision++;localNeedsAnchor=false},pauseCamera:()=>{pauses++;mode='pro-starting'},resumeCamera:r=>{resumes++;endReasons.push(r.reason);mode=r.reason==='lite'?'lite':'pro-paused'},onSessionReady:()=>{readyCalls++;mode='pro-active'},rememberFloor:m=>{floorMemory=m;memoryWrites++},beginDemo:()=>begins++,fieldFrame:p=>{fieldFrames++;lastFieldPose=p;return p?fieldData:null},reportTracking:t=>{if(t==='recovered')localNeedsAnchor=false;trackStatus=t;if(t==='lost'&&positionMode==='local')localNeedsAnchor=true},state:()=>({xrTrack:trackStatus,tagFix,tagHeading,scanLaunch,rehearsal,fieldMode,active,demo:demoMode,position,positionMode,anchorRevision,playerElevation,localNeedsAnchor,heading:0,manualNorth,northCommand,source:'Компас',fresh:true,hole,phase,simMode,localPristine,localEpoch,virtualMotion,mode,fastFloor,floorMemory}),placeLocalTee:({viewer,hit,offset})=>{assert.equal(simMode,'local');placements++;localPristine=false;hole=localTeeFromHit(position,hole,viewer,hit,offset);return hole},movePhysical:(az,m)=>{moves++;position=destinationPoint(position,az,m)},alignLocal:()=>aligns++,reportHeading:()=>{},loadThree:async()=>T});
assert.equal(els.xrStart.disabled,false);
await els.xrStart.onclick();let renderer=lastRenderer;
assert.equal(begins,1);assert.equal(pauses,1);assert.ok(classes.has('floor-scanning'));assert.equal(els.floorConfirm.disabled,true);
const hit=(y=0,x=0,z=-1.5,n=1)=>({getPose:()=>({transform:{matrix:[1,0,0,0,0,n,0,0,0,0,1,0,x,y,z,1]}})});
let viewerPosition={x:0,y:1.35,z:0};
const frame=(results=[],tracking=true)=>{clock+=100;renderer.loop(clock,{getViewerPose:ref=>tracking?{transform:{position:ref?.type==='local-floor'?{...viewerPosition,y:viewerPosition.y-browserFloorY}:viewerPosition,orientation:{x:0,y:0,z:0,w:1}}}:null,getHitTestResults:()=>results})};
const obj=name=>renderer.scene.children.find(x=>x.name===name);
frame([]);
assert.equal(obj('floorMarker').visible,false);assert.equal(obj('tee').visible,false);assert.equal(obj('basketBeam').visible,false);
frame([hit(1.0),hit(0,0,-1.5,.1)]);
assert.equal(els.floorScanPanel.dataset.stage,'searching');
assert.equal(els.floorConfirm.disabled,true);
frame([hit()]);
assert.equal(els.floorScanPanel.dataset.stage,'stabilizing');
assert.equal(obj('floorMarker').visible,true);
assert.equal(obj('floorMarker').children[1].material.color.hex,0xffcf66);
assert.equal(obj('tee').visible,false);
els.floorConfirm.onclick();assert.equal(aligns,0,'premature tap must not confirm');
for(let i=0;i<7;i++)frame([hit()]);
assert.equal(els.floorScanPanel.dataset.stage,'ready');
assert.equal(els.floorConfirm.disabled,false);
assert.equal(obj('floorMarker').children[1].material.color.hex,0xcaff58);
assert.ok(Math.abs(obj('floorMarker').position.y-.012)<1e-8);
assert.equal(obj('tee').visible,false,'no navigation before confirmation');
// Tracking loss invalidates a proposed but unconfirmed point.
frame([],false);assert.equal(els.floorConfirm.disabled,true);assert.equal(obj('floorMarker').visible,false);
for(let i=0;i<8;i++)frame([hit()]);
assert.equal(els.floorConfirm.disabled,false);
els.floorConfirm.onclick();assert.ok(!classes.has('floor-scanning'));assert.equal(els.floorScanPanel.hidden,true);assert.equal(aligns,1);assert.equal(vibrations,1);
frame([hit(1.0)]);assert.equal(obj('tee').visible,true);assert.equal(obj('basketBeam').visible,true);assert.equal(obj('tee').position.y,0);assert.equal(obj('floorMarker').visible,true);assert.equal(placements,0);assert.equal(els.teeOnFloor.hidden,true);
fieldMode=true;fieldData={origin:position,items:[
 {number:'6',k:'tee',hole,p:hole.tee,showIcon:true,beam:true},
 {number:'6',k:'basket',hole,p:hole.basket,showIcon:true,beam:true}
]};frame([]);assert.ok(fieldFrames>0&&lastFieldPose);assert.equal(obj('tee').visible,false);assert.equal(obj('basketBeam').visible,false);
const editWorld=obj('fieldWorld'),editTee=editWorld.children.find(x=>x.name==='field-tee-6'),editBasket=editWorld.children.find(x=>x.name==='field-basket-6');
assert.equal(editWorld.visible,true);assert.ok(editTee.visible&&editBasket.visible);assert.equal(editTee.children[0].children.length,4,'actual tee pad, not a schematic');assert.equal(editBasket.children[0].children.length,4,'actual basket model');assert.equal(editBasket.children[1].children.length,4,'same luminous pillar meshes');assert.equal(editBasket.children[1].visible,true);assert.equal(editBasket.position.y,0);
const before=editBasket.position.x;fieldData={origin:position,items:[{...fieldData.items[1],p:destinationPoint(hole.basket,90,10)}]};frame([]);
assert.equal(editTee.visible,false,'only chosen target');assert.equal(editBasket.visible,true);assert.ok(editBasket.position.x>before+9,'draft moves basket and its beam together');assert.deepEqual(editBasket.children[1].position,new Vec(0,0,0));fieldData.items[0].height=1.7;frame([]);assert.ok(Math.abs(editBasket.position.y-1.7)<.001);
frame([],false);assert.equal(lastFieldPose,null);assert.equal(editWorld.visible,false,'hide 3D editor on tracking loss');fieldMode=false;frame([]);assert.equal(editWorld.visible,false);assert.equal(obj('tee').visible,true);assert.equal(obj('basketBeam').visible,true);
const unchanged=JSON.stringify(hole);const oldX=obj('basket').position.x;
manualNorth=true;northCommand={id:1,heading:90};frame([]);assert.ok(Math.abs(obj('basket').position.x-oldX)>50);assert.equal(JSON.stringify(hole),unchanged);
manualNorth=false;northCommand={id:2,auto:true};frame([]);assert.ok(Math.abs(obj('basket').position.x-oldX)<.01);assert.equal(JSON.stringify(hole),unchanged);northCommand=null;
console.log('AR Pro manual compass rotation and auto reset preserve original geographic points OK');
console.log('AR Pro field scene: original tee/basket meshes, luminous columns, shared movement, single target, tracking and navigation recovery OK');
// Local real navigation: known anchor, world height datum, motion, and freeze on tracking loss.
const oldHole=hole,oldPosition=position,oldViewer={...viewerPosition},oldMoves=moves;
demoMode=false;positionMode='local';anchorRevision++;playerElevation=1;position=[...hole.tee];
hole={...hole,teeHeight:1,basketHeight:3};frame([hit(0,0,-1)]);
assert.ok(Math.abs(obj('tee').position.y)<.001);assert.ok(Math.abs(obj('basket').position.y-2)<.001);
for(let i=0;i<20;i++)frame([hit(.5,0,-1)]);assert.ok(Math.abs(obj('basket').position.y-2)<.001,'walking surface cannot move basket');assert.ok(Math.abs(obj('tee').position.y)<.001);
viewerPosition={...viewerPosition,z:viewerPosition.z-.5};frame([]);assert.ok(Math.abs(distance(oldHole.tee,position)-.5)<.001);assert.equal(trackStatus,'tracking');
const frozen=position.slice();frame([],false);assert.equal(localNeedsAnchor,true);viewerPosition={...viewerPosition,z:viewerPosition.z-.4};frame([]);assert.deepEqual(position,frozen);assert.equal(obj('tee').visible,false);
localNeedsAnchor=false;anchorRevision++;position=[...hole.basket];playerElevation=3;frame([hit(0,0,-1)]);assert.deepEqual(position,hole.basket);assert.equal(obj('basket').position.y,0);
rehearsal=true;const checkpoint=position.slice()
viewerPosition={...viewerPosition,x:viewerPosition.x+6};frame([])
assert.equal(obj('tee').visible,false)
for(let i=0;i<7;i++)frame([])
assert.ok(obj('tee').visible&&obj('basket').visible);assert.deepEqual(position,checkpoint)
frame([],false);for(let i=0;i<7;i++)frame([])
assert.ok(obj('tee').visible&&obj('basket').visible);assert.deepEqual(position,checkpoint)
rehearsal=false
positionMode='auto';anchorRevision++;frame([]);frame([],false);viewerPosition={...viewerPosition,y:viewerPosition.y+2};frame([]);assert.equal(obj('basket').visible,false,'vertical jump after lost pose');
demoMode=true;positionMode='auto';anchorRevision++;playerElevation=0;position=oldPosition;viewerPosition=oldViewer;hole=oldHole;moves=oldMoves;frame([]);moves=oldMoves;
console.log('Real local XR: re-anchor, meter travel, fixed park datum and elevated basket, tracking loss freezes navigation, rebind works OK');
for(let i=0;i<47;i++)frame([]);
assert.equal(obj('floorMarker').visible,false,'confirmation marker times out');
els.xrReset.onclick();assert.ok(classes.has('floor-scanning'));assert.equal(els.floorConfirm.disabled,true);
frame([]);assert.equal(obj('tee').visible,false);
for(let i=0;i<8;i++)frame([hit(-.20)]);
assert.equal(els.floorConfirm.disabled,false);
els.floorConfirm.onclick();frame([]);assert.ok(Math.abs(obj('tee').position.y+.20)<1e-8);assert.equal(aligns,1,'rescan does not reinitialize local round');
assert.equal(obj('basketBeam').visible,true,'basket phase preserved');assert.equal(moves,0);assert.equal(hole.number,6);
renderer.ref.dispatchEvent(new Event('reset'));frame([]);assert.equal(els.floorConfirm.disabled,true);assert.ok(classes.has('floor-scanning'));assert.equal(obj('tee').visible,false);
els.floorCancel.onclick();await Promise.resolve();assert.equal(resumes,1);assert.equal(endReasons.at(-1),'lite');assert.ok(!classes.has('floor-scanning'));assert.equal(els.floorScanPanel.hidden,true);
// AR Pro button still launches from the existing round.
await els.xrNav.onclick();assert.equal(begins,1);assert.equal(pauses,2);assert.ok(classes.has('floor-scanning'));
await xrSession.end();assert.equal(resumes,2);assert.equal(endReasons.at(-1),'interrupted');
// Fresh local demo: a confirmed point places the existing tee exactly on that world hit.
simMode='local';localPristine=true;phase=0;localEpoch++;virtualMotion={east:0,north:0};viewerPosition={x:.4,y:1.5,z:-.2};
await els.xrStart.onclick();renderer=lastRenderer;
for(let i=0;i<8;i++)frame([hit(-.18,1.1,-2.0)]);
assert.equal(els.floorConfirm.disabled,false);els.floorConfirm.onclick();frame([]);
assert.equal(placements,1);assert.equal(els.teeOnFloor.hidden,false);
let tee=obj('tee');assert.ok(Math.abs(tee.position.x-1.1)<1e-9);assert.ok(Math.abs(tee.position.z+2.0)<1e-9);assert.ok(Math.abs(tee.position.y+.18)<1e-9);
assert.equal(obj('floorMarker').visible,true);assert.equal(tee.children[0].name,'teePad');
assert.ok(tee.children[0].children.every(mesh=>mesh.position.y<=.008));
viewerPosition={x:.7,y:1.5,z:-.4};frame([]);
assert.ok(Math.abs(tee.position.x-1.1)<1e-9);assert.ok(Math.abs(tee.position.z+2)<1e-9,'physical movement must not shift tee');
virtualMotion={east:0,north:2};position=destinationPoint(position,0,2);frame([]);
assert.ok(Math.abs(tee.position.z-0)<1e-9,'virtual forward move brings tee two meters closer');
assert.ok(Math.abs(tee.position.y+.18)<1e-9);
phase=1;els.teeOnFloor.onclick();frame([]);assert.equal(placements,2);assert.equal(phase,1);assert.equal(obj('basketBeam').visible,true);
assert.ok(Math.abs(tee.position.x-1.1)<1e-9);assert.ok(Math.abs(tee.position.z+2)<1e-9);
els.xrShowMark.onclick();frame([]);assert.equal(obj('floorMarker').visible,false);
// Visibility loss alone must not end the session or reset round/confirmed floor.
const movesBefore=moves,positionsBefore=placements,alignBefore=aligns;
xrSession.visibilityState='hidden';xrSession.dispatchEvent(new Event('visibilitychange'));frame([]);
assert.equal(obj('tee').visible,false);assert.equal(resumes,2);
viewerPosition={x:.9,y:1.5,z:-.5};xrSession.visibilityState='visible';xrSession.dispatchEvent(new Event('visibilitychange'));frame([]);
assert.equal(obj('tee').visible,true);assert.equal(moves,movesBefore,'no virtual movement jump after XR visibility loss');
await xrSession.end();assert.equal(resumes,3);assert.equal(endReasons.at(-1),'interrupted');
localPristine=true;const savedHole=hole,oldPhase=phase;
await els.resumeXR.onclick();renderer=lastRenderer;assert.equal(mode,'pro-active');assert.equal(els.floorConfirm.disabled,true);
for(let i=0;i<8;i++)frame([hit(-.2,.9,-2.1)]);
els.floorConfirm.onclick();frame([]);assert.equal(aligns,alignBefore,'resuming must not reinitialize local round');
assert.equal(placements,positionsBefore);assert.deepEqual(hole,savedHole);assert.equal(phase,oldPhase);
controller.end('interrupted');await Promise.resolve();assert.equal(endReasons.at(-1),'interrupted');
failRequest=true;await els.resumeXR.onclick();assert.equal(endReasons.at(-1),'error');assert.equal(mode,'pro-paused');
failRequest=false;await els.resumeXR.onclick();controller.end('stopped');await Promise.resolve();assert.equal(endReasons.at(-1),'stopped');
assert.ok(readyCalls>=5);
// Calibrated AR Pro fast resume: different XR origin and camera height.
assert.ok(floorMemory&&memoryWrites>0);
fastFloor=true;mode='pro-paused';viewerPosition={x:3,y:4,z:-2};browserFloorY=2.2;
const savedMemory={...floorMemory},placeBefore=placements,alignBeforeFast=aligns,writeBefore=memoryWrites;
await els.resumeXR.onclick();renderer=lastRenderer;
frame([]);assert.equal(els.floorScanPanel.hidden,true,'fast resume must not wait for scan');assert.equal(obj('tee').visible,true);assert.equal(els.xrHint.dataset.floor,'restored');
const predicted=browserFloorY+savedMemory.browserOffset;
assert.ok(Math.abs(obj('tee').position.y-predicted)<1e-8);
assert.equal(obj('floorMarker').visible,false);assert.equal(els.teeOnFloor.hidden,true);
// A distant-in-height hit (e.g. furniture) cannot silently move the pad.
for(let i=0;i<8;i++)frame([hit(predicted+.45,3,-3.5)]);
assert.ok(Math.abs(obj('tee').position.y-predicted)<1e-8);assert.equal(els.xrHint.dataset.floor,'restored');
frame([]);for(let i=0;i<8;i++)frame([hit(predicted+.08,3,-3.5)]);
assert.equal(els.xrHint.dataset.floor,'restored');assert.ok(Math.abs(obj('tee').position.y-predicted)<1e-8,'stable nearby hits cannot move locked floor');
assert.equal(memoryWrites,writeBefore,'auto refinement must not overwrite manually confirmed memory');assert.equal(placements,placeBefore);assert.equal(aligns,alignBeforeFast);
await xrSession.end();mode='pro-paused';withBrowserFloor=false;viewerPosition={x:0,y:0,z:0};
await els.resumeXR.onclick();renderer=lastRenderer;frame([]);
assert.equal(els.floorScanPanel.hidden,true);assert.ok(Math.abs(obj('tee').position.y+savedMemory.cameraHeight)<1e-8,'fallback uses relative height, not old y');
// Manual rescan is still available and required if fast restoration is disabled.
els.xrReset.onclick();frame([]);assert.equal(els.floorScanPanel.hidden,false);assert.equal(obj('tee').visible,false);
await xrSession.end();mode='pro-paused';fastFloor=false;
await els.resumeXR.onclick();renderer=lastRenderer;frame([]);assert.equal(els.floorScanPanel.hidden,false);assert.equal(obj('tee').visible,false);
await xrSession.end();
console.log('Fast floor XR resume: browser floor correction, changed origin, no scan gate, reject mismatched height, background refine, fallback, exact scan toggle OK');
console.log('XR lifecycle integration: explicit Lite exit vs system end, same-session visibility recovery, new-session resume preserving route, request rejection, stop reason OK');
console.log('XR integration mock: auto scan, yellow/green world marker, pending/confirmed gating, tracking loss, 4.5s marker, rescan preserving round, reference reset, exit and resume camera; local point placement, near-zero pad layers, world lock, virtual movement, manual reattach and marker toggle OK');

scanLaunch=false;mode='pro-paused';await els.resumeXR.onclick();renderer=lastRenderer;frame([])
assert.equal(els.floorScanPanel.hidden,true);assert.ok(obj('tee').visible)
await els.xrReset.onclick();assert.equal(els.floorScanPanel.hidden,false)
els.skipFloor.onclick();frame([]);assert.equal(els.floorScanPanel.hidden,true);assert.ok(obj('tee').visible)
await xrSession.end()

demoMode=false;positionMode='local';rehearsal=false;anchorRevision++;localNeedsAnchor=false;
position=hole.tee.slice();phase=0;mode='pro-paused';scanLaunch=false;
await els.resumeXR.onclick();renderer=lastRenderer;
frame([],false);frame([],false);frame([]);
assert.equal(localNeedsAnchor,false,'startup without pose must preserve selected tee');
assert.ok(obj('tee').visible&&obj('basket').visible,'both targets after warmup');
frame([],false);assert.equal(localNeedsAnchor,true,'real loss after binding');
await xrSession.end()

mode='pro-paused';localNeedsAnchor=false;anchorRevision++;phase=0
hole={number:1,par:3,length:87,tee:[55.71078,37.54],basket:[55.71,37.54]}
position=[55.710009,37.54]
await els.resumeXR.onclick();renderer=lastRenderer;frame([])
const light=obj('tee').children.find(x=>x.name==='teeBeam')
assert.ok(light.visible)
for(let i=0;i<3;i++){
 phase=1;frame([]);assert.equal(light.visible,false)
 phase=0;frame([]);assert.ok(light.visible&&light.children[0].material.opacity>0,'return to tee at 86 m')
}
position=hole.tee.slice();anchorRevision++;frame([]);assert.equal(light.visible,false)
phase=1;frame([]);phase=0;frame([]);assert.equal(light.visible,false)
viewerPosition={x:0,y:1.35,z:0}
await els.parkPin.onclick()
for(let i=0;i<12;i++)frame([hit(0,.35,-1.5)])
assert.equal(els.floorConfirm.disabled,false)
els.floorConfirm.onclick();frame([])
for(let i=0;i<10;i++){
 viewerPosition.x+=.1;frame([])
 assert.ok(Math.abs(obj('tee').position.x-.35)<1e-6&&Math.abs(obj('tee').position.z+1.5)<1e-6)
}
viewerPosition.x=0
await xrSession.end()

for(const [x,y,z] of [[.35,0,-1.5],[-.65,-.2,-2.1]]){
 mode='pro-paused';localNeedsAnchor=false;anchorRevision++;phase=0
 position=hole.tee.slice();playerElevation=0;scanLaunch=true;floorMemory=null
 const rev=anchorRevision,coords=JSON.stringify(hole)
 await els.resumeXR.onclick();renderer=lastRenderer
 for(let i=0;i<12;i++)frame([hit(y,x,z)])
 assert.equal(obj('tee').visible,false)
 els.floorConfirm.onclick();frame([])
 assert.equal(anchorRevision,rev)
 assert.equal(JSON.stringify(hole),coords)
 assert.ok(Math.abs(obj('tee').position.x)<1e-6&&Math.abs(obj('tee').position.z)<1e-6)
 assert.ok(Math.abs(obj('tee').position.y-y)<1e-6)
 await xrSession.end()
}
scanLaunch=false
// A locked screen can suspend the session or destroy it entirely.
mode='pro-paused';localNeedsAnchor=false;positionMode='local';demoMode=false;rehearsal=false
phase=1;position=hole.tee.slice();anchorRevision++
await els.resumeXR.onclick();renderer=lastRenderer;frame([])
const beforeLock=position.slice()
xrSession.visibilityState='hidden';xrSession.dispatchEvent(new Event('visibilitychange'));frame([])
xrSession.visibilityState='visible';xrSession.dispatchEvent(new Event('visibilitychange'))
viewerPosition={...viewerPosition,x:viewerPosition.x+4}
frame([],false);for(let i=0;i<8;i++)frame([])
assert.ok(obj('tee').visible&&obj('basket').visible&&!localNeedsAnchor,'restore local markers after unlock')
assert.deepEqual(position,beforeLock)
await xrSession.end()
mode='pro-paused';localNeedsAnchor=true
await els.resumeXR.onclick();renderer=lastRenderer;frame([],false)
for(let i=0;i<8;i++)frame([])
assert.ok(obj('tee').visible&&obj('basket').visible&&!localNeedsAnchor,'restore local markers in new session')
assert.deepEqual(position,beforeLock)
viewerPosition={...viewerPosition,x:viewerPosition.x+8}
for(let i=0;i<8;i++)frame([])
assert.ok(!obj('tee').visible,'unrelated sudden jump still blocked')
await xrSession.end()
tagFix={time:Date.now(),camera:1.2,err:.3};tagHeading=90
viewerPosition={x:0,y:1.35,z:0};phase=0;mode='pro-paused';localNeedsAnchor=false;anchorRevision++
await els.resumeXR.onclick();renderer=lastRenderer;frame([])
assert.ok(Math.abs(obj('tee').position.y-.15)<.001,'height from tag')
assert.ok(Math.abs(obj('basket').position.x)>60,'marker yaw')
await els.xrReset.onclick()
for(let i=0;i<9;i++)frame([hit(0)])
assert.match(els.floorMeasure.textContent,/15 см/)
els.floorConfirm.onclick();frame([])
assert.ok(Math.abs(obj('tee').position.y)<.001,'confirmed floor overrides tag')
// Guided comparison UX records a real sequence of mock WebXR poses.
assert.equal(els.compareOpen.disabled,false)
els.compareOpen.onclick()
for(let i=0;i<6;i++)frame([])
assert.equal(els.compareStep.disabled,false)
els.compareStep.onclick()
for(let i=0;i<20;i++){viewerPosition={...viewerPosition,z:viewerPosition.z-.1};frame([])}
for(let i=0;i<6;i++)frame([])
assert.equal(els.compareStep.disabled,false)
els.compareStep.onclick()
for(let i=0;i<20;i++){viewerPosition={...viewerPosition,z:viewerPosition.z+.1};frame([])}
for(let i=0;i<6;i++)frame([])
assert.equal(els.compareStep.disabled,false)
els.compareStep.onclick()
assert.match(els.compareText.textContent,/2.00 м · возврат 0 см/)
els.autoRun.onclick()
for(let i=0;i<22;i++)frame([])
for(const sign of [-1,1]){
 for(let i=0;i<20;i++){viewerPosition={...viewerPosition,z:viewerPosition.z+sign*.1};frame([])}
 for(let i=0;i<22;i++)frame([])
}
assert.match(els.compareStatus.textContent,/ошибка возврата 0 см/)
els.compareClose.onclick()
assert.equal(els.compareBox.hidden,true)
await xrSession.end()
