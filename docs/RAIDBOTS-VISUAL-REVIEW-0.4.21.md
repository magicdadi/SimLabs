# Public UI review — 0.4.21

Reviewed 2026-10-31 for roadmap step 13. This is a visual and interaction review, with independent SimLabs branding. No Raidbots simulation was queued, profile uploaded or DPS parity benchmark performed.

The public [Top Gear](https://www.raidbots.com/simbot/topgear), [Quick Sim](https://www.raidbots.com/simbot/quick), [Droptimizer](https://www.raidbots.com/simbot/droptimizer) and the user's example report were inspected in a browser. The Top Gear page already contained an anonymous reference fixture; this review only read its visible controls and computed styles.

## Observed reference

| Element | Public page observation | SimLabs treatment |
| --- | --- | --- |
| Page and panels | #333339 page; #292929 panels, typically 15px padding | Shared charcoal colors and 16–18px panel padding |
| UI typography | Avenir Next, Lato, Helvetica, sans-serif stack; compact controls around 12px | Locally bundled OFL Lato; 14px primary controls and 12–13px secondary labels |
| Sections | Uppercase headings, 16px with about 3.2px tracking; character/slot headings around 20px | Consistent uppercase panel headings, restrained tracking and clear character hierarchy |
| Selection/actions | Gold selected navigation; green primary Run action | Gold selected states/focus and green Run buttons |
| Report | Large Top Gear/DPS heading, class-colored identity, black equipment pane and compact icon differences | Retain black character pane, saved portrait, gold/Georgia identity and compact hoverable differences |
| Width/density | Centered main content around 1140px in the inspected desktop window | Bounded workspace with compact rows and responsive narrower layouts |

The application's font size is intentionally readable at desktop scale and adjustable. No proprietary font, logo, stylesheet or implementation was copied. Game artwork remains separately attributed to Blizzard/Wowhead in resources/icons/PROVENANCE.json. The report's reference damage value is not a SimLabs performance or accuracy claim.

## Keyboard and readability

Dialog behavior follows the [W3C modal-dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/): initial focus, contained Tab navigation, Escape dismissal and focus restoration. Report and character-library tabs use the [W3C tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) with roving focus, Left/Right, Home/End and an associated panel. Menus expose their state and support directional keys and Escape.

Shared labels, control borders and focus indicators were reviewed with axe-core 4.14.0 and screenshots. Sizing at 125%, 150% and 200% reflows Quick Sim, Top Gear, Droptimizer, Settings and reports without document-wide horizontal overflow. At narrow effective widths the sidebar becomes labelled icons and forms reflow. Full native-window captures wait for finite animations to settle; reduced-motion preferences also suppress transitions.

Automated accessibility checks are evidence for the exercised screens, not certification. Some color-contrast nodes require manual judgment because of images/gradients. WoW tooltip rarity colors and existing character-pane typography remain distinct. Human screen-reader testing and exhaustive content combinations were not performed. See ACCEPTANCE-0.4.21.md and the versioned release verification for exact results.
