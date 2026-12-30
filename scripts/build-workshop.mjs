const gameBuild=JSON.parse(readFileSync('resources/engine/manifest.json','utf8')).gameVersion;
import{readFileSync,writeFileSync,existsSync,mkdirSync}from'node:fs';
import{createHash}from'node:crypto';
import{parseCsv}from'./vendor/csv.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
mkdirSync('upstream/wago',{recursive:true});
for(const[file,url]of [['upstream/wago/CraftingData-'+gameBuild+'.csv','https://wago.tools/db2/CraftingData/csv?build='+gameBuild+''],['upstream/wago/bonuses.json','https://www.raidbots.com/static/data/live/bonuses.json']])if(!existsSync(file)){const response=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error(`${url}: ${response.status}`);writeFileSync(file,await response.text());}
const catalog=read('resources/data/customization.json'),items=read('resources/data/items.json'),tips=read('resources/data/tooltips.json');
const recipes=new Set(parseCsv(readFileSync('upstream/wago/CraftingData-'+gameBuild+'.csv','utf8'),['CraftedItemID']).map(r=>+r.CraftedItemID));
catalog.craftableItemIds=[...recipes].filter(id=>items[id]&&[2,4].includes(items[id].classId));
catalog.crafted=Object.values(items).filter(i=>recipes.has(i.id)&&i.expansion===catalog.maxExpansion&&i.quality>=3&&i.stats.includes(24)&&i.stats.includes(25));
const plain=s=>s.replace(/<!--[\s\S]*?-->/g,'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
for(const gem of catalog.gems){const html=tips[gem.id]?.html||'';const match=html.match(/<!--gem1-->([\s\S]*?)(?:<!--i\?|<\/td>)/);gem.statLabel=match?plain(match[1]).replace(/\+/g,'').replace(/Critical Strike/g,'Crit').replace(/Mastery/g,'Mast').replace(/Versatility/g,'Vers'):null;gem.color=gem.name.match(/Amethyst|Garnet|Lapis|Peridot/)?.[0]||null;}
const nameKey=s=>String(s||'').replace(/[’']/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
const names=new Map();for(const row of parseCsv(readFileSync('upstream/wago/ItemSparse-'+gameBuild+'.csv','utf8'),['ID','Display_lang'])){const key=nameKey(row.Display_lang);if(key)names.set(key,[...(names.get(key)||[]),{id:+row.ID,name:row.Display_lang}]);}
for(const enchant of catalog.enchants){
  const rows=(names.get(nameKey(enchant.name.replace(/\s*\|.*$/,'')))||names.get(nameKey(enchant.token))||[]).sort((a,b)=>a.id-b.id);
  const item=rows[enchant.rank>0?enchant.rank-1:0]||rows[0],previousId=enchant.itemId;
  enchant.effectDescription??=enchant.name;
  enchant.itemId=item?.id||null;enchant.exactScrollRank=Boolean(item&&previousId===item.id&&enchant.exactScrollRank);
  if(item){enchant.name=item.name;catalog.enchantNames[enchant.id]=item.name+(enchant.rank?` (Rank ${enchant.rank})`:'');}
}
const raw=read('upstream/wago/bonuses.json'),season=read('resources/data/season.json');
catalog.upgrades=Object.fromEntries(Object.values(raw).filter(b=>b.upgrade?.seasonId===season.upgradeSeasonId).map(b=>[b.id,b.upgrade]));
catalog.upgradeCurrencies=Object.fromEntries(Object.values(catalog.upgrades).filter(u=>u.currency?.id).map(u=>[u.currency.id,{...u.currency,track:u.name}]));
catalog.setMembers={};for(const item of Object.values(items))if(item.setId&&item.expansion===catalog.maxExpansion)(catalog.setMembers[item.setId]??=[]).push({id:item.id,name:item.name,quality:item.quality});
catalog.setThresholds={};for(const line of readFileSync('upstream/simc/engine/dbc/generated/item_set_bonus.inc','utf8').split('\n')){const m=line.match(/^\s*\{\s*"[^"]+"\s*,\s*"[^"]+"\s*,\s*"[^"]+"\s*,\s*\d+,\s*(\d+),\s*(\d+),/);if(m){const set=catalog.setThresholds[m[1]]??=[];if(!set.includes(+m[2]))set.push(+m[2]);}}
catalog.socketBonusIds=Object.values(raw).filter(b=>b.socket).map(b=>b.id);
catalog.workshopProvenance={build:gameBuild,craftingSource:'https://wago.tools/db2/CraftingData/csv?build='+gameBuild+'',craftingSha256:createHash('sha256').update(readFileSync('upstream/wago/CraftingData-'+gameBuild+'.csv')).digest('hex'),upgradeSource:'https://www.raidbots.com/static/data/live/bonuses.json',upgradeSha256:createHash('sha256').update(readFileSync('upstream/wago/bonuses.json')).digest('hex'),extractedAt:new Date().toISOString()};
writeFileSync('resources/data/customization.json',JSON.stringify(catalog));
console.log(`${catalog.crafted.length} craftable items; ${Object.keys(catalog.upgrades).length} seasonal upgrade ranks; gem stat labels and ranked enchant scrolls.`);
