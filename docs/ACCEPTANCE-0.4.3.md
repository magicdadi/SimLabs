# SimLabs 0.4.3 acceptance — 2026-10-30

Report redesign uses the owner-supplied Raidbots screenshot. The supplied live report could not be loaded by the available web/browser tools; no claim of inspecting its interactive behavior is made.

The landing view shows the highest measured DPS setup when it beats equipped gear, a full equipment pane and yellow changes from the equipped baseline. Users can inspect any ranking or return to equipped. Each row includes changed item icons with the existing WoW-style hovers and the effective flask/food selection. Gems, enchants, recrafts, tier changes and item levels compare actual equipment directives. Consumable-only alternatives retain equipped gear. No recommended consumable is substituted for unreported engine data.

Portraits use the same persistent identity and artwork cache as the character view, including manually imported images. Actual whole-job wall time includes preparation and all simulation batches/stages; it is distinct from fight duration. Older reports use saved timestamps and native JSON gear/consumable data. Selected DPS, error, iterations and range belong to the same measured setup. The damage/resource detail tabs explicitly describe the equipped baseline; detailed simulation of a chosen ranking retains its consumables.

Resources show average used/lost per fight, wasted incoming resource at the cap and remaining at fight end, with definitions. Damage tables use spell icons; 2,379 spell/effect entries are bundled. Missing future icons can be downloaded by public spell ID and cached; first retrieval needs connectivity. No profile upload is required.

66 backend tests cover the report mapping, exact changes, resource totals, runtime fallback and offline spell cache in addition to native engine, updater, crafting and customization suites. Dedicated desktop acceptance runs real multi-batch Top Gear and checks all 16 equipment slots, yellow changes, saved portrait offline, all displayed damage icons, item tooltips, ranked flask/food, baseline switching, readable resources, casual/Nerd modes and selected-food preservation in a real detailed rerun. Workshop and delivery verification are recorded in release/verification-0.4.3.json after execution.

The source, portable and installer are delivered locally. Production update publication remains deferred. Windows binaries remain unsigned; no pristine Windows VM or native macOS/Linux execution is claimed.
