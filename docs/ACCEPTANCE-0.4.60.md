# SimLabs 0.4.60 acceptance

## Difficulty and reward rules

Tidebound Grotto offers World, Normal, Heroic and Mythic at 279, 292, 305 and 318. The pinned journal contains 12 eligible items per difficulty before character filtering. Blizzard's preview lists more items than the pinned journal assigns to the encounter, so additional membership requires live confirmation. Mythic+ direct rewards cap at the +10 bracket. The Dungeon Vault and dungeon bonus rolls use their own reward table. Mythic 0 remains available for direct and Vault comparisons. It is omitted from dungeon bonus rolls. [Blizzard Lair rewards](https://worldofwarcraft.blizzard.com/en-us/news/24295085) · [Blizzard Season 2 reward notes](https://worldofwarcraft.blizzard.com/en-us/news/24293281/curse-of-ulatek-content-update-notes)

## Delves and Prey

Delves offers tier-based comparison of the shared 79-item Delve pool through Bountiful Coffers, Hidden Troves and the World Vault. Coffer and Trove item levels cap at tier 8. This snapshot models tier 6 and 7 Troves at 295 and 302 based on the published reward table. Other references report 292 and 295 for these two tiers. Exact tier 6–7 Trove results and Labyrinth-specific loot require live verification. Normal and Heroic dungeon behavior retains the existing pinned model. [Season 2 reward tables](https://warcraft.wiki.gg/wiki/Midnight_Season_2#Delves) · [Alternate Trove table](https://www.wowhead.com/guide/midnight/delves-season-journey-best-builds-nemesis-rewards)

Prey's Hero Chest and Nightmare bonus roll start at 305 and share the pinned Preyhunter equipment family. Their reward labels and bonus-roll metadata are separate. Hero Venomforging models eligible equipment at 328 after upgrading it to Hero 6/6. Exact live cache contents and outdoor event availability remain open. [Pinned ItemSparse data](https://wago.tools/db2/ItemSparse/csv?build=12.1.5.70575) · [Blizzard's Ascendant Venomstone rules](https://worldofwarcraft.blizzard.com/en-us/news/24304162/)

## Verification

Run `node --test tests/drop-rewards.test.mjs`, `npm test`, and `npm run test:droptimizer`. Native integration covers one Tidebound World drop, a +14 Dungeon Vault reward, a Tier 4 Coffer, a Tier 11 Trove, a Prey bonus roll and a Venomforged Prey necklace. The packaged and portable evidence and artifact hashes are recorded in `release/verification-0.4.60.json`. The Windows installer is unsigned.
