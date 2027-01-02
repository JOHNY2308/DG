// Local ground estimate; never extrapolate a measured surface as confirmed terrain.
export function updateGround(old, sample, dt){if(!Number.isFinite(sample))return old;if(old===null)return sample;const delta=sample-old;if(Math.abs(delta)>0.8)return old;return old+Math.max(-.25*dt,Math.min(.25*dt,delta*(1-Math.exp(-dt/1.5))))}
export function angleDelta(a,b){return ((a-b+540)%360+360)%360-180}
export function updateHeading(old,sample,dt){return old+Math.max(-2*dt,Math.min(2*dt,angleDelta(sample,old)*(1-Math.exp(-dt/8))))}
export function groundConfidence(distance){return distance<=5?'локальная оценка':distance<=20?'приблизительная высота':'рельеф неизвестен'}
