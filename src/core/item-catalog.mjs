const modes=new WeakMap();
export function requestUsesPtr(request={}){
 const text=request.type==='advanced'?request.profile||'':`ptr=${request.options?.ptr?1:0}\n${request.options?.extraOptions||''}`;
 return [...text.matchAll(/^\s*ptr\s*=\s*(\d+)/gm)].at(-1)?.[1]==='1';
}
export function selectItemMetadata(live,delta,ptr){
 if(!ptr||!delta?.overrides)return live;let cache=modes.get(live);if(!cache){cache=new WeakMap();modes.set(live,cache);}if(!cache.has(delta))cache.set(delta,Object.fromEntries([...new Set([...Object.keys(live),...Object.keys(delta.overrides)])].map(id=>[id,delta.overrides[id]?{...live[id],...delta.overrides[id]}:live[id]])));return cache.get(delta);
}
