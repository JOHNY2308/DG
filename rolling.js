// Local translation only. Never infer motion between disconnected clouds.
const axes=['x','y','z']
const median=a=>a.sort((x,y)=>x-y)[a.length>>1]
const center=a=>Object.fromEntries(axes.map(k=>[k,median(a.map(p=>p[k]))]))
const gap=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
function spread(a){
 const p=a[0],q=a.reduce((b,c)=>gap(p,b)>gap(p,c)?b:c)
 const l=gap(p,q)
 if(l<.55)return false
 const [x,y,z]=axes.map(k=>q[k]-p[k])
 return a.filter(r=>{
  const [u,v,w]=axes.map(k=>r[k]-p[k])
  return Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>.16*l
 }).length>=3
}
export function rolling(){
 let bank=new Map(),prev=new Map(),shift={x:0,y:0,z:0},candidate=null,last=-Infinity,missing=null,generation=0
 const apply=p=>({...p,x:p.x-shift.x,y:p.y-shift.y,z:p.z-shift.z})
 function reset(clear=false){
  bank.clear();prev.clear();candidate=null;missing=null;last=-Infinity
  if(clear)shift={x:0,y:0,z:0}
 }
 function update(points,t){
  const before={...shift},dt=t-last;last=t
  if(dt>350||dt<=0){prev.clear();candidate=null;missing=null}
  const unique=new Map(),stable=[],pairs=[]
  for(const p of points)if(p.id!=null&&axes.every(k=>Number.isFinite(p[k])))unique.set(p.id,p)
  for(const [id,p] of unique){
   const old=prev.get(id),ref=bank.get(id)
   if(old&&gap(p,old)<.035)stable.push(p)
   if(ref)pairs.push({x:p.x-ref.x,y:p.y-ref.y,z:p.z-ref.z,q:ref})
  }
  prev=unique
  const info=(state,n=0,residual=null)=>({state,n,residual,...shift,rolling:true,generation,size:bank.size,common:pairs.length,applied:gap(before,shift)})
  const add=()=>{for(const p of stable)if(!bank.has(p.id))bank.set(p.id,apply(p))
   while(bank.size>1000)bank.delete(bank.keys().next().value)}
  function hold(reason){
   candidate=null;missing??=t
   if((!bank.size||t-missing>=900)&&stable.length>=12&&spread(stable)){
    bank.clear();add();generation++;missing=null
    return info('reference',bank.size)
   }
   return info(reason,pairs.length)
  }
  if(pairs.length<8)return hold('few')
  const m=center(pairs),good=pairs.filter(p=>gap(p,m)<.045)
  if(good.length<Math.max(8,pairs.length*.7))return hold('scatter')
  if(!spread(good.map(p=>p.q)))return hold('narrow')
  const target=center(good),err=median(good.map(p=>gap(p,target)))
  if(err>.022||gap(target,shift)>.15||Math.hypot(target.x,target.y,target.z)>.30)return hold('unstable')
  missing=null
  if(!candidate||gap(candidate.p,target)>.018)candidate={p:target,t,n:0}
  if(++candidate.n<3||t-candidate.t<120)return info('checking',good.length,err)
  const d=gap(target,shift)
  if(d>.006){
   const k=Math.min(.22,.11*Math.min(dt,100)/1000/d)
   for(const axis of axes)shift[axis]+=k*(target[axis]-shift[axis])
  }
  if(gap(target,shift)<.012&&err<.015)add()
  return info('locked',good.length,err)
 }
 return {update,apply,reset}
}
