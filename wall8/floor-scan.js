// A generic WebXR hit-test reports surfaces, not semantic floor labels.
// The user must confirm the stable, local point before AR navigation is shown.
export const FLOOR_RULES=Object.freeze({
 minDrop:.60,maxDrop:2.5,minNormalY:.90,minRange:.30,maxRange:4.5,
 holdMs:650,minSamples:6,maxGapMs:220,maxDrift:.25,maxHeightDrift:.09
});
const finitePoint=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
export function isFloorCandidate(sample,viewer,r=FLOOR_RULES){
 if(!finitePoint(sample)||!finitePoint(viewer)||!Number.isFinite(sample.normalY))return false;
 const drop=viewer.y-sample.y,range=Math.hypot(viewer.x-sample.x,viewer.z-sample.z);
 return sample.normalY>=r.minNormalY&&drop>=r.minDrop&&drop<=r.maxDrop&&range>=r.minRange&&range<=r.maxRange;
}
export class FloorScanner{
 constructor(rules=FLOOR_RULES){this.rules=rules;this.reset()}
 reset(){this.stage='searching';this.samples=[];this.anchor=null;this.firstTime=null;this.lastTime=null;this.point=null;this.progress=0;return this.snapshot()}
 snapshot(){return {stage:this.stage,point:this.point?{...this.point}:null,progress:this.progress}}
 restore(snap){this.reset();if(snap?.stage==='confirmed'&&finitePoint(snap.point)){this.stage='confirmed';this.point={...snap.point};this.progress=1}return this.snapshot()}
 loseTracking(){if(this.stage==='confirmed')return this.snapshot();return this.reset()}
 ingest(sample,viewer,time){
  if(this.stage==='ready'||this.stage==='confirmed')return this.snapshot();
  const r=this.rules;
  if(!Number.isFinite(time)||!isFloorCandidate(sample,viewer,r))return this.reset();
  if(!this.anchor||time<this.lastTime||time-this.lastTime>r.maxGapMs||Math.hypot(sample.x-this.anchor.x,sample.z-this.anchor.z)>r.maxDrift||Math.abs(sample.y-this.anchor.y)>r.maxHeightDrift){
   this.reset();this.anchor={...sample};this.firstTime=time;
  }
  // Also reject spread within the whole sample set (not just relative to the first point).
  if(this.samples.some(p=>Math.abs(p.y-sample.y)>r.maxHeightDrift||Math.hypot(p.x-sample.x,p.z-sample.z)>r.maxDrift)){
   this.reset();this.anchor={...sample};this.firstTime=time;
  }
  this.lastTime=time;this.samples.push({x:sample.x,y:sample.y,z:sample.z,normalY:sample.normalY});
  // Bounded storage for high-frequency devices.
  if(this.samples.length>120)this.samples.shift();
  const n=this.samples.length;
  this.point=Object.fromEntries(['x','y','z','normalY'].map(k=>[k,this.samples.reduce((sum,p)=>sum+p[k],0)/n]));
  this.stage='stabilizing';this.progress=Math.min(1,(time-this.firstTime)/r.holdMs,n/r.minSamples);
  if(this.progress>=1){this.stage='ready';this.progress=1}
  return this.snapshot()
 }
 confirm(){if(this.stage!=='ready'||!this.point)return null;this.stage='confirmed';return {...this.point}}
}
