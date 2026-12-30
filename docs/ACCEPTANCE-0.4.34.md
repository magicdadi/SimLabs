# SimLabs 0.4.34 acceptance

The five remaining seasonal enchant scrolls have exact Rank 2 verification. Their Rank 1 counterparts use the same proof. Each link follows the item to its use spell, matches a direct permanent-enchant spell effect to SimulationCraft’s enchant ID, and checks the item’s crafting quality tier. The ten IDs and source hashes are stored in `resources/data/customization.json` under `enchantScrollVerification`.

| Enchant | Rank 1 scroll ID | Rank 2 scroll ID |
| --- | ---: | ---: |
| Arcanoweave Spellthread | 240154 | 240155 |
| Sunfire Silk Spellthread | 240094 | 240133 |
| Blood Knight’s Armor Kit | 244642 | 244643 |
| Forest Hunter’s Armor Kit | 244640 | 244641 |
| Thalassian Scout Armor Kit | 244644 | 244645 |

All ten enchants ran as native Top Gear alternatives. The desktop check verifies the Blood Knight’s Armor Kit scroll icon and Rank 2 text in the offline item tooltip and the verified rank in the enchant picker. The 33 entries in the current seasonal picker now carry exact scroll rank mappings in the bundle. Wider historical enchant and character-specific restrictions remain in the [roadmap](SIMLABS-IMPROVEMENT-ROADMAP.md).

The [pinned SpellEffect table](https://wago.tools/db2/SpellEffect?build=12.1.5.70575), [ItemEffect links](https://wago.tools/db2/ItemXItemEffect?build=12.1.5.70575) and [crafting quality table](https://wago.tools/db2/CraftingQuality?build=12.1.5.70575) can be checked together with [SimulationCraft’s permanent enchant data](https://github.com/simulationcraft/simc/blob/710c2408bfd3ae4df71b8cd55cdf01f63fd6c926/engine/dbc/generated/permanent_enchant.inc).
