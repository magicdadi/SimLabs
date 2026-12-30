// These entries have different IDs in the bundled live and PTR trait tables.
// Their rune names and spell identities match in both tables. Keep imported
// text intact and use the native engine's symbolic talent lookup at execution.
const runes=[
  {live:136814,ptr:141201,token:'rune_of_overload'},
  {live:136824,ptr:141200,token:'rune_of_residual_energy'},
  {live:136826,ptr:141199,token:'rune_of_echoes'},
];
const aliases=new Map(runes.flatMap(r=>[[String(r.live),r],[String(r.ptr),r],[r.token,r]]));
const rewrite=(value,resolve)=>String(value).replace(/(^|\/)(\s*)([^/:\s]+)(?=\s*(?::|\/|$))/g,(match,separator,space,id)=>aliases.has(id)?separator+space+resolve(aliases.get(id)):match);

export function canonicalFolioTalents(value){return rewrite(value,r=>String(r.live));}

export function normalizeFolioDirectives(input){
  return String(input).replace(/^(\s*(?:profileset\."[^"\r\n]+"\+?=)?omnium_talents\+?\s*=\s*)([^\r\n]*)/gm,(_,prefix,value)=>prefix+rewrite(value,r=>r.token));
}

// Spell identities from the Live expansion trait table, keyed by the
// canonical export entry so older Omnium codes use the same artwork.
const runeSpells={136825:1279596,136822:1279599,136819:1279603,136816:1279604,
 136823:1279605,136817:1287555,136815:1279609,136821:1279610,136818:1279612,
 136820:1279613,136814:1279614,136824:1279615,136826:1279616};
export const folioSpell=entry=>runeSpells[canonicalFolioTalents(entry)];
