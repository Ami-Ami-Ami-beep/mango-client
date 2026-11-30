// Mango Launcher – Oberfläche
const api = window.mango;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const ACCENTS = [
  { id: 'mango', name: 'Mango', c: '#ffa726', c2: '#ffd04a' },
  { id: 'gelb', name: 'Gelb', c: '#ffc21a', c2: '#fff07a' },
  { id: 'orange', name: 'Orange', c: '#ff7a1a', c2: '#ffb347' },
  { id: 'pfirsich', name: 'Pfirsich', c: '#ffb38a', c2: '#ffe0c2' },
  { id: 'bernstein', name: 'Bernstein', c: '#ff9f00', c2: '#ffcf40' },
  { id: 'papaya', name: 'Papaya', c: '#ff6a3d', c2: '#ffa36b' },
];

let state = null;
let versions = null;
let gameState = 'idle';
let editingProfile = null;

// ---------- Hilfen ----------
function toast(msg, err = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, err ? 6000 : 3200);
}

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return `${n >> 16}, ${(n >> 8) & 255}, ${n & 255}`;
}

function applyAccent(id) {
  const a = ACCENTS.find((x) => x.id === id) || ACCENTS[0];
  const r = document.documentElement.style;
  r.setProperty('--accent', a.c);
  r.setProperty('--accent-2', a.c2);
  r.setProperty('--accent-rgb', hexToRgb(a.c));
}

