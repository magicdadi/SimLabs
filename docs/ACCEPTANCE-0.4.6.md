# SimLabs 0.4.6 acceptance

Top Gear now enumerates gem-count multisets across interchangeable sockets instead of all socket assignments. Gem IDs/ranks remain distinct, so different gems with the same color are still compared. Existing fixed gems and per-slot selection restrictions remain enforced. Native socket-bonus metadata and explicit placement-sensitive flags retain separate placements where necessary. Socket metadata is extracted from the pinned native item table.

A meta occupies one socket. With Always Use enabled, four sockets and three colored gem choices plus one selected meta generate ten unique alternatives: one meta plus every multiset of three colored gems. An imported fixed meta likewise leaves three sockets. When Always Use is off, no-meta alternatives remain allowed by the existing control semantics; no candidate can equip multiple Eversong metas. The equipped baseline is measured separately and equivalent placements of it are not added as an extra alternative.

Top Gear's fixed configuration/permutation/branch/per-item enhancement and consumable/effect quotas have been removed. Gem generation is lazy and native execution stays batched and cancellable. Counting runs in the worker and periodically yields; large searches can take time to count. Resource controls and physical gear/gem validity remain. Large runs still consume CPU, RAM and disk, and final results are retained in memory/history; this is not an unlimited-memory or out-of-core service. The separate Stat Optimizer grid validation is unchanged.

Runtime calibration now measures a real batch of four native profilesets at 500 iterations rather than dividing a single 20-fight startup over every candidate. Fixed startup is charged per batch. Precision-work estimates use that sample; pending counts clear old estimates. Screening is explicit, including in Casual mode; exhaustive requests are not silently reduced to finalists.

77 backend tests cover the new ten-combination count, fixed meta, per-slot/placement-sensitive cases, a count beyond the old 50,000 limit, startup amortization, native execution across batches and prior engine/updater/workshop behavior. Desktop acceptance verifies 11 total setups (ten alternatives plus equipped), an available runtime estimate and ten actual native results. Workshop regressions also pass. Versioned release verification records packaging and offline checks after execution.

No production update feed or GitHub publishing was configured. Windows is unsigned; macOS/Linux and a pristine Windows VM are not claimed tested.
