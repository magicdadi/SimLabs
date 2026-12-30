import { createHash, verify } from 'node:crypto';
import { mkdirSync, createWriteStream, lstatSync, existsSync } from 'node:fs';
import { resolve, dirname, sep, isAbsolute } from 'node:path';
import {fromBufferPromise} from 'yauzl';
import {pipeline} from 'node:stream/promises';

export const MAX_MANIFEST_BYTES = 2 * 1024 * 1024;
export const MAX_ARTIFACT_BYTES = 1500 * 1024 * 1024;
export const DEFAULT_HOSTS = ['github.com', 'api.github.com', 'raw.githubusercontent.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com'];

export function sha256(buffer) { return createHash('sha256').update(buffer).digest('hex'); }

export function trustedUrl(value, allowedHosts = DEFAULT_HOSTS) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Invalid update URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port && url.port !== '443') throw new Error('Updates require HTTPS on the standard port, without embedded credentials.');
  if (!allowedHosts.includes(url.hostname)) throw new Error(`Update host is not trusted: ${url.hostname}`);
  return url;
}

// Validate every redirect separately. A trusted GitHub URL must not be allowed
// to redirect to a local service or an attacker-selected download host.
export async function download(url, { allowedHosts = DEFAULT_HOSTS, maxBytes = MAX_ARTIFACT_BYTES, expectedSize, onProgress, fetchImpl = fetch, timeoutMs = 120000 } = {}) {
  let current = trustedUrl(url, allowedHosts);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    for (let redirects = 0; redirects <= 5; redirects++) {
      const response = await fetchImpl(current.href, { redirect: 'manual', signal: controller.signal, headers: { 'User-Agent': 'SimLabs updater', Accept: 'application/json,application/octet-stream,text/html' } });
      if (response.status >= 300 && response.status < 400) {
        if (redirects === 5) throw new Error('Too many update redirects.');
        const location = response.headers.get('location');
        if (!location) throw new Error('Update redirect has no destination.');
        current = trustedUrl(new URL(location, current).href, allowedHosts);
        continue;
      }
      if (!response.ok) throw new Error(`Update source returned HTTP ${response.status}.`);
      const contentLength = Number(response.headers.get('content-length'));
      if (contentLength > maxBytes) throw new Error('Update exceeds the download size limit.');
      const chunks = [];
      let total = 0;
      for await (const part of response.body) {
        const chunk = Buffer.from(part);
        total += chunk.length;
        if (total > maxBytes || expectedSize && total > expectedSize) throw new Error('Update exceeds its declared size.');
        chunks.push(chunk);
        onProgress?.({ bytes: total, total: expectedSize || contentLength || null });
      }
      if (expectedSize && total !== expectedSize) throw new Error('Incomplete update: the downloaded size differs from its signed manifest.');
      return Buffer.concat(chunks);
    }
  } finally { clearTimeout(timer); }
}

export function verifyManifest(envelope, publicKeys, { now = Date.now(), previousGeneratedAt = null } = {}) {
  if (!envelope || typeof envelope.payload !== 'string' || typeof envelope.signature !== 'string' || typeof envelope.keyId !== 'string') throw new Error('Malformed signed update manifest.');
  if (envelope.payload.length > MAX_MANIFEST_BYTES * 2) throw new Error('Update manifest is too large.');
  const publicKey = publicKeys?.[envelope.keyId];
  if (!publicKey) throw new Error('The update manifest uses an untrusted signing key.');
  const payload = Buffer.from(envelope.payload, 'base64');
  const signature = Buffer.from(envelope.signature, 'base64');
  if (signature.length !== 64 || !verify(null, payload, publicKey, signature)) throw new Error('Update manifest signature verification failed.');
  let manifest;
  try { manifest = JSON.parse(payload.toString('utf8')); } catch { throw new Error('The signed manifest is not valid JSON.'); }
  if (manifest.schemaVersion !== 1 || !manifest.components || Array.isArray(manifest.components)) throw new Error('Unsupported update manifest schema.');
  const generated = Date.parse(manifest.generatedAt), expires = Date.parse(manifest.expiresAt);
  if (!Number.isFinite(generated) || !Number.isFinite(expires) || expires <= generated || expires < now || generated > now + 5 * 60000) throw new Error('The update manifest is expired or has invalid timestamps.');
  if (previousGeneratedAt && generated < Date.parse(previousGeneratedAt)) throw new Error('An older update manifest was rejected to prevent replay.');
  for (const component of ['app', 'engine', 'data']) {
    if (!Array.isArray(manifest.components[component])) throw new Error(`Missing ${component} component list.`);
    for (const artifact of manifest.components[component]) validateArtifact(artifact, component);
  }
  return manifest;
}

