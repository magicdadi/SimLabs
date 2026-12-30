# SimLabs 0.4.19 acceptance

This release advances roadmap step 11, WoW-style item tooltips. It retains the pinned engine and item catalog from 0.4.18. Full Raidbots parity is not claimed.

## Item values and descriptions

Native SimulationCraft JSON gear fields supply base item values and exact resolved level. A direct native comparison of the same ring with and without gems/enchantment returns the same base stat fields: enhancements must not be described as included in those values. Tooltips list gem names, catalog effect labels, rank, icon, empty socket positions and enchant scroll names/ranks separately. Unknown variable amounts are not replaced with made-up numbers. Crafted stat pairs and equipment-set names remain visible. Item quality zero is preserved.

Descriptive effects and flavor come from sanitized public item descriptions. Matching item level alone does not certify bonuses, gems or enchants. Equip/use effects, quoted flavor and tier descriptions survive sanitization; named tier descriptions are filtered to the profile specialization. Set activation and descriptive effect magnitudes remain explicitly unverified. PTR requests use the PTR description source and separate cache; using a bundled live fallback is labelled. Previously cached descriptions cannot retain the old exact-context claim.

Unchanged report items use saved native stats, with support for older shoulders/wrists slot names. Changed variants can be inspected with the original engine fingerprint. A missing or modified recorded executable produces an unavailable message instead of silently substituting a different engine. Native inspection caches include executable fingerprint and data mode. Historical descriptive text is not certified against every old engine/data revision.

Tooltips remain open when entered or focused, fit within the viewport and allow scrolling. Escape dismisses them, including adjacent items uncovered by removal of the tooltip. Arrow Down from an item opens/focuses its tooltip. Temporarily busy native previews retry while the tooltip remains open so rapid hovering does not leave a permanent busy message. Quality and enhancement colors use local styles. No proprietary font or Raidbots artwork was added.

## Evidence

- 128 backend tests passed, including native enhanced/unmodified stat comparisons, old-engine refusal, saved report stats and modifier/empty-socket modeling.
- Artwork transport fixtures verify live/PTR URLs, distinct cache keys, offline restart, honest context flags and a labelled cross-mode fallback. These are controlled response fixtures, not proof of live effect scaling.
- Desktop tooltip acceptance covers native equipped/crafted values, gem/enchant icons, empty sockets, real bundled tier/cantrip descriptions, hostile-markup removal, scrolling, viewport fit, keyboard focus and Escape. Its deliberately long description is labelled fixture text and exists only in isolated test data.
- Packaged item editor and report checks exercise native simulations and result item hovers; portable acceptance runs the extracted archive outside the repository with restricted PATH and application network transports blocked. Final results and artifact hashes are in release/verification-0.4.19.json.
- Packaged core, renderer, resources and corresponding source are compared byte for byte. Installer is built but not executed. No pristine Windows VM, macOS or Linux acceptance is claimed.

## Remaining scope

Step 12 is the next independent task: full item/spell/gem/enchant/currency/APL artwork coverage and cache audit. Missing images still use the existing fallback. Step 08 remains partial: the user has no Battle.net developer app, so authenticated live Armory import and gear parity remain unverified. Offline/addon imports work independently. GitHub publication and production automatic updates remain deferred.
