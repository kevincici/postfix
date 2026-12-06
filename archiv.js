/* POSTFIX – Archiv am Handy: alle abgelegten Dokumente durchsuchen (Absender, Betreff, Nummer, Tags, Felder).
 * Quelle ist die Datei archiv.json, die der Wächter am PC in OneDrive › POSTFIX pflegt.
 * Ohne OneDrive-Verbindung wählt man sie einmal über „Archiv laden“ (Dateiauswahl → OneDrive → POSTFIX → archiv.json);
 * mit Verbindung lädt die App sie selbst. Die Daten bleiben nur auf diesem Handy (localStorage). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KEY = 'postfix-archiv';
  const ampel = { rot: '🔴', gelb: '🟡', gruen: '🟢' };
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const de = (i) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(i || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
  const heute = () => new Date().toISOString().slice(0, 10);

  const FILTER = {
    'Alle': () => true,
    '⏰ Fristen': (d) => !!fristVon(d) && !d.erledigt,
    '🔴 Handeln': (d) => d.ampel === 'rot' && !d.erledigt,
    '🧾 Steuer': (d) => d.steuer,
    '🛡️ Garantie': (d) => d.garantie_bis && d.garantie_bis >= heute(),
    '✉️ Mail': (d) => d.quelle === 'mail',
  };
  let aktiv = 'Alle';
  let archiv = null;
  let problem = '';      // warum das Archiv am PC nicht geladen werden konnte (für Dashboard)

  function laden() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }
  function merken(a) {
    if (!a || !Array.isArray(a.dokumente)) throw new Error('Das ist keine POSTFIX-Archivdatei (archiv.json).');
    archiv = a;
    try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* zu groß – dann nur für diese Sitzung */ }
  }

  function fristVon(d) {   // auch „… bis 15.01.2027“ in „Was tun“ (ältere Einträge ohne Feld frist)
    if (d.frist || (d.felder && d.felder.kuendbar_bis)) return d.frist || d.felder.kuendbar_bis;
    const m = /bis\s+(?:zum\s+)?(\d{1,2})\.(\d{1,2})\.(\d{4})/i.exec(d.was_tun || '');
    return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : '';
  }

  function zeigen() {
    const box = $('ar-liste');
    const leer = $('ar-leer');
    document.querySelectorAll('#ar-chips .chip').forEach((b) => b.classList.toggle('on', b.dataset.f === aktiv));
    if (!archiv) { box.innerHTML = ''; leer.hidden = false; $('ar-stand').textContent = ''; return; }
    leer.hidden = true;
    const w = $('ar-suche').value.toLowerCase().split(/\s+/).filter(Boolean);
    let l = archiv.dokumente.filter(FILTER[aktiv]).filter((d) => {
      const t = [d.nr, d.datum, de(d.datum), d.absender, d.betreff, d.person, d.kategorie, d.kurz, d.was_tun, d.betrag,
        (d.tags || []).map((x) => '#' + x).join(' '), Object.values(d.felder || {}).join(' '), d.datei].join(' ').toLowerCase();
      return w.every((x) => t.includes(x));
    });
    if (aktiv === '⏰ Fristen') l = l.sort((a, b) => fristVon(a).localeCompare(fristVon(b)));
    $('ar-stand').textContent = `${l.length} von ${archiv.dokumente.length} · Stand ${archiv.stand ? new Date(archiv.stand).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '?'}`;
    const amPc = location.port === '47812';   // App vom Wächter: Dateien liegen auf diesem PC
    const kannOeffnen = window.OneDrive && OneDrive.eingerichtet() && OneDrive.verbunden();
    box.innerHTML = l.slice(0, 300).map((d, i) => {
      const felder = Object.entries(d.felder || {}).filter(([k, v]) => v && k !== 'betrag')
        .map(([k, v]) => `${esc(k.replace(/_/g, ' '))}: ${esc(/^\d{4}-\d{2}-\d{2}$/.test(v) ? de(v) : v)}`).join(' · ');
      const ordner = d.datei.split('/').slice(0, -1).join(' › ');
      const abgelaufen = d.frist && d.frist < heute() && !d.erledigt;
      return `<article class="ar-doc${amPc && !d.fehlt ? ' klickbar' : ''}" data-i="${i}"${amPc && !d.fehlt ? ' title="Klicken: Ordner im Explorer öffnen, Brief markiert"' : ''}>
        <div class="ar-kopf">${d.nr ? `<span class="ar-nr">${esc(d.nr)}</span>` : ''}<span>${ampel[d.ampel] || ''}</span>
          <b>${esc(d.absender || '?')}</b><span class="muted">${de(d.datum)}${d.person ? ' · ' + esc(d.person) : ''}</span></div>
        <div class="ar-betreff">${esc(d.betreff || '')}</div>
        ${d.kurz ? `<div class="ar-kurz">${esc(d.kurz)}</div>` : ''}
        <div class="ar-meta">📁 ${esc(ordner)}${d.betrag ? ' · 💶 ' + esc(d.betrag) : ''}${d.frist ? ` · ${abgelaufen ? '⚠️' : '⏰'} ${de(d.frist)}${d.erledigt ? ' ✅' : ''}` : ''}${d.garantie_bis ? ' · 🛡️ ' + de(d.garantie_bis) : ''}${d.steuer ? ' · 🧾' : ''}${d.quelle === 'mail' ? ' · ✉️' : ''}</div>
        ${felder ? `<div class="ar-meta">${felder}</div>` : ''}
        <div class="ar-fuss">${(d.tags || []).map((t) => `<button class="ar-tag" data-tag="${esc(t)}">#${esc(t)}</button>`).join('')}
          ${d.kalender && /^https:\/\/calendar\.google\.com\//.test(d.kalender) ? `<a class="ar-link" href="${esc(d.kalender)}" target="_blank" rel="noopener">📅</a>` : ''}
          ${amPc && !d.fehlt ? `<button class="ar-link" data-pc="zeigen">📂 Ordner zeigen</button><button class="ar-link" data-pc="oeffnen">📄 PDF öffnen</button>`
            : kannOeffnen && !d.fehlt ? `<button class="ar-link" data-oeffnen="${i}">📄 öffnen</button>` : ''}</div>
      </article>`;
    }).join('') || '<p class="muted ar-nichts">Nichts gefunden.</p>';
    box.querySelectorAll('[data-tag]').forEach((b) => b.addEventListener('click', () => { $('ar-suche').value = '#' + b.dataset.tag; zeigen(); }));
    box.querySelectorAll('[data-oeffnen]').forEach((b) => b.addEventListener('click', async () => {
      const d = l[Number(b.dataset.oeffnen)];
      try { window.open(await OneDrive.link(d.datei.split('/')), '_blank', 'noopener'); }
      catch (e) { meldung('Öffnen ging nicht: ' + e.message); }
    }));
    // Am PC: Klick auf den Brief öffnet den Ordner im Explorer (Brief markiert); „PDF öffnen“ öffnet ihn direkt
    if (amPc) box.querySelectorAll('article.klickbar').forEach((a) => a.addEventListener('click', (e) => {
      if (e.target.closest('a, button:not([data-pc])') || getSelection().toString()) return;   // Tags, Kalender, markierter Text
      const knopf = e.target.closest('[data-pc]');
      amPcZeigen(l[Number(a.dataset.i)].datei, knopf && knopf.dataset.pc === 'oeffnen');
    }));
  }

  async function amPcZeigen(datei, aufmachen) {
    try {
      const r = await fetch(aufmachen ? '/ablage/oeffnen' : '/ablage/zeigen', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ datei }),
      });
      const j = await r.json();
      meldung(j.ok ? '' : (j.fehler || 'Ging nicht.'));
    } catch { meldung('Der Wächter antwortet nicht.'); }
  }

  function meldung(t) { const m = $('ar-meldung'); m.textContent = t; m.hidden = !t; }

  async function vonOneDrive() {
    if (!(window.OneDrive && OneDrive.eingerichtet() && OneDrive.verbunden())) return false;
    try { merken(await OneDrive.lesen(['archiv.json'])); meldung(''); return true; }
    catch (e) { meldung('Aus OneDrive laden ging nicht: ' + e.message); return false; }
  }

  // Am PC (App vom Wächter): archiv.json direkt vom Wächter holen – kein „Archiv laden“ nötig
  async function vomPc() {
    if (location.port !== '47812') return false;
    try {
      const r = await fetch('/ablage/archiv', { cache: 'no-store' });
      if (r.status === 404) { problem = 'Der Wächter läuft noch mit einer alten Version – bitte den PC neu starten (oder den Wächter neu starten).'; return false; }
      const j = await r.json();
      if (!j.ok) { problem = j.fehler || ''; return false; }
      problem = ''; merken(j.archiv); meldung(''); return true;
    } catch { problem = 'Der Wächter antwortet nicht – bitte den PC neu starten.'; return false; }
  }

  // Neuesten Stand holen: PC → OneDrive → zuletzt gemerkt
  async function aktualisieren() {
    archiv = archiv || laden();
    if (!(await vomPc())) await vonOneDrive();
    return archiv;
  }

  async function oeffnen(suche) {
    archiv = archiv || laden();
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-archiv'));
    if (typeof suche === 'string') { $('ar-suche').value = suche; aktiv = 'Alle'; }
    zeigen();
    await aktualisieren();
    zeigen();
  }

  // Für das Dashboard: Daten holen und Archiv mit Suchbegriff öffnen
  window.Archiv = {
    aktuell: () => archiv || (archiv = laden()),
    problem: () => problem,
    aktualisieren,
    suchen: (text) => oeffnen(text),
    dateiGewaehlt: (a) => merken(a),
  };

  function init() {
    const chips = $('ar-chips');
    for (const k of Object.keys(FILTER)) {
      const b = document.createElement('button');
      b.className = 'chip'; b.dataset.f = k; b.textContent = k;
      b.addEventListener('click', () => { aktiv = k; zeigen(); });
      chips.append(b);
    }
    $('btn-archiv').addEventListener('click', () => oeffnen());
    $('ar-zurueck').addEventListener('click', () => {
      document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-home'));
    });
    $('ar-suche').addEventListener('input', zeigen);
    $('ar-datei').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try { merken(JSON.parse(await f.text())); meldung(''); zeigen(); }
      catch (err) { meldung(err instanceof SyntaxError ? 'Die Datei ist kein gültiges Archiv.' : err.message); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
