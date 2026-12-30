import{readFileSync,writeFileSync,appendFileSync,mkdirSync}from'node:fs';
const request=async(url,json=true)=>{const response=await fetch(url,{headers:{'User-Agent':'SimLabs upstream monitor',...(process.env.GH_TOKEN&&url.startsWith('https://api.github.com/')?{Authorization:`Bearer ${process.env.GH_TOKEN}`}:{})},signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error(`${url}: HTTP ${response.status}`);return json?response.json():response.text();};
const commit=await request('https://api.github.com/repos/simulationcraft/simc/commits/midnight');
if(!/^[a-f0-9]{40}$/.test(commit.sha))throw Error('Upstream returned no valid source commit.');
const version=await request(`https://raw.githubusercontent.com/simulationcraft/simc/${commit.sha}/engine/dbc/generated/client_data_version.inc`,false);
const build=version.match(/CLIENT_DATA_WOW_VERSION "([^"]+)"/)?.[1];if(!build)throw Error('No embedded game build found.');
const evidence={checkedAt:new Date().toISOString(),commit:commit.sha,build,source:commit.html_url,bundledCommit:JSON.parse(readFileSync('resources/engine/manifest.json')).commit};
try{evidence.addon=await request('https://api.github.com/repos/simulationcraft/simc-addon/releases/latest');}catch(e){evidence.addonError=e.message;}
try{const html=await request('https://downloads.simulationcraft.org/',false);evidence.nightlies=[...html.matchAll(/href=["']([^"']*simc-[^"']+\.(?:7z|zip|dmg))["']/g)].map(m=>m[1]);}catch(e){evidence.nightlyError=e.message;}
mkdirSync('.test-output/upstream',{recursive:true});writeFileSync('.test-output/upstream/discovery.json',JSON.stringify(evidence,null,2));
// Re-extract the same client build as well: DB2 hotfixes can change without a patch bump.
if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,`commit=${commit.sha}\ntag=engine-${new Date().toISOString().slice(0,10)}-${process.env.GITHUB_RUN_ID||Date.now()}-${commit.sha.slice(0,7)}\n`);
console.log(JSON.stringify({commit:commit.sha,build,nightlyStatus:evidence.nightlyError?'Unable to check':'Checked'},null,2));
