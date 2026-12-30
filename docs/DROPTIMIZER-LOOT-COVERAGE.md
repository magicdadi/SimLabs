# Droptimizer loot coverage

This is coverage of selectable rows in the installed Midnight Season 2 snapshot, game build 12.1.5.70575. Counts are before character eligibility and are grouped by encounter. They count a pool entry for each encounter that lists the item, including duplicated item IDs across encounters.

| Source | Encounters | Entries |
| --- | ---: | ---: |
| The Venomous Abyss | 8 | 210 |
| The Tidebound Grotto | 1 | 12 |
| The Unbinding of Kith’ix | 1 | 10 |
| Altar of Fangs | 3 | 24 |
| Den of Nalorakk | 3 | 23 |
| Kings’ Rest | 4 | 34 |
| Murder Row | 4 | 26 |
| Ruby Life Pools | 3 | 20 |
| Temple of Sethraliss | 4 | 34 |
| The Blinding Vale | 4 | 26 |
| Voidscar Arena | 3 | 22 |

Raid counts use Mythic direct drops. Dungeon counts use the Mythic+ direct pool at +10. The inventory joins the client JournalEncounterItem and JournalEncounter tables to the pinned SimulationCraft equipment metadata. The snapshot records input hashes in `resources/data/provenance.json`. [Blizzard’s Season 2 rotation and lair announcement](https://worldofwarcraft.blizzard.com/en-us/news/24294369/) · [Blizzard’s Kith’ix announcement](https://worldofwarcraft.blizzard.com/en-us/news/24307306/midnights-12-1-5-content-update-arrives-october-13)

The Season 2 Mythic+ and bonus-roll selectors enforce the published rotation even when a dataset contains older instances. Cosmetics such as Hex Lord’s Visage remain outside the simulation pool. Explicit previous-raid searches remain available. Native integration checks cover selected raid drops, and the reward tests cover level caps and forging.

The Venomous Abyss count includes 65 class-specific tier pieces redeemed from 20 direct-drop tokens. The catalog resolves each token to the right class set piece at the direct reward level for the selected difficulty. The generator at `scripts/build-raid-tier-tokens.mjs` records the client and SimulationCraft source hashes in the snapshot provenance.

The raid count also includes 65 independent class-piece choices from Ula’tek’s Slumbering Coil Curio. Kirana’s exchange keeps the original slot token’s level for the selected difficulty. On Mythic, hands and shoulders start at 321 and head, chest and legs start at 324. All five use the ordinary Myth upgrade track through 334. [Blizzard’s exchange announcement](https://worldofwarcraft.blizzard.com/en-gb/news/24293281)

The Venomous Abyss raid Vault offers five class-set armor slots per class. Boss bonus rolls use the eligible class token for that encounter. Raid Finder, Normal, Heroic, and Mythic use item levels 292, 305, 318, and 334 respectively. Ula’tek’s Curio is included in the direct-drop selector. The source snapshot records the fixed-slot token bonus contexts and the in-game addon check for Curio availability. [Blizzard’s raid reward rules](https://worldofwarcraft.blizzard.com/en-gb/news/24293281) · [SpecLoot’s Curio check](https://www.curseforge.com/wow/addons/specloot/files/8950332/additional-files)

Droptimizer uses the client’s explicit loot-specialization overrides for 82 journal items across all installed sources. Items without a recorded override use the existing class, stat, and slot rules. Include Off-Spec Items skips the loot-specialization override while retaining those equipment checks. The provenance records the source file hashes and any spec IDs absent from the bundled engine’s player specialization list. [Pinned ItemSpecOverride client table](https://wago.tools/db2/ItemSpecOverride/csv?build=12.1.5.70575)

To regenerate the overrides after rebuilding the raid token data, save that CSV as `upstream/wago/ItemSpecOverride-12.1.5.70575.csv` and run `node scripts/build-loot-specializations.mjs`.

The Dungeon and World Vault pools each include the 65 current class-set pieces once. The Dungeon row uses the selected keystone level. The World row uses the selected Delve tier and includes the curated Delve equipment pool. Class-set pieces are attributed to the Vault in the picker and report. A +10 Dungeon Vault reward starts at 318 on the Myth track. A Tier 8–11 World Vault reward starts at 305 on the Hero track. The bundled pools are verified from item bonus-tree contexts 35 and 108. Run `node scripts/build-vault-tier-pools.mjs` after regenerating tier tokens and specialization overrides to rebuild these pools. [Pinned item bonus-tree nodes](https://wago.tools/db2/ItemBonusTreeNode/csv?build=12.1.5.70575)

The Prey selector covers 59 equippable Preyhunter items from pinned bonus tree 6060. Normal, Hard and Nightmare hunt chests start at 266, 279 and 292 respectively. The Hero Chest and its matching bonus-roll cache start at 305. Prey can also set the World Vault reward level at 279, 292 or 305. [Pinned game item names and tooltips](https://wago.tools/db2/ItemSparse/csv?build=12.1.5.70575)

Ritual Sites lets you compare the 160-item Void-Touched equipment family from pinned bonus tree 5886 as Field Accolade vendor caches on the Adventurer and Veteran tracks. The World Vault choice uses the same tier 1–6 levels as Delves. The modeled World pool combines curated Delve gear, the Preyhunter equipment family and class tier pieces. [Blizzard’s Ritual Site reward rules](https://worldofwarcraft.blizzard.com/en-gb/news/24293281)

Run `node scripts/build-outdoor-loot.mjs` after the other loot generators to refresh these two equipment families. Their members come from the client trees, so exact server-side cache membership, encounter exceptions, and complete item-level verification remain open.

A specific raid’s direct loot and bonus-roll views support selecting one encounter. That boss selection applies to the item picker, setup count and simulation. Dungeon bonus rolls use the whole dungeon.

Normal Dungeons covers all nine Midnight instances found in the pinned Map and MapDifficulty tables. Normal gear is modeled for level 90 at item level 259 with no upgrade track. Heroic covers the eight seasonal dungeons and uses item level 276 on the Adventurer track, capped at 282. Save the pinned world-state table as `upstream/wago/WorldStateExpression-12.1.5.70575.csv`, run `node scripts/build-standard-dungeons.mjs`, then run `node scripts/build-loot-specializations.mjs` to regenerate the rows and their specialization filters. [Pinned MapDifficulty table](https://wago.tools/db2/MapDifficulty/csv?build=12.1.5.70575) · [Pinned WorldStateExpression table](https://wago.tools/db2/WorldStateExpression/csv?build=12.1.5.70575)

Heroic Great Vault uses Veteran 4/6 (289), capped at 295. SimLabs models the weekly pool from 213 pinned Heroic dungeon items and the 65 Dungeon Vault class-set pieces. The entire seasonal pool is available for comparison after a single dungeon was selected for direct drops. Actual weekly offers vary. [Blizzard’s Season 2 rotation](https://worldofwarcraft.blizzard.com/en-us/news/24294369/) · [Season 2 dungeon reward table](https://warcraft.wiki.gg/wiki/Midnight_Season_2#Dungeons)

Opposite journal conditions 52104 and 52105 distinguish seasonal entries and legacy alternatives. SimLabs takes entries under 52104 at difficulties supported by the instance and the row, including Sinseared Repeater, Perennial Frostbound Charm, and Stormbound Emblem of Dazar. It excludes 14 legacy armor entries only where the same encounter lists a same-name seasonal replacement. Fangproof Gauntlets also have an unguarded journal entry and retain their previous coverage. Exact server-side availability across all difficulties is still unverified. [Pinned journal items](https://wago.tools/db2/JournalEncounterItem/csv?build=12.1.5.70575) · [Blizzard Armory example with a 276 Stormbound Emblem](https://worldofwarcraft.blizzard.com/en-us/worldsoul/us/armory/character/frostmane/keruen/)
