import {distance,bearing} from './core.js?v=6512';
import {destinationPoint} from './placement.js?v=6512';
import {geoVector,worldVector} from './spatial.js?v=6512';
export class WorldAnchor {
 reset(){this.origin=null}
 bind(point,p,offset){this.origin={point:[...point],x:p.x,z:p.z,offset}}
 player(p){const o=this.origin;return destinationPoint(o.point,...geoVector(p.x-o.x,p.z-o.z,o.offset))}
 project(point){const o=this.origin;const [x,z]=worldVector(bearing(o.point,point),distance(o.point,point),o.offset);return [o.x+x,o.z+z]}
}
export function motionCheck(a,b,dt){if(!a)return {ok:true,m:0};const m=Math.hypot(b.x-a[0],b.z-a[1]);return {ok:Number.isFinite(m)&&m<=Math.max(.25,Math.min(1,dt*8+.12)),m}}
