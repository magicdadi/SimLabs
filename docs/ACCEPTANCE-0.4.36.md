# SimLabs 0.4.36 acceptance

The bundle records permanent enchant item-level bounds for 969 IDs in Live and 969 in PTR. `scripts/build-enchant-requirements.mjs` reads the generated tables from the exact bundled SimulationCraft commit and checks their build numbers. The catalog records the source hashes.

Quick Sim and gear comparisons warn when a known imported item level falls outside its enchant's range. The import is preserved. Top Gear skips new out-of-range applications and reports the reason. The item editor disables those options as the entered level changes. Droptimizer omits an incompatible inherited enchant with an explanation and rejects a conflicting explicit enchant on a custom drop. Unknown levels and a catalog from a different engine build defer the check.

Backend and desktop regressions cover the Sun Scope boundary, the two data modes, unresolved levels, imported setup preservation, the offline tooltip model, custom item editing and Droptimizer inheritance. See the verification report in the release folder for packaged checks. The Windows installer is unsigned. Profession and class requirements and effect amounts remain open.