function timeAgo(ts) {
  if (!ts) return 'Noch nie gespielt';
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'Gerade eben gespielt';
  if (m < 60) return `Vor ${m} Min. gespielt`;
  const h = Math.round(m / 60);
  if (h < 24) return `Vor ${h} Std. gespielt`;
  return `Vor ${Math.round(h / 24)} Tagen gespielt`;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const currentProfile = () => state.profiles.find((p) => p.id === state.selectedProfile) || state.profiles[0];

function replayAnimations(page) {
  $$('[style*="--i"], .hero > *, .launch-area, .log-box', page).forEach((el) => {
    el.style.animation = 'none';
    void el.offsetHeight;
    el.style.animation = '';
  });
}

// ---------- Fenster ----------
$('#winMin').onclick = () => api.win.minimize();
$('#winMax').onclick = () => api.win.maximize();
$('#winClose').onclick = () => api.win.close();

// ---------- Navigation ----------
function moveIndicator(btn) {
  const bar = $('.sidebar');
  const y = btn.getBoundingClientRect().top - bar.getBoundingClientRect().top;
  $('#navIndicator').style.transform = `translateY(${y}px)`;
}

function showPage(name) {
  const btn = $(`.nav-item[data-page="${name}"]`);
  $$('.nav-item').forEach((b) => b.classList.toggle('active', b === btn));
  moveIndicator(btn);
  const next = $(`#page-${name}`);
  $$('.page').forEach((p) => {
    if (p === next) return;
    if (p.classList.contains('active')) {
      p.classList.add('leaving');
      p.classList.remove('active');
      setTimeout(() => p.classList.remove('leaving'), 450);
    }
  });
  next.classList.remove('leaving');
  next.classList.add('active');
  next.scrollTop = 0;
  if (name === 'profiles') renderProfiles();
  if (name === 'mods') renderMods();
  replayAnimations(next);
}

$$('.nav-item').forEach((b) => (b.onclick = () => showPage(b.dataset.page)));
window.addEventListener('resize', () => moveIndicator($('.nav-item.active')));

// ---------- Konto-Anzeige ----------
function renderAccount() {
  const a = state.account;
  $('#accName').textContent = a.name;
  $('#accType').textContent = a.type === 'microsoft' ? 'Microsoft' : 'Offline · Test';
  $('#accAvatar').textContent = a.name.charAt(0).toUpperCase();
}

// ---------- SPIELEN ----------
function renderPlay() {
  const p = currentProfile();
  $('#ppName').textContent = p.name;
  $('#ppVer').textContent = p.version;
  const mango = p.mango && p.version === state.mangoVersion;
  $('#heroSub').textContent = mango
    ? `Minecraft ${p.version} · Fabric Loader 0.20.1 · Fabric API 0.167.0 · Mango Client`
    : `Minecraft ${p.version} · Fabric Loader 0.20.1 · ohne Mango Client`;
  const menu = $('#profileMenu');
  menu.innerHTML = state.profiles
    .map((x) => `<button data-id="${x.id}" class="${x.id === p.id ? 'sel' : ''}"><span>${esc(x.name)}</span><small>${esc(x.version)}</small></button>`)
    .join('');
  $$('button', menu).forEach((b) => (b.onclick = async () => {
    state = await api.profiles.select(b.dataset.id);
    closeProfileMenu();
    renderPlay();
  }));
}

function closeProfileMenu() {
  $('#profileMenu').classList.remove('open');
  $('#profilePicker').classList.remove('open');
}
$('#profilePicker').onclick = (e) => {
  e.stopPropagation();
  $('#profileMenu').classList.toggle('open');
  $('#profilePicker').classList.toggle('open');
};
document.addEventListener('click', (e) => { if (!e.target.closest('#profileMenu')) closeProfileMenu(); });

function setLaunchText(text) {
  const el = $('#launchText');
  if (el.textContent === text) return;
  el.classList.add('swap');
  setTimeout(() => { el.textContent = text; el.classList.remove('swap'); }, 150);
}

function setStatus(text, cls = '') {
  const s = $('#launchStatus');
  s.textContent = text;
  s.className = 'launch-status ' + cls;
}

function setGameState(st, extra = {}) {
  gameState = st;
  const btn = $('#launchBtn');
  btn.classList.toggle('busy', st === 'installing');
  btn.classList.toggle('running', st === 'running');
  if (st === 'idle' || st === 'error' || st === 'stopped') {
    $('#launchFill').style.width = '0';
    setLaunchText('LAUNCH');
  }
  if (st === 'installing') setLaunchText('LÄDT …');
  if (st === 'running') { $('#launchFill').style.width = '0'; setLaunchText('LÄUFT'); setStatus('Minecraft läuft – Klick zum Beenden', 'ok'); }
  if (st === 'stopped') setStatus(extra.code ? `Spiel beendet (Code ${extra.code}) – siehe Protokoll` : 'Spiel beendet. Bereit zum Spielen', extra.code ? 'err' : '');
  if (st === 'error') { setStatus(extra.message || 'Fehler', 'err'); toast('Start fehlgeschlagen', true); }
}

$('#launchBtn').onclick = async () => {
  if (gameState === 'installing') return;
  if (gameState === 'running') { api.game.stop(); return; }
  $('#logOut').textContent = '';
  setGameState('installing');
  setStatus('Vorbereiten …');
  await api.game.launch();
};

api.game.onProgress((p) => {
  if (gameState !== 'installing') return;
  const pct = p.total ? Math.round((p.done / p.total) * 100) : null;
  setStatus(pct != null ? `${p.stage} · ${p.done} / ${p.total}` : `${p.stage} …`);
  if (pct != null) {
    $('#launchFill').style.width = pct + '%';
    $('#launchText').textContent = `${pct} %`;
  }
});
api.game.onState((s) => setGameState(s.state, s));
const logOut = $('#logOut');
api.game.onLog((line) => {
  logOut.textContent = (logOut.textContent + line).slice(-40000);
  logOut.scrollTop = logOut.scrollHeight;
});

// ---------- PROFILE ----------
function renderProfiles() {
  const q = $('#profileSearch').value.trim().toLowerCase();
  const list = state.profiles.filter((p) => !q || p.name.toLowerCase().includes(q) || p.version.includes(q));
  $('#profileEmpty').classList.toggle('hidden', list.length > 0);
  $('#profileCards').innerHTML = list.map((p, i) => {
    const mango = p.mango && p.version === state.mangoVersion;
    const active = p.id === state.selectedProfile;
    return `<div class="pcard ${active ? 'active' : ''}" style="--i:${i}" data-id="${p.id}">
      ${active ? '<span class="active-badge">AKTIV</span>' : ''}
      <div class="pcard-top">
        <div class="pcard-icon">${mango ? '<img src="../assets/icon.png" alt="">' : '<svg viewBox="0 0 24 24"><path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/></svg>'}</div>
        <div style="min-width:0"><h4>${esc(p.name)}</h4>
          <div class="meta"><span class="tag accent">${esc(p.version)}</span><span class="tag">Fabric</span>${mango ? '<span class="tag accent">Mango</span>' : ''}</div>
        </div>
      </div>
      <p class="last">${timeAgo(p.lastPlayed)}</p>
      <div class="pcard-actions">
        <button class="btn ${active ? '' : 'primary'}" data-act="play">${active ? 'Ausgewählt' : 'Auswählen'}</button>
        <button class="btn icon" data-act="edit" title="Bearbeiten"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button>
        <button class="btn icon danger" data-act="del" title="Löschen"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>
      </div>
    </div>`;
  }).join('');

  $$('.pcard').forEach((card) => {
    const id = card.dataset.id;
    card.onmousemove = (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    $('[data-act="play"]', card).onclick = async () => {
      state = await api.profiles.select(id);
      renderPlay();
      renderProfiles();
      toast(`Profil „${currentProfile().name}“ ausgewählt`);
    };
    $('[data-act="edit"]', card).onclick = () => openProfileModal(state.profiles.find((p) => p.id === id));
    $('[data-act="del"]', card).onclick = async () => {
      if (state.profiles.length <= 1) return toast('Das letzte Profil kann nicht gelöscht werden.', true);
      const p = state.profiles.find((x) => x.id === id);
      if (!confirm(`Profil „${p.name}“ löschen?\n(Der Spielordner auf der Festplatte bleibt erhalten.)`)) return;
      card.classList.add('removing');
      setTimeout(async () => {
        state = await api.profiles.remove(id);
        renderProfiles();
        renderPlay();
      }, 330);
    };
  });
}
$('#profileSearch').addEventListener('input', renderProfiles);

// Profil-Dialog
function openModal(id) {
  $$('.modal').forEach((m) => m.classList.toggle('show', m.id === id));
  requestAnimationFrame(() => $('#modalBackdrop').classList.add('open'));
}
function closeModal() {
  $('#modalBackdrop').classList.remove('open');
  if (msPending) { api.account.msCancel(); msReset(); }
}
$('#modalBackdrop').addEventListener('mousedown', (e) => { if (e.target.id === 'modalBackdrop') closeModal(); });
$$('[data-close]').forEach((b) => (b.onclick = closeModal));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

async function ensureVersions() {
  if (!versions) versions = await api.versions();
  return versions;
}

function updateMangoToggle() {
  const is = $('#pmVersion').value === state.mangoVersion;
  $('#pmMango').disabled = !is;
  if (!is) $('#pmMango').checked = false;
  $('#pmMangoHint').textContent = is ? 'Lädt die Mango-Client-Mod beim Start.' : `Nur mit Minecraft ${state.mangoVersion} verfügbar.`;
}

async function openProfileModal(profile = null) {
  editingProfile = profile;
  $('#pmTitle').textContent = profile ? 'Profil bearbeiten' : 'Neues Profil';
  $('#pmName').value = profile ? profile.name : '';
  const sel = $('#pmVersion');
  sel.innerHTML = `<option>${state.mangoVersion}</option>`;
  sel.value = profile ? profile.version : state.mangoVersion;
  $('#pmMango').checked = profile ? profile.mango : true;
  updateMangoToggle();
  openModal('profileModal');
  setTimeout(() => $('#pmName').focus(), 200);
  const list = await ensureVersions();
  const cur = sel.value;
  sel.innerHTML = list.map((v) => `<option value="${esc(v)}">${esc(v)}${v === state.mangoVersion ? ' (Mango Client)' : ''}</option>`).join('');
  sel.value = list.includes(cur) ? cur : state.mangoVersion;
  updateMangoToggle();
}
$('#pmVersion').onchange = updateMangoToggle;
$('#newProfileBtn').onclick = () => openProfileModal();
$('#pmSave').onclick = async () => {
  const name = $('#pmName').value.trim() || 'Neues Profil';
  const version = $('#pmVersion').value;
  const mango = $('#pmMango').checked;
  if (editingProfile) {
    state = await api.profiles.update({ id: editingProfile.id, name, version, mango });
    toast('Profil gespeichert');
  } else {
    state = await api.profiles.create({ name, version });
    const created = state.profiles[state.profiles.length - 1];
    state = await api.profiles.update({ id: created.id, mango });
    toast(`Profil „${name}“ erstellt`);
  }
  closeModal();
  renderProfiles();
  renderPlay();
};
$('#pmName').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#pmSave').click(); });

// ---------- MODS ----------
const CUBE = '<svg viewBox="0 0 24 24"><path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/></svg>';
const TYPE_LABEL = { mod: 'Mod', resourcepack: 'Ressourcenpaket', shader: 'Shader' };
const CATS = {
  mod: [['alle', 'Alle'], ['pvp', 'PvP'], ['performance', 'Performance'], ['hud', 'HUD'], ['utility', 'Nützlich'], ['minimap', 'Minimap']],
  resourcepack: [['alle', 'Alle'], ['pvp', 'PvP'], ['vanilla', 'Vanilla-Stil'], ['simpel', 'Schlicht'], ['realistisch', 'Realistisch']],
  shader: [['alle', 'Alle'], ['schnell', 'Schnell'], ['schoen', 'Wunderschön'], ['vanilla', 'Vanilla-Stil']],
};
const disc = { view: 'discover', type: 'mod', source: 'modrinth', category: 'alle', query: '', offset: 0, total: 0, seq: 0 };
let installedKeys = new Set();
let installedFilter = 'all';
let lastHits = [];

function moveSegInk(seg) {
  const act = $('button.active', seg);
  const ink = $('.seg-ink', seg);
  if (!act || !ink || !act.offsetWidth) return;
  ink.style.width = act.offsetWidth + 'px';
  ink.style.transform = `translateX(${act.offsetLeft - 4}px)`;
}
function segSelect(seg, btn) {
  $$('button', seg).forEach((b) => b.classList.toggle('active', b === btn));
  moveSegInk(seg);
}
window.addEventListener('resize', () => $$('.seg').forEach(moveSegInk));

function fmtNum(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' Mio.';
  if (n >= 1e3) return Math.round(n / 1e3) + ' Tsd.';
  return String(n);
}

async function renderMods() {
  const p = currentProfile();
  $('#modsSub').textContent = `Für das Profil „${p.name}“ · Minecraft ${p.version} · Fabric`;
  requestAnimationFrame(() => $$('#page-mods .seg').forEach(moveSegInk));
  await refreshInstalled();
  if (disc.view === 'discover') { renderChips(); runSearch(true); }
}

// --- Installiert ---
async function refreshInstalled(list) {
  const data = list || (await api.content.list());
  installedKeys = new Set(data.installedKeys);
  $('#installedCount').textContent = data.items.length;
  const items = data.items.filter((m) => installedFilter === 'all' || m.type === installedFilter);
  $('#modsEmpty').classList.toggle('hidden', items.length > 0);
  $('#modList').innerHTML = items.map((m, i) => {
    const isMango = /^mango-client/i.test(m.file);
    const icon = isMango ? '<img src="../assets/icon.png" alt="">' : m.icon ? `<img src="${esc(m.icon)}" alt="">` : CUBE;
    const src = m.source === 'modrinth' ? ' · Modrinth' : m.source === 'curseforge' ? ' · CurseForge' : '';
    const controls = m.managed
      ? '<span class="tag accent">Automatisch</span>'
      : `<button class="icon-btn" data-del="${esc(m.file)}" data-type="${m.type}" title="Entfernen"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>
         <label class="switch"><input type="checkbox" data-file="${esc(m.file)}" data-type="${m.type}" ${m.enabled ? 'checked' : ''}><span></span></label>`;
    return `<div class="mod-item ${m.enabled ? '' : 'off'}" style="--i:${i}">
      <div class="mod-icon">${icon}</div>
      <div class="mod-info"><b>${esc(isMango ? 'Mango Client' : m.title)}</b><small>${TYPE_LABEL[m.type]} · ${(m.size / 1024 / 1024).toFixed(2)} MB${src}</small></div>
      ${controls}
    </div>`;
  }).join('');
  $$('#modList input[type=checkbox]').forEach((cb) => (cb.onchange = async () => {
    const l = await api.content.toggle(cb.dataset.type, cb.dataset.file);
    setTimeout(() => refreshInstalled(l), 250);
  }));
  $$('#modList [data-del]').forEach((b) => (b.onclick = async () => {
    b.closest('.mod-item').style.animation = 'cardOut .35s var(--ease) forwards';
    const l = await api.content.remove(b.dataset.type, b.dataset.del);
    setTimeout(() => refreshInstalled(l), 330);
  }));
}
$$('#installedFilter .chip').forEach((c) => (c.onclick = () => {
  installedFilter = c.dataset.filter;
  $$('#installedFilter .chip').forEach((x) => x.classList.toggle('active', x === c));
  refreshInstalled();
}));
$('#openModsBtn').onclick = () => api.content.openFolder(installedFilter === 'all' ? 'mod' : installedFilter);

// --- Ansicht wechseln ---
$$('#modsTabs button').forEach((b) => (b.onclick = () => {
  segSelect($('#modsTabs'), b);
  disc.view = b.dataset.view;
  $$('.mods-view').forEach((v) => v.classList.toggle('active', v.id === `view-${disc.view}`));
  if (disc.view === 'installed') refreshInstalled();
  else { renderChips(); runSearch(true); }
  requestAnimationFrame(() => moveSegInk($('#typeTabs')));
}));

// --- Entdecken ---
function renderChips() {
  $('#categoryChips').innerHTML = CATS[disc.type].map(([id, label], i) =>
    `<button class="chip ${id === disc.category ? 'active' : ''}" data-cat="${id}" style="--i:${i}">${label}</button>`).join('');
  $$('#categoryChips .chip').forEach((c) => (c.onclick = () => {
    disc.category = c.dataset.cat;
    $$('#categoryChips .chip').forEach((x) => x.classList.toggle('active', x === c));
    runSearch(true);
  }));
}
$$('#typeTabs button').forEach((b) => (b.onclick = () => {
  segSelect($('#typeTabs'), b);
  disc.type = b.dataset.type;
  disc.category = 'alle';
  renderChips();
  runSearch(true);
}));
$$('#sourcePick button').forEach((b) => (b.onclick = () => {
  $$('#sourcePick button').forEach((x) => x.classList.toggle('active', x === b));
  disc.source = b.dataset.source;
  runSearch(true);
}));
let searchTimer = null;
$('#discoverSearch').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { disc.query = e.target.value.trim(); runSearch(true); }, 350);
});
$('#moreBtn').onclick = () => runSearch(false);

