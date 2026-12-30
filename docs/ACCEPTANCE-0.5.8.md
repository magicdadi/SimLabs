# SimLabs 0.5.8

Each pass counts an equipped baseline per batch. The current pass percentage uses the planned setup count even while SimulationCraft is loading alternatives. The progress bar starts over when final precision begins. Saved alternatives only advance after the batch is processed.

The initial estimate includes process launch and report generation. After one full batch the display switches to a range based on the current pass. Estimates vary with system load, early stopping and the number of retained finalists.

The desktop timing check runs four alternatives in two batches per pass and records the estimate and observed duration. It compares combined output against the individual logs. A separate unit check covers a 30,001-alternative pass. See verification-0.5.8.json for the test results. The Windows installer is unsigned and a clean Windows installation remains untested.
