/* POSTFIX – Texterkennung (OCR) für durchsuchbare PDFs.
 * Tesseract.js läuft komplett auf dem Handy (lokal in vendor/tesseract), deutsche Sprachdaten.
 * Ergebnis je Seite: Wörter mit Position, die das PDF als unsichtbaren Text hinter das Bild legt. */
(function () {
  'use strict';

  const BASE = new URL('vendor/tesseract/', document.baseURI).href;
  let workerPromise = null;
  let queue = Promise.resolve();

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Texterkennung konnte nicht geladen werden'));
      document.head.appendChild(s);
    });
  }

  function getWorker() {
    if (!workerPromise) {
      workerPromise = (async () => {
        if (!window.Tesseract) await loadScript(BASE + 'tesseract.min.js');
        return window.Tesseract.createWorker('deu', 1 /* LSTM */, {
          workerPath: BASE + 'worker.min.js',
          corePath: BASE,                 // Ordner: wählt selbst die passende Variante (SIMD …)
          langPath: BASE,                 // deu.traineddata.gz
          gzip: true,
          workerBlobURL: false,
        });
      })().catch((e) => { workerPromise = null; throw e; });
    }
    return workerPromise;
  }

  // Für die Erkennung reicht ~1700 px Breite; größere Bilder nur verkleinern.
  function prepare(canvas) {
    const maxW = 1700;
    if (canvas.width <= maxW) return { img: canvas, k: 1 };
    const k = maxW / canvas.width;
    const c = document.createElement('canvas');
    c.width = maxW; c.height = Math.round(canvas.height * k);
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    return { img: c, k };
  }

  /** Erkennt die Wörter einer Seite. Liefert [{text, x0, y0, x1, y1}] in Pixeln des übergebenen Canvas. */
  function recognize(canvas) {
    const run = async () => {
      const worker = await getWorker();
      const { img, k } = prepare(canvas);
      const { data } = await worker.recognize(img, {}, { blocks: true, text: true });
      const words = [];
      for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) {
        for (const w of l.words || []) {
          const t = (w.text || '').trim();
          if (!t || w.confidence < 30) continue;
          words.push({ text: t, x0: w.bbox.x0 / k, y0: w.bbox.y0 / k, x1: w.bbox.x1 / k, y1: w.bbox.y1 / k });
        }
      }
      return { words, text: data.text || '' };
    };
    // nacheinander abarbeiten (ein Worker), Fehler nicht die Warteschlange blockieren lassen
    const p = queue.then(run, run);
    queue = p.catch(() => {});
    return p;
  }

  window.Ocr = { recognize, warmUp: () => getWorker().catch(() => {}) };
})();
