import {valid} from './core.js?v=6512';
import {validateFloorMemory} from './floor-memory.js?v=6512';
export const CHECKPOINT_KEY='dg-active-round-v1';
export function encodeCheckpoint(s,now=Date.now()){
 if(!s.active||!Array.isArray(s.route)||!s.route.length)return null;
 return JSON.stringify({schema:1,at:now,layout:String(s.layout),courseTitle:typeof s.courseTitle==='string'?s.courseTitle.slice(0,200):undefined,route:s.route,demoBase:s.demo&&Array.isArray(s.demoBase)?s.demoBase:null,index:s.index,phase:s.phase===1?1:0,demo:!!s.demo,simMode:s.simMode==='park'?'park':'local',
 mode:s.mode==='lite'?'lite':'pro',position:(s.demo||s.positionMode==='local')&&valid(s.position)?s.position:null,positionMode:['auto','gps','local'].includes(s.positionMode)?s.positionMode:'auto',playerElevation:Number.isFinite(s.playerElevation)&&Math.abs(s.playerElevation)<=300?s.playerElevation:0,elevationKnown:!!s.elevationKnown,localPristine:!!s.localPristine,localEpoch:s.localEpoch??0,
 floorMemory:validateFloorMemory(s.floorMemory,now),virtualMotion:s.virtualMotion??{east:0,north:0},zoom:s.zoom??17,simOpen:!!s.simOpen,voice:!!s.voice});
}
export function decodeCheckpoint(raw,now=Date.now()){
 if(!raw)return null;try{const c=JSON.parse(raw);
 if(c.schema!==1||!Number.isFinite(c.at)||now-c.at>24*60*60*1000||now-c.at< -60000||!['lite','pro'].includes(c.mode)||!Array.isArray(c.route)||!c.route.length||c.route.length>100||!c.route.every(h=>h&&valid(h.tee)&&valid(h.basket)&&Number.isFinite(Number(h.par))&&Number.isFinite(Number(h.length)))||!Number.isInteger(c.index)||c.index<0||c.index>=c.route.length||![0,1].includes(c.phase))return null;
 if((c.demo||c.positionMode==='local')&&!valid(c.position))return null;
 if(!Array.isArray(c.demoBase)||c.demoBase.length!==c.route.length||!c.demoBase.every((h,i)=>h&&String(h.number)===String(c.route[i].number)&&valid(h.tee)&&valid(h.basket)))c.demoBase=null;
 c.floorMemory=validateFloorMemory(c.floorMemory,now);c.kind='active';c.localEpoch=Number.isFinite(c.localEpoch)?c.localEpoch:0;c.localPristine=!!c.localPristine;
 c.virtualMotion=c.virtualMotion&&Number.isFinite(c.virtualMotion.east)&&Number.isFinite(c.virtualMotion.north)?c.virtualMotion:{east:0,north:0};
 c.zoom=Number.isFinite(c.zoom)?Math.max(3,Math.min(19,c.zoom)):17;c.simMode=c.simMode==='park'?'park':'local';return c;
 }catch{return null}
}
