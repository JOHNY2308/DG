import {mount,prefs} from './wall8/lab.js'
import {Telemetry} from './wall8/telemetry.js'
import assert from 'node:assert/strict'
const save=new Map(),els={}
globalThis.localStorage={getItem:k=>save.get(k),setItem:(k,v)=>save.set(k,v)}
globalThis.document={getElementById:id=>els[id]??={querySelectorAll(){},showModal(){this.open=true},close(){this.open=false}}}
mount()
let started=0
document.getElementById('xrStart').onclick=()=>started++
for(const [id,ids] of [['runTurn',[7,8]],['runPair',[6,7]],['runFloor',[7]],['runMedian',[6,7,10]]]){
 els.labOpen.onclick();els[id].onclick();assert.deepEqual(prefs().ids,ids);assert.equal(els.labMenu.open,false)
}
assert.equal(started,4)
els.labNormal.onclick();assert.equal(prefs().active,false)
const t=new Telemetry()
t.add(0,{quality:{landmarks:{correctedFrames:3}}});assert.equal(t.export().summary.correctedFrames,3)
assert.equal(new Telemetry().export().rows.length,0)
