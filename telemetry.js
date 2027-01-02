export class Telemetry {
 constructor(){this.rows=[];this.marks=[];this.last=-Infinity;this.started=new Date().toISOString()}
 add(time,data,force=false){if(!force&&time-this.last<100)return;this.last=time;this.rows.push({time,...data});if(this.rows.length>18000)this.rows.shift()}
 mark(time){this.marks.push(time)}
 export(){return {version:'6.4.1',started:this.started,marks:this.marks,rows:this.rows}}
 download(){const url=URL.createObjectURL(new Blob([JSON.stringify(this.export())],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='discgolf-'+(this.rows.find(r=>r.engine)?.engine||'ar')+'-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
}
