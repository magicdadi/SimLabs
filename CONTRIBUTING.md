# Contributing to SimLabs

## Build and run on Windows x64

If you already have a portable build, open **SimLabs.exe** and keep its folder together. The tools below are only needed to build from source.

Install Git, Node.js 24 LTS with npm, and Visual Studio Build Tools with **Desktop development with C++**, the Windows SDK and CMake tools. The pinned SimulationCraft build requires **C++20**. Use an x64 Windows machine and run these commands from the repository root. The first setup downloads dependencies, Electron and SimulationCraft.

```powershell
npm ci
node node_modules/electron/install.js
npm run engine:build
npm run build
npm start
```

The Electron install step populates `node_modules/electron/dist`, which the Windows portable builder reads directly. The engine build checks out the pinned revision in `upstream/simc`, disables engine networking and writes `resources/engine/simc.exe` and its manifest. Keep the checkout for catalog tests. The repository already includes the data snapshot and artwork pack.

For live frontend changes, use `npm run dev` after installing Electron and building the engine. For a production preview, run `npm run build` again before `npm start`.

### Engine build settings

- The [engine build script](scripts/build-engine.mjs) prefers the bundled CMake at the standard Visual Studio 2026 Build Tools path. Otherwise it uses `CMAKE_PATH` or `cmake` on PATH.
- Compilation defaults to four parallel jobs. To reduce memory use in PowerShell, set `$env:BUILD_JOBS = "2"` before building.
- Leave `SIMC_COMMIT` unset for normal development. Maintainers testing another revision must verify the engine, data and artwork catalogs together. Review generated manifest changes before committing.

## Check your changes

Close the running app before desktop tests. Run these commands from the repository root after setup.

```powershell
npm test
npm run build
npm run test:desktop
```

Desktop tests use Playwright to drive Electron and save results under `.test-output`. The distinct previous-engine test skips when no older binary is available. Set `SIMLABS_PREVIOUS_ENGINE` to the path of a trusted earlier executable to exercise that upgrade path.

For a simulation discrepancy, record the original profile, seed, settings, full engine commit and native output locally. Remove identifying character and account details before sharing a reproducer. Report failed profile sets explicitly and use measured DPS only.

## Windows feedback builds

```powershell
node scripts/collect-licenses.mjs
npm run package:portable
npm run test:portable
```

Packaging rebuilds the frontend and prints the path to **SimLabs.exe** under `release/SimLabs-<version>-windows-x64`. Repeat builds add a numeric suffix. The test runs the highest-numbered folder for the current version in place. Share the folder and executable paths for feedback. Skip ZIPs and installers.

## Maintainer tasks

### Refresh the item and loot snapshot

Skip this for normal builds. Start with the pinned engine checkout above. If `upstream/localbots` is absent, clone it once.

```sh
git clone https://github.com/balovich-matje/localbots.git upstream/localbots
```

With a clean Localbots checkout, use the revision pinned in [the release workflow](.github/workflows/release.yml).

```sh
git -C upstream/localbots checkout --detach 1e2b09089dbe453822fa6ee73b2590b088959382
npm run data:build -- --refresh
```

This downloads Wago tables for the checked-out engine build and regenerates item definitions, loot, provenance, the PTR supplement and the catalog audit. Review the generated changes. Customization and artwork have separate build scripts in [package.json](package.json).

### Update offline artwork

Stage lowercase `.jpg` files in `resources/icons` or `public/raid-art`. Run `node scripts/pack-artwork.mjs` to add or replace entries in `resources/artwork.slpack`. Existing entries are retained. The script verifies the packed bytes and leaves the staged files in place. For icon changes, run `npm run artwork:audit` to refresh the hash manifest and coverage. Run `node --test tests/art-pack.test.mjs` and review the changes before committing.

The app reads authenticated blocks offline. The key ships with the app, so the pack only deters casual browsing. Preserve artwork attribution and upstream notices. SimLabs code is licensed under [GPL-3.0-or-later](LICENSE). See [third-party notices](THIRD_PARTY_LICENSES.md) for separate terms.

### Release checks

The [native workflow](.github/workflows/release.yml) targets Windows x64, Linux x64 and macOS arm64 and x64. Verify each target on its native runner before claiming support. Validate signed update manifests, paths and SHA-256 hashes before running downloaded executables.

For a Windows installer release, collect licenses, run `npm run source:bundle` and then `npm run package:win`. Keep the matching source and notices with the release. Build timestamps and toolchains can affect binary hashes.
