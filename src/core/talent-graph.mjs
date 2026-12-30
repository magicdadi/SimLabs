import data from './talent-data.json' with {type:'json'};
import {CLASS_IDS} from './loot-filter.mjs';

// Mirror the bundled SimC player.cpp version-2 loadout reader. Node order
// includes the other specializations of the class, even when unselected.
export function talentGraph(code,character){
 const group=data.classes[CLASS_IDS[character?.class]];
 const spec=data.specs[(character?.class+'_'+character?.spec).replace(/^deathknight_/,'death_knight_').replace(/^demonhunter_/,'demon_hunter_')];
 if(!group||!spec||!code)return null;
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 const bytes=Array.from(code,c=>alphabet.indexOf(c));
 if(bytes.includes(-1))return null;
 let bit=0;
 function read(n){
   if(bit+n>bytes.length*6)throw Error('Incomplete talent code');
   let value=0;
   for(let i=0;i<n;i++,bit++)value|=((bytes[Math.floor(bit/6)]>>(bit%6))&1)<<i;
   return value;
 }
 try{
   if(read(8)!==2||read(16)!==spec)return null;
   bit+=128;
   let hero=0;
   const nodes=[];
   for(const n of group.nodes){
     const max=n.kind===1?n.entries.reduce((a,b)=>a+b.max,0):n.entries[0].max;
     let rank=0,choice=0;
     if(read(1)){
       if(read(1)){
         rank=read(1)?read(6):max;
         if(!rank||rank>max)return null;
         if(read(1)){
           if(n.kind!==2&&n.kind!==3)return null;
           choice=read(2);
         }
       }else rank=1;
     }
     const entry=n.entries[choice];
     if(!entry)return null;
     if(entry.specs.length&&!entry.specs.includes(spec)){
       if(rank&&n.tree!==4)return null;
       continue;
     }
     if(n.tree===4&&rank)hero=entry.hero;
     if(n.tree<4)nodes.push({...n,...entry,max,rank});
   }
   if(bytes.length*6-bit>5||read(bytes.length*6-bit))return null;
   hero ||= nodes.find(n=>n.tree===3&&n.rank)?.hero;
   const visible=nodes.filter(n=>n.tree!==3||n.hero===hero);
   const ids=new Set(visible.map(n=>n.node));
   return {nodes:visible,edges:group.edges.filter(([a,b])=>ids.has(a)&&ids.has(b)),hero:data.heroes[hero],build:data.build};
 }catch{return null}
}
