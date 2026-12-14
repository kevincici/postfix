/* POSTFIX – Dashboard: Einnahmen, Ausgaben, Abos, Garantien und Fristen aus dem Archiv (archiv.json).
 * Beträge kommen aus dem Feld „geld“, das der Sortierer ab Auftrag Version 4 liefert. Ältere Dokumente ohne „geld“
 * werden aus Betrag, Kategorie und Betreff geschätzt (und so markiert). Alles wird nur auf diesem Gerät gerechnet. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
  const EUR0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const eur = (n) => EUR.format(n || 0);
  const de = (i) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(i || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
  const heute = () => new Date().toISOString().slice(0, 10);
  // Frist eines Briefs: Feld frist, Kündigungsdatum oder ein Datum nach „bis“ in „Was tun“ (ältere Einträge)
  const fristVon = (d) => {
    if (d.frist) return d.frist;
    if (d.felder && d.felder.kuendbar_bis) return d.felder.kuendbar_bis;
    const m = /\bbis\s+(?:zum\s+)?(\d{1,2})\.(\d{1,2})\.(\d{4})/i.exec(d.was_tun || '');
    return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
  };
  const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  const MONATSNAMEN = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
  const ART = {
    gehalt: 'Gehalt', erstattung: 'Erstattungen', rechnung: 'Rechnungen', abo: 'Abos', versicherung: 'Versicherungen',
    wohnen: 'Wohnen', energie: 'Strom & Energie', telefon: 'Handy & Internet', auto: 'Auto', gesundheit: 'Gesundheit',
    kinder: 'Kinder & Schule', steuer: 'Steuern & Behörden', kauf: 'Einkäufe', bargeld: 'Bargeld', sonstiges: 'Sonstiges',
    leistung: 'Kindergeld & Leistungen', einnahme: 'Sonstige Einnahmen', lebenshaltung: 'Lebensmittel & Drogerie',
    freizeit: 'Freizeit', restaurant: 'Restaurants & Bars', kredit: 'Banken & Kredite', instandhaltung: 'Haus & Instandhaltung',
    ueberweisung: 'Überweisungen',
  };
  const artName = (k) => ART[k] || (String(k || '').startsWith('bank:') ? k.slice(5) : 'Sonstiges');
  // Kontobuchungen einordnen (erste passende Regel gewinnt). Briefe, die einer Buchung zugeordnet sind, geben ihre Art weiter.
  const KONTO_EIN = [
    [/lohn|gehalt|bezüge|bezuege|entgelt/i, 'gehalt'],
    [/kindergeld|familienkasse|bundesagentur|elterngeld|arbeitsagentur/i, 'leistung'],
    [/finanzamt|staatsoberkasse|erstatt|rückzahlung|rueckzahlung/i, 'erstattung'],
  ];
  const KONTO_AUS = [
    [/netflix|spotify|disney|amazon prime|prime video|audible|dazn|sky deutschland|youtube|apple\.com|itunes|playstation|xbox|nintendo|mcfit|fitness|urban sports|abonnement|amznprime|amazon music|openai|chatgpt|edreams|\babo\b/i, 'abo'],
    [/telekom|telecom|vodafone|\bo2\b|telefonica|1&1|congstar|freenet|mobilfunk|\ba1 hrvatska\b|\bpyur\b/i, 'telefon'],
    [/versicherung|\bhuk\b|allianz|\bergo\b|\baxa\b|\bdevk\b|r\+v|signal iduna|generali|debeka|barmenia|gothaer|haftpflicht/i, 'versicherung'],
    [/stadtwerke|\bstrom|energie|e\.on|\beon\b|vattenfall|enbw|\bswm versorgung|wasserversorg|\bgas\b/i, 'energie'],
    [/\bmiete\b|hausverwaltung|wohnungs|nebenkosten|hausgeld/i, 'wohnen'],
    [/targobank|darlehen|kredit|skoda bank|kontoführung|kontofuehrung/i, 'kredit'],
    [/\baral\b|\bshell\b|\besso\b|jet tank|tankstelle|\bkfz\b|werkstatt|\badac\b/i, 'auto'],
    [/apotheke|\barzt\b|zahnarzt|arztpraxis|klinik|krankenhaus/i, 'gesundheit'],
    [/\bkita\b|\bschule\b|kindergarten|\bhort\b/i, 'kinder'],
    [/finanzamt|bundeskasse|rundfunk|beitragsservice|landeshauptstadt|stadtkasse|gemeinde/i, 'steuer'],
    [/geldautomat|bargeld|\batm\b/i, 'bargeld'],
    [/\brewe\b|edeka|\blidl\b|\baldi\b|\bnetto\b|\bpenny\b|kaufland|\bnorma\b|drogerie|rossmann|\bdm[- ]/i, 'lebenshaltung'],
    [/amazon|\bikea\b|mediamarkt|saturn|zalando|paypal|\bebay\b|\botto\b/i, 'kauf'],
  ];
  // Kategorie-Spalte der Commerzbank → eigene Art
  const BANK_KAT = {
    'lebenshaltung': 'lebenshaltung', 'online- & einzelhandel': 'kauf', 'freizeit': 'freizeit', 'mobilität & auto': 'auto',
    'wohnen': 'wohnen', 'banken & kredite': 'kredit', 'restaurants & bars': 'restaurant', 'versicherungen': 'versicherung',
    'bargeld': 'bargeld', 'instandhaltung': 'instandhaltung', 'sonstige ausgaben': '', 'einnahmen': '',
  };
  function kontoArt(b, richtung) {
    const name = b.text + ' ' + (b.umsatzart || '');
    if (richtung === 'einnahme') { const r = KONTO_EIN.find(([re]) => re.test(name)); return r ? r[1] : 'einnahme'; }
    const r = KONTO_AUS.find(([re]) => re.test(name));
    if (r) return r[1];
    const kat = String(b.kategorie || '').trim();
    const k = BANK_KAT[kat.toLowerCase()];
    if (k) return k;
    if (kat && k === undefined) return 'bank:' + kat;
    if (/überweisung|ueberweisung|dauerauftrag/i.test(b.umsatzart || '')) return 'ueberweisung';
    return 'sonstiges';
  }
  const PRO_MONAT = { monatlich: 1, vierteljaehrlich: 1 / 3, halbjaehrlich: 1 / 6, jaehrlich: 1 / 12 };
  const INTERVALL_TEXT = { monatlich: 'mtl.', vierteljaehrlich: 'vierteljährl.', halbjaehrlich: 'halbjährl.', jaehrlich: 'jährl.', einmalig: 'einmalig' };

  let jahr = null;        // gewähltes Jahr (Zahl) oder 'alle'
  let person = 'Alle';
  // Ansicht: alle Bereiche oder nur einer (Geld / Post / E-Mails) – merkt sich die Wahl auf diesem Gerät
  let ansicht = (() => { try { return localStorage.getItem('postfix-db-ansicht') || 'alle'; } catch { return 'alle'; } })();
  function ansichtZeigen() {
    document.querySelectorAll('#db-tabs [data-ansicht]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.ansicht === ansicht)));
    [['geld', 'db-geld'], ['post', 'db-post'], ['mail', 'db-mail'], ['steuer', 'db-steuer']].forEach(([k, id]) => { $(id).hidden = ansicht !== 'alle' && ansicht !== k; });
  }
  // Postfächer vom Wächter (nur am PC): eingerichtet?, letzter Abruf, Fehler
  let postfachStand = null;
  async function postfaecherLaden() {
    if (location.port !== '47812') return;
    try { const j = await (await fetch('/ablage/mail', { cache: 'no-store' })).json(); if (j.ok) postfachStand = j.postfaecher; } catch { /* Wächter aus */ }
  }
  function postfaecherZeigen() {
    const box = $('db-postfaecher');
    if (!postfachStand) {
      box.innerHTML = `<p class="muted db-nix">${location.port === '47812' ? 'Der Wächter meldet noch keine Postfächer – ggf. PC neu starten.' : 'Der Stand der Postfächer ist am PC zu sehen.'}</p>`;
      return;
    }
    const zeit = (t) => (t ? new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '—');
    box.innerHTML = postfachStand.map((p) => `<div class="db-reihe"><span class="db-r-name"><b>${p.eingerichtet ? (p.fehler ? '⚠️' : '✅') : '⚪'} ${esc(p.name)}</b>
      <span class="muted">${p.eingerichtet ? `${esc(p.adresse || '')} · ${p.id === 'gmail' ? 'Label' : 'Ordner'} „${esc(p.ordner || 'POSTFIX')}“ · zuletzt geprüft ${zeit(p.letzterAbruf)}${p.fehler ? ` · <span class="db-minus">${esc(p.fehler)}</span>` : ''}`
        : `noch nicht eingerichtet – am PC <b>${esc(p.einrichten)}</b> starten`}</span></span>
      <span class="db-r-wert">${p.eingerichtet ? `<button type="button" class="db-link" data-detail="postfach" data-postfach="${esc(p.name)}" title="Zeigt, welche Mails geholt wurden und wo sie liegen">${p.geholt || 0} Mails ansehen ›</button>` : ''}</span></div>`).join('');
  }

  // ---------- Geld aus einem Dokument ----------
  function zahl(x) {
    if (typeof x === 'number') return Number.isFinite(x) ? x : null;
    const t = String(x || '').replace(/[^\d,.-]/g, '');
    if (!t) return null;
    const n = Number(/,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''));
    return Number.isFinite(n) ? Math.abs(n) : null;
  }

  function monatAus(d) {
    const z = String((d.felder && d.felder.zeitraum) || '').toLowerCase();
    const m = MONATSNAMEN.findIndex((n) => z.includes(n));
    const j = /(20\d{2})/.exec(z);
    if (m >= 0 && j) return `${j[1]}-${String(m + 1).padStart(2, '0')}`;
    const dm = /\d{1,2}\.(\d{1,2})\.(20\d{2})/.exec(z);
    if (dm) return `${dm[2]}-${dm[1].padStart(2, '0')}`;
    return (d.datum || d.abgelegt || '').slice(0, 7) || null;
  }

  function geldVon(d) {
    const kat = d.kategorie || String(d.datei || '').split('/')[0];
    if (/^(Werbung|Unklar|_Duplikate|Kontoauszüge)$/i.test(kat) || d.quelle === 'konto') return null;
    if (d.geld && typeof d.geld.betrag === 'number') {
      return { ...d.geld, monat: d.geld.monat || monatAus(d), geschaetzt: false };
    }
    const betrag = zahl(d.betrag || (d.felder && d.felder.betrag));
    if (betrag === null || betrag === 0) return null;
    const text = [d.betreff, d.absender, (d.tags || []).join(' ')].join(' ').toLowerCase();
    if (/kontoauszug|renteninformation/.test(text)) return null;
    let art = 'rechnung';
    let richtung = 'ausgabe';
    if (/gehalt|lohn|entgelt/.test(text) || (kat === 'Arbeit' && /abrechnung/.test(text))) { art = 'gehalt'; richtung = 'einnahme'; }
    else if (/gutschrift|erstattung|rückzahlung|kindergeld/.test(text)) { art = 'erstattung'; richtung = 'einnahme'; }
    else if (/\babo\b|abonnement|streaming|mitgliedschaft/.test(text)) art = 'abo';
    else if (kat === 'Versicherung & Rente') art = 'versicherung';
    else if (kat === 'Gesundheit & Rezepte') art = 'gesundheit';
    else if (kat === 'Schule & Kinder') art = 'kinder';
    else if (kat === 'Behörden & Steuern') art = 'steuer';
    else if (kat === 'Wohnen & Verträge') art = 'wohnen';
    else if (kat === 'Belege & Garantien') art = 'kauf';
    else if (/strom|gas|energie|wasser/.test(text)) art = 'energie';
    else if (/handy|mobilfunk|internet|telekom|vodafone|o2/.test(text)) art = 'telefon';
    else if (/auto|kfz|tank|werkstatt/.test(text)) art = 'auto';
    const abo = art === 'abo' || (richtung === 'ausgabe' && !!(d.felder && (d.felder.kuendigungsfrist || d.felder.kuendbar_bis)));
    return { betrag, richtung, art, intervall: art === 'gehalt' ? 'monatlich' : 'einmalig', abo, monat: monatAus(d), geschaetzt: true };
  }

  // ---------- Daten aufbereiten: Briefe + Konto, ohne doppelt zu zählen ----------
  // Regel: Für Monate, in denen das Konto einer Person eingespielt ist, zählen nur die Kontobuchungen.
  // Briefe dieser Monate werden einer Buchung zugeordnet (Beleg) oder als „nicht im Konto gefunden“ gezeigt.
  const tage = (a, b) => (new Date(a) - new Date(b)) / 864e5;
  const woerter = (t) => String(t || '').toLowerCase().replace(/[^a-zäöüß ]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !/^(gmbh|lastschrift|gutschrift|überweisung|ueberweisung|sepa|kartenzahlung|dauerauftrag|basislastschrift)$/.test(w));

  // Bekannte Händler/Dienste – auch wenn sie über PayPal oder Amazon abgebucht werden (Bank bricht Text um: Leerzeichen egal)
  const MARKE = [
    [/netflix/, 'Netflix'], [/openai|chatgpt/, 'ChatGPT (OpenAI)'], [/amznprime|amazonprime|primevideo/, 'Amazon Prime'],
    [/amazonmusic/, 'Amazon Music'], [/amznmktp|amazonpayments/, 'Amazon Marketplace'], [/spotify/, 'Spotify'],
    [/disneyplus|disney\+/, 'Disney+'], [/edreams/, 'eDreams'], [/apple\.com|itunes/, 'Apple'], [/youtube/, 'YouTube'],
    [/dazn/, 'DAZN'], [/audible/, 'Audible'],
  ];
  function nameAus(text) {
    const s = String(text || '');
    const dicht = s.toLowerCase().replace(/\s+/g, '');
    const marke = MARKE.find(([re]) => re.test(dicht));
    if (marke) return marke[1];
    // PayPal: „PayPal Europe … /PP.1234.PP/. Händler, Ihr Einkauf bei …“ → Händler
    if (/paypal/i.test(s.split(' · ')[0])) {
      const m = /\/(?:PP[^/]*\/)?\.\s*([^,]+?)\s*,\s*Ihr\s*Ei\s*n?\s*kauf/i.exec(s);
      const h = m ? m[1].replace(/\s+\./g, '.').replace(/\.\s+(com|de)\b/gi, '.$1').split(/\s+/)
        .filter((w) => w.length > 1 && !/^(gmbh|sl|ltd|limited|b\.v\.|bv|inc|s\.a\.?|ag|se|sarl)$/i.test(w)).slice(0, 2).join(' ') : '';
      return h || 'PayPal';
    }
    const t = s.split(' · ')[0].replace(/^(sepa-?|lastschrift|überweisung|ueberweisung|gutschrift|kartenzahlung|dauerauftrag|basislastschrift)\s*/i, '');
    return t.split(/\s+/).filter((w) => /[a-zäöü]/i.test(w)).slice(0, 4).join(' ').slice(0, 40) || 'Unbekannt';
  }

  function aufbereiten(archiv, konto) {
    const briefe = (archiv && archiv.dokumente || []).map((d) => ({ d, g: geldVon(d), quelle: 'brief' }));
    if (!konto || !konto.buchungen || !konto.buchungen.length) return { posten: briefe, abgleich: null, umbuchungen: 0, umbuchListe: [], kontoAbos: [] };

    // Buchungen → Posten
    const posten = konto.buchungen.map((b) => {
      const k = konto.konten[b.konto] || {};
      const richtung = b.betrag >= 0 ? 'einnahme' : 'ausgabe';
      return {
        quelle: 'konto', b,
        d: { absender: nameAus(b.text), betreff: b.text, person: k.person || 'Familie', datum: b.datum, felder: {} },
        g: { betrag: Math.abs(b.betrag), richtung, art: kontoArt(b, richtung), intervall: 'einmalig', monat: b.datum.slice(0, 7) },
      };
    });

    // Umbuchungen zwischen eigenen Konten (gleicher Betrag, anderes Vorzeichen, ±3 Tage) zählen nicht
    let umbuchungen = 0;
    // Eigene Überweisungen (an sich selbst / im Haushalt): Vorname einer Person + gemeinsamer Nachname.
    // Den Nachnamen liest POSTFIX aus den Buchungen selbst (häufigstes Wort neben einem Vornamen) – nichts Persönliches im Code.
    const personen = [...Object.values(konto.konten).map((k) => k.person), ...(archiv && archiv.dokumente || []).map((d) => d.person)];
    const vornamen = new Set(personen.flatMap((x) => woerter(x || '')).filter((w) => w !== 'familie'));
    const istUeberw = (p) => /überweisung|ueberweisung|dauerauftrag/i.test(p.b.umsatzart || '');
    const neben = new Map();
    for (const p of posten) {
      const w = woerter(nameAus(p.b.text));
      if (istUeberw(p) && w.some((x) => vornamen.has(x))) w.filter((x) => !vornamen.has(x)).forEach((x) => neben.set(x, (neben.get(x) || 0) + 1));
    }
    const [nachname, oft] = [...neben.entries()].sort((a, b) => b[1] - a[1])[0] || ['', 0];
    const eigenerName = (w) => w.some((x) => vornamen.has(x)) && (oft < 3 || w.includes(nachname));
    for (const p of posten) {
      if (p.g.umbuchung) continue;
      const q = posten.find((x) => !x.g.umbuchung && x !== p && x.b.konto !== p.b.konto && x.b.betrag === -p.b.betrag && Math.abs(tage(x.b.datum, p.b.datum)) <= 3);
      const eigen = istUeberw(p) && eigenerName(woerter(nameAus(p.b.text)));
      if (q || eigen || /umbuchung|übertrag|uebertrag/i.test(p.b.text)) { p.g.umbuchung = true; if (q) q.g.umbuchung = true; }
    }
    posten.forEach((p) => { if (p.g.umbuchung) { p.g.zaehlt = false; umbuchungen++; } });

    const arbeitgeber = new Set(posten.filter((p) => p.g.art === 'gehalt' && !p.g.umbuchung).map((p) => woerter(nameAus(p.b.text)).slice(0, 2).join(' ')));
    posten.forEach((p) => { if (p.g.richtung === 'einnahme' && p.g.art === 'einnahme' && arbeitgeber.has(woerter(nameAus(p.b.text)).slice(0, 2).join(' '))) p.g.art = 'gehalt'; });

    // Welche Monate sind je Person durchs Konto abgedeckt?
    const abgedeckt = new Map();
    for (const k of Object.values(konto.konten)) {
      const s = abgedeckt.get(k.person) || new Set(); (k.monate || []).forEach((m) => s.add(m)); abgedeckt.set(k.person, s);
    }
    const istAbgedeckt = (person, monat) => {
      if (abgedeckt.has(person)) return abgedeckt.get(person).has(monat);
      if (person === 'Familie') return [...abgedeckt.values()].some((s) => s.has(monat));   // Haushalt: irgendein Konto
      return false;                                                                          // Person ohne eingespieltes Konto
    };

    // Briefe in abgedeckten Monaten einer Buchung zuordnen
    const gefunden = [], fehlt = [];
    const vergeben = new Set();
    for (const p of briefe) {
      if (!p.g || !istAbgedeckt(p.d.person || 'Familie', p.g.monat)) continue;
      p.g.zaehlt = false;
      const start = p.g.art === 'gehalt' && p.g.monat ? p.g.monat + '-01' : (p.d.datum || p.g.monat + '-01');
      const w = woerter(p.d.absender);
      let best = null, punkte = -1;
      for (const q of posten) {
        if (vergeben.has(q) || q.g.umbuchung || q.g.richtung !== p.g.richtung || Math.abs(q.g.betrag - p.g.betrag) > 0.01) continue;
        const t = tage(q.b.datum, start);
        if (t < -10 || t > 45) continue;
        const name = woerter(q.b.text).filter((x) => w.some((y) => x.startsWith(y.slice(0, 5)) || y.startsWith(x.slice(0, 5)))).length;
        const s = name * 100 - Math.abs(t);
        if (s > punkte) { punkte = s; best = q; }
      }
      if (best) {
        vergeben.add(best);
        best.beleg = p.d; p.beleg = best.b;
        best.d.absender = p.d.absender; best.g.art = p.g.art; // Brief kennt Absender und Art genauer
        gefunden.push(p);
      } else fehlt.push(p);
    }

    // Name und Art aus dem Brief auf alle Buchungen desselben Empfängers übertragen (sonst „NETFLIX INTERNATIONAL“ und „Netflix“ getrennt)
    const schluessel = (q) => woerter(nameAus(q.b.text)).slice(0, 2).join(' ');
    const ausBrief = new Map();
    posten.forEach((q) => { if (q.beleg && schluessel(q)) ausBrief.set(schluessel(q), q); });
    posten.forEach((q) => { const v = !q.beleg && ausBrief.get(schluessel(q)); if (v) { q.d.absender = v.d.absender; q.g.art = v.g.art; } });

    return { posten: briefe.concat(posten), abgleich: { gefunden, fehlt }, umbuchungen, umbuchListe: posten.filter((p) => p.g.umbuchung), kontoAbos: kontoAbos(posten) };
  }

  // Wiederkehrende Abbuchungen = Abos/Verträge (gleicher Empfänger, ähnlicher Betrag, regelmäßiger Abstand)
  function kontoAbos(posten) {
    const gruppen = new Map();
    const letzte = posten.reduce((m, p) => (p.b.datum > m ? p.b.datum : m), '');
    for (const p of posten) {
      if (p.g.richtung !== 'ausgabe' || p.g.umbuchung || ['bargeld', 'gesundheit', 'lebenshaltung', 'restaurant'].includes(p.g.art)) continue;
      const roh = nameAus(p.b.text);       // Name aus der Bank (gleich bei jeder Abbuchung), nicht der zugeordnete Briefname
      const k = woerter(roh).slice(0, 2).join(' ') || roh.toLowerCase();
      (gruppen.get(k) || gruppen.set(k, []).get(k)).push(p);
    }
    const out = [];
    for (const [schl, l] of gruppen.entries()) {
      if (l.length < 2) continue;
      l.sort((a, b) => a.b.datum.localeCompare(b.b.datum));
      const neu = l[l.length - 1];
      const aehnlich = l.filter((p) => Math.abs(p.g.betrag - neu.g.betrag) <= neu.g.betrag * 0.15);
      if (aehnlich.length < 2) continue;
      const abst = aehnlich.slice(1).map((p, i) => tage(p.b.datum, aehnlich[i].b.datum)).sort((a, b) => a - b);
      const median = abst[Math.floor(abst.length / 2)];
      const intervall = median >= 25 && median <= 35 ? 'monatlich' : median >= 85 && median <= 95 ? 'vierteljaehrlich'
        : median >= 170 && median <= 190 ? 'halbjaehrlich' : median >= 350 && median <= 380 ? 'jaehrlich' : null;
      if (!intervall || tage(letzte, neu.b.datum) > median * 1.6) continue;   // unregelmäßig oder beendet
      // Einkäufe/Freizeit (z. B. über PayPal) nur, wenn sie wirklich regelmäßig sind – dann sind es Abos
      const locker = ['kauf', 'freizeit', 'sonstiges', 'auto'].includes(neu.g.art);
      if (locker && (aehnlich.length < 3 || !['monatlich', 'jaehrlich'].includes(intervall))) continue;
      if (locker && neu.g.art !== 'auto') aehnlich.forEach((p) => { p.g.art = 'abo'; });
      const mitBrief = aehnlich.find((p) => p.beleg);   // schöner Name aus dem Brief, falls einer zugeordnet ist
      out.push({ d: { ...neu.d, absender: mitBrief ? mitBrief.d.absender : neu.d.absender, felder: {} },
        g: { ...neu.g, art: mitBrief ? mitBrief.g.art : neu.g.art, intervall, abo: true, ausKonto: true, anzahl: aehnlich.length,
          schl: 'k:' + schl, vorher: Math.abs(aehnlich[0].g.betrag - neu.g.betrag) >= 0.5 ? aehnlich[0].g.betrag : 0, seit: aehnlich[0].b.datum } });
    }
    return out;
  }

  function personPasst(d) { return person === 'Alle' || (d.person || 'Familie') === person; }
  function jahrPasst(g) { return jahr === 'alle' || (g.monat || '').startsWith(String(jahr)); }

  // Abos: je Absender (+Art) der neueste Stand
  function abosVon(liste) {
    const m = new Map();
    for (const { d, g } of liste) {
      if (!g || g.richtung !== 'ausgabe' || !(g.abo || g.art === 'abo')) continue;
      const k = (d.absender || '?') + '|' + g.art;
      const alt = m.get(k);
      if (!alt || (g.monat || '') > (alt.g.monat || '')) m.set(k, { d, g });
    }
    return [...m.values()].map(({ d, g }) => ({
      d, g, proMonat: g.betrag * (PRO_MONAT[g.intervall] || 0),
    })).sort((a, b) => b.proMonat - a.proMonat || b.g.betrag - a.g.betrag);
  }

  // ---------- Plan: Fixkosten, Sparziel, Abo-Check ----------
  // Gespeichert im Kontodatensatz (plan) → am PC in OneDrive › POSTFIX › konto.json, sonst auf dem Gerät.
  const FIX_ARTEN = ['wohnen', 'kredit', 'energie', 'versicherung', 'telefon', 'steuer', 'kinder'];
  const STREAMING = /netflix|prime|disney|dazn|\bsky\b|\bwow\b|youtube|spotify|music|audible|apple|joyn|rtl\+/i;
  const BANKEN = { DRES: 'Commerzbank', COBA: 'Commerzbank', ZABA: 'Zagrebačka banka', PBZG: 'PBZ', HYVE: 'HypoVereinsbank',
    SSKM: 'Stadtsparkasse München', ESBC: 'Erste Bank', DEUT: 'Deutsche Bank', INGD: 'ING', REVO: 'Revolut', TRWI: 'Wise', NTSB: 'N26' };
  const BIC = /\b([A-Z]{4})(?:DE|HR|AT|LU|NL|FR|BE|IE|LT)[A-Z0-9]{2}(?:[A-Z0-9]{3})?\b/;

  function kontoObj() { return (window.Konto && Konto.aktuell()) || { version: 1, stand: null, konten: {}, buchungen: [] }; }
  function plan() { return { fix: {}, weg: {}, sparen: {}, namen: {}, extra: [], ziel: {}, ...(kontoObj().plan || {}) }; }
  function planSetzen(fn) {
    const k = kontoObj(), p = plan();
    fn(p); k.plan = p;
    const status = (t) => { ['db-plan-status', 'st-status'].forEach((i) => { const m = $(i); if (m) m.textContent = t; }); };
    if (window.Konto) Konto.speichern(k).then((r) => status(r.ort === 'pc' ? '✓ Gespeichert in OneDrive › POSTFIX' : '✓ Gespeichert auf diesem Gerät'))
      .catch((e) => status('⚠️ ' + e.message));
    zeigen();
  }
  const aboSchl = (a) => a.g.schl || 'b:' + (a.d.absender || '?');
  const istFix = (a, p) => (aboSchl(a) in p.fix ? p.fix[aboSchl(a)] : FIX_ARTEN.includes(a.g.art));

  // Eigene Umbuchungen nach Ziel gruppieren (Name + Bank aus dem BIC, z. B. „David → Commerzbank“)
  function umbuchGruppen(liste) {
    const m = new Map();
    for (const p of liste) {
      const t = p.b.text, rein = p.b.betrag > 0;
      const kredit = /ratenkredit|darlehen|kreditauszahlung/i.test(t);
      const bic = kredit ? null : BIC.exec(t);
      const name = kredit ? (/targobank/i.test(t) ? 'Targobank' : 'Kredit') : nameAus(t);
      const key = (rein ? 'ein:' : 'aus:') + (woerter(name).slice(0, 2).join(' ') || name.toLowerCase()) + '|' + (kredit ? 'kredit' : bic ? bic[1] : '');
      const e = m.get(key) || { key, name, bank: kredit ? 'Kredit-Auszahlung' : bic ? (BANKEN[bic[1]] || bic[0]) : 'eigenes Konto', rein, kredit, l: [], summe: 0 };
      e.l.push(p); e.summe += Math.abs(p.b.betrag); m.set(key, e);
    }
    return [...m.values()].sort((a, b) => b.summe - a.summe);
  }
  const istSparen = (gr, p) => (gr.key in p.sparen ? p.sparen[gr.key] : !gr.rein && !gr.kredit && gr.l.length >= 3);
  function zweck(b) {
    const teile = b.text.split(' · ');
    return (teile[1] || '').replace(teile[0], '').replace(BIC, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  }

  // Wie viele Monate deckt der Zeitraum ab? Konto: Tage zwischen erster und letzter Buchung; nur Briefe: Anzahl Monate
  function monateIn(liste) {
    const d = liste.filter((p) => p.quelle === 'konto').map((p) => p.b.datum).sort();
    if (d.length > 1) return Math.max(1, (tage(d[d.length - 1], d[0]) + 1) / 30.44);
    return Math.max(1, new Set(liste.map(({ g }) => g && g.monat).filter(Boolean)).size);
  }

  function zeigePlan({ ein, aus, abos, imZeitraum, umbuch, nMonate }) {
    const p = plan();
    const proM = (a) => a.proMonat || 0;
    const extra = (p.extra || []).map((x, i) => ({ d: { absender: x.name }, g: { betrag: x.betrag, intervall: x.intervall, art: 'extra', schl: 'x:' + i }, proMonat: x.betrag * (PRO_MONAT[x.intervall] || 1), extra: i }));
    const kandidaten = abos.concat(extra);
    const fix = kandidaten.filter((a) => a.extra !== undefined || istFix(a, p));
    const fixMonat = fix.reduce((s, a) => s + proM(a), 0);
    const extraMonat = extra.reduce((s, a) => s + proM(a), 0);
    const oeEin = ein / nMonate, oeAus = aus / nMonate + extraMonat;
    const variabel = Math.max(0, oeAus - fixMonat), uebrig = oeEin - oeAus;
    const gruppen = umbuchGruppen(umbuch);
    const gespart = gruppen.filter((gr) => istSparen(gr, p)).reduce((s, gr) => s + gr.summe, 0);
    const oeGespart = gespart / nMonate;
    const zr = jahr === 'alle' ? 'alle Jahre' : jahr;

    // --- Ein Monat im Schnitt ---
    const max = Math.max(oeEin, oeAus, 1);
    const seg = (w, kl, titel) => (w > 0 ? `<i class="${kl}" style="width:${(w / max) * 100}%" title="${esc(titel)}"></i>` : '');
    $('db-schnitt').innerHTML = `
      <div class="db-schnitt">
        <div><span class="db-s-titel"><i class="db-punkt ein"></i>Einnahmen</span><b>${eur(oeEin)}</b></div>
        <div><span class="db-s-titel"><i class="db-punkt fix"></i>Fixkosten</span><b>${eur(fixMonat)}</b></div>
        <div><span class="db-s-titel"><i class="db-punkt aus"></i>Alles andere</span><b>${eur(variabel)}</b></div>
        <div><span class="db-s-titel">${uebrig >= 0 ? 'Bleibt übrig' : 'Fehlt'}</span><b class="${uebrig >= 0 ? 'db-plus' : 'db-minus'}">${uebrig >= 0 ? '+ ' : '− '}${eur(Math.abs(uebrig))}</b></div>
      </div>
      <div class="db-stapel" aria-hidden="true"><div class="db-st-zeile"><span>Ein</span><div>${seg(oeEin, 'ein', 'Einnahmen')}</div></div>
        <div class="db-st-zeile"><span>Aus</span><div>${seg(fixMonat, 'fix', 'Fixkosten')}${seg(variabel, 'aus', 'Alles andere')}</div></div></div>
      <p class="muted db-unter">Ø pro Monat, ${zr} (${nMonate.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Monate) · Ausgaben gesamt Ø ${eur(oeAus)}${gespart ? ` · aufs eigene Sparkonto Ø ${eur(oeGespart)} (${EUR0.format(gespart)})` : ''}. Umbuchungen zählen nicht als Ausgabe.</p>`;

    // --- Fixkosten ---
    const zeile = (a) => {
      const an = a.extra !== undefined || istFix(a, p);
      return `<div class="db-reihe db-fixz"><label class="db-check">${a.extra !== undefined ? `<button class="db-x" data-extra-weg="${a.extra}" title="Entfernen" aria-label="Entfernen">✕</button>`
        : `<input type="checkbox" data-fix="${esc(aboSchl(a))}"${an ? ' checked' : ''}>`}
        <span class="db-r-name"><b>${esc(a.d.absender || '?')}</b><span class="muted">${a.extra !== undefined ? 'selbst eingetragen' : esc(artName(a.g.art))} · ${eur(a.g.betrag)} ${INTERVALL_TEXT[a.g.intervall] || ''}</span></span></label>
        <span class="db-r-wert">${eur(proM(a))}<small class="muted">/ Monat</small></span></div>`;
    };
    const nichtFix = kandidaten.filter((a) => !fix.includes(a)).sort((a, b) => proM(b) - proM(a));
    $('db-fix').innerHTML = `<div class="db-summe"><span>Fixkosten pro Monat</span><b>${eur(fixMonat)}</b><small class="muted">${EUR0.format(fixMonat * 12)} im Jahr · ${oeEin ? Math.round((fixMonat / oeEin) * 100) + ' % der Einnahmen' : ''}</small></div>
      ${fix.sort((a, b) => proM(b) - proM(a)).map(zeile).join('') || '<p class="muted db-nix">Noch keine Fixkosten markiert.</p>'}
      ${nichtFix.length ? `<details class="db-details"><summary>Weitere regelmäßige Zahlungen (${nichtFix.length}) – Haken setzen = Fixkosten</summary>${nichtFix.map(zeile).join('')}</details>` : ''}
      <details class="db-details"><summary>＋ Fixkosten selbst eintragen</summary>
        <form class="db-form" id="db-extra"><p class="muted db-unter">Nur, was nicht über ein eingelesenes Konto läuft (z. B. bar oder von einem anderen Konto) – wird zu den Ausgaben dazugezählt.</p>
          <input name="name" placeholder="Was? z. B. Kita" required maxlength="40">
          <input name="betrag" type="number" step="0.01" min="0.01" placeholder="Betrag €" required>
          <select name="intervall"><option value="monatlich">monatlich</option><option value="vierteljaehrlich">vierteljährlich</option><option value="halbjaehrlich">halbjährlich</option><option value="jaehrlich">jährlich</option></select>
          <button class="btn-klein voll" type="submit">Hinzufügen</button></form></details>`;

    // --- Abo-Check ---
    const echteAbos = abos.filter((a) => !istFix(a, p));
    const weg = abos.filter((a) => p.weg[aboSchl(a)]);
    const wegMonat = weg.reduce((s, a) => s + proM(a), 0);
    const teurer = abos.filter((a) => a.g.vorher && a.g.betrag > a.g.vorher);
    const streams = echteAbos.filter((a) => STREAMING.test(a.d.absender || ''));
    const tipps = [
      streams.length >= 3 ? `📺 <b>${streams.length} Streaming- und Musikdienste</b> (${streams.map((a) => esc(a.d.absender)).join(', ')}) kosten zusammen <b>${eur(streams.reduce((s, a) => s + proM(a), 0))}</b> im Monat – brauchst du alle gleichzeitig?` : '',
      teurer.length ? `📈 <b>Teurer geworden:</b> ${teurer.map((a) => `${esc(a.d.absender)} ${eur(a.g.vorher)} → ${eur(a.g.betrag)}`).join(' · ')}` : '',
      echteAbos.length ? `✂️ Tippe bei einem Abo auf <b>„Brauche ich nicht“</b> – POSTFIX rechnet aus, was du sparst.` : '',
    ].filter(Boolean);
    $('db-abocheck').innerHTML = (tipps.length || weg.length) ? `<div class="db-check-box">
      ${weg.length ? `<p class="db-spar-hit">✂️ Markiert zum Kündigen: <b>${weg.map((a) => esc(a.d.absender)).join(', ')}</b> → du sparst <b>${eur(wegMonat)}</b> im Monat, <b>${EUR0.format(wegMonat * 12)}</b> im Jahr.</p>` : ''}
      ${tipps.map((t) => `<p>${t}</p>`).join('')}</div>` : '';

    // --- Sparplan ---
    const z = p.ziel || {};
    const ziel = Number(z.monat) || 0, zielBetrag = Number(z.betrag) || 0;
    const variabelArten = ['kauf', 'restaurant', 'freizeit', 'lebenshaltung'];
    const varMonat = imZeitraum.filter(({ g }) => g.richtung === 'ausgabe' && variabelArten.includes(g.art)).reduce((s, x) => s + x.g.betrag, 0) / nMonate;
    const moeglich = Math.max(0, uebrig) + oeGespart + wegMonat + varMonat * 0.1;
    const basis = oeGespart + wegMonat;
    const fort = ziel ? Math.min(100, (oeGespart / ziel) * 100) : 0;
    const bisZiel = zielBetrag && moeglich > 0 ? Math.ceil(Math.max(0, zielBetrag - (Number(z.schon) || 0)) / Math.max(1, ziel || moeglich)) : 0;
    $('db-spar').innerHTML = `
      <form class="db-form db-spar-form" id="db-ziel">
        <label>Sparziel pro Monat<input name="monat" type="number" min="0" step="10" value="${ziel || ''}" placeholder="z. B. 500"></label>
        <label>Wofür (optional)<input name="name" maxlength="40" value="${esc(z.name || '')}" placeholder="z. B. Haus Kroatien"></label>
        <label>Zielbetrag €<input name="betrag" type="number" min="0" step="100" value="${zielBetrag || ''}" placeholder="z. B. 10000"></label>
        <label>Schon gespart €<input name="schon" type="number" min="0" step="100" value="${Number(z.schon) || ''}" placeholder="0"></label>
      </form>
      ${ziel ? `<div class="db-fort"><div class="db-fort-kopf"><span>Bisher Ø gespart</span><b>${eur(oeGespart)} von ${eur(ziel)}</b></div><div class="db-z-balken"><i style="width:${Math.max(2, fort)}%"></i></div>
        <small class="muted">${oeGespart >= ziel ? '✅ Ziel erreicht – weiter so!' : `Es fehlen ${eur(ziel - oeGespart)} im Monat.`}</small></div>` : ''}
      <div class="db-spar-liste">
        <div><span>Aufs Sparkonto gebucht (Ø)</span><b>${eur(oeGespart)}</b></div>
        <div><span>Rest auf dem Girokonto (Ø)</span><b>${uebrig >= 0 ? eur(uebrig) : '− ' + eur(-uebrig)}</b></div>
        <div><span>Abos, die du nicht brauchst</span><b>+ ${eur(wegMonat)}</b></div>
        <div><span>10 % weniger bei Einkäufen, Lebensmitteln, Restaurants, Freizeit</span><b>+ ${eur(varMonat * 0.1)}</b></div>
        <div class="db-spar-summe"><span>Möglich pro Monat</span><b>${eur(moeglich)}</b></div>
      </div>
      ${zielBetrag ? `<p class="db-unter">${esc(z.name || 'Ziel')}: ${EUR0.format(zielBetrag)} – ${bisZiel ? `bei ${eur(ziel || moeglich)} im Monat in etwa <b>${bisZiel} Monat${bisZiel === 1 ? '' : 'en'}</b> (${(() => { const d = new Date(); d.setMonth(d.getMonth() + bisZiel); return MONATE[d.getMonth()] + ' ' + d.getFullYear(); })()})` : 'schon erreicht 🎉'}.</p>` : ''}
      ${uebrig < 0 ? `<p class="db-unter db-minus">Im Schnitt geht ${eur(-uebrig)} mehr raus als reinkommt${basis ? '' : ''} – zuerst die größten Posten unter „Wofür geht Geld“ ansehen.</p>` : ''}
      <p class="muted db-unter" id="db-plan-status"></p>`;

    // --- Eigene Konten & Umbuchungen ---
    $('db-eigen').innerHTML = gruppen.map((gr) => {
      const name = p.namen[gr.key] || `${gr.name} ${gr.rein ? '←' : '→'} ${gr.bank}`;
      const letzte = gr.l.map((x) => x.b.datum).sort().pop();
      return `<details class="db-eigen"><summary><span class="db-r-name"><b>${esc(name)}</b><span class="muted">${gr.l.length}× ${gr.rein ? 'eingegangen' : 'überwiesen'} · zuletzt ${de(letzte)}${istSparen(gr, p) ? ' · 💰 zählt als Sparen' : ''}</span></span>
          <span class="db-r-wert"><span class="${gr.rein ? 'db-plus' : ''}">${gr.rein ? '+ ' : '− '}${eur(gr.summe)}</span></span></summary>
        <div class="db-eigen-knoepfe">${!gr.rein && !gr.kredit ? `<label class="db-check"><input type="checkbox" data-sparen="${esc(gr.key)}"${istSparen(gr, p) ? ' checked' : ''}> zählt als Sparen (z. B. Tagesgeld)</label>` : ''}
          <button class="btn-klein" data-umname="${esc(gr.key)}" data-alt="${esc(name)}">✏️ Benennen</button></div>
        <table class="db-tab">${gr.l.slice().sort((a, b) => b.b.datum.localeCompare(a.b.datum)).map((x) => `<tr><td>${de(x.b.datum)}</td><td>${esc(zweck(x.b) || x.b.umsatzart || '')}</td><td>${eur(x.b.betrag)}</td></tr>`).join('')}</table></details>`;
    }).join('') || '<p class="muted db-nix">Keine Umbuchungen zwischen eigenen Konten im gewählten Zeitraum.</p>';

    // --- Bedienung ---
    const scr = $('screen-dashboard');
    scr.querySelectorAll('[data-fix]').forEach((c) => c.addEventListener('change', () => planSetzen((q) => { q.fix[c.dataset.fix] = c.checked; })));
    scr.querySelectorAll('[data-weg]').forEach((b) => b.addEventListener('click', () => planSetzen((q) => { if (q.weg[b.dataset.weg]) delete q.weg[b.dataset.weg]; else q.weg[b.dataset.weg] = true; })));
    scr.querySelectorAll('[data-sparen]').forEach((c) => c.addEventListener('change', () => planSetzen((q) => { q.sparen[c.dataset.sparen] = c.checked; })));
    scr.querySelectorAll('[data-umname]').forEach((b) => b.addEventListener('click', () => {
      const n = prompt('Name für dieses Konto (z. B. Tagesgeld):', b.dataset.alt);
      if (n !== null) planSetzen((q) => { if (n.trim()) q.namen[b.dataset.umname] = n.trim().slice(0, 40); else delete q.namen[b.dataset.umname]; });
    }));
    scr.querySelectorAll('[data-extra-weg]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); planSetzen((q) => { q.extra.splice(Number(b.dataset.extraWeg), 1); }); }));
    $('db-extra').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target), betrag = Number(f.get('betrag'));
      if (!(betrag > 0)) return;
      planSetzen((q) => { q.extra.push({ name: String(f.get('name')).trim().slice(0, 40), betrag, intervall: String(f.get('intervall')) }); });
    });
    $('db-ziel').addEventListener('change', (e) => {
      const f = new FormData(e.currentTarget);
      planSetzen((q) => { q.ziel = { monat: Number(f.get('monat')) || 0, name: String(f.get('name') || '').trim().slice(0, 40), betrag: Number(f.get('betrag')) || 0, schon: Number(f.get('schon')) || 0 }; });
    });
  }

  // ---------- Anzeigen ----------
  function kachel(titel, wert, unter, art, detail) {
    if (detail) return `<button type="button" class="db-kachel db-klick${art ? ' ' + art : ''}" data-detail="${detail}" title="Antippen: zeigt, was dazugehört"><div class="db-k-titel">${titel}</div><div class="db-k-wert">${wert}</div>${unter ? `<div class="db-k-unter">${unter}</div>` : ''}<span class="db-k-pfeil" aria-hidden="true">Details ›</span></button>`;
    return `<div class="db-kachel${art ? ' ' + art : ''}"><div class="db-k-titel">${titel}</div><div class="db-k-wert">${wert}</div>${unter ? `<div class="db-k-unter">${unter}</div>` : ''}</div>`;
  }

  // ---------- Detail-Fenster: zeigt, was zu einer Zahl gehört ----------
  let ctx = null;          // Stand der letzten Berechnung (Posten im gewählten Zeitraum, Abos)
  let dt = null;           // offenes Detail: { titel, posten, modus, abos }
  const MODI = [['art', 'Nach Art'], ['absender', 'Nach Absender'], ['datum', 'Nach Datum']];
  const vorz = (g) => (g.richtung === 'einnahme' ? '+ ' : '− ');
  const datumVon = (p) => p.quelle === 'konto' ? p.b.datum : (p.d.datum || (p.g.monat ? p.g.monat + '-01' : ''));

  function postenZeile(p) {
    const { d, g } = p;
    const konto = p.quelle === 'konto';
    const text = konto ? String(p.b.text || '').split(' · ').slice(0, 2).join(' · ').slice(0, 110) : (d.betreff || d.kurz || '');
    const beleg = p.beleg ? `📄 Beleg: ${esc(p.beleg.betreff || p.beleg.absender || 'Brief')}` : '';
    const marken = [konto ? '🏦 Konto' : (d.quelle === 'mail' ? '✉️ Mail' : '📄 Brief'), artName(g.art), d.person && d.person !== 'Familie' ? d.person : '', g.geschaetzt ? '≈ geschätzt' : '', beleg].filter(Boolean).join(' · ');
    const suche = konto ? (p.beleg && (p.beleg.nr || p.beleg.absender)) : (d.nr || d.absender);
    return `<div class="db-reihe db-posten"><span class="db-r-name"><b>${esc(d.absender || '?')}</b><span class="muted">${esc(text)}</span><span class="muted db-marken">${marken}</span></span>
      <span class="db-r-wert"><span class="${g.richtung === 'einnahme' ? 'db-plus' : ''}">${vorz(g)}${eur(g.betrag)}</span><small class="muted">${de(datumVon(p))}</small>${suche ? `<button class="db-link" data-archiv="${esc(suche)}" title="Brief im Archiv öffnen">📄 Archiv</button>` : ''}</span></div>`;
  }

  // Liste von Dokumenten (Post, Mails): nach Ordner gruppiert, jedes lässt sich öffnen
  const amPc = () => location.port === '47812';
  const ordnerVon = (x) => String(x.datei || '').split('/').slice(0, -1).join(' › ');
  function docEintrag(x) {
    const suche = x.nr || x.betreff || x.absender || '';
    const knoepfe = amPc()
      ? `<button type="button" class="db-link" data-pc="oeffnen" data-datei="${esc(x.datei)}">📄 Öffnen</button><button type="button" class="db-link" data-pc="zeigen" data-datei="${esc(x.datei)}">📂 Ordner</button>`
      : `<button type="button" class="db-link" data-archiv="${esc(suche)}">📄 Archiv</button>`;
    return `<div class="db-reihe db-posten"><span class="db-r-name"><b>${esc(x.absender || '?')}</b><span class="muted">${esc(x.betreff || x.kurz || '')}</span>
      <span class="muted db-marken">📁 ${esc(x.duplikat ? 'war schon da → _Duplikate' : ordnerVon(x))}${x.quelle === 'mail' || x.postfach ? ` · ✉️ ${esc(x.postfach || 'Mail')}` : ''}</span></span>
      <span class="db-r-wert"><small class="muted">${de(x.datum)}</small>${knoepfe}</span></div>`;
  }
  function docsKoerper(docs) {
    const m = new Map();
    for (const x of docs) { const k = x.duplikat ? 'Duplikate (schon vorhanden)' : String(x.datei || '').split('/')[0]; (m.get(k) || m.set(k, []).get(k)).push(x); }
    const gruppen = [...m.entries()].sort((a, b) => b[1].length - a[1].length);
    return gruppen.map(([k, l]) => `<details class="db-gruppe"${docs.length <= 25 ? ' open' : ''}><summary><span class="db-r-name"><b>📁 ${esc(k)}</b></span><span class="db-r-wert">${l.length}</span></summary>${l.slice().sort((a, b) => String(b.datum || '').localeCompare(String(a.datum || ''))).map(docEintrag).join('')}</details>`).join('');
  }

  function detailZeigen() {
    if (!dt) return;
    const box = $('db-detail');
    if (dt.docs) {
      box.innerHTML = `<div class="db-detail-karte" role="dialog" aria-modal="true" aria-label="${esc(dt.titel)}">
        <div class="db-detail-kopf"><div><h3>${esc(dt.titel)}</h3><p class="muted">${esc(dt.unter || '')}</p></div><button class="icon-btn" id="db-detail-zu" aria-label="Schließen">✕</button></div>
        <div class="db-detail-summe"><span>Anzahl</span><b>${dt.docs.length}</b></div>
        <div class="db-detail-liste">${docsKoerper(dt.docs) || '<p class="muted db-nix">Hier ist gerade nichts.</p>'}</div></div>`;
      box.hidden = false;
      document.body.classList.add('db-offen');
      box.querySelector('#db-detail-zu').focus();
      return;
    }
    const sum = (l) => l.reduce((s, p) => s + (p.g.richtung === 'einnahme' ? p.g.betrag : -p.g.betrag), 0);
    const gemischt = new Set(dt.posten.map((p) => p.g.richtung)).size > 1;
    const total = gemischt ? sum(dt.posten) : dt.posten.reduce((s, p) => s + p.g.betrag, 0);
    const text = (l) => { const s = sum(l); return gemischt ? (s >= 0 ? '+ ' : '− ') + eur(Math.abs(s)) : eur(l.reduce((a, p) => a + p.g.betrag, 0)); };
    const sortiert = (l) => l.slice().sort((a, b) => datumVon(b).localeCompare(datumVon(a)));
    let koerper;
    if (dt.modus === 'datum') koerper = sortiert(dt.posten).map(postenZeile).join('');
    else {
      const m = new Map();
      for (const p of dt.posten) {
        const k = dt.modus === 'art' ? artName(p.g.art) : (p.d.absender || '?');
        (m.get(k) || m.set(k, []).get(k)).push(p);
      }
      const gr = [...m.entries()].map(([k, l]) => [k, l, Math.abs(sum(l))]).sort((a, b) => b[2] - a[2]);
      koerper = gr.map(([k, l]) => `<details class="db-gruppe"><summary><span class="db-r-name"><b>${esc(k)}</b><span class="muted">${l.length} Posten</span></span><span class="db-r-wert">${text(l)}</span></summary>${sortiert(l).map(postenZeile).join('')}</details>`).join('');
    }
    const aboBlock = dt.abos ? `<div class="db-gruppe-abos">${dt.abos.map((a) => `<div class="db-reihe db-posten"><span class="db-r-name"><b>${esc(a.d.absender || '?')}</b><span class="muted">${esc(artName(a.g.art))} · ${eur(a.g.betrag)} ${INTERVALL_TEXT[a.g.intervall] || ''}${a.g.ausKonto ? ` · 🏦 ${a.g.anzahl}× abgebucht` : ''}</span></span><span class="db-r-wert">${eur(a.proMonat)}<small class="muted">/ Monat</small></span></div>`).join('') || '<p class="muted db-nix">Noch keine Abos erkannt.</p>'}</div>` : '';
    box.innerHTML = `<div class="db-detail-karte" role="dialog" aria-modal="true" aria-label="${esc(dt.titel)}">
      <div class="db-detail-kopf"><div><h3>${esc(dt.titel)}</h3><p class="muted">${esc(dt.unter || '')}</p></div><button class="icon-btn" id="db-detail-zu" aria-label="Schließen">✕</button></div>
      <div class="db-detail-summe"><span>${dt.abos ? 'Pro Monat' : `${dt.posten.length} Posten`}</span><b class="${gemischt ? (total >= 0 ? 'db-plus' : 'db-minus') : ''}">${dt.abos ? eur(dt.aboMonat) : (gemischt ? (total >= 0 ? '+ ' : '− ') + eur(Math.abs(total)) : eur(total))}</b></div>
      ${dt.abos ? '' : `<div class="db-seg db-detail-modi">${MODI.filter(([k]) => !dt.nur || k !== dt.nur).map(([k, t]) => `<button class="${k === dt.modus ? 'on' : ''}" data-modus="${k}">${t}</button>`).join('')}</div>`}
      <div class="db-detail-liste">${aboBlock || koerper || '<p class="muted db-nix">Nichts im gewählten Zeitraum.</p>'}</div></div>`;
    box.hidden = false;
    document.body.classList.add('db-offen');
    box.querySelector('#db-detail-zu').focus();
  }
  function detailSchliessen() { const b = $('db-detail'); if (b) { b.hidden = true; b.innerHTML = ''; } dt = null; document.body.classList.remove('db-offen'); }

  function detailOeffnen(el) {
    if (!ctx) return;
    const z = ctx.zr, l = ctx.imZeitraum;
    const art = el.dataset.detail;
    if (ctx.listen[art]) { const [titel, unter, docs] = ctx.listen[art]; dt = { titel, unter, docs, posten: [] }; }
    else if (art === 'postfach') {
      const n = el.dataset.postfach;
      dt = { titel: `${n}: geholte Mails`, unter: 'Alle Dokumente aus diesen Mails (eine Mail kann mehrere Anhänge haben) und wo sie liegen', docs: ctx.mailEingang.filter((x) => x.postfach === n), posten: [] };
    }
    else if (art === 'ein') dt = { titel: 'Einnahmen', unter: `Woher das Geld kommt · ${z}`, posten: l.filter(({ g }) => g.richtung === 'einnahme'), modus: 'art' };
    else if (art === 'aus') dt = { titel: 'Ausgaben', unter: `Wofür das Geld geht · ${z}`, posten: l.filter(({ g }) => g.richtung === 'ausgabe'), modus: 'art' };
    else if (art === 'saldo') dt = { titel: 'Saldo', unter: `Einnahmen minus Ausgaben · ${z}`, posten: l, modus: 'datum' };
    else if (art === 'abos') dt = { titel: 'Abos & Verträge', unter: 'Laufende Zahlungen, auf den Monat umgerechnet', posten: [], abos: ctx.abos, aboMonat: ctx.aboMonat };
    else if (art === 'art') {
      const r = el.dataset.richtung;
      dt = { titel: artName(el.dataset.art), unter: `${r === 'einnahme' ? 'Einnahmen' : 'Ausgaben'} · ${z}`, posten: l.filter(({ g }) => g.richtung === r && (g.art || 'sonstiges') === el.dataset.art), modus: 'absender', nur: 'art' };
    } else if (art === 'absender') {
      dt = { titel: el.dataset.absender, unter: `Alle Zahlungen · ${z}`, posten: l.filter(({ d }) => (d.absender || '?') === el.dataset.absender), modus: 'datum' };
    } else if (art === 'monat') {
      const i = Number(el.dataset.i), mm = String(i + 1).padStart(2, '0');
      dt = { titel: `${MONATE[i]} ${jahr}`, unter: 'Einnahmen und Ausgaben des Monats', posten: l.filter(({ g }) => (g.monat || '').slice(5, 7) === mm), modus: 'art' };
    } else return;
    detailZeigen();
  }

  function chips(box, werte, aktuell, setzen) {
    box.innerHTML = werte.map(([w, t, ini]) => {
      const an = String(w) === String(aktuell);
      return `<button role="radio" aria-checked="${an}" class="${an ? 'on' : ''}" data-w="${esc(w)}">${ini ? `<i>${esc(ini)}</i>` : ''}${esc(t)}</button>`;
    }).join('');
    box.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { setzen(b.dataset.w); zeigen(); }));
  }

  function diagramm(monate) {
    const max = Math.max(1, ...monate.flatMap((m) => [m.ein, m.aus]));
    const schritt = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000].find((s) => max / s <= 4) || 100000;
    const oben = Math.ceil(max / schritt) * schritt;
    const W = Math.round(Math.max(300, $('db-diagramm').clientWidth || 640)), H = W < 480 ? 190 : 220, L = 40, R = 4, T = 10, B = 24;
    const bw = (W - L - R) / 12;
    const y = (v) => T + (H - T - B) * (1 - v / oben);
    const balken = (x, v, kl) => {
      if (!v) return '';
      const h = Math.max(2, (H - B) - y(v)), w = Math.min(14, bw * 0.32), r = Math.min(4, w / 2, h);
      // oben abgerundet, unten an der Grundlinie gerade
      return `<path class="${kl}" d="M${x},${H - B} v${-(h - r)} q0,${-r} ${r},${-r} h${w - 2 * r} q${r},0 ${r},${r} v${h - r} z"/>`;
    };
    let g = '';
    for (let v = 0; v <= oben; v += schritt) {
      g += `<line class="db-gitter" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="db-achse" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v >= 1000 ? (v / 1000).toLocaleString('de-DE') + ' T' : v}</text>`;
    }
    monate.forEach((m, i) => {
      const x0 = L + i * bw, w = Math.min(14, bw * 0.32), mitte = x0 + bw / 2;
      g += balken(mitte - w - 1, m.ein, 'db-ein') + balken(mitte + 1, m.aus, 'db-aus');
      g += `<text class="db-achse" x="${mitte}" y="${H - 6}" text-anchor="middle">${bw < 30 ? MONATE[i][0] : MONATE[i]}</text>`;
      g += `<rect class="db-treffer" data-detail="monat" data-i="${i}" x="${x0}" y="${T}" width="${bw}" height="${H - T - B}"/>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" class="db-svg" role="img" aria-label="Einnahmen und Ausgaben je Monat">${g}</svg>`;
  }

  function zeigen() {
    const archiv = window.Archiv && Archiv.aktuell();
    const konto = window.Konto && Konto.aktuell();
    const leer = $('db-leer'), inhalt = $('db-inhalt');
    const hatBriefe = archiv && archiv.dokumente && archiv.dokumente.length;
    const hatKonto = konto && konto.buchungen && konto.buchungen.length;
    if (!hatBriefe && !hatKonto) {
      const problem = window.Archiv && Archiv.problem && Archiv.problem();
      $('db-problem').textContent = problem ? '⚠️ ' + problem : ''; $('db-problem').hidden = !problem;
      leer.hidden = false; inhalt.hidden = true; return;
    }
    leer.hidden = true; inhalt.hidden = false;

    const daten = aufbereiten(archiv, konto);
    const alle = daten.posten;
    stand = { posten: alle, archiv, abgleich: daten.abgleich, personen: [...new Set(alle.map(({ d }) => d.person || 'Familie'))] };
    const jahre = [...new Set(alle.map(({ g }) => g && (g.monat || '').slice(0, 4)).filter(Boolean))].sort().reverse();
    if (jahr === null) jahr = jahre.includes(String(new Date().getFullYear())) ? new Date().getFullYear() : (jahre[0] || 'alle');
    const personen = [...new Set(alle.map(({ d }) => d.person || 'Familie'))].sort();
    chips($('db-jahre'), [...jahre.map((j) => [j, j]), ['alle', 'Alle']], jahr, (w) => { jahr = w === 'alle' ? 'alle' : Number(w); });
    $('db-personen-zeile').hidden = personen.length < 2;
    chips($('db-personen'), [['Alle', 'Alle'], ...personen.map((p) => [p, p, p.trim().charAt(0).toUpperCase()])], person, (w) => { person = w; });

    const liste = alle.filter(({ d }) => personPasst(d));
    const briefListe = liste.filter((p) => p.quelle === 'brief' && p.d.quelle !== 'konto');   // Kontoauszug-Einträge im Archiv sind keine Briefe
    const imZeitraum = liste.filter(({ g }) => g && g.zaehlt !== false && jahrPasst(g));
    const ein = imZeitraum.filter(({ g }) => g.richtung === 'einnahme').reduce((s, x) => s + x.g.betrag, 0);
    const aus = imZeitraum.filter(({ g }) => g.richtung === 'ausgabe').reduce((s, x) => s + x.g.betrag, 0);
    // Abos: aus dem Konto erkannte zuerst; Brief-Abos nur, wenn das Konto sie nicht schon hat (gleicher Betrag)
    const ausKonto = daten.kontoAbos.filter(({ d }) => personPasst(d)).map(({ d, g }) => ({ d, g, proMonat: g.betrag * (PRO_MONAT[g.intervall] || 0) }));
    const abos = ausKonto.concat(abosVon(briefListe).filter((a) => !ausKonto.some((k) => Math.abs(k.g.betrag - a.g.betrag) <= a.g.betrag * 0.02)))
      .sort((a, b) => b.proMonat - a.proMonat);
    const aboMonat = abos.reduce((s, a) => s + a.proMonat, 0);
    // Offen: Frist/Kündigungsdatum (auch „… bis 15.01.2027“ im Text „Was tun“) – und rote Briefe ohne Datum („bald“)
    const offen = briefListe.filter(({ d }) => !d.erledigt && (fristVon(d) ? fristVon(d) >= heute() : d.ampel === 'rot'));
    const garantien = briefListe.filter(({ d }) => d.garantie_bis && d.garantie_bis >= heute()).sort((a, b) => a.d.garantie_bis.localeCompare(b.d.garantie_bis));
    const geschaetzt = imZeitraum.filter(({ g }) => g.geschaetzt).length;
    const anzahl = (l) => {
      const k = l.filter((p) => p.quelle === 'konto').length, b = l.length - k;
      return [k ? `${k} Buchung${k === 1 ? '' : 'en'}` : '', b ? `${b} Brief${b === 1 ? '' : 'e'}` : ''].filter(Boolean).join(' · ') || '—';
    };

    $('db-kacheln').innerHTML =
      kachel('Einnahmen', eur(ein), anzahl(imZeitraum.filter(({ g }) => g.richtung === 'einnahme')), 'ein', 'ein') +
      kachel('Ausgaben', eur(aus), anzahl(imZeitraum.filter(({ g }) => g.richtung === 'ausgabe')), 'aus', 'aus') +
      kachel('Saldo', (ein - aus >= 0 ? '+ ' : '− ') + eur(Math.abs(ein - aus)), jahr === 'alle' ? 'alle Jahre' : 'im Jahr ' + jahr, '', 'saldo') +
      kachel('Abos & Verträge', eur(aboMonat) + '<small>pro Monat</small>', abos.length ? `${abos.length} laufend · ${EUR0.format(aboMonat * 12)} im Jahr` : 'noch keine erkannt', '', 'abos');
    ctx = { imZeitraum, abos, aboMonat, zr: jahr === 'alle' ? 'alle Jahre' : String(jahr), listen: {}, mailEingang: (archiv && archiv.mail_eingang) || [] };
    // Post & Dokumente
    const mailN = briefListe.filter(({ d }) => d.quelle === 'mail').length;
    const rot = briefListe.filter(({ d }) => d.ampel === 'rot' && !d.erledigt).length;
    const docs = (l) => l.map((p) => p.d);
    const postMails = briefListe.filter(({ d }) => d.quelle === 'mail');
    Object.assign(ctx.listen, {
      offen: ['Offene Fristen', 'Mit Frist oder dringend', docs(offen)],
      garantien: ['Garantien aktiv', 'Noch nicht abgelaufen', docs(garantien)],
      alle: ['Alle Dokumente', 'Nach Ordner – antippen zum Aufklappen', docs(briefListe)],
      rot: ['Zu erledigen', 'Rot markiert und noch offen', docs(briefListe.filter(({ d }) => d.ampel === 'rot' && !d.erledigt))],
      mails: ['E-Mail-Dokumente', 'Alles, was per Mail kam', docs(postMails)],
      mailrot: ['Mails: zu erledigen', 'Rot markiert und noch offen', docs(postMails.filter(({ d }) => d.ampel === 'rot' && !d.erledigt))],
      mailfrist: ['Mails mit Frist', 'Aus Mails', docs(offen.filter(({ d }) => d.quelle === 'mail'))],
    });
    $('db-post-kacheln').innerHTML =
      kachel('Offene Fristen', String(offen.length), offen.length ? (offen.some(({ d }) => fristVon(d)) ? 'nächste ' + de(offen.map(({ d }) => fristVon(d)).filter(Boolean).sort()[0]) : 'bald erledigen') : 'alles erledigt', '', 'offen') +
      kachel('Garantien aktiv', String(garantien.length), garantien.length ? 'nächste endet ' + de(garantien[0].d.garantie_bis) : '—', '', 'garantien') +
      kachel('Dokumente', String(briefListe.length), `${briefListe.length - mailN} Briefe/Scans · ${mailN} Mails`, '', 'alle') +
      kachel('Zu erledigen', String(rot), rot ? '🔴 wichtig' : 'nichts Dringendes', '', 'rot');
    $('db-sprung-geld').textContent = `${aus >= ein ? '− ' : '+ '}${EUR0.format(Math.abs(ein - aus))} Saldo · ${abos.length} Abos`;
    $('db-sprung-post').textContent = `${offen.length} offen · ${briefListe.length - mailN} Briefe`;
    // Neueste = zuletzt eingegangen (nicht Briefdatum): ein alter Brief, heute gescannt oder gemailt, steht oben
    const neueste = (l) => l.slice().sort((a, b) => (b.d.abgelegt || '').localeCompare(a.d.abgelegt || '') || (a.d.quelle === 'ordner') - (b.d.quelle === 'ordner') || (b.d.datum || '').localeCompare(a.d.datum || '')).slice(0, 15);
    // Zeile mit Knopf „Erledigt“ daneben (bezahlt, beantwortet …)
    const mitHaken = (d, zeile) => `<div class="db-haken-zeile${d.erledigt ? ' abgehakt' : ''}">${zeile}${window.Archiv ? Archiv.hakenKnopf(d) : ''}</div>`;
    const docZeile = ({ d }) => mitHaken(d,
      `<button class="db-reihe" data-suche="${esc(d.nr || d.betreff || d.absender || '')}"><span class="db-r-name"><b>${d.erledigt ? '✅ ' : ({ rot: '🔴 ', gelb: '🟡 ', gruen: '🟢 ' })[d.ampel] || ''}${esc(d.absender || '?')}${d.person ? ` <span class="muted">· ${esc(d.person)}</span>` : ''}</b><span class="muted">${esc(d.betreff || d.kurz || '')}${d.quelle === 'mail' ? ` · ✉️ ${esc(d.postfach || 'Mail')}` : ''}${d.erledigt ? ` · erledigt${d.erledigt_am ? ' am ' + de(d.erledigt_am) : ''}` : ''}</span></span><span class="db-r-wert"><small>${de(d.datum)}</small></span></button>`);
    $('db-neu').innerHTML = neueste(briefListe).map(docZeile).join('') || '<p class="muted db-nix">Noch keine Briefe.</p>';

    // E-Mails
    const mailListe = briefListe.filter(({ d }) => d.quelle === 'mail');
    const proPostfach = (n) => mailListe.filter(({ d }) => (d.postfach || 'Gmail') === n).length;
    const mailRot = mailListe.filter(({ d }) => d.ampel === 'rot' && !d.erledigt).length;
    $('db-mail-kacheln').innerHTML =
      kachel('E-Mail-Dokumente', String(mailN), mailN ? `${proPostfach('Yahoo')} Yahoo · ${proPostfach('Gmail')} Gmail` : 'noch keine', '', 'mails') +
      kachel('Zu erledigen', String(mailRot), mailRot ? '🔴 wichtig' : 'nichts Dringendes', '', 'mailrot') +
      kachel('Mit Frist', String(offen.filter(({ d }) => d.quelle === 'mail').length), 'aus Mails', '', 'mailfrist');
    $('db-sprung-mail').textContent = `${mailN} Mail${mailN === 1 ? '' : 's'}${mailRot ? ` · ${mailRot} 🔴` : ''}`;
    $('db-mails').innerHTML = neueste(mailListe).map(docZeile).join('') || '<p class="muted db-nix">Noch keine Mails abgelegt. Sobald ein Postfach eingerichtet ist, stehen die wichtigen Mails hier.</p>';
    postfaecherZeigen();
    ansichtZeigen();
    if (window.Kontoauszuege && Kontoauszuege.erinnern) Kontoauszuege.erinnern();
    const nKonten = hatKonto ? Object.keys(konto.konten || {}).length : 0;
    const hinweis = [nKonten ? `🏦 Mit Kontoumsätzen von ${nKonten} Konto${nKonten === 1 ? '' : 'n'} – in diesen Monaten zählt das Konto, Briefe sind Belege (nichts doppelt).` : '',
      geschaetzt ? `≈ ${geschaetzt === 1 ? '1 Betrag' : geschaetzt + ' Beträge'} aus älteren Briefen geschätzt (Kategorie und Betreff). Neue Briefe bringen genaue Angaben mit.` : ''].filter(Boolean);
    $('db-hinweis').hidden = !hinweis.length;
    $('db-hinweis').textContent = hinweis.join(' · ');

    // Monate (nur bei einem Jahr)
    const monatBox = $('db-monate-box');
    monatBox.hidden = jahr === 'alle';
    if (jahr !== 'alle') {
      const monate = Array.from({ length: 12 }, () => ({ ein: 0, aus: 0, n: 0 }));
      for (const { g } of imZeitraum) {
        const m = Number((g.monat || '').slice(5, 7)) - 1;
        if (m < 0 || m > 11) continue;
        monate[m][g.richtung === 'einnahme' ? 'ein' : 'aus'] += g.betrag; monate[m].n++;
      }
      $('db-diagramm').innerHTML = diagramm(monate);
      const tip = $('db-tip');
      const zeigeTip = (r) => {
        const i = Number(r.dataset.i), m = monate[i];
        tip.innerHTML = `<b>${MONATE[i]} ${jahr}</b><div><span class="db-punkt ein"></span>Einnahmen <b>${eur(m.ein)}</b></div><div><span class="db-punkt aus"></span>Ausgaben <b>${eur(m.aus)}</b></div><div class="muted">${m.n} Posten</div>`;
        const box = $('db-diagramm').getBoundingClientRect(), rr = r.getBoundingClientRect();
        tip.hidden = false;
        const x = Math.min(Math.max(rr.left - box.left + rr.width / 2 - tip.offsetWidth / 2, 0), box.width - tip.offsetWidth);
        tip.style.left = x + 'px';
        $('db-diagramm').querySelectorAll('.db-treffer').forEach((t) => t.classList.toggle('an', t === r));
      };
      $('db-diagramm').querySelectorAll('.db-treffer').forEach((r) => {
        r.addEventListener('mouseenter', () => zeigeTip(r));
        r.addEventListener('click', () => { zeigeTip(r); detailOeffnen(r); });
      });
      $('db-diagramm').onmouseleave = () => { tip.hidden = true; $('db-diagramm').querySelectorAll('.db-treffer.an').forEach((t) => t.classList.remove('an')); };
      $('db-tabelle').innerHTML = '<tr><th>Monat</th><th>Einnahmen</th><th>Ausgaben</th><th>Saldo</th></tr>' +
        monate.map((m, i) => (m.n ? `<tr><td>${MONATE[i]}</td><td>${eur(m.ein)}</td><td>${eur(m.aus)}</td><td>${eur(m.ein - m.aus)}</td></tr>` : '')).join('');
    }

    // Wofür / Woher – nach Art
    const nachArt = (richtung) => {
      const m = new Map();
      for (const { g } of imZeitraum) {
        if (g.richtung !== richtung) continue;
        const k = g.art || 'sonstiges';
        const e = m.get(k) || { summe: 0, n: 0 };
        e.summe += g.betrag; e.n++; m.set(k, e);
      }
      const l = [...m.entries()].sort((a, b) => b[1].summe - a[1].summe);
      const top = Math.max(1, ...l.map(([, e]) => e.summe));
      return l.map(([k, e]) => `<button type="button" class="db-zeile db-klick" data-detail="art" data-art="${esc(k)}" data-richtung="${richtung}"><div class="db-z-kopf"><span>${esc(artName(k))}</span><span class="muted">${e.n}×</span><b>${eur(e.summe)}</b></div>
        <div class="db-z-balken"><i class="${richtung === 'einnahme' ? 'ein' : 'aus'}" style="width:${Math.max(2, e.summe / top * 100)}%"></i></div></button>`).join('')
        || '<p class="muted db-nix">Keine im gewählten Zeitraum.</p>';
    };
    $('db-woher').innerHTML = nachArt('einnahme');
    $('db-wofuer').innerHTML = nachArt('ausgabe');

    // Nach Absender (klickbar → Archiv)
    const abs = new Map();
    for (const p of imZeitraum) {
      const { d, g } = p;
      const k = d.absender || '?';
      const e = abs.get(k) || { ein: 0, aus: 0, l: [], arten: new Set(), brief: false };
      e[g.richtung === 'einnahme' ? 'ein' : 'aus'] += g.betrag; e.l.push(p); e.arten.add(artName(g.art));
      if (p.quelle === 'brief' || p.beleg) e.brief = true;
      abs.set(k, e);
    }
    $('db-absender').innerHTML = [...abs.entries()].sort((a, b) => (b[1].ein + b[1].aus) - (a[1].ein + a[1].aus)).slice(0, 20).map(([k, e]) =>
      `<button class="db-reihe" data-detail="absender" data-absender="${esc(k)}"><span class="db-r-name"><b>${esc(k)}</b><span class="muted">${anzahl(e.l)} · ${esc([...e.arten].join(', '))}${e.brief ? ' · 📄' : ''}</span></span>
        <span class="db-r-wert">${e.ein ? `<span class="db-plus">+ ${eur(e.ein)}</span>` : ''}${e.aus ? `<span>− ${eur(e.aus)}</span>` : ''}</span></button>`).join('')
      || '<p class="muted db-nix">Keine Beträge im gewählten Zeitraum.</p>';

    // Abos
    const pl = plan();
    $('db-abos').innerHTML = abos.map((a) => {
      const { d, g, proMonat } = a;
      const bis = d.felder && d.felder.kuendbar_bis;
      const weg = !!pl.weg[aboSchl(a)];
      return `<div class="db-reihe db-abo${weg ? ' weg' : ''}"><span class="db-r-name"><b>${esc(d.absender || '?')}${!g.ausKonto ? ` <button class="db-link" data-suche="${esc(d.absender || '')}" title="Briefe im Archiv">📄</button>` : ''}</b><span class="muted">${esc(g.art ? artName(g.art) : '')}${istFix(a, pl) ? ' · 📌 Fixkosten' : ''}${g.ausKonto ? ` · 🏦 ${g.anzahl}× abgebucht, zuletzt ${de(d.datum)}` : ''}${g.vorher && g.betrag > g.vorher ? ` · <span class="db-teurer">📈 war ${eur(g.vorher)}</span>` : ''}${d.felder && d.felder.kuendigungsfrist ? ' · Kündigung: ' + esc(d.felder.kuendigungsfrist) : ''}${bis ? ' · kündbar bis ' + de(bis) : ''}${g.geschaetzt ? ' · geschätzt' : ''}</span></span>
        <span class="db-r-wert"><span>${eur(g.betrag)} <small>${INTERVALL_TEXT[g.intervall] || ''}</small></span>${proMonat && g.intervall !== 'monatlich' ? `<small class="muted">≈ ${eur(proMonat)} / Monat</small>` : ''}</span>
        <button class="db-weg" data-weg="${esc(aboSchl(a))}" aria-pressed="${weg}" title="Zum Kündigen vormerken">${weg ? '✂️ Kündigen' : 'Brauche ich nicht'}</button></div>`;
    }).join('') || '<p class="muted db-nix">Noch keine Abos erkannt. Sobald ein Vertrag, eine Abo-Rechnung oder eine Abo-Mail einsortiert wird, steht sie hier – mit Betrag pro Monat und Kündigungsfrist.</p>';

    // Fristen & Garantien (die nächsten)
    $('db-fristen').innerHTML = offen.map(({ d }) => ({ d, f: fristVon(d) || '9999' })).sort((a, b) => a.f.localeCompare(b.f)).slice(0, 8).map(({ d, f }) => mitHaken(d,
      `<button class="db-reihe" data-suche="${esc(d.nr || d.absender || '')}"><span class="db-r-name"><b>${esc(d.absender || '?')}${d.person ? ` <span class="muted">· ${esc(d.person)}</span>` : ''}</b><span class="muted">${esc(d.betreff ? d.betreff + (d.was_tun ? ' – ' + d.was_tun : '') : d.was_tun || '')}</span></span><span class="db-r-wert">${f === '9999' ? '🔴 bald' : '⏰ ' + de(f)}</span></button>`)).join('')
      || '<p class="muted db-nix">Keine offenen Fristen.</p>';
    $('db-garantien').innerHTML = garantien.slice(0, 5).map(({ d }) =>
      `<button class="db-reihe" data-suche="${esc(d.nr || d.absender || '')}"><span class="db-r-name"><b>${esc((d.felder && d.felder.produkt) || d.betreff || '?')}</b><span class="muted">${esc(d.absender || '')}</span></span><span class="db-r-wert">🛡️ ${de(d.garantie_bis)}</span></button>`).join('')
      || '<p class="muted db-nix">Keine laufenden Garantien.</p>';

    // Quellen
    const mails = briefListe.filter(({ d }) => d.quelle === 'mail').length;
    $('db-quellen').textContent = `${briefListe.length} Dokumente · ${briefListe.length - mails} Briefe/Scans · ${mails} aus E-Mails${archiv && archiv.stand ? ' · Stand ' + new Date(archiv.stand).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : ''}`;

    // Ein Monat im Schnitt, Fixkosten, Sparplan, Abo-Check, eigene Umbuchungen
    const umbuch = (daten.umbuchListe || []).filter((p) => personPasst(p.d) && jahrPasst(p.g));
    zeigePlan({ ein, aus, abos, imZeitraum, umbuch, nMonate: monateIn(imZeitraum.concat(umbuch)) });

    // Steuer: was man absetzen kann (Briefe, Mails, Konto) – Entscheidungen stehen im Plan
    if (window.Steuer) Steuer.zeigen({ liste, jahr, plan: plan(), planSetzen });
    if (window.Fehlt) Fehlt.zeigen();

    $('screen-dashboard').querySelectorAll('[data-suche]').forEach((b) => { if (!b.closest('#db-steuer')) b.addEventListener('click', () => Archiv.suchen(b.dataset.suche)); });
  }

  // Zeile oben: wie alt sind die Daten auf diesem Gerät? (nach „Aktualisieren“ kurz das Ergebnis)
  let standUhr = 0;
  function standZeigen(text, fehler) {
    const z = $('db-stand'), a = window.Archiv && Archiv.aktuell(), k = window.Konto && Konto.aktuell();
    z.classList.toggle('fehler', !!fehler);
    if (text) { z.textContent = fehler ? '⚠️ ' + text : text; z.hidden = false; return; }
    const teile = [];
    if (a && a.stand) teile.push('Post vom ' + new Date(a.stand).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }));
    const b = k && k.buchungen && k.buchungen.length ? k.buchungen.reduce((m, x) => (x.datum > m ? x.datum : m), '') : '';
    teile.push(b ? 'Konto bis ' + de(b).slice(0, 6) : 'ohne Konto');
    z.hidden = !(a || b);
    z.textContent = teile.join(' · ');
  }

  async function oeffnen() {
    Weg.zu('screen-dashboard');
    zeigen(); standZeigen();
    await Promise.all([window.Archiv && Archiv.aktualisieren(), window.Konto && Konto.aktualisieren(), postfaecherLaden()]);
    zeigen(); standZeigen();
  }

  function init() {
    $('btn-dashboard').addEventListener('click', oeffnen);
    // Detail-Fenster (Einnahmen/Ausgaben/Saldo/Abos, Art, Absender, Monat antippen)
    const fenster = document.createElement('div');
    fenster.id = 'db-detail'; fenster.className = 'db-detail'; fenster.hidden = true;
    document.body.appendChild(fenster);
    $('screen-dashboard').addEventListener('click', async (e) => {
      const h = e.target.closest('[data-haken]');
      if (!h) return;
      h.disabled = true;
      let fehler = '';
      try { await Archiv.erledigtSetzen(h.dataset.haken, h.getAttribute('aria-pressed') !== 'true'); } catch (err) { fehler = err.message; }
      zeigen();
      if (fehler) { $('db-hinweis').hidden = false; $('db-hinweis').textContent = '⚠️ ' + fehler; $('db-hinweis').scrollIntoView({ block: 'center' }); }
    });
    $('screen-dashboard').addEventListener('click', (e) => {
      const el = e.target.closest('[data-detail]');
      if (el && !el.classList.contains('db-treffer')) detailOeffnen(el);
    });
    fenster.addEventListener('click', (e) => {
      if (e.target === fenster || e.target.closest('#db-detail-zu')) return detailSchliessen();
      const m = e.target.closest('[data-modus]');
      if (m && dt) { dt.modus = m.dataset.modus; detailZeigen(); return; }
      const pc = e.target.closest('[data-pc]');
      if (pc) { Archiv.pc(pc.dataset.datei, pc.dataset.pc === 'oeffnen'); return; }
      const a = e.target.closest('[data-archiv]');
      if (a) {
        const q = a.dataset.archiv, offen = dt, oben = (fenster.querySelector('.db-detail-liste') || {}).scrollTop || 0;
        const auf = [...fenster.querySelectorAll('details')].map((x) => x.open);   // aufgeklappte Gruppen merken
        detailSchliessen();
        Archiv.suchen(q, () => {
          dt = offen; detailZeigen();
          fenster.querySelectorAll('details').forEach((x, i) => { x.open = !!auf[i]; });
          const l = fenster.querySelector('.db-detail-liste'); if (l) l.scrollTop = oben;
        });
      }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && dt) detailSchliessen(); });
    $('db-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-ansicht]'); if (!b) return;
      ansicht = b.dataset.ansicht; try { localStorage.setItem('postfix-db-ansicht', ansicht); } catch { /* */ }
      ansichtZeigen(); $('db-tabs').scrollIntoView({ block: 'nearest' });
    });
    $('db-zurueck').addEventListener('click', Weg.zurueck);
    // Live: solange das Dashboard offen ist, am PC alle 30 Sekunden neu holen
    setInterval(async () => {
      if (location.port !== '47812' || dt || document.hidden || !$('screen-dashboard').classList.contains('active') || !window.Archiv) return;
      const vorher = (Archiv.aktuell() || {}).stand;
      await Promise.all([Archiv.aktualisieren(), postfaecherLaden()]);
      if ((Archiv.aktuell() || {}).stand !== vorher) { zeigen(); standZeigen(); }
    }, 30000);
    let breite = 0;
    window.addEventListener('resize', () => {
      const w = $('db-diagramm').clientWidth;
      if ($('screen-dashboard').classList.contains('active') && w && Math.abs(w - breite) > 20) { breite = w; zeigen(); }
    });
    Archiv.knopfAktualisieren($('db-datei'), (text, fehler) => {
      zeigen(); standZeigen(text, fehler);
      clearTimeout(standUhr); standUhr = setTimeout(() => standZeigen(), fehler ? 15000 : 5000);
    });
  }

  let stand = null;   // Posten und Archiv der letzten Berechnung (für „Frag die Post“)
  window.Dashboard = { geldVon, zeigen, aufbereiten, MONATE, ART, artName, fristVon, plan, planSetzen, stand: () => stand };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
