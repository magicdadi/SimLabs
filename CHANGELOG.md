# 0.6.0

- Standardize equipment, gem, enchant and consumable tooltips.
- Clean personal references out of project documentation and test fixtures.
- Refresh the private Windows release ahead of open beta.

# 0.5.8

- Show elapsed time, batch and current setup with pass-specific time estimates.
- Account for process launch in calibration and remove temporary calibration files.
- Keep log files open per batch and avoid re-rendering completed reports every second.

# 0.5.7

- Inspect the best measured placement per boss or dungeon and compare it with equipped gear.
- Filter source leaders by name, slot, ID and DPS range.
- Distinguish close Great Vault results from clear gains.

# 0.5.6

- Compare DPS differences and overlapping ranges on a shared scale in rankings.
- Highlight the inspected setup and show the replaced gear or consumable in the report.

# 0.5.5

- Preview modified items and show differences against equipped item levels.
- Preserve the clicked slot for shared items and include eligible swaps.
- Retry busy gear inspections and fix the locked meta socket count.

# 0.5.4

- Focus the inline Top Gear import on entry and apply valid pasted exports automatically.
- Keep selections on repeat paste and protect the current setup during failed imports.
- Compact gear rows and highlight item modification controls.

# 0.5.3

- Browse crafted gear by slot without a name, or narrow equipment searches by slot.
- Show crest coverage for selected upgrades and preserve crafting materials when clearing crests.

# 0.5.2

- Top Gear keeps selected gems, enchants and consumables visible during searches. Remove individual choices or add and clear matching enchants and consumables.
- The equipped socket summary shows locked gems and the socket reserved for a required diamond. Quick Sim shows icons for explicit consumables.

# 0.5.1

- Switch saved characters from the toolbar and recover their comparison choices during the session.
- Added horizontal desktop navigation, compact dashboard cards and filtered Top Gear views.
- Gear rows show socket icons and enchants. Alternative tooltips show the equipped item and item-level difference for the destination slot.

# 0.5.0

- A custom Windows toolbar, compact setup controls, and searchable local simulation history.
- Reports show gear swaps with inspectable old and new items, consumables above equipment, and a shortcut to rankings. Gear differences can use equipped gear or the top setup as the reference.
- Added selection counts, source-specific Droptimizer filters and Advanced script counters.

# 0.4.63

- Droptimizer remembers each source's settings and selections while SimLabs is open. Search by item ID, filter included or excluded items, and apply bulk changes to the shown items. The checkbox and item tooltip have independent keyboard targets.
- Custom items can still be simulated after all catalog items are excluded. A saved talent choice applies only to the character export where it was selected.

# 0.4.62

- Droptimizer adds Conquest, Bloody Tokens, Honor and PvP profession gear. Item rows and tooltips distinguish PvE simulation levels from PvP scaling. Crafted PvP gear has Heraldry, quality and stat controls.

# 0.4.61

- Droptimizer compares Catalyst conversions of eligible imported items and epic or rare profession recipes. Select recipe tier, quality and crafted stats, then compare candidates using the same rules in the picker, setup preview and native run.

# 0.4.60

- Tidebound Grotto uses the World difficulty label and the published Lair reward levels.
- Dungeon rewards distinguish Mythic 0 from keystone bonus rolls, use the +10 reward bracket for higher keys, and preserve native non-track modifiers.
- Delves compare Bountiful Coffers, Hidden Troves and World Vault rewards by tier.
- Nightmare Prey offers separate Hero Chest, Voidcore bonus-roll and Hero Venomforged choices.
- Desktop and portable smoke tests wait for the current simulation job to finish.

# 0.4.59

- Droptimizer adds three missing seasonal dungeon drops and suppresses 14 legacy Azerite armor entries with seasonal replacements.

# 0.4.58

- Droptimizer compares Heroic dungeon Great Vault rewards from all eight seasonal dungeons and the class-set pool. Rewards start at Veteran 4/6 (289) and cap at 295.

# 0.4.57

- Droptimizer compares direct rewards from all nine Midnight Normal dungeons and the eight seasonal Heroic dungeons. Normal loot stays at 259, and Heroic loot starts at 276 with a 282 cap.

