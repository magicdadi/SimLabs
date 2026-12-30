# SimLabs 0.5.22 | Ranking accuracy and simulation throughput

## Decision

Keep SimulationCraft as the combat model. Put the optimization effort into how SimLabs schedules simulations, proves two setups equivalent, measures uncertainty and spends the next fight. Preserve exhaustive mode as the reference. This release changes scheduling for short comparisons and audits final DPS margins. It leaves combat rules, the APL, the fight distribution, target error, iteration limits and the user's candidate selection intact.

**What we can support today** — On the example Fury Warrior, eligible short batches took 22–27% less elapsed time. The five-minute 0.05% comparison had no speed gain. There was no matched live Raidbots run, no claim of cloud parity, and no evidence yet for generalizing to every specialization.

## What Raidbots publishes

- [Smart Sim](https://support.raidbots.com/article/55-smart-sim) describes increasing precision across three stages, with margins of 1%, 0.2% and 0.05%. The public description does not establish every threshold or the current production implementation.
- [SwiftSim](https://support.raidbots.com/article/63-swift-sim) describes distributing larger jobs across two 32-core workers. That hardware comparison is a historical public description. Our test machine has eight physical cores and sixteen logical threads.
- [Sidegrades](https://support.raidbots.com/article/61-top-gear-sidegrades) explains the practical importance of overlapping results. [Gem and enchant comparisons](https://support.raidbots.com/article/64-why-do-gem-enchant-sims-take-so-long) explain why so many similar candidates survive screening. A fixed top-ten cut can be particularly risky here.
- [SimulationCraft profilesets](https://github.com/simulationcraft/simc/wiki/ProfileSet) can split an existing thread budget among workers. The profileset [implementation](https://github.com/simulationcraft/simc/blob/1b05a8134b08ca7ca6eb504fb2b7c8676ed0ce3c/engine/sim/profileset.cpp) resets each profileset seed, disables detailed candidate reports and changes native progress output. A fixed parent seed alone does not produce paired fights. [Statistical settings](https://github.com/simulationcraft/simc/wiki/StatisticalBehaviour) distinguish a stopping target from the maximum number of fights.

## Local measurements

Ryzen 7 5800X3D, Windows x64, bundled SimC 1210-01 at 1b05a813, example warrior, Patchwerk, one target. Each batch has one equipped baseline plus helmet variants with item level 310 + (index modulo 25). B includes repeated variants to test scheduling. These are artificial workload fixtures. We kept the same native output requests, changed worker scheduling, and reversed run order on alternating repeats. Timings include native startup and report generation, excluding desktop rendering, queueing and planning. Other applications were not isolated. A and B may have had background load near their boundary. The table compares full reports. The two-repeat median is the midpoint.

| Test | Threads | Setups | Fight | Fights per setup | Repeats per schedule | Sequential | Parallel | Elapsed reduction |
|---|---:|---:|---:|---|---:|---:|---:|---:|
| A | 8 | 24 | 300 s | 100 fixed | 3 | 4.533 s | 3.323 s | 26.7% |
| B | 12 | 36 | 60 s | 500 fixed | 3 | 5.967 s | 4.427 s | 25.8% |
| C | 8 | 16 | 60 s | 0.2%, cap 3,000 | 2 | 13.531 s | 10.566 s | 21.9% |
| D | 8 | 8 | 300 s | 0.05%, cap 100,000 | 1 | 83.626 s | 84.911 s | −1.5% |

One thread per setup won A. Two threads per setup took 3.538 s median. Disabling detailed reports reduced file size but gave no reliable extra speedup, so we kept the detailed reports. D had a single wave of workers and is only a pilot. Long comparisons stay on the previous schedule pending further evidence.

| Test | Mean DPS, sequential / parallel | Mean reported standard error | Matched rows outside approximately 1.96 combined standard errors |
|---|---|---|---:|
| A | 256,752 / 256,776 | 622 / 618 | 6 of 72 |
| B | 311,913 / 311,997 | 795 / 800 | 2 of 108 |
| C | 311,505 / 311,550 | 323 / 326 | 1 of 32 |
| D | 255,544 / 255,536 | 64.90 / 64.98 | 1 of 8 |

The last column uses the absolute difference divided by the square root of the sum of squared standard errors as a diagnostic under an independence approximation. The 10 of 220 tally is compatible with ordinary Monte Carlo scatter. It does not prove equivalence or establish a probability of selecting the correct winner. These comparisons include repeated setups and adaptive stopping.

All C rows hit 3,000. In C, 28 of 32 sequential and 29 of 32 parallel rows exceeded the target DPS margin. In D every candidate reached 0.05%, using 9,008–9,310 fights sequentially and 9,001–9,401 in parallel. Both selected Item007. The first-place lead changed from 181 to 259 DPS. Shorter tests sometimes picked different leaders, even between repeats on the same schedule. A separate 40-helmet adaptive Droptimizer regression also changed leaders against exhaustive mode. No early discard showed positive DPS in that particular rerun. The reference run itself has noise.

## What shipped

1. Eligible Top Gear, Droptimizer and stat-distribution passes use one thread per setup within the existing reservation. This includes short screening passes before long final precision runs. Settings → Local Compute permits opting out.
2. The switch requires the tested engine version, Live single-target Patchwerk, 2–12 reserved threads, at least eight rows and two waves, at least 90% worker occupancy across waves, at most 3,000 configured fights and at most 180,000 configured fight-seconds per candidate. A free-memory check reserves a heuristic 2 GiB plus 256 MiB per worker. This is not a memory limit. Custom precision or deterministic directives and several debugging options retain the original schedule. Other workloads need separate benchmarks.
3. Progress uses completed profilesets for parallel work. Batch records retain worker counts. Missing, duplicate, unexpected or invalid candidate results stop ranking. The final DPS audit counts excessive or unknown margins across all batches, including disk-backed rankings. It excludes screening rows. A different stopping metric can explain elevated DPS error for some roles.
4. Exhaustive runs still evaluate all legal candidates. Existing optional screening and shortlist modes still have selection risk. No new heuristic discards are enabled.

## Research queue, ordered by expected value

### 1. Reuse exact work safely

Cache normalized candidate inputs within one request, fan each result back out to its item sources, and charge costs separately for each legal path. Scope signatures to the engine binary, local data, patch, character, APL, talents, final equipment, encounter, buffs and precision. Reuse only provably identical directives first. Verify that candidate labels, physical item identity, paired slots, special gems, procs, sockets, and all economics survive. Never infer equivalence from item level, a gear score or total secondary ratings alone. The current gem optimizer already merges interchangeable socket arrangements and selected proven stat signatures. Benchmark unique native input counts before extending it.

### 2. Give close leaders independent confirmation

On large pools, selecting the highest noisy mean can overstate the winner. Reserve a fresh final comparison of equipped and unseparated leaders after screening. Report the DPS gap, uncertainty and a tied group. Keep discovery data separate from confirmation. Do not force a winner when a cap binds. A 0.05% margin at 250,000 DPS is 125 DPS per setup. Two independent estimates with that margin have an approximate 177 DPS difference margin at the same confidence level. The existing overlap display uses the more conservative 250 DPS sum. Neither is a simultaneous guarantee over thousands of candidates.

### 3. Allocate fights according to decision uncertainty

Prototype multi-stage elimination against the best defensible lower bound. For Top Gear keep every contender whose upper bound can still win, plus unknowns. For Droptimizer preserve all plausible upgrades against equipped and leaders per source, so one exceptional item cannot erase an entire raid. Handle repeated looks and many candidates explicitly. For a first experiment predeclare a small number of fixed-sample looks and allocate an overall error budget across candidates and looks. A normal approximation with estimated variance remains approximate. Only use stronger guarantees after checking distribution assumptions. Compare [Track-and-Stop](https://proceedings.mlr.press/v49/garivier16a.html), [LUCB](https://proceedings.mlr.press/v76/huang17a.html) and [time-uniform confidence sequences](https://projecteuclid.org/journals/annals-of-statistics/volume-49/issue-2/Time-uniform-nonparametric-nonasymptotic-confidence-sequences/10.1214/20-AOS1991.full). Their proofs do not automatically transfer to SimC fight samples.

### 4. Reduce variance in near-tied gem comparisons

Test paired combat random streams in a separate native research build. Record DPS differences per fight and estimate their variance directly. Shared fight durations, crit rolls and proc streams can reduce variance when the two runs remain positively correlated. Haste, proc timing and priority changes can desynchronize events. [Simulation research on event ordering](https://pubsonline.informs.org/doi/10.1287/opre.47.3.476) explains that risk. The present JSON summaries have no paired observations. Reject the method if it biases marginal results or fails to reduce variance per second. Under stable independent sampling, halving a margin takes roughly four times the fights. Moving from 0.2% to 0.05% takes roughly sixteen times the fights.

### 5. Cut initialization and avoid repeated samples

Measure process startup, baseline reruns, serialization, HTML, SQLite and peak memory separately across batch sizes 25, 50, 100, 200 and 500. Prototype incremental accumulation of disjoint fixed-sample chunks using counts, means and sums of squared deviations. Preserve independent confirmation and never count a repeated seed twice. A persistent native worker or a compiler profile-guided build should face the same correctness suite before adoption. Never enable unsafe floating-point optimizations or replace full combat with predicted stat scores.

### 6. Establish the comparison we can publish

Use matched engine revisions, exported inputs, APL, gear, fight settings and precision. Cover melee, ranged, pets, haste breakpoints, proc trinkets, close gem swaps, clear upgrades, dungeons, target counts, and multiple CPU classes. Randomize test order. Separate queue delay from compute time. Measure wall time, peak memory, total fights, target attainment, top-group retention, lost DPS against an independent high-budget reference, positive-drop recall and false upgrade calls. Track losers as well as winners. If a reference cannot separate two setups, record a tie. Show distributions and uncertainty across repeats. Require predefined noninferiority tolerances before switching defaults. With zero independent misses in 300 comparable trials the one-sided 95% upper miss-rate bound is still about 1%. Do not count 300 correlated candidates from one run as 300 trials.

## Reproduce

Run from the project root in PowerShell. Each benchmark writes only disposable scratch data plus redirected output. Each JSONL row includes wall time, actual iterations, candidate means and standard errors. A includes extra reporting and worker-size controls. The original measurements are in docs/benchmarks/0.5.22-a.jsonl through 0.5.22-d.jsonl.

~~~powershell
$env:SIMLABS_BENCH_PAIR = ''
node scripts/benchmark-workers.mjs 8 24 100 300 3 > a.jsonl
$env:SIMLABS_BENCH_PAIR = '1'
node scripts/benchmark-workers.mjs 12 36 500 60 3 > b.jsonl
node scripts/benchmark-workers.mjs 8 16 3000 60 2 0.2 > c.jsonl
node scripts/benchmark-workers.mjs 8 8 100000 300 1 0.05 > d.jsonl
node scripts/summarize-workers.mjs a.jsonl b.jsonl c.jsonl d.jsonl
~~~
