// WebXR local axes: x right, z back. Compass azimuth clockwise from north.
export function worldVector(az,meters,offset){const a=(az+offset)*Math.PI/180;return [Math.sin(a)*meters,-Math.cos(a)*meters]}
export function geoVector(x,z,offset){return [(Math.atan2(x,-z)*180/Math.PI-offset+720)%360,Math.hypot(x,z)]}
