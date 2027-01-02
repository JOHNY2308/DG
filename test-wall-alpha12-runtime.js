import assert from 'node:assert/strict'
import {normalizeGameSettings,gameIds,effectiveVertical,settingsDiff} from './wall8/game-experiments.js'
import {openWall} from './wall8/wall.js'
assert.equal(normalizeGameSettings({mode:'fusion',vertical:'image'}).vertical,'auto')
assert.equal(normalizeGameSettings({lock:'off',vertical:'xyz'}).vertical,'off')
assert(!normalizeGameSettings({scale:'absolute',twoLevels:true}).twoLevels)
assert(!normalizeGameSettings({mode:'fusion',gyroYaw:true}).gyroYaw)
const a=normalizeGameSettings({}),b=normalizeGameSettings({...a,filter:'euro',median:false,lock:'consensus'})
assert.deepEqual(settingsDiff(a,b),{live:['filter','median'],restart:['lock']})
class P{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){Object.assign(this,{x,y,z});return this}clone(){return new P(this.x,this.y,this.z)}}
class Q{constructor(){this.set(0,0,0,1)}set(x,y,z,w){Object.assign(this,{x,y,z,w});return this}clone(){return new Q().set(this.x,this.y,this.z,this.w)}normalize(){return this}}
let now=0;Object.defineProperty(globalThis,'performance',{value:{now:()=>now}})
const els={scaleType:{value:'responsive'},heightCm:{value:150},rollingLock:{checked:false},sceneLock:{checked:true}}
globalThis.document=Object.assign(new EventTarget(),{hidden:false,getElementById:id=>els[id]??null,createElement:()=>({remove(){}}),body:{prepend(){}}})
globalThis.innerWidth=390;globalThis.innerHeight=844;globalThis.devicePixelRatio=1
const cam={position:new P(),quaternion:new Q(),projectionMatrix:{elements:[2.78,0,0,0,0,1.58,0,0,0,0,-1,-1,0,0,-.02,0]},updateMatrixWorld(){}}
let modules,config
const basic={pipelineModule:()=>({})}
globalThis.window=Object.assign(new EventTarget(),{XR8:{
 XrController:{...basic,configure:c=>config=c,updateCameraProjectionMatrix(){},hitTest:()=>[]},
 GlTextureRenderer:basic,Threejs:{...basic,xrScene:()=>({camera:cam,scene:{}})},addCameraPipelineModules(a){modules=a},
 run(){modules.at(-1).onStart()},stop(){},clearCameraPipelineModules(){}
}})
const profile=input=>{const s=normalizeGameSettings(input);return {active:false,ids:gameIds(s),mode:s.mode,settings:s}}
const cloud=(dy=0)=>Array.from({length:49},(_,id)=>({id,confidence:1,position:{x:(id%7-3)*.10,y:dy,z:-1.5+(Math.floor(id/7)-3)*.10}}))
async function setup(input){
 const pr=profile(input),r=await openWall(false,null,pr);let last
 r.renderer.setAnimationLoop((_,f)=>{last=f})
 r.session.startReference()
 const push=(y=1.5,dy=0,dt=50,points=cloud(dy))=>{
  now+=dt
  modules.at(-1).onUpdate({processCpuResult:{reality:{worldPoints:points,position:{x:0,y,z:0},rotation:{x:0,y:0,z:0,w:1},trackingStatus:'NORMAL',intrinsics:cam.projectionMatrix.elements}}})
  return last
 }
 for(let i=0;i<15;i++)push()
 r.session.floorStability.confirm({x:0,y:0,z:-1.5,normalY:1},now)
 return {r,push,pr}
}
for(const lock of ['fixed','rolling','consensus']){
 const {r,push}=await setup({lock,vertical:'xyz'})
 assert.equal(config.scale,'responsive')
 let frame
 for(let i=0;i<150;i++)frame=push(1.62,.12)
 console.log('XYZ actual',lock,cam.position.y,frame.rawTracking.landmarks.actualShift,frame.vertical.applied)
 assert(Math.abs(cam.position.y-1.5)<.027,lock+' Y correction must actually act')
 assert(Math.abs(frame.points[0].y)<.027)
 assert(frame.rawTracking.landmarks.actualShift.y<-.09)
 assert.equal(frame.vertical.applied,0,'no double vertical correction')
 assert.equal(modules.some(m=>m.name==='dg-local-visual-background'),false)
 await r.session.end()
}
{
 const {r,push}=await setup({mode:'classic',scale:'absolute',lock:'off',vertical:'floor'})
 assert.equal(config.scale,'absolute')
 let f
 for(let i=0;i<150;i++)f=push(1.62,.12)
 assert(Math.abs(cam.position.y-1.5)<.027)
 assert(f.vertical.applied<-.09)
 assert.equal(f.rawTracking.landmarks.actualShift.y,0)
 console.log('Classic optional floor correction',cam.position.y);await r.session.end()
}
{
 const {r,push}=await setup({mode:'fusion',lock:'off',vertical:'image'})
 assert.equal(modules.some(m=>m.name==='dg-local-visual-background'),false)
 assert.equal(r.session.scaleInfo.verticalMode,'floor')
 assert(r.session.headingFrame,'Fusion still has yaw controller')
 await r.session.end()
}
{
 const {r,push}=await setup({lock:'off',vertical:'off',filter:'off'})
 push(1.5,0,20)
 r.session.updateGameLive({filter:'euro'});push(1.5,0,20);let f=push(1.60,0,20)
 assert(cam.position.y>1.5&&cam.position.y<1.6)
 assert.equal(f.quality.game.filter,'euro')
 r.session.updateGameLive({filter:'off'});f=push(1.6,0,20)
 assert.equal(cam.position.y,1.6);assert.equal(f.quality.game.filter,'off')
 r.session.updateGameLive({filter:'still'})
 for(let i=0;i<20;i++){r.session.latestMotion={time:now+20,gyro:[0,0,0],accel:[0,0,0]};push(1.6,0,20)}
 r.session.latestMotion={time:now+20,gyro:[0,0,0],accel:[0,0,0]};push(1.605,0,20)
 assert.equal(cam.position.y,1.6)
 r.session.latestMotion={time:now+20,gyro:[20,0,0],accel:[0,0,1]};push(1.68,0,20)
 assert.equal(cam.position.y,1.68)
 console.log('PASS actual runtime live Euro/still/off');await r.session.end()
}
{
 const {r}=await setup({mode:'classic',vertical:'image',lock:'fixed'})
 assert(modules.some(m=>m.name==='dg-local-visual-background'))
 await r.session.end()
}
console.log('PASS runtime: actual control paths and corrections, no image worker by default, safe conflicts')
