/* POSTFIX – Fehlt etwas?: meldet, wenn Erwartetes ausbleibt oder etwas offen ist.
 *  1) Regelmäßige Zahlungseingänge im Konto (Gehalt, Kindergeld, Rente …), die diesen Monat nicht kamen
 *  2) Regelmäßige Post (Nebenkostenabrechnung jährlich, Gehaltsabrechnung monatlich …), die ausbleibt
 *  3) Rechnungen/Briefe mit Betrag, zu denen im Konto nie eine Zahlung zu finden ist
 *  4) Regelmäßige Abbuchungen (Miete, Versicherung, Kredit …), die fehlen
 * Alles wird nur auf diesem Gerät aus Archiv und Kontobuchungen gerechnet. Jeder Hinweis lässt sich mit „Passt so“ ausblenden
 * (gespeichert im Plan: plan.fehlt). Es sind Hinweise, keine Beweise – das Konto ist nur so aktuell wie der letzte Kontoauszug. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
  const eur = (n) => EUR.format(n || 0);
  const de = (i) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(i || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
  const heute = () => new Date().toISOString().slice(0, 10);
  const tage = (a, b) => Math.round((new Date(a) - new Date(b)) / 864e5);
  const plusTage = (iso, n) => { const d = new Date(iso); d.setDate(d.getDate() + Math.round(n)); return d.toISOString().slice(0, 10); };
  const MONATSN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const monatName = (iso) => MONATSN[Number(iso.slice(5, 7)) - 1] + ' ' + iso.slice(0, 4);
  const median = (l) => { const s = l.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const woerter = (t) => String(t || '').toLowerCase().replace(/[^a-zäöüß ]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !/^(gmbh|lastschrift|gutschrift|überweisung|ueberweisung|sepa|kartenzahlung|dauerauftrag|basislastschrift|rechnung|abrechnung)$/.test(w));
  const MONATSWORT = /januar|februar|märz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember/g;
  const FIX_ARTEN = ['wohnen', 'kredit', 'versicherung', 'energie', 'telefon'];
  const IGNORIERT = /^(Werbung|Unklar|_Duplikate|Kontoauszüge)$/i;

  // Rhythmus erkennen: Abstände in Tagen → monatlich / vierteljährlich / jährlich (sonst null)
  function rhythmus(daten) {
    const d = daten.slice().sort();
    if (d.length < 2) return null;
    const abst = d.slice(1).map((x, i) => tage(x, d[i]));
    const m = median(abst);
    const art = m >= 25 && m <= 35 ? ['monatlich', 30.4] : m >= 85 && m <= 95 ? ['vierteljährlich', 91] : m >= 350 && m <= 380 ? ['jährlich', 365] : null;
    if (!art) return null;
    const grenzen = { monatlich: [24, 37], vierteljährlich: [80, 100], jährlich: [340, 390] }[art[0]];
    const gut = abst.filter((x) => x >= grenzen[0] && x <= grenzen[1]).length / abst.length;
    return gut >= 0.7 ? { name: art[0], tage: art[1], letzte: d[d.length - 1], anzahl: d.length } : null;
  }

  function finden(S, plan) {
    const out = [];
    const konto = S.posten.filter((p) => p.quelle === 'konto' && !(p.g && p.g.umbuchung));
    const stand = konto.reduce((m, p) => (p.b.datum > m ? p.b.datum : m), '');   // so weit reicht das Konto
    const jetzt = heute();

    // ---- 1 + 4: wiederkehrende Buchungen, die ausbleiben ----
    if (stand) {
      const gruppen = new Map();
      for (const p of konto) {
        const roh = String(p.b.text || '').split(' · ')[0];
        const schl = p.g.richtung + '|' + (woerter(roh).slice(0, 2).join(' ') || roh.toLowerCase().slice(0, 16));
        (gruppen.get(schl) || gruppen.set(schl, []).get(schl)).push(p);
      }
      for (const [schl, l] of gruppen) {
        const einn = l[0].g.richtung === 'einnahme';
        if (l.length < (einn ? 3 : 4)) continue;
        if (!einn && !l.some((p) => FIX_ARTEN.includes(p.g.art))) continue;          // bei Ausgaben nur echte Fixkosten
        // pro Datum eine Buchung (z. B. zwei Zahlungen am selben Tag nicht als Rhythmus zählen)
        const tageListe = [...new Set(l.map((p) => p.b.datum))];
        const r = rhythmus(tageListe);
        if (!r) continue;
        const erwartet = plusTage(r.letzte, r.tage);
        const verspaetung = tage(stand, erwartet);
        if (verspaetung < 5 || tage(stand, r.letzte) > r.tage * 2.5) continue;      // noch nicht fällig / wohl beendet
        const juengste = l.slice().sort((a, b) => b.b.datum.localeCompare(a.b.datum))[0];
        const name = juengste.d.absender || String(juengste.b.text).split(' · ')[0];
        const betrag = median(l.map((p) => p.g.betrag));
        out.push({ key: 'z:' + schl, gruppe: einn ? 'geld' : 'abbuchung', schwer: einn ? 'rot' : 'gelb',
          titel: einn ? `${esc(name)}: erwartete Zahlung nicht eingegangen` : `${esc(name)}: Abbuchung fehlt`,
          sub: `${r.name}, zuletzt am ${de(r.letzte)} (${r.anzahl}× gesehen) – fällig etwa ${de(erwartet)}, der Kontostand reicht bis ${de(stand)}. ${einn ? 'Noch nicht gebucht oder Auszug fehlt?' : 'Gekündigt, geändert oder ein Problem?'}`,
          betrag: (einn ? '+ ' : '− ') + '≈ ' + eur(betrag), person: juengste.d.person, suche: '' });
      }
    }

    // ---- 2: regelmäßige Post, die ausbleibt ----
    const docs = ((S.archiv && S.archiv.dokumente) || []).filter((d) => d.datum && d.quelle !== 'konto' && !IGNORIERT.test(d.kategorie || String(d.datei || '').split('/')[0]));
    const byDok = new Map();
    for (const d of docs) {
      const betreff = String(d.betreff || '').toLowerCase().replace(MONATSWORT, ' ').replace(/\d+/g, ' ');
      const w = woerter(betreff).slice(0, 3).join(' ');
      if (!w) continue;
      const schl = woerter(d.absender).slice(0, 2).join(' ') + '|' + w + '|' + (d.person || '');
      (byDok.get(schl) || byDok.set(schl, []).get(schl)).push(d);
    }
    for (const [schl, l] of byDok) {
      const daten = [...new Set(l.map((d) => d.datum))];
      const jahre = new Set(daten.map((x) => x.slice(0, 4)));
      const r = rhythmus(daten);
      if (!r || (r.name === 'jährlich' ? jahre.size < 2 : daten.length < 4) || r.name === 'vierteljährlich' && daten.length < 4) continue;
      const erwartet = plusTage(r.letzte, r.tage);
      const spaet = tage(jetzt, erwartet);
      const schonda = docs.some((d) => d.datum > r.letzte && woerter(d.absender).slice(0, 2).join(' ') === schl.split('|')[0] && woerter(String(d.betreff || '').toLowerCase().replace(MONATSWORT, ' ').replace(/\d+/g, ' ')).slice(0, 3).join(' ') === schl.split('|')[1]);
      if (schonda || spaet < (r.name === 'monatlich' ? 10 : 21) || spaet > (r.name === 'monatlich' ? r.tage * 1.5 : 300)) continue;
      const j = l.slice().sort((a, b) => b.datum.localeCompare(a.datum))[0];
      out.push({ key: 'p:' + schl, gruppe: 'post', schwer: 'gelb',
        titel: `${esc(j.absender || '?')}: „${esc(j.betreff || '')}“ ist überfällig`,
        sub: `kam bisher ${r.name}, zuletzt am ${de(r.letzte)} (${r.anzahl}×) – erwartet etwa ${de(erwartet)}, noch nichts im Archiv. Nachfragen oder im Briefkasten/Postfach schauen.`,
        betrag: '', person: j.person, suche: j.nr || j.absender });
    }

    // ---- 3: Rechnungen/Briefe mit Betrag, aber nie im Konto bezahlt ----
    if (stand && S.abgleich && S.abgleich.fehlt) {
      for (const p of S.abgleich.fehlt) {
        const { d, g } = p;
        if (d.erledigt || !(g.betrag >= 1) || !d.datum) continue;
        if (tage(stand, d.datum) < 21) continue;                                   // zu frisch: Buchung kann noch kommen
        const ein = g.richtung === 'einnahme';
        const lastschrift = /lastschrift|abgebucht|abbuchung|wird eingezogen|einzug/i.test([d.kurz, d.was_tun, d.betreff].join(' '));
        out.push({ key: 'r:' + (d.nr || d.datei), gruppe: 'rechnung', schwer: lastschrift || ein ? 'gelb' : 'rot',
          titel: ein ? `${esc(d.absender || '?')}: erwartete Gutschrift nicht im Konto` : `${esc(d.absender || '?')}: keine Zahlung im Konto gefunden`,
          sub: `${esc(d.betreff || '')} vom ${de(d.datum)}${g.geschaetzt ? ' (Betrag geschätzt)' : ''} – ${ein ? 'bisher nicht eingegangen' : lastschrift ? 'laut Brief soll abgebucht werden, aber keine Buchung zu finden' : 'bisher nicht bezahlt – oder von einem anderen Konto/bar?'}`,
          betrag: (ein ? '+ ' : '− ') + eur(g.betrag), person: d.person, suche: d.nr || d.absender });
      }
    }
    return { treffer: out.filter((x) => !(plan.fehlt && plan.fehlt.aus && plan.fehlt.aus[x.key])), ausgeblendet: out.filter((x) => plan.fehlt && plan.fehlt.aus && plan.fehlt.aus[x.key]), stand };
  }

  const GRUPPEN = [['geld', '💶 Erwartetes Geld fehlt'], ['rechnung', '🧾 Rechnungen ohne Zahlung'], ['post', '📬 Erwartete Post fehlt'], ['abbuchung', '🔁 Abbuchung fehlt']];
  let letzte = null;

  function zeigen() {
    const S = window.Dashboard && Dashboard.stand && Dashboard.stand();
    const glocke = $('fh-glocke');
    if (!glocke) return;
    if (!S) { glocke.hidden = true; return; }
    const plan = Dashboard.plan();
    const { treffer, ausgeblendet, stand } = finden(S, plan);
    letzte = { treffer, ausgeblendet, stand };
    glocke.hidden = false;
    $('fh-zahl').hidden = !treffer.length;
    $('fh-zahl').textContent = treffer.length > 9 ? '9+' : String(treffer.length);
    $('fh-zahl').classList.toggle('rot', treffer.some((x) => x.schwer === 'rot'));
    glocke.setAttribute('aria-label', treffer.length ? `Fehlt etwas? ${treffer.length} Hinweis${treffer.length === 1 ? '' : 'e'}` : 'Fehlt etwas? Nichts offen');
    if (fenster && !fenster.hidden) fensterFuellen();
  }

  // ---------- Fenster (öffnet sich über die Glocke oben rechts) ----------
  let fenster = null;
  function fensterFuellen() {
    const { treffer, ausgeblendet, stand } = letzte;
    const unter = stand ? `Verglichen mit dem Konto bis ${de(stand)} und dem Archiv. Nur ein Hinweis – „Passt so“ blendet ihn aus.` : 'Ohne eingelesene Kontoauszüge prüft POSTFIX nur die Post. Mit Kontoauszügen erkennt es auch fehlende Zahlungen.';
    const zeile = (x) => `<div class="db-reihe fh-zeile ${x.schwer}"><span class="db-r-name"><b>${x.titel}</b><span class="muted">${esc(x.sub)}${x.person && x.person !== 'Familie' ? ' · ' + esc(x.person) : ''}</span></span>
      <span class="db-r-wert">${x.betrag ? `<span>${esc(x.betrag)}</span>` : ''}${x.suche ? `<button class="db-link" data-fh-archiv="${esc(x.suche)}" title="Im Archiv öffnen">📄</button>` : ''}</span>
      <button class="fh-ok" data-fh-aus="${esc(x.key)}">Passt so</button></div>`;
    const liste = treffer.length
      ? GRUPPEN.map(([k, t]) => { const l = treffer.filter((x) => x.gruppe === k).sort((a, b) => (a.schwer === b.schwer ? 0 : a.schwer === 'rot' ? -1 : 1)); return l.length ? `<div class="fh-gruppe">${t} (${l.length})</div>${l.map(zeile).join('')}` : ''; }).join('')
      : '<p class="fh-gut">✅ Nichts fehlt – regelmäßige Zahlungen und Post sind da, alle Rechnungen mit Betrag sind im Konto zu finden.</p>';
    const aus = ausgeblendet.length ? `<details class="db-details"><summary>Ausgeblendet (${ausgeblendet.length})</summary>${ausgeblendet.map((x) => `<div class="db-reihe fh-zeile"><span class="db-r-name"><b>${x.titel}</b></span><button class="fh-ok" data-fh-wieder="${esc(x.key)}">Wieder zeigen</button></div>`).join('')}</details>` : '';
    const n = treffer.length;
    fenster.innerHTML = `<div class="db-detail-karte" role="dialog" aria-modal="true" aria-label="Fehlt etwas?">
      <div class="db-detail-kopf"><div><h3>🔔 Fehlt etwas?</h3><p class="muted">${esc(unter)}</p></div><button class="icon-btn" data-fh-zu aria-label="Schließen">✕</button></div>
      <div class="db-detail-summe"><span>${n === 1 ? '1 Hinweis' : n + ' Hinweise'}</span></div>
      <div class="db-detail-liste">${liste}${aus}</div></div>`;
  }

  function zu() { if (fenster) { fenster.hidden = true; fenster.innerHTML = ''; } document.body.classList.remove('db-offen'); }
  function init() {
    const glocke = $('fh-glocke');
    if (!glocke) return;
    fenster = document.createElement('div');
    fenster.id = 'fh-fenster'; fenster.className = 'db-detail'; fenster.hidden = true;
    document.body.appendChild(fenster);
    glocke.addEventListener('click', () => {
      if (!letzte) zeigen();
      fensterFuellen(); fenster.hidden = false; document.body.classList.add('db-offen');
      const x = fenster.querySelector('[data-fh-zu]'); if (x) x.focus();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fenster && !fenster.hidden) zu(); });
    fenster.addEventListener('click', (e) => {
      if (e.target === fenster || e.target.closest('[data-fh-zu]')) return zu();
      const t = e.target.closest('[data-fh-aus],[data-fh-wieder],[data-fh-archiv]');
      if (!t) return;
      const feld = (p) => { p.fehlt = p.fehlt || {}; p.fehlt.aus = p.fehlt.aus || {}; return p.fehlt; };
      if (t.dataset.fhAus) Dashboard.planSetzen((p) => { feld(p).aus[t.dataset.fhAus] = true; });
      else if (t.dataset.fhWieder) Dashboard.planSetzen((p) => { delete feld(p).aus[t.dataset.fhWieder]; });
      else if (window.Archiv) { zu(); Archiv.suchen(t.dataset.fhArchiv); }
    });
  }
  window.Fehlt = { zeigen, finden };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
