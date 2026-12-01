// Mango Launcher – Hauptprozess (Fenster, Dateien, Spielstart, Login)
const { app, BrowserWindow, ipcMain, dialog, shell, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { Store, newProfile, DEFAULT_MOD_JAR } = require('./src/core/store');
const { GameManager, listVersions, offlineUuid, MANGO_MC_VERSION } = require('./src/core/minecraft');
const auth = require('./src/core/auth');
const content = require('./src/core/content');
const { findInstalledJava } = require('./src/core/java');

// Spieldateien im Benutzerordner (nicht AppData: App-Sandboxes leiten AppData teilweise um,
// dann sieht Fabric zwei verschiedene Pfade für dieselben Dateien und stürzt ab).
// Der Autotest bekommt immer einen eigenen Datenordner, damit er echte Profile nicht anfasst.
const ROOT = process.env.MANGO_HOME
  || (process.env.MANGO_AUTOTEST ? path.join(process.env.MANGO_AUTOTEST, 'home') : path.join(os.homedir(), '.mangolauncher'));
const store = new Store(ROOT);
const game = new GameManager(ROOT);
let win = null;
let msSession = null; // { accessToken, expiresAt, uuid, name, xuid } – nur im Arbeitsspeicher
let authCancelled = false;

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

/** Einstellungen mit Automatik-Werten (leerer Mod-Pfad = Standard-Pfad im Projekt) */
// Entwickler-Einstellungen (Spieler sehen sie nicht): launcher/dev-config.json
// { "msClientId": "<Azure-Anwendungs-ID>", "modJar": "<optional: Pfad zur Mango-Client-JAR>" }
const DEV_CONFIG = path.join(__dirname, 'dev-config.json');
function devConfig() {
  try { return JSON.parse(fs.readFileSync(DEV_CONFIG, 'utf8')); } catch { return {}; }
}
// Einmalige Übernahme: früher stand die Client-ID in den Launcher-Einstellungen
(function migrateClientId() {
  const old = (store.data.settings.msClientId || '').trim();
  if (!old) return;
  const dev = devConfig();
  if (!dev.msClientId) fs.writeFileSync(DEV_CONFIG, JSON.stringify({ ...dev, msClientId: old }, null, 2));
  delete store.data.settings.msClientId;
  store.save();
})();
const msClientId = () => String(devConfig().msClientId || '').trim();

function effectiveSettings() {
  const s = store.data.settings;
  return { ...s, modJar: devConfig().modJar || DEFAULT_MOD_JAR };
}

function publicState() {
  const d = store.data;
  return {
    settings: d.settings,
    profiles: d.profiles,
    selectedProfile: d.selectedProfile,
    account: { type: d.account.type, name: d.account.name, uuid: d.account.uuid || null },
    modJarExists: fs.existsSync(effectiveSettings().modJar),
    javaExists: d.settings.javaAuto || fs.existsSync(d.settings.javaPath),
    javaFound: d.settings.javaAuto ? findInstalledJava(25, ROOT) : null,
    msAvailable: !!msClientId(),
    running: !!game.running,
    mangoVersion: MANGO_MC_VERSION,
    maxRamMb: Math.max(2048, Math.floor(os.totalmem() / 1024 / 1024 / 512) * 512 - 1024),
    rootDir: ROOT,
  };
}

function createWindow() {
  win = new BrowserWindow({
    width: 1180,
    height: 720,
    minWidth: 960,
    minHeight: 600,
    frame: false,
    backgroundColor: '#0e0e12',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    title: 'Mango Launcher',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('maximize', () => send('window:state', { maximized: true }));
  win.on('unmaximize', () => send('window:state', { maximized: false }));
  // Externe Links nie im Launcher-Fenster öffnen
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());

  if (process.env.MANGO_AUTOTEST) require('./src/autotest')(win, process.env.MANGO_AUTOTEST);
}

// ---------- Fenster ----------
ipcMain.on('window:minimize', () => win.minimize());
ipcMain.on('window:maximize', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
ipcMain.on('window:close', () => win.close());

// ---------- Zustand & Einstellungen ----------
ipcMain.handle('state:get', () => publicState());

ipcMain.handle('settings:set', (_e, patch) => {
  const allowed = ['accent', 'ramMb', 'javaPath', 'javaAuto', 'cfApiKey', 'closeOnLaunch', 'animations'];
  for (const k of Object.keys(patch || {})) if (allowed.includes(k)) store.data.settings[k] = patch[k];
  store.save();
  return publicState();
});

ipcMain.handle('dialog:pickFile', async (_e, kind) => {
  const opts = kind === 'java'
    ? { title: 'Java auswählen (javaw.exe)', filters: [{ name: 'Java', extensions: ['exe'] }] }
    : { title: 'Mango-Client-Datei auswählen', filters: [{ name: 'Mod', extensions: ['jar'] }] };
  const r = await dialog.showOpenDialog(win, { ...opts, properties: ['openFile'] });
  return r.canceled ? null : r.filePaths[0];
});

// ---------- Profile ----------
ipcMain.handle('profiles:create', (_e, { name, version }) => {
  const p = newProfile(String(name || 'Neues Profil').slice(0, 40), version || MANGO_MC_VERSION);
  p.mango = p.version === MANGO_MC_VERSION;
  store.data.profiles.push(p);
  store.save();
  return publicState();
});

ipcMain.handle('profiles:update', (_e, { id, name, version, mango }) => {
  const p = store.data.profiles.find((x) => x.id === id);
  if (p) {
    if (name != null) p.name = String(name).slice(0, 40);
    if (version != null) p.version = version;
    if (mango != null) p.mango = !!mango;
    store.save();
  }
  return publicState();
});

ipcMain.handle('profiles:delete', (_e, id) => {
  if (store.data.profiles.length <= 1) return publicState();
  store.data.profiles = store.data.profiles.filter((x) => x.id !== id);
  if (store.data.selectedProfile === id) store.data.selectedProfile = store.data.profiles[0].id;
  store.save();
  return publicState();
});

ipcMain.handle('profiles:select', (_e, id) => {
  if (store.data.profiles.some((x) => x.id === id)) store.data.selectedProfile = id;
  store.save();
  return publicState();
});

ipcMain.handle('versions:list', async () => {
  try { return await listVersions(); } catch { return [MANGO_MC_VERSION]; }
});

// ---------- Mods ----------
function currentProfile() {
  return store.data.profiles.find((x) => x.id === store.data.selectedProfile) || store.data.profiles[0];
}
function profileDir() {
  return path.join(ROOT, 'instances', currentProfile().id);
}
ipcMain.handle('content:list', () => content.list(profileDir()));
ipcMain.handle('content:toggle', (_e, { type, file }) => { content.toggle(profileDir(), type, file); return content.list(profileDir()); });
ipcMain.handle('content:remove', (_e, { type, file }) => { content.remove(profileDir(), type, file); return content.list(profileDir()); });
ipcMain.handle('content:openFolder', (_e, type) => {
  const dir = content.list(profileDir()).dirs[type] || profileDir();
  fs.mkdirSync(dir, { recursive: true });
  shell.openPath(dir);
});
ipcMain.handle('content:search', (_e, q) =>
  content.search({ ...q, mcVersion: currentProfile().version, cfKey: store.data.settings.cfApiKey.trim() }));
ipcMain.handle('content:install', async (_e, item) => {
  const r = await content.install(
    { ...item, gameDir: profileDir(), mcVersion: currentProfile().version, cfKey: store.data.settings.cfApiKey.trim() },
    (step) => send('content:step', step),
  );
  return { ...r, list: content.list(profileDir()) };
});
ipcMain.handle('content:openPage', (_e, url) => {
  const u = new URL(url);
  if (u.protocol === 'https:' && /(^|.)(modrinth.com|curseforge.com)$/.test(u.hostname)) shell.openExternal(u.toString());
});

// ---------- Konto ----------
ipcMain.handle('account:offline', (_e, name) => {
  const clean = String(name || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);
  if (clean.length < 3) throw new Error('Name: 3–16 Zeichen (A–Z, 0–9, _).');
  store.data.account = { type: 'offline', name: clean, uuid: offlineUuid(clean) };
  msSession = null;
  store.save();
  return publicState();
});

ipcMain.handle('account:msStart', async () => {
  const clientId = msClientId();
  const dc = await auth.startDeviceCode(clientId);
  authCancelled = false;
  (async () => {
    try {
      const tok = await auth.pollDeviceCode(clientId, dc, () => authCancelled);
      const mc = await auth.minecraftFromMs(tok.access_token);
      msSession = mc;
      store.data.account = {
        type: 'microsoft',
        name: mc.name,
        uuid: mc.uuid,
        // Nur das Refresh-Token, verschlüsselt durch Windows (DPAPI). Kein Passwort.
        refreshEnc: safeStorage.isEncryptionAvailable() && tok.refresh_token
          ? safeStorage.encryptString(tok.refresh_token).toString('base64') : null,
      };
      store.save();
      send('auth:done', publicState());
    } catch (e) {
      send('auth:error', e.message);
    }
  })();
  return { userCode: dc.user_code, uri: dc.verification_uri, expiresIn: dc.expires_in };
});

ipcMain.handle('account:msCancel', () => { authCancelled = true; });

ipcMain.handle('account:openLink', (_e, uri) => {
  // Nur offizielle Microsoft-Seiten öffnen
  const u = new URL(uri);
  if (u.protocol === 'https:' && /(^|\.)(microsoft\.com|live\.com)$/.test(u.hostname)) shell.openExternal(u.toString());
});

ipcMain.handle('account:logout', () => {
  store.data.account = { type: 'offline', name: 'MangoSpieler', uuid: offlineUuid('MangoSpieler') };
  msSession = null;
  store.save();
  return publicState();
});

async function accountForLaunch() {
  const a = store.data.account;
  if (a.type !== 'microsoft') return { type: 'offline', name: a.name, uuid: offlineUuid(a.name) };
  if (msSession && msSession.expiresAt > Date.now() + 60000) return msSession;
  if (!a.refreshEnc) throw new Error('Microsoft-Sitzung abgelaufen. Bitte neu anmelden.');
  const refresh = safeStorage.decryptString(Buffer.from(a.refreshEnc, 'base64'));
  const tok = await auth.refreshMsToken(msClientId(), refresh);
  msSession = await auth.minecraftFromMs(tok.access_token);
  if (tok.refresh_token) a.refreshEnc = safeStorage.encryptString(tok.refresh_token).toString('base64');
  store.save();
  return msSession;
}

// ---------- Spielstart ----------
ipcMain.handle('game:launch', async () => {
  const profile = currentProfile();
  const settings = effectiveSettings();
  try {
    const account = await accountForLaunch();
    send('game:state', { state: 'installing' });
    const r = await game.launch(profile, settings, account, {
      onProgress: (p) => send('game:progress', p),
      onLog: (line) => send('game:log', line),
      onExit: (code) => {
        send('game:state', { state: 'stopped', code });
        if (settings.closeOnLaunch && win && !win.isDestroyed()) win.show();
      },
    });
    profile.lastPlayed = Date.now();
    store.save();
    send('game:state', { state: 'running', pid: r.pid });
    if (settings.closeOnLaunch) win.hide();
    return { ok: true, pid: r.pid };
  } catch (e) {
    send('game:state', { state: 'error', message: e.message });
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('game:stop', () => game.stop());

// ---------- App ----------
app.setAppUserModelId('de.mangoclient.launcher');
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
