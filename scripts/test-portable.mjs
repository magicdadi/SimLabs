import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, pkg, release, portableFolder } from './portable-path.mjs';

const { latest } = portableFolder();
if (!latest || !existsSync(join(latest, 'SimLabs.exe'))) throw Error('Run npm run package:portable first.');
const env = { ...process.env, SIMLABS_TEST_EXE: join(latest, 'SimLabs.exe'), SIMLABS_CLEAN_PATH: '1', SIMLABS_TEST_OFFLINE: '1' };
const result = spawnSync(process.execPath, [join(root, 'scripts/test-desktop.mjs')], {
  cwd: root, env, stdio: 'inherit', timeout: 240000, windowsHide: true
});
if (result.status !== 0) throw Error(`Portable verification failed: ${result.error?.message || result.status}`);
const evidence = { version: pkg.version, testedAt: new Date().toISOString(), path: latest, restrictedPath: true, offlineApplicationTransports: true };
writeFileSync(join(release, `folder-test-${pkg.version}.json`), JSON.stringify(evidence, null, 2));
console.log('Portable folder passed', latest);