# 0.4.56

- Choose one boss in a raid’s direct-drop or bonus-roll pool. The item list, count, and simulation all respect the selected encounter.

# 0.4.55

- Droptimizer adds Prey hunt chests, the shared Hero chest and bonus-roll equipment, and Field Accolade vendor caches. Prey and Ritual Sites can set World Vault reward levels.

# 0.4.54

- Dungeon and World Great Vault searches include the five tier pieces for your class. World Vault is a separate choice under Delves and supports tiers 1–11. Shared tier pieces appear once and use the selected Vault track.

# 0.4.53

- Droptimizer uses the game client’s explicit loot-specialization rules for 73 journal items. Include Off-Spec Items lets you compare otherwise compatible drops, and the setup count follows the same selection as the simulation.

# 0.4.52

- The Venomous Abyss raid Vault and boss bonus rolls include class tier rewards at the correct reward levels. Vault tier items are labeled Great Vault in the picker, tooltip, and report.

# 0.4.51

- Droptimizer compares the five class tier pieces available from Ula’tek’s Slumbering Coil Curio. Each exchange can be selected separately from the same piece’s direct drop and uses the original tier-token level and upgrade track.

# 0.4.50

- Droptimizer resolves direct tier-token drops from five Venomous Abyss bosses into the appropriate set piece for your character and shows the source token next to the boss.

# 0.4.49

- Item tooltips dismiss immediately when the pointer moves away. A brief grace period applies only when crossing the gap between an item and its tooltip, so long cards still scroll.
- Droptimizer limits seasonal Mythic+ and bonus-roll searches to the active rotation and filters out cosmetic journal entries. The pinned raid and dungeon coverage is recorded in the loot audit.

# 0.4.48

- Equipment tooltips fill gaps in offline variant descriptions by matching the effect’s native spell ID and trigger. Reference descriptions identify their item level. Void Eruption now has a description on eligible tier pieces even when the cached base tooltip omits it.

# 0.4.47

- Equipment tooltips use one compact layout across Top Gear, item search, Droptimizer, the character library and reports. They distinguish exact base stats, enchants, socketed gems, cached effect text, set progress and active spec bonuses.

# 0.4.46

- Cancel a simulation while SimLabs prepares it. Cancelling before queuing leaves the workspace ready for another run. Top Gear checks for cancellation while exploring gear and gem choices, including branches that produce no valid setups.

# 0.4.45

- Top Gear previews the number of alternatives, screening fights, minimum finalists and batch sizes before running. Preview, runtime estimate and engine use the same settings. Live progress identifies each pass, and completed reports show how many alternatives reached final precision.

# 0.4.44

- Completed Top Gear reports can find the setup with the fewest changed gear slots within a chosen measured DPS loss. The report shows the tradeoff and opens the selected equipment and consumables. The search includes the equipped baseline and pages stored on disk.

# 0.4.43

- Top Gear uses the final equipped directive when a profile lists a slot more than once. Clearing the off hand can remove the equipped item, and an already-empty off hand adds no extra comparison.
- A ring or weapon moved to another slot now carries its destination slot and the exact directive in the result. An exhaustive Frost and Fury fixture checked 2,110 legal alternatives across paired slots, tier requirements, and embellishment limits.

# 0.4.42

- Gear rankings mark overlapping DPS ranges and keep those changes neutral in color. Each setup uses its batch's equipped DPS range. Nerd mode shows the range margin, and single-sample runs show that a range is unavailable.

# 0.4.41

- Equipped gear tooltips in new reports show measured item damage per second and buff uptime when SimulationCraft identifies the source. Measurements describe the equipped simulation, while comparison tooltips show item properties.

# 0.4.40

- Offline gear tooltips show native item effects with spell icons and labels for equip, on-use, and chance-on-hit triggers. New reports save the effects on equipped gear, and gear previews reflect the effects of the selected item bonuses.

# 0.4.39

- Gear tooltips show passive enchant amounts resolved by SimulationCraft for the specific item, level, and rank. The amounts appear beneath the enchant and stay separate from base item stats.
- New simulation reports record the baseline enchant amounts. Changed gear in a report resolves its amounts using the recorded engine when available.

