// Tooltip HTML is display data from a remote/cache source, never executable markup.
export function sanitizeWowTooltip(html:string,effectsOnly=false,spec='',cardBody=false){
  const doc=new DOMParser().parseFromString(html,'text/html');
  for(const el of doc.querySelectorAll('script,style,iframe,object,embed,svg,math,form,link,meta,img,.whtt-extra,.whtt-sellprice'))el.remove();
  if(cardBody){
    // The shared card already supplies the quality-colored title.
    const title=doc.querySelector('td > b:first-child, td > a:first-child > b, td > strong:first-child');
    if(title?.closest('td')===doc.querySelector('td'))(title.closest('a')||title).remove();
    for(const effect of doc.querySelectorAll('span.q2,span[id^="useText"]')){
      if(/^(Use|Equip|Chance on hit):\s*$/i.test(effect.textContent?.trim()||''))effect.remove();
    }
    for(const cell of doc.querySelectorAll('td')){
      for(const edge of ['firstChild','lastChild'] as const){
        while(cell[edge]&&(cell[edge]!.nodeType===Node.COMMENT_NODE||cell[edge]!.nodeName==='BR'||!cell[edge]!.textContent?.trim()))cell[edge]!.remove();
      }
    }
    for(const table of doc.querySelectorAll('table'))if(!table.textContent?.trim())table.remove();
  }
  const allowed=new Set(['TABLE','TBODY','THEAD','TR','TD','TH','DIV','SPAN','B','STRONG','I','EM','BR','SMALL','P']);
  const clone=(node:Node):Node|null=>{
    if(node.nodeType===Node.TEXT_NODE)return document.createTextNode(node.textContent||'');
    if(node.nodeType!==Node.ELEMENT_NODE)return null;
    const el=node as Element,out=document.createElement(allowed.has(el.tagName)?el.tagName.toLowerCase():'span');
    const classes=[...el.classList].filter(c=>(c==='q'||/^q[0-9]$/.test(c))||/^socket-(prismatic|red|blue|yellow|meta|cogwheel)$/.test(c));if(classes.length)out.className=classes.join(' ');
    const color=(el as HTMLElement).style?.color;if(color&&/^(#[0-9a-f]{3,8}|rgb\([\d, ]+\))$/i.test(color))out.style.color=color;
    for(const child of el.childNodes){const clean=clone(child);if(clean)out.append(clean);}return out;
  };
  const root=document.createElement('div');
  const starts=(el:Element)=>/^(Equip:|Use:|Chance on hit:|\(\d+\)\s*Set(?:\s+[^:]+)?:|["“])/.test(el.textContent?.trim()||'');
  const effects=[...doc.querySelectorAll('span,div,p,i')].filter(starts);
  const candidates=effectsOnly?effects.filter(el=>!effects.some(other=>other!==el&&other.contains(el)&&other.textContent?.trim()===el.textContent?.trim())&&!effects.some(other=>other!==el&&el.contains(other)&&other.textContent?.trim()!==el.textContent?.trim())):[...doc.body.childNodes];
  const seen=new Set<string>();
  for(const node of candidates){
    const text=node.textContent?.trim()||'',set=text.match(/^\(\d+\)\s*Set(?:\s+([^:]+))?:/);
    if(effectsOnly&&set?.[1]&&spec&&set[1].toLowerCase()!==spec.toLowerCase().replaceAll('_',' '))continue;
    if(effectsOnly&&seen.has(text))continue;seen.add(text);
    const safe=clone(node);if(safe){if(effectsOnly){const row=document.createElement('div');row.className=set?'tooltip-set-effect':/^["“]/.test(text)?'tooltip-flavor':'tooltip-effect';row.append(safe);root.append(row);}else root.append(safe);}
  }
  return root.innerHTML;
}

export function readWowEquipment(html:string,spec:string,primary=''){
  const doc=new DOMParser().parseFromString(html,'text/html');
  const text=(node:Node|null|undefined)=>node?.textContent?.trim()||'';
  const comments=doc.createTreeWalker(doc.body,NodeFilter.SHOW_COMMENT);
  const markers=new Map<string,Node>();
  for(let node=comments.nextNode();node;node=comments.nextNode())if(!markers.has(text(node)))markers.set(text(node),node);
  const after=(marker:string)=>{
    for(let node=markers.get(marker)?.nextSibling;node;node=node.nextSibling){
      if(node.nodeType===Node.COMMENT_NODE)continue;
      const value=text(node);
      if(value)return value;
    }
    return '';
  };
  const labels=[];
  for(let node=markers.get('ndstart')?.nextSibling;node&&node!==markers.get('ndend');node=node.nextSibling){
    if(node instanceof HTMLElement){
      const parts=[...node.querySelectorAll('span[style]')].map(text).filter(Boolean);
      labels.push(...(parts.length?parts:[text(node)]));
    }
  }
  const visible=doc.body.textContent||'';
  const type=doc.querySelector('td > table tr:has(th)');
  const setLink=doc.querySelector('a[href^="/item-set="]');
  const setMembers=[...doc.querySelectorAll('.indent a[href^="/item="]')].map(link=>({
    id:Number(link.getAttribute('href')?.match(/^\/item=(\d+)/)?.[1]),name:text(link),
  })).filter(item=>item.id&&item.name);
  const safe=doc.createElement('div');
  safe.innerHTML=sanitizeWowTooltip(html,true,spec);
  const setEffects=[...safe.querySelectorAll('.tooltip-set-effect')].map(row=>({
    pieces:Number(text(row).match(/^\((\d+)\)/)?.[1]),text:text(row),
  }));
  const price=['gold','silver','copper'].map(kind=>({kind,amount:text(doc.querySelector('.whtt-sellprice .money'+kind))})).filter(coin=>/^\d+$/.test(coin.amount));
  return {
    labels:labels.filter(Boolean),binding:after('bo').match(/^(Binds?[^\r\n]+|Warbound[^\r\n]+)/)?.[0],
    slot:text(type?.querySelector('td')),armorType:text(type?.querySelector('th')),
    armor:after('amr').match(/^[\d,]+ Armor$/)?.[0],
    durability:visible.match(/Durability\s+\d+\s*\/\s*\d+/)?.[0],
    classes:text(doc.querySelector('.wowhead-tooltip-item-classes')).replace(/^Classes:\s*/,''),
    requiredLevel:after('rlvl').match(/^\d+/)?.[0],
    source:text(doc.querySelector('.whtt-droppedby')).replace(/^Dropped by:\s*/i,''),
    setName:text(setLink),setMembers,setEffects,price,
    effects:[...safe.querySelectorAll('.tooltip-effect')].map(row=>{
      if(primary==='str'||primary==='agi'){
        const nodes=doc.createTreeWalker(row,NodeFilter.SHOW_TEXT);
        for(let n=nodes.nextNode();n;n=nodes.nextNode())n.nodeValue=n.nodeValue?.replace(/\b(?:Strength or Agility|Agility or Strength)\b/gi,primary==='str'?'Strength':'Agility')||'';
      }
      return row.outerHTML;
    }).join(''),
    linkedEffects:[...doc.querySelectorAll('[id^="useText"]')].flatMap(row=>{
      const label=text(row).match(/^(Equip|Use|Chance on hit):/)?.[1];
      const id=row.querySelector('a[href^="/spell="]')?.getAttribute('href')?.match(/^\/spell=(\d+)/)?.[1];
      return label&&id?[id+':'+label]:[];
    }),
    flavor:[...safe.querySelectorAll('.tooltip-flavor')].map(text),
  };
}

export function readEffectReference(html:string){
  const doc=new DOMParser().parseFromString(sanitizeWowTooltip(html,true),'text/html');
  const effect=doc.querySelector('.tooltip-effect')?.textContent?.trim();
  return effect?.replace(/^(Equip|Use|Chance on hit):\s*/,'')
    .replace(/\(1\s*\*\s*(\d+)\)/g,(_,value)=>Number(value).toLocaleString())||'';
}
