# 0.4.18 acceptance scope

Step 10 completes the pinned native catalog audit and mode-specific search implementation. Step 08 has a concrete optional importer, but remains PARTIAL pending an authenticated live import; the user has no developer app available. Full Raidbots parity, complete seasonal loot availability and fully bundled artwork are not claimed.

## Item catalog

scripts/audit-item-catalog.mjs checks the source commit/build against the bundled engine, parses generated dbc_item_data_t tables without evaluating C++, checks declared stat-table lengths and compares every extracted live item field. All 115,634 live records match. PTR has 116,319 records: 685 additional IDs plus 29 changed records are stored as a mode-specific supplement. Counts of supported combat equipment are 110,029 live and 110,689 PTR. resources/data/item-catalog-audit.json records hashes/builds and exact fields. Expansion and item-limit metadata retain their previous DB2 provenance; new PTR-only expansion labels can be unknown.

Search defaults to the selected mode, with separate cached indexes and a visible build label. Preview workers, actual comparison plans, item creation/modification, report equipment and native hover inspection use matching metadata. Switching mode does not mutate live definitions. PTR supplements from a different engine commit are not applied. Item names support accent-insensitive lookup. Unsupported shirts/tabards/profession slots are excluded from combat equipment. Manual class/spec filtering is exercised for representative armor classes; the native-field audit is not a certification of every proc’s spec suitability.

Artwork coverage is explicit: 4,310 live combat equipment definitions have a bundled icon; 105,719 rely on optional lookup/cache or a placeholder until cached. Existing item-icon retrieval/offline-cache tests remain. Full artwork coverage is step 12. Catalog membership does not establish in-game availability.

Evidence: tests/item-catalog.test.mjs compares all live/PTR generated fields, checks representative armor classes/name lookup and simulates a real PTR-only item with native stat inspection; scripts/test-ptr-item-search-ui.mjs checks live exclusion, PTR search, add-to-Top-Gear and switching. Existing item-search tests cover crafted/noncrafted records, pagination and icon fallback.

## Optional Armory

The session-only connection, fixed-host requests, preview/review/draft application and offline cache are implemented. The bundled engine converts local API JSON without enabling networking. Modifier IDs are preserved when native saving would flatten gem identity. Missing active talents/equipment and crafted/tier stat context fail rather than silently substituting defaults. Expansion-power choices are explicitly outside snapshot coverage and require review.

Evidence: tests/armory.test.mjs uses API-shaped fixtures and actual native conversion, checks original gem/enchant identity, absent/mismatched data, expiry/404/offline errors and no credentials in saved files. scripts/test-armory-ui.mjs injects fixture transport into the isolated test app, verifies explicit review, preserved active profile, disconnect/cache and an actual native run of the imported profile. These are NOT authenticated live API tests. Public Raider.IO gear was inspected and rejected as a complete substitute because required context is missing. See ARMORY-IMPORT-INVESTIGATION.md.

Versioned release/verification-0.4.18.json records final packaged checks and hashes. Installer execution, pristine Windows VM and other-platform acceptance are not claimed. GitHub publication and production updates remain deferred.
