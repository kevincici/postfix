/* POSTFIX – Ordner-Vorschlag auf dem Handy.
 * Aus dem erkannten Text (OCR) werden Absender, Kategorie, Datum und Empfänger geschätzt.
 * Was der Mensch korrigiert, merkt sich die App pro Absender (nur auf diesem Gerät). */
(function () {
  'use strict';

  const KATEGORIEN = [
    'Rechnungen', 'Bank & Finanzen', 'Versicherung & Rente', 'Behörden & Steuern', 'Schule & Kinder',
    'Gesundheit & Rezepte', 'Wohnen & Verträge', 'Belege & Garantien', 'Arbeit', 'Kroatien',
    'Kochrezepte', 'Werbung', 'Schreiben & Sonstiges',
  ];

  // Bekannte Absender: Suchwörter → Name + Kategorie (Reihenfolge = Vorrang)
  const ABSENDER = [
    [/deutsche\s+rentenversicherung|\bdrv\b/i, 'Deutsche Rentenversicherung', 'Versicherung & Rente'],
    [/stadtwerke\s+m[üu]nchen|\bswm\b/i, 'Stadtwerke München', 'Rechnungen'],
    [/commerzbank/i, 'Commerzbank', 'Bank & Finanzen'],
    [/sparkasse/i, 'Sparkasse', 'Bank & Finanzen'],
    [/comdirect/i, 'comdirect', 'Bank & Finanzen'],
    [/\bing[\s-]diba\b|\bing\s+deutschland\b/i, 'ING', 'Bank & Finanzen'],
    [/\bdkb\b|deutsche\s+kreditbank/i, 'DKB', 'Bank & Finanzen'],
    [/volksbank|raiffeisenbank/i, 'Volksbank', 'Bank & Finanzen'],
    [/deutsche\s+bank/i, 'Deutsche Bank', 'Bank & Finanzen'],
    [/hypovereinsbank|unicredit/i, 'HypoVereinsBank', 'Bank & Finanzen'],
    [/paypal/i, 'PayPal', 'Bank & Finanzen'],
    [/\bn26\b/i, 'N26', 'Bank & Finanzen'],
    [/finanzamt/i, 'Finanzamt', 'Behörden & Steuern'],
    [/familienkasse/i, 'Familienkasse', 'Behörden & Steuern'],
    [/bundesagentur\s+f[üu]r\s+arbeit|jobcenter/i, 'Bundesagentur für Arbeit', 'Behörden & Steuern'],
    [/beitragsservice|ard\s*zdf/i, 'ARD ZDF Beitragsservice', 'Behörden & Steuern'],
    [/landeshauptstadt\s+m[üu]nchen|kreisverwaltungsreferat|\bkvr\b/i, 'Landeshauptstadt München', 'Behörden & Steuern'],
    [/allianz/i, 'Allianz', 'Versicherung & Rente'],
    [/\bhuk[\s-]?coburg|\bhuk\b/i, 'HUK-Coburg', 'Versicherung & Rente'],
    [/\bergo\b/i, 'ERGO', 'Versicherung & Rente'],
    [/\baxa\b/i, 'AXA', 'Versicherung & Rente'],
    [/generali/i, 'Generali', 'Versicherung & Rente'],
    [/\bdevk\b/i, 'DEVK', 'Versicherung & Rente'],
    [/techniker\s+krankenkasse|\btk\b/i, 'Techniker Krankenkasse', 'Versicherung & Rente'],
    [/\baok\b/i, 'AOK', 'Versicherung & Rente'],
    [/barmer/i, 'Barmer', 'Versicherung & Rente'],
    [/\bdak\b/i, 'DAK', 'Versicherung & Rente'],
    [/telekom/i, 'Telekom', 'Rechnungen'],
    [/vodafone/i, 'Vodafone', 'Rechnungen'],
    [/telef[oó]nica|\bo2\b/i, 'O2', 'Rechnungen'],
    [/\b1\s*&\s*1\b/i, '1&1', 'Rechnungen'],
    [/amazon/i, 'Amazon', 'Belege & Garantien'],
    [/media\s*markt/i, 'MediaMarkt', 'Belege & Garantien'],
    [/saturn/i, 'Saturn', 'Belege & Garantien'],
    [/\bhep\b|hrvatska\s+elektroprivreda/i, 'HEP', 'Kroatien'],
    [/republika\s+hrvatska|op[ćc]ina|porezna\s+uprava/i, 'Behörde Kroatien', 'Kroatien'],
  ];

  // Stichwörter → Kategorie, falls kein bekannter Absender passt
  const STICHWORTE = [
    [/republika|hrvatska|op[ćc]ina|kuna|\boib\b/i, 'Kroatien'],
    [/lohnabrechnung|gehaltsabrechnung|entgeltabrechnung|verdienstabrechnung|arbeitsvertrag|arbeitgeber/i, 'Arbeit'],
    [/grundschule|gymnasium|realschule|mittelschule|kita\b|kindergarten|elternbrief|zeugnis|klassenfahrt/i, 'Schule & Kinder'],
    [/rezept|arztpraxis|praxis\s+dr|dr\.\s*med|befund|klinik|krankenhaus|apotheke|zahnarzt|diagnose/i, 'Gesundheit & Rezepte'],
    [/kassenbon|quittung|kaufbeleg|garantie|gew[äa]hrleistung|bon[-\s]?nr|ust\.?\s*\d/i, 'Belege & Garantien'],
    [/zutaten|zubereitung|backofen|teel[öo]ffel|essl[öo]ffel|\bel\b|\btl\b|vorheizen/i, 'Kochrezepte'],
    [/steuerbescheid|einkommensteuer|steuer-?id|finanzamt|bescheid|beh[öo]rde|amt\b/i, 'Behörden & Steuern'],
    [/versicherung|police|versicherungsschein|beitragsrechnung|rente\b|renteninformation/i, 'Versicherung & Rente'],
    [/kontoauszug|kreditkarte|girokonto|\biban\b|depot|darlehen|kredit/i, 'Bank & Finanzen'],
    [/mietvertrag|hausverwaltung|nebenkosten|vertrag|k[üu]ndigung|vertragsbest[äa]tigung/i, 'Wohnen & Verträge'],
    [/rechnung|rechnungsnummer|mahnung|zahlungserinnerung|abschlag|jahresabrechnung|f[äa]llig/i, 'Rechnungen'],
    [/gewinnspiel|angebot|rabatt|gutschein|jetzt\s+bestellen|aktion/i, 'Werbung'],
  ];

  const MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];

  function lernSpeicher() {
    try { return JSON.parse(localStorage.getItem('postfix-gelernt') || '{}'); } catch { return {}; }
  }
  function schluessel(absender) { return (absender || '').toLowerCase().replace(/[^a-zäöüß0-9]/g, ''); }

  function datum(text, ersatz) {
    const z = (n) => String(n).padStart(2, '0');
    const kandidaten = [];
    let m;
    const re1 = /\b(\d{1,2})\.\s?(\d{1,2})\.\s?(20\d{2})\b/g;
    while ((m = re1.exec(text))) kandidaten.push({ pos: m.index, d: `${m[3]}-${z(m[2])}-${z(m[1])}` });
    const re2 = new RegExp(`\\b(\\d{1,2})\\.\\s*(${MONATE.join('|')})\\s+(20\\d{2})\\b`, 'gi');
    while ((m = re2.exec(text))) kandidaten.push({ pos: m.index, d: `${m[3]}-${z(MONATE.indexOf(m[2].toLowerCase()) + 1)}-${z(m[1])}`, prio: 1 });
    // ausgeschriebene Daten ("13. November 2026") sind meist das Briefdatum
    kandidaten.sort((a, b) => (b.prio || 0) - (a.prio || 0) || a.pos - b.pos);
    const heute = new Date();
    const gueltig = kandidaten.find((k) => { const t = new Date(k.d); return !isNaN(t) && t <= new Date(heute.getTime() + 86400000 * 31) && t.getFullYear() > 2000; });
    return gueltig ? gueltig.d : ersatz || `${heute.getFullYear()}-${z(heute.getMonth() + 1)}-${z(heute.getDate())}`;
  }

  function person(text) {
    const m = /\b(Herrn?|Frau)\s+(?:Dr\.\s+)?([A-ZÄÖÜ][a-zäöüß]+)\s+[A-ZÄÖÜ][a-zäöüßć]+/.exec(text);
    return m ? m[2] : '';
  }

  // Unbekannter Absender: Zeile mit Firmen-/Behördenzusatz ganz oben
  function absenderAusKopf(text) {
    const zeilen = text.split('\n').map((z) => z.trim()).filter(Boolean).slice(0, 12);
    for (const z of zeilen) {
      const m = /^(.{3,40}?)\s*(GmbH|AG|KG|e\.\s?V\.|SE|mbH|Bank|Versicherung|Amt|Schule|Praxis)\b/.exec(z);
      if (m) return (m[1] + ' ' + m[2]).replace(/\s+(GmbH|AG|KG|SE|mbH|e\.\s?V\.)$/, '').replace(/[·•|,].*$/, '').trim();
    }
    return '';
  }

  function sauber(s) { return s.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim(); }

  /** Vorschlag für eine Ablage: { kategorie, absender, datum, person, dateiname, gelernt }
   *  opt.datum: Datum, falls im Text keins steht (z. B. aus dem Namen einer hochgeladenen Datei) */
  function vorschlag(text, opt) {
    text = text || '';
    let absender = '', kategorie = '';
    for (const [re, name, kat] of ABSENDER) if (re.test(text)) { absender = name; kategorie = kat; break; }
    if (!absender) absender = absenderAusKopf(text);
    if (!kategorie) for (const [re, kat] of STICHWORTE) if (re.test(text)) { kategorie = kat; break; }
    // Bescheid einer bekannten Bank etc. bleibt in der Absender-Kategorie; Werbung nur ohne Fachbezug
    if (!kategorie) kategorie = 'Schreiben & Sonstiges';
    const gelernt = lernSpeicher()[schluessel(absender)];
    if (gelernt) { kategorie = gelernt.kategorie; absender = gelernt.absender || absender; }
    absender = sauber(absender);
    const d = datum(text, opt && opt.datum), p = person(text);
    const teile = [d, absender ? absender.replace(/\s+/g, '-') : 'Brief', p].filter(Boolean);
    return { kategorie, absender, datum: d, person: p, dateiname: sauber(teile.join('_')) + '.pdf', gelernt: !!gelernt };
  }

  /** Korrektur des Menschen merken: dieser Absender gehört künftig hierhin */
  function merken(erkannterAbsender, kategorie, absender) {
    if (!erkannterAbsender) return;
    const g = lernSpeicher();
    g[schluessel(erkannterAbsender)] = { kategorie, absender };
    try { localStorage.setItem('postfix-gelernt', JSON.stringify(g)); } catch { /* egal */ }
  }

  window.Classify = { KATEGORIEN, vorschlag, merken };
})();
