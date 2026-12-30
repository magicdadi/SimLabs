# SimLabs 0.4.35 acceptance

Quick Sim and gear-comparison preflight use the item’s equipment class, inventory type and subclass when validating an imported permanent enchant. Equipped gear and selected bag or Vault items are checked. Unknown enchant IDs and a mismatched catalog build are deferred to the engine with a warning. Advanced scripts keep their existing native validation path.

Droptimizer retains compatible destination enchants. When the equipped enchant cannot be applied, the preview explains which replacement is simulated without it. A conflicting explicit enchant in a custom drop produces an actionable error.

`tests/preflight.test.mjs` exercises the same scope on a bow and a melee weapon, selection of a bag item, the preview worker, submission without queueing, and compatible and incompatible Droptimizer replacements. `scripts/test-enchant-eligibility-ui.mjs` checks the Top Gear picker, item editor, and Quick Sim error and recovery. The Windows portable check runs a real simulation offline from an extracted copy outside this workspace.

See `release/verification-0.4.35.json` in the delivery folder for recorded release checks. The Windows installer is unsigned. A clean Windows VM, GitHub publication, and production automatic updates remain outside this release. Wider enchant requirements and tooltip details remain in the [roadmap](SIMLABS-IMPROVEMENT-ROADMAP.md).
