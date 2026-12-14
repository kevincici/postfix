/* POSTFIX – Archiv am Handy: alle abgelegten Dokumente durchsuchen (Absender, Betreff, Nummer, Tags, Felder).
 * Quelle ist die Datei archiv.json, die der Wächter am PC in OneDrive › POSTFIX pflegt.
 * Ohne OneDrive-Verbindung wählt man sie über „Aktualisieren“ (Dateiauswahl → OneDrive → POSTFIX → archiv.json);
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
    '✅ Erledigt': (d) => !!d.erledigt,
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

  // ---------- Suche: ganzer Dokumenttext, egal ob mit Umlauten, Akzenten, Leerzeichen oder kleinem Tippfehler ----------
  const falten = (s) => String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/đ/g, 'd')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/([aou])e/g, '$1');
  const eng = (s) => s.replace(/[^a-z0-9]+/g, '');
  const merk = new WeakMap();
  function suchtext(d) {
    let m = merk.get(d);
    if (!m) {
      const t = falten([d.nr, d.datum, de(d.datum), d.absender, d.betreff, d.person, d.kategorie, d.kurz, d.was_tun, d.betrag,
        (d.tags || []).map((x) => '#' + x).join(' '), Object.values(d.felder || {}).join(' '), d.datei, d.postfach, d.text].join(' '));
      merk.set(d, m = { t, e: eng(t) });
    }
    return m;
  }
  // Kommt das Wort mit höchstens einem vertauschten, fehlenden oder zusätzlichen Zeichen vor?
  function ungefaehr(text, wort) {
    const n = wort.length;
    let vor = Array.from({ length: n + 1 }, (_, i) => i);
    for (let j = 0; j < text.length; j++) {
      const jetzt = [0];
      for (let i = 1; i <= n; i++) jetzt[i] = Math.min(vor[i - 1] + (wort[i - 1] === text[j] ? 0 : 1), vor[i] + 1, jetzt[i - 1] + 1);
      if (jetzt[n] <= 1) return true;
      vor = jetzt;
    }
    return false;
  }
  // 2 = alle Wörter gefunden, 1 = nur mit kleiner Abweichung, 0 = passt nicht
  function passt(d, woerter) {
    const { t, e } = suchtext(d);
    let art = 2;
    for (const w of woerter) {
      const x = eng(w);
      if (t.includes(w) || (x.length > 2 && e.includes(x))) continue;
      if (x.length >= 5 && !/^\d+$/.test(x) && ungefaehr(e, x)) { art = 1; continue; }
      return 0;
    }
    return art;
  }
  // Fundstelle im Dokumenttext zeigen, damit man sieht, warum etwas gefunden wurde
  function fundstelle(d) {
    const w = $('ar-suche').value.split(/\s+/).filter((x) => x.length > 2);
    if (!w.length || !d.text) return '';
    const klein = d.text.toLowerCase();
    let i = -1;
    for (const x of w) { i = klein.indexOf(x.toLowerCase()); if (i < 0 && x.length > 5) i = klein.indexOf(x.slice(0, 4).toLowerCase()); if (i >= 0) break; }
    if (i < 0) return '';
    return `<div class="ar-fund">… ${esc(d.text.slice(Math.max(0, i - 50), i + 90))} …</div>`;
  }

  function zeigen() {
    const box = $('ar-liste');
    const leer = $('ar-leer');
    document.querySelectorAll('#ar-chips .chip').forEach((b) => b.classList.toggle('on', b.dataset.f === aktiv));
    if (!archiv) { box.innerHTML = ''; leer.hidden = false; $('ar-stand').textContent = ''; return; }
    leer.hidden = true;
    const w = $('ar-suche').value.split(/\s+/).map(falten).filter(Boolean);
    const genau = [], aehnlich = [];
    for (const d of archiv.dokumente.filter(FILTER[aktiv])) {
      const art = passt(d, w);
      if (art === 2) genau.push(d); else if (art === 1) aehnlich.push(d);
    }
    let l = genau.concat(aehnlich);
    // Mehrere Wörter, die zusammen genau so im Dokument stehen („gorni kat“): nur diese zeigen
    if (w.length > 1) {
      const zusammen = l.filter((d) => passt(d, [w.join('')]));
      if (zusammen.length) l = zusammen;
    }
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
        <div class="ar-kopf">${d.nr ? `<span class="ar-nr">${esc(d.nr)}</span>` : ''}<span>${d.erledigt ? '✅' : ampel[d.ampel] || ''}</span>
          <b>${esc(d.absender || '?')}</b><span class="muted">${de(d.datum)}${d.person ? ' · ' + esc(d.person) : ''}</span></div>
        <div class="ar-betreff">${esc(d.betreff || '')}</div>
        ${d.kurz ? `<div class="ar-kurz">${esc(d.kurz)}</div>` : ''}${fundstelle(d)}
        <div class="ar-meta">📁 ${esc(ordner)}${d.betrag ? ' · 💶 ' + esc(d.betrag) : ''}${d.frist ? ` · ${abgelaufen ? '⚠️' : '⏰'} ${de(d.frist)}` : ''}${d.erledigt ? ` · ✅ erledigt${d.erledigt_am ? ' am ' + de(d.erledigt_am) : ''}` : ''}${d.garantie_bis ? ' · 🛡️ ' + de(d.garantie_bis) : ''}${d.steuer ? ' · 🧾' : ''}${d.quelle === 'mail' ? ' · ✉️' : ''}</div>
        ${felder ? `<div class="ar-meta">${felder}</div>` : ''}
        <div class="ar-fuss">${(d.tags || []).map((t) => `<button class="ar-tag" data-tag="${esc(t)}">#${esc(t)}</button>`).join('')}${hakenKnopf(d)}
          ${d.kalender && /^https:\/\/calendar\.google\.com\//.test(d.kalender) ? `<a class="ar-link" href="${esc(d.kalender)}" target="_blank" rel="noopener">📅</a>` : ''}
          ${amPc && !d.fehlt ? `<button class="ar-link" data-pc="zeigen">📂 Ordner zeigen</button><button class="ar-link" data-pc="oeffnen">📄 PDF öffnen</button>`
            : kannOeffnen && !d.fehlt ? `<button class="ar-link" data-oeffnen="${i}">📄 öffnen</button>`
            : !d.fehlt && /^https:\/\/onedrive\.live\.com\/\?id=[0-9A-F]{16}!s[0-9a-f]{32}&cid=[0-9A-F]{16}$/.test(d.od || '') ? `<a class="ar-link" href="${esc(d.od)}" target="_blank" rel="noopener">📄 öffnen</a>`
            : !d.fehlt ? `<label class="ar-link" title="Öffnet die Dateiauswahl: OneDrive › POSTFIX › ${esc(d.datei.split('/').join(' › '))}">📄 öffnen<input type="file" accept="application/pdf,image/*,.pdf,.docx" data-waehlen="${i}" hidden></label>` : ''}</div>
      </article>`;
    }).join('') || '<p class="muted ar-nichts">Nichts gefunden.</p>';
    box.querySelectorAll('[data-tag]').forEach((b) => b.addEventListener('click', () => { $('ar-suche').value = '#' + b.dataset.tag; zeigen(); }));
    box.querySelectorAll('[data-oeffnen]').forEach((b) => b.addEventListener('click', async () => {
      const d = l[Number(b.dataset.oeffnen)];
      try { window.open(await OneDrive.link(d.datei.split('/')), '_blank', 'noopener'); }
      catch (e) { meldung('Öffnen ging nicht: ' + e.message); }
    }));
    // Ohne OneDrive-Verbindung (Handy): Dateiauswahl, dort OneDrive › POSTFIX › Ordner › Datei wählen
    box.querySelectorAll('[data-waehlen]').forEach((inp) => {
      const d = l[Number(inp.dataset.waehlen)];
      const name = d.datei.split('/').pop();
      inp.parentElement.addEventListener('click', () => meldung(`📄 In der Auswahl OneDrive › POSTFIX › ${d.datei.split('/').slice(0, -1).join(' › ')} öffnen und „${name}“ wählen.`));
      inp.addEventListener('change', () => {
        const f = inp.files && inp.files[0];
        inp.value = '';
        if (!f) return;
        dateiZeigen(f, f.name === name ? '' : `Hinweis: gewählt wurde „${f.name}“, gesucht war „${name}“.`);
      });
    });
    box.querySelectorAll('[data-haken]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await erledigtSetzen(b.dataset.haken, b.getAttribute('aria-pressed') !== 'true'); meldung(''); zeigen(); }
      catch (e) { b.disabled = false; meldung('⚠️ ' + e.message); }
    }));
    // Am PC: Klick auf den Brief öffnet den Ordner im Explorer (Brief markiert); „PDF öffnen“ öffnet ihn direkt
    if (amPc) box.querySelectorAll('article.klickbar').forEach((a) => a.addEventListener('click', (e) => {
      if (e.target.closest('a, button:not([data-pc])') || getSelection().toString()) return;   // Tags, Kalender, markierter Text
      const knopf = e.target.closest('[data-pc]');
      amPcZeigen(l[Number(a.dataset.i)].datei, knopf && knopf.dataset.pc === 'oeffnen');
    }));
  }

  // ---------- Erledigt ----------
  // Knopf nur, wo es etwas zu tun gibt (🔴, 🟡 oder Frist) oder schon abgehakt ist – und nur am PC, dort liegt archiv.json
  function hakenKnopf(d) {
    if (location.port !== '47812' || !d.datei) return '';
    if (!d.erledigt && d.ampel !== 'rot' && d.ampel !== 'gelb' && !fristVon(d)) return '';
    return `<button type="button" class="erl-knopf" data-haken="${esc(d.datei)}" aria-pressed="${!!d.erledigt}" title="${d.erledigt ? 'Antippen: wieder als offen zeigen' : 'Bezahlt oder erledigt? Abhaken'}">${d.erledigt ? '✓ Erledigt' : 'Erledigt?'}</button>`;
  }
  async function erledigtSetzen(datei, erledigt) {
    let r;
    try { r = await fetch('/ablage/erledigt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ datei, erledigt }) }); }
    catch { throw new Error('Der Wächter antwortet nicht – nicht gespeichert.'); }
    if (r.status === 404) throw new Error('Der Wächter läuft noch mit einer alten Version – bitte den PC neu starten.');
    const j = await r.json();
    if (!j.ok) throw new Error(j.fehler || 'Nicht gespeichert.');
    merken(j.archiv);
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

  // Gewählte Datei anzeigen. Blockt der Browser das neue Fenster, gibt es einen Knopf zum Antippen.
  let letzteUrl = '';
  function dateiZeigen(f, hinweis) {
    if (letzteUrl) URL.revokeObjectURL(letzteUrl);
    letzteUrl = URL.createObjectURL(f);
    const fenster = window.open(letzteUrl, '_blank');
    const m = $('ar-meldung');
    m.textContent = hinweis ? hinweis + ' ' : '';
    if (!fenster) {
      const a = document.createElement('a');
      a.href = letzteUrl; a.target = '_blank'; a.className = 'ar-link'; a.textContent = `📄 ${f.name} anzeigen`;
      m.appendChild(a);
    }
    m.hidden = !m.textContent && !m.firstChild;
  }

  async function vonOneDrive() {
    if (!(window.OneDrive && OneDrive.eingerichtet() && OneDrive.verbunden())) return false;
    try { merken(await OneDrive.lesen(['archiv.json'])); meldung(''); return true; }
    catch (e) { meldung('Aus OneDrive laden ging nicht: ' + e.message); return false; }
  }

  // Am PC (App vom Wächter): archiv.json direkt vom Wächter holen – keine Dateiauswahl nötig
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

  // ---------- Knopf „Aktualisieren“ (Archiv und Dashboard) ----------
  // Am PC bzw. mit OneDrive-Verbindung: direkt holen. Sonst Dateiauswahl: archiv.json und – wenn gewünscht – konto.json
  const direkt = () => location.port === '47812' || !!(window.OneDrive && OneDrive.eingerichtet() && OneDrive.verbunden());
  async function dateienLaden(dateien) {
    const gut = [];
    for (const f of dateien) {
      let j;
      try { j = JSON.parse(await f.text()); } catch { throw new Error(`„${f.name}“ ist keine POSTFIX-Datei. Bitte archiv.json (oder konto.json) wählen.`); }
      if (j && Array.isArray(j.dokumente)) { merken(j); gut.push(`${j.dokumente.length} Dokumente`); }
      else if (j && j.konten && Array.isArray(j.buchungen) && window.Konto) { await Konto.speichern(j); gut.push(`${j.buchungen.length} Buchungen`); }
      else throw new Error(`„${f.name}“ ist keine POSTFIX-Datei. Bitte archiv.json (oder konto.json) wählen.`);
    }
    return '✓ Aktualisiert: ' + gut.join(' und ');
  }
  // input = verstecktes Dateifeld im Knopf; fertig(text, fehler) zeigt das Ergebnis an
  function knopfAktualisieren(input, fertig) {
    input.parentElement.addEventListener('click', async (e) => {
      if (!direkt()) return;                      // Dateiauswahl öffnet sich von selbst
      e.preventDefault();
      const knopf = input.parentElement;
      if (knopf.classList.contains('laedt')) return;
      knopf.classList.add('laedt');
      try {
        const ok = (await vomPc()) || (await vonOneDrive());
        if (window.Konto) await Konto.aktualisieren();
        fertig(ok ? '✓ Aktualisiert' : problem || 'Aktualisieren ging nicht.', !ok);
      } finally { knopf.classList.remove('laedt'); }
    });
    input.addEventListener('change', async () => {
      const l = [...(input.files || [])];
      if (!l.length) return;
      try { fertig(await dateienLaden(l), false); } catch (err) { fertig(err.message, true); }
      input.value = '';
    });
  }

  async function oeffnen(suche, wieder) {
    archiv = archiv || laden();
    Weg.zu('screen-archiv', wieder);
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
    suchen: (text, wieder) => oeffnen(text, wieder),   // wieder: läuft beim Zurückkommen (z. B. Detail-Fenster)
    knopfAktualisieren, direkt,
    hakenKnopf, erledigtSetzen,
    pc: (datei, aufmachen) => amPcZeigen(datei, aufmachen),
  };

  function init() {
    const chips = $('ar-chips');
    for (const k of Object.keys(FILTER)) {
      const b = document.createElement('button');
      b.className = 'chip'; b.dataset.f = k; b.textContent = k;
      b.addEventListener('click', () => { aktiv = k; zeigen(); });
      chips.append(b);
    }
    $('btn-archiv').addEventListener('click', () => { oeffnen(); if (matchMedia('(pointer: fine)').matches) $('ar-suche').focus(); });
    $('ar-zurueck').addEventListener('click', Weg.zurueck);
    $('ar-suche').addEventListener('input', zeigen);
    knopfAktualisieren($('ar-datei'), (text, fehler) => { zeigen(); meldung(fehler ? '⚠️ ' + text : text); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
