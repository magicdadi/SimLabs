# Droptimizer reward rules (0.4.9)

Current snapshot policy is centralized in season.json / droptimizer.rewardPolicy.
Mythic bonus rolls use 334; elevated Coiled Altar and Ulatek rewards use 344. Heroic raid bonus rolls use 318. Dungeon bonus rolls follow the selected key's Vault table.
Venomforged choices use Hero 328 (bonus 12848) and Myth 341 (bonus 12856), apply only to weapons, trinkets and necklaces, and exclude elevated Mythic 344 rewards. Other native bonuses are preserved. Level overrides are simulation assumptions, not proof of obtainability. Forging presumes the base item has first been upgraded to its track maximum.

References checked 2026-10-30:
- https://www.wowhead.com/ptr/guide/midnight/bonus-rolls-item-upgrades
- https://www.icy-veins.com/wow/news/a-single-bonus-roll-beats-most-great-vault-gear-in-wow-midnight-season-2/
- Public Raidbots bonus metadata cached at upstream/wago/bonuses.json (season 37).

Limitations: not a full Raidbots parity certification. Normal dungeons, Prey, Catalyst and profession/PvP source pickers remain unavailable in this offline snapshot. No expected-value/probability implementation. Exact boss source coverage remains incomplete. GUI access to the live Raidbots picker was unavailable during this verification.

## Research correction (2026-10-30)

Cantrip presence is not the elevation predicate. Blizzard explicitly includes Very Rare items and loot from the final two Venomous Abyss encounters; the journal loot table includes ordinary armor in the 344 reward bracket (e.g. Girdle of Toxic Regret, item 268259). A cantrip from another source is not automatically eligible for 344.

Kith'ix initial PTR rewards were 344, but were changed to 324 Myth 3/6 before release. Its cantrip gear therefore uses direct 324, Mythic Vault/bonus-roll 334, and eligible weapon/trinket Venomforged 341. 0.4.8 incorrectly forced all Kith'ix Mythic rewards to 344; corrected in 0.4.9. The cached journal sequence mapping selected Myth 4/6 (328), so Kith'ix now has an explicit source difficulty table, paired with the matching verified upgrade bonus IDs, to match its published 3/6 rewards.

- Blizzard developer reward rules: https://www.bluetracker.gg/wow/topic/us-en/2317450-curse-of-ulatek-endgame-reward-changes/
- Boss-specific loot table: https://www.wowhead.com/ptr/guide/midnight/raids/the-venomous-abyss-rewards-gear-loot
- Current Kith'ix guide, updated 2026-10-13: https://www.wowhead.com/de/guide/midnight/raids/the-unbinding-of-kithix-boss-strategy-abilities-rewards
- PTR change history, 2026-09-17: https://www.wowhead.com/tbc/news/mythic-kithix-no-longer-drops-myth-9-6-loot-on-patch-12-1-5-ptr-382926

## Per-item upgrade ceilings (0.4.10)

Upgrade Level is a requested upgrade target, not an unrestricted item-level override. Each item clamps the target to its own reward track maximum and cannot be downgraded below its reward level. Maximum upgrade level applies the appropriate cap separately to every item. Standard Myth items cap at 334; elevated Myth rewards remain 344; Venomforged mode has its own fixed 328/341 reward levels. Merely selecting 341 in a legacy request does not forge an ordinary item. Track upgrade bonus IDs are updated to match the final level. The same selector drives previews and engine requests, including persisted old requests.

The level menu is derived from the applicable items and their tracks. It no longer offers 344 for loot pools with no elevated rewards, nor 341 outside a forging selection. The unrestricted custom-level field has been removed from Droptimizer.
