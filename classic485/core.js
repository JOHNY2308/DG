export const pars=[3,3,3,3,4,3,3,4,3,3,4,3,3,3,3,3,4,3];
export const blank=()=>pars.map((par,i)=>({number:i+1,par,tee:null,basket:null}));
export const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
export const cycle=(a,i)=>[...a.slice(i),...a.slice(0,i)];
const rad=x=>x*Math.PI/180;
export function distance(a,b){let d=rad(b[0]-a[0]),l=rad(b[1]-a[1]);let h=Math.sin(d/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(l/2)**2;return 6371000*2*Math.asin(Math.sqrt(Math.min(1,h)))}
export function bearing(a,b){let l=rad(b[1]-a[1]),x=rad(a[0]),y=rad(b[0]);return (Math.atan2(Math.sin(l)*Math.cos(y),Math.cos(x)*Math.sin(y)-Math.sin(x)*Math.cos(y)*Math.cos(l))*180/Math.PI+360)%360}
export function normalize(data){let a=data.baskets??data.holes??data.Course?.Holes??data.Holes??data; if(!Array.isArray(a)||!a.length)throw Error('Не найден массив отрезков');return a.map((h,i)=>{let point=(p,x,y)=>{if(valid(p))return p;if(x==null||y==null||x===''||y==='')return null;let q=[Number(x),Number(y)];return valid(q)?q:null};return {number:h.number??h.Number??i+1,par:Number(h.par??h.Par??3),length:Number(h.length??h.Length??0),tee:point(h.tee,h.TeeLat,h.TeeLng),basket:point(h.basket,h.BasketLat,h.BasketLng),...(Number.isFinite(h.teeHeight)&&Math.abs(h.teeHeight)<=300?{teeHeight:h.teeHeight}:{}),...(Number.isFinite(h.basketHeight)&&Math.abs(h.basketHeight)<=300?{basketHeight:h.basketHeight}:{})}})}
