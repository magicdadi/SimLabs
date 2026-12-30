# Omnium Folio live/PTR compatibility (0.4.11)

Reproduced with the bundled SimulationCraft commit 710c2408bfd3ae4df71b8cd55cdf01f63fd6c926: the live warrior example initializes with ptr=0, but ptr=1 fails to find expansion talent 136814.

The matching source trait_data.inc and trait_data_ptr.inc use different entry IDs for identical rune spell identities:

| Rune | Live entry | PTR entry | Shared spell |
| --- | --- | --- | --- |
| Overload | 136814 | 141201 | 1279614 |
| Residual Energy | 136824 | 141200 | 1279615 |
| Echoes | 136826 | 141199 | 1279616 |

The native expansion-trait parser supports symbolic rune names. Generated non-Advanced inputs and generated profileset overrides now use rune_of_overload, rune_of_residual_energy and rune_of_echoes, preserving rank suffixes. This works with either trait table and preserves the actual effects. The imported raw text remains unchanged in history. UI and comparison planning canonicalize the equivalent IDs so a PTR import cannot accidentally retain two choices in the same row. Unknown rune IDs remain unchanged and still receive real engine validation.

Advanced input is kept verbatim. For a manually authored Advanced PTR script, use the symbolic names above or the matching PTR entry IDs.

Tests: six native initialization/DPS checks (three runes, live and PTR); PTR Top Gear baseline and two row-five alternatives; import preservation and directive-only normalization. The pin-matched engine source is bundled with the application.
