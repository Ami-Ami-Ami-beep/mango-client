# Mango Launcher

Eigener Desktop-Launcher für den Mango Client (Minecraft 26.3 + Fabric).

## Starten

- Doppelklick auf **`Mango Launcher starten.bat`**
- oder im Terminal in diesem Ordner: `npm install` (einmalig), dann `npm start`

Beim ersten LAUNCH lädt der Launcher Minecraft 26.3, Fabric Loader 0.20.1 und Fabric API
0.167.0+26.3 von den offiziellen Servern (Mojang, FabricMC, Modrinth) herunter. Danach kopiert er
`../build/libs/mango-client-1.0.0.jar` ins Profil und startet das Spiel. Spieldateien liegen in
`C:\Users\<Name>\.mangolauncher` (jedes Profil unter `instances\<id>`).

## Aufbau

| Datei | Aufgabe |
|---|---|
| `main.js` | Hauptprozess: Fenster, Einstellungen, Profile, Spielstart, Login |
| `preload.js` | sichere Brücke zwischen Oberfläche und Hauptprozess |
| `src/core/minecraft.js` | Download von Spiel, Bibliotheken, Assets, Fabric + Java-Start |
| `src/core/auth.js` | Microsoft-Login (offizieller Device-Code-Ablauf) |
| `src/core/store.js` | Speichert Einstellungen und Profile (`launcher.json`) |
| `renderer/` | Oberfläche (HTML, CSS, JS) |

## Profile

Seite **PROFILE**: Klick auf ein Profil öffnet seine Detailansicht.
- **Inhalte:** Mods, Ressourcenpakete und Shader des Profils an-/ausschalten, löschen, eigene
  `.jar`/`.zip`-Dateien hinzufügen oder über „Mods suchen“ neue finden.
- **Einstellungen:** Name, eigenes Profilbild (PNG/JPG, wird auf 160 px zugeschnitten), Notiz,
  Minecraft-Version, Mango Client an/aus, eigener RAM-Wert, Fenstergröße, Vollbild, Server beim
  Start direkt betreten, zusätzliche Java-Argumente.
- Oben: Spielen, Ordner öffnen, Duplizieren (ohne Welten), Löschen.

## Mods, Ressourcenpakete, Shader

Seite **MODS**: Kategorien (PvP, Performance, HUD …), Suche, Quelle Modrinth oder CurseForge, oben
rechts die Minecraft-Version. „Installieren“ fragt, in welche Profile es soll (mehrere möglich), und
lädt jeweils die passende Version samt Pflicht-Abhängigkeiten.
Shader installieren automatisch Iris + Sodium mit. CurseForge braucht einen eigenen API-Schlüssel
(kostenlos unter console.curseforge.com, eintragen unter Einstellungen → Erweitert), Modrinth nicht.

## Java

Automatisch: Der Launcher nimmt ein installiertes Java mit passender Version oder lädt die
offizielle Java-Laufzeit von Mojang nach `.mangolauncher\runtime`. Ein eigener Pfad ist nur unter
„Erweitert“ nötig.

## Konto

- **Offline (Test):** nur für lokale Tests, Einzelspieler funktioniert, Online-Server nicht.
- **Microsoft:** Anmeldung nur auf der offiziellen Microsoft-Seite per Code, der Launcher fragt und
  speichert nie ein Passwort. Der Knopf erscheint nur, wenn der Entwickler eine Azure-Client-ID in
  `launcher/dev-config.json` hinterlegt hat (Vorlage: `dev-config.example.json`, die echte Datei ist nicht
  im Repository). Gespeichert wird nur ein Refresh-Token, verschlüsselt durch Windows.

## Mango-Client-Datei

Die JAR liegt nicht im sichtbaren `mods`-Ordner der Profile, sondern in `.mangolauncher\runtime\mango`
(unter Windows versteckt) und wird per `-Dfabric.addMods` geladen. Standardquelle ist
`build/libs/mango-client-1.0.0.jar`, ein anderer Pfad kann als `modJar` in `dev-config.json` stehen.
Das versteckt die Datei nur vor normalen Spielern, es ist kein Kopierschutz.

## Entwickler-Test

`MANGO_AUTOTEST=<Ordner> npm start` macht Bildschirmfotos aller Seiten, drückt LAUNCH und wartet,
bis Minecraft geladen ist (Ergebnis in `<Ordner>/result.json`).
