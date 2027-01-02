import {distance} from './wall8/core.js';
// Integration test: execute actual WebXR controller against mocked Three.js and XR frames.
// No claim of physical ARCore / browser testing.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {localTeeFromHit,destinationPoint} from './wall8/placement.js';
const html=readFileSync('wall8.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length);
class Vec {
 constructor(x=0,y=0,z=0){this.set(x,y,z)}
 set(x,y,z){Object.assign(this,{x,y,z});return this}
 copy(v){return this.set(v.x,v.y,v.z)}
 clone(){return new Vec(this.x,this.y,this.z)}
 normalize(){return this}
 applyQuaternion(q){const {x,y,z}=this,{x:a,y:b,z:c,w:d}=q;const u=b*z-c*y,v=c*x-a*z,w=a*y-b*x;return this.set(x+2*(d*u+b*w-c*v),y+2*(d*v+c*u-a*w),z+2*(d*w+a*v-b*u))}
 project(){return this}
}
class Color {constructor(hex){this.hex=hex}setHex(hex){this.hex=hex}}
class Mat{constructor(options={}){Object.assign(this,options);this.color=new Color(options.color)}clone(){return new Mat({...this,color:this.color.hex})}dispose(){}}
class Geometry{rotateX(){return this}setAttribute(){}setDrawRange(){}dispose(){}}
class Obj {
 constructor(geometry,material){Object.assign(this,{geometry,material,visible:true,children:[],position:new Vec,rotation:new Vec,scale:new Vec,quaternion:{setFromUnitVectors(){}}})}
 add(...o){this.children.push(...o)}
 clone(){const c=new Obj(this.geometry,this.material);c.position.copy(this.position);c.children=this.children.map(x=>x.clone());return c}
 traverse(fn){fn(this);for(const x of this.children)x.traverse(fn)}
}
class Shape{moveTo(){}lineTo(){}closePath(){}}
class El extends EventTarget{constructor(id){super();this.id=id;this.hidden=false;this.disabled=false;this.textContent='';this.dataset={};this.style={};this.open=false;this.value=0}setAttribute(k,v){this[k]=v}getContext(){return{clearRect(){},fillText(){}}}close(){this.open=false}remove(){}}
const els=Object.fromEntries(ids.map(id=>[id,new El(id)]));
const main=new El('main'),classes=new Set;
globalThis.document={getElementById:id=>{assert.ok(els[id],'Missing DOM id '+id);return els[id]},querySelector:s=>main,createElement:()=>new El,body:{prepend(){},classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)},append(){}}};
let clock=0;Object.defineProperty(globalThis,'performance',{value:{now:()=>clock}});
globalThis.innerWidth=390;globalThis.innerHeight=844;
let lastRenderer;
class Renderer{
 constructor(){lastRenderer=this;this.domElement=new El;this.ref=new EventTarget;this.xr={setReferenceSpaceType(){},setSession:async()=>{},getReferenceSpace:()=>this.ref}}
 setClearColor(){}setSize(){}setAnimationLoop(fn){this.loop=fn}render(scene){this.scene=scene}dispose(){}
}
const T={BoxGeometry:Geometry,BufferGeometry:Geometry,BufferAttribute:class{setXYZ(){}},Points:Obj,PointsMaterial:Mat,GridHelper:class extends Obj{constructor(){super(new Geometry(),new Mat())}},Group:Obj,Scene:Obj,PerspectiveCamera:Obj,Mesh:Obj,LineSegments:Obj,WebGLRenderer:Renderer,MeshBasicMaterial:Mat,LineBasicMaterial:Mat,PlaneGeometry:Geometry,EdgesGeometry:Geometry,RingGeometry:Geometry,CircleGeometry:Geometry,SphereGeometry:Geometry,CylinderGeometry:Geometry,ShapeGeometry:Geometry,Shape,CanvasTexture:class{dispose(){}},Vector3:Vec,Quaternion:class{constructor(x=0,y=0,z=0,w=1){Object.assign(this,{x,y,z,w})}},DoubleSide:2,AdditiveBlending:2};

let pipe,stopped=0,scene=new Obj(),cam=new Obj(),config,delayed=false
cam.quaternion={x:0,y:0,z:0,w:1,clone(){return {...this}},set(x,y,z,w){Object.assign(this,{x,y,z,w});return this},normalize(){return this}}
cam.projectionMatrix={elements:[2,0,0,0,0,1.5,0,0,0,0,-1,-1,0,0,-.2,0]}
cam.updateMatrixWorld=()=>{}
globalThis.devicePixelRatio=1
globalThis.location={search:'?engine=8'}
const mod={pipelineModule:()=>({})}
globalThis.window=Object.assign(new EventTarget(),{THREE:T,XR8:{
 XrController:{...mod,configure(m){config=m},updateCameraProjectionMatrix(){},hitTest:()=>[]},
 Threejs:{...mod,xrScene:()=>({scene,camera:cam})},GlTextureRenderer:mod,
 addCameraPipelineModules(a){pipe=a.at(-1)},run(){if(!delayed)pipe.onStart()},stop(){stopped++},clearCameraPipelineModules(){}
}})
globalThis.document=Object.assign(new EventTarget(),globalThis.document)
Object.defineProperty(globalThis,'navigator',{value:{vibrate(){}}})
els.scaleType.value='responsive';els.heightCm.value=150;els.sceneLock.checked=false;els.stableGround.checked=false
let mode='lite',tracking='none',end=[],active=true,pos=[55.71,37.54],hole={number:1,par:3,length:100,tee:pos,basket:destinationPoint(pos,90,100)},anchor=1,localNeedsAnchor=false
let ready=0
const profile=JSON.parse(process.env.PROFILE||'[2]')
const store=new Map([['dg-wall8-game-v1',process.env.GAME||'classic']]);globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
els.height65.showModal=()=>{els.height65.open=true}
els.height65Scope.options=[{}]
els.height65Scope.value='single';els.height65Scope.selectedIndex=0
const {initXR}=await import('./wall8/xr.js')
const c=await initXR({pauseCamera:()=>{mode='pro-starting'},resumeCamera:r=>{end.push(r);mode='lite'},onSessionReady:()=>{mode='pro-active';ready++},beginDemo(){},state:()=>({active,mode,roundId:1,heading:0,source:'Компас',fresh:true,position:pos,hole,phase:0,positionMode:'local',anchorRevision:anchor,playerElevation:0,localNeedsAnchor,xrTrack:tracking,scanLaunch:true,wallFloorRequested:false}),reportTracking:s=>{tracking=s;if(s==='lost')localNeedsAnchor=true;if(s==='recovered')localNeedsAnchor=false},syncLocal(){},movePhysical(){},reportHeading(){},alignLocal(){}})

