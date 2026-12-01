// Mods, Ressourcenpakete und Shader aus Modrinth und CurseForge suchen und installieren.
// Modrinth braucht keinen Schlüssel. CurseForge erlaubt Downloads über seine API nur mit einem
// eigenen API-Schlüssel (kostenlos unter console.curseforge.com).
const fs = require('fs');
const path = require('path');
const { download } = require('./minecraft');

const UA = { 'User-Agent': 'MangoLauncher/1.0.0' };
const MR = 'https://api.modrinth.com/v2';
const CF = 'https://api.curseforge.com/v1';
const FABRIC_API_MR = 'P7dR8mSH'; // wird vom Launcher selbst verwaltet
const FABRIC_API_CF = 306612;

// Ordner im Profil je Inhaltstyp
const TYPES = {
  mod: { dir: 'mods', ext: ['.jar'], cfClass: 6, mrLoaders: ['fabric'] },
  resourcepack: { dir: 'resourcepacks', ext: ['.zip'], cfClass: 12, mrLoaders: ['minecraft'] },
  shader: { dir: 'shaderpacks', ext: ['.zip'], cfClass: 6552, mrLoaders: ['iris'] },
};

// Kategorie-Knöpfe: wie sie bei Modrinth bzw. CurseForge gesucht werden
const CATEGORIES = {
  mod: {
    alle: {},
    pvp: { q: 'pvp' },
    performance: { mrCats: ['optimization'], q: 'performance' },
    hud: { q: 'hud' },
    utility: { mrCats: ['utility'], q: 'utility' },
    minimap: { q: 'minimap' },
  },
  resourcepack: {
    alle: {},
    pvp: { q: 'pvp' },
    vanilla: { mrCats: ['vanilla-like'], q: 'vanilla' },
    simpel: { mrCats: ['simplistic'], q: 'simple' },
    realistisch: { mrCats: ['realistic'], q: 'realistic' },
  },
  shader: {
    alle: {},
    schnell: { mrCats: ['potato', 'low'], q: 'fast' },
    schoen: { mrCats: ['high', 'screenshot'], q: 'realistic' },
    vanilla: { mrCats: ['vanilla-like'], q: 'vanilla' },
  },
};

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers: { ...UA, ...headers } });
  if (res.status === 403 && url.startsWith(CF)) throw new Error('CurseForge-API-Schlüssel ist ungültig.');
  if (!res.ok) throw new Error(`Server antwortet nicht (${res.status}).`);
  return res.json();
}

const enc = (v) => encodeURIComponent(JSON.stringify(v));
const cfHeaders = (key) => {
  if (!key) throw new Error('Für CurseForge wird ein API-Schlüssel benötigt (Einstellungen → Erweitert).');
  return { 'x-api-key': key, Accept: 'application/json' };
};

// ---------- Suche ----------

async function search({ source, type, category, query, mcVersion, offset = 0, cfKey }) {
  const cat = (CATEGORIES[type] || {})[category] || {};
  const q = [query, cat.q && !cat.mrCats ? cat.q : ''].filter(Boolean).join(' ').trim();

  if (source === 'curseforge') {
    const qs = new URLSearchParams({
      gameId: 432, classId: TYPES[type].cfClass, gameVersion: mcVersion, sortField: 2, sortOrder: 'desc',
      pageSize: 24, index: offset, searchFilter: [query, cat.q].filter(Boolean).join(' '),
    });
    if (type === 'mod') qs.set('modLoaderType', 4);
    const r = await getJson(`${CF}/mods/search?${qs}`, cfHeaders(cfKey));
    return {
      total: r.pagination ? r.pagination.totalCount : r.data.length,
      hits: r.data.map((m) => ({
        source: 'curseforge', id: String(m.id), title: m.name, author: m.authors && m.authors[0] ? m.authors[0].name : '',
        description: m.summary, icon: m.logo ? m.logo.thumbnailUrl : null, downloads: m.downloadCount,
        url: m.links && m.links.websiteUrl,
      })),
    };
  }

  const facets = [[`project_type:${type}`], [`versions:${mcVersion}`]];
  if (type === 'mod') facets.push(['categories:fabric']);
  if (cat.mrCats) facets.push(cat.mrCats.map((c) => `categories:${c}`));
  const r = await getJson(`${MR}/search?limit=24&offset=${offset}&index=${q ? 'relevance' : 'downloads'}&query=${encodeURIComponent(q)}&facets=${enc(facets)}`);
  return {
    total: r.total_hits,
    hits: r.hits.map((h) => ({
      source: 'modrinth', id: h.project_id, title: h.title, author: h.author, description: h.description,
      icon: h.icon_url || null, downloads: h.downloads, url: `https://modrinth.com/${h.project_type}/${h.slug}`,
    })),
  };
}