export function versionCompare(a, b) {
  const pa = String(a).replace(/^v/, '').split(/[.-]/), pb = String(b).replace(/^v/, '').split(/[.-]/);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? '0', y = pb[i] ?? '0';
    if (x === y) continue;
    if (/^\d+$/.test(x) && /^\d+$/.test(y)) return Number(x) > Number(y) ? 1 : -1;
    return x.localeCompare(y);
  }
  return 0;
}

export function validateArtifact(artifact, component) {
  if (!artifact || !/^[a-zA-Z0-9][a-zA-Z0-9._+-]{0,127}$/.test(artifact.version ?? '')) throw new Error(`Invalid ${component} version.`);
  if (!['recommended', 'nightly'].includes(artifact.channel)) throw new Error('Unknown engine update channel.');
  if (!['win32', 'darwin', 'linux', 'any'].includes(artifact.platform) || !['x64', 'arm64', 'any'].includes(artifact.arch)) throw new Error('Unsupported artifact platform.');
  if (!/^[a-f0-9]{64}$/i.test(artifact.sha256 ?? '')) throw new Error('Missing SHA-256 artifact integrity.');
  if (!Number.isSafeInteger(artifact.size) || artifact.size <= 0 || artifact.size > MAX_ARTIFACT_BYTES) throw new Error('Invalid artifact size.');
  if (typeof artifact.minAppVersion !== 'string') throw new Error('Missing app compatibility requirement.');
  if (component === 'engine' && (artifact.format !== 'zip' || !/^[a-f0-9]{7,40}$/i.test(artifact.commit ?? '') || !artifact.entrypoint || !Array.isArray(artifact.supportedPatches) || !artifact.supportedPatches.length)) throw new Error('Engine update lacks its source commit, executable, or validated patch metadata.');
  if (component === 'data' && (artifact.format !== 'json' || !artifact.requiredEnginePatch)) throw new Error('Dataset update lacks its format or required engine patch.');
  if (component === 'app' && !['exe', 'dmg', 'AppImage', 'deb', 'zip'].includes(artifact.format)) throw new Error('Unsupported application package format.');
}

export function assertArtifactCompatible(artifact, { platform = process.platform, arch = process.arch, appVersion, enginePatch } = {}) {
  if (![platform, 'any'].includes(artifact.platform) || ![arch, 'any'].includes(artifact.arch)) throw new Error('This update is for a different platform or CPU architecture.');
  if (versionCompare(appVersion, artifact.minAppVersion) < 0 || artifact.maxAppVersion && versionCompare(appVersion, artifact.maxAppVersion) > 0) throw new Error('This component update is incompatible with the installed SimLabs version.');
  if (artifact.requiredEnginePatch && enginePatch && artifact.requiredEnginePatch !== enginePatch) throw new Error(`This dataset requires SimulationCraft support for patch ${artifact.requiredEnginePatch}; installed engine supports ${enginePatch}.`);
}

