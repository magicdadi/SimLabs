# SimLabs 0.4.37 acceptance

The bundle identifies seven Death Knight runeforges by cross-checking the pinned SimulationCraft Death Knight module and Live/PTR enchant tables. The catalog records both table hashes and the class module hash. The class check supports numeric enchant IDs and canonical SimulationCraft runeforge names.

Top Gear and the item editor show eligible runeforges for Death Knights. An incompatible saved Top Gear selection is skipped with a warning. An incompatible single-character import or explicit custom drop is rejected before queueing. A valid named runeforge stays on gear when the preserve-existing option is selected. Explicit replacement writes the new enchant ID. Offline gear tooltips show the class requirement. Advanced and ambiguous multi-actor imports use their existing native validation path for class eligibility.

A controlled native run compared Fallen Crusader with an empty enchant on a Frost Death Knight and on a warrior. The Death Knight's result changed and the warrior's result was identical. See the release verification report for packaged desktop and portable checks. The installer is unsigned. Profession requirements and exact effect amounts remain open.