# 0.4.38

- Top Gear, the item editor and offline tooltips show the required profession and skill rank for 26 enchants. Preflight and custom loot comparisons flag the requirement so players can confirm eligibility in game.
- Show all enhancements includes neck, back, wrist, hand and waist enchants for compatible gear.

# 0.4.37

- Seven Death Knight runeforges now follow the character's class in Top Gear, the item editor, and import validation. SimLabs recognizes both enchant IDs and canonical SimulationCraft names.
- Offline tooltips show the Death Knight requirement, and Droptimizer validates runeforges supplied on custom drops.

# 0.4.36

- SimLabs uses the bundled Live and PTR item-level limits when applying permanent enchants. Top Gear and Droptimizer explain skipped applications, and the item editor updates its options as the item level changes.
- Imported enchants with an item-level mismatch remain in the setup and show a warning. Offline gear tooltips show the enchant's supported item-level range.

# 0.4.35

- Quick Sim and gear comparisons check permanent enchant IDs against the actual equipped or selected item and identify mismatches before queueing.
- Droptimizer inherits compatible permanent enchants. If a replacement cannot use the equipped enchant, the preview names the item and the effect omitted from that candidate.

# 0.4.34

- Verified both scroll ranks for five seasonal Spellthreads and Armor Kits against the pinned item and spell data. Offline tooltips and Top Gear use the verified rank and bundled icon.

# 0.4.33

- Top Gear applies known permanent enchants only to compatible gear candidates. The picker follows the selected gear, and explicit item edits use the same restrictions.

# 0.4.32

- Top Gear keeps special sockets separate and uses the bundled gem property masks to assign compatible gems. An ordinary gem pool preserves an imported Fiber and bypasses empty specialized sockets.
- Enchant comparisons preserve empty sockets without introducing false item changes in Top Gear.

# 0.4.31

- Top Gear skips gem branches that cannot satisfy required gems before constructing item variants. An eight-socket benchmark produced identical simulation inputs in about half the planning time.
- Only Max Colors now counts real sockets and respects fixed meta gems. Gear without sockets can no longer raise the color target.

# 0.4.30

- Top Gear uses the lower paired watermark when pricing dual-wield upgrades from a character export. Main-hand-only weapons, shields and proven complete weapon sets use the applicable exported marks.

# 0.4.29

- Top Gear imports Spark of Tides and Ascendant Venomstone balances alongside crests. New profile imports clear the previous profile's budget overrides.
- Crest prices and free-upgrade thresholds use the bundled rank cost data. Max All includes selected gear in previously empty slots.

# 0.4.28

- The Top Gear item editor offers a Catalyst comparison for supported Season 2 loot. Each conversion uses one charge and retains the source level, native secondary stat allocation, sockets, enchant and verified bonus effects.
- Current-season target mappings cover all 13 classes. Converted alternatives keep their source stats through eligible crest upgrades and enhancement comparisons.

# 0.4.27

- Top Gear reads the current-season Catalyst charge balance from your SimulationCraft addon export. You can set another balance for a comparison and restore the imported value.
- The pinned Season 2 build supports up to eight Venomblight Manaflux charges. The currency icon is available offline.

# 0.4.26

- Top Gear Item Search now offers pinned Live recipe tiers and qualities for 235 current crafted equipment IDs. You can still enter a manual item level.
- Enter your new craft's materials and available balances to filter Top Gear setups. Crafting and item upgrades share the Hero and Myth crest budgets. Expanded rankings show the materials used by each setup.
- Enforce the separate limits for ordinary and outdoor embellishments. Added offline Spark of Tides and Ascendant Venomstone icons.

# 0.4.25

- Add the native Beastlord preset and timed external Bloodlust and Power Infusion in Nerd mode. Validate schedules before queueing.
- Filter Top Gear contenders by name or ID, show equipped slots and maximum item levels, and include visible items or restore the equipped setup per slot.
- Generate crafted previews and native candidates from the same quality, stat-pair and embellishment settings. Validate recraft stat pairs against item metadata.

