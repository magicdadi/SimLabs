# SimLabs 0.4.21 acceptance

Roadmap step 13 covers visual consistency, keyboard behavior and readable sizing. Engine/game data and the 20,808-image artwork catalog remain pinned to the previous build. Full Raidbots parity and accessibility certification are not claimed.

## Changes and checks

The public reference comparison is recorded in [the visual review](RAIDBOTS-VISUAL-REVIEW-0.4.21.md). Shared Lato typography, charcoal panels, brighter labels, compact spacing, gold selections and green primary actions now apply across the main flows. WoW-style tooltip colors, character identity and compact icon rankings remain recognizable. Changed item labels also expose their status in accessible text. Item hovers reposition through automatic layout scrolling while their trigger remains hovered or focused; leaving the trigger still dismisses them normally.

Settings saves interface size between 80% and 200%. Main-window zoom is applied again after content loads so the preference survives restart. Responsive forms and sidebar layouts were checked at 125%, 150% and 200% for Quick Sim, Top Gear, Droptimizer, Settings and a native Top Gear report; no document-wide horizontal overflow was found in those fixtures. Native-window captures show the actual Electron zoom, rather than a cropped CDP viewport.

Keyboard acceptance covers the skip link, labelled navigation, modal initial focus/Tab containment/Escape/focus return, character-library and report tab arrows/Home, report export-menu arrows/End/Escape and rename cancellation. Background controls become inert while a dialog is open. Advanced's editor has an explicit accessible name. Reduced-motion preferences are respected. Switching Casual/Nerd preserves a deliberately selected iteration limit and target error rather than resetting precision.

The new accessibility test generates its report with the actual bundled SimulationCraft executable: two legal ring variants, 60 iterations, 30-second fights and one thread. Its low iteration count is for repeatable UI acceptance, not statistically meaningful upgrade advice. No damage or ranking output is fabricated. Existing item, report, tooltip, character-import and artwork acceptance exercises the changed shared components with their real native fixtures.

## Automated audit scope

`npm run test:accessibility` uses axe-core/@axe-core/playwright 4.14.0 with WCAG 2 A/AA and 2.1 AA tags. It audits 13 scenes: home, Quick Sim Casual/Nerd, character library, Top Gear, gems, item editor, portrait editor, Droptimizer, Advanced, Settings, report Overview and rankings. The final checked fixtures have zero reported violations. Incomplete contrast checks remain recorded for human review; zero reported violations does not mean every image/gradient combination was certified.

The runner uses the documented [single-document legacy mode](https://github.com/dequelabs/axe-core-npm/blob/develop/packages/playwright/error-handling.md) because Electron does not implement the new-page CDP operation used by the default frame-isolation approach. The app workspace has no iframes. No audit rule is disabled. Native HTML report viewers, cross-domain content, all possible item text and human screen-reader use are outside this audit. The test fails on serious/critical violations, keyboard/layout assertions or renderer errors; full audit output retains any lower-impact findings as well.

The production frontend build and 139 backend tests pass. Final packaged accessibility, item, tooltip, report, character-import and artwork checks, plus extracted portable offline acceptance, are recorded in release/verification-0.4.21.json. Tests use isolated data directories and preserve existing user data and old releases. Source/runtime/data bytes, the exact native engine hash, matching corresponding source and all 20,808 packaged image hashes are verified before delivery. The release includes installer, portable ZIP, complete corresponding source and checksums.

## Remaining limits

- The installer is built but unsigned and not executed during acceptance. No pristine Windows VM, macOS/Linux or full assistive-technology certification is claimed.
- Seventeen equipment IDs per data mode and some unmapped/control spells retain placeholders. Tooltip descriptive-effect scaling and set activation remain unverified as documented in 0.4.19/0.4.20.
- Artwork transport fixture checks and offline restart tests do not certify every future remote image response. Ordinary pasted-profile native simulation remains offline and requires no account or key.
- Step 08 live authenticated Armory acceptance remains partial; the user has no developer application. GitHub publication and production automatic updates remain deferred.
- There is no total-combination cap. Hardware time, memory, storage and explicit job resource controls remain practical constraints.

Step 14, Quick Sim setup, is the next independent roadmap item.
