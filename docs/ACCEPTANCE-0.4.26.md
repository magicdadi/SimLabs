# SimLabs 0.4.26 acceptance

## Crafted item levels

Top Gear Item Search offers recipe tiers for 235 equipment IDs from the pinned Live catalog (12.1.5.70575). The recipe generator cross-checks the equipped items supported by SimulationCraft against the crafting data, item bonus tree 5274, and quality group 591. Source input hashes are recorded in `resources/data/customization.json` under `recipePresets.sources`. Manual item levels remain available. PTR remains on manual levels.

Spellbreaker's Bracers (237834) resolved these levels in the bundled SimulationCraft 1210-01 engine using recipe and quality bonus IDs, with no explicit item level override.

| Tier | Quality 1 | Quality 2 | Quality 3 | Quality 4 | Quality 5 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tidal | 292 | 295 | 298 | 301 | 305 |
| Hero | 305 | 308 | 311 | 314 | 318 |
| Myth | 318 | 321 | 324 | 327 | 331 |

Sources include [CraftingData](https://wago.tools/db2/CraftingData?build=12.1.5.70575), [ItemBonusTreeNode](https://wago.tools/db2/ItemBonusTreeNode?build=12.1.5.70575), [ItemBonusListGroupEntry](https://wago.tools/db2/ItemBonusListGroupEntry?build=12.1.5.70575), and [SimulationCraft equipment input](https://github.com/simulationcraft/simc/wiki/Equipment).

## Craft budgets and embellishments

Enter your new item's Spark of Tides, Hero Mistcrest, Myth Mistcrest and Ascendant Venomstone costs in Item Search. With craft budgeting enabled, each combination must fit the available balances. Hero and Myth crests also pay for selected gear upgrades. Existing gear carries no new crafting charge. Expanded Gear Rankings rows show the material cost for each combination that includes a new craft. Craft costs are entered manually. Automatic per-recipe costs, recraft costs, and comprehensive optional-effect eligibility remain open.

The planner enforces the two-item limit for ordinary embellishments and the one-item limit for outdoor embellishments separately. The limits come from [ItemLimitCategory](https://wago.tools/db2/ItemLimitCategory?build=12.1.5.70575) and its category references in the pinned bonus data. Native regression tests cover shared crest spending, constrained Spark and Venomstone budgets, and separate embellishment caps. The desktop workflow exercises item and material artwork, level preview, and immediate changes to the count as the available Sparks change.

## Delivery scope

The versioned release verification lists the exact backend, packaged desktop and portable checks. See [0.4.25 acceptance](ACCEPTANCE-0.4.25.md) for the baseline and [the roadmap](SIMLABS-IMPROVEMENT-ROADMAP.md) for remaining work.
