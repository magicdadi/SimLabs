# SimLabs implementation contract

Electron main / isolated preload / React TypeScript renderer. No HTTP server at runtime. Backend ES modules (`.mjs`), renderer `.tsx`. Runtime resource root contains `engine/manifest.json`, `engine/simc.exe` (or simc), `data/loot.json`, `examples/warrior.simc`, `licenses/`.

Renderer bridge: `window.simlabs.invoke(action, payload?) -> Promise<any>`; `window.simlabs.subscribe(callback) -> unsubscribe`. Every event tells the renderer to reload `bootstrap`. Errors reject with human-readable messages. No renderer Node access.

Actions:
- `bootstrap` -> `{appVersion, repositoryUrl, cpuCount, settings, engine, dataset, characters, jobs, updates}`.
- `parseProfile` `{text}` -> parsed character (core shape).
- `importFile` -> `{text,path}` or null; `saveScript` `{text,name}` -> path or null.
- `example` -> text.
- `saveCharacter` `{text,id?}` -> character; `deleteCharacter` `{id}`.
- `preview` run request -> `{count,warnings,...}`.
- `run` run request -> job. `cancel` `{id}`.
- `job` `{id}` -> complete saved job. `artifact` `{id,kind}` -> raw text, kinds input/json/log.
- `renameJob` `{id,name}`; `deleteJob` `{id}`; `rerun` `{id}` -> job.
- `export` `{id,kind}` -> save dialog, kinds input/json/csv/html/winner/all. `openReport` `{id}`.
- `settings` partial settings -> saved settings; `health` -> engine health check/test outcome.
- `loot` `{query?,source?,slot?}` -> dataset with items.
- `updates.check`; `updates.install` `{component:'all'|'engine'|'data'|'app'}`; `updates.rollback`.
- `external` `{url}` for HTTPS URLs only. `openDataFolder`.

Settings defaults: `{threads, maxJobs:1, timeoutMinutes:120, batchSize:100, autoCheck:true, checkHours:24, channel:'recommended', autoDownload:false, autoInstall:false, notifyPatches:true, keepEngines:2}`.

Run request: `{type:'quick'|'advanced'|'topgear'|'droptimizer'|'compare'|'statweights', name?, profile:string, options:{fightStyle:'Patchwerk',fightLength:300,numEnemies:1,iterations:1000,targetError:0.2,varyCombatLength:0.2,threads,seed:12345,buffs:{bloodlust:true,...},consumables:{flask:true,...},ptr:false,extraOptions?:string}, selection?:{[slot]:string[]}, talents?:string[], setups?:{name:string,overrides:string}[], drops?:object[], strategy?:{screen:boolean,screenIterations:100,finalists:10}}`.

Core module API at `src/core/service.mjs`: export `SimulationService`. Constructor `{dataDir,resourcesDir,getEngine,getSettings,onChange}`. getEngine returns `{path,version,commit,...}`. Methods `parseProfile(text)`, `preview(request)`, `submit(request)` (job), `cancel(id)`, `listJobs()`, `getJob(id)`, `artifact(id,kind)`, `rename(id,name)`, `remove(id)`, `shutdown()`. Async methods supported. Core handles persistent runs, isolated folders, results, cancellation, batching, comparison validation. `getJob` includes request for rerun, `artifacts` paths, result, input, log, errors.

Parsed character shape `{name,class,spec,race,level,talents,loadouts:[{name,value}],equipped:{[slot]:string},items:[{key,name,id,ilvl,slot,line,section,invType?,uniqueEquipped?,quality?,...}],warnings:[]}`. Items includes equipped, bags and vault. Slot keys canonical SimC. Selection values are item `key`s, includes equipped if selected. Result shape `{dps,error,min,max,distribution,abilities:[{name,dps,damage,executes,share}],buffs:[{name,uptime}],stats,resources,actions,scaleFactors,comparisons:[{name,dps,error,delta,deltaPct,overrides, ...}],...}`. Missing numerical fields null, never fabricated.

Job shape `{id,name,type,character,status:'queued'|'preparing'|'running'|'processing'|'completed'|'failed'|'cancelled',createdAt,startedAt,finishedAt,progress:{percent?,phase?,...},error?,result?,engine,request,...}`.

Updater API `src/updater/manager.mjs`: export `UpdateManager`, constructor `{dataDir,resourcesDir,appVersion,getSettings,onChange,isBusy}`. Methods `status()`, `check()`, `install(component)`, `rollback()`, `getEngine()` (active or bundled manifest + absolute path), `getDataPath()` (active or bundled loot.json), `start()`, `stop()`. Main writes settings and calls start to reconfigure scheduler. App update may return `{installerPath}` for main to launch with explicit user Update action. Trusted signing configuration at `resources/update-config.json`; no invented repo URL or trust key. Unconfigured release service must display clear unavailable status; authentic official upstream discovery remains real.

Data `loot.json`: `{schemaVersion:1,version,patch,build,season,extractedAt,source,verified:false,notice,items:[{id,name,slot,line,ilvl,quality,source,boss,difficulty,invType,uniqueEquipped,...}]}`. Root will populate useful upstream-derived offline snapshot. Source provenance retained. Do not claim season completeness.

Item tools: `customization` returns native gem/enchant/consumable/set metadata; `itemIcon` returns a bundled data URI; `itemVariant` validates a modification against its physical source; `inspectGear` resolves exact gear values with a bounded native engine pass. Top Gear requests accept `itemVariants`, `consumableChoices`, raw `consumableVariants`, and `mode`. Casual searches above 100 alternatives automatically screen before final refinement.

0.2.0 adds `itemTooltip` and `portrait` cached artwork actions, independent Top Gear enhancement groups (`gemChoices`, `enchantChoices`, `folioChoices`, `whelpChoices`, `crucibleChoices`) and backend-resolved Droptimizer `dropConfig`. Public metadata access is controlled by `settings.onlineArtwork`; no full character export is transmitted.
