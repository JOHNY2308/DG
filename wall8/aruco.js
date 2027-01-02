// Original ArUco dictionary, 5 rows of two payload bits with parity.
const words=['10000','10111','01001','01110']
export function pattern(id){
 return ['0000000',...Array.from({length:5},(_,i)=>'0'+words[(id>>(8-2*i))&3]+'0'),'0000000']
}
export function detect({data,width:w,height:h}){
 const n=w*h,mask=new Uint8Array(n),q=new Int32Array(n)
 let lo=255,hi=0
 for(let i=0;i<n;i++){
  const v=mask[i]=(data[i*4]+2*data[i*4+1]+data[i*4+2])/4
  lo=Math.min(lo,v);hi=Math.max(hi,v)
 }
 if(hi-lo<48)return
 for(let i=0;i<n;i++)mask[i]=+(mask[i]<(lo+hi)/2)
 for(let i=0;i<n;i++){
  if(mask[i]!==1)continue
  let size=1,l=w,r=0,t=h,b=0
  q[0]=i;mask[i]=2
  for(let k=0;k<size;k++){
   const j=q[k],x=j%w,y=Math.floor(j/w)
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   for(const a of [j-w,j+w,j-1,j+1])if(mask[a]===1){mask[a]=2;q[size++]=a}
  }
  if(size<400||r-l<32||b-t<32||l===0||t===0||b===h-1||r===w-1)continue
  // Use extrema along several rotated axes to tolerate phone roll.
  for(const angle of [0,.38,.78,1.18]){
   const c=Math.cos(angle),s=Math.sin(angle),corners=[],max=[-Infinity,-Infinity,-Infinity,-Infinity]
   for(let k=0;k<size;k++){
    const x=q[k]%w,y=Math.floor(q[k]/w),u=c*x+s*y,v=c*y-s*x
    const values=[-u-v,u-v,u+v,v-u]
    for(let d=0;d<4;d++)if(values[d]>max[d]){max[d]=values[d];corners[d]=[x,y]}
   }
   if(corners.some(([x,y],j)=>Math.hypot(x-corners[(j+1)%4][0],y-corners[(j+1)%4][1])<28))continue
   let grid=Array.from({length:7},(_,y)=>Array.from({length:7},(_,x)=>{
    const u=(x+.5)/7,v=(y+.5)/7
    const coord=d=>Math.round((1-v)*((1-u)*corners[0][d]+u*corners[1][d])+v*((1-u)*corners[3][d]+u*corners[2][d]))
    return mask[coord(0)+w*coord(1)]?'0':'1'
   }))
   if(grid.some((row,j)=>row[0]==='1'||row[6]==='1'||((j===0||j===6)&&row.includes('1'))))continue
   for(let rot=0;rot<4;rot++){
    const chunks=grid.slice(1,6).map(row=>words.indexOf(row.slice(1,6).join('')))
    if(!chunks.includes(-1))return {id:chunks.reduce((a,b)=>a*4+b,0),corners:corners.map((_,j)=>corners[(j+4-rot)%4])}
    grid=grid.map((row,y)=>row.map((_,x)=>grid[6-x][y]))
   }
  }
 }
}
