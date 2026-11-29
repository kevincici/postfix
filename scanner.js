/* POSTFIX – Scanner: Ränder finden, gerade ziehen, Filter.
 * Nutzt OpenCV.js (lokal in vendor/), mit reinem JS-Ersatz für das Geradeziehen,
 * falls OpenCV auf einem Gerät nicht lädt. */
(function () {
  'use strict';

  const MAX_OUT = 2339;          // längste Kante der fertigen Seite (A4 bei 200 dpi)
  const TRIM = 0.012;            // schmalen Rand abschneiden, damit keine Tischkante sichtbar bleibt
  const DETECT_SIZE = 500;       // Arbeitsgröße für die Rand-Erkennung
  let cvPromise = null;

  /* ---------- OpenCV laden ---------- */
  function loadCv() {
    if (cvPromise) return cvPromise;
    cvPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/opencv-4.10.0.js';
      s.async = true;
      s.onerror = () => reject(new Error('OpenCV konnte nicht geladen werden'));
      s.onload = async () => {
        try {
          let m = window.cv;
          if (m instanceof Promise) m = await m;
          else if (!m.Mat) await new Promise((r) => { m.onRuntimeInitialized = r; });
          // Wichtig: Das OpenCV-Modul hat selbst eine then()-Methode. Würde man es mit resolve()
          // weiterreichen, ruft der Browser then() endlos auf und die Seite hängt.
          if (typeof m.then === 'function') delete m.then;
          window.cv = m;
          resolve(true);
        } catch (e) { reject(e); }
      };
      document.head.appendChild(s);
    });
    return cvPromise;
  }

  function cvReady() { return !!(window.cv && window.cv.Mat); }

  /* ---------- Geometrie ---------- */
  function orderCorners(pts) {
    // Reihenfolge: oben links, oben rechts, unten rechts, unten links
    const bySum = [...pts].sort((a, b) => (a.x + a.y) - (b.x + b.y));
    const byDiff = [...pts].sort((a, b) => (a.y - a.x) - (b.y - b.x));
    return [bySum[0], byDiff[0], bySum[3], byDiff[3]];
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function polygonArea(p) {
    let s = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      s += a.x * b.y - b.x * a.y;
    }
    return Math.abs(s) / 2;
  }

  function defaultCorners(w, h, inset = 0.04) {
    const dx = w * inset, dy = h * inset;
    return [{ x: dx, y: dy }, { x: w - dx, y: dy }, { x: w - dx, y: h - dy }, { x: dx, y: h - dy }];
  }

  // Ausgabegröße: wie ein echter Scan mit 200 dpi. Ist das Blatt ungefähr A4,
  // wird es genau auf A4 eingerastet (Perspektive verfälscht das Seitenverhältnis leicht).
  const A4 = Math.SQRT2;          // 297 / 210
  function outputSize(c) {
    // Mittelwert der gegenüberliegenden Kanten (bei schräg fotografiertem Blatt ist eine Kante länger)
    const w = (dist(c[0], c[1]) + dist(c[3], c[2])) / 2;
    const h = (dist(c[0], c[3]) + dist(c[1], c[2])) / 2;
    const portrait = h >= w;
    const ratio = portrait ? h / w : w / h;
    const a4 = Math.abs(ratio - A4) / A4 < 0.14;
    const long = MAX_OUT;
    const short = a4 ? Math.round(long / A4) : Math.round(long / ratio);
    return portrait ? { w: short, h: long, a4 } : { w: long, h: short, a4 };
  }

  /* ---------- Rand-Erkennung ---------- */
  function detect(canvas) {
    const W = canvas.width, H = canvas.height;
    if (!cvReady()) return null;
    const cv = window.cv;
    const k = Math.min(1, DETECT_SIZE / Math.max(W, H));
    const small = document.createElement('canvas');
    small.width = Math.round(W * k); small.height = Math.round(H * k);
    small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);

    const mats = [];
    const track = (m) => (mats.push(m), m);
    try {
      const src = track(cv.imread(small));
      const gray = track(new cv.Mat());
      cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
      cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
      const imgArea = small.width * small.height;
      const kernel = track(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));

      let best = null, bestArea = 0;
      const consider = (contours) => {
        for (let i = 0; i < contours.size(); i++) {
          const c = contours.get(i);
          const area = cv.contourArea(c);
          if (area > imgArea * 0.12) {
            const approx = new cv.Mat();
            cv.approxPolyDP(c, approx, 0.02 * cv.arcLength(c, true), true);
            if (approx.rows === 4 && cv.isContourConvex(approx) && area > bestArea) {
              const d = approx.data32S;
              best = [0, 1, 2, 3].map((j) => ({ x: d[j * 2], y: d[j * 2 + 1] }));
              bestArea = area;
            }
            approx.delete();
          }
          c.delete();
        }
      };

      // 1) Kanten mit mehreren Empfindlichkeiten
      for (const [t1, t2] of [[30, 90], [50, 150], [75, 200]]) {
        const edges = new cv.Mat(), contours = new cv.MatVector(), hier = new cv.Mat();
        cv.Canny(gray, edges, t1, t2);
        cv.dilate(edges, edges, kernel);
        cv.findContours(edges, contours, hier, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
        consider(contours);
        edges.delete(); contours.delete(); hier.delete();
      }

      // 2) Ersatz: hellstes großes Objekt (helles Blatt auf dunklem Grund)
      if (!best) {
        const bin = new cv.Mat(), contours = new cv.MatVector(), hier = new cv.Mat();
        cv.threshold(gray, bin, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
        cv.morphologyEx(bin, bin, cv.MORPH_CLOSE, kernel);
        cv.findContours(bin, contours, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
        let maxI = -1, maxA = 0;
        for (let i = 0; i < contours.size(); i++) {
          const a = cv.contourArea(contours.get(i));
          if (a > maxA) { maxA = a; maxI = i; }
        }
        if (maxI >= 0 && maxA > imgArea * 0.15 && maxA < imgArea * 0.97) {
          const rect = cv.minAreaRect(contours.get(maxI));
          best = cv.RotatedRect.points(rect).map((p) => ({ x: p.x, y: p.y }));
        }
        bin.delete(); contours.delete(); hier.delete();
      }

      if (!best) return null;
      return orderCorners(best.map((p) => ({
        x: Math.min(W, Math.max(0, p.x / k)),
        y: Math.min(H, Math.max(0, p.y / k)),
      })));
    } catch (e) {
      console.warn('Rand-Erkennung fehlgeschlagen', e);
      return null;
    } finally {
      mats.forEach((m) => m.delete());
    }
  }

  /* ---------- Geradeziehen ---------- */
  function warp(canvas, corners) {
    const c = orderCorners(corners);
    const { w, h } = outputSize(c);
    const out = document.createElement('canvas');
    out.width = w; out.height = h;

    if (cvReady()) {
      const cv = window.cv;
      const src = cv.imread(canvas), dst = new cv.Mat();
      const a = cv.matFromArray(4, 1, cv.CV_32FC2, c.flatMap((p) => [p.x, p.y]));
      const mx = w * TRIM, my = h * TRIM;   // Viereck etwas größer abbilden = Rand abschneiden
      const b = cv.matFromArray(4, 1, cv.CV_32FC2, [-mx, -my, w + mx, -my, w + mx, h + my, -mx, h + my]);
      const M = cv.getPerspectiveTransform(a, b);
      try {
        cv.warpPerspective(src, dst, M, new cv.Size(w, h), cv.INTER_LINEAR, cv.BORDER_REPLICATE, new cv.Scalar());
        cv.imshow(out, dst);
      } finally { [src, dst, a, b, M].forEach((m) => m.delete()); }
      return out;
    }
    return warpJs(canvas, c, out);
  }

  // Reines JS: Homographie Ziel-Rechteck -> Quell-Viereck, Pixel für Pixel
  function warpJs(canvas, c, out) {
    const w = out.width, h = out.height;
    const mx = w * TRIM, my = h * TRIM;
    const H = homography([[-mx, -my], [w + mx, -my], [w + mx, h + my], [-mx, h + my]], c.map((p) => [p.x, p.y]));
    const sctx = canvas.getContext('2d');
    const sd = sctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const SW = canvas.width, SH = canvas.height;
    const octx = out.getContext('2d');
    const img = octx.createImageData(w, h), od = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const z = H[6] * x + H[7] * y + 1;
        const sx = Math.min(SW - 1, Math.max(0, Math.round((H[0] * x + H[1] * y + H[2]) / z)));
        const sy = Math.min(SH - 1, Math.max(0, Math.round((H[3] * x + H[4] * y + H[5]) / z)));
        const si = (sy * SW + sx) * 4, oi = (y * w + x) * 4;
        od[oi] = sd[si]; od[oi + 1] = sd[si + 1]; od[oi + 2] = sd[si + 2]; od[oi + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return out;
  }

  function homography(from, to) {
    // löst 8x8-Gleichungssystem für H (h33 = 1)
    const A = [], B = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = from[i], [u, v] = to[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
    }
    for (let col = 0; col < 8; col++) {
      let piv = col;
      for (let r = col + 1; r < 8; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
      [A[col], A[piv]] = [A[piv], A[col]]; [B[col], B[piv]] = [B[piv], B[col]];
      for (let r = 0; r < 8; r++) {
        if (r === col) continue;
        const f = A[r][col] / A[col][col];
        for (let k = col; k < 8; k++) A[r][k] -= f * A[col][k];
        B[r] -= f * B[col];
      }
    }
    return B.map((b, i) => b / A[i][i]);
  }

  /* ---------- Filter ---------- */
  // "doc":   Scan in Farbe – weißes Papier, dunkle Schrift, farbige Logos bleiben (Standard)
  // "bw":    Scan in Graustufen, noch kräftiger
  // "color": Foto unverändert
  function applyFilter(canvas, mode) {
    if (mode === 'color' || !cvReady()) return canvas;
    const cv = window.cv;
    const out = document.createElement('canvas');
    out.width = canvas.width; out.height = canvas.height;
    const mats = [];
    const t = (m) => (mats.push(m), m);
    try {
      const rgba = t(cv.imread(canvas));
      const src = t(new cv.Mat());
      cv.cvtColor(rgba, src, cv.COLOR_RGBA2RGB);
      // 1) Papierfarbe und Licht schätzen: verkleinern, Schrift "wegdehnen", glätten, hochskalieren.
      //    Das ergibt ein Bild nur vom leeren Papier mit allen Schatten und Farbstichen.
      const small = t(new cv.Mat());
      const f = 0.125;
      cv.resize(src, small, new cv.Size(0, 0), f, f, cv.INTER_AREA);
      // großer Kern: auch Logos und fette Überschriften gelten nicht als "Papier"
      cv.dilate(small, small, t(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(21, 21))));
      cv.medianBlur(small, small, 21);
      cv.GaussianBlur(small, small, new cv.Size(0, 0), 6);
      const bg = t(new cv.Mat());
      cv.resize(small, bg, src.size(), 0, 0, cv.INTER_LINEAR);

      // 2) Durch das Papier teilen: Papier wird überall gleich hell, Schatten und Farbstich verschwinden.
      const norm = t(new cv.Mat());
      cv.divide(src, bg, norm, 255);

      let img = norm;
      if (mode === 'bw') {
        img = t(new cv.Mat());
        cv.cvtColor(norm, img, cv.COLOR_RGB2GRAY);
      }

      // 3) Tonwerte wie ein Scanner: alles über dem Weißpunkt wird reinweiß, Schrift wird satt dunkel.
      const [black, white] = mode === 'bw' ? [70, 215] : [45, 228];
      const alpha = 255 / (white - black);
      img.convertTo(img, -1, alpha, -black * alpha);

      // 4) Leicht nachschärfen (Unscharf maskieren), damit die Schrift knackig wirkt.
      const blur = t(new cv.Mat());
      cv.GaussianBlur(img, blur, new cv.Size(0, 0), 1.1);
      cv.addWeighted(img, 1.6, blur, -0.6, 0, img);

      cv.imshow(out, img);
      return out;
    } catch (e) {
      console.warn('Filter fehlgeschlagen', e);
      return canvas;
    } finally {
      mats.forEach((m) => m.delete());
    }
  }

  function rotate90(canvas) {
    const out = document.createElement('canvas');
    out.width = canvas.height; out.height = canvas.width;
    const ctx = out.getContext('2d');
    ctx.translate(out.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(canvas, 0, 0);
    return out;
  }

  window.Scanner = { loadCv, cvReady, detect, warp, applyFilter, rotate90, defaultCorners, orderCorners, polygonArea };
})();
