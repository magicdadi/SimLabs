const specialSockets=new Map([24,25,26,27,28,29,30].map(type=>[type,2**type]));
const specialGemMask=[...specialSockets.values()].reduce((mask,value)=>mask|value,0);
const gemMasksByCatalog=new WeakMap();
export const ordinarySocket=(item,type)=>type===0||type===7||(type===14&&item.expansion>=10);

export function eligibleSocketGems(item,index,pool,catalog){
 if(!pool.length)return pool;
 const type=item.sockets?.[index]||0;
 const requiredMask=specialSockets.get(type);
 if(!requiredMask&&!ordinarySocket(item,type))return pool;
 const gems=catalog?.gems;
 if(!gems)return requiredMask?[]:pool;
 if(!gemMasksByCatalog.has(gems))gemMasksByCatalog.set(gems,new Map(gems.map(gem=>[gem.id,gem.socketMask])));
 const masks=gemMasksByCatalog.get(gems);
 return pool.filter(id=>{
  const mask=masks.get(id)||0;
  return requiredMask?(mask&requiredMask)!==0:(mask&specialGemMask)===0;
 });
}

