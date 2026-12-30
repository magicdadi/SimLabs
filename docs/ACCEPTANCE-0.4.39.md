# SimLabs 0.4.39 acceptance

The bundled SimulationCraft engine supplies passive enchant amounts in its detailed gear report. SimLabs matches the gear slot, item ID, item level, and enchant to the native JSON before displaying those numbers under the enchant. Base item stats and the raw SimulationCraft JSON stay separate. The preview caches only the extracted stat metadata alongside its existing JSON.

The bundled warrior sample's Rank 2 Blood Knight's Armor Kit at item level 344 shows +27 Bonus Armor and +41 Strength or Agility. The native acceptance checks lower values for Rank 1 on the same item, preservation in a new saved report, and offline display. Proc-based and conditional amounts are still represented by descriptions where available. Historical reports retain the base stats they previously saved.

See the release verification report for completed packaged checks. The Windows installer is unsigned.
