import {randomUUID} from 'node:crypto';
import {parseProfile,validateProfile} from './profile.mjs';

export function validateCharacterImport(text,metadata={}){
  try{
    if(typeof text!=='string'||!text.trim())throw Error('Paste the complete /simc export, or import a .simc file.');
    if(/^\s*https?:\/\//i.test(text))throw Error('This is a web link. Paste the complete in-game /simc export instead.');
    if(/^\s*[\[{]/.test(text))throw Error('This looks like JSON. Import the addon’s text export rather than a simulation report.');
    validateProfile(text,'topgear');
    const character=parseProfile(text,metadata);if(!character.class||!character.name)throw Error('The character name is missing from the player declaration.');
    const equipped=Object.values(character.equipped).filter(line=>line.slice(line.indexOf('=')+1).trim()).length;
    const bags=character.items.filter(i=>i.section==='Bags').length,vault=character.items.filter(i=>i.section==='Vault').length;
    const warnings=[...character.warnings];
    if(/^#\s*SIMLABS ARMORY SNAPSHOT\b/im.test(text))warnings.push('Armory snapshot: equipped gear and class talents only. Bags, Vault and expansion-power choices may be missing. Review these settings or use the addon export.');
    if(!character.spec)warnings.push('No specialization was found. Copy a fresh /simc export with your intended specialization active.');
    if(!character.talents)warnings.push('No current talent string was found. The engine may use its defaults; export again to simulate your own talents.');
    if(!equipped)warnings.push('No equipped items were found. Copy the whole export, including the equipment lines.');
    if(!bags&&!vault)warnings.push('No bag or vault alternatives were detected. Quick Sim can still run; Top Gear needs alternatives. Use /simc without nobags and include any available weekly rewards.');
    const example=/^#\s*EXAMPLE FIXTURE\b/im.test(text);
    return{valid:true,character,summary:{equipped,bags,vault,loadouts:character.loadouts.length},warnings:[...new Set(warnings)],example};
  }catch(error){return{valid:false,error:error.message};}
}

// Separate specializations and realms remain separate library entries. A fresh
// export for the same identity replaces its local snapshot rather than adding a
// second indistinguishable character. Raw imported bytes remain unchanged.
export function characterIdentity(c){
  const normalized=value=>String(value||'').normalize('NFKC').trim().toLowerCase().replace(/[’']/g,'').replace(/[\s_]+/g,'-');
  return JSON.stringify([c.name,c.class,c.spec,c.realm,c.region].map(normalized));
}
export function saveImportedCharacter(characters,{text,id},metadata={},now=Date.now()){
  const checked=validateCharacterImport(text,metadata);if(!checked.valid)throw Error(checked.error);
  const previous=(id&&characters.find(c=>c.id===id))||characters.find(c=>characterIdentity(c)===characterIdentity(checked.character));
  const character={...checked.character,id:previous?.id||randomUUID(),text,savedAt:now,example:checked.example};
  return {character,characters:[character,...characters.filter(c=>c.id!==character.id)]};
}
