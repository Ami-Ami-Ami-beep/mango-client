// Einfache JSON-Speicherung für Einstellungen und Profile.
// Es werden KEINE Passwörter gespeichert. Ein Microsoft-Refresh-Token wird
// (falls verwendet) nur verschlüsselt über Electrons safeStorage abgelegt.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_MOD_JAR = path.resolve(__dirname, '..', '..', '..', 'build', 'libs', 'mango-client-1.0.0.jar');

function newProfile(name, version = '26.3') {
  return {
    id: crypto.randomUUID(),
    name,
    version,
    mango: true,
    created: Date.now(),
    lastPlayed: 0,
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
        modJar: '', // leer = build/libs/mango-client-1.0.0.jar im Projekt
        cfApiKey: '', // optional: eigener CurseForge-API-Schlüssel
        // Client-ID einer eigenen Azure-App (für den offiziellen Microsoft-Login).
        msClientId: '',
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
      if (raw.settings && raw.settings.modJar === DEFAULT_MOD_JAR) raw.settings.modJar = '';
      if (raw.settings && raw.settings.javaAuto === undefined) raw.settings.javaPath = '';
      return {
        ...def,
        ...raw,
        settings: { ...def.settings, ...(raw.settings || {}) },
        profiles: raw.profiles && raw.profiles.length ? raw.profiles : def.profiles,
      };
    } catch {
      return def;
    }
  }

  save() {
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
  }
}

module.exports = { Store, newProfile, DEFAULT_MOD_JAR };
