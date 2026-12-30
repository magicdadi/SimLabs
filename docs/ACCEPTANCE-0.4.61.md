# SimLabs 0.4.61 acceptance

## Catalyst sources

Catalyst Season 2 uses eligible equipped and bag entries from the current character export. The selector compares one conversion at a time at the source item's recorded level, using the existing verified class-set target and preserving the source stat redirect and supported effects. Separate source variants can be selected independently, and identical native directives are shown once. The native fixture converts item 268222 to tier chest 271459 at item level 331. Each real conversion costs one charge. The comparison models what the swap would do and leaves the current inventory and charge count untouched. [Blizzard's Season 2 Catalyst rules](https://worldofwarcraft.blizzard.com/en-gb/news/24293281/)

## Profession sources

Epic and Rare Profession Items use the bundled, pinned Live recipe list and native quality bonuses. The epic choices use Tidal, Hero and Myth crafting. The rare choices use Adventurer and Veteran crafting. Invalid tier and rarity combinations are excluded, and gear eligibility uses the character's class, spec and current equipment. The user can choose quality and a secondary pair for recipes with selectable stats. Built-in item effects remain represented by their item IDs. Native checks cover a Myth epic craft at 331 and rare Adventurer and Veteran crafts at 279 and 292. [Crafting reward bands](https://www.wowhead.com/guide/midnight/item-level-gear-upgrades-dawncrests)

PTR recipes, unverified Catalyst items and optional recipe-specific embellishments are outside these source pools. The Top Gear item editor remains available for supported manual edits. The packaged and portable evidence and artifact hashes are recorded in `release/verification-0.4.61.json`.
