# SimLabs 0.4.27 acceptance

Top Gear reads the current-season charge balance from the `catalyst_currencies` field in a SimulationCraft addon export. The specified currency is Venomblight Manaflux (3465) in pinned Live build 12.1.5.70575. Its maximum balance is eight. Other seasons' currency IDs are ignored. An explicit choice overrides the import until the player restores it or loads a different profile. The previously bundled currency artwork is available offline.

The game table input and SHA-256 are recorded in `resources/data/season.json`. The parser follows the addon's slash-separated currency-ID and quantity pairs. [Game CurrencyTypes table](https://wago.tools/db2/CurrencyTypes?build=12.1.5.70575) · [SimulationCraft addon export](https://github.com/simulationcraft/simc-addon/blob/master/core.lua)

Backend coverage includes zero and maximum balances, a missing current-season entry, a malformed balance above the cap, a converted tier candidate, and an explicit zero-charge override. Desktop coverage checks the current-season artwork, use of the exported balance, the manual override, and restoration of the imported balance before running native Top Gear.

Native research independently verified that a Cuirass of the Jade Warlord at item level 334 can retain the original Reckless Spirit Breastplate's 143 Haste and 58 Mastery through the native `redirected_base_stats` option. The general Top Gear conversion flow has yet to apply that option with verified eligibility, retained cantrips, and track rules. [Blizzard's Season 2 conversion rules](https://worldofwarcraft.blizzard.com/en-us/news/24293281) · [SimulationCraft item data implementation](https://github.com/simulationcraft/simc/blob/710c2408bfd3ae4df71b8cd55cdf01f63fd6c926/engine/dbc/sc_item_data.cpp)

See [0.4.26 acceptance](ACCEPTANCE-0.4.26.md) for the preceding crafting and materials changes. The versioned release verification records the packaged and portable checks.
