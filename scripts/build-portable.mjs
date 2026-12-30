import { existsSync, mkdirSync, mkdtempSync, renameSync, rmdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import builder from 'electron-builder';
import { root, release, portableFolder, pkg } from './portable-path.mjs';

const { build, Platform, Arch, DIR_TARGET } = builder;
mkdirSync(release, { recursive: true });
const stage = mkdtempSync(join(release, '.portable-'));
// Pass a complete config file so builder does not append a second resource copy.
const config = join(stage, 'feedback.json');
writeFileSync(config, JSON.stringify({
  ...pkg.build,
  electronDist: join(root, 'node_modules/electron/dist'),
  directories: { ...pkg.build.directories, output: stage },
  extraResources: [{ from: 'resources', to: '.', filter: ['**/*', '!branding/**', '!icons/*.jpg', '!source/**'] }]
}));
await build({
  projectDir: root,
  targets: Platform.WINDOWS.createTarget(DIR_TARGET, Arch.x64),
  publish: 'never',
  config
});
unlinkSync(config);
const unpacked = join(stage, 'win-unpacked');
for (const file of ['SimLabs.exe', 'resources/app.asar', 'resources/artwork.slpack', 'resources/engine/simc.exe', 'resources/data/season.json']) {
  if (!existsSync(join(unpacked, file))) throw Error(`Missing ${file} in ${unpacked}`);
}
const { next } = portableFolder();
renameSync(unpacked, next);
try { rmdirSync(stage); } catch (error) { if (error.code !== 'ENOTEMPTY') throw error; }
console.log('Ready to test', join(next, 'SimLabs.exe'));