# 0.4.24

- Show both target error and the per-setup iteration limit for each precision preset. Mark exact edits as custom and explain zero values in Nerd mode.
- Use the native error check interval in runtime projections. Suppress form-based precision estimates when expert directives override the settings.
- Report the configured cap, recorded samples and measured target error in completed Nerd-mode Quick Sim reports.

# 0.4.23

- Audit seasonal food, flasks, potions, augment runes and weapon enhancements against pinned Live and PTR SimulationCraft. Show unavailable choices in the expanded picker and block known unsupported selections before a run.
- Add augment runes and weapon enhancements to Top Gear, with local item icons. Preserve legacy aliases and native conditional imports. Rank common food by completed simulations’ recorded baseline food.

# 0.4.22

- Complete step 14 for common Quick Sim setup after reviewing the public controls and generated input against pinned native source.
- Add familiar duration presets, effective length/variation hints, encounter descriptions, reset defaults and a local generated-input preview.
- Correct Dungeon Slice to a 360-second base and one main target; preserve previous form choices. Allow Hectic Add Cleave to retain the chosen number of bosses.
- Align Target Dummy with full-health targets, disabled external buffs and no consumables, while preserving choices for other encounters. Use an explicit enemy for Execute Patchwerk.
- Add Bleeding, make form buff choices override imported directives, disable the full native optimal preset for No Buffs, and keep Advanced unchanged.
- Show Quick Sim consumables directly and clarify imported/native defaults. Verify every encounter and No Buffs against independently written native inputs; add desktop input-preview and setup acceptance.

# 0.4.21

- Complete step 13: compare the public Quick Sim, Top Gear, Droptimizer and report flows; standardize Lato typography, charcoal panels, spacing, readable labels, gold selection and green Run actions while retaining independent branding and WoW-style item hovers.
- Add persistent 80–200% interface sizing with responsive layouts, visible keyboard focus, a skip link, named navigation and reduced-motion support.
- Keep modal focus contained, restore focus on close, support Escape, and add keyboard tab and export-menu navigation with proper accessible roles.
- Keep item hovers visible through automatic layout scrolling while their trigger is hovered or focused; reposition them within the window.
- Preserve iteration limits and target error when switching between Casual and Nerd modes. Keep compact icon rankings and changed-item labels in reports.
- Add repeatable native-report accessibility acceptance using axe-core, keyboard checks and screenshots at 125%, 150% and 200%, including saved zoom after restart.

# 0.4.20

- Complete step 12: bundle 20,808 shared images, increasing live equipment artwork coverage from 4,310 to 110,012 of 110,029 IDs. Cover every catalog gem, identified enchant scroll, consumable item and upgrade currency. Keep explicit fallbacks for remaining gaps.
- Add build-specific item/default-appearance and spell mappings, public fallback metadata, source hashes and repeatable coverage/integrity audits. Keep live/PTR and class/talent APL lookups distinct.
- Consolidate icon consumers around persistent shared image files, atomic writes, validation, bounded requests, failure backoff and compatibility with earlier cached images. Prevent stale images when IDs change and handle missing/corrupt assets safely.
- Add Settings controls to save character artwork for offline use, show progress and unavailable counts, and cancel saving. Keep online artwork optional.
- Preserve numeric report spell identities and make item, spell, currency and APL fallback frames consistent. Track script actor classes and PTR directives for APL icons.

# 0.4.19

- Complete step 11: show native base item stats separately from gems and enchants; retain empty sockets, gem/enchant names, ranks and icons, quality colors and crafted stat choices.
- Preserve tier effects and flavor text through safe HTML sanitization; filter named tier descriptions to the imported specialization and avoid claiming that set activation or effect scaling was verified.
- Keep live and PTR descriptions in separate caches. A matching remote item level no longer certifies gems, enchantments or bonuses.
- Reuse recorded base stats in saved reports, including legacy slot names. Historical variant previews use a verified matching engine or report unavailable values.
- Make long tooltips scrollable within the viewport and persistent while hovered or focused, with Escape dismissal and Arrow Down keyboard access.

# 0.4.18