function resultCard(h, i) {
  const done = installedKeys.has(`${h.source}:${h.id}`);
  const pageBtn = h.url
    ? `<button class="btn ghost small" data-page="${esc(h.url)}" title="Seite öffnen"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></button>`
    : '';
  return `<div class="rcard" style="--i:${i % 24}">
    <div class="rcard-top">
      <div class="rcard-icon">${h.icon ? `<img src="${esc(h.icon)}" alt="" loading="lazy">` : CUBE}</div>
      <div style="min-width:0"><h4 title="${esc(h.title)}">${esc(h.title)}</h4><div class="by">von ${esc(h.author || 'unbekannt')}</div></div>
    </div>
    <p>${esc(h.description || '')}</p>
    <div class="rcard-foot">
      <span class="dl"><svg viewBox="0 0 24 24"><path d="M12 4v12M6 10l6 6 6-6M4 20h16"/></svg>${fmtNum(h.downloads || 0)}</span>
      ${pageBtn}
      <button class="btn ${done ? 'installed' : 'primary'}" data-install="${i}">${done ? '✓ Installiert' : 'Installieren'}</button>
    </div>
  </div>`;
}

const CF_NOTICE = `<b>CurseForge braucht einen API-Schlüssel.</b><br>
  CurseForge erlaubt Downloads in eigenen Launchern nur mit einem persönlichen Schlüssel. Den bekommst du kostenlos unter
  <b>console.curseforge.com</b> und trägst ihn in den Einstellungen unter „Erweitert“ ein. Modrinth funktioniert ohne Schlüssel.<br>
  <button class="btn primary" id="goCfKey">Zu den Einstellungen</button> <button class="btn" id="goModrinth">Modrinth benutzen</button>`;

