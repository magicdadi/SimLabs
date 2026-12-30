// Field positions follow the pinned dbc_item_data_t in engine/dbc/item_data.hpp.
// Parse the generated table; never evaluate C++ source.
export function engineItems(source){
 const firstChunk=source.search(/static const std::array<dbc_item_data_t, \d+> __(?:ptr_)?item_data_chunk0/);if(firstChunk<0)throw Error('Unrecognized generated item table.');
 const header=source.slice(0,firstChunk),declared=Number(header.match(/item_stats_data\[(\d+)\]/)?.[1]);
 const stats=[...header.matchAll(/^\s*\{\s*(-?\d+),\s*(\d+),\s*([\d.]+)f\s*\},/gm)].map(m=>({type:+m[1],allocation:+m[2]}));if(stats.length!==declared)throw Error('Generated item-stat rows do not match their declared size.');
 function fields(line){let quoted=false,escaped=false,depth=0,start=0;const result=[];for(let i=0;i<line.length;i++){const c=line[i];if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;}else if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}')depth--;else if(c===','&&depth===0){result.push(line.slice(start,i).trim());start=i+1;}}result.push(line.slice(start).trim());return result;}
 const items={};for(const line of source.split('\n')){if(!/^\s*\{ "/.test(line))continue;const f=fields(line.trim().replace(/^\{\s*/,'').replace(/\s*\},?\s*$/,''));if(f.length!==28)throw Error('Generated item schema changed.');const id=Number(f[1]),offset=Number(f[17].match(/\[(\d+)\]/)?.[1]),count=Number(f[18]);if(items[id])throw Error('Duplicate generated item ID.');const allocations=Number.isFinite(offset)?stats.slice(offset,offset+count):[];if(allocations.length!==count)throw Error('Generated stat offset is outside the stat table.');
 items[id]={id,name:JSON.parse(f[0]),ilvl:Number(f[5]),quality:Number(f[9]),invType:Number(f[10]),classId:Number(f[11]),subclassId:Number(f[12]),allowableClass:Number(f[19]),uniqueEquipped:!!(Number(f[2])&0x80000),socketBonus:Number(f[23])||null,setId:Number(f[24])||null,stats:allocations.map(s=>s.type),statAllocations:allocations,sockets:f[21].match(/\d+/g)?.map(Number)||[]};}
 return items;
}