- Complete step 10 for the pinned native catalog: verify every live/PTR item field, add the 685 missing PTR-only definitions and 29 changed records, and keep live/PTR search, planning, result metadata and native hover inspection separate.
- Add repeatable item-table extraction/coverage audit and accent-insensitive name search. Report the selected catalog build and retain item IDs, quality, sockets, class masks and stats.
- Implement the optional step 08 Battle.net session connection, equipped-profile preview, native local-JSON conversion, explicit missing-data review and saved offline snapshots. Live authenticated acceptance remains pending because no developer app is available.
- Preserve gem/enchant/crafted modifier IDs when native profile export would flatten them; retain API stat overrides and reject missing tier/crafted stat context.
- Keep credentials out of files/settings/reports and handle expired authorization, absent characters, offline requests and failed conversions without replacing the active profile.

# 0.4.17

- Complete step 07: guided addon onboarding, checked character imports, recoverable drafts that preserve the active character, and a local library that updates matching snapshots.
- Complete step 09: keep the last successful portrait when identity changes and refresh fails, preserve chosen local-image priority, save portrait files atomically and prevent older lookups from overwriting newer choices.
- Investigate step 08 and record the authenticated Armory import requirements and current API validation gap; no incomplete importer is presented as working.
- Verify invalid paste/file/save recovery, restart persistence, native offline simulations, portrait races and a real public portrait lookup followed by offline restart.

# 0.4.16

- Finish step 06: disk-backed large-run rankings with bounded previews, worker-based search and fixed 25-row report pages. Every measurement remains available; no total-combination cap is added.
- Stream full CSV/JSON rankings and full-report ZIP archives; preserve original native batch artifacts and reproducibility.
- Bound batch metadata, keep measured timing aggregates, and stop reading entire process logs on report refresh. Large raw artifacts have clearly labelled previews.
- Restore gear-inspection buttons in casual mode and allow inspection/search beyond the initial report preview.
- Verify 200,000 stored fixture rows and a real 1,001-alternative native run, including persistence, exports and desktop interactions. See the versioned acceptance record for scope and hardware limits.

# 0.4.15

- Complete roadmap steps 02–05: selection preflight, immutable engine/data provenance, durable queue recovery and measured runtime estimates.
- Preserve queued work on close, clearly mark interrupted/partial runs and prevent winner export until completion.
- Start step 06: lazy consumable products and smaller history payloads, with a measured large-plan benchmark. End-to-end huge-result storage remains unfinished.

# 0.4.14

- Complete roadmap step 01: contextual engine-error recovery with affected setup/player/value, actionable guidance, casual-mode input/log access and edit-copy-to-Advanced.
- Preserve original diagnostics and imports; hide report exports when a failed run has no result.

# 0.4.13

- Add actionable Droptimizer source summaries with item icons, tooltips, measured upgrades and distinct-item counts.
- Filter rankings to the exact boss/source and search by item name, ID or slot.
- Document an updated Raidbots workflow review and remaining gaps.

# 0.4.12

- Fix food tokens to match native punctuation rules (felkissed_filet and voidkissed_fish_rolls), including catalog generation and 44 old catalog aliases.
- Normalize saved consumable selections, generated baselines and profilesets without changing original imports or Advanced scripts.
- Audit 89 current-season foods in live and PTR mode; mark the 47 entries that fail native initialization unavailable in the picker.
- Verify the 42 supported current-season foods in native profilesets and add Quick Sim/Top Gear UI coverage.

# 0.4.11

- Fix live/PTR Omnium Folio entry-ID mismatch that caused Unable to find expansion talent 136814. Use stable native rune names in generated baseline and comparison inputs.
- Recognize live and PTR aliases when identifying current Folio choices; keep original imports and Advanced scripts unchanged.
- Verify Overload, Residual Energy and Echoes with the native engine in both modes and run a PTR Top Gear comparison.

# 0.4.10

- Enforce Droptimizer upgrade levels per item and reward track in both UI previews and native simulations. Ordinary Myth rewards cap at 334; eligible elevated drops remain 344; Venomforged remains a separate 341 choice.
- Add Maximum upgrade level per item and hide unavailable levels; remove the unrestricted custom-level field.
- Update native upgrade bonus IDs with actual track ranks when a level changes.

