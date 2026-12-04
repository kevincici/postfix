/* POSTFIX – direkt in OneDrive ablegen (Microsoft Graph).
 * Anmeldung per OAuth 2.0 mit PKCE direkt bei Microsoft (kein Server, kein Passwort in der App).
 * Die App-Kennung (Client-ID) steht in config.js – sie ist öffentlich und kein Geheimnis. */
(function () {
  'use strict';

  const AUTH = 'https://login.microsoftonline.com/common/oauth2/v2.0';
  const GRAPH = 'https://graph.microsoft.com/v1.0';
  const SCOPES = 'Files.ReadWrite offline_access User.Read';
  const ROOT_NAME = 'POSTFIX';
  const KEY = 'postfix-onedrive';
  const cfg = window.POSTFIX_CONFIG || {};
  const redirectUri = location.origin + location.pathname;

  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* */ } },
  };

  const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const zufall = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));

  function eingerichtet() { return !!cfg.msClientId; }
  function verbunden() { const s = store.get(); return !!(s.refresh || (s.access && s.exp > Date.now())); }

  /** Zur Microsoft-Anmeldung weiterleiten (die Seite wird verlassen!) */
  async function anmelden() {
    const verifier = zufall(48);
    const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const state = zufall(16);
    localStorage.setItem(KEY + '-pkce', JSON.stringify({ verifier, state }));
    const p = new URLSearchParams({
      client_id: cfg.msClientId, response_type: 'code', redirect_uri: redirectUri, response_mode: 'query',
      scope: SCOPES, code_challenge: challenge, code_challenge_method: 'S256', state,
    });
    location.assign(`${AUTH}/authorize?${p}`);
  }

  async function tokenAnfrage(body) {
    const res = await fetch(`${AUTH}/token`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: cfg.msClientId, scope: SCOPES, ...body }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error_description || j.error || 'Anmeldung fehlgeschlagen');
    const s = store.get();
    s.access = j.access_token; s.exp = Date.now() + (j.expires_in - 120) * 1000;
    if (j.refresh_token) s.refresh = j.refresh_token;
    store.set(s);
    return s.access;
  }

  /** Nach der Rückkehr von Microsoft: Code gegen Schlüssel tauschen. true = gerade angemeldet */
  async function rueckkehr() {
    const q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return false;
    history.replaceState(null, '', redirectUri);
    if (q.has('error')) throw new Error(q.get('error_description') || q.get('error'));
    const pk = JSON.parse(localStorage.getItem(KEY + '-pkce') || '{}');
    localStorage.removeItem(KEY + '-pkce');
    if (!pk.state || pk.state !== q.get('state')) throw new Error('Anmeldung ungültig (state)');
    await tokenAnfrage({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri, code_verifier: pk.verifier });
    return true;
  }

  async function zugang() {
    const s = store.get();
    if (s.access && s.exp > Date.now()) return s.access;
    if (s.refresh) {
      try { return await tokenAnfrage({ grant_type: 'refresh_token', refresh_token: s.refresh }); } catch { /* abgelaufen */ }
    }
    store.set({});
    return null;
  }

  async function graph(pfad, opt = {}) {
    const t = await zugang();
    if (!t) { const e = new Error('Nicht angemeldet'); e.code = 'login'; throw e; }
    const res = await fetch(pfad.startsWith('http') ? pfad : GRAPH + pfad, {
      ...opt, headers: { Authorization: 'Bearer ' + t, ...(opt.headers || {}) },
    });
    if (res.status === 401) { store.set({}); const e = new Error('Anmeldung abgelaufen'); e.code = 'login'; throw e; }
    if (!res.ok) {
      let msg = res.status + '';
      try { const j = await res.json(); msg = (j.error && j.error.message) || msg; } catch { /* */ }
      const e = new Error(msg); e.status = res.status; throw e;
    }
    return res.status === 204 ? null : res.json();
  }

  // Ordner POSTFIX finden – eigener Ordner (David) oder freigegebene Verknüpfung (Familie)
  let wurzel = null;
  async function postfixOrdner() {
    if (wurzel) return wurzel;
    try {
      const it = await graph(`/me/drive/root:/${encodeURIComponent(ROOT_NAME)}`);
      wurzel = it.remoteItem
        ? { drive: it.remoteItem.parentReference.driveId, id: it.remoteItem.id }
        : { drive: it.parentReference.driveId, id: it.id };
      return wurzel;
    } catch (e) {
      if (e.status === 404) throw new Error('Ordner „POSTFIX“ nicht in deinem OneDrive gefunden. Bei geteiltem Ordner: in OneDrive unter „Freigegeben“ → POSTFIX → „Zu meinen Dateien hinzufügen“.');
      throw e;
    }
  }

  const pfadKodieren = (teile) => teile.filter(Boolean).map((t) => encodeURIComponent(t)).join('/');

  /** Unterordner auflisten (teile = [] für POSTFIX selbst, ['Rechnungen'] für eine Kategorie) */
  async function ordner(teile = []) {
    const w = await postfixOrdner();
    const p = teile.length ? `:/${pfadKodieren(teile)}:` : '';
    try {
      const j = await graph(`/drives/${w.drive}/items/${w.id}${p}/children?$select=name,folder&$top=500`);
      return j.value.filter((x) => x.folder).map((x) => x.name).sort((a, b) => a.localeCompare(b, 'de'));
    } catch (e) { if (e.status === 404) return []; throw e; }
  }

  /** PDF ablegen: teile = ['Bank & Finanzen', 'Commerzbank'], fehlende Ordner entstehen automatisch */
  async function ablegen(teile, name, blob) {
    const w = await postfixOrdner();
    const ziel = pfadKodieren([...teile, name]);
    if (blob.size < 3.5 * 1024 * 1024) {
      return graph(`/drives/${w.drive}/items/${w.id}:/${ziel}:/content?@microsoft.graph.conflictBehavior=rename`, {
        method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: blob,
      });
    }
    // große Datei: in Stücken hochladen
    const s = await graph(`/drives/${w.drive}/items/${w.id}:/${ziel}:/createUploadSession`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'rename' } }),
    });
    const STUECK = 320 * 1024 * 10;
    let res;
    for (let a = 0; a < blob.size; a += STUECK) {
      const e = Math.min(blob.size, a + STUECK);
      res = await fetch(s.uploadUrl, { method: 'PUT', headers: { 'Content-Range': `bytes ${a}-${e - 1}/${blob.size}` }, body: blob.slice(a, e) });
      if (!res.ok && res.status !== 202) throw new Error('Hochladen fehlgeschlagen (' + res.status + ')');
    }
    return res.json();
  }

  /** JSON-Datei aus POSTFIX lesen (z. B. archiv.json) */
  async function lesen(teile) {
    const w = await postfixOrdner();
    return graph(`/drives/${w.drive}/items/${w.id}:/${pfadKodieren(teile)}:/content`);
  }
  /** Web-Link zu einer Datei in POSTFIX (zum Öffnen im Browser bzw. in der OneDrive-App) */
  async function link(teile) {
    const w = await postfixOrdner();
    return (await graph(`/drives/${w.drive}/items/${w.id}:/${pfadKodieren(teile)}?$select=webUrl`)).webUrl;
  }

  function abmelden() { store.set({}); wurzel = null; }

  window.OneDrive = { eingerichtet, verbunden, anmelden, rueckkehr, ordner, ablegen, abmelden, lesen, link };
})();
