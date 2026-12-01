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

$$('.nav-item').forEach((b) => (b.onclick = () => {
  if (b.dataset.page === 'profiles') openProfileId = null; // Seitenleiste führt immer zur Übersicht
  showPage(b.dataset.page);
}));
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
    .map((x) => `<button data-id="${x.id}" class="${x.id === p.id ? 'sel' : ''}"><span class="pm-name"><span class="pm-icon">${profileIcon(x)}</span>${esc(x.name)}</span><small>${esc(x.version)}</small></button>`)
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
const CUBE = '<svg viewBox="0 0 24 24"><path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/></svg>';
const TRASH = '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
const isMangoProfile = (p) => p.mango && p.version === state.mangoVersion;
const profileById = (id) => state.profiles.find((p) => p.id === id);

/** Bild eines Profils: eigenes Bild, sonst Mango-Logo oder Würfel */
function profileIcon(p) {
  if (p.image) return `<img class="custom" src="${esc(p.image)}" alt="">`;
  return isMangoProfile(p) ? '<img src="../assets/icon.png" alt="">' : CUBE;
}

let openProfileId = null; // Profil in der Detailansicht (null = Übersicht)

function renderProfiles() {
  if (openProfileId && !profileById(openProfileId)) openProfileId = null;
  $('#profileList').classList.toggle('active', !openProfileId);
  $('#profileDetail').classList.toggle('active', !!openProfileId);
  if (openProfileId) return renderProfileDetail();

  const q = $('#profileSearch').value.trim().toLowerCase();
  const list = state.profiles.filter((p) => !q || p.name.toLowerCase().includes(q) || p.version.includes(q));
  $('#profileEmpty').classList.toggle('hidden', list.length > 0);
  $('#profileCards').innerHTML = list.map((p, i) => {
    const mango = isMangoProfile(p);
    const active = p.id === state.selectedProfile;
    return `<div class="pcard ${active ? 'active' : ''} ${p.image ? 'has-image' : ''}" style="--i:${i}" data-id="${p.id}">
      ${p.image ? `<div class="pcard-bg" style="background-image:url('${esc(p.image)}')"></div>` : ''}
      ${active ? '<span class="active-badge">AKTIV</span>' : ''}
      <div class="pcard-top">
        <div class="pcard-icon">${profileIcon(p)}</div>
        <div style="min-width:0"><h4>${esc(p.name)}</h4>
          <div class="meta"><span class="tag accent">${esc(p.version)}</span><span class="tag">Fabric</span>${mango ? '<span class="tag accent">Mango</span>' : ''}</div>
        </div>
      </div>
      <p class="last">${p.note ? esc(p.note) : timeAgo(p.lastPlayed)}</p>
      <div class="pcard-actions">
        <button class="btn ${active ? '' : 'primary'}" data-act="select">${active ? 'Ausgewählt' : 'Auswählen'}</button>
        <button class="btn" data-act="open">Verwalten</button>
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
    card.onclick = (e) => { if (!e.target.closest('button')) openProfile(id); };
    $('[data-act="open"]', card).onclick = () => openProfile(id);
    $('[data-act="select"]', card).onclick = async () => {
      state = await api.profiles.select(id);
      renderPlay();
      renderProfiles();
      toast(`Profil „${currentProfile().name}“ ausgewählt`);
    };
  });
}
$('#profileSearch').addEventListener('input', renderProfiles);

function openProfile(id, tab = 'content') {
  openProfileId = id;
  if (!$('#page-profiles').classList.contains('active')) showPage('profiles');
  renderProfiles();
  selectDetailTab(tab);
  $('#page-profiles').scrollTop = 0;
  replayAnimations($('#profileDetail'));
}
$('#pdBack').onclick = () => { openProfileId = null; renderProfiles(); replayAnimations($('#profileList')); };

// --- Detailansicht ---
function renderProfileDetail() {
  const p = profileById(openProfileId);
  const mango = isMangoProfile(p);
  $('#pdName').textContent = p.name;
  $('#pdImageInner').innerHTML = profileIcon(p);
  $('#pdImage').classList.toggle('custom', !!p.image);
  $('#pdHeroBg').style.backgroundImage = p.image ? `url('${p.image}')` : '';
  $('#pdHeroBg').classList.toggle('show', !!p.image);
  $('#pdTags').innerHTML = `<span class="tag accent">${esc(p.version)}</span><span class="tag">Fabric</span>`
    + (mango ? '<span class="tag accent">Mango</span>' : '')
    + (p.id === state.selectedProfile ? '<span class="tag ok">Aktiv</span>' : '');
  $('#pdLast').textContent = [timeAgo(p.lastPlayed), p.note].filter(Boolean).join(' · ');
  fillProfileSettings(p);
  refreshInstalled();
}

function selectDetailTab(tab) {
  const btn = $(`#pdTabs [data-tab="${tab}"]`);
  segSelect($('#pdTabs'), btn);
  $$('.pd-tab').forEach((t) => t.classList.toggle('active', t.id === `pdTab-${tab}`));
}
$$('#pdTabs button').forEach((b) => (b.onclick = () => selectDetailTab(b.dataset.tab)));

$('#pdImage').onclick = () => pickProfileImage(openProfileId);
$('#psImagePick').onclick = () => pickProfileImage(openProfileId);
$('#psImageClear').onclick = async () => {
  state = await api.profiles.clearImage(openProfileId);
  renderProfiles(); renderPlay();
};
async function pickProfileImage(id) {
  try {
    state = await api.profiles.pickImage(id);
    renderProfiles(); renderPlay();
  } catch (e) {
    toast(String(e.message).replace(/^.*Error: /, ''), true);
  }
}

$('#pdPlay').onclick = async () => {
  state = await api.profiles.select(openProfileId);
  renderPlay();
  showPage('play');
  if (gameState !== 'running' && gameState !== 'installing') setTimeout(() => $('#launchBtn').click(), 350);
};
$('#pdFolder').onclick = () => api.profiles.openFolder(openProfileId);
$('#pdDuplicate').onclick = async () => {
  const name = profileById(openProfileId).name;
  state = await api.profiles.duplicate(openProfileId);
  const copy = state.profiles[state.profiles.length - 1];
  toast(`„${name}“ dupliziert`);
  openProfile(copy.id);
};
$('#pdDelete').onclick = async () => {
  if (state.profiles.length <= 1) return toast('Das letzte Profil kann nicht gelöscht werden.', true);
  const p = profileById(openProfileId);
  if (!confirm(`Profil „${p.name}“ löschen?\n(Der Spielordner auf der Festplatte bleibt erhalten.)`)) return;
  state = await api.profiles.remove(p.id);
  openProfileId = null;
  renderProfiles();
  renderPlay();
  toast(`Profil „${p.name}“ gelöscht`);
};

// --- Profil-Einstellungen (speichern sofort) ---
async function saveProfile(patch, quiet = false) {
  state = await api.profiles.update({ id: openProfileId, ...patch });
  renderPlay();
  const p = profileById(openProfileId);
  $('#pdName').textContent = p.name;
  if (!quiet) toast('Gespeichert');
}

function fillProfileSettings(p) {
  const keep = (el, v) => { if (document.activeElement !== el) el.value = v; };
  keep($('#psName'), p.name);
  keep($('#psNote'), p.note || '');
  keep($('#psServer'), p.server || '');
  keep($('#psJvm'), p.jvmArgs || '');
  keep($('#psWidth'), p.width || '');
  keep($('#psHeight'), p.height || '');
  $('#psFullscreen').checked = !!p.fullscreen;
  $('#psImageClear').classList.toggle('hidden', !p.image);
  const ram = $('#psRam');
  ram.max = state.maxRamMb;
  $('#psRamOn').checked = !!p.ramMb;
  $('#psRamRow').classList.toggle('hidden', !p.ramMb);
  $('#psRamHint').textContent = p.ramMb
    ? 'An: Dieses Profil benutzt einen eigenen Wert.'
    : `Aus: Wert aus den Launcher-Einstellungen (${(state.settings.ramMb / 1024).toFixed(1)} GB).`;
  ram.value = p.ramMb || state.settings.ramMb;
  updateRangeLabel(ram, $('#psRamValue'));
  fillVersionSelect(p);
}

async function fillVersionSelect(p) {
  const sel = $('#psVersion');
  const opts = (list) => list.map((v) => `<option value="${esc(v)}">${esc(v)}${v === state.mangoVersion ? ' (Mango Client)' : ''}</option>`).join('');
  sel.innerHTML = opts(versions || [p.version]);
  sel.value = p.version;
  updateMangoSwitch($('#psVersion'), $('#psMango'), $('#psMangoHint'), p.mango);
  if (!versions) {
    await ensureVersions();
    if (openProfileId !== p.id) return;
    sel.innerHTML = opts(versions.includes(p.version) ? versions : [p.version, ...versions]);
    sel.value = p.version;
  }
}

function updateMangoSwitch(sel, sw, hint, wanted) {
  const ok = sel.value === state.mangoVersion;
  sw.disabled = !ok;
  sw.checked = ok && wanted;
  hint.textContent = ok ? 'Lädt die Mango-Client-Mod beim Start.' : `Nur mit Minecraft ${state.mangoVersion} verfügbar.`;
}

function updateRangeLabel(sl, label) {
  const p = ((sl.value - sl.min) / (sl.max - sl.min)) * 100;
  sl.style.setProperty('--p', p + '%');
  label.textContent = `${(sl.value / 1024).toFixed(1)} GB`;
}

$('#psName').addEventListener('change', (e) => saveProfile({ name: e.target.value.trim() || 'Profil' }));
$('#psNote').addEventListener('change', (e) => saveProfile({ note: e.target.value }).then(renderProfileDetail));
$('#psServer').addEventListener('change', (e) => {
  const v = e.target.value.trim();
  if (v && !/^[A-Za-z0-9.\-]+(:\d{1,5})?$/.test(v)) return toast('Ungültige Server-Adresse (Beispiel: play.server.de:25565)', true);
  saveProfile({ server: v });
});
$('#psJvm').addEventListener('change', (e) => saveProfile({ jvmArgs: e.target.value.trim() }));
['#psWidth', '#psHeight'].forEach((id) => $(id).addEventListener('change', () => {
  const w = $('#psWidth').value, h = $('#psHeight').value;
  if ((w && !h) || (!w && h)) return; // erst speichern, wenn beides da ist (oder beides leer)
  saveProfile({ width: w || null, height: h || null });
}));
$('#psFullscreen').onchange = (e) => saveProfile({ fullscreen: e.target.checked });
$('#psRamOn').onchange = async (e) => {
  await saveProfile({ ramMb: e.target.checked ? Number($('#psRam').value) : null }, true);
  fillProfileSettings(profileById(openProfileId));
};
$('#psRam').addEventListener('input', () => updateRangeLabel($('#psRam'), $('#psRamValue')));
$('#psRam').addEventListener('change', (e) => saveProfile({ ramMb: Number(e.target.value) }, true));
$('#psVersion').onchange = async () => {
  updateMangoSwitch($('#psVersion'), $('#psMango'), $('#psMangoHint'), true);
  await saveProfile({ version: $('#psVersion').value, mango: $('#psMango').checked });
  renderProfileDetail();
};
$('#psMango').onchange = async (e) => { await saveProfile({ mango: e.target.checked }); renderProfileDetail(); };

// --- Inhalte eines Profils ---
const TYPE_LABEL = { mod: 'Mod', resourcepack: 'Ressourcenpaket', shader: 'Shader' };
let installedFilter = 'all';

async function refreshInstalled(list) {
  const pid = openProfileId;
  if (!pid) return;
  const data = list || (await api.content.list(pid));
  if (pid !== openProfileId) return;
  $('#pdCount').textContent = data.items.length;
  const items = data.items.filter((m) => installedFilter === 'all' || m.type === installedFilter);
  $('#modsEmpty').classList.toggle('hidden', items.length > 0);
  $('#modList').innerHTML = items.map((m, i) => {
    const icon = m.icon ? `<img src="${esc(m.icon)}" alt="">` : CUBE;
    const src = m.source === 'modrinth' ? ' · Modrinth' : m.source === 'curseforge' ? ' · CurseForge' : ' · Eigene Datei';
    const controls = m.managed
      ? '<span class="tag accent">Automatisch</span>'
      : `<button class="icon-btn" data-del="${esc(m.file)}" data-type="${m.type}" title="Entfernen">${TRASH}</button>
         <label class="switch"><input type="checkbox" data-file="${esc(m.file)}" data-type="${m.type}" ${m.enabled ? 'checked' : ''}><span></span></label>`;
    return `<div class="mod-item ${m.enabled ? '' : 'off'}" style="--i:${i}">
      <div class="mod-icon">${icon}</div>
      <div class="mod-info"><b>${esc(m.title)}</b><small>${TYPE_LABEL[m.type]} · ${(m.size / 1024 / 1024).toFixed(2)} MB${m.managed ? '' : src}</small></div>
      ${controls}
    </div>`;
  }).join('');
  $$('#modList input[type=checkbox]').forEach((cb) => (cb.onchange = async () => {
    const l = await api.content.toggle(pid, cb.dataset.type, cb.dataset.file);
    setTimeout(() => refreshInstalled(l), 250);
  }));
  $$('#modList [data-del]').forEach((b) => (b.onclick = async () => {
    b.closest('.mod-item').style.animation = 'cardOut .35s var(--ease) forwards';
    const l = await api.content.remove(pid, b.dataset.type, b.dataset.del);
    setTimeout(() => refreshInstalled(l), 330);
  }));
}
$$('#installedFilter .chip').forEach((c) => (c.onclick = () => {
  installedFilter = c.dataset.filter;
  $$('#installedFilter .chip').forEach((x) => x.classList.toggle('active', x === c));
  refreshInstalled();
}));
$('#openModsBtn').onclick = () => api.content.openFolder(openProfileId, installedFilter === 'all' ? 'mod' : installedFilter);
$('#pdAddFiles').onclick = async () => {
  const r = await api.content.addFiles(openProfileId, installedFilter === 'all' ? null : installedFilter);
  if (r.added.length) toast(`${r.added.length} Datei${r.added.length > 1 ? 'en' : ''} hinzugefügt`);
  refreshInstalled(r.list);
};
$('#pdBrowse').onclick = () => {
  const p = profileById(openProfileId);
  installTarget = p.id;
  if (installedFilter !== 'all' && installedFilter !== disc.type) $(`#typeTabs [data-type="${installedFilter}"]`).click();
  disc.version = p.version;
  showPage('mods');
};

// --- Dialog "Neues Profil" ---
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

const updateMangoToggle = () => updateMangoSwitch($('#pmVersion'), $('#pmMango'), $('#pmMangoHint'), true);
let newProfileThen = null; // wird nach dem Erstellen aufgerufen (z. B. zurück zum Installieren-Dialog)

async function openProfileModal(then = null) {
  newProfileThen = then;
  $('#pmTitle').textContent = 'Neues Profil';
  $('#pmName').value = '';
  const sel = $('#pmVersion');
  const want = disc.version || state.mangoVersion;
  sel.innerHTML = `<option>${esc(want)}</option>`;
  sel.value = want;
  updateMangoToggle();
  openModal('profileModal');
  setTimeout(() => $('#pmName').focus(), 200);
  const list = await ensureVersions();
  sel.innerHTML = list.map((v) => `<option value="${esc(v)}">${esc(v)}${v === state.mangoVersion ? ' (Mango Client)' : ''}</option>`).join('');
  sel.value = list.includes(want) ? want : state.mangoVersion;
  updateMangoToggle();
}
$('#pmVersion').onchange = updateMangoToggle;
$('#newProfileBtn').onclick = () => openProfileModal((p) => openProfile(p.id, 'content'));
$('#pmSave').onclick = async () => {
  const name = $('#pmName').value.trim() || 'Neues Profil';
  state = await api.profiles.create({ name, version: $('#pmVersion').value });
  const created = state.profiles[state.profiles.length - 1];
  state = await api.profiles.update({ id: created.id, mango: $('#pmMango').checked });
  toast(`Profil „${name}“ erstellt`);
  const then = newProfileThen;
  newProfileThen = null;
  closeModal();
  renderPlay();
  if (then) then(profileById(created.id));
  else renderProfiles();
};
$('#pmName').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#pmSave').click(); });

// ---------- MODS (Entdecken) ----------
const CATS = {
  mod: [['alle', 'Alle'], ['pvp', 'PvP'], ['performance', 'Performance'], ['hud', 'HUD'], ['utility', 'Nützlich'], ['minimap', 'Minimap']],
  resourcepack: [['alle', 'Alle'], ['pvp', 'PvP'], ['vanilla', 'Vanilla-Stil'], ['simpel', 'Schlicht'], ['realistisch', 'Realistisch']],
  shader: [['alle', 'Alle'], ['schnell', 'Schnell'], ['schoen', 'Wunderschön'], ['vanilla', 'Vanilla-Stil']],
};
const disc = { type: 'mod', source: 'modrinth', category: 'alle', query: '', version: null, offset: 0, total: 0, seq: 0 };
let installedMap = {}; // profilId -> Set("quelle:id")
let installTarget = null; // zuletzt gewähltes Profil (oben im Dialog)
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
  requestAnimationFrame(() => moveSegInk(seg));
}
window.addEventListener('resize', () => $$('.seg').forEach(moveSegInk));

function fmtNum(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' Mio.';
  if (n >= 1e3) return Math.round(n / 1e3) + ' Tsd.';
  return String(n);
}

async function refreshInstalledMap() {
  const m = await api.content.installedMap();
  installedMap = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, new Set(v)]));
}
const profilesWith = (key) => state.profiles.filter((p) => installedMap[p.id] && installedMap[p.id].has(key));

