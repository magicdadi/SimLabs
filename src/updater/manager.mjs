import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, rmSync, chmodSync, statSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { download, verifyManifest, sha256, assertArtifactCompatible, extractZipSafe, containedPath, validateDataset, versionCompare, DEFAULT_HOSTS, MAX_MANIFEST_BYTES } from './security.mjs';

const readJson = (path, fallback = {}) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return fallback; } };
const now = () => new Date().toISOString();
const cleanChannel = value => value === 'nightly' || value === 'Latest Nightly' ? 'nightly' : 'recommended';

function atomicJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.${randomUUID()}.tmp`;
  writeFileSync(temp, JSON.stringify(value, null, 2));
  renameSync(temp, path);
}

function run(binary, args, { cwd, timeout = 120000 } = {}) {
  return new Promise((resolveRun, reject) => {
    const proc = spawn(binary, args, { cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], shell: false });
    let stdout = '', stderr = '', finished = false;
    const timer = setTimeout(() => { proc.kill('SIGKILL'); finish(new Error('The engine validation timed out.')); }, timeout);
    function finish(error, result) { if (finished) return; finished = true; clearTimeout(timer); error ? reject(error) : resolveRun(result); }
    proc.stdout.on('data', data => { if (stdout.length < 2e6) stdout += data.toString(); });
    proc.stderr.on('data', data => { if (stderr.length < 2e6) stderr += data.toString(); });
    proc.on('error', error => finish(new Error(`The engine could not launch: ${error.message}`)));
    proc.on('close', code => finish(null, { code, stdout, stderr }));
  });
}

export async function validateEngine(binary, { resourcesDir, validationDir, expectedCommit, expectedPatch } = {}) {
  if (!existsSync(binary) || statSync(binary).size < 1024) throw new Error('The update does not contain a SimulationCraft executable.');
  if (process.platform !== 'win32') chmodSync(binary, 0o755);
  mkdirSync(validationDir, { recursive: true });
  const probe = await run(binary, ['display_build=1'], { cwd: validationDir, timeout: 20000 });
  const banner = `${probe.stdout}\n${probe.stderr}`;
  if (!/SimulationCraft\s+\S+\s+for World of Warcraft/i.test(banner)) throw new Error('Engine verification did not identify SimulationCraft.');
  const fixturePath = join(resourcesDir, 'examples', 'warrior.simc');
  if (!existsSync(fixturePath)) throw new Error('The bundled engine validation profile is missing.');
  const input = join(validationDir, 'validation.simc');
  const jsonPath = join(validationDir, 'validation.json');
  writeFileSync(input, readFileSync(fixturePath));
  const result = await run(binary, [input, 'item_db_source=local', 'iterations=20', 'target_error=0', 'max_time=15', 'vary_combat_length=0', 'threads=1', 'seed=918273', `json2=${jsonPath}`], { cwd: validationDir, timeout: 120000 });
  writeFileSync(join(validationDir, 'validation.log'), result.stdout + '\n' + result.stderr);
  if (result.code !== 0 || !existsSync(jsonPath)) throw new Error(`The new engine failed its validation simulation: ${(result.stderr || result.stdout).slice(-2000)}`);
  const report = readJson(jsonPath);
  const dps = report.sim?.players?.[0]?.collected_data?.dps?.mean;
  if (!Number.isFinite(dps) || dps <= 0) throw new Error('The new engine did not produce a valid positive DPS result.');
  const gitCommit = report.git_revision || report.git?.revision || report.sim?.options?.git_revision;
  if (expectedCommit && gitCommit && !gitCommit.startsWith(expectedCommit) && !expectedCommit.startsWith(gitCommit)) throw new Error('The executable source commit differs from its trusted manifest.');
  const live = report.sim?.options?.dbc?.Live;
  const patch = live?.wow_version || banner.match(/World of Warcraft\s+([\d.]+)/)?.[1];
  if (expectedPatch && patch && !String(patch).startsWith(expectedPatch)) throw new Error('The executable game patch differs from its trusted manifest.');
  return { verifiedAt: now(), banner: banner.split('\n').find(line => /SimulationCraft/.test(line)), dps, version: report.version, patch: expectedPatch ?? patch ?? null, gameVersion: patch ?? null, commit: expectedCommit ?? gitCommit ?? null };
}

export class UpdateManager {
  constructor({ dataDir, resourcesDir, appVersion, getSettings = () => ({}), onChange = () => {}, isBusy = () => false, fetchImpl = fetch }) {
    this.dataDir = dataDir;
    this.resourcesDir = resourcesDir;
    this.appVersion = appVersion;
    this.getSettings = getSettings;
    this.onChange = onChange;
    this.isBusy = isBusy;
    this.fetchImpl = fetchImpl;
    this.root = join(dataDir, 'updates');
    mkdirSync(this.root, { recursive: true });
    this.config = readJson(join(resourcesDir, 'update-config.json'));
    this.stateFile = join(this.root, 'state.json');
    this.state = readJson(this.stateFile, { previousEngines: [], previousData: [], logs: [] });
    this.state.previousEngines ??= [];
    this.state.previousData ??= [];
    this.state.logs ??= [];
    this.info = { checking: false, busy: false, checkedAt: this.state.checkedAt ?? null, app: {}, engine: {}, data: {}, addon: { status: 'Unable to check' }, upstream: {} };
    this.manifest = null;
    this.pending = {};
    this.timer = null;
    this.startupTimer = null;
    this.refreshInstalled();
  }

  save() { atomicJson(this.stateFile, this.state); }
  emit() { this.onChange(this.status()); }
  log(message) { this.state.logs.push({ time: now(), message }); this.state.logs = this.state.logs.slice(-200); this.save(); this.emit(); }

  getEngine() {
    if (this.state.engine) {
      try {
        const directory = containedPath(this.root, this.state.engine.directory);
        const path = containedPath(directory, this.state.engine.artifact.entrypoint);
        if (existsSync(path)) return { ...this.state.engine.artifact, ...this.state.engine.verification, path, bundled: false };
      } catch { /* Invalid/missing activation falls back to the bundled engine. */ }
    }
    const manifest = readJson(join(this.resourcesDir, 'engine', 'manifest.json'));
    const entrypoint = manifest.entrypoint || manifest.executable || (process.platform === 'win32' ? 'simc.exe' : 'simc');
    const path = containedPath(join(this.resourcesDir, 'engine'), entrypoint);
    return { ...manifest, path, bundled: true };
  }

  getDataPath() {
    if (this.state.data) {
      try { const path = containedPath(this.root, this.state.data.directory + '/loot.json'); if (existsSync(path)) return path; } catch { /* Use bundled data. */ }
    }
    return join(this.resourcesDir, 'data', 'loot.json');
  }

  refreshInstalled() {
    const engine = this.getEngine(), data = this.getDataset();
    this.info.app = { status: 'Unable to check', message: 'No verified release check has completed in this session.', ...this.info.app, installed: this.appVersion };
    this.info.engine = { status: 'Unable to check', message: 'No verified release check has completed in this session.', ...this.info.engine, installed: engine.version ?? 'Unknown', commit: engine.commit ?? null, patch: engine.patch ?? engine.gameVersion ?? null, verifiedAt: engine.verifiedAt ?? null, channel: cleanChannel(this.getSettings().channel), path: engine.path };
    this.info.data = { status: 'Unable to check', message: 'No verified release check has completed in this session.', ...this.info.data, installed: data.version ?? 'Unknown', patch: data.patch ?? null, season: data.season ?? null, refreshedAt: data.extractedAt ?? null, source: data.source ?? null, notice: data.notice ?? null };
  }

  getDataset() {
    const path=this.getDataPath();
    if(this.datasetPath!==path){this.datasetCache=readJson(path);this.datasetPath=path;}
    return this.datasetCache;
  }

  status() {
    this.refreshInstalled();
    const statuses = ['app', 'engine', 'data'].map(key => this.info[key].status);
    const configured=Boolean(this.config.manifestUrl&&Object.keys(this.config.publicKeys??{}).length);
    const summary = !configured?'Manual updates':this.info.busy ? 'Installing verified updates' : statuses.includes('Update available') ? `${this.info.engine.status === 'Update available' ? 'SimulationCraft' : this.info.data.status === 'Update available' ? 'WoW loot data' : 'SimLabs'} update available` : statuses.every(value => value === 'Up to date') ? 'All components current' : 'Update check unavailable';
    return structuredClone({ ...this.info, logs: this.state.logs, summary, repositoryUrl: this.config.repositoryUrl ?? null, configured: Boolean(this.config.manifestUrl && Object.keys(this.config.publicKeys ?? {}).length), canRollback: Boolean(this.state.engine) });
  }

  start() {
    this.stop();
    const settings = this.getSettings();
    if (settings.autoCheck === false) return;
    const frequency = Math.max(1, Math.min(720, Number(settings.checkHours) || 24)) * 3600000;
    const perform = async () => {
      try {
        await this.check();
        const current = this.getSettings();
        if (current.autoInstall && !this.isBusy()) await this.install('all', { unattended: true });
        else if (current.autoDownload) await this.stageAvailable();
      } catch (error) { this.log(`Automatic update check: ${error.message}`); }
    };
    this.startupTimer = setTimeout(perform, 1500);
    this.startupTimer.unref?.();
    this.timer = setInterval(perform, frequency);
    this.timer.unref?.();
  }

  stop() { clearTimeout(this.startupTimer); clearInterval(this.timer); this.timer = null; this.startupTimer = null; }

  async officialMetadata() {
    const api = async path => JSON.parse((await download(`https://api.github.com/${path}`, { allowedHosts: ['api.github.com'], maxBytes: MAX_MANIFEST_BYTES, timeoutMs: 20000, fetchImpl: this.fetchImpl })).toString());
    const results = await Promise.allSettled([
      api('repos/simulationcraft/simc/commits/midnight'),
      api('repos/simulationcraft/simc-addon/releases/latest'),
      download('https://downloads.simulationcraft.org/', { allowedHosts: ['downloads.simulationcraft.org'], maxBytes: MAX_MANIFEST_BYTES, timeoutMs: 20000, fetchImpl: this.fetchImpl })
    ]);
    if (results[0].status === 'fulfilled') {
      const result = results[0].value;
      this.info.upstream = { commit: result.sha, date: result.commit?.committer?.date, url: result.html_url, status: 'Checked' };
    } else this.info.upstream = { status: 'Unable to check', message: results[0].reason.message };
    if (results[1].status === 'fulfilled') {
      const release = results[1].value;
      this.info.addon = { version: release.tag_name, url: release.html_url, status: 'Checked', message: 'Use a fresh /simc export after game patches. Addon version does not prove engine patch compatibility.' };
    } else this.info.addon = { status: 'Unable to check', url: 'https://github.com/simulationcraft/simc-addon', message: results[1].reason.message };
    if (results[2].status === 'fulfilled') {
      const html = results[2].value.toString();
      const names = [...html.matchAll(/href=["']([^"']*simc-[^"']+\.(?:7z|zip|dmg))["']/g)].map(match => match[1]);
      this.info.upstream.nightlyStatus = names.length ? 'Checked' : 'Unable to check';
      this.info.upstream.nightlyBuilds = names.slice(0, 30);
      this.info.upstream.nightlyMessage = names.length ? 'Official builds discovered. Installation requires an authenticated SimLabs compatibility manifest; upstream file names alone are not trusted update verification.' : 'The official listing did not expose a recognizable compatible build.';
    } else { this.info.upstream.nightlyStatus = 'Unable to check'; this.info.upstream.nightlyMessage = results[2].reason.message; }
  }

  async check() {
    if (this.info.checking || this.info.busy) return this.status();
    this.info.checking = true;
    this.pending = {};
    this.emit();
    const official = this.officialMetadata();
    try {
      if (!this.config.manifestUrl || !Object.keys(this.config.publicKeys ?? {}).length){for(const component of ['app','engine','data'])this.info[component]={...this.info[component],status:'Manual update',available:false,message:'Automatic updates are not connected in this build. Install a newer SimLabs installer or extract a newer portable release; your saved characters and reports are kept separately.'};this.state.checkedAt=now();this.info.checkedAt=this.state.checkedAt;return this.status();}
      const buffer = await download(this.config.manifestUrl, { allowedHosts: this.config.allowedHosts ?? DEFAULT_HOSTS, maxBytes: MAX_MANIFEST_BYTES, timeoutMs: 30000, fetchImpl: this.fetchImpl });
      this.manifest = verifyManifest(JSON.parse(buffer.toString()), this.config.publicKeys, { previousGeneratedAt: this.state.manifestGeneratedAt });
      const channel = cleanChannel(this.getSettings().channel);
      const installedEngine = this.getEngine();
      for (const component of ['app', 'engine', 'data']) {
        const choices = this.manifest.components[component].filter(artifact => artifact.channel === (component === 'engine' ? channel : 'recommended') && [process.platform, 'any'].includes(artifact.platform) && [process.arch, 'any'].includes(artifact.arch)).sort((a, b) => versionCompare(b.version, a.version));
        const latest = choices[0];
        if (!latest) { this.info[component] = { ...this.info[component], status: 'Unable to check', available: false, message: 'The signed feed has no compatible platform/channel release.' }; continue; }
        try { assertArtifactCompatible(latest, { appVersion: this.appVersion }); }
        catch (error) { this.info[component] = { ...this.info[component], latest: latest.version, status: 'Unsupported patch', available: false, message: error.message }; continue; }
        const installed = component === 'engine' ? installedEngine : component === 'data' ? readJson(this.getDataPath()) : { version: this.appVersion };
        const changed = component === 'engine' && latest.commit && installed.commit ? latest.commit !== installed.commit : versionCompare(latest.version, installed.version) > 0;
        this.info[component] = { ...this.info[component], latest: latest.version, status: changed ? 'Update available' : 'Up to date', available: changed, message: latest.notes ?? null, releaseNotes: latest.releaseNotes ?? latest.notes ?? null };
        if (changed) this.pending[component] = latest;
      }
      const patch = this.manifest.currentPatch;
      if (this.getSettings().notifyPatches !== false && patch && !installedEngine.supportedPatches?.includes(patch) && patch !== installedEngine.patch) {
        this.info.engine.patchWarning = 'The installed SimulationCraft engine may not fully support the current WoW patch. Results may be inaccurate until upstream support is available.';
      } else delete this.info.engine.patchWarning;
      this.state.manifestGeneratedAt = this.manifest.generatedAt;
      this.state.checkedAt = now();
      this.info.checkedAt = this.state.checkedAt;
      this.log('Verified signed component metadata.');
    } catch (error) {
      this.manifest = null;
      const status = /ENOTFOUND|ENETUNREACH|EAI_AGAIN|ECONNREFUSED|network|fetch failed/i.test(error.message) ? 'Offline' : 'Unable to check';
      for (const component of ['app', 'engine', 'data']) this.info[component] = { ...this.info[component], status, available: false, message: error.message };
      this.log(`Update check unavailable: ${error.message}`);
    } finally {
      await official;
      this.info.checking = false;
      this.save();
      this.emit();
    }
    return this.status();
  }

  async fetchArtifact(component, artifact) {
    const cacheDir = join(this.root, 'downloads');
    mkdirSync(cacheDir, { recursive: true });
    const path = join(cacheDir, `${artifact.sha256}.${artifact.format}`);
    if (existsSync(path)) {
      const cached = readFileSync(path);
      if (cached.length === artifact.size && sha256(cached) === artifact.sha256.toLowerCase()) return path;
      rmSync(path, { force: true });
    }
    this.info[component].status = 'Downloading';
    this.emit();
    let last = 0;
    const buffer = await download(artifact.url, { allowedHosts: this.config.allowedHosts ?? DEFAULT_HOSTS, expectedSize: artifact.size, maxBytes: artifact.size, fetchImpl: this.fetchImpl, onProgress: progress => { if (Date.now() - last < 250) return; last = Date.now(); this.info[component].progress = progress; this.emit(); } });
    if (sha256(buffer) !== artifact.sha256.toLowerCase()) throw new Error('Downloaded artifact failed SHA-256 integrity verification.');
    const temporary = `${path}.${randomUUID()}.tmp`;
    writeFileSync(temporary, buffer);
    renameSync(temporary, path);
    this.info[component].progress = null;
    return path;
  }

  async stageAvailable() {
    if (this.info.busy || !this.manifest) return;
    this.info.busy = true;
    try {
      for (const [component, artifact] of Object.entries(this.pending)) {
        await this.fetchArtifact(component, artifact);
        this.info[component].status = 'Update available';
        this.info[component].message = 'Verified download ready to install.';
      }
    } catch (error) { this.log(`Automatic download failed; installed components are unchanged: ${error.message}`); }
    finally { this.info.busy = false; this.emit(); }
  }

  async install(component = 'all', { unattended = false } = {}) {
    if (!['all', 'app', 'engine', 'data'].includes(component)) throw new Error('Unknown update component.');
    if(!this.config.manifestUrl||!Object.keys(this.config.publicKeys??{}).length)return{installed:[],skipped:true,reason:'unconfigured',message:'Automatic updates are not connected. Use a newer SimLabs installer or portable release. Your current installation and saved data are unchanged.'};
    if (this.info.busy) throw new Error('An update is already in progress.');
    if (this.isBusy()) throw new Error('Finish or cancel active simulations before installing updates.');
    if (!this.manifest) await this.check();
    if (!this.manifest) throw new Error('No authenticated update manifest is available. The current installation is unchanged.');
    if (Date.parse(this.manifest.expiresAt) < Date.now()) { this.manifest = null; throw new Error('The verified update metadata has expired. Check for updates again.'); }
    const components = component === 'all' ? ['engine', 'data', 'app'] : [component];
    const targets = components.filter(key => this.pending[key]);
    if (!targets.length) {
      if (components.includes('app') && this.state.pendingApp && !unattended) {
        const pending = this.state.pendingApp;
        const path = containedPath(this.root, pending.path);
        if (!existsSync(path) || sha256(readFileSync(path)) !== pending.artifact.sha256) throw new Error('The staged application installer is missing or failed integrity verification. Check for updates again.');
        return { installed: [], installerPath: path, format: pending.artifact.format, restartRequired: true };
      }
      return { installed: [], message: 'No compatible updates are available.' };
    }
    this.info.busy = true;
    this.emit();
    const staged = {};
    const previous = { engine: this.state.engine ?? null, data: this.state.data ?? null, previousEngines: [...this.state.previousEngines], previousData: [...this.state.previousData] };
    let activating = false;
    try {
      for (const key of targets) {
        const artifact = this.pending[key];
        const candidateEngine = staged.engine?.artifact ?? this.getEngine();
        assertArtifactCompatible(artifact, { appVersion: this.appVersion, enginePatch: candidateEngine.patch ?? candidateEngine.gameVersion });
        const archive = await this.fetchArtifact(key, artifact);
        if (key === 'app') { staged.app = { artifact, installerPath: archive }; continue; }
        const relative = `${key}/${artifact.version}-${randomUUID()}`;
        const directory = containedPath(this.root, relative);
        mkdirSync(directory, { recursive: true });
        staged[key] = { directory: relative, artifact };
        this.info[key].status = 'Installing'; this.emit();
        if (key === 'engine') {
          await extractZipSafe(readFileSync(archive), directory);
          const binary = containedPath(directory, artifact.entrypoint);
          this.info[key].status = 'Verification in progress'; this.emit();
          const verification = await validateEngine(binary, { resourcesDir: this.resourcesDir, validationDir: join(directory, 'simlabs-validation'), expectedCommit: artifact.commit, expectedPatch: artifact.patch });
          staged[key].verification = verification;
          atomicJson(join(directory, 'simlabs-engine.json'), { ...artifact, ...verification });
        } else {
          const data = validateDataset(readJson(archive, null));
          if (data.version !== artifact.version || data.patch !== artifact.requiredEnginePatch) throw new Error('Dataset contents do not match the signed version and patch metadata.');
          writeFileSync(join(directory, 'loot.json'), readFileSync(archive));
          staged[key].verification = { verifiedAt: now(), sha256: artifact.sha256 };
        }
      }
      // Engine/data activation is one atomic pointer change. All smoke tests
      // have already passed, and neither running binaries nor user files change.
      const activeData = staged.data ? readJson(join(containedPath(this.root, staged.data.directory), 'loot.json')) : readJson(this.getDataPath());
      const nextPatch = staged.engine?.artifact.patch ?? this.getEngine().patch;
      if (activeData.requiredEnginePatch && activeData.requiredEnginePatch !== nextPatch) throw new Error('The selected engine and loot dataset support different patches. Install compatible engine and data updates together.');
      if (this.isBusy()) throw new Error('A simulation started during download. Installation was deferred; current components remain active.');
      activating = true;
      for (const key of ['engine', 'data']) {
        if (!staged[key]) continue;
        if (this.state[key]) this.state[key === 'engine' ? 'previousEngines' : 'previousData'].unshift(this.state[key]);
        this.state[key] = staged[key];
      }
      this.save();
      const installed = [];
      for (const key of targets) {
        if (key === 'app') {
          this.state.pendingApp = { artifact: staged.app.artifact, path: `downloads/${staged.app.artifact.sha256}.${staged.app.artifact.format}` };
          this.save();
          this.info.app.status = 'Restart required';
          this.info.app.message = unattended ? 'Verified installer downloaded. Open Update Center to apply the application update.' : 'Verified installer is ready. Close SimLabs and complete installation.';
        } else { this.info[key].status = 'Up to date'; this.info[key].available = false; this.info[key].message = 'Activated after successful verification.'; installed.push(key); }
        delete this.pending[key];
      }
      this.prune();
      this.log(`Activated verified updates: ${installed.join(', ') || 'application installer staged'}.`);
      return { installed, ...(staged.app && !unattended ? { installerPath: staged.app.installerPath, format: staged.app.artifact.format } : {}), restartRequired: Boolean(staged.app) };
    } catch (error) {
      if (activating) { Object.assign(this.state, previous); this.save(); }
      for (const key of targets) this.info[key] = { ...this.info[key], status: 'Verification failed', message: error.message };
      for (const key of ['engine', 'data']) if (staged[key]) { try { rmSync(containedPath(this.root, staged[key].directory), { recursive: true, force: true }); } catch { /* Harmless unused staging files can be cleaned later. */ } }
      this.log(`Update failed; previous engine and dataset preserved: ${error.message}`);
      throw error;
    } finally { this.info.busy = false; this.refreshInstalled(); this.emit(); }
  }

  async rollback() {
    if (this.info.busy || this.isBusy()) throw new Error('Finish active simulations or updates before rolling back the engine.');
    if (!this.state.engine) throw new Error('The bundled engine is already active.');
    const current = this.state.engine;
    const old = this.state.previousEngines.shift() ?? null;
    if (old) {
      const binary = containedPath(containedPath(this.root, old.directory), old.artifact.entrypoint);
      if (!existsSync(binary)) throw new Error('The previous verified engine files are missing.');
    }
    this.state.engine = old;
    // Keep the active dataset only when it is compatible with the previous engine.
    const patch = this.getEngine().patch ?? this.getEngine().gameVersion;
    if (this.state.data?.artifact.requiredEnginePatch && patch !== this.state.data.artifact.requiredEnginePatch) {
      const match = this.state.previousData.find(value => value.artifact.requiredEnginePatch === patch);
      if (this.state.data) this.state.previousData.unshift(this.state.data);
      this.state.data = match ?? null;
    }
    this.state.previousEngines.push(current);
    this.save();
    this.info.engine.status = 'Unable to check';
    this.info.engine.message = 'Restored a previously verified engine. Check for updates to refresh channel status.';
    this.info.data.status = 'Unable to check';
    this.log('Engine rollback completed without changing history or character data.');
    return this.status();
  }

  prune() {
    const keep = Math.max(1, Math.min(10, Number(this.getSettings().keepEngines) || 2));
    for (const key of ['previousEngines', 'previousData']) {
      const removed = this.state[key].splice(keep);
      for (const item of removed) {
        if (item.directory === this.state.engine?.directory || item.directory === this.state.data?.directory) continue;
        try { rmSync(containedPath(this.root, item.directory), { recursive: true, force: true }); } catch { /* Cleanup failure does not invalidate an installed update. */ }
      }
    }
    this.save();
  }
}
