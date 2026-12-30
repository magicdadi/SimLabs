# SimLabs 0.4.62 acceptance

## PvP reward sources

Droptimizer adds 289 Conquest, 64 Bloody Token and 106 Honor equipment entries before character filtering. The pools come from the matching vendor and scaling bonus trees in the pinned 12.1.5.70575 client data. Conquest starts at 292 PvE and caps at 308. Bloody Tokens start at 279 PvE and cap at 295. Honor is fixed at 263 PvE. Tertiary bonuses, purchases, rating and currency balances are outside the comparison.

| Source | PvE baseline | PvE cap | PvP scaling |
| --- | ---: | ---: | ---: |
| Conquest | 292 | 308 | 344 |
| Bloody Tokens | 279 | 295 | 331 |
| Honor | 263 | 263 | 331 |

The PvP Profession Items source uses the 63 pinned Thalassian Competitor recipes, with Heraldry, crafting quality and selectable secondary stats. At quality 5 the Combatant, Aspirant and Gladiator choices use PvE item levels 243, 263 and 292 and show PvP scaling of 318, 331 and 344. Simulations use PvE levels. PvP scaling is reference information. [Pinned item bonus-tree nodes](https://wago.tools/db2/ItemBonusTreeNode/csv?build=12.1.5.70575) · [Blizzard Armory Honor example](https://worldofwarcraft.blizzard.com/en-us/worldsoul/us/armory/character/darkspear/taekook/)

## Verification

The native fixture compares a Conquest trinket, a Bloody Token cape, Honor bracers and all three Heraldry versions of a crafted chest. It checks the same count in the preview worker and the completed run and reads item levels back from SimulationCraft. The desktop check exercises all four source tiles and their item tooltips. The portable launch and installer payload checks are recorded in `release/verification-0.4.62.json`. The Windows installer is unsigned.
