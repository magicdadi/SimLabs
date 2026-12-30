// A fresh instance belongs to a single final pass with one immutable base input.
// Equality is deliberately byte-for-byte on overrides. Never reorder directives,
// substitute stat totals or share observations between precision passes.
export class ExactSetups {
  constructor(limit=4096,maxBytes=8*1024*1024){
    this.limit=limit;
    this.maxBytes=maxBytes;
    this.bytes=0;
    this.cache=new Map();
    this.reused=0;
    this.savedFights=0;
  }
  remember(key,value){
    const bytes=2*(key.length+JSON.stringify(value).length);
    if(!this.limit||bytes>this.maxBytes)return;
    while(this.cache.size>=this.limit||this.bytes+bytes>this.maxBytes){
      const first=this.cache.keys().next().value;
      this.bytes-=this.cache.get(first).bytes;
      this.cache.delete(first);
    }
    this.bytes+=bytes;
    this.cache.set(key,{value,bytes});
  }
  prepare(sets){
    // Keep references to hits even if a later insertion evicts one of them.
    const groups=new Map(),native=[];
    for(const set of sets){
      const key=set.overrides;
      if(groups.has(key))continue;
      const hit=this.cache.get(key);
      groups.set(key,hit?.value);
      if(!hit)native.push(set);
    }
    return {native,expand:measurements=>{
      // Measurements contain only native metrics and the baseline that produced
      // them. Gear, sources, costs and labels always come from the logical row.
      const byName=new Map(measurements.map(m=>[m.name,m]));
      for(const set of native){
        const result=byName.get(set.name);
        if(!result)throw Error('Missing measurement for '+set.name);
        groups.set(set.overrides,result);
        this.remember(set.overrides,result);
      }
      return sets.map(set=>{
        const result=groups.get(set.overrides);
        const row={...set,...result,name:set.name};
        if(set.name!==result.name){
          row.measuredAs=result.name;
          this.reused++;
          this.savedFights+=result.iterations||0;
        }
        return row;
      });
    }};
  }
}
