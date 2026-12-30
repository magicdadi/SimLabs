# SimLabs 0.4.22 acceptance

Roadmap step 14 covers common Quick Sim setup. See [the public UI/native-source review](QUICK-SIM-REVIEW-0.4.22.md) for observations, implementation decisions and deferred specialist controls. The native engine, gameplay catalog and artwork snapshot are unchanged.

## Verified behavior

- All nine encounter choices have model descriptions. Duration presets match the inspected public list while custom seconds remain available. Variation shows the effective duration range.
- Dungeon Slice uses a 360-second base and one main target in generated input, estimates and the run summary. Its disabled controls display effective values and preserve prior choices for other styles. Hectic Add Cleave accepts multiple bosses plus scripted adds.
- Target Dummy disables external buffs and all consumable kinds, uses full-health targets and restores saved choices when switching out. Disabled comparison pools are omitted from the form request; direct requests that mix a dummy preset and consumable comparisons receive an explicit preflight error. Own-class buffs can still be applied by native SimC.
- Form-selected buffs, including Bleeding, follow imported directives. No Buffs also disables the native optimal-raid preset. Controlled timing and target-health imports cannot silently override the form. Appended expert options retain their documented precedence; Advanced input stays verbatim.
- Quick Sim exposes food, flask, potion, rune and weapon-enhancement selectors without opening the raid-buff section. Default preserves an imported token or lets the native class APL choose. Restore defaults preserves the profile. The local script preview updates before queueing and matches the saved input in the exercised native jobs.

## Evidence

142 backend tests pass. New acceptance compares every encounter style and No Buffs with independently authored native scripts, using a fixed seed and one thread. It compares actual DPS/uncertainty and recorded targets, duration, fixed-time behavior and buff overrides. The service input deliberately contains contradictory imported settings. These ten short native fixtures verify setup translation; they are not statistical upgrade advice or a remote Raidbots benchmark.

The desktop Quick Sim test exercises duration presets, scripted controls, restoring boss/duration/consumable choices, default reset without import changes, Bleeding, generated-input review, an offline native dummy job and a native two-target job using selected flask/food. Final packaged accessibility, item, tooltip, report, character-import and artwork regressions are recorded in release/verification-0.4.22.json. The accessibility runner audits 14 scenes, including the new input preview, and checks 125/150/200% layouts and restart sizing. Automated zero-violation results do not constitute accessibility certification; incomplete contrast checks are retained.

The production frontend builds successfully. Installer, portable ZIP and complete corresponding source are delivered with SHA-256 checksums. The extracted portable app runs outside the repository in a Unicode path with a restricted PATH and application networking blocked, exercising native Quick Sim, Top Gear, Advanced and HTML reports. Runtime/source/data bytes, matching corresponding-source archives, the engine hash and all 20,808 packaged image hashes are checked. User data and earlier releases are preserved.

## Limits and next step

The installer is unsigned and was built rather than executed. No pristine Windows VM, macOS/Linux execution, full screen-reader certification or disconnected physical network adapter is claimed. Native model warnings remain available. Seventeen equipment IDs per data mode and some unmapped spells still use placeholders; descriptive tooltip effect scaling and set activation remain unverified. Live authenticated Armory acceptance remains partial because no developer app is available. GitHub publication and production updates remain deferred. There is no total-combination cap.

Step 15, seasonal consumable coverage and safety, is next. Specialized presets, precision controls and trinket options retain their separate roadmap audits.
