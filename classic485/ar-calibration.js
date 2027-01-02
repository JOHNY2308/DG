export const clampPitch=v=>Math.max(-8,Math.min(8,Number.isFinite(+v)?+v:0));
// Shift the optical principal point, not the world coordinates. Positive raises the image.
export const projectionShift=(fy,degrees)=>fy*Math.tan(clampPitch(degrees)*Math.PI/180);
export function teeVisibility(distance,phase,reached=false){return phase||reached?0:Math.max(0,Math.min(1,(distance-2)/3))}
export function shiftProjection(camera,degrees){const saved=[];for(const c of new Set([camera,...(camera?.cameras??[])])){const m=c?.projectionMatrix;if(!m?.elements)continue;const old=m.elements[9];saved.push([c,old]);m.elements[9]=old-projectionShift(m.elements[5],degrees);c.projectionMatrixInverse?.copy(m).invert()}return ()=>{for(const [c,old] of saved){c.projectionMatrix.elements[9]=old;c.projectionMatrixInverse?.copy(c.projectionMatrix).invert()}}}
