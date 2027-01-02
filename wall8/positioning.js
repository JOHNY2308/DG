import {valid,distance} from './core.js?v=6512';
import {destinationPoint} from './placement.js?v=6512';
export const heightOf=(h,k)=>Number.isFinite(h?.[k+'Height'])?h[k+'Height']:0;
export const validHeight=z=>Number.isFinite(z)&&Math.abs(z)<=300;
export const signedHeight=z=>(z>=0?'+':'')+z.toFixed(2)+' м';
export function gpsSample(coords,at=Date.now()){
 const p=[coords?.latitude,coords?.longitude],accuracy=coords?.accuracy;
 return valid(p)&&Number.isFinite(accuracy)&&accuracy>=0&&Number.isFinite(at)?{point:p,accuracy,at}:null;
}
export function freshGPS(s,now=Date.now()){return !!s&&now-s.at<=15000&&s.at<=now+1000}
export function assessGPS(sample,last,route,mode='auto'){
 if(!sample)return {ok:false,why:'Нет валидной позиции'};
 if(mode==='gps')return {ok:true,why:'GPS вручную'};
 if(sample.accuracy>50)return {ok:false,why:'Низкая точность GPS'};
 if(route?.length&&Math.min(...route.flatMap(h=>[h.tee,h.basket]).filter(valid).map(p=>distance(p,sample.point)))>1000)return {ok:false,why:'GPS далеко за пределами парка'};
 if(last){const dt=Math.max(.2,Math.min(15,(sample.at-last.at)/1000)),limit=Math.max(25,4*dt+sample.accuracy+last.accuracy);
  if(distance(last.point,sample.point)>limit)return {ok:false,why:'Подозрительный скачок GPS'};
 }
 return {ok:true,why:'GPS принят'};
}
export function localStep(point,az,meters){return valid(point)&&Number.isFinite(az)&&Number.isFinite(meters)&&meters>=0&&meters<=1?destinationPoint(point,az,meters):point}
export function elevationDatum(worldFloor,parkHeight){return Number.isFinite(worldFloor)&&validHeight(parkHeight)?worldFloor-parkHeight:null}
export const heightForWorld=(datum,h,k)=>datum+heightOf(h,k);
