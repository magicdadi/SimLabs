# SimLabs 0.4.32 acceptance

Top Gear uses bundled socket types and gem property masks to filter the pool before generating combinations. Tinker, Primordial, Fragrance, the three Singing Citrine types, and Reshii Fiber use their matching gem families. Ordinary sockets use the ordinary choices in a mixed pool. If a socket has no eligible choice, it keeps the imported gem or stays empty.

Native simulation verified two setups for Cyrce’s Circlet. Only the Thunder Citrine changed between them, while Sea and Wind Citrines stayed in their respective positions. Ordinary Lapis filled the regular sockets in both setups. An additional planner test checked that a global ordinary pool preserves an imported Fiber and leaves unfilled special sockets empty.

The enchant pass now preserves the original gem input. The desktop test shows a single alternative when a global Lapis pool can fill ordinary sockets while the Fiber and Circlet stay equipped.

The source for the accepted special masks is the pinned [SimulationCraft socket enum](https://github.com/simulationcraft/simc/blob/710c2408bfd3ae4df71b8cd55cdf01f63fd6c926/engine/dbc/data_enums.hh) and the gem property masks bundled in `resources/data/customization.json`. Native effect verification here covers Cyrce’s Circlet. Wider legacy socket and individual effect verification is still open.