// ---------- Installierte Inhalte ----------

function indexFile(gameDir) {
  return path.join(gameDir, '.mango-content.json');
}
function readIndex(gameDir) {
  try { return JSON.parse(fs.readFileSync(indexFile(gameDir), 'utf8')); } catch { return {}; }
}
function writeIndex(gameDir, idx) {
  fs.mkdirSync(gameDir, { recursive: true });
  fs.writeFileSync(indexFile(gameDir), JSON.stringify(idx, null, 2));
}

function list(gameDir) {
  const idx = readIndex(gameDir);
  const byFile = {};
  for (const [key, e] of Object.entries(idx)) byFile[`${e.type}/${e.file}`] = { key, ...e };
  let managed = [];
  try { managed = JSON.parse(fs.readFileSync(path.join(gameDir, 'mods', '.mango-managed.json'), 'utf8')); } catch { /* leer */ }

  const items = [];
  for (const [type, t] of Object.entries(TYPES)) {
    const dir = path.join(gameDir, t.dir);
    let files = [];
    try { files = fs.readdirSync(dir); } catch { continue; }
    for (const f of files) {
      const base = f.replace(/\.disabled$/, '');
      if (!t.ext.some((e) => base.endsWith(e)) && !(type !== 'mod' && fs.statSync(path.join(dir, f)).isDirectory())) continue;
      const meta = byFile[`${type}/${base}`] || {};
      items.push({
        type, file: f, enabled: !f.endsWith('.disabled'), managed: type === 'mod' && managed.includes(f),
        title: meta.title || base.replace(/\.(jar|zip)$/, ''), icon: meta.icon || null, source: meta.source || null,
        key: meta.key || null, size: fs.statSync(path.join(dir, f)).size,
      });
    }
  }
  return { items, installedKeys: Object.keys(idx), dirs: Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, path.join(gameDir, t.dir)])) };
}

function toggle(gameDir, type, file) {
  const dir = path.join(gameDir, TYPES[type].dir);
  const src = path.join(dir, path.basename(file));
  fs.renameSync(src, src.endsWith('.disabled') ? src.slice(0, -9) : src + '.disabled');
}

function remove(gameDir, type, file) {
  const dir = path.join(gameDir, TYPES[type].dir);
  fs.rmSync(path.join(dir, path.basename(file)), { force: true, recursive: true });
  const idx = readIndex(gameDir);
  const base = path.basename(file).replace(/\.disabled$/, '');
  for (const [k, e] of Object.entries(idx)) if (e.type === type && e.file === base) delete idx[k];
  writeIndex(gameDir, idx);
}

/**
 * Kopiert eigene Dateien (.jar / .zip) ins Profil. Ohne festen Typ gehen .jar-Dateien zu den Mods
 * und .zip-Dateien zu den Ressourcenpaketen.
 */
function addFiles(gameDir, type, files) {
  const added = [];
  for (const f of files) {
    const ext = path.extname(f).toLowerCase();
    const t = type && TYPES[type] ? type : ext === '.jar' ? 'mod' : 'resourcepack';
    if (!TYPES[t].ext.includes(ext)) continue;
    const dir = path.join(gameDir, TYPES[t].dir);
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(f, path.join(dir, path.basename(f)));
    added.push(path.basename(f));
  }
  return added;
}

// ---------- Installation ----------

async function mrPickVersion(projectId, type, mcVersion) {
  const versions = await getJson(`${MR}/project/${projectId}/version?game_versions=${enc([mcVersion])}&loaders=${enc(TYPES[type].mrLoaders)}`);
  return versions.find((v) => v.version_type === 'release') || versions[0] || null;
}

