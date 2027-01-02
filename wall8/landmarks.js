// Fixed local reference, never integrate camera displacement as scene drift.
const axes=['x','y','z']
const median=a=>a.sort((a,b)=>a-b)[a.length>>1]
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const center=a=>Object.fromEntries(axes.map(k=>[k,median(a.map(p=>p[k]))]))
export function landmarks(enabled){
 let reference=null,shift={x:0,y:0,z:0},since=null,last=null,frames=0
 function apply(p){return {...p,x:p.x-shift.x,y:p.y-shift.y,z:p.z-shift.z}}
 function update(points,t){
  const before={...shift};const info=(state,n=0,residual=null)=>({state,n,residual,...shift,applied:gap(before,shift)})
  if(!enabled)return info('off')
  const unique=new Map()
  for(const p of points)if(p.id!=null&&axes.every(k=>Number.isFinite(p[k])))unique.set(p.id,p)
  if(!reference){
   if(unique.size<14){since=null;return info('waiting')}
   since??=t
   if(t-since<450)return info('waiting')
   reference=new Map([...unique].map(([id,p])=>[id,apply(p)]))
   return info('reference',reference.size)
  }
  const pairs=[]
  for(const [id,p] of unique){
   const q=reference.get(id)
   if(q)pairs.push({x:p.x-q.x,y:p.y-q.y,z:p.z-q.z,q})
  }
  function hold(reason){frames=0;last=null;return info(reason,pairs.length)}
  if(pairs.length<10)return hold('few')
  const m=center(pairs),good=pairs.filter(d=>gap(d,m)<.045)
  if(good.length<Math.max(10,pairs.length*.75))return hold('scatter')
  const c=center(good.map(d=>d.q))
  if(good.filter(d=>gap(c,d.q)>.25).length<4)return hold('narrow')
  const target=center(good),error=median(good.map(d=>gap(d,target)))
  if(error>.025||Math.hypot(target.x,target.y,target.z)>.65||gap(target,shift)>.25)return hold('unstable')
  frames=last&&gap(last,target)<.035?frames+1:1
  last=target
  if(frames>=4&&gap(target,shift)>.005){
   const k=Math.min(.25,.012/gap(target,shift))
   for(const axis of axes)shift[axis]+=k*(target[axis]-shift[axis])
  }
  return info(frames>=4?'locked':'checking',good.length,error)
 }
 return {apply,update,reset(clear=false){reference=null;since=last=null;frames=0;if(clear)shift={x:0,y:0,z:0}}}
}
