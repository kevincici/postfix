/* POSTFIX – fertige Dateien vom Gerät einlesen (PDF, Bilder, Word).
 * Liest den Text, damit die App einen Ordner vorschlagen kann:
 *   PDF  → Text mit pdf.js (lokal in vendor/pdfjs); eingescannte PDFs ohne Text → Texterkennung der ersten Seite
 *   Bild → Texterkennung, danach ein PDF (A4) daraus
 *   Word → nur der Dateiname (der Wächter am PC macht daraus ein PDF)
 * Alles bleibt auf dem Gerät, bis man selbst ablegt. */
(function () {
  'use strict';

  const BASE = new URL('vendor/pdfjs/', document.baseURI).href;
  const PDF = /\.pdf$/i, BILD = /\.(jpe?g|png|webp|gif|bmp)$/i, OFFICE = /\.(docx?|rtf|odt)$/i;
  let pdfjsPromise = null;

  async function alsSkript(name) {
    const r = await fetch(BASE + name);
    if (!r.ok) throw new Error(name + ': ' + r.status);
    return URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' }));
  }

  function pdfjs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import(BASE + 'pdf.min.mjs').then((lib) => {
        lib.GlobalWorkerOptions.workerSrc = BASE + 'pdf.worker.min.mjs';
        return lib;
      }).catch(async () => {
        // Ein Server, der .mjs nicht als JavaScript ausliefert (z. B. ein älterer Wächter),
        // lässt den Browser das Modul ablehnen → Datei selbst holen und als JavaScript laden.
        const lib = await import(await alsSkript('pdf.min.mjs'));
        lib.GlobalWorkerOptions.workerSrc = await alsSkript('pdf.worker.min.mjs');
        return lib;
      }).catch((e) => { pdfjsPromise = null; throw new Error('PDF-Leser konnte nicht geladen werden (' + e.message + ')'); });
    }
    return pdfjsPromise;
  }

  function art(f) {
    const n = f.name || '';
    if (PDF.test(n) || f.type === 'application/pdf') return 'pdf';
    if (BILD.test(n) || /^image\/(jpeg|png|webp|gif|bmp)$/.test(f.type)) return 'bild';
    if (OFFICE.test(n)) return 'office';
    return '';
  }

  // Datum aus dem Dateinamen (2025-03-14, 14.03.2025, 20250314), sonst Änderungsdatum der Datei
  function datumAusName(f) {
    const z = (n) => String(n).padStart(2, '0');
    const n = f.name || '';
    let m = /(20\d{2})[-_.](\d{1,2})[-_.](\d{1,2})/.exec(n);
    if (m) return `${m[1]}-${z(m[2])}-${z(m[3])}`;
    m = /(\d{1,2})[._-](\d{1,2})[._-](20\d{2})/.exec(n);
    if (m) return `${m[3]}-${z(m[2])}-${z(m[1])}`;
    m = /(?:^|\D)(20\d{2})(\d{2})(\d{2})(?:\D|$)/.exec(n);
    if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return `${m[1]}-${m[2]}-${m[3]}`;
    if (f.lastModified) { const d = new Date(f.lastModified); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }
    return '';
  }

  async function pdfLesen(f, melden) {
    const lib = await pdfjs();
    const task = lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false });
    const doc = await task.promise;
    try {
      let text = '';
      const bis = Math.min(doc.numPages, 3);
      for (let i = 1; i <= bis; i++) {
        const seite = await doc.getPage(i);
        const inhalt = await seite.getTextContent();
        // Zeilen wieder zusammensetzen (hasEOL), damit der Briefkopf als eigene Zeilen erkannt wird
        text += inhalt.items.map((it) => (it.str || '') + (it.hasEOL ? '\n' : ' ')).join('') + '\n';
      }
      // Eingescanntes PDF (nur Bilder): erste Seite rendern und Text erkennen
      if (text.replace(/\s/g, '').length < 40 && window.Ocr) {
        melden && melden('Eingescanntes PDF – Text wird erkannt …');
        const seite = await doc.getPage(1);
        const v0 = seite.getViewport({ scale: 1 });
        const vp = seite.getViewport({ scale: Math.min(3, 1700 / v0.width) });
        const c = document.createElement('canvas');
        c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        await seite.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        try { text = (await Ocr.recognize(c)).text || ''; } catch (e) { console.warn('OCR', e); }
      }
      return { text, seiten: doc.numPages };
    } finally { task.destroy(); }
  }

  async function bildLesen(f, melden) {
    let quelle;
    try { quelle = await createImageBitmap(f, { imageOrientation: 'from-image' }); }
    catch {
      quelle = await new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img); img.onerror = () => rej(new Error('Bild kann nicht gelesen werden'));
        img.src = URL.createObjectURL(f);
      });
    }
    const max = 2400, w0 = quelle.width, h0 = quelle.height, k = Math.min(1, max / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(quelle, 0, 0, c.width, c.height);
    let text = '';
    if (window.Ocr) {
      melden && melden('Text wird erkannt …');
      try { text = (await Ocr.recognize(c)).text || ''; } catch (e) { console.warn('OCR', e); }
    }
    // als PDF: A4, Bild eingepasst
    const { jsPDF } = window.jspdf;
    const quer = c.width > c.height, pw = quer ? 297 : 210, ph = quer ? 210 : 297;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: quer ? 'l' : 'p', compress: true });
    const s = Math.min(pw / c.width, ph / c.height), w = c.width * s, h = c.height * s;
    doc.addImage(c.toDataURL('image/jpeg', 0.88), 'JPEG', (pw - w) / 2, (ph - h) / 2, w, h, undefined, 'FAST');
    doc.setProperties({ title: f.name, creator: 'POSTFIX' });
    return { text, seiten: 1, blob: doc.output('blob') };
  }

  /** Liest eine Datei. Ergebnis: { name, basis, endung, art, blob, text, datum, seiten, office } */
  async function lesen(f, melden) {
    const a = art(f);
    if (!a) throw new Error('Dateityp wird nicht unterstützt');
    const name = f.name || 'Dokument';
    const basis = name.replace(/\.[^.]+$/, '').replace(/^@@.*?~~.*?~~/, '').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Dokument';
    let namensText = basis.replace(/[_\-.]+/g, ' ');
    // „Kuendigung“, „Aerztin“ … im Dateinamen: auch mit Umlauten anbieten, damit die Stichwörter greifen
    const umlaute = namensText.replace(/ae/g, 'ä').replace(/oe/g, 'ö').replace(/ue/g, 'ü').replace(/Ae/g, 'Ä').replace(/Oe/g, 'Ö').replace(/Ue/g, 'Ü');
    if (umlaute !== namensText) namensText += '\n' + umlaute;
    const out = { name, basis, art: a, office: a === 'office', datum: datumAusName(f), seiten: 0, text: '', blob: f,
      endung: a === 'office' ? (/\.[^.]+$/.exec(name) || ['.docx'])[0].toLowerCase() : '.pdf' };
    out.mime = a === 'office' ? (f.type || {
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.doc': 'application/msword',
      '.rtf': 'application/rtf', '.odt': 'application/vnd.oasis.opendocument.text' }[out.endung] || 'application/octet-stream') : 'application/pdf';
    if (a === 'pdf') Object.assign(out, await pdfLesen(f, melden));
    else if (a === 'bild') Object.assign(out, await bildLesen(f, melden));
    // Der Dateiname hilft oft schon (z. B. „Rechnung Telekom März“) – unten anhängen, Briefkopf bleibt oben
    out.text = (out.text || '') + '\n' + namensText;
    return out;
  }

  window.Dateien = { lesen, unterstuetzt: (f) => !!art(f), vorladen: () => pdfjs().catch(() => {}) };
})();
