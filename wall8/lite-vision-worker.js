import {FloorTracker,gray} from './lite-vision.js?v=6512'
let tracker=null,epoch=-1
self.onmessage=({data:m})=>{
 if(m.type==='reset'){tracker=new FloorTracker(m.height);epoch=m.epoch;return}
 if(m.type!=='frame'||m.epoch!==epoch||!tracker)return
 try{
  const time=performance.now(),image=gray(new Uint8ClampedArray(m.pixels),m.w,m.h)
  const result=tracker.step(image,m.orientation,m.focal,m.time)
  self.postMessage({epoch,result,sync:m.sync,frameTime:m.time,processing:performance.now()-time})
 }catch(e){self.postMessage({epoch,error:e.message})}
}
