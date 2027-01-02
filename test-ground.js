import {patch} from './cloud.js'
import {heightFilter,withinHeight} from './ground.js'
import assert from 'node:assert/strict'
const p={x:0,y:1.5,z:0},d={x:0,y:-.707,z:-.707}
const plane=(drop,step)=>Array.from({length:121},(_,i)=>({x:(i%11-5)*step,y:p.y-drop,z:-drop+(Math.floor(i/11)-5)*step}))
const floor=plane(1.5,.08),table=plane(.77,.035)
assert.equal(patch(table,p,d,1.5),null)
assert.ok(Math.abs(patch([...table,...floor],p,d,1.5).hit.y)<.001)
assert.equal(patch(floor.filter(a=>Math.hypot(a.x,a.z+1.5)>.15),p,d,1.5),null)
const smooth=heightFilter(1.5)
for(let t=0;t<2000;t+=150)assert.equal(smooth(t,.77).value,1.5)
for(let t=2000;t<4000;t+=150)smooth(t,1.42)
assert.equal(smooth(4100,1.42).source,'plane')
assert.equal(smooth(5100,null).source,'reference')
assert.equal(withinHeight(.77,1.5),false)
