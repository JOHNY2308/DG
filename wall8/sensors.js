export const wrap=x=>((x+180)%360+360)%360-180;
export const norm=x=>(x%360+360)%360;
function cameraRoll(e,n,u,re,rn,ru){
 const a=Math.atan2(e,n),b=Math.asin(Math.max(-1,Math.min(1,u)))
 return Math.atan2(-re*Math.sin(a)*Math.sin(b)-rn*Math.cos(a)*Math.sin(b)+ru*Math.cos(b),re*Math.cos(a)-rn*Math.sin(a))*180/Math.PI
}
// Camera looks along negative device Z. Project onto east/north plane.
export function pose(a,b,g){const r=Math.PI/180; a*=r;b*=r;g*=r;const east=-(Math.cos(a)*Math.sin(g)+Math.sin(a)*Math.sin(b)*Math.cos(g));const north=-(Math.sin(a)*Math.sin(g)-Math.cos(a)*Math.sin(b)*Math.cos(g));const up=-Math.cos(b)*Math.cos(g);return {heading:norm(Math.atan2(east,north)/r),pitch:Math.asin(Math.max(-1,Math.min(1,up)))/r,roll:cameraRoll(east,north,up,Math.cos(a)*Math.cos(g)-Math.sin(a)*Math.sin(b)*Math.sin(g),Math.sin(a)*Math.cos(g)+Math.cos(a)*Math.sin(b)*Math.sin(g),-Math.cos(b)*Math.sin(g)),quality:Math.hypot(east,north)}}
export function quaternionPose(q){const [x,y,z,w]=q;const east=-2*(x*z+w*y),north=-2*(y*z-w*x),up=-(1-2*(x*x+y*y));return {heading:norm(Math.atan2(east,north)*180/Math.PI),pitch:Math.asin(Math.max(-1,Math.min(1,up)))*180/Math.PI,roll:cameraRoll(east,north,up,1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)),quality:Math.hypot(east,north)}}
