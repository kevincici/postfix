/* POSTFIX – Bereich „Kontoauszüge“: CSV aus dem Online-Banking einlesen, Konten verwalten, eingelesene Auszüge,
 * wartende Dateien aus OneDrive › POSTFIX › Kontoauszüge zuordnen und den Abgleich Briefe ↔ Konto zeigen.
 * Am PC (App vom Wächter) legt der Wächter jede CSV im Ordner Kontoauszüge ab und trägt sie ins Archiv ein;
 * am Handy bleibt ein Import nur auf diesem Gerät. Das Dashboard rechnet die Buchungen automatisch mit ein. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
  const eur = (n) => EUR.format(n || 0);
  const de = (i) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(i || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
  const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  const monKurz = (m) => (m ? MON[Number(m.slice(5, 7)) - 1] + ' ' + m.slice(0, 4) : '');

  // entwurf: { imp (lokal gelesen) | info (wartende Datei am PC), buf, wartend }
  let entwurf = null;
  let personen = [];

  // Auswahlliste „Wem gehört das Konto?“ – bekannte Personen, Familie, oder „Andere Person …“ mit Textfeld
  function personAuswahl(wert) {
    const sel = $('db-imp-person-wahl'), feld = $('db-imp-person');
    const liste = personen.slice();
    if (wert && wert !== 'Familie' && !liste.includes(wert)) liste.push(wert);
    sel.innerHTML = '<option value="">Bitte wählen …</option>' +
      liste.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('') +
      '<option value="Familie">Familie (gemeinsames Konto)</option><option value="__andere">Andere Person …</option>';
    sel.value = wert || '';
    feld.value = wert || '';
    feld.hidden = true;
  }

  function meldung(t, gut) { const m = $('db-konto-meldung'); m.textContent = t || ''; m.hidden = !t; m.classList.toggle('gut', !!gut); }

  function zeigen() {
    const konto = Konto.aktuell();
    const archiv = window.Archiv && Archiv.aktuell();
    const konten = Object.entries((konto && konto.konten) || {});
    const amPc = Konto.amPc();
    erinnern();

    $('ka-ordner').innerHTML = amPc
      ? 'Oder die Datei in <b>OneDrive › POSTFIX › Kontoauszüge</b> legen – der PC liest sie von selbst ein und legt sie dort ordentlich ab.'
      : 'Am Handy bleibt der Import nur auf diesem Gerät. Am besten am PC einlesen oder die Datei in <b>OneDrive › POSTFIX › Kontoauszüge</b> legen.';

    // Konten
    $('db-konten').innerHTML = konten.map(([id, k]) => {
      const n = konto.buchungen.filter((b) => b.konto === id).length;
      const m = k.monate || [];
      return `<div class="db-reihe db-konto-zeile"><span class="db-r-name"><b>🏦 ${esc(k.bank || '')} ${esc(k.name || 'Konto')} …${esc(id)}</b>
        <span class="muted">${esc(k.person || '')} · ${monKurz(m[0])} – ${monKurz(m[m.length - 1])} · ${n} Buchungen · zuletzt eingelesen ${de(k.importiert)}</span></span>
        <button class="link-btn small" data-weg="${esc(id)}">Entfernen</button></div>`;
    }).join('') || '<p class="muted db-nix">Noch kein Konto eingelesen.</p>';
    $('db-konten').querySelectorAll('[data-weg]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(`Alle Buchungen von Konto …${b.dataset.weg} aus dem Dashboard entfernen?\nDie CSV-Dateien im Ordner Kontoauszüge bleiben liegen, deine Bank ist nicht betroffen.`)) return;
      try { await Konto.kontoEntfernen(b.dataset.weg); zeigen(); } catch (e) { meldung(e.message); }
    }));

    // Personen für die Auswahl: aus Briefen und Konten
    const namen = new Set();
    ((archiv && archiv.dokumente) || []).forEach((d) => d.person && d.person !== 'Familie' && namen.add(d.person));
    konten.forEach(([, k]) => k.person && k.person !== 'Familie' && namen.add(k.person));
    personen = [...namen].sort((a, b) => a.localeCompare(b, 'de'));
    if (!entwurf) personAuswahl('');

    // Wartende Dateien (nur am PC)
    const w = Konto.wartend();
    $('ka-wartend-box').hidden = !w.length;
    $('ka-wartend').innerHTML = w.map((x, i) => `<div class="db-reihe db-konto-zeile"><span class="db-r-name"><b>📄 ${esc(x.datei)}</b>
      <span class="muted">${x.fehler ? '⚠️ ' + esc(x.fehler) : `${x.anzahl} Buchungen · ${de(x.von)} – ${de(x.bis)}${x.konto4 ? ' · Konto …' + esc(x.konto4) : ''}`}</span></span>
      ${x.fehler ? '' : `<button class="btn-klein" data-zuordnen="${i}">Zuordnen</button>`}</div>`).join('');
    $('ka-wartend').querySelectorAll('[data-zuordnen]').forEach((b) => b.addEventListener('click', () => vorschau({ info: w[Number(b.dataset.zuordnen)] })));

    // Eingelesene Auszüge (aus dem Archiv)
    const auszuege = ((archiv && archiv.dokumente) || []).filter((d) => d.quelle === 'konto' || d.kategorie === 'Kontoauszüge')
      .sort((a, b) => String(b.felder && b.felder.bis || b.datum).localeCompare(String(a.felder && a.felder.bis || a.datum)));
    $('ka-liste').innerHTML = auszuege.map((d, i) => {
      const f = d.felder || {};
      return `<button class="db-reihe" data-i="${i}"${amPc && !d.fehlt ? '' : ' disabled'}><span class="db-r-name"><b>${esc(d.absender || '')} ${esc(f.konto || '')} · ${esc(d.person || '')}</b>
        <span class="muted">${esc(f.zeitraum || '')} · ${esc(f.buchungen || '?')} Buchungen · eingelesen ${de(d.abgelegt)}${amPc && !d.fehlt ? ' · 📂 Ordner zeigen' : ''}</span></span>
        <span class="db-r-wert"><span class="db-plus">+ ${esc(f.eingaenge || '')}</span><span>− ${esc(f.ausgaenge || '')}</span></span></button>`;
    }).join('') || `<p class="muted db-nix">${konten.length ? 'Die Auszüge erscheinen hier, sobald sie am PC eingelesen wurden.' : 'Noch keine Kontoauszüge eingelesen.'}</p>`;
    $('ka-liste').querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
      fetch('/ablage/zeigen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ datei: auszuege[Number(b.dataset.i)].datei }) }).catch(() => {});
    }));

    // Abgleich Briefe ↔ Konto
    const daten = window.Dashboard && konto && konto.buchungen && konto.buchungen.length ? Dashboard.aufbereiten(archiv, konto) : null;
    const ab = daten && daten.abgleich;
    $('db-abgleich-box').hidden = !ab;
    if (ab) {
      $('db-abgleich').innerHTML = `<p class="db-abg-zahl">✓ <b>${ab.gefunden.length}</b> Brief${ab.gefunden.length === 1 ? '' : 'e'} im Konto gefunden · ${ab.fehlt.length ? `⚠️ <b>${ab.fehlt.length}</b> nicht gefunden` : 'alle gefunden'}${daten.umbuchungen ? ` · ${daten.umbuchungen} Umbuchungen zwischen euren Konten nicht gezählt` : ''}</p>
        <p class="muted db-unter">In Monaten mit Kontoauszug zählt das Dashboard nur das Konto – Briefe sind dann Belege und werden nicht doppelt gezählt.</p>` +
        ab.fehlt.map(({ d, g }) => `<button class="db-reihe" data-suche="${esc(d.nr || d.absender || '')}"><span class="db-r-name"><b>${esc(d.absender || '?')}</b><span class="muted">${esc(d.betreff || '')} · ${de(d.datum)}${d.person ? ' · ' + esc(d.person) : ''} – noch nicht gebucht oder anderes Konto?</span></span><span class="db-r-wert">${g.richtung === 'einnahme' ? '+' : '−'} ${eur(g.betrag)}</span></button>`).join('');
      $('db-abgleich').querySelectorAll('[data-suche]').forEach((b) => b.addEventListener('click', () => Archiv.suchen(b.dataset.suche)));
    }
  }

  // ---------- Import: Datei lesen → prüfen/zuordnen → einlesen ----------
  async function dateiGewaehlt(f) {
    meldung('');
    try {
      const buf = await f.arrayBuffer();
      vorschau({ imp: Konto.lesen(buf), buf, name: f.name });
    } catch (e) { entwurf = null; $('db-import').hidden = true; meldung(e.message); }
  }

  function vorschau(e) {
    entwurf = e;
    const imp = e.imp;
    const info = e.info || {
      datei: e.name, konto4: imp.konto4, von: imp.von, bis: imp.bis, anzahl: imp.buchungen.length,
      ein: imp.buchungen.filter((b) => b.betrag > 0).reduce((s, b) => s + b.betrag, 0),
      aus: imp.buchungen.filter((b) => b.betrag < 0).reduce((s, b) => s - b.betrag, 0),
      neueste: imp.buchungen.slice(-6).reverse(),
    };
    $('db-imp-info').innerHTML = `<b>${esc(info.datei)}</b><br>${info.anzahl} Buchung${info.anzahl === 1 ? '' : 'en'} vom ${de(info.von)} bis ${de(info.bis)} · <span class="db-plus">+ ${eur(info.ein)}</span> · − ${eur(info.aus)}`;
    const alt = info.konto4 && Konto.aktuell() && Konto.aktuell().konten[info.konto4];
    $('db-imp-konto').value = info.konto4 || '';
    $('db-imp-konto-hinweis').hidden = !!info.konto4;
    $('db-imp-bank').value = alt ? alt.bank || 'Commerzbank' : 'Commerzbank';
    $('db-imp-name').value = alt ? alt.name : 'Girokonto';
    personAuswahl(alt ? alt.person : '');
    $('db-imp-vorschau').innerHTML = '<tr><th>Datum</th><th>Buchung</th><th>Betrag</th></tr>' + (info.neueste || [])
      .map((b) => `<tr><td>${de(b.datum)}</td><td>${esc(String(b.text).slice(0, 60))}</td><td>${b.betrag >= 0 ? '+' : '−'} ${eur(Math.abs(b.betrag))}</td></tr>`).join('');
    $('db-import').hidden = false;
    $('db-import').scrollIntoView({ behavior: 'smooth', block: 'start' });
    (alt ? $('db-imp-ok') : $('db-imp-person-wahl')).focus();
  }

  async function einlesen() {
    if (!entwurf) return;
    const meta = { konto4: $('db-imp-konto').value.trim(), person: $('db-imp-person').value.trim(),
      name: $('db-imp-name').value.trim() || 'Girokonto', bank: $('db-imp-bank').value.trim() || 'Commerzbank' };
    if (!/^\d{4}$/.test(meta.konto4)) { meldung('Bitte die letzten 4 Ziffern der IBAN eintragen (so werden die Konten unterschieden).'); return; }
    if (!meta.person) { meldung('Bitte eintragen, wem das Konto gehört.'); return; }
    $('db-imp-ok').disabled = true;
    try {
      let text;
      if (Konto.amPc()) {
        const r = await Konto.amPcImportieren(entwurf.buf || null, entwurf.info ? { ...meta, wartend: entwurf.info.datei } : meta);
        text = `✓ ${r.anzahl} Buchungen eingelesen und abgelegt in POSTFIX › ${r.datei.split('/').slice(0, -1).join(' › ')}.`;
        await Promise.all([Konto.aktualisieren(), window.Archiv && Archiv.aktualisieren()]);
      } else {
        await Konto.speichern(Konto.einspielen(Konto.aktuell(), entwurf.imp, meta.konto4, meta.person, meta.name, meta.bank));
        text = `✓ ${entwurf.imp.buchungen.length} Buchungen eingelesen (nur auf diesem Gerät).`;
      }
      entwurf = null; $('db-import').hidden = true;
      meldung(text, true);
      zeigen();
    } catch (e) { meldung(e.message); }
    finally { $('db-imp-ok').disabled = false; }
  }

  async function oeffnen() {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-konto'));
    zeigen();
    await Promise.all([Konto.aktualisieren(), window.Archiv && Archiv.aktualisieren()]);
    zeigen();
  }

  function init() {
    $('btn-konto').addEventListener('click', oeffnen);
    ['home-erinnerung', 'db-erinnerung'].forEach((id) => $(id) && $(id).addEventListener('click', oeffnen));
    Konto.aktualisieren().then(erinnern).catch(() => {});
    $('ka-zurueck').addEventListener('click', () => {
      document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-home'));
    });
    $('db-csv').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f) dateiGewaehlt(f);
    });
    // Datei hineinziehen (PC)
    const zone = $('ka-ablage');
    ['dragenter', 'dragover'].forEach((t) => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add('ziehen'); }));
    ['dragleave', 'drop'].forEach((t) => zone.addEventListener(t, () => zone.classList.remove('ziehen')));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) dateiGewaehlt(f);
    });
    $('db-imp-person-wahl').addEventListener('change', (e) => {
      const andere = e.target.value === '__andere', feld = $('db-imp-person');
      feld.hidden = !andere;
      feld.value = andere ? '' : e.target.value;
      if (andere) feld.focus();
    });
    $('db-imp-ok').addEventListener('click', einlesen);
    $('db-imp-abbruch').addEventListener('click', () => { entwurf = null; $('db-import').hidden = true; meldung(''); });
  }

  // ---------- Erinnerung: ab dem 3. jedes Monats, solange ein Konto diesen Monat noch nicht eingelesen wurde ----------
  const MONATSNAME = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const deDatum = (i) => i ? i.slice(8, 10) + '.' + i.slice(5, 7) + '.' + i.slice(0, 4) : '';
  function faellig(jetzt = new Date()) {
    const k = Konto.aktuell();
    const konten = Object.entries((k && k.konten) || {});
    const erster = iso(new Date(jetzt.getFullYear(), jetzt.getMonth(), 1));
    const vormonat = MONATSNAME[(jetzt.getMonth() + 11) % 12];
    const offen = jetzt.getDate() >= 3 ? konten.filter(([, x]) => (x.importiert || '') < erster) : [];
    const letzte = (id) => ((k.buchungen || []).filter((b) => b.konto === id).map((b) => b.datum).sort().pop() || '');
    const naechster = iso(new Date(jetzt.getFullYear(), jetzt.getMonth() + (jetzt.getDate() >= 4 || !offen.length ? 1 : 0), 4));
    return { offen: offen.map(([id, x]) => ({ id, name: x.name, person: x.person, bank: x.bank, bis: letzte(id) })), vormonat, naechster, konten: konten.length };
  }
  function erinnern() {
    if (!window.Konto) return;
    const f = faellig();
    const text = f.offen.length
      ? `🏦 <b>Kontoauszug fällig:</b> ${f.offen.map((o) => `${esc(o.bank || '')} ${esc(o.name || '')} ${esc(o.person || '')} (bis ${deDatum(o.bis)})`).join(', ')} – bitte den <b>${f.vormonat}</b> exportieren und einlesen.`
      : '';
    ['home-erinnerung', 'db-erinnerung', 'ka-erinnerung'].forEach((id) => {
      const el = $(id); if (!el) return;
      el.innerHTML = text + (text ? ' <span class="er-los">Jetzt einlesen ›</span>' : '');
      el.hidden = !text;
    });
    const ka = $('ka-naechster');
    if (ka) ka.textContent = f.konten ? (f.offen.length ? '' : `✓ Alles eingelesen. Nächster Kontoauszug: ${deDatum(f.naechster)} (Vormonat exportieren). Erinnerung steht auch im Google Kalender.`) : '';
    $('btn-konto').classList.toggle('punkt', !!f.offen.length);
  }

  window.Kontoauszuege = { oeffnen, zeigen, erinnern, faellig };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
