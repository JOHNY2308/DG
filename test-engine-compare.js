import {cameraPose,cameraOptics,comparisonSample,measureRun,findRun,angle,steadyCapture} from './engine-compare.js'
import assert from 'node:assert/strict'
const q={x:0,y:0,z:0,w:1},f=(x,y=1.5,z=0)=>({position:{x,y,z},orientation:q})
assert.equal(cameraPose({position:{x:1,y:2,z:3}}),null)
assert.equal(cameraPose({position:{x:1,y:2,z:3},orientation:{x:0,y:0,z:0,w:0}}),null)
assert.equal(angle([0,0,0,-1],[0,0,0,1]),0)
const matrix=[1,0,0,0,0,2,0,0,0,0,-1,-1,0,0,-.2,0]
assert.equal(cameraOptics(matrix).fovX,90)
const sample=(x,raw=x)=>comparisonSample({transform:f(x),views:[{projectionMatrix:matrix}]},{rawTracking:{position:f(raw).position,rotation:q}},{width:390,height:844},null,100)
const run=measureRun([sample(0),sample(2,1.8),sample(.04,.2)])
assert.equal(run.accepted.out,2)
assert.equal(run.source.out,1.8)
assert.equal(run.accepted.closure,.04)
assert.equal(run.source.closure,.2)
assert.equal(findRun({rows:[]}),null)
assert.equal(findRun({rows:[{event:'engine-compare-complete',engine:'8thwall',result:run}],version:'6.0.1'}).accepted.out,2)

const gate=steadyCapture();for(let i=0;i<4;i++)assert.equal(gate(i*100,sample(i*.06)),false);for(let i=4;i<8;i++)gate(i*100,sample(1));assert.equal(gate(800,sample(1)),true);assert.equal(gate(900,null),false);