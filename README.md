# 🥭 Mango Client

**Mango Client** is a free, non-commercial PvP and utility client for **Minecraft: Java Edition 26.3**, built as a
[Fabric](https://fabricmc.net) mod, together with its own desktop launcher, the **Mango Launcher**.

*Deutsch weiter unten.*

## What's in this repository

| Folder | What it is |
|---|---|
| `src/` | The **Mango Client** Fabric mod: mod menu (Right Shift), HUD editor, accent colours, zoom, fullbright, toggle sprint, keystrokes, armour/potion HUD and more |
| `launcher/` | The **Mango Launcher**: an Electron desktop app that installs Minecraft 26.3, Fabric Loader 0.20.1, Fabric API and the Mango Client, manages profiles and installs mods, resource packs and shaders from Modrinth / CurseForge |

## Mango Launcher

- Downloads the official game files directly from Mojang's servers. Nothing is redistributed.
- **Microsoft sign-in uses only the official OAuth 2.0 device code flow.** The player signs in on Microsoft's own
  website; the launcher never asks for, sees or stores a password. Only a refresh token is kept, encrypted with
  Windows DPAPI (Electron `safeStorage`).
- Minecraft Services API usage: `authentication/login_with_xbox`, `minecraft/profile` – only to start the game the
  player owns with a valid session.
- Offline mode for local single-player testing.
- Profiles, RAM setting, automatic Java (uses an installed Java or Mojang's official Java runtime).
- Mod browser with categories (PvP, Performance, HUD …) for mods, resource packs and shaders.

### Run

```
cd launcher
npm install
npm start
```

On Windows you can also double-click `launcher/Mango Launcher starten.bat`.

## Mango Client mod

Requires Minecraft 26.3, Fabric Loader ≥ 0.20.1, Fabric API and Java 25.

```
gradlew build
```

The mod jar ends up in `build/libs/`.

## Disclaimer

Mango Client is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.

---

## Deutsch

**Mango Client** ist ein kostenloser PvP- und Utility-Client für **Minecraft: Java Edition 26.3** (Fabric-Mod) mit
eigenem Launcher, dem **Mango Launcher**.

- `src/`: die Mod (Mod-Menü mit Rechts-Shift, HUD-Editor, Akzentfarben, Zoom, Fullbright, Toggle Sprint …)
- `launcher/`: der Launcher. Er installiert Minecraft, Fabric und den Mango Client, verwaltet Profile und lädt Mods,
  Ressourcenpakete und Shader von Modrinth und CurseForge.
- Microsoft-Anmeldung nur über den offiziellen Microsoft-Ablauf (Code auf der Microsoft-Seite eingeben). Der Launcher
  fragt und speichert nie ein Passwort.

Starten: `launcher/Mango Launcher starten.bat` doppelklicken.

Mango Client ist kein offizielles Minecraft-Produkt und steht in keiner Verbindung zu Mojang oder Microsoft.