# 0.4.9

- Research correction: Kith'ix cantrip loot uses current Myth 3/6 direct drops and Myth 6/6 Vault/bonus rolls, not obsolete PTR 344 rewards.
- Preserve 344 ordinary armor from the final two Venomous Abyss encounters, as specified by Blizzard; cantrip presence alone is not an elevation rule.
- Document primary reward-rule evidence and regression tests.

# 0.4.8

- Correct bonus-roll reward tracks and preserve elevated Mythic 344 drops and Vault rewards.
- Show Venomforged choices for raids, bonus rolls, and Mythic+ with native forging bonus IDs, eligible-slot filtering, and no elevated-item forging.
- Reset reward-level overrides when changing reward modes; include 341 and 344 in explicit simulation level choices.
- Full Raidbots parity and complete source coverage remain unfinished; unavailable categories remain labelled.

# Changelog

## 0.4.7 — Droptimizer layout

- Replace the source sidebar with a compact artwork tile grid and separate Raid Difficulty, Great Vault and Venomforged button rows.
- Show Items to Sim grouped by item slot or boss, with item icons, hovers, target-level/loadout controls and compact inclusion rows.
- Clicking rows toggles real exclusions; Include All/Exclude All change the submitted loot pool. Class/spec filters remain in force.
- Clearly mark unsupported snapshot categories unavailable. Keep unknown drop levels native until resolved, and label target-level assumptions.


## 0.4.6 — Distinct gem combinations and uncapped Top Gear

- Generate gem-count multisets across interchangeable sockets, rather than every item/socket placement. Preserve individual gem IDs/ranks, fixed gems, slot-specific pools and placement-sensitive/socket-bonus cases.
- A fixed or required meta occupies one socket; alternative metas are separate choices and unique limits prevent multiple metas.
- Remove Top Gear's 50,000 configurations, million permutations, search-branch, per-item enhancement and consumable/effect count quotas. Generate gem candidates lazily and execute native profilesets in batches.
- Calibrate runtime with a native profileset batch and amortize startup per batch. Display estimated precision work when available and discard estimates while the selection count is pending.
- Make screening opt-in, including Casual mode. Keep large partial reports compact while preserving final measured results.


## 0.4.5 — Top Gear and drop applicability

- Sort equipment by descending item level within each slot; empty off hand remains last.
- Separate Gems from Enchants, with horizontal Blue/Orange/Green/Purple groups and Meta Gems to the side. Keep other current gems available through Show All.
- Keep Always Use/Only Max Colors clickable; explain missing meta selections and clear inactive rules when the last meta gem is removed.
- Highlight changed food, flasks, potions and other consumables in yellow against the actual baseline; include changed potions in compact rankings.
- Resolve leg armor kits/spellthreads to actual item names, icons and cached descriptions instead of raw scaling placeholders. Native enchant IDs and ranks remain unchanged.
- Exclude incompatible Droptimizer armor, primary stats and hand placements before source-request execution and in the UI; unsuitable drops no longer produce individual unusable-item warnings.


## 0.4.4 — Compact report refinement

- Move the saved character portrait, character details and DPS into the equipment header; retain the approved gold/white Lato styling.
- Replace ranking item and flask/food text with hoverable icons; reduce row padding and keep expanded details available.
- Give icon-only item anchors accessible item names and keep None/unreported consumables identifiable.
- Record approved design preferences and an honest status against the original scope.


## 0.4.3 — Reports built around upgrades

- Show the best measured setup and DPS gain above an equipment pane with saved offline character artwork, gems, enchants and yellow change highlights. Switch between equipped and ranked setups.
- Show hoverable changed-item icons and effective flask/food choices directly in every ranking, including consumable-only and enhancement-only alternatives.
- Display whole-job processing time across batches and screening. Keep winning DPS, uncertainty and sampled range on the same setup.
- Add icons to damage sources, bundle 2,379 spell/effect icons, and cache missing spell artwork for offline reuse.
- Replace resource JSON with labelled per-fight used/lost, overflow and ending totals. Keep advanced details in Nerd mode.
- Preserve chosen consumables when simulating a ranked setup in detail, and load gear/consumables from original JSON for older reports.


