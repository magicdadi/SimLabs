# SimLabs 0.4.33 acceptance

Top Gear validates known permanent enchants for each candidate using the bundled equipment class, inventory type and subclass restrictions. When a selected enchant cannot apply to a candidate, that item keeps its existing enchant. The comparison picker reads the selected contenders, including both ring slots in the shared ring group. The item editor applies the same checks to explicit changes and item swaps.

The desktop check started with a melee weapon equipped and a bow in the bags. Sun Scope appeared when the bow was selected for comparison. It disappeared when the bow was deselected and stayed out of the melee item's editor. Native runs retained Sun Scope on the bow and ran the compatible melee enchant on the warrior's weapon.

Some older enchant IDs have multiple restriction records. Preflight considers each record when checking a slot, while the planner uses the record that matches the item. The broader enchant rank, scroll and character stat restrictions audit is tracked in the [roadmap](SIMLABS-IMPROVEMENT-ROADMAP.md). Eligibility in this release uses the pinned [SimulationCraft permanent enchant data](https://github.com/simulationcraft/simc/blob/710c2408bfd3ae4df71b8cd55cdf01f63fd6c926/engine/dbc/generated/permanent_enchant.inc).
