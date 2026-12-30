# SimLabs 0.4.4 acceptance — 2026-10-30

Small presentation changes only: move portrait/character/DPS into the equipment header and make ranking rows icon-only with reduced padding. The owner-approved Lato/gold/white styling is documented in DESIGN-NOTES.md. Full item hovers and expanded details remain; flask/food selections appear as icons with descriptive hovers, and explicit None/unreported states have labelled fallback symbols.

The existing real-simulation report acceptance checks the header portrait location, absence of the old center portrait, icon-only ranking content, row height below 55px, all 16 slots, yellow changes, item hovers, offline icons/portrait, effective consumables, readable resources and detailed-rerun food preservation. Visual captures of the header and compact rankings are retained in .test-output. Backend behavior is unchanged from the 66-test 0.4.3 suite. Packaged/offline delivery evidence is recorded in release/verification-0.4.4.json after execution.

Production publishing/automatic updates remain deferred. Other open scope is documented in PROJECT-STATUS.md. Windows remains unsigned; no pristine Windows VM or native macOS/Linux execution is claimed.
