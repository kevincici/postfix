/* POSTFIX – Frag die Post: eine Frage in normalen Worten („Was habe ich 2026 für die Kita bezahlt?“) wird aus dem Archiv
 * und den Kontobuchungen beantwortet – mit den Briefen/Buchungen dahinter. Läuft komplett auf diesem Gerät, ohne KI-Dienst:
 * die Frage wird nach Jahr, Monat, Person, Richtung (Ausgabe/Einnahme), Art der Frage (Summe, Frist, Garantie, Suche)
 * und Stichwörtern zerlegt. Was nicht verstanden wird, sagt sie offen – und rät nichts. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
  const eur = (n) => EUR.format(n || 0);
  const de = (i) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(i || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
  const heute = () => new Date().toISOString().slice(0, 10);
  const MONATSN = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
  const BEISPIELE = ['Was habe ich dieses Jahr für die Kita bezahlt?', 'Wie viel kostet Strom im Monat?', 'Welche Fristen laufen bald?', 'Wann endet die Garantie?'];

  const STOP = new Set(('was wie viel viele wieviel habe hab ich wir für die der das den dem des ein eine einen im in an auf zu von bei mit und oder ist sind war waren wurde wurden pro mein meine meinen meinem alle alles welche welcher welches wann gibt es gab noch nur auch mal mir mich uns zeig zeige zeigen suche finde finden bitte wo steht liegt ' +
    'bezahlt bezahlen gezahlt ausgegeben ausgeben kostet kosten insgesamt gesamt summe jahr jahre jahres dieses diesem diesen letztes letzten vorjahr monat monate monatlich brief briefe post mail mails dokument dokumente beleg belege rechnung rechnungen ' +
    'verdient bekommen erhalten einnahmen einnahme ausgaben ausgabe bald offen offene laufen läuft endet ende frist fristen garantie garantien ablauf aus dem im hat haben hatte').split(' '));
  // Wörter, die gemeint sind, aber anders im Brief stehen
  const SYN = [
    [/^(strom|energie|gas|heizung)/, ['strom', 'energie', 'stadtwerke', 'gas']],
    [/^(handy|mobilfunk|telefon|internet)/, ['handy', 'mobilfunk', 'telefon', 'internet', 'vodafone', 'telekom', 'telefonica']],
    [/^(miete|wohnung)/, ['miete', 'wohnen', 'hausverwaltung', 'wohnung']],
    [/^(auto|kfz|tank|benzin)/, ['auto', 'kfz', 'tank']],
    [/^(arzt|ärzt|apotheke|gesundheit|zahnarzt)/, ['arzt', 'gesundheit', 'apotheke', 'zahnarzt']],
    [/^(versicher)/, ['versicherung']],
    [/^(abo|streaming)/, ['abo', 'netflix', 'spotify', 'prime', 'disney']],
    [/^(gehalt|lohn)/, ['gehalt', 'lohn', 'entgelt']],
    [/^(steuer|finanzamt)/, ['steuer', 'finanzamt']],
    [/^(kinder|schule)/, ['kinder', 'schule', 'kita', 'schul']],
  ];
  const stamm = (w) => w.length > 5 ? w.replace(/(ungen|ung|en|er|es|e|n|s)$/, '') : w.replace(/(n|s)$/, '');

  // Fragen auf Kroatisch: Schlüsselwörter ins Deutsche übertragen, damit die Zerlegung unten sie versteht
  const HR_SAETZE = [
    [/ove godine|ovu godinu|ovoj godini/g, 'dieses jahr'], [/prošle godine|prošlu godinu|prošloj godini|lani/g, 'letztes jahr'],
    [/ovaj mjesec|ovog mjeseca|ovom mjesecu/g, 'diesen monat'], [/prošli mjesec|prošlog mjeseca|prošlom mjesecu/g, 'letzten monat'],
    [/mjesečno|po mjesecu|na mjesec|svaki mjesec/g, 'im monat'], [/koliko puta|koliko ima/g, 'wie viele'], [/do kada/g, 'bis wann'],
  ];
  const HR_WORT = [
    [/^koliko$/, 'wie viel'], [/^(plati[otl]?[aio]?|plaćen[oa]?|plaćam|platiti|uplati[olt]?[aio]?)$/, 'bezahlt'],
    [/^(košta|koštao|koštala|koštalo|koštaju|koštali|trošak|troškovi)$/, 'kostet'], [/^(potroši[ol]?[aio]?|potrošeno)$/, 'ausgegeben'],
    [/^(zaradi[ol]?[aio]?|primi[ol]?[aio]?|dobi[ol]?[aio]?|primljeno|prihod[ia]?)$/, 'bekommen'], [/^plać[aeu]$/, 'gehalt'],
    [/^(rok|roka|rokovi|rokova|rokove)$/, 'fristen'], [/^(istječe|istječu|ističe|ističu|isteći)$/, 'läuft ab'], [/^uskoro$/, 'bald'],
    [/^(jamstv[oau]|garancij[aeu])$/, 'garantie'], [/^struj[aeuom]*$/, 'strom'], [/^vrtić[aue]?$/, 'kita'], [/^mobitel[a]?$/, 'handy'],
    [/^(stanarin[aeu]|najam|najamnin[aeu])$/, 'miete'], [/^stan[a]?$/, 'wohnung'], [/^(liječnik[a]?|doktor[a]?)$/, 'arzt'],
    [/^ljekarn[aeu]$/, 'apotheke'], [/^osiguranj[aeu]$/, 'versicherung'], [/^pretplat[aeu]$/, 'abo'], [/^porez[ia]?$/, 'steuer'],
    [/^(djec[aeu]|škol[aeu])$/, 'kinder'], [/^račun[ai]?$/, 'rechnung'], [/^(pism[oa]|dokument[ia]?)$/, 'brief'], [/^ukupno$/, 'insgesamt'],
    [/^siječ/, 'januar'], [/^veljač/, 'februar'], [/^ožuj/, 'märz'], [/^trav/, 'april'], [/^svib/, 'mai'], [/^lip[an]/, 'juni'],
    [/^srp[an]/, 'juli'], [/^kolovoz/, 'august'], [/^ruj[an]/, 'september'], [/^listopad/, 'oktober'], [/^studen/, 'november'], [/^prosin/, 'dezember'],
    [/^(je|sam|smo|si|su|za|u|na|od|do|i|ili|li|što|sto|koji|koja|koje|kada|kad|gdje|me|mi|moj|moja|moje|sve|svi|ima|imam|bilo|bio|bila|nam|pokaži|prikaži|molim|ove|ovaj|ova|ovo|godine|godina|godinu|mjesec|mjeseca|mjesecu|se|to|ti|mene)$/, ''],
  ];
  function hrNachDe(q) {
    if (!/[čćšžđ]|\b(koliko|koji|koje|kada|platio|platila|rok|rokovi|jamstvo|vrtić|struja|godine)\b/.test(q)) return q;
    HR_SAETZE.forEach(([re, de]) => { q = q.replace(re, de); });
    return q.split(' ').map((w) => { const r = HR_WORT.find(([re]) => re.test(w)); return r ? r[1] : w; }).join(' ');
  }

  function zerlegen(frage, D) {
    const q = hrNachDe(frage.toLowerCase().replace(/[?!.,;:]/g, ' ').replace(/\s+/g, ' ').trim()).replace(/[?!.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
    const jetzt = new Date(), jahrJetzt = jetzt.getFullYear();
    let jahr = null, monat = null;
    const jm = /\b(20\d{2})\b/.exec(q);
    if (jm) jahr = Number(jm[1]);
    else if (/letztes jahr|vorjahr|letzten jahr/.test(q)) jahr = jahrJetzt - 1;
    else if (/dieses jahr|diesem jahr|heuer/.test(q)) jahr = jahrJetzt;
    const mi = MONATSN.findIndex((m) => new RegExp('\\b' + m + '\\b').test(q));
    if (mi >= 0) { jahr = jahr || jahrJetzt; monat = `${jahr}-${String(mi + 1).padStart(2, '0')}`; }
    if (/letzten monat|vormonat/.test(q)) { const d = new Date(jahrJetzt, jetzt.getMonth() - 1, 1); jahr = d.getFullYear(); monat = `${jahr}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
    else if (/diesen monat|dieses monats/.test(q)) monat = `${jahrJetzt}-${String(jetzt.getMonth() + 1).padStart(2, '0')}`, jahr = jahrJetzt;
    const namen = D.personen.filter((p) => p !== 'Familie');
    const person = namen.find((p) => new RegExp('\\b' + p.toLowerCase() + '\\b').test(q)) || null;
    const richtung = /verdient|bekommen|erhalten|einnahme|gehalt|eingang|eingenommen|reingekommen/.test(q) ? 'einnahme'
      : /bezahl|ausgegeb|gezahlt|kosten|kostet|ausgabe|zahle|gekostet/.test(q) ? 'ausgabe' : null;
    const art = {
      frist: /frist|bis wann|kündig|läuft ab|laufen ab|ablauf|endet|bald fällig|fällig/.test(q) && !/garantie/.test(q),
      garantie: /garantie|gewährleistung/.test(q),
      zahl: /wie viel|wieviel|summe|insgesamt|kosten|kostet|gekostet|bezahl|ausgegeb|gezahlt|verdient|bekommen|erhalten|einnahmen|ausgaben|zahle|zusammen/.test(q),
      anzahl: /wie viele|anzahl/.test(q),
      proMonat: /pro monat|im monat|monatlich|jeden monat/.test(q),
    };
    const roh = q.split(' ').filter((w) => w.length >= 3 && !STOP.has(w) && !/^20\d{2}$/.test(w) && !MONATSN.includes(w) && !namen.some((n) => n.toLowerCase() === w));
    const gruppen = roh.map((w) => {
      const alt = new Set([stamm(w)]);
      SYN.forEach(([re, l]) => { if (re.test(w)) l.forEach((x) => alt.add(stamm(x))); });
      return { wort: w, alt: [...alt] };
    });
    return { q, jahr, monat, person, richtung, art, gruppen };
  }

  const passt = (text, gruppen) => gruppen.every((g) => g.alt.some((a) => text.includes(a)));
  const zeitOk = (monat, f) => (!f.monat || monat === f.monat) && (!f.jahr || String(monat || '').startsWith(String(f.jahr)));
  const personOk = (p, f) => !f.person || (p || 'Familie') === f.person;

  function zeile(titel, sub, wert, datum, suche) {
    return `<div class="db-reihe db-posten"><span class="db-r-name"><b>${esc(titel)}</b><span class="muted">${esc(sub)}</span></span>
      <span class="db-r-wert">${wert ? `<span>${wert}</span>` : ''}<small class="muted">${de(datum)}</small>${suche ? `<button class="db-link" data-fr-archiv="${esc(suche)}" title="Im Archiv öffnen">📄</button>` : ''}</span></div>`;
  }
  const liste = (zeilen, n) => `<div class="fr-liste">${zeilen.slice(0, n).join('')}</div>${zeilen.length > n ? `<p class="muted db-unter">… und ${zeilen.length - n} weitere – die Frage genauer stellen (Jahr, Absender) grenzt es ein.</p>` : ''}`;

  function antworten(frage) {
    const S = window.Dashboard && Dashboard.stand && Dashboard.stand();
    if (!S) return '<p class="muted">Das Dashboard hat noch keine Daten – bitte kurz warten oder oben auf Aktualisieren tippen.</p>';
    const f = zerlegen(frage, S);
    const thema = f.gruppen.map((g) => g.wort).join(' ');
    const wann = f.monat ? `${MONATSN[Number(f.monat.slice(5, 7)) - 1]} ${f.monat.slice(0, 4)}` : f.jahr ? String(f.jahr) : 'in allen Jahren';
    const wer = f.person ? ` (${esc(f.person)})` : '';
    const art = Dashboard.artName;

    // 1) Garantien
    if (f.art.garantie) {
      const l = S.archiv.dokumente.filter((d) => d.garantie_bis && d.garantie_bis >= heute() && personOk(d.person, f) && passt(textVon(d), f.gruppen)).sort((a, b) => a.garantie_bis.localeCompare(b.garantie_bis));
      if (!l.length) return `<p class="fr-kopf">Keine laufende Garantie${thema ? ` zu „${esc(thema)}“` : ''} gefunden.</p><p class="muted fr-wie">Garantien kennt POSTFIX nur von gescannten Kaufbelegen und Garantiekarten.</p>`;
      return `<p class="fr-kopf">${l.length} laufende Garantie${l.length === 1 ? '' : 'n'}${thema ? ` zu „${esc(thema)}“` : ''} – die nächste endet am ${de(l[0].garantie_bis)}.</p>` +
        liste(l.map((d) => zeile((d.felder && d.felder.produkt) || d.betreff || d.absender, `${d.absender || ''} · 🛡️ bis ${de(d.garantie_bis)}`, '', d.datum, d.nr || d.absender)), 10);
    }
    // 2) Fristen
    if (f.art.frist) {
      const l = S.archiv.dokumente.filter((d) => !d.erledigt && Dashboard.fristVon(d) && Dashboard.fristVon(d) >= heute() && personOk(d.person, f) && passt(textVon(d), f.gruppen))
        .sort((a, b) => Dashboard.fristVon(a).localeCompare(Dashboard.fristVon(b)));
      if (!l.length) return `<p class="fr-kopf">Keine offene Frist${thema ? ` zu „${esc(thema)}“` : ''}. 🎉</p>`;
      return `<p class="fr-kopf">${l.length} offene Frist${l.length === 1 ? '' : 'en'}${thema ? ` zu „${esc(thema)}“` : ''}${wer} – die nächste am ${de(Dashboard.fristVon(l[0]))}.</p>` +
        liste(l.map((d) => zeile(d.absender || '?', `${d.betreff || ''}${d.was_tun ? ' – ' + d.was_tun : ''}`, '⏰ ' + de(Dashboard.fristVon(d)), d.datum, d.nr || d.absender)), 10);
    }
    // 3) Summen aus Konto + Briefen (so wie im Dashboard, nichts doppelt)
    const treffer = S.posten.filter((p) => p.g && p.g.zaehlt !== false && zeitOk(p.g.monat, f) && personOk(p.d.person, f) &&
      passt(haystack(p, art), f.gruppen) && (!f.richtung || p.g.richtung === f.richtung) && !p.g.umbuchung);
    if (f.gruppen.length && treffer.length) {
      const sum = (r) => treffer.filter((p) => p.g.richtung === r).reduce((s, p) => s + p.g.betrag, 0);
      const aus = sum('ausgabe'), ein = sum('einnahme');
      const monate = new Set(treffer.map((p) => p.g.monat)).size || 1;
      const teile = [];
      if (aus) teile.push(`<b>${eur(aus)}</b> ausgegeben`);
      if (ein) teile.push(`<b>${eur(ein)}</b> eingenommen`);
      const proM = f.art.proMonat ? ` Im Schnitt <b>${eur((aus || ein) / monate)}</b> pro Monat (${monate} Monat${monate === 1 ? '' : 'e'} mit Zahlungen).` : '';
      const mitBeleg = treffer.filter((p) => p.quelle === 'konto').length, brief = treffer.length - mitBeleg;
      return `<p class="fr-kopf">${wann === 'in allen Jahren' ? 'Insgesamt' : 'Im Zeitraum ' + esc(wann)} ${teile.join(' und ')} – „${esc(thema)}“${wer}.${proM}</p>
        <p class="muted fr-wie">Gerechnet aus ${treffer.length} Posten (${[mitBeleg ? mitBeleg + ' Kontobuchung' + (mitBeleg === 1 ? '' : 'en') : '', brief ? brief + ' Brief' + (brief === 1 ? '' : 'e') : ''].filter(Boolean).join(' + ')}). Briefe, die schon als Buchung im Konto stehen, zählen nicht doppelt.</p>` +
        liste(treffer.slice().sort((a, b) => datumVon(b).localeCompare(datumVon(a))).map((p) => zeile(p.d.absender || '?',
          `${p.quelle === 'konto' ? '🏦 ' : '📄 '}${art(p.g.art)} · ${String(p.quelle === 'konto' ? p.b.text : (p.d.betreff || '')).split(' · ')[0].slice(0, 70)}`,
          (p.g.richtung === 'einnahme' ? '+ ' : '− ') + eur(p.g.betrag), datumVon(p), p.beleg ? (p.beleg.nr || p.beleg.absender) : p.quelle === 'brief' ? (p.d.nr || p.d.absender) : '')), 12);
    }
    // 4) Dokumente finden
    if (f.gruppen.length) {
      const l = S.archiv.dokumente.filter((d) => d.quelle !== 'konto' && personOk(d.person, f) && zeitOk((d.datum || '').slice(0, 7), f) && passt(textVon(d), f.gruppen))
        .sort((a, b) => (b.datum || '').localeCompare(a.datum || ''));
      if (l.length) return `<p class="fr-kopf">${l.length} Dokument${l.length === 1 ? '' : 'e'} zu „${esc(thema)}“${wer} gefunden${wann === 'in allen Jahren' ? '' : ' (' + esc(wann) + ')'}.</p>
        <p class="muted fr-wie">Zu dieser Frage gibt es keine Beträge – deshalb zeige ich die Briefe selbst.</p>` +
        liste(l.map((d) => zeile(d.absender || '?', `${d.betreff || ''}${d.kurz ? ' – ' + d.kurz : ''}`, d.betrag || '', d.datum, d.nr || d.absender)), 10);
    }
    return `<p class="fr-kopf">Dazu habe ich nichts gefunden${thema ? ` – gesucht: „${esc(thema)}“` : ''}${f.jahr ? ` (${esc(wann)})` : ''}.</p>
      <p class="muted fr-wie">Tipp: kürzer und mit dem Namen aus dem Brief fragen, z. B. „Wie viel hat die Telekom 2026 gekostet?“ oder „Welche Fristen laufen bald?“. Ohne Jahr werden alle Jahre durchsucht.</p>`;
  }

  const textVon = (d) => [d.absender, d.betreff, d.kurz, d.kategorie, (d.tags || []).join(' '), Object.values(d.felder || {}).join(' ')].join(' ').toLowerCase();
  const haystack = (p, art) => (p.quelle === 'konto' ? [p.b.text, p.d.absender, art(p.g.art), p.b.kategorie] : [p.d.absender, p.d.betreff, p.d.kurz, (p.d.tags || []).join(' '), p.d.kategorie, art(p.g.art)]).join(' ').toLowerCase();
  const datumVon = (p) => p.quelle === 'konto' ? p.b.datum : (p.d.datum || (p.g.monat ? p.g.monat + '-01' : ''));

  function init() {
    const form = $('fr-form');
    if (!form) return;
    $('fr-beispiele').innerHTML = BEISPIELE.map((b) => `<button type="button">${esc(b)}</button>`).join('');
    if (matchMedia('(max-width: 600px)').matches) $('fr-eingabe').placeholder = 'Frag die Post …';
    const fragen = (text) => {
      if (!text.trim()) return;
      const box = $('fr-antwort');
      box.innerHTML = antworten(text); box.hidden = false;
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); fragen($('fr-eingabe').value); });
    $('fr-beispiele').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { $('fr-eingabe').value = b.textContent; fragen(b.textContent); } });
    $('fr-antwort').addEventListener('click', (e) => { const a = e.target.closest('[data-fr-archiv]'); if (a && window.Archiv) Archiv.suchen(a.dataset.frArchiv); });
  }
  window.Frage = { antworten, zerlegen };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