async function runSearch(reset) {
  const seq = ++disc.seq;
  if (reset) { disc.offset = 0; lastHits = []; }
  const box = $('#results');
  if (reset) box.innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton"></div>').join('');
  $('#moreBtn').classList.add('hidden');
  try {
    const r = await api.content.search({ source: disc.source, type: disc.type, category: disc.category, query: disc.query, offset: disc.offset });
    if (seq !== disc.seq) return; // veraltete Antwort
    disc.total = r.total;
    disc.offset += r.hits.length;
    const start = lastHits.length;
    lastHits = lastHits.concat(r.hits);
    const html = r.hits.map((h, i) => resultCard(h, start + i)).join('');
    if (reset) box.innerHTML = html || '<div class="notice">Nichts gefunden. Versuch einen anderen Suchbegriff oder eine andere Kategorie.</div>';
    else box.insertAdjacentHTML('beforeend', html);
    bindResultButtons();
    $('#moreBtn').classList.toggle('hidden', disc.offset >= disc.total || !r.hits.length);
  } catch (e) {
    if (seq !== disc.seq) return;
    const msg = String(e.message).replace(/^.*Error: /, '');
    const needsKey = /API-Schlüssel/.test(msg);
    box.innerHTML = `<div class="notice">${needsKey ? CF_NOTICE : `<b>Suche fehlgeschlagen.</b><br>${esc(msg)}`}</div>`;
    if (needsKey) {
      $('#goCfKey').onclick = () => { showPage('settings'); $('#advanced').open = true; setTimeout(() => $('#cfKey').focus(), 400); };
      $('#goModrinth').onclick = () => $('#sourcePick [data-source="modrinth"]').click();
    }
  }
}

