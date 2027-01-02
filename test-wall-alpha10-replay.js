import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {FloorStability} from './wall8/floor-stability.js'
const root=process.argv[2];if(!root){console.log('Pass extracted diagnostic ZIP directory');process.exit()}
const manifest=JSON.parse(readFileSync(join(root,'manifest.json')))
let total=0
for(const entry of manifest.tests.filter(e=>e.sourceVersion==='6.5.0-alpha.9')){
 const d=join(root,entry.dir),read=n=>JSON.parse(readFileSync(join(d,n+'.json'))),frames=read('frames'),rows=read('telemetry').rows,trajectory=read('trajectory')
 const events=rows.filter(r=>r.action==='Подтверждение пола').sort((a,b)=>a.time-b.time),monitor=new FloorStability({visualMode:true})
 let j=0,unverified=0,corrected=0,oldConfirmed=0,oldCorrections=0
 const heights=[],dys=[]
 for(const [i,f] of frames.entries()){
  while(j<events.length&&events[j].time<=f.time){const e=events[j++];monitor.confirm({...e.details.point},e.time,'replay-no-camera-image')}
  if(f.vertical?.confirmed){heights.push(f.vertical.height);oldConfirmed+=+(f.vertical.confidence==='confirmed');oldCorrections+=+(Math.abs(f.vertical.delta||0)>1e-8)}
  if(i&&f.raw&&frames[i-1].raw)dys.push(Math.abs(f.raw.y-frames[i-1].raw.y))
  const r=monitor.step({time:f.time,raw:f.raw,pose:f.raw,status:f.status,points:[],visual:null})
  if(r.confirmed)assert.notEqual(r.confidence,'confirmed')
  if(r.confidence==='unverified')unverified++
  if(r.appliedDelta)corrected++
 }
 assert.equal(corrected,0);assert.equal(oldCorrections,0)
 const game=rows.filter(r=>r.rendered&&r.floorStability),reasons=Object.fromEntries([...new Set(game.map(r=>r.floorStability.reason))].map(k=>[k,game.filter(r=>r.floorStability.reason===k).length]))
 const teeDelta=['x','y','z'].map(k=>Math.max(...trajectory.map(r=>r.rendered.tee[k]))-Math.min(...trajectory.map(r=>r.rendered.tee[k])))
 console.log(JSON.stringify({mode:entry.profile.mode,frames:frames.length,oldConfirmed,oldCorrections,heights:[Math.min(...heights),Math.max(...heights)],maxFrameYStep:Math.max(...dys),teeDelta,projectionDelta:Math.max(...game.map(r=>r.quality.intrinsicsDelta||0)),reasons,newUnverified:unverified,newApplied:corrected,limitation:'alpha.9 archive contains no independent camera image; not a replay of new visual localization'}));total+=frames.length
}
assert.equal(total,4447);console.log('PASS 4447 alpha.9 frames: no false verified label, no unsupported correction')
