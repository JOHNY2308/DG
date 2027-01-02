import {planePoint,projectPixel} from '../wall8/local-visual.js'
const plane={point:[0,0,-1.25],normal:[0,1,0]},projection=[2.7800207138,0,0,0,0,1.582532525,0,0,0,0,-1.000020,-1,0,0,-.02,0]
const yaw=(a)=>[0,Math.sin(a/2),0,Math.cos(a/2)]
const quaternion=(pitch=-50,y=0)=>{const a=pitch*Math.PI/360,b=y*Math.PI/360;return [Math.sin(a)*Math.cos(b),Math.cos(a)*Math.sin(b),-Math.sin(a)*Math.sin(b),Math.cos(a)*Math.cos(b)]}
const frame=(position,q=quaternion(),time=100)=>({w:274,h:480,projection,q,time,position,base:position,plane,epoch:1})
let seed=807;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
// Synthetic real surface texture, not features populated from a known pose.
// Render perspective views of a random non-repeating textured floor.
const size=1600,tex=new Uint8Array(size*size)
for(let i=0;i<tex.length;i++)tex[i]=105+Math.floor(rand()*50)
for(let n=0;n<26000;n++){
 const x=Math.floor(rand()*(size-14)),y=Math.floor(rand()*(size-14)),r=3+Math.floor(rand()*10),c=20+Math.floor(rand()*210)
 for(let j=0;j<r;j++)for(let i=0;i<r;i++)if((i-r*.5)**2+(j-r*.5)**2<r*r*.30)tex[(y+j)*size+x+i]=c
}
function texture(x,z){
 const u=x*145+800,v=z*145+800,i=Math.floor(u),j=Math.floor(v)
 if(i<0||j<0||i>=size-1||j>=size-1)return 90
 const a=u-i,b=v-j,k=j*size+i
 return tex[k]*(1-a)*(1-b)+tex[k+1]*a*(1-b)+tex[k+size]*(1-a)*b+tex[k+size+1]*a*b
}
function image(m,actual=m.position){
 const out=new Uint8Array(m.w*m.h)
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
  const p=planePoint(x,y,m,actual,plane);out[y*m.w+x]=p?texture(p[0],p[2]):110
 }
 const support=[]
 for(let x=-2;x<=2;x+=.10)for(let z=-3.5;z<=.7;z+=.10){
  const pt=projectPixel([x,0,z],actual,m)
  if(pt&&pt[0]>=0&&pt[1]>=0&&pt[0]<m.w&&pt[1]<m.h)support.push(pt)
 }
 return {...m,pixels:out,support}
}
export {plane,projection,quaternion,frame,image,rand}
