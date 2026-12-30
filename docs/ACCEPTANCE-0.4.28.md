# SimLabs 0.4.28 acceptance

In Top Gear, open **Copy and modify item** on a supported Season 2 item and choose **Catalyst** under **Tier conversion / set piece**. The preview shows the resulting class tier piece and its source item level. A converted alternative spends one available charge. Its native input redirects the base stat allocation to the source and keeps the source bonus IDs, gems and enchant. Crest upgrades and selected enhancement alternatives retain this input.

The generator cross-checks 65 current tier targets across 13 classes with the pinned SimulationCraft data. It classifies 167 source equipment IDs from the bundled seasonal loot tables. The source item must also have a recognized Season 2 upgrade track or the verified elevated encounter bonuses. Crafted gear, older tracks, PTR, items with native base effects, and unknown or unverified effect bonuses are outside the conversion path. Item set swaps remain available for hypothetical comparisons.

Native acceptance compared Reckless Spirit Breastplate with its tier counterpart at 331, then verified that the converted chest retains its stat redirect when upgraded to 334 and when comparing an enchant. Chausses of Unbound Rancor retain their level 344 and Venomcursed Critical Strike bonus when converted. Independent native probes demonstrated the four-piece Fury buff and confirmed that the Venomcursed effect fires when its bonus is retained. Backend and desktop tests verify that charge limits constrain the actual candidates.

Sources include [Blizzard's Season 2 conversion rules](https://worldofwarcraft.blizzard.com/en-us/news/24293281) and the pinned SimulationCraft [class sets](https://github.com/simulationcraft/simc/blob/710c2408bfd3ae4df71b8cd55cdf01f63fd6c926/engine/dbc/generated/item_set_bonus.inc) and [item resolution](https://github.com/simulationcraft/simc/blob/710c2408bfd3ae4df71b8cd55cdf01f63fd6c926/engine/item/item.cpp). Input hashes are stored in `resources/data/customization.json` under `catalystConversions.provenance`.

See the [roadmap](SIMLABS-IMPROVEMENT-ROADMAP.md) for the remaining source, effect and crest coverage.
