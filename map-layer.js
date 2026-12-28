export const LAYERS={
 street:{name:'Карта',url:(z,x,y)=>`https://tile.openstreetmap.org/${z}/${x}/${y}.png`,credit:'© OpenStreetMap contributors',short:'© OSM',href:'https://www.openstreetmap.org/copyright'},
 satellite:{name:'Спутник',url:(z,x,y)=>`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,credit:'Imagery © Esri, Maxar, Earthstar Geographics, GIS User Community',short:'© Esri',href:'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9'}
};
export const getLayer=key=>LAYERS[key]??LAYERS.street;
export function credit(el,key,short=false){const l=getLayer(key);el.textContent=short?l.short:l.credit;el.href=l.href;el.title=l.credit}
export function tileURL(key,z,x,y){const n=2**z;return getLayer(key).url(z,(x%n+n)%n,y)}
export function merc(p,z){let n=256*2**z,lat=Math.max(-85.05112878,Math.min(85.05112878,p[0]))*Math.PI/180;return [(p[1]+180)/360*n,(1-Math.asinh(Math.tan(lat))/Math.PI)/2*n]}
export function unmerc(p,z){const n=256*2**z;return [Math.atan(Math.sinh(Math.PI*(1-2*Math.max(0,Math.min(n,p[1]))/n)))*180/Math.PI,((p[0]/n*360)%360+360)%360-180]}
export function viewport(center,z,w,h){const m=merc(center,z),left=m[0]-w/2,top=m[1]-h/2,n=256*2**z;return {left,top,project:p=>{let [x,y]=merc(p,z);x+=Math.round((m[0]-x)/n)*n;return [x-left,y-top]},point:(x,y)=>unmerc([left+x,top+y],z)}}
