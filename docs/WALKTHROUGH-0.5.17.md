# SimLabs walkthrough — 0.5.17

## Recheck with the player

- Top Gear uses one Rings list and one Trinkets list. With four eligible pieces, expect six unordered pairs including equipped. Verify trinket activation order with custom actions targeting a slot. This workflow deliberately skips reversed pairs.
- Always Use stays checked without a selected diamond and shows “Please select a meta gem.” Confirm selection unblocks the run.
- Confirm the compact shared tooltip on Voracious Heart of Ula’tek. Cached effect values can differ from live character values. Compare the numeric effects against the client before claiming exact scaling.
- Review seasonal enchants and the max-rank consumables switch. Existing lower-rank selections remain visible so the app never changes a saved profile silently.

## Droptimizer timing investigation

The submitted report has 157 alternatives, 60 threads, one target, 300 seconds, Patchwerk and a 0.05% target. Its 300,931 alternative fights break down as follows.

| Alternatives | Fights each | Relative error |
|---:|---:|---:|
| 100 | 66–67 | 0.43–0.70% |
| 26 | 424–702 | 0.18–0.19% |
| 31 | 8,608–9,643 | 0.05% |

The current local run has 142 alternatives and 12 threads. The first 100 plus baseline took 951.434 seconds and 1,099,254 fights. Desktop acceptance tests ran concurrently during part of the measurement. No changes were made to the running job.

- Compare the same engine, reward pool and item levels before measuring hardware speed. The submitted JSON contains both weekly dungeon and Mythic raid vault results.
- Investigate opt-in adaptive Droptimizer screening. Preserve results for every drop, show per-row precision and uncertainty, and retest plausible upgrades near the equipped baseline. The report does not establish the exact cloud selection algorithm.
- Recheck wall time without concurrent builds or other simulations. Distinguish the cloud UI elapsed time from the JSON statistics field.
