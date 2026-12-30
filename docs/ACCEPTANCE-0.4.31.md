# SimLabs 0.4.31 acceptance

Top Gear tracks required gems while assigning sockets. When the remaining choices cannot satisfy the selected diamond or specific gem requirement, the planner skips that branch before building item variants. Fixed gems can satisfy the requirement. Whenever a meta gem is used, it occupies one socket. Per-slot pools and placement-sensitive sockets keep their own choices.

A repeated local benchmark used eight synthetic sockets, ten regular gem choices and one required diamond. Median enumeration and input hashing took 6,178 ms before the change and 3,017 ms afterward on this test PC. Both versions generated 11,440 alternatives with the same SHA-256 for the ordered override text. These timings measure planning for this workload. SimulationCraft runtime depends on the selected encounter, iterations and hardware.

The new regression compares early pruning with exhaustive filtering for different gem pools by slot, a required diamond combined with a specific regular gem, an unavailable required gem and a fixed imported diamond. The packaged gem workflow shows 11 setups including the equipped baseline, displays an estimate and submits the ten alternatives to the native engine.

Only Max Colors now calculates its target from actual sockets. With a fixed meta and three available sockets, four eligible color families yield four native alternatives, each using three distinct colors.

See the [roadmap](SIMLABS-IMPROVEMENT-ROADMAP.md) for the remaining gem effect and eligibility audit.
