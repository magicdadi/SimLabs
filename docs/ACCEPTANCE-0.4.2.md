# SimLabs 0.4.2 acceptance — 2026-10-30

60 backend tests pass, including actual native simulations and the existing security, update, portrait and workshop suites. New tests verify that all 110,029 armor/weapon definitions in the 115,634-definition installed snapshot are indexed; Greathelm finds ordinary, low-quality and base-stat-unavailable equipment; pagination retains all matches; exact item-ID lookup and class filters work; a noncrafted Greathelm is measured in native Top Gear without crafted-stat overrides; and missing bundled artwork persists for later offline use.

Item Search now runs against the installed engine metadata rather than the 106-item curated craftable list. Current-expansion matches sort first. This does not claim every item from every live WoW build: IDs outside the installed snapshot require updated matching engine/data files. Cosmetics or incompatible types can be inspected with Only Usable off, while Add still enforces class/armor/weapon restrictions. Base-stat-unavailable items are labelled, not silently omitted. Hypothetical levels retain their obtainability warning. Crafted-stat choices affect selectable recipes only.

Current item icons are bundled. Other equipment icons are retrieved by public item ID from Wowhead/ZAM when online artwork is enabled, validated and cached on disk; first-time legacy artwork needs connectivity. No character profile is sent for artwork lookup.

The desktop item-search test covers Greathelm matches, pagination, actual result icons, a real noncrafted-item simulation and the official precision-help link. Workshop and portrait regressions and packaged/offline delivery checks are recorded in release/verification-0.4.2.json after execution.

Automatic updates remain deliberately unconfigured. docs/AUTOMATIC-UPDATES-SETUP.md lists the release host, signing key, pinned public configuration, publishing permissions, bootstrap build and maintenance requirements. No production key was generated and no repository or release was published. Windows remains unsigned; no pristine VM or native macOS/Linux test is claimed.
