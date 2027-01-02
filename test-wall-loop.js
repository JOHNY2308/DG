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
const {renderer,session}=await openWall()
renderer.setAnimationLoop((time,f)=>{sample=f})
for(let i=0;i<100;i++){
 t+=20;shift=i>40?.1:0
 const worldPoints=Array.from({length:25},(_,id)=>({id,confidence:1,position:{x:shift+id%5*.3,y:0,z:-2-Math.floor(id/5)*.3}}))
 pipe.onUpdate({processCpuResult:{reality:{worldPoints,trackingStatus:'NORMAL',rotation:{x:0,y:0,z:0,w:1},position:{x:i*.02+shift,y:1.5,z:0}}}})
 const x=sample.getViewerPose().transform.position.x
 assert.equal(camera.position.x,x)
 assert(Math.abs(x-sample.points[0].x-i*.02)<1e-6)
 assert.equal(sample.points[0].x,sample.getHitTestResults()[0].getPose().transform.position.x)
}
assert.equal(sample.quality.landmarks.state,'locked')
assert(Math.abs(camera.position.x-1.98)<.006)
await session.end()