function renderVersionPick() {
  // Versionen aller Profile zur Auswahl, Standard: Version des aktiven Profils
  const vs = [...new Set([currentProfile().version, ...state.profiles.map((p) => p.version)])];
  if (disc.version && !vs.includes(disc.version)) vs.push(disc.version);
  if (!disc.version) disc.version = currentProfile().version;
  $('#discVersion').innerHTML = vs.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
  $('#discVersion').value = disc.version;
}
$('#discVersion').onchange = (e) => { disc.version = e.target.value; runSearch(true); };

async function renderMods() {
  renderVersionPick();
  const target = installTarget && profileById(installTarget);
  $('#modsSub').textContent = target
    ? `Suche für „${target.name}“ · Beim Installieren wählst du das Profil aus.`
    : 'Beim Installieren wählst du aus, in welches Profil es kommt.';
  requestAnimationFrame(() => $$('#page-mods .seg').forEach(moveSegInk));
  await refreshInstalledMap();
  renderChips();
  runSearch(true);
}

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
  if ($('#page-mods').classList.contains('active')) { renderChips(); runSearch(true); }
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

function installBtnState(h) {
  const n = profilesWith(`${h.source}:${h.id}`).length;
  return n ? { cls: 'installed', text: n === 1 ? '✓ In 1 Profil' : `✓ In ${n} Profilen` } : { cls: 'primary', text: 'Installieren' };
}

