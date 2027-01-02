import assert from 'node:assert/strict'
import {detect,pattern} from './aruco.js'
import {makeSurvey} from './survey.js'
for(const angle of [0,.5,1.57,2,3.14,4.71]){
 const width=320,height=320,data=new Uint8ClampedArray(width*height*4).fill(255)
 const grid=pattern(42)
 for(let y=-160;y<160;y++)for(let x=-160;x<160;x++){
  const u=Math.floor((x*Math.cos(angle)+y*Math.sin(angle))/28+3.5)
  const v=Math.floor((y*Math.cos(angle)-x*Math.sin(angle))/28+3.5)
  const i=((y+160)*width+x+160)*4
  if(grid[v]?.[u]==='0')data.fill(0,i,i+3)
 }
 assert.equal(detect({width,height,data})?.id,42)
 data.fill(255);assert.equal(detect({width,height,data}),undefined)
}
const dom={panel:{close(){}}},$=id=>dom[id]??={}
let canceled=false,reset
const survey=makeSurvey($,{requestHitTestSource:async()=>({cancel(){canceled=true}})},null,{addEventListener:(k,f)=>reset=f})
dom.surveyResult.show=()=>dom.surveyResult.open=true;dom.surveyResult.close=()=>dom.surveyResult.open=false
await dom.surveyToggle.onclick()
const frame={getHitTestResults:()=>[{getPose:()=>({transform:{position:{x:1,y:0,z:-2}}})}]}
survey.tick(frame,0);survey.tick(frame,200)
assert.equal(dom.surveyCount.textContent,'Точек · 1')
assert.equal(dom.surveySave.disabled,false)
dom.pinAB.onclick()
survey.tick({getHitTestResults:()=>[{getPose:()=>({transform:{position:{x:4,y:4,z:-2}}})}]},400)
dom.pinAB.onclick();survey.tick(frame,600)
assert.match(dom.surveyCount.textContent,/5.00 м · Δh \+4.00 м/)
reset();assert.ok(canceled&&dom.surveyHUD.hidden)
console.log('marker and survey OK')
globalThis.confirm=()=>true
dom.panel.show=()=>{dom.panel.open=true}
await dom.surveyToggle.onclick('drift')
assert.match(dom.surveyTip.textContent,/угол/)
survey.tick(frame,900);dom.pinAB.onclick()
assert.match(dom.surveyTip.textContent,/Пройдите круг/)
survey.tick(frame,1100);dom.pinAB.onclick()
assert.match(dom.surveyTip.textContent,/смещение/)
dom.surveyFinish.onclick()
assert.ok(dom.surveyResult.open&&dom.surveyTip.hidden&&dom.surveyPlot.hidden)
assert.match(dom.surveyValue.textContent,/менее/)
dom.surveyClose.onclick();assert.ok(!dom.surveyResult.open)
await dom.surveyToggle.onclick('survey')
assert.ok(dom.pinAB.hidden)
assert.match(dom.surveyTip.textContent,/полу/)

dom.surveyPlot.getContext=()=>({clearRect(){},fillRect(){}})
survey.tick(frame,1400);dom.surveyFinish.onclick()
assert.equal(dom.surveyPlot.hidden,false)
assert.match(dom.surveyMeaning.textContent,/прицел/)
await dom.surveyToggle.onclick('measure')
survey.tick(frame,1700);dom.pinAB.onclick();dom.surveyFinish.onclick()
assert.ok(dom.surveyPlot.hidden);assert.match(dom.surveyValue.textContent,/только/)
await dom.surveyAgain.onclick()
survey.tick(frame,1900);dom.pinAB.onclick()
survey.tick({getHitTestResults:()=>[{getPose:()=>({transform:{position:{x:4,y:4,z:-2}}})}]},2200)
dom.pinAB.onclick();dom.surveyFinish.onclick()
assert.match(dom.surveyValue.textContent,/5,00/);assert.match(dom.surveyMeaning.textContent,/выше А на 4,00/)
let exited=false
$('back').click=()=>{exited=true}
dom.surveyExit.onclick()
assert.ok(exited&&!dom.surveyResult.open)
