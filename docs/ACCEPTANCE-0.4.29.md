# SimLabs 0.4.29 acceptance

Top Gear imports the crests, Spark of Tides and Ascendant Venomstone entries emitted by the SimulationCraft addon. **Use exported balances** restores the values present in the export. Loading a different profile clears manual budget overrides for the previous profile.

The planner prices each upgrade rank from the bundled cost table. For the pinned Season 2 catalog, all 25 paid ranks across Adventurer, Veteran, Champion, Hero and Myth cost 20 matching crests before discounts. An exported character watermark can make a rank free. The account watermark is retained separately and is used only for a cost-table rule marked account-wide. The exported achievement applies the existing half-price discount when the rank still costs crests.

The native engine independently resolved the five rank-six bonus IDs to 282, 295, 308, 321 and 334. Tests cover a mixed paid and free ladder, paired rings, the distinction between character and account watermarks, and six real Top Gear comparisons for a bag item selected in an empty slot. Max All and the planner now read the same gear selection.

Sources include the [SimulationCraft addon export](https://github.com/simulationcraft/simc-addon/blob/master/core.lua), the addon's [currency and achievement IDs](https://github.com/simulationcraft/simc-addon/blob/master/extras.lua), and [Blizzard's generated item-upgrade API documentation](https://github.com/Gethe/wow-ui-source/blob/live/Interface/AddOns/Blizzard_APIDocumentationGenerated/ItemUpgradeDocumentation.lua). Exact supported rank metadata is bundled in `resources/data/customization.json`.

Weapon-specific watermark behavior still needs wider in-game verification. Catalyst support remains scoped to the verified Live sources and effects. See the [roadmap](SIMLABS-IMPROVEMENT-ROADMAP.md) and [0.4.28 acceptance](ACCEPTANCE-0.4.28.md).
