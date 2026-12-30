export function itemSignature(line='') {
  const value=String(line).slice(String(line).indexOf('=')+1).trim(),parts=value.split(',');
  const slug=parts[0].includes('=')?'':parts.shift();
  return parts.filter(Boolean).sort().join(',')||slug||'';
}
// Rebase the visual differences only. DPS and uncertainty retain their measured batch baseline.
export function compareSetup(setup, reference) {
  if (!setup || !reference) return setup;
  const previous = new Map(reference.items.map(item => [item.slot, item]));
  const changedSlots = [];
  const items = setup.items.map(item => {
    const original = previous.get(item.slot);
    previous.delete(item.slot);
    const changed = !original || itemSignature(original.line) !== itemSignature(item.line);
    if (changed) changedSlots.push(item.slot);
    return {...item, changed, original: changed ? original : null};
  });
  changedSlots.push(...previous.keys());
  const consumables = setup.consumables.map(item => {
    const original = reference.consumables.find(entry => entry.kind === item.kind);
    return {...item, changed: item.token !== original?.token, originalToken: original?.token, originalName: original?.name};
  });
  return {...setup, items, changedSlots, consumables};
}
