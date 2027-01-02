import assert from 'node:assert/strict'
import {reserveSensor,bridgeHeading} from './reserve.js'
import {trackingGuard} from './tracking-guard.js'
const s=reserveSensor()
for(const time of [100,550])for(const dt of [0,60])s.push({acceleration:{x:dt?0:2,y:0,z:0}},time+dt)
assert.equal(s.read().steps,2)
const base={az:20,t:100,turn:5,sensor:358}
assert.equal(bridgeHeading(base,s.read(),2,300),24)
assert.equal(bridgeHeading(base,{turn:12,gyroAt:500},null,510),27)
assert.equal(bridgeHeading(base,s.read(),null,2000),null)
for(const enabled of [false,true]){
 globalThis.localStorage={getItem:()=>enabled?'1':'0'}
 const g=trackingGuard(),p={x:0,y:1,z:0}
 g.inspect(0,p);g.inspect(100,null)
 assert.equal(g.inspect(7000,null).fallback,!enabled)
 assert.equal(g.inspect(15200,null).fallback,true)
}
