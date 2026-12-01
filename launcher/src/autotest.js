// Nur für Entwickler: Automatischer Oberflächen- und Starttest.
// Aufruf: MANGO_AUTOTEST=<Ausgabeordner> npm start
// Macht Bildschirmfotos aller Seiten, drückt LAUNCH und wartet, bis Minecraft läuft.
const fs = require('fs');
const path = require('path');

module.exports = function autotest(win, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const wc = win.webContents;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const js = (code) => wc.executeJavaScript(code);
  const shot = async (name) => fs.writeFileSync(path.join(outDir, name + '.png'), (await wc.capturePage()).toPNG());
  const result = { pages: [], launch: null };
  let logs = '';
  const origSend = wc.send.bind(wc);
  wc.send = (ch, data) => { if (ch === 'game:log') logs += data; return origSend(ch, data); };

  wc.once('did-finish-load', async () => {
    try {
      await wait(1800);
      for (const page of ['play', 'profiles', 'mods', 'settings']) {
        await js(`window.__mangoUI.showPage('${page}')`);
        await wait(1100);
        await shot('page-' + page);
        result.pages.push(page);
      }
      // MODS: Entdecken mit Kategorien, Typen, Quellen, Installiert
      await js(`window.__mangoUI.showPage('mods')`);
      await wait(2500);
      await js(`document.querySelector('#categoryChips [data-cat="pvp"]').click()`);
      await wait(2500);
      await shot('mods-pvp');
      await js(`document.querySelector('#typeTabs [data-type="resourcepack"]').click()`);
      await wait(800);
      await js(`document.querySelector('#categoryChips [data-cat="pvp"]').click()`);
      await wait(2500);
      await shot('mods-resourcepacks-pvp');
      await js(`document.querySelector('#sourcePick [data-source="curseforge"]').click()`);
      await wait(1500);
      await shot('mods-curseforge');
      await js(`document.querySelector('#sourcePick [data-source="modrinth"]').click()`);
      await js(`document.querySelector('#typeTabs [data-type="mod"]').click()`);
      await wait(1200);
      await js(`document.querySelector('#discoverSearch').value='zoomify'; document.querySelector('#discoverSearch').dispatchEvent(new Event('input'))`);
      await wait(2500);
      // Installieren: Dialog mit Profilauswahl, erstes Profil anklicken
      await js(`document.querySelector('#results [data-install="0"]').click()`);
      await wait(900);
      await shot('modal-install-pick');
      await js(`document.querySelector('#imList .im-row').click()`);
      for (let i = 0; i < 30; i++) {
        await wait(1000);
        if (await js(`!!document.querySelector('#imList .im-row.done')`)) break;
      }
      await shot('modal-install-done');
      await js(`document.querySelector('#installModal [data-close]').click()`);
      await wait(600);
      await shot('mods-installed-zoomify');
      // Profil-Detailansicht: Inhalte und Einstellungen
      await js(`window.__mangoUI.showPage('profiles')`);
      await wait(900);
      await js(`document.querySelector('.pcard [data-act="open"]').click()`);
      await wait(1500);
      await shot('profile-detail-content');
      await js(`document.querySelector('#pdTabs [data-tab="settings"]').click()`);
      await wait(1500);
      await shot('profile-detail-settings');
      await js(`document.querySelector('#pdBack').click()`);
      await js(`window.__mangoUI.showPage('settings')`);
      await wait(600);
      await js(`document.getElementById('advanced').open = true`);
      await wait(900);
      await js(`document.getElementById('page-settings').scrollTop = 9999`);
      await wait(700);
      await shot('settings-advanced');

      await js(`document.getElementById('accountChip').click()`);
      await wait(900);
      await shot('modal-account');
      await js(`document.querySelector('#accountModal [data-close]').click()`);
      await js(`window.__mangoUI.showPage('profiles')`);
      await wait(700);
      await js(`document.getElementById('newProfileBtn').click()`);
      await wait(2500);
      await shot('modal-profile');
      await js(`document.querySelector('#profileModal [data-close]').click()`);
      if (process.env.MANGO_AUTOTEST_NOLAUNCH) { // nur Oberfläche testen
        fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 2));
        return setTimeout(() => win.close(), 500);
      }
      await js(`window.__mangoUI.showPage('play')`);
      await wait(900);
      await js(`document.getElementById('launchBtn').click()`);
      await wait(1500);
      await shot('launch-progress');
      const t0 = Date.now();
      let st = 'installing';
      while (Date.now() - t0 < 10 * 60000) {
        st = await js('window.__mangoUI.getGameState()');
        if (st !== 'installing') break;
        await wait(1000);
      }
      result.launch = { state: st, seconds: Math.round((Date.now() - t0) / 1000) };
      await wait(1500);
      await shot('launch-state');
      // Warten, bis das Spiel den Mango Client geladen hat
      const t1 = Date.now();
      while (st === 'running' && Date.now() - t1 < 4 * 60000) {
        if (/Mango Client geladen|mangoclient/i.test(logs) && /Loading \d+ mods|Sound engine started|Created: .*atlas/i.test(logs)) break;
        await wait(1000);
        st = await js('window.__mangoUI.getGameState()');
      }
      result.finalState = st;
      result.logTail = logs.split('\n').filter((l) => /fabric|mango|Loading|ERROR|Exception|Sound engine|Backend/i.test(l)).slice(-40);
      await shot('after-game-start');
    } catch (e) {
      result.error = String(e && e.stack || e);
    }
    fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 2));
  });
};
