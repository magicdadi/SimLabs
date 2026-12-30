# SimLabs project status — 0.5.8, 2026-12-15

The Windows feedback folder passed the offline desktop workflow with isolated user data. See [0.5.8 checks](ACCEPTANCE-0.5.8.md) for progress and timing, [0.5.7](ACCEPTANCE-0.5.7.md) for Droptimizer rankings and [0.5.6](ACCEPTANCE-0.5.6.md) for DPS comparisons.

Next priorities are easier reruns from history, clearer report storage and cleanup, and testing large searches across more specs. Check seasonal drop availability against the [loot coverage notes](DROPTIMIZER-LOOT-COVERAGE.md). Live Armory verification needs a developer app. Clean Windows testing, signing and hosted updates remain open. Publishing is deferred.

## Historical snapshot from 0.4.22

The step numbers and next-step recommendations below describe that older build.

The core Windows offline application is implemented and has been delivered in installable and portable builds. This is a working product undergoing workflow, data and presentation refinement. It is not yet complete against every requirement in the original full brief, and complete Raidbots parity is not claimed.

| Area | Current state |
| --- | --- |
| Local execution | Real bundled SimulationCraft, native profilesets, progress, queue, cancellation, timeouts, CPU/concurrency controls and deterministic CLI parity checks. Runtime does not require developer tools or a simulation server. |
| Character and gear | Checked addon import, recoverable drafts, offline saved snapshots, equipped/bags/vault parsing and talents; complete pinned catalog audit for 110,029 live / 110,689 PTR equipment IDs, with class/armor filtering. Crafting, gems, enchants, tier edits and crest planning exist; their remaining seasonal audits are explicit roadmap steps. |
| Simulation modules | Quick Sim, Top Gear, Advanced, Droptimizer and a grid-based stat optimizer execute real simulations. Legacy Gear Compare/Stat Weights remain available from the overview as requested. |
| Reporting and presentation | Measured rankings and uncertainty, compact icon differences, full equipment pane, persistent offline portraits, actual runtime, native base-stat hovers and separate enhancements. 20,808 bundled images plus a validated persistent cache. Shared Lato/charcoal styling, keyboard navigation and saved 80–200% sizing. Casual/Nerd preserves chosen precision. |
| Persistence and distribution | Recoverable local jobs, history and saved artifacts, reruns and exports; Windows installer, portable ZIP, corresponding source and license notices. 142 backend tests and versioned native/desktop/offline/package evidence. Installer execution and clean-VM acceptance are not claimed. |

Roadmap steps 01–07 and 09–14 are complete within their documented acceptance scope. Step 08 is partial: session-only Battle.net import is implemented and tested with fixtures, but live authenticated acceptance needs a developer application the owner does not have. **Step 15 — Consumable coverage and safety — is next.** See [the ordered roadmap](SIMLABS-IMPROVEMENT-ROADMAP.md) and [0.4.22 acceptance](ACCEPTANCE-0.4.22.md).

## Remaining work against the full brief

1. **Production release/update service.** The signed updater, rollback and release workflow exist and are tested with fixtures. A production release host, signing key/public trust configuration, publishing permissions and a configured bootstrap build are still required. GitHub publication was explicitly deferred by the owner. Public distribution and automatic maintenance are not enabled.
2. **Platform and release validation.** Native macOS and Linux workflows are supplied but have not been executed here. Windows has packaged and extracted portable tests, not a pristine-VM or broad hardware matrix. Signing, installer execution and wider release hardening remain. The 14-scene automated accessibility audit and keyboard checks do not constitute full accessibility certification.
3. **Game data and workflow completeness.** Item search covers the pinned engine snapshot rather than every future live item. Droptimizer does not yet guarantee complete retail sources or verified seasonal reward tables. Crafting/upgrade rules, consumables, buffs, talent comparisons and specialized mechanics have separate upcoming audits. Seventeen equipment IDs per mode and some spells retain artwork placeholders. Tooltip effect scaling and set activation remain unverified. New portraits or unbundled artwork need an initial optional network lookup or a local image.
4. **Remaining parity and stress testing.** The ordered roadmap lists remaining setup, editor, recommendation and reporting differences. Large planning/ranking work now streams in batches and pages; there is no total-combination cap. Hardware time, storage and memory remain practical limits, without a strict OS-enforced process ceiling. More classes/specs and large searches need user/hardware coverage. Stat optimization finds the best sampled grid point rather than an exact attainable item set or continuous optimum.

Continue with step 15 and the ordered data/workflow audits. Publication and production automatic updates stay deferred until the owner requests them. See SIMLABS-IMPROVEMENT-ROADMAP.md for execution order and AUTOMATIC-UPDATES-SETUP.md for the later release-service prerequisites.
