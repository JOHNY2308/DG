import {distance} from './core.js?v=641'
export function inspect(data,id){
 if(data?.Errors?.length||!Array.isArray(data?.baskets)||!data.baskets.length||String(data.course?.ID??id)!==String(id))throw Error('Metrix · ?')
 const ok=v=>(typeof v==='string'&&v.trim()!==''||typeof v==='number')&&Number.isFinite(+v)
 let n=0,warnings=0
 for(const h of data.baskets){
  if(!h||typeof h!=='object'||!('Number' in h||'TeeLat' in h))throw Error('Metrix · ?')
  const coords=[h.TeeLat,h.TeeLng,h.BasketLat,h.BasketLng]
  if(!coords.every(ok))continue
  const [a,b,x,y]=coords.map(Number)
  if(Math.abs(a)>90||Math.abs(x)>90||Math.abs(b)>180||Math.abs(y)>180||(!a&&!b)||(!x&&!y))continue
  const d=distance([a,b],[x,y])
  if(d<1)continue
  n++
  const length=Number(h.Length)*(h.Unit==='ft'?.3048:1)
  if(length>0&&Math.abs(length-d)>Math.max(25,length*.4))warnings++
 }
 const total=data.baskets.length
 return {n,total,warnings,state:n===total?'full':n?'part':'none',date:Date.now()}
}
export function locate(shapes,lat,lng){
 const x=lng*1e4,y=lat*1e4
 function inside(r){
  let hit=false
  for(let i=0,j=r.length-1;i<r.length;j=i++){
   const [u,v]=r[i],[a,b]=r[j]
   if((v>y)!==(b>y)&&x<(a-u)*(y-v)/(b-v)+u)hit=!hit
  }
  return hit
 }
 return shapes.find(([cc,p])=>inside(p[0])&&!p.slice(1).some(inside))?.[0]
}
