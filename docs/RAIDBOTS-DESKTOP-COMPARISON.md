# Raidbots and SimLabs desktop comparison

12 December 2026 · Windows · 1280 px wide

I inspected the live site signed out, with the reference Fury Warrior already in its editor. I opened the shared example character report and checked the rendered styles. I ran SimLabs from the current workspace, opened the four main tools, and checked the report and picker components in source. The SimLabs report values below are CSS declarations. The browser values are computed styles. Font stacks describe preferences and do not establish which installed font Windows rendered. I did not submit a character or start a cloud simulation.

## What changes the feel most

1. **Start with the decision.** Put the active character, selected loadout and first useful choice in the first screen. Our Top Gear view spends the first 350 px on navigation, a title, introductory text, import and engine status. Collapse routine status when healthy. Keep the warning visible when data coverage is limited.
2. **Give the result a single focal point.** In the shared run the best setup reached 246,440 DPS, up 634 over 245,806 equipped, about 0.26%. Show those numbers together, the two changed slots and the selected consumables before the detailed metrics. Preserve the character portrait and local run duration.
3. **Use color consistently by meaning.** Reserve gold for selected controls and changed gear, green for gains and enchants, cyan for secondary effects and purple for epic names. Keep text or symbols alongside color. The backgrounds already match.
4. **Tighten repeated controls first.** Costs, bulk actions and ranking rows repeat many times. Reduce their vertical padding while preserving keyboard focus and readable item names. Keep the main Run button easy to hit.

## Visual measurements

| Element | Raidbots | Current SimLabs |
|---|---|---|
| Page and standard panel | #333339 and #292929 | Same two values |
| Header | #000000, 64 px high, horizontal site navigation below | #111114 draggable toolbar, 46 CSS px at default scale, persistent #232326 sidebar |
| Standard text | #eeeeee, Avenir Next, Lato, Helvetica, sans-serif, 16 px medium on cards | #eeeef0, bundled Lato then Arial, 14 px base |
| Gold | #ffbb33 links, active controls and jump button | #ffd166 main accent, #ffbb33 toolbar identity, #dba524 changed slot borders |
| Main action | #00ff88, report rerun 121 × 30 px | #00ce87, run bar minimum height 42 px |
| Headings | Report title 32 px bold with 6.4 px tracking. Section header 16 px bold with 3.2 px tracking | Page title 28 px in mixed case. Equipment header 14 px with 2 px tracking |
| Report equipment header | #66666a behind #222222 text, 40 px tall | #414247 behind #f4e2bb text |
| Epic gear | #a335ee, 14 px bold | #c383ff standard epic label, report name 12 px medium |
| Enchant and extra effect | #00ff88 and #00d9f7, 12 px | #61d990 enchant, 10 px secondary text in slot CSS. Extra detail also lives in hovers |
| Changed gear | #1f1707 fill, 58 px high on the changed ring | Translucent #9d701528 fill with gold inset stripe, 58 px minimum. Height is already close |
| Character input | 950 px panel, 888 × 140 px editor, Roboto Mono 12 px and 20 px lines, #1e1e22 background | Import drawer, code font Consolas then Courier New. Main content can grow to 1320 px |
| Small controls | Currency fields 72 × 24 px, Max All 61 × 20 px, name search 195 × 40 px | Shared numeric/select minimum 36 px before component overrides, standard fields #202023. Use compact rules specifically for repeated amounts |

