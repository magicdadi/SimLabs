# SimLabs 0.4.20 acceptance

Roadmap step 12 covers artwork and offline caching. The engine/gameplay data remain pinned to the 0.4.19 engine. No full Raidbots feature parity is claimed.

## Bundled coverage

The repeatable artwork audit records 20,808 unique JPEG files (38,177,413 bytes):

- Live supported combat equipment: 110,012 of 110,029 IDs; PTR: 110,672 of 110,689 IDs.
- All 1,686 catalog gem IDs, all 312 enchant-scroll item IDs, all 855 identified consumable item IDs and all five upgrade-currency icons have artwork.
- Live native spell coverage: 30,804 of 31,709 IDs. Spells with no usable mapping and unresolved/control APL actions retain an explicit fallback.
- Seventeen equipment IDs in each mode still lack specific usable artwork. Missing art does not remove an item or invent an image. Counts describe pinned catalog membership, not seasonal availability or class/spec suitability.

Build-specific Wago.tools Item, ItemAppearance, ItemModifiedAppearance, ManifestInterfaceData and SpellMisc CSVs supply the mappings. Source URLs, build IDs and hashes are recorded. Public Wowhead item metadata supplies additional specific fallback mappings; generic question-mark responses are not counted as newly identified artwork. Images come from Wowhead/ZAM and remain Blizzard artwork. No Raidbots images or proprietary fonts were added. A local code-drawn question mark is shared by missing item, spell, currency and APL artwork.

APL names use class-specific active/talent spell records before generic unambiguous name matches. The editor tracks actor class changes and script PTR directives. Numeric report spell IDs take priority. Remaining ambiguous aliases and non-spell controls use placeholders rather than arbitrary spell images. Item descriptions, effects and gameplay values are outside this artwork audit; tooltip effect-scaling limitations from 0.4.19 remain.

## Runtime cache and controls

All icon consumers share one main-process adapter and a bounded renderer cache. Lookups prefer bundled images, then persistent user images, then optional fixed-host HTTPS requests. Requests and image files are shared; network concurrency is limited, queued work checks the online setting, failures back off, and corrupt cache entries can recover. Files are saved atomically with image digests; the desktop validates JPEG decoding. Existing valid 0.4.19 image records continue to work. Live and PTR lookup metadata use separate keys. Changing IDs clears the displayed image while the replacement loads.

Settings includes Save character icons for offline use, progress, completion/unavailable counts and cancellation. Stopping finishes current requests; completed images remain cached. Online mode is optional, and saved images survive restart. The bulk build catalog does not require a user account or Battle.net developer application. Artwork limits do not impose any simulation-combination cap.

## Verification

- 139 backend tests passed, including real native simulations and cache tests for cold fetch/coalescing, sharing, offline restart, PTR separation, corrupt/legacy data, failure backoff, cancellation and bounded network work.
- The full offline artifact audit checks mapped image existence, JPEG boundaries and per-file hashes. Desktop tests decode representative images; this is not a claim that every image was visually reviewed.
- Desktop artwork acceptance uses controlled public-endpoint-shaped responses for previously uncached fixture IDs, then restarts with application networking blocked. It verifies persistent live/PTR and spell images, legacy gems/food, symbolic consumable icons, class/talent APL artwork, fallback rendering and cache controls. Fixture images/IDs exist only in isolated user data.
- Existing native report acceptance checks equipment, hover cards, compact rankings, changed consumables, portraits, spell images and casual/nerd views. Final packaged artwork, report, tooltip, PTR search and portable checks are recorded in release/verification-0.4.20.json.
- Installer, portable and complete corresponding-source artifacts are delivered with SHA-256 checksums. Runtime/source/data/image bytes are compared. Installer execution, pristine Windows VM and other-platform acceptance are not claimed.

## Repeating the audit

Ordinary builds use the bundled generated catalog and images. To regenerate artwork mappings, use the matching SimulationCraft Git checkout and run npm run artwork:tables, npm run artwork:catalog, npm run artwork:cache and npm run artwork:audit. The first and third commands require the public data/image sources. The audit itself works offline. resources/icons/coverage.json and image-sha256.json are the coverage/integrity records; catalog-provenance.json and lookup-overrides.json identify sources and unresolved records.

Step 13, visual consistency and accessibility, is next. Step 08 live authenticated Armory acceptance remains partial because no developer app is available. GitHub publication and production automatic updates remain deferred. Saved characters and reports are preserved.
