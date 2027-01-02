import {projectionShift} from './ar-calibration.js?v=6512';
import {bearing,distance,valid} from './core.js?v=6512';
import {destinationPoint} from './placement.js?v=6512';
import {wrap} from './sensors.js?v=6512';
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
export function liteCamera(heading,pitch,w,h,height=1.5,options={}){
 const a=heading*rad,b=pitch*rad,fx=options.focal??w/(2*Math.tan(36*rad)),fy=fx,roll=(options.roll??0)*rad,cr=Math.cos(roll),sr=Math.sin(roll);
 return {w,h,fx,fy,cx:w/2,cy:h/2,height,kind:'lite',
 toCamera(e,u,n){const forward=e*Math.sin(a)+n*Math.cos(a),x=e*Math.cos(a)-n*Math.sin(a),y=u*Math.cos(b)-forward*Math.sin(b);return [x*cr+y*sr,-x*sr+y*cr,u*Math.sin(b)+forward*Math.cos(b)]},
 toGeo(x,y,z){const right=x*cr-y*sr,up=x*sr+y*cr,f=z*Math.cos(b)-up*Math.sin(b),u=up*Math.cos(b)+z*Math.sin(b);return [right*Math.cos(a)+f*Math.sin(a),u,-right*Math.sin(a)+f*Math.cos(a)]}};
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

// A tee is 1.5 × 3 m in both renderers, with local -Z / front facing basket.
// Work in ENU before projecting; never orient the pad toward the viewer.
export function teeAxis(tee,basket){return bearing(tee,basket)}
export function teeWorldYaw(tee,basket,offset=0){return -(teeAxis(tee,basket)+offset)*rad}
export function teePadGeometry(cam,origin,hole,height=0){
 if(!cam||!valid(origin)||!valid(hole.tee)||!valid(hole.basket))return null
 const a=teeAxis(hole.tee,hole.basket)*rad,r=distance(origin,hole.tee),b=bearing(origin,hole.tee)*rad
 const e=r*Math.sin(b),n=r*Math.cos(b)
 const point=(right,forward)=>cam.toCamera(e+right*Math.cos(a)+forward*Math.sin(a),height-cam.height,n-right*Math.sin(a)+forward*Math.cos(a))
 const near=.15,poly=[point(-.75,-1.5),point(.75,-1.5),point(.75,1.5),point(-.75,1.5)]
 const screen=v=>({x:cam.cx+cam.fx*v[0]/v[2],y:cam.cy-cam.fy*v[1]/v[2]})
 const cross=(a,b)=>a.map((v,i)=>v+(b[i]-v)*(near-a[2])/(b[2]-a[2]))
 const clipped=[]
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length]
  if(p[2]>=near)clipped.push(p)
  if((p[2]>=near)!==(q[2]>=near))clipped.push(cross(p,q))
 }
 if(clipped.length<3)return null
 const vertices=clipped.map(screen)
 const center=point(0,0),front=point(0,1.25),back=point(0,.35)
 // When standing directly on the tee, a portion behind the camera is clipped,
 // but the front direction remains physically correct.
 return {vertices,center:center[2]>=near?screen(center):null,front:front[2]>=near?screen(front):null,back:back[2]>=near?screen(back):null}
}

// AR Lite's target indicator must remain usable when the ground is offscreen,
// the player is at a target, or the last valid position is approximate.
// An edge indicator is directional only: never pretend it is a ground point.
export function liteGuide(cam,origin,point,height,bounds,heading,kind){
 if(!cam||!valid(origin)||!valid(point))return null
 const range=distance(origin,point),d=wrap(bearing(origin,point)-heading)
 const p=project(cam,origin,point,height)
 const {left,right,top,bottom}=bounds,mid=(top+bottom)/2
 if(range<.7)return {type:'near',x:(left+right)/2,y:bottom,range}
 if(Math.abs(d)>40||!p&&Math.abs(d)>25)return {type:'edge',arrow:d>=0?'→':'←',x:d>=0?right:left,y:mid,range}
 if(!p)return {type:'edge',arrow:'↓',x:(left+right)/2,y:bottom,range}
 if(p.x<left||p.x>right)return {type:'edge',arrow:p.x<left?'←':'→',x:clamp(p.x,left,right),y:clamp(p.y,top,bottom),range}
 if(p.y<top||p.y>bottom)return {type:'edge',arrow:p.y<top?'↑':'↓',x:p.x,y:clamp(p.y,top,bottom),range}
 return {type:'point',x:p.x,y:p.y,range}
}
