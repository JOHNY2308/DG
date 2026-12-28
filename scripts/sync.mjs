import {writeFile,mkdir} from 'node:fs/promises';
import {parseMetrixId,fromMetrix} from '../park-store.js';
const id=parseMetrixId(process.env.METRIX_LAYOUT??process.argv[2]??'42807');
const code=process.env.METRIX_CODE;
const template=process.env.METRIX_URL_TEMPLATE;
if(!code&&!template)throw Error('Set METRIX_CODE or METRIX_URL_TEMPLATE as a repository secret');
const u=new URL('https://discgolfmetrix.com/api.php');u.searchParams.set('content','course');u.searchParams.set('id',id);if(code)u.searchParams.set('code',code);
let r;try{r=await fetch(template?template.replace('{id}',id):u.href,{signal:AbortSignal.timeout(20000)})}catch{throw Error('Metrix connection failed')}
if(!r.ok)throw Error('Metrix HTTP '+r.status);const data=await r.json();let p;try{p=fromMetrix(data,id)}catch{throw Error('Metrix did not return valid layout data. Check ID / integration code.')}
await mkdir('courses',{recursive:true});await writeFile('courses/'+id+'.json',JSON.stringify({name:p.name,holes:p.holes},null,2)+'\n');console.log('Saved layout '+id+' ('+p.holes.length+' holes)');
