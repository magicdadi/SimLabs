import{readFileSync,writeFileSync,existsSync}from'node:fs';
import{createHash}from'node:crypto';
const catalog=JSON.parse(readFileSync('resources/data/customization.json','utf8')),records=[];
for(const currency of Object.values(catalog.upgradeCurrencies||{})){
 const icon=currency.icon;if(!/^[a-z0-9_-]+$/.test(icon))throw Error('Invalid currency icon');const path=`resources/icons/${icon}.jpg`,url=`https://wow.zamimg.com/images/wow/icons/large/${icon}.jpg`;
 if(!existsSync(path)){const response=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error(`Currency ${currency.id}: ${response.status}`);const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>100000||bytes[0]!==255||bytes[1]!==216)throw Error('Invalid currency artwork');writeFileSync(path,bytes);}
 records.push({id:currency.id,name:currency.name,url,sha256:createHash('sha256').update(readFileSync(path)).digest('hex')});
}
writeFileSync('resources/icons/currencies.json',JSON.stringify({source:'Blizzard currency artwork served by Wowhead/ZAM; names and icon identifiers from Raidbots public bonus metadata',currencies:records},null,2));console.log(`Cached ${records.length} currency icons.`);