function bindResultButtons() {
  $$('#results [data-page]').forEach((b) => (b.onclick = () => api.content.openPage(b.dataset.page)));
  $$('#results [data-install]').forEach((b) => {
    if (b.dataset.bound) return;
    b.dataset.bound = '1';
    b.onclick = async () => {
      const h = lastHits[Number(b.dataset.install)];
      if (b.classList.contains('installed') || b.classList.contains('loading')) return;
      b.classList.add('loading');
      b.innerHTML = '<span class="spinner"></span>Lädt …';
      try {
        const r = await api.content.install({ source: h.source, id: h.id, type: disc.type, title: h.title, icon: h.icon });
        b.classList.remove('loading', 'primary');
        b.classList.add('installed');
        b.textContent = '✓ Installiert';
        await refreshInstalled(r.list);
        const extra = r.added.filter((t) => t !== h.title);
        toast(`„${h.title}“ installiert${extra.length ? ` (+ ${extra.join(', ')})` : ''}`);
      } catch (e) {
        b.classList.remove('loading');
        b.textContent = 'Installieren';
        toast(String(e.message).replace(/^.*Error: /, ''), true);
      }
    };
  });
}

// ---------- EINSTELLUNGEN ----------
function renderSettings() {
  const s = state.settings;
  $('#swatches').innerHTML = ACCENTS.map((a) =>
    `<button class="swatch ${a.id === s.accent ? 'sel' : ''}" data-id="${a.id}" style="--c:${a.c};--c2:${a.c2}"><span class="tip">${a.name}</span></button>`).join('');
  $$('.swatch').forEach((b) => (b.onclick = async () => {
    applyAccent(b.dataset.id);
    state = await api.setSettings({ accent: b.dataset.id });
    renderSettings();
  }));
  $('#animToggle').checked = s.animations;
  $('#hideToggle').checked = s.closeOnLaunch;
  const slider = $('#ramSlider');
  slider.max = state.maxRamMb;
  $('#ramMaxLabel').textContent = `${Math.round(state.maxRamMb / 1024)} GB`;
  slider.value = s.ramMb;
  updateRam();
  if (document.activeElement !== $('#javaPath')) $('#javaPath').value = s.javaPath;
  if (document.activeElement !== $('#modPath')) { $('#modPath').value = s.modJar; $('#modPath').placeholder = state.defaultModJar; }
  if (document.activeElement !== $('#cfKey')) $('#cfKey').value = s.cfApiKey;
  $('#javaAuto').checked = s.javaAuto;
  $('#javaManual').classList.toggle('hidden', s.javaAuto);
  $('#javaInfo').textContent = s.javaAuto
    ? (state.javaFound ? 'Gefunden: ' + state.javaFound : 'Wird beim ersten Start automatisch heruntergeladen (offizielles Java von Mojang).')
    : 'Aus: Es wird der eigene Java-Pfad unten benutzt.';
  if (document.activeElement !== $('#clientId')) $('#clientId').value = s.msClientId;
  $('#javaState').className = 'path-state ' + (state.javaExists ? 'ok' : 'bad');
  $('#modState').className = 'path-state ' + (state.modJarExists ? 'ok' : 'bad');
  $('#rootInfo').textContent = `Spieldateien: ${state.rootDir}`;
}

