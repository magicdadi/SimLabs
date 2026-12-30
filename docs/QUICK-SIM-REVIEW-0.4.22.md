# Quick Sim setup review — 0.4.22

Reviewed 2026-11-01 for roadmap step 14 using the public [Raidbots Quick Sim page](https://www.raidbots.com/simbot/quick), its visible generated-input editor and the installed SimulationCraft source. No remote simulation was queued or user profile uploaded. The browser already held the anonymous SimLabs_Reference fixture and saved Execute Patchwerk selection; saved selections are not evidence of factory defaults. Temporary fight-style changes were restored afterward.

## Observations and implementation

| Area | Public reference | SimLabs 0.4.22 |
| --- | --- | --- |
| Encounter choices | Patchwerk, Dungeon Slice, Target Dummy, Execute Patchwerk, Hectic Add Cleave, Light/Heavy Movement, Casting Patchwerk, Cleave Add | Same nine choices, with descriptions of the actual model |
| Duration | Presets from 20 seconds to 10 minutes, including 40 and 90 seconds; ordinary duration varies by up to 20% | Same presets plus editable 1–7,200 seconds; visible range reflects the selected variation |
| Dungeon Slice | Six-minute base duration; duration and boss selectors disabled | Effective duration 360 seconds and one main target; previous user duration/target choices reappear when switching out; estimates and run summary use effective values |
| Hectic Add Cleave | Boss count remains editable; scripted add waves are additional targets | Removed the erroneous one-boss clamp; boss count passes to native SimC |
| Target Dummy | Full-health targets, external buffs and consumables disabled | Native fixed-health enemy, no external raid-buff preset and all five consumable kinds disabled; saved form choices remain available for other encounters |
| Execute range | An explicit enemy starts at 20% health | Explicit Execute Range enemy and native initial-health option |
| Buffs | Optimal/none controls; nine common raid effects plus Bleeding; own-class buffs may remain active | Common effects and Bleeding are explicit form controls; choices follow imported overrides; No Buffs disables the native optimal-raid preset too |
| Consumables | Default, disabled and named choices; defaults resolve through class APL/module | Five visible Quick Sim selectors; explanation distinguishes imported choices and native defaults; existing supported catalog and aliases retained |
| Input review/reset | Generated script and restore-default action | Read-only local input preview, live refresh and restore defaults without changing the original import |

The preview is the generated setup script. The native invocation additionally supplies report destinations and CPU/concurrency limits; those remain recorded with each completed job. Advanced still preserves source bytes. Form-controlled timing/target-health directives are replaced consistently rather than inheriting contradictory values from an imported script. Additional expert options remain an explicit appended override.

## Pinned native evidence

The engine remains SimulationCraft 1210-01 at [commit 710c2408bfd3ae4df71b8cd55cdf01f63fd6c926](https://github.com/simulationcraft/simc/tree/710c2408bfd3ae4df71b8cd55cdf01f63fd6c926). In engine/sim/sim.cpp, init_fight_style defines the 360-second/one-target Dungeon Slice, scripted adds and movement; use_optimal_buffs_and_debuffs defines the native raid presets. These observations apply to that exact engine, not every future build.

tests/encounter.test.mjs runs every form style and a separate No Buffs case through the application service, then compares native DPS, uncertainty, targets and overrides with independently written native scripts. References do not call buildInput. Contradictory imported timing and buff values exercise precedence, and the original import is checked unchanged. Low iteration counts are acceptance fixtures, not upgrade recommendations or a Raidbots DPS benchmark.

## Remaining work

This step covers common Quick Sim setup. Seasonal consumable completeness/support is step 15; precision/default tradeoffs are step 16; specialized buff/preset auditing, including the reference Power Infusion beta and Vantus options, is step 17. Special-trinket controls remain step 26. Raidbots service-side Weekly/Nightly/Latest choices are not relabelled as local engine channels: the installed engine and PTR availability remain explicit, and production updates stay deferred. Full feature parity and gameplay-model accuracy are not claimed.
