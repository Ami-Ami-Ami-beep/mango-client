// Findet ein passendes Java automatisch – oder lädt die offizielle Java-Laufzeit von Mojang.
// So muss niemand einen Java-Pfad eintragen.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const RUNTIME_INDEX = 'https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json';
const UA = { 'User-Agent': 'MangoLauncher/1.0.0' };
const PLATFORM = process.arch === 'arm64' ? 'windows-arm64' : process.arch === 'ia32' ? 'windows-x86' : 'windows-x64';

/** Liest die Java-Hauptversion aus der "release"-Datei eines JDK/JRE-Ordners. */
function javaMajor(javaExe) {
  try {
    const home = path.dirname(path.dirname(javaExe));
    const rel = fs.readFileSync(path.join(home, 'release'), 'utf8');
    const m = rel.match(/JAVA_VERSION="(\d+)(?:\.(\d+))?/);
    if (!m) return null;
    return m[1] === '1' ? Number(m[2]) : Number(m[1]);
  } catch {
    return null;
  }
}

/** Sucht installierte Java-Versionen (JAVA_HOME, übliche Ordner, eigene Laufzeiten des Launchers). */
function findInstalledJava(major, root) {
  const candidates = [];
  if (process.env.JAVA_HOME) candidates.push(path.join(process.env.JAVA_HOME, 'bin', 'javaw.exe'));
  const roots = [
    'C:\\Program Files\\Amazon Corretto', 'C:\\Program Files\\Java', 'C:\\Program Files\\Eclipse Adoptium',
    'C:\\Program Files\\Microsoft', 'C:\\Program Files\\Zulu', 'C:\\Program Files\\BellSoft',
  ];
  if (root) roots.unshift(path.join(root, 'runtime'));
  for (const r of roots) {
    try {
      for (const d of fs.readdirSync(r)) candidates.push(path.join(r, d, 'bin', 'javaw.exe'));
    } catch { /* gibt es nicht */ }
  }
  return candidates.find((c) => fs.existsSync(c) && javaMajor(c) === major) || null;
}

async function download(url, dest, sha1) {
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (sha1 && crypto.createHash('sha1').update(buf).digest('hex') !== sha1) throw new Error('Prüfsumme falsch');
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
      return;
    } catch (e) {
      if (i === 3) throw e;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
}

/** Lädt Mojangs Java-Laufzeit (z. B. "java-runtime-epsilon" = Java 25) in <root>/runtime/<name>. */
async function downloadRuntime(component, root, onProgress) {
  const index = await (await fetch(RUNTIME_INDEX, { headers: UA })).json();
  const entry = index[PLATFORM] && index[PLATFORM][component] && index[PLATFORM][component][0];
  if (!entry) throw new Error(`Für dieses System gibt es keine Java-Laufzeit "${component}".`);
  const dir = path.join(root, 'runtime', component);
  const doneMarker = path.join(dir, '.mango-version');
  const javaw = path.join(dir, 'bin', 'javaw.exe');
  try {
    if (fs.readFileSync(doneMarker, 'utf8') === entry.version.name && fs.existsSync(javaw)) return javaw;
  } catch { /* noch nicht da */ }

  const manifest = await (await fetch(entry.manifest.url, { headers: UA })).json();
  const files = Object.entries(manifest.files).filter(([, f]) => f.type === 'file');
  let done = 0;
  let idx = 0;
  const worker = async () => {
    while (idx < files.length) {
      const [rel, f] = files[idx++];
      const dest = path.join(dir, ...rel.split('/'));
      const raw = f.downloads.raw;
      if (!(fs.existsSync(dest) && fs.statSync(dest).size === raw.size)) await download(raw.url, dest, raw.sha1);
      done++;
      if (onProgress && (done % 10 === 0 || done === files.length)) onProgress({ stage: 'Java wird eingerichtet', done, total: files.length });
    }
  };
  await Promise.all(Array.from({ length: 12 }, worker));
  fs.writeFileSync(doneMarker, entry.version.name);
  return javaw;
}

/**
 * Liefert den Pfad zu javaw.exe.
 * - Eigener Pfad in den Einstellungen (nur wenn "automatisch" aus ist)
 * - sonst installiertes Java mit passender Version
 * - sonst Download der offiziellen Laufzeit von Mojang
 */
async function resolveJava(settings, javaVersion, root, onProgress) {
  const major = (javaVersion && javaVersion.majorVersion) || 25;
  if (!settings.javaAuto) {
    if (settings.javaPath && fs.existsSync(settings.javaPath)) return settings.javaPath;
    throw new Error(`Java wurde nicht gefunden:\n${settings.javaPath}\nTipp: In den Einstellungen unter „Erweitert“ auf „Java automatisch“ stellen.`);
  }
  const found = findInstalledJava(major, root);
  if (found) return found;
  onProgress && onProgress({ stage: `Java ${major} wird heruntergeladen` });
  return downloadRuntime((javaVersion && javaVersion.component) || 'java-runtime-epsilon', root, onProgress);
}

module.exports = { resolveJava, findInstalledJava, javaMajor };
