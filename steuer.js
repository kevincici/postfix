/* POSTFIX – Steuer: erkennt automatisch, was man beim Finanzamt absetzen kann (Spenden, Handwerker, Kita, Krankheit,
 * Arbeitsmittel …) – aus Briefen/Mails (Archiv) UND aus Kontobuchungen. Sichere Funde (vom Sortierer als steuerrelevant
 * markiert) zählen sofort, Vermutungen aus Stichwörtern stehen unter „Zu prüfen“ – ein Tipp bestätigt oder verwirft.
 * Gerechnet wird nur auf diesem Gerät. Die Entscheidungen stehen im Plan (konto.json › plan.steuer).
 * Alle Sätze und Grenzen sind eine grobe Hilfe, keine Steuerberatung (Stand 2026, ohne Gewähr). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
  const EUR0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const eur = (n) => EUR.format(n || 0);
  const de = (i) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(i || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
  const heute = () => new Date().toISOString().slice(0, 10);
  const tageBis = (iso) => Math.round((new Date(iso) - new Date(heute())) / 864e5);

  // ---------- Bereiche: Name, Stichwörter, Regel ----------
  // grenze = Höchstbetrag der Ausgaben, der berücksichtigt wird. Ersparnis wird nur gerechnet, wo die Regel klar ist.
  const BER = {
    spende: { name: 'Spenden', icon: '💝', hinweis: 'Bis 300 € genügt der Kontoauszug, darüber die Spendenquittung aufheben. Wirkt als Sonderausgabe.',
      re: /spende|zuwendungsbest[aä]tigung|unicef|rotes kreuz|\bdrk\b|caritas|diakonie|misereor|brot f[üu]r die welt|[äa]rzte ohne grenzen|greenpeace|\bwwf\b|amnesty|betterplace|aktion mensch|sos[- ]kinderdorf|welthungerhilfe|\bnabu\b/ },
    kinder: { name: 'Kinderbetreuung', icon: '🧒', hinweis: '⅔ der Kosten (ohne Essen), höchstens 4.000 € je Kind unter 14 Jahren, als Sonderausgabe. Nur per Überweisung bezahlt.',
      re: /\bkita\b|kindergarten|kinderkrippe|\bkrippe\b|\bhort\b|tagesmutter|tagespflege|kinderbetreuung|nachmittagsbetreuung|ganztagsbetreuung|schulhort|kinderhaus|kinderladen|babysitter|au[- ]pair/ },
    rente: { name: 'Riester & Rürup', icon: '🏦', hinweis: 'Beiträge zur Altersvorsorge – die Bescheinigung des Anbieters kommt meist elektronisch ans Finanzamt.',
      re: /riester|r[üu]rup|basisrente|altersvorsorgevertrag|betriebliche altersvorsorge|zulagenantrag|pensionskasse|direktversicherung/ },
    kirche: { name: 'Kirchensteuer', icon: '⛪', hinweis: 'Gezahlte Kirchensteuer ist voll absetzbar (steht auch auf der Lohnsteuerbescheinigung).',
      re: /kirchensteuer|kirchgeld|kirchenbeitrag|erzbisch[öo]fliches|ordinariat/ },
    beratung: { name: 'Steuerberatung & Software', icon: '📑', hinweis: 'Kosten für Steuerberater, Lohnsteuerhilfeverein oder Steuer-Software – zum Teil als Werbungskosten absetzbar.',
      re: /steuerberat|lohnsteuerhilfe|\bvlh\b|wiso steuer|smartsteuer|taxfix|steuersoftware|buhl/ },
    werbung: { name: 'Beruf & Arbeitsmittel', icon: '💼', pauschale: 1230, hinweis: 'Werbungskosten: Der Pauschbetrag von 1.230 € ist automatisch schon drin – erst was darüber liegt, spart Steuer. Fahrten zur Arbeit und Homeoffice-Tage kommen dazu.',
      re: /gewerkschaft|\bver\.?di\b|ig metall|\bgew\b|fachliteratur|fachbuch|fortbildung|weiterbildung|seminar|lehrgang|arbeitsmittel|b[üu]romaterial|bewerbung|berufskleidung|arbeitskleidung|schutzkleidung|homeoffice|arbeitszimmer|dienstreise|bahncard|jobticket|berufsverband|fachzeitschrift|zertifizierung|udemy|coursera/ },
    vorsorge: { name: 'Versicherungen & Vorsorge', icon: '🛡️', hinweis: 'Kranken-, Pflege-, Haftpflicht-, Unfall- und andere Beiträge. Krankenkasse und Arbeitgeber melden das meist schon elektronisch.',
      re: /haftpflicht|unfallversicherung|berufsunf[äa]hig|risikolebens|krankenversicherung|pflegeversicherung|beitragsbescheinigung|krankenkasse|rechtsschutz|barmer|\baok\b|techniker krankenkasse|\bdak\b|\bikk\b|\bhek\b/ },
    handwerker: { name: 'Handwerkerleistungen', icon: '🛠️', grenze: 6000, satz: 0.2, hinweis: 'Nur der Arbeitskostenanteil (inkl. Anfahrt), nicht das Material – per Überweisung bezahlt. 20 % davon kommen direkt von der Steuer ab, höchstens 1.200 € im Jahr.',
      re: /handwerker|arbeitskosten|malerarbeit|maler(?:betrieb|meister)|sanit[äa]r|elektriker|elektro(?:installation|meister)|installateur|heizungs?(?:wartung|bauer|reparatur)|schornsteinfeger|dachdecker|schreiner|tischler|fliesenleger|renovier|montage|reparatur|wartung|kundendienst|klempner|zimmerer/ },
    haushalt: { name: 'Haushaltsnahe Dienste', icon: '🧹', grenze: 20000, satz: 0.2, hinweis: 'Putzhilfe, Hausmeister, Winterdienst, Gartenpflege, Betriebskosten-Anteile: 20 % kommen direkt von der Steuer ab, höchstens 4.000 € im Jahr. Nur per Überweisung.',
      re: /haushaltshilfe|putzhilfe|reinigungskraft|reinigungsdienst|geb[äa]udereinigung|hausmeister|winterdienst|treppenhaus|gartenpflege|pflegedienst|nebenkostenabrechnung|betriebskostenabrechnung/ },
    krank: { name: 'Krankheitskosten', icon: '🩺', hinweis: 'Außergewöhnliche Belastung: zählt erst oberhalb der „zumutbaren Belastung“ (je nach Einkommen 1–7 %) – lohnt meist nur bei hohen Kosten (Zahnersatz, Brille, Zuzahlungen).',
      re: /zahnarzt|arztrechnung|arztpraxis|arzt|ärzt|apotheke|klinik|krankenhaus|optiker|brille|physiotherap|heilpraktiker|zuzahlung|krankengymnastik|kieferorthop|osteopath|augenarzt|orthop[äa]d/ },
    sonstig: { name: 'Sonstiges (steuerrelevant)', icon: '🧾', hinweis: 'Vom Sortierer als steuerrelevant markiert, aber keinem Bereich zugeordnet.', re: null },
  };
  // Reihenfolge der Stichwortprüfung (Spezielles vor Allgemeinem)
  const PRUEF = ['spende', 'kinder', 'rente', 'kirche', 'beratung', 'werbung', 'vorsorge', 'handwerker', 'haushalt', 'krank'];
  const REIHE = ['spende', 'handwerker', 'haushalt', 'kinder', 'krank', 'werbung', 'vorsorge', 'rente', 'kirche', 'beratung', 'sonstig'];
  const UNTERLAGE = /lohnsteuerbescheinigung|steuerbescheid|rentenbezugsmitteilung|jahressteuerbescheinigung|steuerbescheinigung|einkommensteuer|entgeltbescheinigung|vorauszahlungsbescheid/;
  const bereichVon = (text) => PRUEF.find((k) => BER[k].re.test(text)) || null;

  function zahl(x) {
    if (typeof x === 'number') return Number.isFinite(x) ? Math.abs(x) : null;
    const t = String(x ?? '').replace(/[^\d,.-]/g, '');
    if (!t) return null;
    const n = Number(/,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''));
    return Number.isFinite(n) ? Math.abs(n) : null;
  }

  // Einstellungen und Entscheidungen aus dem Plan
  function einst(plan) {
    const s = (plan && plan.steuer) || {};
    return { satz: Number(s.satz) || 30, kinder: Math.max(1, Number(s.kinder) || 1), ja: s.ja || {}, aus: s.aus || {}, art: s.art || {}, eigene: s.eigene || [], nein: s.nein || {} };
  }
  const feld = (p) => { p.steuer = p.steuer || {}; const s = p.steuer; s.ja = s.ja || {}; s.aus = s.aus || {}; s.art = s.art || {}; s.eigene = s.eigene || []; s.nein = s.nein || {}; return s; };

  // ---------- Briefe und Mails ----------
  function docArt(d) {
    const kat = d.kategorie || String(d.datei || '').split('/')[0];
    if (/^(Werbung|Unklar|_Duplikate|Kontoauszüge)$/i.test(kat) || d.quelle === 'konto') return null;
    const text = [d.absender, d.betreff, (d.tags || []).join(' '), d.kurz, d.felder && d.felder.produkt, d.felder && d.felder.haendler].join(' ').toLowerCase();
    if (d.steuer_art === 'unterlage' || UNTERLAGE.test(text)) return { art: 'unterlage', sicher: true, text };
    if (d.steuer_art && BER[d.steuer_art]) return { art: d.steuer_art, sicher: true, text };
    const k = bereichVon(text);
    if (k) return { art: k, sicher: !!d.steuer, text };
    if (d.steuer) return { art: 'sonstig', sicher: true, text };
    if (kat === 'Gesundheit & Rezepte') return { art: 'krank', sicher: false, text };
    return null;
  }
  function jahrVon(d, fallback) {
    const j = /(20\d{2})/.exec(String(d.steuer_jahr || (d.felder && d.felder.steuerjahr) || ''));
    return j ? Number(j[1]) : Number(String(d.datum || fallback || '').slice(0, 4)) || null;
  }

  // Alles, was steuerlich eine Rolle spielt, zu „Einheiten“ bündeln (ein Brief = eine Einheit, Buchungen je Empfänger zusammen)
  function bauen(liste) {
    const einheiten = new Map(), unterlagen = [], alleDocs = [];
    const neu = (key, o) => { const e = einheiten.get(key); if (e) { e.n += o.n; e.summe += o.summe; e.items.push(...o.items); if (o.datum > e.datum) e.datum = o.datum; return e; } einheiten.set(key, o); return o; };
    for (const p of liste) {
      if (p.quelle === 'brief') {
        const d = p.d, a = docArt(d);
        if (!a) continue;
        const jahr = jahrVon(d, p.g && p.g.monat);
        alleDocs.push({ d, a, jahr });
        if (a.art === 'unterlage') { unterlagen.push({ d, jahr }); continue; }
        let betrag = zahl(d.steuer_betrag);
        let genau = betrag !== null;
        if (betrag === null && p.g && p.g.richtung === 'ausgabe' && typeof p.g.betrag === 'number') betrag = p.g.betrag;
        if (p.g && p.g.richtung === 'einnahme') continue;               // Erstattungen sind keine absetzbaren Kosten
        if (!a.sicher && !(betrag > 0)) continue;                         // Vermutung ohne Betrag: kein Kostenbeleg
        neu('b:' + (d.nr || d.datei), { key: 'b:' + (d.nr || d.datei), bereich: a.art, titel: d.absender || '?', sub: d.betreff || d.kurz || '', summe: betrag || 0,
          n: 1, items: [p], quelle: d.quelle === 'mail' ? 'mail' : 'brief', sicher: a.sicher, jahr, datum: d.datum || '', ohneBetrag: betrag === null, grob: !genau && ['handwerker', 'haushalt'].includes(a.art) && betrag !== null, suche: d.nr || d.absender || '' });
      } else if (p.quelle === 'konto') {
        if (p.b.betrag >= 0 || (p.g && p.g.umbuchung)) continue;
        if (p.beleg && docArt(p.beleg)) continue;                          // der zugeordnete Brief zählt schon
        const text = [p.b.text, p.b.umsatzart, p.b.kategorie].join(' ').toLowerCase();
        const k = bereichVon(text);
        if (!k) continue;
        const name = String(p.d.absender || p.b.text || '?');
        const schl = name.toLowerCase().replace(/[^a-zäöüß ]/g, ' ').split(/\s+/).filter((w) => w.length >= 4).slice(0, 2).join(' ') || name.toLowerCase().slice(0, 20);
        const key = 'k:' + k + '|' + schl;
        neu(key, { key, bereich: k, titel: name, sub: '', summe: Math.abs(p.b.betrag), n: 1, items: [p], quelle: 'konto', sicher: false, jahr: Number(p.b.datum.slice(0, 4)), datum: p.b.datum, suche: '' });
      }
    }
    return { einheiten: [...einheiten.values()], unterlagen, alleDocs };
  }

  // ---------- Rechnen ----------
  function ersparnis(k, summe, S) {
    const b = BER[k];
    if (k === 'handwerker' || k === 'haushalt') return Math.min(summe, b.grenze) * b.satz;
    if (k === 'spende') return summe * S.satz / 100;
    if (k === 'kinder') return Math.min(summe * 2 / 3, 4000 * S.kinder) * S.satz / 100;
    if (k === 'werbung') return Math.max(0, summe - b.pauschale) * S.satz / 100;
    return null;
  }

  let L = null;            // letzter Stand (für die Bedienung)
  const offen = new Set(); // aufgeklappte Bereiche merken
  let abgelehntOffen = false;

  function zeigen(o) {
    const box = $('db-steuer');
    if (!box) return;
    const S = einst(o.plan);
    const gebaut = bauen(o.liste);
    // eigene Posten
    const eigene = S.eigene.map((e, i) => ({ key: 'e:' + i, i, bereich: BER[e.bereich] ? e.bereich : 'sonstig', titel: e.name, sub: 'selbst eingetragen', summe: Number(e.betrag) || 0, n: 1, items: [], quelle: 'eigen', sicher: true, jahr: Number(e.jahr) || null, datum: (e.jahr || '') + '', suche: '' }));
    let alle = gebaut.einheiten.concat(eigene);

    const jahre = [...new Set(alle.map((e) => e.jahr).concat(gebaut.unterlagen.map((u) => u.jahr)).filter(Boolean))].sort();
    const s = typeof o.jahr === 'number' ? o.jahr : (jahre[jahre.length - 1] || new Date().getFullYear());
    alle = alle.filter((e) => typeof o.jahr !== 'number' || e.jahr === o.jahr);
    alle.forEach((e) => { e.bereich = S.art[e.key] && BER[S.art[e.key]] ? S.art[e.key] : e.bereich; });
    const zaehlt = (e) => !S.aus[e.key] && (e.sicher || S.ja[e.key]);
    const mit = alle.filter(zaehlt), pruefen = alle.filter((e) => !S.aus[e.key] && !zaehlt(e)), abgelehnt = alle.filter((e) => S.aus[e.key]);
    L = { o, S, alle, s };

    // je Bereich
    const proBer = REIHE.map((k) => {
      const l = mit.filter((e) => e.bereich === k);
      const summe = l.reduce((x, e) => x + e.summe, 0);
      return { k, l, summe, n: l.reduce((x, e) => x + e.n, 0), spar: ersparnis(k, summe, S) };
    }).filter((b) => b.l.length);
    const summeAll = proBer.reduce((x, b) => x + b.summe, 0);
    const sparAll = proBer.reduce((x, b) => x + (b.spar || 0), 0);
    const belege = mit.reduce((x, e) => x + e.n, 0);
    const pruefSumme = pruefen.reduce((x, e) => x + e.summe, 0);

    // Fristen für das Steuerjahr s
    const fristen = [
      { t: 'Pflichtabgabe (z. B. Steuerklasse III/V, Nebeneinkünfte)', d: `${s + 1}-07-31` },
      { t: 'Mit Steuerberater / Lohnsteuerhilfeverein', d: `${s + 2}-02-${(s + 2) % 4 === 0 ? 29 : 28}` },
      { t: 'Freiwillige Abgabe (Antrag auf Erstattung)', d: `${s + 4}-12-31` },
    ];
    const jahrLaeuft = s >= new Date().getFullYear();
    const naechste = fristen.find((f) => tageBis(f.d) >= 0) || fristen[2];

    const kachel = (titel, wert, unter, extra) => `<div class="db-kachel${extra || ''}"><div class="db-k-titel">${titel}</div><div class="db-k-wert">${wert}</div>${unter ? `<div class="db-k-unter">${unter}</div>` : ''}</div>`;
    const zeitraum = typeof o.jahr === 'number' ? 'Steuerjahr ' + o.jahr : 'alle Jahre';
    $('st-kacheln').innerHTML =
      kachel('Absetzbar erkannt', eur(summeAll), `${belege} Beleg${belege === 1 ? '' : 'e'} · ${zeitraum}`) +
      kachel('Mögliche Ersparnis', '≈ ' + EUR0.format(sparAll), 'grobe Schätzung', '') +
      (pruefen.length ? `<button type="button" class="db-kachel db-klick" data-st-sprung="st-pruefen"><div class="db-k-titel">Zu prüfen</div><div class="db-k-wert">${pruefen.length}</div><div class="db-k-unter">${eur(pruefSumme)} · Tippen</div><span class="db-k-pfeil" aria-hidden="true">Ansehen ›</span></button>`
        : kachel('Zu prüfen', '0', 'alles entschieden ✓')) +
      kachel('Nächste Frist', de(naechste.d), jahrLaeuft ? `Steuerjahr ${s} läuft noch` : `Steuerjahr ${s}`);
    $('db-sprung-steuer').textContent = `≈ ${EUR0.format(sparAll)} Ersparnis · ${pruefen.length} zu prüfen`;

    // Einstellungen
    $('st-einst').innerHTML = `<label>Mein Steuersatz ca.<span class="st-eing"><input type="number" min="0" max="45" step="1" value="${S.satz}" data-st-satz> %</span></label>
      <label>Kinder in Betreuung<span class="st-eing"><input type="number" min="1" max="8" step="1" value="${S.kinder}" data-st-kinder></span></label>
      <span class="muted st-einst-t">Damit rechnet POSTFIX die Ersparnis grob aus (Spenden, Kita, Beruf).</span>`;

    // Zu prüfen
    const optionen = (cur) => REIHE.map((k) => `<option value="${k}"${k === cur ? ' selected' : ''}>${BER[k].icon} ${esc(BER[k].name)}</option>`).join('');
    const zeitText = (e) => e.quelle === 'konto' ? `${e.n}× abgebucht, zuletzt ${de(e.datum)}` : [de(e.datum), e.sub].filter(Boolean).join(' · ');
    $('st-pruefen').innerHTML = pruefen.length ? pruefen.sort((a, b) => b.summe - a.summe).map((e) => `<div class="db-reihe st-zeile">
        <span class="db-r-name"><b>${esc(e.titel)}</b><span class="muted">${esc(zeitText(e))} · ${e.quelle === 'konto' ? '🏦 Konto' : e.quelle === 'mail' ? '✉️ Mail' : '📄 Brief'}</span>
          <select class="st-art" data-st-art="${esc(e.key)}" aria-label="Bereich ändern">${optionen(e.bereich)}</select></span>
        <span class="db-r-wert">${e.ohneBetrag ? '<small class="muted">ohne Betrag</small>' : eur(e.summe)}</span>
        <button class="st-ja" data-st-ja="${esc(e.key)}" title="Ja, das kann ich absetzen">✓ Ja</button><button class="st-nein" data-st-nein="${esc(e.key)}" title="Nein, gehört nicht dazu">✕</button></div>`).join('')
      : '<p class="muted db-nix">Nichts mehr zu prüfen – POSTFIX hat bisher nichts Unklares gefunden.</p>';
    const sel = $('st-eigen-bereich'); if (sel && !sel.options.length) sel.innerHTML = optionen('sonstig');

    // Nach Bereich
    $('st-bereiche').innerHTML = proBer.map(({ k, l, summe, n, spar }) => {
      const b = BER[k], grenze = b.grenze || (k === 'kinder' ? 6000 * S.kinder : b.pauschale || 0);
      const balken = grenze ? `<div class="db-z-balken"><i style="width:${Math.min(100, Math.max(3, summe / grenze * 100))}%"></i></div>` : '';
      const grenzText = b.grenze ? `Höchstgrenze ${EUR0.format(b.grenze)} Ausgaben` : k === 'werbung' ? (summe < b.pauschale ? `noch ${eur(b.pauschale - summe)} bis zum Pauschbetrag (${EUR0.format(b.pauschale)})` : 'über dem Pauschbetrag ✓') : '';
      const zeilen = l.sort((a, c) => c.datum.localeCompare(a.datum)).map((e) => {
        const nein = e.quelle === 'eigen' ? `<button class="st-nein" data-st-eigen-weg="${e.i}" title="Entfernen">✕</button>` : `<button class="st-nein" data-st-nein="${esc(e.key)}" title="Gehört nicht dazu">✕</button>`;
        const kopf = `<span class="db-r-name"><b>${esc(e.titel)}</b><span class="muted">${esc(zeitText(e))}${e.grob ? ' · ≈ Gesamtbetrag, nur Arbeitskosten zählen' : ''}${e.sicher || S.ja[e.key] ? '' : ' · Vermutung'}</span></span>`;
        const wert = `<span class="db-r-wert">${e.ohneBetrag ? '<small class="muted">Betrag fehlt</small>' : eur(e.summe)}${e.suche ? `<button class="db-link" data-suche="${esc(e.suche)}" title="Im Archiv öffnen">📄</button>` : ''}</span>`;
        if (e.quelle === 'konto') {
          return `<details class="db-eigen"><summary>${kopf}${wert}${nein}</summary><table class="db-tab">${e.items.slice().sort((a, c) => c.b.datum.localeCompare(a.b.datum)).map((x) => `<tr><td>${de(x.b.datum)}</td><td>${esc(String(x.b.text).split(' · ').slice(0, 2).join(' · ').slice(0, 70))}</td><td>${eur(Math.abs(x.b.betrag))}</td></tr>`).join('')}</table></details>`;
        }
        return `<div class="db-reihe st-zeile">${kopf}${wert}${nein}</div>`;
      }).join('');
      return `<details class="db-gruppe st-ber" data-ber="${k}"${offen.has(k) ? ' open' : ''}><summary><span class="db-r-name"><b>${b.icon} ${esc(b.name)}</b><span class="muted">${n} Posten${grenzText ? ' · ' + esc(grenzText) : ''}</span>${balken}</span>
          <span class="db-r-wert">${eur(summe)}${spar !== null ? `<small class="db-plus">≈ ${EUR0.format(spar)} Ersparnis</small>` : '<small class="muted">meist schon gemeldet</small>'}</span></summary>
        <p class="muted st-hinweis">${esc(b.hinweis)}</p>${zeilen}</details>`;
    }).join('') || '<p class="muted db-nix">Noch nichts erkannt. Sobald ein Brief, eine Mail oder eine Buchung dazu passt (z. B. Spende, Kita, Handwerker, Arbeitsmittel), erscheint sie hier von selbst.</p>';

    // Abgelehnte
    $('st-abgelehnt').innerHTML = abgelehnt.length ? `<details class="db-details"${abgelehntOffen ? ' open' : ''} data-abg><summary>Als „gehört nicht dazu“ markiert (${abgelehnt.length})</summary>${abgelehnt.map((e) => `<div class="db-reihe st-zeile"><span class="db-r-name"><b>${esc(e.titel)}</b><span class="muted">${esc(BER[e.bereich].name)} · ${eur(e.summe)}</span></span><button class="btn-klein" data-st-wieder="${esc(e.key)}">Wieder aufnehmen</button></div>`).join('')}</details>` : '';

    // Checkliste für Steuerjahr s
    const docsJahr = gebaut.alleDocs.filter((x) => x.jahr === s);
    const hatBer = (...ks) => mit.some((e) => ks.includes(e.bereich) && (e.jahr === s || typeof o.jahr !== 'number'));
    const hatText = (re) => docsJahr.some((x) => re.test(x.a.text)) || gebaut.unterlagen.some((u) => (u.jahr === s || u.jahr === s + 1) && re.test(String(u.d.betreff || u.d.absender || '').toLowerCase()));
    const CKL = [
      ['Lohnsteuerbescheinigung', hatText(/lohnsteuerbescheinigung|entgeltbescheinigung/), 'Kommt meist elektronisch vom Arbeitgeber – nur zur Kontrolle.'],
      ['Spendenquittungen', hatBer('spende'), 'Ab 300 € Quittung aufheben.'],
      ['Handwerker- und Haushaltsrechnungen', hatBer('handwerker', 'haushalt'), 'Mit Überweisungsbeleg, Arbeitskosten getrennt ausgewiesen.'],
      ['Kita / Kinderbetreuung', hatBer('kinder'), 'Jahresübersicht oder alle Monatsrechnungen.'],
      ['Beitragsbescheinigung Krankenversicherung', hatBer('vorsorge') || hatText(/beitragsbescheinigung|jahresbescheinigung|krankenversicherung/), 'Auch Haftpflicht, Unfall, Berufsunfähigkeit.'],
      ['Arzt-, Zahn- und Apothekenkosten', hatBer('krank'), 'Zuzahlungen und Eigenanteile – lohnt nur bei hohen Beträgen.'],
      ['Arbeitsmittel, Fortbildung, Gewerkschaft', hatBer('werbung'), 'Erst über 1.230 € im Jahr spürbar.'],
      ['Riester / Rürup', hatBer('rente'), 'Bescheinigung des Anbieters.'],
      ['Nebenkostenabrechnung', hatText(/nebenkosten|betriebskosten/), 'Enthält haushaltsnahe Anteile (Hausmeister, Reinigung, Garten).'],
    ];
    $('st-ckl').innerHTML = CKL.map(([t, ok, h]) => {
      const n = !!S.nein[t];
      return `<div class="db-reihe st-ckl${n ? ' aus' : ''}"><span class="st-box ${ok ? 'ok' : ''}" aria-hidden="true">${ok ? '✓' : n ? '–' : ''}</span>
        <span class="db-r-name"><b>${esc(t)}</b><span class="muted">${ok ? 'gefunden' : n ? 'trifft bei mir nicht zu' : 'noch nichts gefunden'} · ${esc(h)}</span></span>
        ${ok ? '' : `<button class="db-weg" data-st-ckl="${esc(t)}" aria-pressed="${n}">${n ? 'Doch' : 'Trifft nicht zu'}</button>`}</div>`;
    }).join('');
    $('st-ckl-titel').textContent = `Checkliste Steuerjahr ${s}`;

    // Fristen
    $('st-fristen').innerHTML = fristen.map((f) => { const t = tageBis(f.d); return `<div class="db-reihe"><span class="db-r-name"><b>${esc(f.t)}</b><span class="muted">${de(f.d)}</span></span><span class="db-r-wert ${t < 0 ? 'muted' : t < 60 ? 'db-minus' : ''}">${t < 0 ? 'vorbei' : t === 0 ? 'heute' : 'noch ' + t + ' Tage'}</span></div>`; }).join('')
      + `<p class="muted db-unter st-fuss">Faustregel für Steuerjahr ${s} – deine persönliche Frist kann abweichen.</p>`;

    $('st-jahr').value = s;
    $('st-quellen').textContent = `${gebaut.einheiten.length} Funde in Briefen, Mails und Konto${abgelehnt.length ? ` · ${abgelehnt.length} abgelehnt` : ''}`;
    // gleich dem Dashboard: Suche im Archiv
    box.querySelectorAll('[data-suche]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); Archiv.suchen(b.dataset.suche); }));
  }

  // ---------- Export für Steuerberater / ELSTER ----------
  function exportieren() {
    if (!L) return;
    const { S, alle, s } = L;
    const mit = alle.filter((e) => !S.aus[e.key] && (e.sicher || S.ja[e.key]));
    const csv = (t) => '"' + String(t ?? '').replace(/"/g, '""') + '"';
    const zeilen = [['Steuerjahr', 'Bereich', 'Datum', 'Absender / Empfänger', 'Beschreibung', 'Betrag EUR', 'Quelle', 'Archiv-Nr.'].join(';')];
    for (const e of mit.sort((a, b) => REIHE.indexOf(a.bereich) - REIHE.indexOf(b.bereich))) {
      const bn = BER[e.bereich].name;
      if (e.quelle === 'konto') e.items.forEach((x) => zeilen.push([e.jahr, csv(bn), x.b.datum, csv(e.titel), csv(String(x.b.text).split(' · ')[0]), Math.abs(x.b.betrag).toFixed(2).replace('.', ','), 'Konto', ''].join(';')));
      else zeilen.push([e.jahr || '', csv(bn), e.datum, csv(e.titel), csv(e.sub), e.ohneBetrag ? '' : e.summe.toFixed(2).replace('.', ','), csv(e.quelle), csv(e.items[0] && e.items[0].d ? e.items[0].d.nr || '' : '')].join(';'));
    }
    const blob = new Blob(['﻿' + zeilen.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `POSTFIX_Steuer_${typeof L.o.jahr === 'number' ? L.o.jahr : 'alle'}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ---------- Bedienung ----------
  function init() {
    const box = $('db-steuer');
    if (!box) return;
    const aendern = (fn) => L && L.o.planSetzen((p) => fn(feld(p)));
    box.addEventListener('click', (e) => {
      const t = e.target.closest('[data-st-ja],[data-st-nein],[data-st-wieder],[data-st-eigen-weg],[data-st-ckl],[data-st-sprung],[data-st-export]');
      if (!t) return;
      if (t.closest('summary')) e.preventDefault();             // Knopf in einer aufklappbaren Zeile: nicht auf-/zuklappen
      const d = t.dataset;
      if (d.stJa) aendern((s) => { s.ja[d.stJa] = true; delete s.aus[d.stJa]; });
      else if (d.stNein) aendern((s) => { s.aus[d.stNein] = true; delete s.ja[d.stNein]; });
      else if (d.stWieder) aendern((s) => { delete s.aus[d.stWieder]; });
      else if (d.stEigenWeg !== undefined) aendern((s) => { s.eigene.splice(Number(d.stEigenWeg), 1); });
      else if (d.stCkl) aendern((s) => { if (s.nein[d.stCkl]) delete s.nein[d.stCkl]; else s.nein[d.stCkl] = true; });
      else if (d.stSprung) { const z = $(d.stSprung); if (z) z.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      else if ('stExport' in d) exportieren();
    });
    box.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.stArt !== undefined) aendern((s) => { s.art[t.dataset.stArt] = t.value; });
      else if (t.matches('[data-st-satz]')) aendern((s) => { s.satz = Math.min(45, Math.max(0, Number(t.value) || 0)); });
      else if (t.matches('[data-st-kinder]')) aendern((s) => { s.kinder = Math.min(8, Math.max(1, Number(t.value) || 1)); });
    });
    box.addEventListener('toggle', (e) => {
      const t = e.target;
      if (t.dataset && t.dataset.ber) { if (t.open) offen.add(t.dataset.ber); else offen.delete(t.dataset.ber); }
      else if (t.dataset && 'abg' in t.dataset) abgelehntOffen = t.open;
    }, true);
    $('st-eigen').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target), betrag = Number(String(f.get('betrag')).replace(',', '.'));
      if (!(betrag > 0)) return;
      const eintrag = { name: String(f.get('name')).trim().slice(0, 50), betrag, bereich: String(f.get('bereich')), jahr: Number(f.get('jahr')) || new Date().getFullYear() };
      e.target.reset();
      aendern((s) => { s.eigene.push(eintrag); });
    });
  }

  window.Steuer = { zeigen, bereichVon, BER, docArt };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
