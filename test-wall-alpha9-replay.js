// Optional replay of the owner's existing exported ZIP (extract it separately). Do not ship recordings.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {FloorStability} from './wall8/floor-stability.js'
const root=process.argv[2];if(!root){console.log('Usage: node test-wall-alpha9-replay.js path-to-extracted-diagnostics');process.exit()}
const manifest=JSON.parse(readFileSync(join(root,'manifest.json')))
let total=0
for(const entry of manifest.tests){
 const d=join(root,entry.dir),read=n=>JSON.parse(readFileSync(join(d,n+'.json'))),frames=read('frames'),rows=read('telemetry').rows,trajectory=read('trajectory'),imu=read('imu'),errors=read('errors');total+=frames.length
 const m=new FloorStability({compensate:entry.profile.mode==='fusion'}),events=rows.filter(r=>r.action==='Подтверждение пола'||r.action==='Высота без замера').sort((a,b)=>a.time-b.time)
 let j=0,k=0,applied=0,warnings=0,valid=0
 for(const f of frames){
  while(j<events.length&&events[j].time<=f.time){const e=events[j++];if(e.action==='Подтверждение пола')m.confirm({x:0,y:e.details.y,z:0,normalY:1},e.time,'replay-no-landmarks');else m.estimate(0,e.time,'replay-estimate')}
  while(k+1<imu.length&&imu[k+1].time<=f.time)k++
  // Old archive has raw XR8 pose but not full synchronized floor point IDs; no independent correction is authorized.
  const r=m.step({time:f.time,raw:f.raw,pose:f.raw,status:f.status,points:[],imu:imu[k]});if(r.corrected)valid++;if(r.needsRebind)warnings++;if(r.appliedDelta)applied++
 }
 assert.equal(applied,0)
 const rawY=trajectory.map(t=>t.camera?.y).filter(Number.isFinite),relative=trajectory.map(t=>t.camera?.y-t.floor).filter(Number.isFinite)
 const counts={};for(const r of rows.filter(r=>r.action==='fusion-observation')){const k=r.details?.decision?.reason||r.details?.match?.kind||'unknown';counts[k]=(counts[k]||0)+1}
 const anomaly=errors.find(e=>e.event==='height-invalid');const t0=frames[0].time
 console.log(JSON.stringify({mode:entry.profile.mode,frames:frames.length,valid,floorConfirmed:entry.floorConfirmed,rawY:[Math.min(...rawY),Math.max(...rawY)],relativeHeight:[Math.min(...relative),Math.max(...relative)],oldHeightEvent:anomaly?{seconds:(anomaly.time-t0)/1000,height:anomaly.height,status:anomaly.rawTracking?.status}:null,fusionDecisions:counts,applied,warnings,limitations:'no full floor-landmark evidence or physical ground truth'}))
}
assert(total>0);console.log('PASS replayed',total,'recorded frames without inventing vertical corrections')
