# SimLabs 0.4.46 acceptance

After pressing **Run Simulation** or starting a rerun from a report or history, use **Cancel preparation** while SimLabs is preparing the request. If preparation stops before the run is queued, the current screen stays open and no job is added to history. If the job has just been accepted, SimLabs uses the normal job cancellation flow.

The backend acceptance fixture cancels a Top Gear search before it finds any legal alternatives and then verifies that a new native run completes. Desktop acceptance cancels a 30,000-alternative search from the setup screen and checks that the history stays empty.

The Windows installer is unsigned. The release checks cover the packaged application and portable archive.