Measurements come from [Overview](https://www.raidbots.com/simbot), [Top Gear](https://www.raidbots.com/simbot/topgear) and the public report. Local styles are in [polish.css](../src/renderer/polish.css) and [reference.css](../src/renderer/reference.css).

## Workflow differences and priorities

| Area | Raidbots observation | SimLabs comparison and next change |
|---|---|---|
| [Home](https://www.raidbots.com/simbot) | Four primary cards start with Top Gear and Droptimizer. Two legacy tools sit together below | Quick Sim leads the sidebar. Overview includes more tool labels, local status and history. Put the two upgrade tools first and group legacy links together |
| Navigation | Four tools across the top plus More. Import tabs remain in the same place across tools | Sidebar combines tools and desktop utilities. The new toolbar keeps mode switching and the library available. Use its remaining space for a compact character switcher |
| Import | Addon, Armory and History are peers. The visible editor shows numbered lines, syntax colors and validation | Import, inspection and saved characters share a drawer. Show the last profile and one-click edit beside the name. Live Battle.net authentication remains unverified |
| [Top Gear](https://www.raidbots.com/simbot/topgear) | Quick Nav links input, gear, enhancements, consumables, Folio, talents and options | Our section links separate gems and enchants. Keep that faster access and add a direct route back to input and a count beside each selected group |
| Sets and upgrades | Set thresholds appear above currency and Catalyst controls. Show All reveals currencies. Small increments sit beside balances | SimLabs already models budgets, watermarks and charges. Surface remaining cost and the first reason a combination fails next to the affected selection |
| Gems | Two diamonds, Always Use and Only Max Colors precede stat choices. The reference showed a 13-selection limit | Our meta validation and interchangeable socket planning are useful. Keep uncapped planning and show the reserved meta socket and remaining socket count together |
| Consumables | Top Gear offers alternatives separately from the general defaults. The options explain where SimC defaults come from | SimLabs can compare choices. Make the baseline, replacement count and resulting food and flask visible together. Distinguish unresolved engine defaults from confirmed items |
| [Droptimizer](https://www.raidbots.com/simbot/droptimizer) | Sixteen visible source choices, previous tiers toggle, separate raid, Vault and Venomforged ranks. Bonus Rolls carries a premium label | We have source tiles, previous tiers, filtered selections and independent session settings. Preserve these. Show selected source, effective rank and excluded count together when scrolling. Verify each loot pool separately from visual similarity |
| [Quick Sim](https://www.raidbots.com/simbot/quick) | Fight style, boss count, duration and engine version are grouped. Presets, buffs and custom input live further down | Our local engine status precedes the options. Show the active build concisely, surface food and flask, keep precision and raw input within reach in Nerd mode |
| [Advanced](https://www.raidbots.com/simbot/advanced) | Iteration, copy and profileset counters appear beside raw-script setup. Additional options are restricted | Our editor prioritizes preserving the script and native errors. Add informational counts and a direct jump to an error line. Keep local runs independent of cloud quotas |
| [Stat Weights](https://www.raidbots.com/simbot/stats) and [Gear Compare](https://www.raidbots.com/simbot/gear) | Grouped under legacy. Gear Compare points users to Top Gear search | Both already stay out of our sidebar. Add a direct handoff with the current character from Gear Compare to Top Gear |
| Report landing | Best DPS and character share a header. A narrow side column holds rerun, relative DPS, uncertainty, iterations and processing time | Our overview includes metrics, equipment and detail tabs. Lead with gain over equipped and move supporting details to a collapsible summary on narrow screens |
| Ranking controls | Jump to equipped, choose equipped or winning gear as the difference baseline, and prefer fewer changes for sidegrades | We have searchable pages of 25 rows and a measured loss tolerance. Add baseline switching and a jump that works across pages. Preserve uncertainty and user-selected tolerance |
| Sharing and history | Setup sharing, report URLs, account storage and cloud build channels | Local history and exports work offline. Use a portable export action beside rerun. Publishing, hosted URLs and automatic updates remain separate decisions |

## Acceptance checks for the next UI pass

- At 1280 × 800 with a loaded profile, show the selected character, first actionable gear control and run estimate without scrolling.
- On the shared example, distinguish the two changed slots from unchanged gear and show +634 DPS even when the baseline row is on another page. Verify a zero-gain case too.
- At 980 px and 200% scale, keep the character library, mode switch and Windows controls separate. Check keyboard access, tooltip dismissal and long localized item names.
- Compare a fixed local profile with matching fight settings and engine versions before drawing any conclusion about numerical parity. This review covers presentation and visible controls.