## 0.4.2 — 2026-10-30

- Expanded Item Search from the 106-recipe picker to all 110,029 bundled equipment definitions, with name/ID search and pagination.
- Added ordinary/legacy gear to native Top Gear without injecting crafted stats into fixed-stat items.
- Exposed low-quality and base-stat-unavailable equipment under true class/armor usability checks; labelled missing base data.
- Added on-demand persistent artwork caching for equipment outside the bundled icon set.
- Added an optional official precision/iteration documentation link and a production update setup guide.

## 0.4.1 — 2026-10-30

- Replaced the crafted-gear form with compact name search, per-result item icons, type/slot details and + actions.
- Added seasonal/usable search filters and retained quality/embellishment options in an expandable section.
- Rebuilt crest budgets as actual currency-icon rows with +10/+100/Max/Max All, Show All and exported-balance reset.
- Added icon-based set displays and button-style minimum bonuses, with functional Catalyst charge limits 0–6.
- Added native tests for maximum-budget upgrades, seasonal search validation and Catalyst constraints.

## 0.4.0 — 2026-10-30

- Fixed repeatable portrait identity/cache persistence, failed-refresh retention and local-image fallback.
- Replaced the unconfigured-feed installation error with a clear manual-update state and disabled automatic-install controls.

- Added real crafted-piece creation, named secondary-stat recrafting and all-pair comparisons with armor/slot restrictions.
- Added seasonal crest upgrade combinations with shared budgets, exported balances, watermarks and achievement discounts.
- Matched gem stat rows and diamond Always Use / Only Max Colors behavior; corrected crafting-rank scroll IDs.
- Curated food choices and ordered them by local sim use and bundled APL defaults.
- Added a native fixed-budget Stat Optimizer and detailed winning-distribution follow-ups.
- Moved preflight counting into a cached worker; added empirically calibrated runtime ranges.
- Corrected report encoding and crafted-stat previews, added result item hovers and 398 bundled action icons.
- Passed 51 backend tests and new desktop workshop acceptance; fixed an import/crafted-piece race.

## 0.3.0 — 2026-10-29

- Audited live Raidbots workflows and documented exact remaining parity gaps.
- Rebuilt Top Gear consumables into compact Food/Flask/Potion cards with Default/None and curated seasonal lists; corrected comparison-pool and reset semantics.
- Added slot-grouped enchant cards with scroll icons, shared ring/gem pools and explicit fill-only versus replace-existing behavior.
- Added minimum set-bonus requirements and three native encounter choices.
- Moved global consumable selectors into Show More Options, added Top Gear reset and Advanced copy/full-screen controls.
- Expanded native backend acceptance to 40 tests.

## 0.2.0 — 2026-10-29

- Explicit Quick Sim consumables and visible Top Gear multi-consumable comparisons.
- Native gem/enchant combinations, Omnium Folio runes, Ruby Whelp training and Crucible protocols.
- Source-first Season 2 Droptimizer with talent selection, bonus-roll exclusions, reward options and boss summaries.
- Sanitized contextual WoW tooltips including effects/flavor text, offline descriptions and cached public-armory portraits.
- Gear Compare and Stat Weights are labelled Legacy on Overview and removed from the sidebar; removed GEAR badge.


## 0.1.0 — 2026-10-29

- Added Electron desktop application and independent dark SimLabs interface.
- Bundled native offline SimulationCraft 1210-01 at 710c2408bfd3ae4df71b8cd55cdf01f63fd6c926.
- Added Quick Sim, raw Advanced APL editing, full Top Gear permutations/batching/screening, one-item Droptimizer, named Gear Compare and native stat weights.
- Added local character library, durable job queue, cancellation, progress, history and native/raw report exports.
- Added versioned offline item/loot catalog with explicit provenance and completeness limits.
- Added separately versioned secure component updater and native CI recipes. Public feed activation is pending the owner's later publication step.
- Added real engine/CLI consistency, cancellation, persistence, updater-security and desktop workflow tests.
