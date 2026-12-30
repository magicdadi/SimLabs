# Raidbots workflow review — SimLabs 0.4.13

Reviewed 2026-10-30 using the public Raidbots landing page and support documentation, the earlier public interface inspection recorded in RAIDBOTS-PARITY-AUDIT.md, and the actual SimLabs implementation. The public Top Gear and Droptimizer pages returned no readable content to the web reader during this review; authenticated account workflows and newly generated Raidbots reports were not independently tested. This is a gap review, not a parity certification.

| Area | SimLabs today | Remaining differences / priority |
| --- | --- | --- |
| Character input | Local addon import, saved characters, cached portraits | No Armory-to-profile import; bags and vault require the addon. High usability priority. |
| Quick Sim | Local native DPS, encounter controls, consumables, detail reports, casual/nerd views | Some specialized encounter/buff presets and Raidbots' exact controls differ. No cloud queue or account sync. |
| Top Gear | Gear, talents, item search, crafted alternatives, gems, enchants, selected consumables, Folio, Ruby Whelp and Crucible; real local comparisons | Spark/Venomstone crafting budgets, some reference recommendations and some specialist presets are missing. Current snapshot item data may be incomplete. There is no total combination hard cap; hardware and memory still limit very large runs. |
| Droptimizer | Raid, bonus roll, Mythic+ and curated delve pools; loadouts, exclusions, applicable gear, per-item level caps; icon/tooltips and measured source summaries | Prey, normal-dungeon, catalyst, profession and PvP source tiles remain unavailable; loot pool completeness and track data are not fully verified. No probability, expected-value, priority or buy/gamble calculations. Never interpret simulated-item counts as drop chances. |
| Great Vault | Vault loot available through imported addon data and source reward options | No combined Great Vault/bonus-roll workflow with the optimized-gear baseline described by Raidbots. |
| Advanced | Native raw scripts and APL editor | No complete form-to-Advanced conversion or separate expert injection points; existing scripts remain verbatim. |
| Results | Offline native reports, item hover, icons, DPS deltas, uncertainty, equipment and consumables, source summaries | No public shareable report links, cross-device sync, or full Raidbots report presentation parity. Source summary reflects best measured slot, not probability. |
| Precision and runtime | Local machine, estimate, explicit screening, no subscription combination limit | Screening is not Raidbots Smart Sim; local throughput depends on hardware and results can still exceed memory or time capacity. No cloud parallel workers. |
| Updates | Verified update machinery and manual builds | Automatic publication/configuration has been explicitly deferred by the owner. |

## Work completed in 0.4.13

Droptimizer results now surface source summaries before the rankings, show the best measured item with an icon and hover, and count distinct items measured above the equipped baseline. Both slots for one ring or trinket count once, using the better measured result. The summary calls out inconclusive results, reports negative best results accurately, and explicitly says that counts do not imply probabilities. Clicking a source filters to that exact source and boss; rankings can be searched by item name, ID or slot and the filter can be cleared. Grouping and filtering are memoized to reduce repeated work on large reports.

## Reference material

- https://www.raidbots.com/
- https://support.raidbots.com/article/59-droptimizer-how-does-it-work
- https://support.raidbots.com/article/73-great-vault-and-optimized-current-gear
- https://support.raidbots.com/article/65-detailed-stats-in-quick-sim
- https://support.raidbots.com/article/66-beware-of-stat-weights
- https://support.raidbots.com/article/63-swift-sim
