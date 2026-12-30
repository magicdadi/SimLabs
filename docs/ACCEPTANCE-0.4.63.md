# SimLabs 0.4.63 acceptance

## Droptimizer selections

Each source tile keeps its settings and item exclusions during the app session. Individual raid tiles each have their own setup. Returning to a tile restores its difficulty, reward, grouping and exclusions. Changing tiles clears the temporary item search and the included/excluded filter. The current character export determines which saved talent loadout can be selected.

Search works by item name, ID, encounter and reward source. Include Shown and Exclude Shown apply only to the current filter. Include All Items and Exclude All Items cover the eligible items in the selected source or encounter. The live count shows which scope is affected. Use Space on an item's checkbox to toggle inclusion. Focus an icon to open its tooltip, use Down Arrow to enter it, and press Escape to dismiss it.

Droptimizer can run a custom item by itself after every catalog item is excluded. The native fixture covers the worker preview, source eligibility, queued execution and the one resulting replacement. The desktop regression switches source tiles, restores one selected raid item at the original Vault level, filters by ID, uses the keyboard and confirms that another source has an independent selection.

The reference documents one-at-a-time replacement and paired-slot comparisons. SimLabs keeps that comparison model. [Raidbots Droptimizer guide](https://support.raidbots.com/article/59-droptimizer-how-does-it-work)

The installer payload and offline portable launch are recorded in `release/verification-0.4.63.json`. The Windows installer is unsigned.
