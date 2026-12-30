# 0.4.17 acceptance scope

Steps 07 and 09 complete their tested implementation criteria. Step 08 remains partial research, with explicit remaining work in ARMORY-IMPORT-INVESTIGATION.md. Steps 01–07 and 09 are complete; full Raidbots parity is not claimed.

## Character import

The casual-mode drawer explains installing/enabling the Retail SimulationCraft addon and copying /simc, with a verified CurseForge link. It distinguishes addon installation (online) from local imports/simulation (offline). Paste and file input share structural validation; empty/wrong-format/null-byte/multiple-player inputs cannot be applied or saved. Missing specialization, talents or equipment produce visible warnings without stripping directives. Green structure feedback does not promise native engine compatibility. Exact raw text is retained, including mixed CRLF/LF when loaded from a file or example; editing a browser textarea naturally uses its text value.

Edits are staged in a persisted draft, preserving the active profile until Use this character. Drafts can be restored after restart or replaced with the active character. A local-storage write failure is disclosed. Saving is enabled by default on apply and can be disabled. Matching normalized name/class/spec/realm/region snapshots update their ID; different specs/realms remain separate. Library entries show saved dates and local-snapshot status. The dialog supports Escape, focus return and a basic Tab focus loop. A full accessibility audit and human usability study were not performed.

Evidence: tests/character-import.test.mjs and scripts/test-character-import-ui.mjs. Automated fresh and returning-user flows use the real upstream native fixture, plus invalid and bag/vault fixtures; no live-user character export is fabricated. They check invalid paste/file/save handling, summaries, unchanged active input, draft/library restart, matching updates and an actual offline native Quick Sim from the saved raw profile.

## Portrait reliability

Portrait alias records now retain the last successful public-image key across identity changes and failed refreshes. Chosen local images take fallback priority over older public images. Image files and identity records are written atomically. In-flight results are versioned so an old lookup cannot overwrite a newer identity or manual choice; deduplicated lookups persist all requesting aliases. Cached images keep their actual identity, with requested identity separate when stale, so a failed refresh does not reset the form fields to the old character.

Tests cover EU/US/KR/TW normalization, failure/cache paths, manual images, legacy identity-record migration and request races. Desktop checks exercise offline refresh, identity changes/reload, manual image import and persistence. Existing native report checks verify cached portraits on report headers. scripts/check-public-portrait.mjs successfully fetched a test character from the real public Raider.IO/Blizzard artwork path and verified offline restart. This single real lookup does not certify live availability for every character/region. Network failures retain the saved image; no image can be shown before a successful fetch or manual import.

## Verification and sources

Versioned release/verification-0.4.17.json records final tests, packaged checks, source/runtime matching and artifact hashes. Installer execution, pristine Windows VM, macOS/Linux and a production Armory import are not claimed. GitHub publication and automatic updates remain deferred.

Addon instructions were checked against https://github.com/simulationcraft/simc-addon and https://www.curseforge.com/wow/addons/simulationcraft on 2026-10-31. Region transport/failure behavior uses injected fixtures in unit tests; the live-portrait record separately identifies the actual public check.
