import {rolling} from './rolling.js'
import {landmarks} from './landmarks.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const cloud=(start,x=0)=>Array.from({length:20},(_,i)=>({id:start+i,x:(i+start)%5*.3+x,y:0,z:Math.floor((i+start)/5)*.24}))
const lock=rolling()
let t=0,r
function run(p,n=8){while(n--)r=lock.update(p,t+=70)}
for(let i=0;i<60;i+=5)run(cloud(i))
assert.equal(r.generation,1);assert.equal(r.x,0)
run(cloud(55,.08),40);assert(Math.abs(r.x-.08)<.007)
const fixed=r.x
run(cloud(200,2),22);assert.equal(r.generation,2);assert.equal(r.x,fixed)
run(cloud(200,4),5);assert.equal(r.x,fixed)
lock.reset(true);assert.equal(lock.apply({x:1,y:0,z:0}).x,1)
if(process.argv[2]){
 const rows=JSON.parse(fs.readFileSync(process.argv[2])).rows.filter(r=>r.camera&&r.rawTracking?.features)
 for(const alg of [landmarks(true),rolling()]){
  let locked=0,moved=0,max=0,gen=0
  for(const row of rows){
   const result=alg.update(row.rawTracking.features.map(([id,x,y,z])=>({id,x:x/1000,y:y/1000,z:z/1000})),row.time)
   if(result.state==='locked')locked++
   if(result.applied>0)moved++
   max=Math.max(max,Math.hypot(result.x,result.y,result.z));gen=result.generation
  }
  console.log({rows:rows.length,locked,moved,max,gen})
 }
}
