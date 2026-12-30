import aliases from './consumable-aliases.mjs';

// Match the bundled native util::tokenize: spaces become underscores;
// punctuation such as hyphens is removed, not replaced with underscores.
export function consumableToken(name,rank=0){
  return String(name).replace(/^[_+]+(?=[^_+])/,'').replace(/[^\x00-\x7f]/g,'').toLowerCase().replace(/ /g,'_').replace(/[^a-z0-9_+.%]/g,'')+(rank?'_'+rank:'');
}
export function normalizeConsumableValue(value){
  if(typeof value!=='string')return value;
  const token=value.trim();
  return Object.hasOwn(aliases,token)?aliases[token]:token;
}

export function consumableUnavailable(item,ptr,engineCommit,catalogCommit){
  return (!engineCommit||engineCommit===catalogCommit) && item?.engineSupport?.[ptr?'ptr':'live']===false;
}
export function normalizeConsumableDirectives(input){
  return String(input).replace(/^(\s*(?:profileset\."[^"\r\n]+"\+?=)?(?:food|flask|potion|augmentation|temporary_enchant)\s*=\s*)([^\r\n]*)/gm,(_,prefix,value)=>prefix+normalizeConsumableValue(value));
}