function updateRam() {
  const sl = $('#ramSlider');
  const p = ((sl.value - sl.min) / (sl.max - sl.min)) * 100;
  sl.style.setProperty('--p', p + '%');
  $('#ramValue').textContent = `${(sl.value / 1024).toFixed(1)} GB`;
}
$('#ramSlider').addEventListener('input', updateRam);
$('#ramSlider').addEventListener('change', async (e) => { state = await api.setSettings({ ramMb: Number(e.target.value) }); });
$('#animToggle').onchange = async (e) => {
  document.documentElement.classList.toggle('no-anim', !e.target.checked);
  state = await api.setSettings({ animations: e.target.checked });
};
$('#hideToggle').onchange = async (e) => { state = await api.setSettings({ closeOnLaunch: e.target.checked }); };

function bindPath(inputId, key) {
  $(inputId).addEventListener('change', async (e) => {
    state = await api.setSettings({ [key]: e.target.value.trim() });
    renderSettings();
    toast('Gespeichert');
  });
}
bindPath('#javaPath', 'javaPath');
bindPath('#modPath', 'modJar');
bindPath('#clientId', 'msClientId');
bindPath('#cfKey', 'cfApiKey');
$('#javaAuto').onchange = async (e) => { state = await api.setSettings({ javaAuto: e.target.checked }); renderSettings(); };
$('#javaBrowse').onclick = async () => {
  const f = await api.pickFile('java');
  if (f) { state = await api.setSettings({ javaPath: f }); renderSettings(); }
};
$('#modBrowse').onclick = async () => {
  const f = await api.pickFile('mod');
  if (f) { state = await api.setSettings({ modJar: f }); renderSettings(); }
};

