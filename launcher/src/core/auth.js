// Microsoft-Login über den offiziellen OAuth-Ablauf ("Device Code Flow").
// Der Launcher sieht dabei NIE ein Passwort: Der Nutzer meldet sich auf der
// Microsoft-Webseite an (microsoft.com/link) und gibt dort nur einen Code ein.
//
// Voraussetzung: eine eigene Azure-App-Registrierung (Client-ID), bei der
// "Öffentliche Clientflows" erlaubt sind und die für die Minecraft-API
// freigeschaltet wurde. Die Client-ID wird in den Einstellungen eingetragen.

const MS_AUTH = 'https://login.microsoftonline.com/consumers/oauth2/v2.0';
const SCOPE = 'XboxLive.signin offline_access';

async function postForm(url, data) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(data).toString(),
  });
  return { ok: res.ok, status: res.status, json: await res.json().catch(() => ({})) };
}

async function postJson(url, body, headers = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`Anmeldung fehlgeschlagen (${res.status}) bei ${new URL(url).host}`);
    err.details = json;
    throw err;
  }
  return json;
}

/** Schritt 1: Gerätecode anfordern. Liefert user_code + verification_uri zum Anzeigen. */
async function startDeviceCode(clientId) {
  if (!clientId) throw new Error('Keine Azure-Client-ID eingetragen (Einstellungen → Microsoft-Konto).');
  const r = await postForm(`${MS_AUTH}/devicecode`, { client_id: clientId, scope: SCOPE });
  if (!r.ok) throw new Error(r.json.error_description || 'Gerätecode konnte nicht angefordert werden.');
  return r.json; // { device_code, user_code, verification_uri, expires_in, interval, message }
}

/** Schritt 2: Warten, bis der Nutzer sich im Browser angemeldet hat. */
async function pollDeviceCode(clientId, dc, isCancelled = () => false) {
  let interval = (dc.interval || 5) * 1000;
  const until = Date.now() + dc.expires_in * 1000;
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, interval));
    if (isCancelled()) throw new Error('Anmeldung abgebrochen.');
    const r = await postForm(`${MS_AUTH}/token`, {
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      client_id: clientId,
      device_code: dc.device_code,
    });
    if (r.ok) return r.json;
    if (r.json.error === 'authorization_pending') continue;
    if (r.json.error === 'slow_down') { interval += 5000; continue; }
    throw new Error(r.json.error_description || r.json.error || 'Anmeldung fehlgeschlagen.');
  }
  throw new Error('Der Code ist abgelaufen. Bitte erneut versuchen.');
}

async function refreshMsToken(clientId, refreshToken) {
  const r = await postForm(`${MS_AUTH}/token`, {
    grant_type: 'refresh_token',
    client_id: clientId,
    refresh_token: refreshToken,
    scope: SCOPE,
  });
  if (!r.ok) throw new Error('Sitzung abgelaufen, bitte neu anmelden.');
  return r.json;
}

/** Schritt 3: Microsoft-Token → Xbox Live → XSTS → Minecraft-Token + Profil. */
async function minecraftFromMs(msAccessToken) {
  const xbl = await postJson('https://user.auth.xboxlive.com/user/authenticate', {
    Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: `d=${msAccessToken}` },
    RelyingParty: 'http://auth.xboxlive.com',
    TokenType: 'JWT',
  });
  const uhs = xbl.DisplayClaims.xui[0].uhs;
  let xsts;
  try {
    xsts = await postJson('https://xsts.auth.xboxlive.com/xsts/authorize', {
      Properties: { SandboxId: 'RETAIL', UserTokens: [xbl.Token] },
      RelyingParty: 'rp://api.minecraftservices.com/',
      TokenType: 'JWT',
    });
  } catch (e) {
    const code = e.details && e.details.XErr;
    if (code === 2148916233) throw new Error('Dieses Microsoft-Konto hat kein Xbox-Profil.');
    if (code === 2148916238) throw new Error('Kinderkonto: Bitte zuerst zu einer Microsoft-Familie hinzufügen.');
    throw e;
  }
  let mc;
  try {
    mc = await postJson('https://api.minecraftservices.com/authentication/login_with_xbox', {
      identityToken: `XBL3.0 x=${uhs};${xsts.Token}`,
    });
  } catch (e) {
    if (/\((401|403)\)/.test(e.message)) {
      throw new Error('Microsoft-Anmeldung hat geklappt, aber Minecraft lehnt diese App ab. Die Azure-App muss erst von Mojang freigeschaltet werden (Formular: aka.ms/mce-reviewappid).');
    }
    throw e;
  }
  const res = await fetch('https://api.minecraftservices.com/minecraft/profile', {
    headers: { Authorization: `Bearer ${mc.access_token}` },
  });
  if (res.status === 404) throw new Error('Dieses Konto besitzt Minecraft: Java Edition nicht.');
  if (!res.ok) throw new Error(`Minecraft-Profil konnte nicht geladen werden (${res.status}).`);
  const profile = await res.json();
  return {
    type: 'microsoft',
    name: profile.name,
    uuid: profile.id,
    accessToken: mc.access_token,
    xuid: xsts.DisplayClaims && xsts.DisplayClaims.xui[0].xid,
    expiresAt: Date.now() + mc.expires_in * 1000,
  };
}

module.exports = { startDeviceCode, pollDeviceCode, refreshMsToken, minecraftFromMs };
