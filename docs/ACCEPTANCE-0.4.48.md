# SimLabs 0.4.48 acceptance

Equipment tooltips use a bundled effect description as a reference when the item tooltip omits a spell that SimulationCraft resolves for the displayed variant. The match uses the spell ID and its trigger. References show the source item level, since role adjustments and item scaling can change the amounts.

Offline desktop acceptance checks Void Eruption on the Jade Warlord helm with bonus 14049 and confirms that the Aqirbane Reliquary keeps its own effect descriptions. The backend check verifies selection by spell, trigger and reference level and excludes secondary spell links.

Updater, integration and ranking tests clean up their temporary fixtures when they finish. A full backend run checked that those temporary directories were removed.

The Windows installer is unsigned. Verification covers the packaged app and portable ZIP.
