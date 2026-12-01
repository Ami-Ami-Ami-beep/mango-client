// Installiert Minecraft + Fabric und startet das Spiel.
// Alle Downloads kommen von den offiziellen Servern (Mojang, FabricMC, Modrinth).
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { resolveJava } = require('./java');

const MOJANG_MANIFEST = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const FABRIC_META = 'https://meta.fabricmc.net/v2';
const ASSET_BASE = 'https://resources.download.minecraft.net';
const UA = { 'User-Agent': 'MangoLauncher/1.0.0' };

// Feste Versionen für den Mango Client
const FABRIC_LOADER = '0.20.1';
const PINNED_FABRIC_API = { '26.3': '0.167.0+26.3' };
const MANGO_MC_VERSION = '26.3';

// ---------- kleine Helfer ----------

async function fetchJson(url) {
  let lastErr;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (!res.ok) throw new Error(`HTTP ${res.status} bei ${url}`);
      return await res.json();
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw lastErr;
}

function sha1File(file) {
  return crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex');
}

async function download(url, dest, { sha1, size } = {}) {
  if (fs.existsSync(dest)) {
    const st = fs.statSync(dest);
    if (size == null || st.size === size) {
      if (!sha1 || size != null || sha1File(dest) === sha1) return false;
    }
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  let lastErr;
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (!res.ok) throw new Error(`HTTP ${res.status} bei ${url}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (sha1) {
        const got = crypto.createHash('sha1').update(buf).digest('hex');
        if (got !== sha1) throw new Error(`Prüfsumme falsch: ${path.basename(dest)}`);
      }
      const tmp = dest + '.part';
      fs.writeFileSync(tmp, buf);
      fs.renameSync(tmp, dest);
      return true;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw lastErr;
}

async function pool(items, limit, worker) {
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const my = idx++;
      await worker(items[my], my);
    }
  });
  await Promise.all(runners);
}

function mavenPath(name) {
  const [group, artifact, version, classifier] = name.split(':');
  const file = `${artifact}-${version}${classifier ? '-' + classifier : ''}.jar`;
  return [...group.split('.'), artifact, version, file].join('/');
}

function libKey(name) {
  const p = name.split(':');
  return `${p[0]}:${p[1]}${p[3] ? ':' + p[3] : ''}`;
}

function compareVersion(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

const OS_NAME = { win32: 'windows', darwin: 'osx', linux: 'linux' }[process.platform];

function ruleMatches(rule, features) {
  if (rule.os) {
    if (rule.os.name && rule.os.name !== OS_NAME) return false;
    if (rule.os.arch && rule.os.arch !== (process.arch === 'ia32' ? 'x86' : process.arch)) return false;
    if (rule.os.version && !new RegExp(rule.os.version).test(os.release())) return false;
    if (rule.os.versionRange) {
      const { min, max } = rule.os.versionRange;
      if (min && compareVersion(os.release(), min) < 0) return false;
      if (max && compareVersion(os.release(), max) >= 0) return false;
    }
  }
  if (rule.features) {
    for (const [k, v] of Object.entries(rule.features)) {
      if (!!features[k] !== v) return false;
    }
  }
  return true;
}

function rulesAllow(rules, features = {}) {
  if (!rules || !rules.length) return true;
  let allowed = false;
  for (const r of rules) if (ruleMatches(r, features)) allowed = r.action === 'allow';
  return allowed;
}

function flattenArgs(list, features) {
  const out = [];
  for (const a of list || []) {
    if (typeof a === 'string') out.push(a);
    else if (rulesAllow(a.rules, features)) out.push(...[].concat(a.value));
  }
  return out;
}

/** Zerlegt "-Xss2M -Dfoo=\"a b\"" in einzelne Argumente (Anführungszeichen halten Leerzeichen zusammen). */
function splitArgs(s) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(String(s || '')))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

function offlineUuid(name) {
  const h = crypto.createHash('md5').update('OfflinePlayer:' + name).digest();
  h[6] = (h[6] & 0x0f) | 0x30;
  h[8] = (h[8] & 0x3f) | 0x80;
  return h.toString('hex');
}

// ---------- Versionslisten ----------

let manifestCache = null;
async function getManifest() {
  if (!manifestCache) manifestCache = await fetchJson(MOJANG_MANIFEST);
  return manifestCache;
}

/** Release-Versionen, die Fabric unterstützt (neueste zuerst). */
async function listVersions() {
  const [manifest, fabricGames] = await Promise.all([getManifest(), fetchJson(`${FABRIC_META}/versions/game`)]);
  const fabricIds = new Set(fabricGames.map((g) => g.version));
  return manifest.versions
    .filter((v) => v.type === 'release' && fabricIds.has(v.id) && v.releaseTime >= '2023-06-01')
    .map((v) => v.id);
}

// ---------- Installation ----------

class GameManager {
  constructor(root) {
    this.root = root; // z. B. %APPDATA%\.mangolauncher
    this.running = null;
  }

  dir(...p) {
    return path.join(this.root, ...p);
  }

  async install(profile, settings, onProgress) {
    const mc = profile.version;
    const report = (stage, done = 0, total = 0) => onProgress && onProgress({ stage, done, total });

    report('Versionsdaten laden');
    const manifest = await getManifest();
    const entry = manifest.versions.find((v) => v.id === mc);
    if (!entry) throw new Error(`Minecraft ${mc} wurde nicht gefunden.`);
    const vjPath = this.dir('versions', mc, `${mc}.json`);
    await download(entry.url, vjPath, { sha1: entry.sha1 });
    const vj = JSON.parse(fs.readFileSync(vjPath, 'utf8'));

    // Fabric-Profil
    const fabricId = `fabric-loader-${FABRIC_LOADER}-${mc}`;
    const fjPath = this.dir('versions', fabricId, `${fabricId}.json`);
    if (!fs.existsSync(fjPath)) {
      const fj = await fetchJson(`${FABRIC_META}/versions/loader/${encodeURIComponent(mc)}/${FABRIC_LOADER}/profile/json`);
      fs.mkdirSync(path.dirname(fjPath), { recursive: true });
      fs.writeFileSync(fjPath, JSON.stringify(fj, null, 2));
    }
    const fj = JSON.parse(fs.readFileSync(fjPath, 'utf8'));

    // Bibliotheken (Fabric zuerst, damit doppelte Pakete wie ASM nur einmal vorkommen)
    const jobs = [];
    const classpath = [];
    const seen = new Set();
    for (const lib of fj.libraries) {
      const key = libKey(lib.name);
      if (seen.has(key)) continue;
      seen.add(key);
      const rel = mavenPath(lib.name);
      const dest = this.dir('libraries', ...rel.split('/'));
      jobs.push({ url: (lib.url || 'https://maven.fabricmc.net/') + rel, dest, sha1: lib.sha1, size: lib.size });
      classpath.push(dest);
    }
    for (const lib of vj.libraries) {
      if (!rulesAllow(lib.rules)) continue;
      const art = lib.downloads && lib.downloads.artifact;
      if (!art) continue;
      const key = libKey(lib.name);
      if (seen.has(key)) continue;
      seen.add(key);
      const dest = this.dir('libraries', ...art.path.split('/'));
      jobs.push({ url: art.url, dest, sha1: art.sha1, size: art.size });
      classpath.push(dest);
    }
    // Spiel selbst
    const clientJar = this.dir('versions', mc, `${mc}.jar`);
    jobs.push({ url: vj.downloads.client.url, dest: clientJar, sha1: vj.downloads.client.sha1, size: vj.downloads.client.size });
    classpath.push(clientJar);

    // Logging-Konfiguration
    let loggingArg = null;
    if (vj.logging && vj.logging.client) {
      const lf = vj.logging.client.file;
      const dest = this.dir('assets', 'log_configs', lf.id);
      jobs.push({ url: lf.url, dest, sha1: lf.sha1, size: lf.size });
      loggingArg = vj.logging.client.argument.replace('${path}', dest);
    }

    let done = 0;
    report('Bibliotheken laden', 0, jobs.length);
    await pool(jobs, 8, async (j) => {
      await download(j.url, j.dest, j);
      report('Bibliotheken laden', ++done, jobs.length);
    });

    // Assets (Texturen, Sounds, Sprachen)
    report('Assets prüfen');
    const ai = vj.assetIndex;
    const aiPath = this.dir('assets', 'indexes', `${ai.id}.json`);
    await download(ai.url, aiPath, { sha1: ai.sha1, size: ai.size });
    const objects = Object.values(JSON.parse(fs.readFileSync(aiPath, 'utf8')).objects);
    done = 0;
    report('Assets laden', 0, objects.length);
    await pool(objects, 24, async (o) => {
      const sub = o.hash.slice(0, 2);
      await download(`${ASSET_BASE}/${sub}/${o.hash}`, this.dir('assets', 'objects', sub, o.hash), { sha1: o.hash, size: o.size });
      done++;
      if (done % 50 === 0 || done === objects.length) report('Assets laden', done, objects.length);
    });

    // Mods
    report('Mods vorbereiten');
    const gameDir = this.dir('instances', profile.id);
    const modsDir = path.join(gameDir, 'mods');
    fs.mkdirSync(modsDir, { recursive: true });
    const wanted = [];
    const apiFile = await this.ensureFabricApi(mc);
    if (apiFile) wanted.push(apiFile);
    // Der Mango Client liegt NICHT im sichtbaren mods-Ordner, sondern in einem versteckten
    // Launcher-Ordner und wird beim Start über -Dfabric.addMods geladen.
    let mangoJar = null;
    if (profile.mango && mc === MANGO_MC_VERSION) {
      if (!fs.existsSync(settings.modJar)) {
        throw new Error('Die Mango-Client-Datei fehlt. Bitte den Mango Client neu bauen (gradlew build).');
      }
      mangoJar = this.prepareHiddenMango(settings.modJar);
    }
    this.syncManagedMods(modsDir, wanted);
    // alte, sichtbare Kopien des Mango Clients entfernen
    for (const f of fs.readdirSync(modsDir)) {
      if (/^mango-client.*\.jar(\.disabled)?$/i.test(f)) fs.rmSync(path.join(modsDir, f), { force: true });
    }

    return { vj, fj, classpath, gameDir, loggingArg, mangoJar };
  }

  async ensureFabricApi(mc) {
    const pinned = PINNED_FABRIC_API[mc];
    const q = `game_versions=${encodeURIComponent(JSON.stringify([mc]))}&loaders=${encodeURIComponent('["fabric"]')}`;
    const versions = await fetchJson(`https://api.modrinth.com/v2/project/fabric-api/version?${q}`);
    const ver = pinned ? versions.find((v) => v.version_number === pinned) : versions[0];
    if (!ver) {
      if (pinned) throw new Error(`Fabric API ${pinned} wurde auf Modrinth nicht gefunden.`);
      return null;
    }
    const file = ver.files.find((f) => f.primary) || ver.files[0];
    const dest = this.dir('cache', 'mods', file.filename);
    await download(file.url, dest, { sha1: file.hashes.sha1, size: file.size });
    return dest;
  }

  /** Kopiert die Mango-Client-JAR in den versteckten Ordner <root>/runtime/mango. */
  prepareHiddenMango(srcJar) {
    const dir = this.dir('runtime', 'mango');
    fs.mkdirSync(dir, { recursive: true });
    const dest = path.join(dir, 'client.jar');
    const st = fs.statSync(srcJar);
    const cur = fs.existsSync(dest) && fs.statSync(dest);
    if (!cur || cur.size !== st.size || cur.mtimeMs < st.mtimeMs) fs.copyFileSync(srcJar, dest);
    if (process.platform === 'win32') {
      // Ordner unter Windows als versteckt markieren
      require('child_process').spawnSync('attrib', ['+h', dir], { windowsHide: true });
    }
    return dest;
  }

  /** Kopiert die vom Launcher verwalteten Mods; eigene Mods des Nutzers bleiben unberührt. */
  syncManagedMods(modsDir, wanted) {
    const listFile = path.join(modsDir, '.mango-managed.json');
    let old = [];
    try { old = JSON.parse(fs.readFileSync(listFile, 'utf8')); } catch { /* neu */ }
    const names = wanted.map((w) => path.basename(w));
    for (const n of old) {
      if (!names.includes(n)) fs.rmSync(path.join(modsDir, n), { force: true });
    }
    for (const w of wanted) fs.copyFileSync(w, path.join(modsDir, path.basename(w)));
    fs.writeFileSync(listFile, JSON.stringify(names));
  }

  // ---------- Start ----------

  async launch(profile, settings, account, { onProgress, onLog, onExit }) {
    if (this.running) throw new Error('Das Spiel läuft bereits.');
    const { vj, fj, classpath, gameDir, loggingArg, mangoJar } = await this.install(profile, settings, onProgress);
    onProgress && onProgress({ stage: 'Spiel wird gestartet' });

    const java = await resolveJava(settings, vj.javaVersion, this.root, onProgress);
    onProgress && onProgress({ stage: 'Spiel wird gestartet' });

    const nativesDir = this.dir('versions', profile.version, 'natives');
    fs.mkdirSync(nativesDir, { recursive: true });
    const vars = {
      auth_player_name: account.name,
      version_name: profile.version,
      game_directory: gameDir,
      assets_root: this.dir('assets'),
      assets_index_name: vj.assetIndex.id,
      auth_uuid: account.uuid || offlineUuid(account.name),
      auth_access_token: account.accessToken || '0',
      clientid: '',
      auth_xuid: account.xuid || '0',
      user_type: account.type === 'microsoft' ? 'msa' : 'legacy',
      version_type: 'Mango Client',
      natives_directory: nativesDir,
      launcher_name: 'mango-launcher',
      launcher_version: '1.0.0',
      classpath: classpath.join(path.delimiter),
      classpath_separator: path.delimiter,
      library_directory: this.dir('libraries'),
    };
    const fill = (s) => s.replace(/\$\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : ''));
    const features = {};

    // Profil-Werte gehen vor den globalen Einstellungen
    const ram = Math.max(1024, Math.floor(Number(profile.ramMb) || Number(settings.ramMb) || 4096));
    const userJvm = flattenArgs(vj.arguments['default-user-jvm'], features).filter((a) => !/^-Xm[sx]/.test(a));
    const jvm = [
      `-Xmx${ram}M`,
      `-Xms${Math.min(ram, 1024)}M`,
      ...userJvm,
      ...flattenArgs(vj.arguments.jvm, features).map(fill),
      ...flattenArgs(fj.arguments && fj.arguments.jvm, features).map(fill),
    ];
    if (mangoJar) jvm.push(`-Dfabric.addMods=${mangoJar}`);
    jvm.push(...splitArgs(profile.jvmArgs));
    // Die Mojang-Logging-Konfiguration (loggingArg) schreibt XML für Launcher-Logviewer.
    // Wir lassen sie weg, damit das Spiel-Protokoll im Launcher als normaler Text lesbar ist.
    void loggingArg;
    const game = [
      ...flattenArgs(vj.arguments.game, features).map(fill),
      ...flattenArgs(fj.arguments && fj.arguments.game, features).map(fill),
    ];
    const w = Math.floor(Number(profile.width)), h = Math.floor(Number(profile.height));
    if (w >= 320 && h >= 240) game.push('--width', String(w), '--height', String(h));
    if (profile.fullscreen) game.push('--fullscreen');
    const server = String(profile.server || '').trim();
    if (/^[A-Za-z0-9.\-]+(:\d{1,5})?$/.test(server)) game.push('--quickPlayMultiplayer', server);
    const args = [...jvm, fj.mainClass, ...game];

    fs.mkdirSync(path.join(gameDir, 'logs'), { recursive: true });
    const logFile = fs.createWriteStream(path.join(this.root, 'last-launch.log'));
    const safeArgs = args.map((a, i) => (args[i - 1] === '--accessToken' ? '***' : a));
    logFile.write(`> ${java} ${safeArgs.join(' ')}\n\n`);

    const child = spawn(java, args, { cwd: gameDir, windowsHide: false });
    this.running = child;
    const onData = (d) => {
      logFile.write(d);
      onLog && onLog(d.toString());
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (e) => {
      onLog && onLog(`Fehler beim Start: ${e.message}\n`);
    });
    child.on('close', (code) => {
      this.running = null;
      logFile.end();
      onExit && onExit(code);
    });
    return { pid: child.pid, logFile: path.join(this.root, 'last-launch.log') };
  }

  stop() {
    if (this.running) this.running.kill();
  }
}

module.exports = { GameManager, listVersions, offlineUuid, download, MANGO_MC_VERSION, FABRIC_LOADER, PINNED_FABRIC_API };
