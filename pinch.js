// Wrap single-pointer controls so a two-finger gesture never places a point.
export function pinch(el,read,write,min=3,max=19){
 const points=new Map(),old={},keys=['down','move','up','cancel']
 let gesture=null,blocked=false
 function pair(){
  const [a,b]=points.values(),r=el.getBoundingClientRect()
  return {d:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])),mid:a.map((x,i)=>(x+b[i])/2-[r.left+r.width/2,r.top+r.height/2][i])}
 }
 for(const key of keys){
  const prop='onpointer'+key
  old[key]=el[prop]
  el[prop]=e=>{
   const id=e.pointerId
   if(key==='down'){
    if(e.target.closest?.('button,a'))return
    points.set(id,[e.clientX,e.clientY])
    if(points.size===1&&!blocked)return old.down?.call(el,e)
    el.setPointerCapture(id);blocked=true;old.cancel?.call(el,e)
    if(points.size===2)gesture={...pair(),...read()}
    return
   }
   if(!points.has(id))return
   if(key==='move'){
    points.set(id,[e.clientX,e.clientY])
    if(!blocked)return old.move?.call(el,e)
    if(!gesture||points.size!==2)return
    const {d,mid}=pair(),g=gesture,z=Math.min(typeof max==='function'?max():max,Math.max(min,g.z+Math.round(Math.log2(d/g.d))))
    write(z,g.center.map((v,i)=>(v+g.mid[i])*2**(z-g.z)-mid[i]))
    return
   }
   points.delete(id)
   if(!blocked)return old[key]?.call(el,e)
   gesture=points.size===2?{...pair(),...read()}:null
   if(!points.size)blocked=false
  }
 }
 el.onlostpointercapture=e=>{if(points.has(e.pointerId))el.onpointercancel(e)}
}
