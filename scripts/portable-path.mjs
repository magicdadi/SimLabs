import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const root = resolve(import.meta.dirname, '..');
export const pkg = JSON.parse(readFileSync(join(root, 'package.json')));
export const release = join(root, 'release');
export function portableFolder(directory = release) {
  const base = `SimLabs-${pkg.version}-windows-x64`;
  let highest = 0, latest;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const name = entry.name;
    if (name !== base && !name.startsWith(base + '-')) continue;
    const suffix = name === base ? '1' : name.slice(base.length + 1);
    if (!/^[1-9]\d*$/.test(suffix) || !Number.isSafeInteger(Number(suffix))) continue;
    highest = Math.max(highest, Number(suffix));
    if (entry.isDirectory() && (!latest || Number(suffix) > latest.number)) {
      latest = { number: Number(suffix), path: join(directory, name) };
    }
  }
  return { latest: latest?.path, next: join(directory, highest ? base + '-' + (highest + 1) : base) };
}
