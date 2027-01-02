export function interpolate(history,t){
 const i=history.findIndex(a=>a.at>=t),a=history[i<0?history.length-1:Math.max(0,i-1)],b=history[i]||a
 if(!a||Math.min(Math.abs(a.at-t),Math.abs(b.at-t))>120||b.at-a.at>140)return null
 const u=b.at===a.at?0:(t-a.at)/(b.at-a.at),sign=a.q.reduce((s,x,j)=>s+x*b.q[j],0)<0?-1:1
 const q=a.q.map((x,j)=>x*(1-u)+b.q[j]*u*sign),len=Math.hypot(...q)
 const [x,y,z,w]=q.map(v=>v/len)
 return {at:t,p:a.p.map((x,j)=>x*(1-u)+b.p[j]*u),q:[x,y,z,w],yaw:Math.atan2(-2*(x*z+w*y),1-2*(x*x+y*y))*180/Math.PI,bracket:[a.at,b.at],interpolated:b.at!==a.at}
}
export function quality(p,w,h){
 let mean=0,clipped=0,sharp=0,n=0
 for(let y=1;y<h-1;y+=2)for(let x=1;x<w-1;x+=2){
  const i=y*w+x,v=p[i];mean+=v;clipped+=+(v<6||v>249);sharp+=(4*v-p[i-1]-p[i+1]-p[i-w]-p[i+w])**2;n++
 }
 return {mean:mean/n,clipped:clipped/n,sharpness:sharp/n}
}
export function snapshot(video,meta={},max=640,normalize=false,light=false){
 const width=video.videoWidth,height=video.videoHeight,k=normalize?max/Math.max(width,height):Math.min(1,max/Math.max(width,height))
 if(!width||!height)throw Error('Камера ещё не дала изображение')
 const c=document.createElement('canvas'),w=c.width=Math.round(width*k),h=c.height=Math.round(height*k)
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(video,0,0,w,h)
 const rgba=g.getImageData(0,0,w,h).data,pixels=new Uint8Array(w*h)
 for(let i=0;i<pixels.length;i++)pixels[i]=(77*rgba[4*i]+150*rgba[4*i+1]+29*rgba[4*i+2])>>8
 if(light)return {w,h,width,height,pixels,quality:quality(pixels,w,h),source:'video',meta}
 const original=document.createElement('canvas');original.width=width;original.height=height
 original.getContext('2d').drawImage(video,0,0)
 const color=new Promise(ok=>original.toBlob(ok,'image/jpeg',.94))
 return {w,h,width,height,pixels,color,quality:quality(pixels,w,h),source:'video',videoId:video.id,orientation:screen.orientation?.angle,meta}
}
export function source(light=false){
 let request,token,video,history=[],closed=false
 function cancel(){if(video&&token!=null)video.cancelVideoFrameCallback?.(token);token=null;request=null}
 function finish(req,f){
  if(request!==req||closed)return
  cancel()
  const at=f.meta?.captureTime??f.meta?.presentationTime??f.readAt
  const pose=interpolate(history,at)
  const result={...f,requested:req.at,frameTime:at,clock:f.meta?.captureTime!=null?'capture':f.meta?.presentationTime!=null?'presentation':'readback',rawPose:pose,latestPose:history.at(-1),projection:history.at(-1)?.projection}
  Promise.resolve(f.color).then(color=>{if(!closed&&!req.cancelled)req.cb({...result,color,encodedAt:performance.now()})})
 }
 function grab(req,meta){
  if(req!==request)return
  try{const readAt=performance.now();finish(req,{...snapshot(video,meta,light?400:640,false,light),readAt})}
  catch(e){cancel();req.cb({error:e.message})}
 }
 function tick(r,f,pose){
  const now=performance.now()
  if(pose&&r.trackingStatus==='NORMAL'){history.push({...pose,at:now,projection:r.intrinsics&&Array.from(r.intrinsics)});if(history.length>150)history.shift()}
  const req=request;if(!req)return
  if(!video||video.readyState<2)video=[...document.querySelectorAll('video')].filter(v=>v.readyState>=2&&v.videoWidth&&(v.srcObject?.getVideoTracks?.().some(t=>t.readyState==='live')||(!v.paused&&v.id!=='checkVideo'))).sort((a,b)=>Number(b.id!=='camera')-Number(a.id!=='camera'))[0]
  if(video){
   if(!video.requestVideoFrameCallback||now-req.at>160)grab(req,{})
   else if(token==null)token=video.requestVideoFrameCallback((_,m)=>grab(req,m))
  }else if(f?.pixels&&f.cols&&f.rows){
   const w=f.cols,h=f.rows,stride=f.rowBytes||Math.floor(f.pixels.length/h),pixels=new Uint8Array(w*h)
   for(let y=0;y<h;y++)pixels.set(f.pixels.subarray(y*stride,y*stride+w),y*w)
   finish(req,{w,h,pixels,source:'XR8',readAt:now,quality:quality(pixels,w,h)})
  }else if(now-req.at>2500){cancel();req.cb({error:'Нет активного видео или пикселей XR8'})}
 }
 return {tick,cancel,close(){closed=true;cancel()},take(cb){if(request||closed)return false;request={cb,at:performance.now()};return true}}
}
