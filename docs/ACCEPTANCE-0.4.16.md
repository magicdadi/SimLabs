# 0.4.16 acceptance scope

Roadmap step 06 completes its implementation and measured stress criteria in this build. Steps 01–06 are complete; step 07 is next. This is not a claim of full Raidbots parity or unlimited hardware capacity.

## Behavior

- Runs above 1,000 alternatives persist every measured row in local SQLite. Database writes, indexed sorting, filtering, source grouping and exports execute in a worker. The application retains the best 100 rows for report summaries; this is a preview size, not a simulation limit. Smaller runs and old reports remain readable through the same paging API.
- Rankings show fixed pages of 25 rows. Search covers all stored rows, not only the preview; equipment inspection and detailed reruns resolve the selected saved directives. The casual-mode gear button is visible again.
- Large-run batch metadata retains 20 recent records plus aggregate measured timing; every batch record is appended to batches.jsonl. Native per-batch input, JSON, HTML, logs and invocations remain intact. Screening retains the same minimum-plus-overlapping-interval rule and pages its finalists instead of materializing them all.
- CSV and normalized JSON exports include every measured row for the displayed stage. The full ZIP archive streams files and includes the database, batch manifests, original request and native artifacts. yazl 3.3.1 supports ZIP64; this release tested ordinary-sized archives and did not physically test a >4 GB archive. Native JSON inspection refers to the first saved batch; full per-batch native output is in the archive.
- Report refresh no longer reads the whole process log. Raw artifact previews read at most 1 MiB, identify truncation and preserve the complete saved file. Error edit-copy uses the original full generated input, subject to the existing 5 MB editor limit.

## Measured evidence

- tests/ranking-store.test.mjs checks deterministic sorting, literal search, source groups against the existing reference summary, screening retention, transaction rollback, reopened data, complete JSON/CSV and a real 1,001-alternative native run. The native fixture uses two iterations and two-second fights to test execution/storage, not decision precision.
- The 200,000-row storage fixture used about 6.2 MB additional main-process heap, a largest sampled main-event-loop gap of 69 ms, and about 14.7 seconds for writes, paging and CSV export in the initial full-suite check. It produced a 67,379,200-byte database and 7,666,779-byte CSV. This fixture is not 200,000 native simulations. Machine-dependent current values are recorded in .test-output/ranking-stress-benchmark.json.
- tests/archive.test.mjs checks archived original files, nested Unicode paths, the ranking database and self-inclusion rejection.
- scripts/test-ranking-pages-ui.mjs uses the actual 1,001 native measurements and checks fixed row counts, page navigation, search/inspection beyond the first 100 and no renderer exceptions. scripts/test-report-ui.mjs checks real native report icons, cached offline portrait, item hovers, consumable highlights, casual/nerd modes and detailed setup reruns.
- Versioned release/verification-0.4.16.json records final backend/build/package/offline-portable checks and artifact hashes. No clean-VM, installer execution, macOS or Linux acceptance is claimed.

## Practical limits and deferred scope

No total-combination hard cap is introduced. Native CPU time and disk usage still grow with work and retained artifacts; disk exhaustion fails visibly. Planning counts enumerate legal combinations and can be slow for enormous searches. Native report parsing remains bounded by the configured batch size (at most 500); choosing a smaller batch can lower per-batch peaks. Archive metadata grows with file count even though file contents stream. Old giant job.json files are not automatically migrated and can still be costly to open; new large runs use the new format. Hardware ceilings and a million native alternatives at production precision have not been certified. Production updates and GitHub publication remain deferred.

Implementation references: node:sqlite documentation for the pinned Node runtime (https://nodejs.org/docs/latest-v24.x/api/sqlite.html) and yazl upstream API (https://github.com/thejoshwolfe/yazl). No seasonal game rules changed.
