# SimLabs 0.4.38 acceptance

The generator joins the bundled SimulationCraft enchant tables to the matching WoW SkillLine export in each game-data mode. It records both sources and their hashes. Live and PTR each have 26 profession-gated enchant IDs across eight expansion-specific skill lines. These include Pandaria Inscription at 50 for Secret Tiger Fang Inscription and Midnight Engineering at 1 for R0CKY.

Top Gear, the item editor, and offline item tooltips show the skill name and required rank. Setup preview warns about known profession requirements on imported gear, selected enchants, and custom loot. Character eligibility is advisory because the profile’s generic profession rank cannot identify a specific expansion skill. The tooltip and preflight also recognize the covered canonical SimulationCraft enchant names.

See the release verification report for the native test and packaged desktop checks. The Windows installer is unsigned. Exact effect amounts and automatic verification of a character’s expansion skill rank remain open.
