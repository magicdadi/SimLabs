export function captureProvenance(engine,dataset,mode='live',hashes={}){
 return {recordedAt:Date.now(),mode,engine:{version:engine.version||null,commit:engine.commit||null,patch:engine.patch||null,gameVersion:engine.gameVersion||null,bundled:engine.bundled??null},dataset:{version:dataset.version||null,patch:dataset.patch||null,build:dataset.build||null,season:dataset.season||null,extractedAt:dataset.extractedAt||null,source:dataset.source||null,notice:dataset.notice||null,verified:dataset.verified===true,engineCommit:dataset.engineCommit||null,requiredEnginePatch:dataset.requiredEnginePatch||null},hashes};
}
export function provenanceWarnings(engine={},dataset={},mode='live'){
 const warnings=[];
 if(dataset.requiredEnginePatch&&engine.patch&&dataset.requiredEnginePatch!==engine.patch)warnings.push(`Loot data requires engine patch ${dataset.requiredEnginePatch}; the selected engine reports ${engine.patch}. Item availability and effects may differ.`);
 else if(dataset.engineCommit&&engine.commit&&dataset.engineCommit!==engine.commit)warnings.push('Engine and loot catalog come from different builds. Verify item and effect compatibility.');
 if(mode==='ptr')warnings.push('PTR simulations use test-realm engine tables. The loot catalog still describes its recorded snapshot.');
 return warnings;
}
