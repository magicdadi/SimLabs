# SimLabs 0.4.24 precision acceptance

Step 16 clarifies what stops a run. The target is relative statistical uncertainty around the estimated performance metric. An iteration is one simulated fight. At 250,000 average DPS, a 0.2% uncertainty target corresponds to roughly ±500 DPS. For similar fights, halving the target can require about four times as many samples. Reaching the fight limit can end the run first. [SimulationCraft statistical behavior](https://github.com/simulationcraft/simc/wiki/StatisticalBehaviour)

| Preset | Target error | Fight limit per setup |
| --- | ---: | ---: |
| Fast | 0.2% | 1,000 |
| Balanced | 0.2% | 1,000,000 |
| Precise | 0.1% | 10,000 |

Nerd mode accepts zero target error to turn off early stopping and zero iterations to use the 1,000,000 default cap. Preset selection requires both values to match. The limits apply to each setup. Top Gear plans still accept large numbers of combinations. Comparison runtime includes repeated baseline work and optional screening. The short calibration estimates typical native work with an error-check floor of 100 fights when early stopping is enabled.

Expert precision directives take precedence in the final pass. The app labels the setup as custom SimC precision and hides the form-based runtime estimate. With screening enabled, the screening pass still uses its stated iteration budget.

Native tests use one thread and a fixed seed. The fixed 300-fight budget records 299 samples after warm-up. A loose 10% target with the default cap stops at about 100 recorded samples. A tight 0.001% target reaches the 300-fight budget with measured uncertainty still above target. In Nerd mode the Quick Sim report displays recorded samples and the cap from the saved input because SimulationCraft can rewrite its JSON iteration field after stopping early. The estimate test checks the observed early-stop scale, the cap, and behavior with explicit overrides.

The Windows installer is unsigned. The packaged and portable verification record is delivered with the archives. Step 17 covers encounter and buff presets.