await els.xrNav.onclick()
assert.equal(ready,1);assert.equal(els.floorScanPanel.hidden,false);assert.equal(els.labCurrent.textContent.includes(process.env.GAME==='fusion'?'Visual Fusion':'Classic'),true)
const q={x:-Math.sin(Math.PI/8),y:0,z:0,w:Math.cos(Math.PI/8)}
const cloud=(floor,y=1.5)=>Array.from({length:49},(_,id)=>({id,confidence:1,position:{x:(id%7-3)*.10,y:floor,z:-(y-floor)+(Math.floor(id/7)-3)*.10}}))
const push=(y,points=[],x=0,z=0)=>{clock+=100;pipe.onUpdate({processCpuResult:{reality:{worldPoints:points,position:{x,y,z},rotation:q,trackingStatus:'NORMAL'}}})}
const tee=()=>scene.children.find(x=>x.name==='tee'),basket=()=>scene.children.find(x=>x.name==='basket')
for(let i=0;i<15;i++)push(1.5,cloud(0))
assert.equal(els.floorConfirm.disabled,false,'both modes must be able to confirm the same floor evidence: '+els.floorStage.textContent)
els.floorConfirm.onclick();for(let i=0;i<6;i++)push(1.5,cloud(0));assert.equal(tee().visible,true);assert.equal(els.floorScanPanel.hidden,true)
const xz=()=>[tee().position.x,tee().position.z,basket().position.x,basket().position.z]
const beforeXZ=xz(),beforeY=tee().position.y,basketY=basket().position.y
const setHeight=(scope,cm)=>{els.panel.open=true;els.height65Open.onclick();els.height65Scope.value=scope;els.height65Scope.onchange();els.height65Input.valueAsNumber=cm;els.height65Input.onchange({target:els.height65Input});els.height65Save.onclick();push(1.5,cloud(0))}
setHeight('single',-240);setHeight('tees',37);setHeight('park',-21)
assert(Math.abs(tee().position.y-beforeY+2.24)<.00001);assert(Math.abs(basket().position.y-basketY+.21)<.00001);assert.deepEqual(xz(),beforeXZ)
const saved=store.get('dg.wall8.visualHeight.v1.park-unknown');assert(saved&&JSON.parse(saved)['tee-1']===-240)
// An intentional continuous raise above the old 2.8m limit must not move/hide the tee.
for(let i=1;i<=17;i++)push(1.5+i*.1,[])
assert.equal(tee().visible,true);assert.equal(tracking,'tracking');assert.equal(end.length,0);assert.deepEqual(xz(),beforeXZ);assert(Math.abs(tee().position.y-beforeY+2.24)<.00001)
// A discontinuity requires a new floor, not another AR launch or silent position shift.
push(4.0,[]);assert.equal(tracking,'height-invalid');assert.equal(tee().visible,false);assert.equal(end.length,0)
await els.xrReset.onclick();assert.equal(els.floorScanPanel.hidden,false)
for(let i=0;i<18;i++)push(2.5,cloud(1,2.5))
assert.equal(els.floorConfirm.disabled,false,'rebind should work while tracking remains active')
els.floorConfirm.onclick();push(2.5,cloud(1,2.5));assert.equal(tee().visible,true);assert.equal(tracking,'tracking');assert.deepEqual(xz(),beforeXZ);assert(Math.abs(tee().position.y-(beforeY+1-2.24))<.00001);assert(Math.abs(basket().position.y-(basketY+1-.21))<.00001);assert.equal(store.get('dg.wall8.visualHeight.v1.park-unknown'),saved)
await els.xrReset.onclick();for(let i=0;i<8;i++)push(2.5,cloud(1,2.5));els.floorCancel.onclick();push(2.5,cloud(1,2.5));assert.equal(tee().visible,true);assert.deepEqual(xz(),beforeXZ);assert(Math.abs(tee().position.y-(beforeY+1-2.24))<.00001);assert.equal(end.length,0);assert.equal(ready,1)
const {heightControl}=await import('./wall8/height65.js');const h=heightControl('park-unknown',()=>localStorage);assert.equal(h.offset(1,'tee'),-2.24);assert.equal(h.offset(1,'basket'),-.21)
c.end('stopped');console.log('PASS actual XR8 module through mocked engine: '+(process.env.GAME||'classic')+' confirmed floor, 3.2m phone raise, low confidence at jump, in-session rebind and cancel, all offsets and XZ retained')
