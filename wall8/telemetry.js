export class Telemetry {
 constructor(){this.rows=[];this.marks=[];this.last=-Infinity;this.started=new Date().toISOString();this.build='6.5.0-alpha.12'}
 add(time,data,force=false){if(!force&&time-this.last<100)return;this.last=time;this.rows.push({time,...data});this.persist?.(this.rows.at(-1));if(this.rows.length>18000)this.rows.shift()}
 mark(time){this.marks.push(time);this.dirty=true}
 export(){
 const rows=this.rows,matched=rows.filter(r=>r.quality?.landmarks)
 const summary={framesWithLandmarks:matched.length,correctedFrames:matched.reduce((n,r)=>Math.max(n,r.quality.landmarks.correctedFrames||0),0),floorConfirmed:rows.some(r=>r.action==='Подтверждение пола'),verticalAppliedFrames:rows.reduce((n,r)=>Math.max(n,r.floorStability?.appliedFrames||r.vertical?.appliedFrames||0),0),fusionYawAppliedFrames:rows.reduce((n,r)=>Math.max(n,r.rawTracking?.fusion?.appliedFrames||0),0),floorRebinds:rows.filter(r=>r.action==='floor-rebind-committed').length,rejectedSamples:rows.filter(r=>r.event==='tracking-rejected').length}
 return {profile:this.profile,summary,version:this.build,started:this.started,marks:this.marks,rows:this.rows}}
 download(){const url=URL.createObjectURL(new Blob([JSON.stringify(this.export())],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='discgolf-'+(this.profile?.active?'test-'+(this.profile.ids.join('-')||'control')+'-':'')+(this.rows.find(r=>r.engine)?.engine||'ar')+'-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
}