async function cfPickFile(modId, type, mcVersion, key) {
  const qs = new URLSearchParams({ gameVersion: mcVersion, pageSize: 50 });
  if (type === 'mod') qs.set('modLoaderType', 4);
  const r = await getJson(`${CF}/mods/${modId}/files?${qs}`, cfHeaders(key));
  const files = r.data.filter((f) => f.isAvailable !== false).sort((a, b) => new Date(b.fileDate) - new Date(a.fileDate));
  return files.find((f) => f.releaseType === 1) || files[0] || null;
}

/**
 * Installiert ein Projekt samt Pflicht-Abhängigkeiten.
 * Gibt die Liste der neu installierten Titel zurück.
 */
async function install({ source, id, type, gameDir, mcVersion, cfKey, title, icon }, onStep) {
  const idx = readIndex(gameDir);
  const added = [];
  const skipped = []; // Abhängigkeiten, die es für diese Version/Fabric nicht gibt

  const save = async (key, t, fileName, url, sha1, size, meta) => {
    const dir = path.join(gameDir, TYPES[t].dir);
    fs.mkdirSync(dir, { recursive: true });
    // alte Version desselben Projekts entfernen
    if (idx[key] && idx[key].file !== fileName) fs.rmSync(path.join(dir, idx[key].file), { force: true });
    await download(url, path.join(dir, fileName), { sha1, size });
    idx[key] = { type: t, file: fileName, title: meta.title, icon: meta.icon, source: key.split(':')[0] };
    writeIndex(gameDir, idx);
    added.push(meta.title);
  };

  const installMr = async (projectId, t, meta, depth = 0) => {
    const key = `modrinth:${projectId}`;
    if (projectId === FABRIC_API_MR || (depth > 0 && idx[key]) || depth > 6) return;
    if (!meta) {
      const p = await getJson(`${MR}/project/${projectId}`);
      meta = { title: p.title, icon: p.icon_url };
    }
    onStep && onStep(`${meta.title} wird geladen`);
    const v = await mrPickVersion(projectId, t, mcVersion);
    if (!v && depth > 0) { skipped.push(meta.title); return; }
    if (!v) throw new Error(`„${meta.title}“ gibt es nicht für Minecraft ${mcVersion}.`);
    const f = v.files.find((x) => x.primary) || v.files[0];
    await save(key, t, f.filename, f.url, f.hashes.sha1, f.size, meta);
    for (const d of v.dependencies || []) {
      if (d.dependency_type === 'required' && d.project_id) await installMr(d.project_id, 'mod', null, depth + 1);
    }
  };

  const installCf = async (modId, t, meta, depth = 0) => {
    const key = `curseforge:${modId}`;
    if (Number(modId) === FABRIC_API_CF || (depth > 0 && idx[key]) || depth > 6) return;
    if (!meta) {
      const p = (await getJson(`${CF}/mods/${modId}`, cfHeaders(cfKey))).data;
      meta = { title: p.name, icon: p.logo ? p.logo.thumbnailUrl : null };
    }
    onStep && onStep(`${meta.title} wird geladen`);
    const f = await cfPickFile(modId, t, mcVersion, cfKey);
    if (!f && depth > 0) { skipped.push(meta.title); return; }
    if (!f) throw new Error(`„${meta.title}“ gibt es nicht für Minecraft ${mcVersion}.`);
    if (!f.downloadUrl) throw new Error(`Der Autor von „${meta.title}“ erlaubt keine Downloads über Launcher. Bitte auf der CurseForge-Seite herunterladen.`);
    const sha1 = (f.hashes || []).find((h) => h.algo === 1);
    await save(key, t, f.fileName, f.downloadUrl, sha1 && sha1.value, f.fileLength, meta);
    for (const d of f.dependencies || []) {
      if (d.relationType === 3) await installCf(d.modId, 'mod', null, depth + 1);
    }
  };

  if (source === 'curseforge') await installCf(id, type, { title, icon });
  else await installMr(id, type, { title, icon });

  // Shader brauchen die Mod "Iris" (bringt Sodium automatisch mit)
  if (type === 'shader' && !Object.keys(idx).some((k) => idx[k].type === 'mod' && /iris/i.test(idx[k].title))) {
    await installMr('YL57xq9U', 'mod', null, 1);
  }
  return { added, skipped };
}

module.exports = { search, list, install, toggle, remove, addFiles, readIndex, CATEGORIES };
