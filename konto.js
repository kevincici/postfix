/* POSTFIX – Kontoumsätze (CSV-Export aus dem Online-Banking, z. B. Commerzbank) einlesen und merken.
 * Die CSV wird nur hier (Browser bzw. Wächter am PC) gelesen – keine KI, nichts ins Netz. Gespeichert wird:
 *   am PC  → über den Wächter: CSV in OneDrive › POSTFIX › Kontoauszüge, Buchungen in konto.json, Eintrag im Archiv
 *   sonst  → nur auf diesem Gerät (localStorage)
 * Dieselbe Datei läuft auch im Wächter (Node): module.exports.
 * Keine IBAN, keine Kontonummer: ein Konto heißt nur „…1234“ (letzte 4 Ziffern), IBANs und lange Nummern
 * werden aus den Buchungstexten entfernt. */
(function () {
  'use strict';
  const KEY = 'postfix-konto';
  const amPc = () => typeof location !== 'undefined' && location.port === '47812';
  let konto = null;
  let wartend = [];     // CSV-Dateien im Ordner Kontoauszüge, die noch zugeordnet werden müssen (nur am PC)

  // ---------- CSV lesen ----------
  function dekodieren(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, ''); }
    catch { return new TextDecoder('windows-1252').decode(buf); }       // ältere Bank-Exporte
  }

  function zeilenTeilen(text) {
    const kopf = text.split(/\r?\n/).find((z) => z.trim()) || '';
    const trenner = [';', '\t', ','].sort((a, b) => kopf.split(b).length - kopf.split(a).length)[0];
    const zeilen = []; let feld = '', zeile = [], inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { feld += '"'; i++; } else inQ = false; }
        else feld += c;
      } else if (c === '"') inQ = true;
      else if (c === trenner) { zeile.push(feld); feld = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        zeile.push(feld); feld = '';
        if (zeile.some((f) => f.trim())) zeilen.push(zeile);
        zeile = [];
      } else feld += c;
    }
    zeile.push(feld); if (zeile.some((f) => f.trim())) zeilen.push(zeile);
    return zeilen;
  }

  const SPALTEN = {
    datum: /^(buchungstag|buchungsdatum|datum|buchung)$/i,
    wert: /^(wertstellung|valuta|wertstellungsdatum)$/i,
    betrag: /^(betrag|umsatz|betrag \(eur\)|betrag in eur|betrag \(€\))$/i,
    waehrung: /^(währung|waehrung|whrg)$/i,
    text: /^(buchungstext|verwendungszweck|vorgang\/verwendungszweck|beschreibung)$/i,
    name: /^(auftraggeber|empfänger|zahlungsempfänger|zahlungspflichtiger|beguenstigter|begünstigter\/zahlungspflichtiger|name|gegenpartei|auftraggeber \/ begünstigter)$/i,
    art: /^(umsatzart|buchungsart|vorgang|transaktionsart)$/i,
    kategorie: /^(kategorie)$/i,
    eigeneIban: /^(iban kontoinhaber|iban auftragskonto|auftragskonto|eigene iban|kontonummer)$/i,
  };

  function zahl(t) {
    let s = String(t || '').trim().replace(/[^\d,.\-+]/g, '');
    if (!s) return null;
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function datumIso(t) {
    const s = String(t || '').trim();
    let m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/.exec(s);
    if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
  }

  // IBANs, Kartennummern, Mandats-/Referenznummern raus
  function textSauber(t) {
    return String(t || '')
      .replace(/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]){10,30}\b/g, '')
      .replace(/(End-to-End-Ref\.?|Mandatsref\.?|Gläubiger-ID|Glaeubiger-ID|Kundenreferenz|Kartennr\.?|Referenz)[:.]?\s*\S+/gi, '')
      .replace(/\b\d{8,}\b/g, '')
      .replace(/\s+/g, ' ').trim().slice(0, 160);
  }

  function iban4(t) { const s = String(t || '').replace(/\s/g, ''); return /\d{4}$/.test(s) ? s.slice(-4) : null; }

  /** CSV → { konto4, buchungen, von, bis, spalten } – wirft verständliche Fehler. */
  function lesen(buf) {
    const zeilen = zeilenTeilen(dekodieren(buf));
    // Kopfzeile = erste Zeile mit Datums- und Betragsspalte (manche Banken haben Vorspann-Zeilen)
    let kopfIdx = -1, sp = {};
    for (let i = 0; i < Math.min(zeilen.length, 30) && kopfIdx < 0; i++) {
      const k = zeilen[i].map((x) => x.trim().replace(/^"|"$/g, ''));
      const s = {};
      for (const [name, re] of Object.entries(SPALTEN)) { const j = k.findIndex((h) => re.test(h)); if (j >= 0) s[name] = j; }
      if (s.datum !== undefined && s.betrag !== undefined) { kopfIdx = i; sp = s; }
    }
    if (kopfIdx < 0) throw new Error('In der Datei habe ich keine Spalten „Buchungstag“ und „Betrag“ gefunden. Ist das der CSV-Export der Umsätze?');
    const buchungen = []; let konto4 = null;
    for (const z of zeilen.slice(kopfIdx + 1)) {
      const datum = datumIso(z[sp.datum]);
      const betrag = zahl(z[sp.betrag]);
      if (!datum || betrag === null) continue;                     // Summenzeilen, Vorgemerkt ohne Datum …
      if (sp.waehrung !== undefined && z[sp.waehrung] && !/^(eur|€)$/i.test(z[sp.waehrung].trim())) continue;
      if (!konto4 && sp.eigeneIban !== undefined) konto4 = iban4(z[sp.eigeneIban]);
      const roh = [sp.name !== undefined ? z[sp.name] : '', sp.text !== undefined ? z[sp.text] : ''].filter(Boolean).join(' · ');
      buchungen.push({
        datum, betrag: Math.round(betrag * 100) / 100,
        text: textSauber(roh),
        umsatzart: sp.art !== undefined ? String(z[sp.art] || '').trim().slice(0, 40) : '',
        kategorie: sp.kategorie !== undefined ? String(z[sp.kategorie] || '').trim().slice(0, 40) : '',
      });
    }
    if (!buchungen.length) throw new Error('Die Datei enthält keine lesbaren Buchungen.');
    buchungen.sort((a, b) => a.datum.localeCompare(b.datum));
    return { konto4, buchungen, von: buchungen[0].datum, bis: buchungen[buchungen.length - 1].datum, spalten: Object.keys(sp) };
  }

  // ---------- Merken ----------
  function leer() { return { version: 1, stand: null, konten: {}, buchungen: [] }; }

  /** Import übernehmen: alte Buchungen dieses Kontos im selben Zeitraum werden ersetzt → zweimal einspielen zählt nie doppelt. */
  function einspielen(k, imp, kontoId, person, name, bank) {
    k = k || leer();
    k.konten[kontoId] = { person, name: name || 'Girokonto', bank: bank || (k.konten[kontoId] && k.konten[kontoId].bank) || 'Commerzbank', importiert: new Date().toISOString().slice(0, 10),
      monate: [...new Set([...(k.konten[kontoId] && k.konten[kontoId].monate || []), ...monateZwischen(imp.von, imp.bis)])].sort() };
    k.buchungen = k.buchungen.filter((b) => !(b.konto === kontoId && b.datum >= imp.von && b.datum <= imp.bis))
      .concat(imp.buchungen.map((b) => ({ ...b, konto: kontoId })));
    k.buchungen.sort((a, b) => a.datum.localeCompare(b.datum));
    k.stand = new Date().toISOString();
    return k;
  }

  function monateZwischen(von, bis) {
    const out = []; let [j, m] = von.slice(0, 7).split('-').map(Number);
    const [jb, mb] = bis.slice(0, 7).split('-').map(Number);
    while (j < jb || (j === jb && m <= mb)) { out.push(`${j}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; j++; } }
    return out;
  }

  function lokal() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }

  async function speichern(k) {
    konto = k;
    try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* zu groß */ }
    if (!amPc()) return { ort: 'geraet' };
    const r = await fetch('/ablage/konto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(k) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.fehler || 'Speichern am PC ging nicht.');
    return { ort: 'pc' };
  }

  async function aktualisieren() {
    konto = konto || lokal();
    if (amPc()) {
      try {
        const j = await (await fetch('/ablage/konto', { cache: 'no-store' })).json();
        if (j.ok) { wartend = j.wartend || []; if (j.konto) { konto = j.konto; localStorage.setItem(KEY, JSON.stringify(konto)); } }
      }
      catch { /* Wächter aus – dann das Gemerkte */ }
    }
    return konto;
  }

  async function kontoEntfernen(kontoId) {
    const k = konto || lokal(); if (!k) return;
    delete k.konten[kontoId];
    k.buchungen = k.buchungen.filter((b) => b.konto !== kontoId);
    k.stand = new Date().toISOString();
    return speichern(k);
  }

  // Am PC: CSV an den Wächter schicken – er legt sie in OneDrive › POSTFIX › Kontoauszüge ab, trägt sie ins Archiv ein
  // und spielt die Buchungen in konto.json ein. Mit „wartend“ statt csv: eine Datei, die schon im Ordner liegt.
  async function amPcImportieren(buf, meta) {
    const body = { ...meta };
    if (buf) {
      let bin = ''; const u8 = new Uint8Array(buf);
      for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      body.csv = btoa(bin);
    }
    const j = await (await fetch('/ablage/kontoauszug', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
    if (!j.ok) throw new Error(j.fehler || 'Einlesen am PC ging nicht.');
    if (j.konto) { konto = j.konto; try { localStorage.setItem(KEY, JSON.stringify(konto)); } catch { /* */ } }
    return j;
  }

  const api = { lesen, einspielen, monateZwischen, speichern, aktualisieren, kontoEntfernen, amPcImportieren,
    aktuell: () => konto || (konto = lokal()), wartend: () => wartend, amPc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;    // Wächter (Node) nutzt denselben Leser
  else window.Konto = api;
})();
