// Local, lightweight template matching. Not a trained disc-golf detector.
// Only invoked on demand using a normal video element, never uploads frames.
export function grayPixels(image){const {width,height,data}=image,out=new Float32Array(width*height);for(let i=0;i<out.length;i++)out[i]=.299*data[i*4]+.587*data[i*4+1]+.114*data[i*4+2];return {width,height,pixels:out}}
export function crop(g,x,y,w,h){x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.round(h);if(w<5||h<5||x<0||y<0||x+w>g.width||y+h>g.height)return null;const pixels=new Float32Array(w*h);for(let i=0;i<h;i++)pixels.set(g.pixels.subarray((y+i)*g.width+x,(y+i)*g.width+x+w),i*w);return {width:w,height:h,pixels}}
function resize(g,w,h){const pixels=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)pixels[y*w+x]=g.pixels[Math.min(g.height-1,Math.floor(y*g.height/h))*g.width+Math.min(g.width-1,Math.floor(x*g.width/w))];return {width:w,height:h,pixels}}
export function matchTemplate(image,template,{minScore=.78}={}){
 let best=null,runner=0;const candidates=[];
 for(const scale of [.8,1,1.25]){const w=Math.round(template.width*scale),h=Math.round(template.height*scale);if(w<5||h<5)continue;const t=resize(template,w,h);let mean=t.pixels.reduce((a,b)=>a+b,0)/t.pixels.length,norm=0;const centered=t.pixels.map(x=>{const d=x-mean;norm+=d*d;return d});if(norm/t.pixels.length<24)continue;
 for(let y=0;y<=image.height-h;y+=2)for(let x=0;x<=image.width-w;x+=2){let sum=0,sq=0,dot=0;for(let j=0;j<h;j++)for(let i=0;i<w;i++){const a=image.pixels[(y+j)*image.width+x+i];sum+=a;sq+=a*a;dot+=a*centered[j*w+i]}const variance=sq-sum*sum/(w*h);if(variance/(w*h)<15)continue;const score=dot/Math.sqrt(norm*variance);if(score>=minScore)candidates.push({x,y,w,h,score})}}
 candidates.sort((a,b)=>b.score-a.score);best=candidates[0];if(!best)return null;
 for(const c of candidates.slice(1)){if(Math.hypot(c.x+c.w/2-best.x-best.w/2,c.y+c.h/2-best.y-best.h/2)>Math.max(best.w,best.h)*.7){runner=c.score;break}}
 if(best.score-runner<.035)return null;return best;
}
export function videoFrame(video,w,h){if(!video.videoWidth||!video.videoHeight||!w||!h)throw Error('Кадр камеры пока недоступен');const cw=160,ch=Math.max(80,Math.min(260,Math.round(cw*h/w))),c=document.createElement('canvas');c.width=cw;c.height=ch;const ctx=c.getContext('2d',{willReadFrequently:true}),scale=Math.max(w/video.videoWidth,h/video.videoHeight),sw=w/scale,sh=h/scale;ctx.drawImage(video,(video.videoWidth-sw)/2,(video.videoHeight-sh)/2,sw,sh,0,0,cw,ch);return grayPixels(ctx.getImageData(0,0,cw,ch))}
