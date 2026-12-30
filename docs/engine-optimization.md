# Faster comparisons without losing useful upgrades

Keep exhaustive simulation as the reference. Optimize candidate generation and scheduling first. Treat screening as a separate, opt-in trade-off. Running the finalist at 0.05% target error does not establish that the best setup survived earlier rounds.

## What the evidence supports

Raidbots describes repeated passes that spend more fights on competitive setups. Gems and enchants are difficult because many choices yield similar DPS and survive screening. Its documentation does not establish the current server hardware or a reproducible local speed target. [Smart Sim](https://support.raidbots.com/article/55-smart-sim) and [gem and enchant costs](https://support.raidbots.com/article/64-why-do-gem-enchant-sims-take-so-long) explain the approach.

SimLabs already counts compact gem layouts, streams profilesets in batches, and uses SQLite for large rankings. Adaptive Droptimizer starts with 80 fights, then 500, then final precision for survivors. Adaptive Top Gear uses a fixed shortlist and can discard contenders whose error ranges overlap. The ordinary Top Gear screening path already has an overlap check. See [planning](../src/core/gear.mjs), [execution policy](../src/core/runtime.mjs) and [ranking passes](../src/core/service.mjs).

Existing Windows measurements compare native worker sizes with detailed reporting enabled. Times are per run, using medians for three repeats. These are historical 0.5.22 observations on this machine.

| Workload | Default scheduling | One thread per profileset | Difference |
| --- | ---: | ---: | ---: |
| [24 setups, 8 threads, 100 fights of 300 s](benchmarks/0.5.22-a.jsonl) | 4.533 s | 3.323 s | 27% less time |
| [36 setups, 12 threads, 500 fights of 60 s](benchmarks/0.5.22-b.jsonl) | 5.967 s | 4.427 s | 26% less time |
| [8 setups, 8 threads, 0.05% target, one run](benchmarks/0.5.22-d.jsonl) | 83.626 s | 84.911 s | 1.5% slower |

The first two workloads already qualify for the current parallel mode. The third is too small a sample to justify expanding that mode to long precision runs.

## Preview benchmark on Windows 0.5.26

Run `node scripts/benchmark-preview.mjs` to repeat the seven-socket warrior case. The request has fourteen selected gems, one required diamond, maximum colors and two ring enchant choices. The benchmark checked all 42 counts against 5,824 alternatives. The first count took 489 ms including worker startup and catalog loading. With the worker running, 20 distinct cache keys took 3.68 ms median and 7.52 ms at the 95th percentile. The keys differed by profile comments to keep the candidates identical. The 21 precision-only cache hits took 0.058 ms median and 0.112 ms at the 95th percentile.

These measurements cover the preview worker boundary. They exclude renderer debounce, IPC, painting, ETA calculation and native combat simulation. The cold result is one observation. Measure a real mixed-gear profile before generalizing. For this case the 60 ms UI delay alone outweighs recounting once the worker is warm. Prioritize preserving visible counts on precision edits and reducing native fight time over another layer of caching.

## Priority order

1. **Measure the full request.** Record preview, generation, process startup, baseline, candidate fights, report parsing, ranking writes, and peak memory separately. For a matched Raidbots comparison, capture engine commit, actual generated input, buffs, talents, duration and variation, effective threads, candidate count, total fights, pass precision and elapsed time. Separate queue time from processing. Compare actual wall time against actual wall time. Report a mismatch when settings differ. Use [Bloodmallet's input generators](https://github.com/Bloodmallet/bloodytools) as inspiration for repeatable trinket and stat fixtures.
2. **Reuse exact counts.** The [preview cache](../src/main/preview.mjs) already stores 80 completed previews across precision edits. Measure cache hits and repeated in-flight requests first. The [renderer](../src/renderer/App.tsx) clears the last count and waits 60 ms even on a hit. Keep the confirmed count visible during precision-only changes, refresh the ETA separately and coalesce identical pending requests. Include engine and data revisions, profile, gear, all restrictions, talents, consumables and every option affecting legality. Recompute time estimates on every precision change. Keep cancellation and stale-response checks. Differential-test against enumeration on small fixtures including meta sockets, unique limits, crafted stats, set bonuses and the equipped baseline. Require identical counts. Target under 100 ms at the 95th percentile for warm edits.
3. **Tune each pass independently.** Start with `node scripts/benchmark-workers.mjs 8 24 100 300 5 0`. Compare worker sizes and batch sizes around multiples of the available thread budget. Measure startup and repeated baseline costs, CPU contention and resident memory. Try batches of 48, 96 and 192 on 8 and 12 threads. Preserve memory and thread guards, deterministic profiles and the fallback for untested builds. Native [SimulationCraft profilesets](https://github.com/simulationcraft/simc/wiki/ProfileSet) already provide baseline and variant execution. Avoid treating worker count as extra CPU capacity.
4. **Keep close contenders.** Borrow the staged budgets from [Optuna successive halving](https://optuna.readthedocs.io/en/v4.9.0/reference/generated/optuna.pruners.SuccessiveHalvingPruner.html). For Top Gear, test retaining every candidate whose upper uncertainty bound reaches the strongest lower bound, with a minimum finalist count. Keep unknown-error rows. Fall back to full precision when most candidates overlap. Use fresh final seeds and remeasure equipped alongside finalists. Repeated comparisons and noisy early leaders can still bias selection. Label preliminary rows and never promise a guaranteed winner. Keep fixed shortlists explicitly optional.
5. **Improve the ETA.** Use local throughput and survival fractions by encounter, character spec, workload type, worker size and pass. Show a range until measured samples exist. Update after each batch and include an all-survive upper estimate. Track median absolute percentage error separately for short runs and large searches.

## Proposed acceptance tests

- Run at least five timed repeats per workload, alternating order. Cover Quick Sim, close gem mixes, large gear swaps, raid drops, proc trinkets, multiple targets, and both sides of the 1,000-row storage threshold. Report median and tail latency, peak RAM, disk growth and cancellation latency.
- For exact changes, require identical legal candidates, requested precision, baseline handling and report fields. Check DPS differences against independent repeat variability. Reject a default scheduler change unless representative workloads improve by at least 10% with no material memory or latency regression.
- For screening, compare 30 independent seed sets per small fixture with exhaustive high-precision runs. Record the DPS lost by choosing the screened winner using independent reference scores. Track missed real upgrades, ties and finalist counts. Investigate any loss above 0.1% or any dropped clear winner. Treat unresolved reference ties separately. Thirty trials are a smoke test, not a statistical guarantee.
