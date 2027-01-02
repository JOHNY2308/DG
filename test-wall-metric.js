import {openWall} from './wall8/wall.js'
import assert from 'node:assert/strict'
let t=0,pipe,sample,shift=0
globalThis.performance={now:()=>t}
const vec={set(x,y,z){Object.assign(this,{x,y,z})},clone(){return {...this}}}
const camera={position:vec,quaternion:{x:0,y:0,z:0,w:1,clone(){return {...this}},set(x,y,z,w){Object.assign(this,{x,y,z,w});return this},normalize(){return this}},projectionMatrix:{elements:[]},updateMatrixWorld(){}}
const mod={pipelineModule:()=>({})}
Object.assign(globalThis,{innerWidth:390,innerHeight:840,devicePixelRatio:2})
globalThis.window=Object.assign(new EventTarget(),{XR8:{
 XrController:{...mod,configure(){},hitTest:()=>[{position:{x:shift,y:0,z:-2}}]},
 Threejs:{...mod,xrScene:()=>({scene:{},camera})},GlTextureRenderer:mod,
 addCameraPipelineModules(a){pipe=a.at(-1)},run(){pipe.onStart()},stop(){},clearCameraPipelineModules(){}
}})
globalThis.document=Object.assign(new EventTarget(),{createElement(){return {remove(){}}},body:{prepend(){}},getElementById(){return {value:'absolute',checked:true}}})
const {renderer,session}=await openWall(true)
renderer.setAnimationLoop((time,f)=>{sample=f})
const push=(x,y,z)=>{
 t+=100
 pipe.onUpdate({processCpuResult:{reality:{worldPoints:[{id:1,confidence:1,position:{x:.2,y:.1,z:-.2}}],trackingStatus:'NORMAL',rotation:{x:0,y:0,z:0,w:1},position:{x,y,z}}}})
}
push(0,.35,0)
assert.equal(session.calibrateStart(10),true)
push(0,.35,0)
assert.equal(camera.position.y,.35)
assert.equal(camera.position.x,0)
assert.ok(Math.abs(sample.points[0].x-2)<1e-8)
assert.ok(Math.abs(sample.points[0].y+2.15)<1e-8)
const before=sample.points[0]
session.startReference()
assert.equal(session.calibrateStart(2),false)
push(.1,.36,0)
assert.ok(Math.abs(camera.position.x-1)<1e-8)
assert.ok(Math.abs(camera.position.y-.45)<1e-8)
assert.deepEqual(sample.points[0],before)
assert.equal(sample.getViewerPose().transform.position.x,camera.position.x)
assert.equal(sample.rawTracking.scale,10)
assert.equal(sample.rawTracking.verticalScale,10)
await session.end()
