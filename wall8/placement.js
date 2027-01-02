import {geoVector,worldVector} from './spatial.js?v=6512';

// Inverse of the haversine/bearing calculation, using the same sphere.
export function destinationPoint(p,az,meters){
 const k=Math.PI/180,lat=p[0]*k,lon=p[1]*k,b=az*k,d=meters/6371000;
 const lat2=Math.asin(Math.max(-1,Math.min(1,Math.sin(lat)*Math.cos(d)+Math.cos(lat)*Math.sin(d)*Math.cos(b))));
 const lon2=lon+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(lat),Math.cos(d)-Math.sin(lat)*Math.sin(lat2));
 return [lat2/k,((lon2/k+540)%360+360)%360-180];
}
// The local test route only: convert the exact XR hit to synthetic Metrix-style coordinates.
// No real course coordinates are modified.
export function localTeeFromHit(player,hole,viewer,hit,offset){
 const [az,m]=geoVector(hit.x-viewer.x,hit.z-viewer.z,offset);
 const tee=destinationPoint(player,az,m);
 const basket=destinationPoint(tee,az,hole.length);
 return {...hole,tee,basket};
}
export function makeTeeAnchor(hit,hole,epoch,virtual,offset){
 return {point:{x:hit.x,y:hit.y,z:hit.z},tee:[...hole.tee],number:hole.number,epoch,virtual:{...virtual},offset};
}
export function anchorMatches(anchor,state){
 return !!anchor&&state.demo&&state.simMode==='local'&&state.localEpoch===anchor.epoch&&String(state.hole?.number)===String(anchor.number)&&state.hole.tee.every((v,i)=>Math.abs(v-anchor.tee[i])<1e-10);
}
// World-lock against physical camera motion. Virtual arrow movements intentionally shift
// the anchor, relative to the cumulative virtual displacement at placement.
export function anchoredPosition(anchor,state,height){
 if(!anchorMatches(anchor,state))return null;
 const east=state.virtualMotion.east-anchor.virtual.east,north=state.virtualMotion.north-anchor.virtual.north;
 const m=Math.hypot(east,north),az=Math.atan2(east,north)*180/Math.PI;
 const [x,z]=worldVector(az,m,anchor.offset);
 return {x:anchor.point.x-x,y:height,z:anchor.point.z-z,virtualDistance:m};
}
