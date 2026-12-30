// Tokens come from the pinned SimC temporary enchant tables.
// Item IDs are from the matching ItemSparse snapshot, in rank order.
const weaponItems = [
  ['refulgent_whetstone', 'Refulgent Whetstone', 237370, 237371],
  ['refulgent_weightstone', 'Refulgent Weightstone', 237367, 237369],
  ['refulgent_razorstone', 'Refulgent Razorstone', 237372, 237373],
  ['thalassian_phoenix_oil', 'Thalassian Phoenix Oil', 243733, 243734],
  ['oil_of_dawn', 'Oil of Dawn', 243735, 243736],
  ['smugglers_enchanted_edge', "Smuggler's Enchanted Edge", 243737, 243738],
  ['laced_zoomshots', 'Laced Zoomshots', 257749, 257750],
  ['weighted_boomshots', 'Weighted Boomshots', 257751, 257752],
];

export const seasonalConsumables = [
  {kind:'augmentation', token:'void_touched', name:'Void-Touched Augment Rune', id:259085, rank:0, expansion:11},
  ...weaponItems.flatMap(([token, name, ...ids]) => ids.flatMap((id, index) => {
    const rank = index + 1;
    const value = token + '_' + rank;
    const base = {kind:'temporary_enchant', id, rank, expansion:11};
    const main = {...base, name:name + ' (Main hand)', token:'main_hand:' + value};
    if (token.endsWith('shots')) return [main];
    return [main, {...base, name:name + ' (Both hands)', token:main.token + '/off_hand:' + value}];
  })),
];

export function mergeSeasonalConsumables(items) {
  const newTokens=new Set(seasonalConsumables.map(item=>item.kind+':'+item.token));
  return [...items.filter(item=>!newTokens.has(item.kind+':'+item.token)),...seasonalConsumables];
}
