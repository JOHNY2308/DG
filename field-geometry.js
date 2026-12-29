import {projectionShift} from './ar-calibration.js?v=410';
import {bearing,distance,valid} from './core.js?v=410';
import {destinationPoint} from './placement.js?v=410';
import {wrap} from './sensors.js?v=410';
const rad=Math.PI/180,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// Camera coordinates: right, up, forward. Orientation in ENU; projection
// intrinsics are from the XR view, or explicitly approximate for AR Lite.
export function rotate(v,q){const [x,y,z]=v,{x:a,y:b,z:c,w:d}=q;const tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x);return [x+d*tx+b*tz-c*ty,y+d*ty+c*tx-a*tz,z+d*tz+a*ty-b*tx]}
export function xrCamera(pose,offset,floor,w,h,calibration=0){
 const v=pose?.views?.[0],m=v?.projectionMatrix,t=v?.transform??pose?.transform,q=t?.orientation;if(!m||!q||!Number.isFinite(offset)||!Number.isFinite(floor)||!w||!h||!t.position)return null;
 const o=offset*rad,s=Math.sin(o),c=Math.cos(o),worldToGeo=(x,y,z)=>[x*c+z*s,y,x*s-z*c],inv={x:-q.x,y:-q.y,z:-q.z,w:q.w};
 return {w,h,fx:m[0]*w/2,fy:m[5]*h/2,cx:(1-m[8])*w/2,cy:(1+m[9]-projectionShift(m[5],calibration))*h/2,height:t.position.y-floor,kind:'pro',
 toCamera(e,u,n){const p=rotate([e*c+n*s,u,e*s-n*c],inv);return [p[0],p[1],-p[2]]},
 toGeo(x,y,z){return worldToGeo(...rotate([x,y,-z],q))}};
}
export function liteCamera(heading,pitch,w,h,height=1.5){
 const a=heading*rad,b=pitch*rad,fx=w/(2*Math.tan(36*rad)),fy=fx;
 return {w,h,fx,fy,cx:w/2,cy:h/2,height,kind:'lite',
 toCamera(e,u,n){const forward=e*Math.sin(a)+n*Math.cos(a);return [e*Math.cos(a)-n*Math.sin(a),u*Math.cos(b)-forward*Math.sin(b),u*Math.sin(b)+forward*Math.cos(b)]},
 toGeo(x,y,z){const f=z*Math.cos(b)-y*Math.sin(b),u=y*Math.cos(b)+z*Math.sin(b);return [x*Math.cos(a)+f*Math.sin(a),u,-x*Math.sin(a)+f*Math.cos(a)]}};
}
export function project(cam,origin,p,height=0){if(!cam||!valid(origin)||!valid(p))return null;const m=distance(origin,p),a=bearing(origin,p)*rad;const [x,y,z]=cam.toCamera(m*Math.sin(a),height-cam.height,m*Math.cos(a));if(z<=.1)return null;return {x:cam.cx+cam.fx*x/z,y:cam.cy-cam.fy*y/z,depth:z,range:m}}
export function ray(cam,x,y){const [e,u,n]=cam.toGeo((x-cam.cx)/cam.fx,(cam.cy-y)/cam.fy,1);return {az:(Math.atan2(e,n)/rad+360)%360,up:u,horizontal:Math.hypot(e,n)}}
export function moveByScreen(cam,origin,initial,start,end,{rangeLock=true}={}){
 const a=ray(cam,start.x,start.y),b=ray(cam,end.x,end.y),r=distance(origin,initial),az=(bearing(origin,initial)+wrap(b.az-a.az)+360)%360;
 // Range is not reliably observable for distant baskets. Default preserves
 // measured range; optional vertical drag is deliberately a relative adjustment.
 const range=rangeLock?r:clamp(r*Math.exp((start.y-end.y)/Math.max(80,cam.h*.42)),.5,1500);
 return destinationPoint(origin,az,range);
}
export function aimAtScreen(cam,origin,initial,x,y){return destinationPoint(origin,ray(cam,x,y).az,distance(origin,initial))}
export const nudge=(p,az,m)=>destinationPoint(p,az,m);

// Ground translation: one CSS-pixel scale irrespective of target range.
// Up means away from camera, down towards it. Total displacement is bounded.
export function groundDrag(cam,origin,initial,start,end,{fine=false,rangeLock=false}={}){
 const heading=ray(cam,cam.cx,cam.cy).az,scale=fine?160:40;
 let right=(end.x-start.x)/scale,forward=(start.y-end.y)/scale;
 const max=fine?2:8,m=Math.hypot(right,forward);if(m>max){right*=max/m;forward*=max/m}
 const next=destinationPoint(initial,heading+Math.atan2(right,forward)/rad,Math.hypot(right,forward));
 return rangeLock?destinationPoint(origin,bearing(origin,next),distance(origin,initial)):next;
}
export function twistAngle(a,b){return wrap(Math.atan2(b.dy,b.dx)/rad-Math.atan2(a.dy,a.dx)/rad)}
export function hitTarget(items,x,y){
 const seg=(a,b)=>{if(!a||!b)return Infinity;const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a.x-t*dx,y-a.y-t*dy)};
 return items.map(i=>({...i,d:Math.min(i.point?Math.hypot(x-i.point.x,y-i.point.y):Infinity,seg(i.base,i.top))})).filter(i=>i.d<=Math.max(28,i.radius??0)).sort((a,b)=>a.d-b.d)[0]??null;
}
