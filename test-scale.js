import {openWall} from './wall8/wall.js'
import assert from 'node:assert/strict'
let params,origin,pipe,mode
const module={pipelineModule:()=>({})}
globalThis.innerWidth=390;globalThis.innerHeight=844;globalThis.devicePixelRatio=2
globalThis.window=Object.assign(new EventTarget(),{XR8:{
 XrController:{...module,configure(c){params=c},updateCameraProjectionMatrix(c){origin=c.origin}},
 Threejs:{...module,xrScene(){return {scene:{},camera:{position:{set(){}}}}}},
 GlTextureRenderer:module,addCameraPipelineModules(a){pipe=a.at(-1)},run(){pipe.onStart()},stop(){},clearCameraPipelineModules(){}
}})
globalThis.document=Object.assign(new EventTarget(),{createElement(){return {remove(){}}},body:{prepend(){}},getElementById(id){return {value:id==='heightCm'?'135':mode}}})
for(mode of ['responsive','absolute']){
 origin=null
 const {session}=await openWall()
 assert.equal(params.scale,mode)
 assert.deepEqual(origin,mode==='responsive'?{x:0,y:1.35,z:0}:null)
 assert.equal(params.enableWorldPoints,true)
 await session.end()
}
