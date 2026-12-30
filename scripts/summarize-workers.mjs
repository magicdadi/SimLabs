import {readFileSync} from 'node:fs';
const mean=a=>a.reduce((n,v)=>n+v,0)/a.length;
for(const file of process.argv.slice(2)){
 const buf=readFileSync(file);
 const runs=buf.toString(buf[0]===255?'utf16le':'utf8').trim().split(/\r?\n/).filter(Boolean).map(s=>JSON.parse(s));
 for(const worker of [0,1,2]){
 const group=runs.filter(r=>r.worker===worker&&r.details===1);
 if(!group.length)continue;
 const rows=group.flatMap(r=>r.rows),times=group.map(r=>r.seconds).sort((a,b)=>a-b);
 const margins=rows.map(r=>195.9963984540054*r[2]/r[1]);
 const score=group.flatMap(r=>{
 const control=runs.find(c=>c.seed===r.seed&&c.worker===0&&c.details===1);
 return r.rows.map(([name,dps,sem])=>{
 const [,base,error]=control.rows.find(row=>row[0]===name);
 return (dps-base)/Math.hypot(sem,error);
 });
 });
 console.log(file,worker,JSON.stringify({times,mean:mean(rows.map(r=>r[1])).toFixed(1),sem:mean(rows.map(r=>r[2])).toFixed(2),margin:mean(margins).toFixed(5),max:Math.max(...margins).toFixed(5),outside:score.filter(z=>Math.abs(z)>1.96).length,n:score.length,above:group[0].targetError>0?margins.filter(m=>m>group[0].targetError).length:null,winners:group.map(g=>[...g.rows].sort((a,b)=>b[1]-a[1])[0][0])}));
 }
}
