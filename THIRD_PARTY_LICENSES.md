# Third-party licenses and provenance

SimLabs application code is GPL-3.0-or-later. Redistribution must retain these notices and the complete corresponding source supplied with the distribution.

## SimulationCraft

Copyright SimulationCraft contributors. GPL version 3 or later; its source contains separately attributed permissive dependencies and additional notices. The exact unmodified source used for the CLI is available at https://github.com/simulationcraft/simc/archive/1b05a8134b08ca7ca6eb504fb2b7c8676ed0ce3c.tar.gz. Build flags and source-fetch/build scripts are included in the SimLabs source archive. The CLI is a separate executable launched by Electron. The complete upstream license files are preserved under `resources/licenses/simulationcraft/`.

## Localbots

Copyright (c) 2026 balovich-matje. MIT License. Source: https://github.com/balovich-matje/localbots at commit 1e2b09089dbe453822fa6ee73b2590b088959382.

Adapted gear-comment parsing, equipment eligibility/filtering and CSV parsing; researched its profile-set/report mapping and DB2 loot-table joins. Copied curated season/consumable data is identified in dataset provenance. SimLabs replaces the HTTP server, queue/storage, desktop integration, full combination generation, update system and interface. The required full MIT notice is retained at `resources/licenses/Localbots-LICENSE.txt`.

## Desktop and frontend

Electron (MIT, with Chromium/Node and their bundled notices); React/React DOM (MIT); Vite (MIT); CodeMirror (MIT); Recharts (MIT); Lucide (ISC); yauzl (MIT); yazl and buffer-crc32 (MIT), used for streaming report archives. Build/test tooling includes electron-builder, TypeScript and Playwright. Exact versions are in package-lock.json. Installed dependency license texts and an inventory are collected under `resources/licenses/npm/`; Electron's distribution includes LICENSE and LICENSES.chromium.html.

Accessibility test tooling uses axe-core and @axe-core/playwright 4.14.0 under MPL-2.0. They are development dependencies; the app does not execute axe audits during ordinary use. Their unmodified notices are retained with the dependency inventory.

## Game data

Item definitions are derived from SimulationCraft's pinned generated database. Wago.tools supplies build-specific game-client DB2 CSV exports; per-table source URLs, build and checksums are in resources/data/provenance.json. Blizzard's underlying names/game data and trademarks remain their property; the application license does not purport to relicense Blizzard assets. Bundled Blizzard artwork is attributed separately below and retains its original ownership. Curated data is labelled incomplete/unverified and is not represented as authoritative seasonal availability.

## Fonts and item artwork

Lato is bundled under the SIL Open Font License; see `resources/licenses/Lato-OFL.txt`. World of Warcraft item artwork belongs to Blizzard Entertainment and is served by Wowhead/ZAM. It is attributed in `resources/icons/PROVENANCE.json` and is not relicensed under the SimLabs GPL code license. No Raidbots artwork is used.

Item description snapshots are served by Wowhead and contain Blizzard game text. They are attributed as game data, not relicensed as original SimLabs code. Character portraits are Blizzard public render assets, retrieved via Raider.IO identity metadata and cached per user. The application executes no third-party tooltip scripts.

## Droptimizer raid artwork

World of Warcraft loading screens and the Roll the Bones dice icon belong to Blizzard Entertainment. Loading screen thumbnails are from the [Warcraft Wiki loading screen gallery](https://warcraft.wiki.gg/wiki/Loading_screen). Individual source URLs and the local icon reference are listed in `public/raid-art/sources.json`. The original owners retain their rights.
