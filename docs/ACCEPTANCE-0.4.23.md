# SimLabs 0.4.23 consumable acceptance

Step 15 audits the installed Midnight catalog against SimulationCraft 1210-01 commit 710c2408bfd3ae4df71b8cd55cdf01f63fd6c926. The engine uses Live 12.1.5.70575 and PTR 12.1.7.70493. The audit checks the SHA-256 of the bundled executable before running. [SimulationCraft source](https://github.com/simulationcraft/simc/tree/710c2408bfd3ae4df71b8cd55cdf01f63fd6c926)

| Category | Tokens checked per mode | Native success in each mode |
| --- | ---: | ---: |
| Food | 89 | 42 |
| Flasks | 16 | 16 |
| Combat potions | 21 | 21 |
| Augment runes | 2 | 2 |
| Weapon enhancements | 31 | 31 |
| Total | 159 | 112 |

The 31 weapon entries include main-hand and same-enhancement dual-wield choices, conditional defaults and Disabled. The audit uses representative native profiles for weapon and class context. All 18 bundled default profile configurations initialize and run in both modes. Compatibility covers these engine builds and fixtures. Item availability in game and the DPS value of an enhancement depend on game data, equipment and specialization.

Quick Sim and Top Gear filter by the selected mode and matching engine revision. Show all exposes unavailable entries and their reason. Preflight blocks known unsupported tokens in imports and comparison pools before a job is queued. Old food aliases normalize without changing the original import. Conditional native weapon options remain usable in imports. Unknown weapon enhancements warn that the engine may skip the option. Recommendations prioritize recent recorded baseline food usage and bundled defaults.

Top Gear compares food, flask, potion, rune and weapon enhancements together. The native mixed test covers a different enhancement per hand and verifies that alias spellings do not add duplicate comparisons. The Windows desktop acceptance checks PTR Quick Sim, disabled unsupported food, and mixed Top Gear equipment enhancements. The packaged artwork audit covers all 870 identified consumable item IDs and 20,813 total bundled images. Item identities and ranks use the pinned ItemSparse, Item and CraftingQuality data.

Repeat the native audit with `node scripts/audit-food-support.mjs`. The bundled audit results are in `resources/data/consumable-support.json`. Production release evidence and checksums are in the release folder. The Windows installer is unsigned. Portable acceptance exercises offline native Quick Sim, Top Gear, Advanced and HTML reports.

Step 16 covers precision controls. The authenticated Armory check and production updates remain open.
