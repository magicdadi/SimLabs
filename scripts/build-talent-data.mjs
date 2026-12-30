import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root='upstream/simc/engine/dbc/generated/';
const source=readFileSync(root+'trait_data.inc','utf8');
const build=source.match(/wow build ([\d.]+)/)[1];
const classes={},heroes={},specs={};
for(const row of source.split('\n')){
 const hero=row.match(/^  \{\s*(\d+), "([^"]+)", \d+ \},/);
 if(hero)heroes[hero[1]]=hero[2];
 const entry=row.match(/^  \{([\d,\s-]+)"(.*)", \{([\d,\s]+)\}, \{[\d,\s]+\},\s*(\d+), (\d+) \},/);
 if(!entry)continue;
 const [tree,cls,id,node,max,,,spell,,,y,x]=entry[1].split(',').map(Number);
 if(!cls)continue;
 const group=classes[cls]??={nodes:{},edges:[]};
 const n=group.nodes[node]??={node,tree,y,x,kind:+entry[5],entries:[]};
 n.entries.push({id,spell,max,name:entry[2],specs:entry[3].split(',').map(Number).filter(Boolean),hero:+entry[4]});
}
for(const row of readFileSync(root+'sc_specialization_data.inc','utf8').split('\n')){
 const match=row.match(/^  ([A-Z0-9_]+)\s*=\s*(\d+)/);
 if(match)specs[match[1].toLowerCase()]=+match[2];
}
const edges=readFileSync('upstream/wago/TraitEdge-'+build+'.csv','utf8').trim().split('\n').slice(1).map(s=>s.split(',').map(Number));
for(const group of Object.values(classes)){
 for(const [,,a,b] of edges)if(group.nodes[a]&&group.nodes[b])group.edges.push([a,b]);
 group.nodes=Object.values(group.nodes).sort((a,b)=>a.node-b.node);
 assert.ok(group.edges.length&&group.nodes.length);
}
assert.equal(Object.keys(classes).length,13);
assert.equal(heroes[61],'Mountain Thane');
console.log(build,classes[1].nodes.length,classes[1].edges.length,[...new Set(classes[1].nodes.map(n=>n.kind))]);
writeFileSync('src/core/talent-data.json',JSON.stringify({build,specs,heroes,classes}));
