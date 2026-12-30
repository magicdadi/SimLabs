# SimLabs 0.4.7 acceptance

The owner-supplied screenshot guides a compact Droptimizer presentation: source artwork tiles, dedicated difficulty/Vault/Venomforged button rows and an Items to Sim panel. Tile decoration reuses attributed bundled Blizzard icons, not Raidbots logos or copied source-card graphics. It is an independent approximation, not a claim of identical raid thumbnail artwork.

Items group by slot or boss, show icons and contextual hovers, toggle inclusion on row clicks, and support Include All/Exclude All. Upgrade Level uses the existing native item-level override; the talent-loadout selector still updates the request. Equipped gear retains imported levels. Source reward levels remain subject to the existing snapshot notice. Unresolved direct-drop levels are labelled Native level instead of inventing a number. Representative item hovers inherit the destination slot's gems and enchant, as the native comparison does.

Class/spec filtering and all existing supported sources remain. Normal Dungeons, Prey, Catalyst, professions and PvP tiles are explicitly unavailable where the installed snapshot cannot provide that pool. No fabricated source inventory, loot probabilities or nonworking preferred-stat/gem controls were added. These are remaining data/workflow gaps.

Dedicated desktop acceptance checks source tiles, unavailable labels, difficulty/Vault/Venomforged selection, slot/boss grouping, target item level, item hovers, include/exclude controls and class filtering. A real native run compares one selected Grotto ring in two eligible slots at the selected level 334. Existing workflow checks are updated for the new inclusion-row semantics. Backend behavior is covered by the existing 77-test suite. Packaged and offline evidence is recorded in release/verification-0.4.7.json after execution.

Production automatic updates/publication remain unconfigured. Windows remains unsigned; native macOS/Linux and a pristine Windows VM are not claimed tested.
