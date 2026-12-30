# SimLabs 0.4.30 acceptance

Top Gear now recognizes weapon upgrade watermarks from the character export. A generic dual-wield weapon uses the lower of the two exported one-hand marks. Either hand can also use the level proven by a complete main-hand and off-hand set or a two-handed mark. Main-hand-only weapons and shields can use their dedicated marks. Missing one-hand marks are treated conservatively when showing free ranks. The same pricing applies to Max All and the simulated combinations.

A native Fury Warrior run verified 14 comparisons. With one-hand marks of 334 and 324, both hands upgrade through 324 for free. The next rank costs 20 Myth Mistcrests, so a budget of 20 allows that paid upgrade on one weapon in a setup. An independent native Protection Warrior run verified 11 weapon and shield comparisons with free limits of 328 and 324 respectively.

Blizzard's client identifies full weapon sets and describes a partial two-handed discount. SimLabs uses the exported two-handed mark for free ranks on two-handed weapons. Precise partial two-handed prices and ranged weapon categories require separate vendor validation. An offline simulation verifies which equipment combinations ran and what SimLabs charged. The in-game vendor is the source for the actual upgrade quote.

Source references include [Blizzard's item upgrade UI](https://github.com/Gethe/wow-ui-source/blob/live/Interface/AddOns/Blizzard_ItemUpgradeUI/Mainline/Blizzard_ItemUpgradeUI.lua#L930), [Blizzard's explanation of paired slots](https://worldofwarcraft.blizzard.com/en-gb/news/23944889/embers-of-neltharion-upgrade-system-overview), and the [SimulationCraft addon export](https://github.com/simulationcraft/simc-addon/blob/master/core.lua).