export function safeRelativePath(name) {
  if (typeof name !== 'string' || !name || name.includes('\0') || name.includes('\\') || isAbsolute(name) || /^[a-z]:/i.test(name)) throw new Error('Unsafe path in update archive.');
  const segments = name.replace(/\/$/, '').split('/');
  for (const segment of segments) {
    if (!segment || segment === '.' || segment === '..' || /[:<>"|?*]/.test(segment) || /[. ]$/.test(segment) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment)) throw new Error(`Unsafe update archive entry: ${name}`);
  }
  return segments.join('/');
}

export function containedPath(root, relative) {
  safeRelativePath(relative);
  const result = resolve(root, relative);
  if (!result.startsWith(resolve(root) + sep)) throw new Error('Update path escapes its staging directory.');
  return result;
}

export async function extractZipSafe(buffer, target, { maxEntries = 50000, maxExpandedBytes = 3 * 1024 * 1024 * 1024 } = {}) {
  const zip = await fromBufferPromise(buffer,{lazyEntries:true,strictFileNames:true,validateEntrySizes:true});
  try {
    const entries = [];
    if (zip.entryCount > maxEntries) throw new Error('Update archive contains too many files.');
    const seen = new Set();
    let expanded = 0;
    for await (const entry of zip.eachEntry()) {
      entries.push(entry);
      const name = safeRelativePath(entry.fileName);
      const key = name.toLowerCase();
      if (seen.has(key)) throw new Error('Duplicate or case-colliding path in update archive.');
      seen.add(key);
      const type = (entry.externalFileAttributes >>> 16) & 0xf000;
      if (type && type !== 0x8000 && type !== 0x4000) throw new Error('Update archives cannot contain links or special files.');
      expanded += entry.uncompressedSize;
      if (expanded > maxExpandedBytes) throw new Error('Update archive expands beyond the size limit.');
      containedPath(target, name);
    }
    mkdirSync(target, { recursive: true });
    if (lstatSync(target).isSymbolicLink()) throw new Error('The update staging directory cannot be a link.');
    for (const entry of entries) {
      const destination = containedPath(target, safeRelativePath(entry.fileName));
      let parent = dirname(destination);
      while (parent !== resolve(target)) {
        if (existsSync(parent) && lstatSync(parent).isSymbolicLink()) throw new Error('An update path contains a symbolic link.');
        parent = dirname(parent);
      }
      if (entry.fileName.endsWith('/')) mkdirSync(destination, { recursive: true });
      else {
        mkdirSync(dirname(destination), { recursive: true });
        await pipeline(await zip.openReadStreamPromise(entry),createWriteStream(destination,{flags:'wx'}));
      }
    }
    return entries.length;
  } finally { zip.close(); }
}

export function validateDataset(data) {
  if (data?.schemaVersion !== 1 || typeof data.version !== 'string' || !data.patch || !data.source || !Array.isArray(data.items) || data.items.length > 250000) throw new Error('Unsupported or incomplete game-data bundle.');
  if (!data.items.length) throw new Error('An empty dataset cannot replace the working loot dataset.');
  for (const item of data.items) {
    if (!Number.isSafeInteger(item.id) || item.id <= 0 || typeof item.name !== 'string' || !/^[a-z_0-9]+=[^\r\n]*$/.test(item.line ?? '')) throw new Error('Invalid item in game-data bundle.');
  }
  if(data.itemDefinitions!==undefined){
    if(!data.itemDefinitions||Array.isArray(data.itemDefinitions)||typeof data.itemDefinitions!=='object'||Object.keys(data.itemDefinitions).length>500000)throw new Error('Invalid item-definition database.');
    for(const [id,item]of Object.entries(data.itemDefinitions))if(!Number.isSafeInteger(item?.id)||String(item.id)!==id||typeof item.name!=='string'||!Number.isInteger(item.invType))throw new Error('Invalid equipment metadata in game-data bundle.');
  }
  if(data.customization!==undefined){const c=data.customization;if(c?.schemaVersion!==1||!Array.isArray(c.gems)||!Array.isArray(c.enchants)||!Array.isArray(c.consumables)||!Array.isArray(c.tier)||[c.gems,c.enchants,c.consumables,c.tier].some(a=>a.length>500000))throw new Error('Invalid customization metadata in game-data bundle.');}
  return data;
}