function resultCard(h, i) {
  const st = installBtnState(h);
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
      <button class="btn ${st.cls}" data-install="${i}">${st.text}</button>
    </div>
  </div>`;
}

function refreshResultButtons() {
  $$('#results [data-install]').forEach((b) => {
    const h = lastHits[Number(b.dataset.install)];
    if (!h || b.classList.contains('loading')) return;
    const st = installBtnState(h);
    b.classList.remove('installed', 'primary');
    b.classList.add(st.cls);
    b.textContent = st.text;
  });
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
    const r = await api.content.search({
      source: disc.source, type: disc.type, category: disc.category, query: disc.query, offset: disc.offset, mcVersion: disc.version,
    });
    if (seq !== disc.seq) return; // veraltete Antwort
    disc.total = r.total;
    disc.offset += r.hits.length;
    const start = lastHits.length;
    lastHits = lastHits.concat(r.hits);
    const html = r.hits.map((h, i) => resultCard(h, start + i)).join('');
    if (reset) box.innerHTML = html || '<div class="notice">Nichts gefunden. Versuch einen anderen Suchbegriff, eine andere Kategorie oder Version.</div>';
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
    b.onclick = () => openInstallModal(lastHits[Number(b.dataset.install)], disc.type);
  });
}

// --- Dialog "Installieren in …" ---
let imItem = null; // { hit, type }
const imBusy = new Set(); // Profile, in die gerade installiert wird

function openInstallModal(hit, type) {
  imItem = { hit, type };
  $('#imTitle').textContent = `„${hit.title}“ installieren`;
  $('#imIcon').innerHTML = hit.icon ? `<img src="${esc(hit.icon)}" alt="">` : CUBE;
  renderInstallList(true);
  openModal('installModal');
}

function renderInstallList(animate = false) {
  if (!imItem) return;
  const { hit } = imItem;
  const key = `${hit.source}:${hit.id}`;
  // Profil mit passender Version zuerst, zuletzt gewähltes ganz oben
  const order = [...state.profiles].sort((a, b) =>
    (b.id === installTarget) - (a.id === installTarget)
    || (b.version === disc.version) - (a.version === disc.version)
    || (b.lastPlayed || 0) - (a.lastPlayed || 0));
  $('#imList').innerHTML = order.map((p, i) => {
    const done = installedMap[p.id] && installedMap[p.id].has(key);
    const busy = imBusy.has(p.id);
    const other = p.version !== disc.version;
    const right = busy ? '<span class="spinner"></span>'
      : done ? '<span class="tag ok">✓ Installiert</span>'
      : '<span class="im-add"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>';
    return `<button class="im-row ${animate ? 'anim' : ''} ${done ? 'done' : ''} ${busy ? 'busy' : ''}" data-pid="${p.id}" style="--i:${i}" ${done || busy ? 'disabled' : ''}>
      <span class="im-icon">${profileIcon(p)}</span>
      <span class="im-text"><b>${esc(p.name)}</b><small>Minecraft ${esc(p.version)}${other ? ' · andere Version' : ''}</small><small class="im-step" id="imStep-${p.id}"></small></span>
      ${right}
    </button>`;
  }).join('');
  $$('#imList .im-row').forEach((row) => (row.onclick = () => installInto(row.dataset.pid)));
}

async function installInto(pid) {
  const { hit, type } = imItem;
  const p = profileById(pid);
  if (!p || imBusy.has(pid)) return;
  installTarget = pid;
  imBusy.add(pid);
  renderInstallList();
  try {
    const r = await api.content.install({ pid, source: hit.source, id: hit.id, type, title: hit.title, icon: hit.icon });
    await refreshInstalledMap();
    const extra = r.added.filter((t) => t !== hit.title);
    toast(`„${hit.title}“ in „${p.name}“ installiert${extra.length ? ` (+ ${extra.join(', ')})` : ''}`);
    if (openProfileId === pid) refreshInstalled(r.list);
  } catch (e) {
    toast(String(e.message).replace(/^.*Error: /, ''), true);
  } finally {
    imBusy.delete(pid);
    renderInstallList();
    refreshResultButtons();
  }
}
api.content.onStep(({ pid, step }) => {
  const el = document.getElementById(`imStep-${pid}`);
  if (el) el.textContent = step + ' …';
});
$('#imNewProfile').onclick = () => {
  const item = imItem;
  openProfileModal(async (p) => {
    await refreshInstalledMap();
    openInstallModal(item.hit, item.type);
    installInto(p.id);
  });
};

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
  if (document.activeElement !== $('#cfKey')) $('#cfKey').value = s.cfApiKey;
  $('#javaAuto').checked = s.javaAuto;
  $('#javaManual').classList.toggle('hidden', s.javaAuto);
  $('#javaInfo').textContent = s.javaAuto
    ? (state.javaFound ? 'Gefunden: ' + state.javaFound : 'Wird beim ersten Start automatisch heruntergeladen (offizielles Java von Mojang).')
    : 'Aus: Es wird der eigene Java-Pfad unten benutzt.';
  $('#javaState').className = 'path-state ' + (state.javaExists ? 'ok' : 'bad');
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
bindPath('#cfKey', 'cfApiKey');
$('#javaAuto').onchange = async (e) => { state = await api.setSettings({ javaAuto: e.target.checked }); renderSettings(); };
$('#javaBrowse').onclick = async () => {
  const f = await api.pickFile('java');
  if (f) { state = await api.setSettings({ javaPath: f }); renderSettings(); }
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
  // Microsoft-Login nur zeigen, wenn der Entwickler eine Client-ID hinterlegt hat
  $('.tabs').classList.toggle('hidden', !state.msAvailable);
  selectTab(state.msAvailable ? 'ms' : 'offline');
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
  if (!state.modJarExists) setStatus('Hinweis: Mango-Client-Datei nicht gefunden (bitte den Mango Client neu bauen)', 'err');
})();

// Für automatische Tests
window.__mangoUI = { showPage, openProfile, openInstallModal: (i) => openInstallModal(lastHits[i], disc.type), getGameState: () => gameState };
