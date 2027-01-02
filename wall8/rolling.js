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

// Translation-only consensus. Never rotate the camera or change scale.
export function consensus(){
 let reference=null,shift={x:0,y:0,z:0},last=null,n=0
 const apply=p=>({...p,x:p.x-shift.x,y:p.y-shift.y,z:p.z-shift.z})
 function update(points){
 const pts=[...new Map(points.filter(p=>p.id!=null).map(p=>[p.id,p])).values()]
 const info=(state,count,applied=0)=>({state,n:count,applied,...shift})
 if(!reference){
 if(pts.length<18||!spread(pts))return info('few',pts.length)
 reference=new Map(pts.map(p=>[p.id,apply(p)]));return info('reference',pts.length)
 }
 const pairs=pts.filter(p=>reference.has(p.id)).map(p=>{const q=reference.get(p.id);return {x:p.x-q.x,y:p.y-q.y,z:p.z-q.z,q}})
 let best=[]
 for(let i=0;i<pairs.length;i+=Math.max(1,Math.floor(pairs.length/32))){
 const group=pairs.filter(p=>gap(p,pairs[i])<.045)
 if(group.length>best.length)best=group
 }
 if(best.length<Math.max(12,.6*pairs.length)||!spread(best.map(p=>p.q))){n=0;return info('scatter',best.length)}
 const target=center(best),d=gap(target,shift)
 if(d>.22||Math.hypot(target.x,target.y,target.z)>.4||median(best.map(p=>gap(p,target)))>.025){n=0;return info('unstable',best.length)}
 n=last&&gap(last,target)<.015?n+1:1;last=target
 if(n<5||d<.005)return info(n<5?'checking':'locked',best.length)
 const k=Math.min(.18,.005/d)
 for(const a of axes)shift[a]+=k*(target[a]-shift[a])
 return info('locked',best.length,k*d)
 }
 return {apply,update,reset(clear){reference=last=null;n=0;if(clear)shift={x:0,y:0,z:0}}}
}
