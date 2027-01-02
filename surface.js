// Neighbourhood wireframe over sampled XR hits, in metres.
export function surfaceLayer(T,scene){
 if(!T.BufferGeometry||!T.BufferAttribute||!T.Points)return
 const cells=new Map(),limit=10000
 function add(n,Type,Mat,params){
  const geom=new T.BufferGeometry(),attr=new T.BufferAttribute(new Float32Array(n*3),3)
  geom.setAttribute('position',attr);geom.setDrawRange(0,0)
  const obj=new Type(geom,new Mat({...params,transparent:true,depthWrite:false}))
  obj.frustumCulled=false;scene.add(obj)
  let count=0
  return {push(p){attr.setXYZ(count++,p.x,p.y,p.z);attr.needsUpdate=true;geom.setDrawRange(0,count)},clear(){count=0;geom.setDrawRange(0,0)}}
 }
 const dots=add(limit,T.Points,T.PointsMaterial,{size:5,sizeAttenuation:false,color:0xafffed,opacity:.9})
 const edges=add(limit*8,T.LineSegments,T.LineBasicMaterial,{color:0x34fcd3,opacity:.5})
 function hit(p){
  dots.push(p)
  const x=Math.floor(p.x/.45),z=Math.floor(p.z/.45),candidates=[]
  for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
   for(const q of cells.get(i+','+j)||[]){
    const d=Math.hypot(p.x-q.x,p.z-q.z)
    if(d>.04&&d<=.45&&Math.abs(q.y-p.y)<.06+d*.45)candidates.push({d,q})
   }
  }
  for(const {q} of candidates.sort((a,b)=>a.d-b.d).slice(0,4)){edges.push(q);edges.push(p)}
  const key=x+','+z,list=cells.get(key)||[];list.push(p);if(list.length>40)list.shift();cells.set(key,list)
 }
 return {hit,clear(){dots.clear();edges.clear();cells.clear()}}
}
