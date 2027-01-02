import {distance} from './core.js';
// Integration test: execute actual WebXR controller against mocked Three.js and XR frames.
// No claim of physical ARCore / browser testing.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {localTeeFromHit,destinationPoint} from './placement.js';
const html=readFileSync('wall8.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length);
class Vec {
 constructor(x=0,y=0,z=0){this.set(x,y,z)}
 set(x,y,z){Object.assign(this,{x,y,z});return this}
 copy(v){return this.set(v.x,v.y,v.z)}
 clone(){return new Vec(this.x,this.y,this.z)}
 normalize(){return this}
 applyQuaternion(){return this}
}
class Color {constructor(hex){this.hex=hex}setHex(hex){this.hex=hex}}
class Mat{constructor(options={}){Object.assign(this,options);this.color=new Color(options.color)}clone(){return new Mat({...this,color:this.color.hex})}dispose(){}}
class Geometry{rotateX(){return this}setAttribute(){}setDrawRange(){}dispose(){}}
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
globalThis.document={getElementById:id=>{assert.ok(els[id],'Missing DOM id '+id);return els[id]},querySelector:s=>main,createElement:()=>new El,body:{prepend(){},classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)},append(){}}};
let clock=0;Object.defineProperty(globalThis,'performance',{value:{now:()=>clock}});
globalThis.innerWidth=390;globalThis.innerHeight=844;
let lastRenderer;
class Renderer{
 constructor(){lastRenderer=this;this.domElement=new El;this.ref=new EventTarget;this.xr={setReferenceSpaceType(){},setSession:async()=>{},getReferenceSpace:()=>this.ref}}
 setClearColor(){}setSize(){}setAnimationLoop(fn){this.loop=fn}render(scene){this.scene=scene}dispose(){}
}
const T={BufferGeometry:Geometry,BufferAttribute:class{setXYZ(){}},Points:Obj,PointsMaterial:Mat,GridHelper:class extends Obj{constructor(){super(new Geometry(),new Mat())}},Group:Obj,Scene:Obj,PerspectiveCamera:Obj,Mesh:Obj,LineSegments:Obj,WebGLRenderer:Renderer,MeshBasicMaterial:Mat,LineBasicMaterial:Mat,PlaneGeometry:Geometry,EdgesGeometry:Geometry,RingGeometry:Geometry,CircleGeometry:Geometry,SphereGeometry:Geometry,CylinderGeometry:Geometry,ShapeGeometry:Geometry,Shape,CanvasTexture:class{dispose(){}},Vector3:Vec,Quaternion:class{},DoubleSide:2,AdditiveBlending:2};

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
const {initXR}=await import('./wall8/xr.js')
const c=await initXR({pauseCamera:()=>{mode='pro-starting'},resumeCamera:r=>{end.push(r);mode='lite'},onSessionReady:()=>{mode='pro-active';ready++},beginDemo(){},state:()=>({active,mode,roundId:1,heading:0,source:'Компас',fresh:true,position:pos,hole,phase:0,positionMode:'local',anchorRevision:anchor,playerElevation:0,localNeedsAnchor,xrTrack:tracking,scanLaunch:true,wallFloorRequested:false}),reportTracking:s=>{tracking=s;if(s==='lost')localNeedsAnchor=true;if(s==='recovered')localNeedsAnchor=false},syncLocal(){},movePhysical(){},reportHeading(){},alignLocal(){}})
await els.xrNav.onclick()
assert.equal(config.scale,'responsive')
assert.equal(ready,1)
const push=(x,y,z,status='NORMAL',points=[])=>{
 clock+=100
 pipe.onUpdate({processCpuResult:{reality:{worldPoints:points,position:{x,y,z},rotation:{x:0,y:0,z:0,w:1},trackingStatus:status}}})
}
const tee=()=>scene.children.find(x=>x.name==='tee')
push(0,1.5,0)
assert.equal(tee().visible,true,'must render on first reliable pose without world points')
assert.ok(Math.abs(tee().rotation.y+Math.PI/2)<1e-6)
const fixed={...tee().position}
push(.12,1.5,0)
assert.equal(tee().position.x,fixed.x)
assert.equal(tee().position.z,fixed.z)
push(5,20,7)
assert.equal(tee().visible,false,'hide unreliable pose')
push(.20,1.5,0)
assert.equal(tee().visible,true,'recover without reanchor after transient')
const landmarks=Array.from({length:16},(_,i)=>({id:i,position:{x:(i%4)*.35,y:0,z:Math.floor(i/4)*.35},confidence:1}))
push(.22,1.5,0,'NORMAL',landmarks)
for(let i=0;i<40;i++)push(.22,1.5,0,'LIMITED',landmarks)
assert.equal(end.length,0,'4 seconds of tracking interruption should not exit')
assert.equal(tee().visible,false)
push(1.7,1.5,0,'NORMAL',landmarks)
assert.equal(tee().visible,true,'same fixed landmarks prove return after walking during interruption')
assert.equal(tee().position.x,fixed.x)
assert.equal(tee().position.z,fixed.z)
for(let i=0;i<80&&end.length===0;i++){push(5,20,7);await Promise.resolve()}
assert.equal(end[0]?.reason,'tracking-fallback')
assert.equal(mode,'lite')
// Cancel before XR8 has called onStart: no wait on the timeout.
delayed=true;localNeedsAnchor=false;scene=new Obj()
const launching=els.xrNav.onclick()
await Promise.resolve()
c.end('lite');await launching
assert.equal(end[1]?.reason,'lite')
assert.equal(stopped,2)
console.log('start without cloud, fixed tee, transient recovery, fallback, cancel before camera: OK')