// ---------- Konto-Dialog ----------
let msPending = false;
function selectTab(name) {
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
  $$('.tab-page').forEach((p) => p.classList.toggle('active', p.dataset.tabpage === name));
  $('.tabs').classList.toggle('second', name === 'offline');
}
$$('.tab').forEach((t) => (t.onclick = () => selectTab(t.dataset.tab)));
$('#accountChip').onclick = () => {
  selectTab(state.account.type === 'microsoft' || state.settings.msClientId ? 'ms' : 'offline');
  $('#offlineName').value = state.account.type === 'offline' ? state.account.name : '';
  openModal('accountModal');
};
$('#offlineSave').onclick = async () => {
  try {
    state = await api.account.offline($('#offlineName').value);
    renderAccount();
    closeModal();
    toast(`Offline-Konto „${state.account.name}“ aktiv`);
  } catch (e) {
    toast(String(e.message).replace(/^.*Error: /, ''), true);
  }
};
$('#offlineName').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#offlineSave').click(); });

function msReset() {
  msPending = false;
  $('#msIdle').classList.remove('hidden');
  $('#msCode').classList.add('hidden');
}
$('#msLoginBtn').onclick = async () => {
  try {
    const r = await api.account.msStart();
    msPending = true;
    $('#msUserCode').textContent = r.userCode;
    $('#msUri').textContent = r.uri.replace(/^https?:\/\/(www\.)?/, '');
    $('#msOpenBtn').onclick = () => {
      navigator.clipboard.writeText(r.userCode).catch(() => {});
      api.account.openLink(r.uri);
    };
    $('#msIdle').classList.add('hidden');
    $('#msCode').classList.remove('hidden');
  } catch (e) {
    toast(String(e.message).replace(/^.*Error: /, ''), true);
  }
};
$('#msCancelBtn').onclick = () => { api.account.msCancel(); msReset(); };
api.account.onDone((s) => {
  state = s;
  msReset();
  renderAccount();
  closeModal();
  toast(`Angemeldet als ${state.account.name}`);
});
api.account.onError((m) => { msReset(); toast(m, true); });
$('#logoutBtn').onclick = async () => {
  state = await api.account.logout();
  renderAccount();
  closeModal();
  toast('Abgemeldet – Offline-Testmodus aktiv');
};

// ---------- Start ----------
(async function init() {
  state = await api.getState();
  applyAccent(state.settings.accent);
  document.documentElement.classList.toggle('no-anim', !state.settings.animations);
  if (state.settings.animations) document.documentElement.classList.add('force-anim');
  renderAccount();
  renderPlay();
  renderSettings();
  if (state.running) setGameState('running');
  requestAnimationFrame(() => moveIndicator($('.nav-item.active')));
  if (!state.modJarExists) setStatus('Hinweis: Mango-Client-Datei nicht gefunden (Einstellungen → Erweitert)', 'err');
})();

// Für automatische Tests
window.__mangoUI = { showPage, getGameState: () => gameState };
