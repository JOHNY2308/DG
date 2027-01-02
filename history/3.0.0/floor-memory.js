// Save a portable relative height, not the old session's absolute XR coordinates.
// WebXR local-floor can itself be estimated; all cross-session restores are estimates.
export const FLOOR_MEMORY_MAX_AGE=24*60*60*1000;
export const AUTO_REFINE_LIMIT=.20;
const finite=Number.isFinite;
export function validateFloorMemory(m,now=Date.now()){
 if(!m||m.schema!==1||!finite(m.at)||now-m.at>FLOOR_MEMORY_MAX_AGE||now-m.at< -60000||!finite(m.cameraHeight)||m.cameraHeight<.60||m.cameraHeight>2.5)return null;
 return {schema:1,at:m.at,cameraHeight:m.cameraHeight,browserOffset:finite(m.browserOffset)&&Math.abs(m.browserOffset)<=1.5?m.browserOffset:null};
}
export function captureFloorMemory(viewerY,measuredY,browserFloorY,now=Date.now()){
 const height=viewerY-measuredY;
 return validateFloorMemory({schema:1,at:now,cameraHeight:height,browserOffset:finite(browserFloorY)?measuredY-browserFloorY:null},now);
}
export function restoreFloorEstimate(memory,viewerY,browserFloorY,now=Date.now()){
 const m=validateFloorMemory(memory,now);
 if(!m||!finite(viewerY))return null;
 if(finite(browserFloorY)&&finite(m.browserOffset)){
  const y=browserFloorY+m.browserOffset,drop=viewerY-y;
  if(drop>=.25&&drop<=2.7)return {y,method:'local-floor'};
 }
 return {y:viewerY-m.cameraHeight,method:'camera-height'};
}
export function compareFloorEstimate(estimateY,measuredY){
 if(!finite(estimateY)||!finite(measuredY))return null;
 const delta=measuredY-estimateY;
 return {delta,compatible:Math.abs(delta)<=AUTO_REFINE_LIMIT+1e-8};
}
