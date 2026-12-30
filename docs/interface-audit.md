# Interface consistency audit · 0.5.26

## What changed

The Windows app used Lato for the measured headings, but five stylesheets assigned different sizes, weights, casing and letter spacing to the same roles. The audit found four H1 combinations, ten H2 combinations and seven H3 combinations. Body copy included 9 px descriptions. The [shared scale](../src/renderer/typography.css) sets bold 21 px page titles, 15 px section titles, 14 px subheadings, 13 px body text and controls, and 12 px supporting text. Page and section titles use uppercase. Subheadings keep their written case.

## Measured sizes

Each cell lists CSS pixels in 0.5.25 → 0.5.26. A dash means that role was absent in the sampled state. These are rendered measurements at 1440 and 1000 px with the default interface scale, including the example character. Run `npm run build` then `npm run test:typography` to reproduce. The test saves the full style map and desktop screenshots to a new directory under `.test-output`.

| Screen | H1 | H2 | H3 | Paragraphs |
| --- | --- | --- | --- | --- |
| Overview | 24, 34 → 21 | 16, 17 → 15 | 11, 14, 17 → 14 | 10, 13 → 12, 13 |
| Quick Sim | 20 → 21 | 16 → 15 | 13, 17 → 14 | 12, 13 → 12, 13 |
| Top Gear | 20 → 21 | 14, 15, 16 → 15 | 12, 13, 17 → 14 | 10, 11, 12, 13 → 12, 13 |
| Droptimizer | 20 → 21 | 16 → 15 | 13, 17 → 14 | 12, 13, 14 → 12, 13 |
| Stat Optimizer | 20 → 21 | 16 → 15 | 13, 17 → 14 | 12, 13, 14 → 12, 13 |
| Advanced | 20 → 21 | 13 → 15 | — → — | 12 → 12 |
| Settings | 28 → 21 | 16 → 15 | — → — | 12, 13, 14 → 12, 13 |
| Simulation History | 28 → 21 | — → — | 14 → 14 | 11, 14 → 13 |
| Update Center | 28 → 21 | 16, 19 → 15 | — → — | 9, 12, 14 → 12, 13 |
| About SimLabs | 28 → 21 | 15, 16, 24 → 15 | — → — | 10, 11, 14 → 13 |

## Item and interaction differences

| Area | Finding | Treatment |
| --- | --- | --- |
| Top Gear, item search and Droptimizer | Different icon sizes, 9 px sources and 11 px item names on drops | Shared 32 px icons, 13 px names and levels, 12 px supporting text |
| Droptimizer and crafted effects | Hover worked on the icon alone | Include the name and preserve keyboard access. Pointer movement reopens the tooltip following checkbox focus changes. |
| Rankings, sockets, equipment pane | Full-size rows would obscure comparisons | Keep compact icons and the common item tooltip. Preserve quality, excluded, equipped and changed states. |
| Character and options | Repeated import prompts, encounter labels and default consumable rows | Keep one action, show selections when they differ, retain disabled-state warnings. |
| Top Gear | Adaptive and manual switches could disagree | Show active strategy and its editable parameters together. Keep the risk of missed upgrades visible. |
| Settings, About and reports | Duplicated version, promotional copy and a low-contrast notice | Keep actionable settings and data provenance. Remove the empty community panel and redundant report notice. |

The editor and raw input use monospace. Game tooltips keep their own compact type and semantic colors. Numbers in charts, socket counters and badges have separate space constraints. The automated checks cover sampled screens, dialogs and an example report. They do not exhaust every profile, hover state or operating system.
