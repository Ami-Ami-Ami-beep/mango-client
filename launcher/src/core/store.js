// Einfache JSON-Speicherung für Einstellungen und Profile.
// Es werden KEINE Passwörter gespeichert. Ein Microsoft-Refresh-Token wird
// (falls verwendet) nur verschlüsselt über Electrons safeStorage abgelegt.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_MOD_JAR = path.resolve(__dirname, '..', '..', '..', 'build', 'libs', 'mango-client-1.0.0.jar');

// Profil-Einstellungen; leere Werte heißen "wie in den Launcher-Einstellungen"
const PROFILE_DEFAULTS = {
  image: null, // eigenes Bild als data:-URL (quadratisch, 160 px)
  ramMb: null, // null = globaler Wert
  width: null, // Fenstergröße beim Start, null = Minecraft-Standard
  height: null,
  fullscreen: false,
  server: '', // beim Start direkt diesem Server beitreten (host[:port])
  jvmArgs: '', // zusätzliche Java-Argumente
  note: '',
};

function newProfile(name, version = '26.3') {
  return {
    id: crypto.randomUUID(),
    name,
    version,
    mango: true,
    created: Date.now(),
    lastPlayed: 0,
    ...PROFILE_DEFAULTS,
  };
}

class Store {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'launcher.json');
    fs.mkdirSync(dir, { recursive: true });
    this.data = this.load();
  }

  defaults() {
    const main = newProfile('Mango Client');
    return {
      settings: {
        accent: 'mango',
        ramMb: 4096,
        javaAuto: true, // Java automatisch finden oder herunterladen
        javaPath: '',
        cfApiKey: '', // optional: eigener CurseForge-API-Schlüssel
        closeOnLaunch: false,
        animations: true,
      },
      profiles: [main],
      selectedProfile: main.id,
      account: { type: 'offline', name: 'MangoSpieler' },
    };
  }

  load() {
    const def = this.defaults();
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      // Alte Einstellungen: Standard-Pfade zählen jetzt als 'automatisch'
      if (raw.settings) delete raw.settings.modJar; // steht jetzt in dev-config.json
      if (raw.settings && raw.settings.javaAuto === undefined) raw.settings.javaPath = '';
      return {
        ...def,
        ...raw,
        settings: { ...def.settings, ...(raw.settings || {}) },
        profiles: raw.profiles && raw.profiles.length
          ? raw.profiles.map((p) => ({ ...PROFILE_DEFAULTS, ...p }))
          : def.profiles,
      };
    } catch {
      return def;
    }
  }

  save() {
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
  }
}

module.exports = { Store, newProfile, PROFILE_DEFAULTS, DEFAULT_MOD_JAR };
