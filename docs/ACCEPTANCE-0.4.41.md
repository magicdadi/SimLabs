# SimLabs 0.4.41 acceptance

New reports display measured effects beneath equipped item details. Damage uses native player action records that name a single equipped item ID. Buff uptime uses a native item link or a spell ID that matches a single equipped item effect. Duplicate item IDs, ambiguous matches, and external buff sources are excluded where they prevent attribution. Only the equipped simulation supplies these observations. A detailed simulation of an alternative can produce its own measures.

The native test checks Voracious Heart of Ula'tek uptime and Perfected Guillotine DPS. The offline desktop report check opens the equipped tooltips and confirms that the comparison omits the equipped run's measurements. The figures describe the specific fight and its iterations. Static proc amounts still depend on separate effect data. See the release verification report for packaged checks. The Windows installer is unsigned.
