/* POSTFIX – Scanner: Ränder finden, gerade ziehen, Filter.
 * Nutzt OpenCV.js (lokal in vendor/), mit reinem JS-Ersatz für das Geradeziehen,
 * falls OpenCV auf einem Gerät nicht lädt. */
(function () {
  'use strict';

  const MAX_OUT = 2339;          // längste Kante der fertigen Seite (A4 bei 200 dpi)
  const TRIM = 0.012;            // schmalen Rand abschneiden, damit keine Tischkante sichtbar bleibt
  const DETECT_SIZE = 640;       // Arbeitsgröße für die Rand-Erkennung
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

      let best = null;
      // Viereck aus einer Kontur gewinnen: erst konvexe Hülle (gegen Knicke und Finger am Rand),
      // dann mit steigender Toleranz vereinfachen, bis genau 4 Ecken übrig sind.
      const quadOf = (c) => {
        const hull = new cv.Mat();
        cv.convexHull(c, hull, false, true);
        const peri = cv.arcLength(hull, true);
        let quad = null;
        for (const eps of [0.01, 0.015, 0.02, 0.03, 0.04, 0.06]) {
          const approx = new cv.Mat();
          cv.approxPolyDP(hull, approx, eps * peri, true);
          if (approx.rows === 4) {
            const d = approx.data32S;
            quad = [0, 1, 2, 3].map((j) => ({ x: d[j * 2], y: d[j * 2 + 1] }));
          }
          approx.delete();
          if (quad) break;
        }
        hull.delete();
        return quad;
      };
      // Kandidaten getrennt nach Quelle: echte Kanten (genauer) und Papier-Maske (robuster).
      const sw = small.width, sh = small.height;
      const cand = { edge: null, edgeArea: 0, paper: null, paperArea: 0 };
      const offer = (quad, kind, contourArea) => {
        if (!quad) return;
        const area = polygonArea(quad);
        // Nur echte Vierecke: Die Form muss das Viereck gut ausfüllen. Sonst ist es z. B. Brief + darunterliegendes
        // Blatt zusammen, das sich nur grob zu einem Viereck vereinfachen lässt.
        if (contourArea / area < 0.88) return;
        // Vierecke, die fast ganz am Bildrand liegen, sind der Bildrahmen und nicht das Blatt
        const mX = sw * 0.015, mY = sh * 0.015;
        const onFrame = quad.filter((p) => p.x < mX || p.y < mY || p.x > sw - mX || p.y > sh - mY).length;
        if (onFrame >= 3) return;
        if (area > imgArea * 0.12 && area < imgArea * 0.985 && area > cand[kind + 'Area']) {
          cand[kind] = quad; cand[kind + 'Area'] = area;
        }
      };
      const consider = (contours, kind) => {
        for (let i = 0; i < contours.size(); i++) {
          const c = contours.get(i);
          const ca = cv.contourArea(c);
          if (ca > imgArea * 0.1) offer(quadOf(c), kind, ca);
          c.delete();
        }
      };

      // 0) "Papier-Maske": Papier ist hell und farblos, Tisch meist dunkler oder farbig.
      {
        const hsv = new cv.Mat(), ch = new cv.MatVector(), paper = new cv.Mat();
        const rgb = new cv.Mat();
        cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);
        cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);
        cv.split(hsv, ch);
        cv.subtract(ch.get(2), ch.get(1), paper);          // Helligkeit minus Sättigung
        cv.GaussianBlur(paper, paper, new cv.Size(7, 7), 0);
        cv.threshold(paper, paper, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
        const big = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(15, 15));
        cv.morphologyEx(paper, paper, cv.MORPH_CLOSE, big);  // Schrift im Blatt schließen
        cv.morphologyEx(paper, paper, cv.MORPH_OPEN, kernel);
        const contours = new cv.MatVector(), hier = new cv.Mat();
        cv.findContours(paper, contours, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
        consider(contours, "paper");
        [hsv, paper, rgb, big, contours, hier].forEach((m) => m.delete());
        for (let i = 0; i < ch.size(); i++) ch.get(i).delete();
        ch.delete();
      }

      // 1) Kanten mit mehreren Empfindlichkeiten
      for (const [t1, t2] of [[30, 90], [50, 150], [75, 200]]) {
        const edges = new cv.Mat(), contours = new cv.MatVector(), hier = new cv.Mat();
        cv.Canny(gray, edges, t1, t2);
        cv.dilate(edges, edges, kernel);
        cv.findContours(edges, contours, hier, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
        consider(contours, "edge");
        edges.delete(); contours.delete(); hier.delete();
      }

      // Auswahl: Kanten-Viereck bevorzugen (liegt genau auf der Blattkante), sonst Papier-Maske
      best = cand.edgeArea > imgArea * 0.25 ? cand.edge : (cand.paper || cand.edge);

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
      // a) Welche Stellen sind leeres Papier? Hell im Vergleich zur Umgebung UND nicht zu dunkel insgesamt.
      //    So gelten große dunkle Kästen nicht als "Schatten" und werden nicht aufgehellt.
      const sg = t(new cv.Mat());
      cv.cvtColor(small, sg, cv.COLOR_RGB2GRAY);
      const localMax = t(new cv.Mat());
      cv.dilate(sg, localMax, t(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(15, 15))));
      const gMax = cv.minMaxLoc(sg).maxVal;
      const known = t(new cv.Mat(sg.rows, sg.cols, cv.CV_8UC1, new cv.Scalar(0)));
      const strong = t(new cv.Mat(sg.rows, sg.cols, cv.CV_8UC1, new cv.Scalar(0)));
      {
        // Papier: hell im Vergleich zur Umgebung, nicht zu dunkel insgesamt und so "farblos" wie das Papier selbst.
        // Die Farbe wird relativ zum Papierton gemessen, sonst gilt Papier unter warmem Lampenlicht als farbig.
        const a = sg.data, l = localMax.data, kd = known.data, rgb = small.data, lim = 0.5 * gMax;
        let pr = 0, pg = 0, pb = 0, pn = 0;
        for (let i = 0; i < a.length; i++) {
          if (a[i] > 0.9 * gMax) { pr += rgb[i * 3]; pg += rgb[i * 3 + 1]; pb += rgb[i * 3 + 2]; pn++; }
        }
        pr = pr / pn || 255; pg = pg / pn || 255; pb = pb / pn || 255;
        const mark = (useColor) => {
          let cnt = 0;
          for (let i = 0; i < a.length; i++) {
            const r = rgb[i * 3] / pr, g = rgb[i * 3 + 1] / pg, b = rgb[i * 3 + 2] / pb;
            const mx = Math.max(r, g, b), sat = mx ? (mx - Math.min(r, g, b)) / mx : 0;
            const ok = a[i] > 0.82 * l[i] && a[i] > lim && (!useColor || sat < 0.25);
            kd[i] = ok ? 255 : 0;
            if (ok) cnt++;
          }
          return cnt;
        };
        if (mark(true) < a.length * 0.1) mark(false); // Sicherheitsnetz: dann ohne Farbregel
        // "Sicher gedruckt": deutlich dunkler als Papier oder deutlich farbig. Ein Schatten ist beides nicht.
        const sd = strong.data;
        for (let i = 0; i < a.length; i++) {
          const r = rgb[i * 3] / pr, g = rgb[i * 3 + 1] / pg, b = rgb[i * 3 + 2] / pb;
          const mx = Math.max(r, g, b), sat = mx ? (mx - Math.min(r, g, b)) / mx : 0;
          sd[i] = (a[i] < 0.55 * gMax || sat > 0.25) ? 255 : 0;
        }
      }
      cv.erode(known, known, t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3))));
      // Flächen, die kein Papier sind, merken: Sie bleiben später so, wie sie gedruckt sind – auch hellgraue Balken
      // mit weißer Schrift. Weiche Schatten zählen nicht dazu (die gelten oben als Papier und werden ausgeglichen).
      //  - sicher gedruckt (dunkel oder farbig): ab mittlerer Größe
      //  - hellgrau gedruckt: ab etwas schmaleren Flächen (z. B. senkrechter Balken am Rand)
      const bigContent = t(new cv.Mat());
      cv.bitwise_not(known, bigContent);
      cv.morphologyEx(bigContent, bigContent, cv.MORPH_OPEN, t(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(5, 5))));
      // b) Lücken (Schrift, Logos, Kästen) mit der Papierhelligkeit aus der Nachbarschaft füllen
      const fill = t(new cv.Mat(small.rows, small.cols, small.type(), new cv.Scalar(0, 0, 0)));
      small.copyTo(fill, known);
      const unknown = t(new cv.Mat()), grown = t(new cv.Mat());
      const k3 = t(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
      for (let it = 0; it < 120; it++) {
        if (cv.countNonZero(known) === known.rows * known.cols) break;
        cv.bitwise_not(known, unknown);
        cv.dilate(fill, grown, k3);
        grown.copyTo(fill, unknown);
        cv.dilate(known, known, k3);
      }
      if (cv.countNonZero(known) === 0) small.copyTo(fill); // nichts erkannt: altes Verfahren
      fill.copyTo(small);
      cv.medianBlur(small, small, 9);
      cv.GaussianBlur(small, small, new cv.Size(0, 0), 4);
      const bg = t(new cv.Mat());
      cv.resize(small, bg, src.size(), 0, 0, cv.INTER_LINEAR);

      // 2) Durch das Papier teilen: Papier wird überall gleich hell, Schatten und Farbstich verschwinden.
      const norm = t(new cv.Mat());
      cv.divide(src, bg, norm, 255);

      const gray = t(new cv.Mat());
      cv.cvtColor(norm, gray, cv.COLOR_RGB2GRAY);

      // 3) Inhalts-Maske: Wo ist wirklich etwas gedruckt? Alles andere wird später reinweiß.
      //    a) Schrift und Linien: lokal deutlich dunkler als die Umgebung
      const W = canvas.width;
      const block = (Math.round(W / 40) | 1);
      const mask = t(new cv.Mat());
      cv.adaptiveThreshold(gray, mask, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, block, 21);
      //    b) große dunkle Flächen (z. B. farbige Kästen), die a) nur am Rand findet
      const dark = t(new cv.Mat());
      cv.threshold(gray, dark, 150, 255, cv.THRESH_BINARY_INV);
      cv.bitwise_or(mask, dark, mask);
      //    c) farbige Stellen (Logos, Stempel, Unterschrift in Blau)
      if (mode !== 'bw') {
        const hsv = t(new cv.Mat()), ch = new cv.MatVector();
        cv.cvtColor(norm, hsv, cv.COLOR_RGB2HSV);
        cv.split(hsv, ch);
        const sat = t(new cv.Mat());
        cv.threshold(ch.get(1), sat, 60, 255, cv.THRESH_BINARY);
        const notWhite = t(new cv.Mat());
        cv.threshold(gray, notWhite, 238, 255, cv.THRESH_BINARY_INV);
        cv.bitwise_and(sat, notWhite, sat);
        cv.bitwise_or(mask, sat, mask);
        for (let i = 0; i < ch.size(); i++) ch.get(i).delete();
        ch.delete();
      }
      //    Rauschen (einzelne Punkte) entfernen, Kanten der Schrift weich mitnehmen
      const k2 = t(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(2, 2)));
      cv.morphologyEx(mask, mask, cv.MORPH_OPEN, k2);
      cv.dilate(mask, mask, t(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(3, 3))));
      //    d) große Nicht-Papier-Flächen komplett behalten (keine Flecken in dunklen Kästen)
      const bigFull = t(new cv.Mat());
      cv.resize(bigContent, bigFull, mask.size(), 0, 0, cv.INTER_LINEAR);
      cv.threshold(bigFull, bigFull, 127, 255, cv.THRESH_BINARY);
      cv.bitwise_or(mask, bigFull, mask);
      cv.GaussianBlur(mask, mask, new cv.Size(0, 0), 0.9);

      // 4) Gedrucktes kräftig machen: Weißpunkt/Schwarzpunkt wie ein Scanner, dann nachschärfen
      let img = norm;
      if (mode === 'bw') img = gray;
      const [black, white] = mode === 'bw' ? [60, 220] : [40, 232];
      const alpha = 255 / (white - black);
      img.convertTo(img, -1, alpha, -black * alpha);
      const blur = t(new cv.Mat());
      cv.GaussianBlur(img, blur, new cv.Size(0, 0), 1.0);
      cv.addWeighted(img, 1.7, blur, -0.7, 0, img);

      // 5) Zusammensetzen: Gedrucktes behalten, alles andere reines Weiß (#FFFFFF)
      const H = canvas.height, n = W * H, chans = img.channels();
      const sd = img.data, md = mask.data;
      const id = new ImageData(W, H), od = id.data;
      for (let i = 0; i < n; i++) {
        const a = md[i] / 255, o = i * 4, s = i * chans;
        const r = chans === 1 ? sd[s] : sd[s], g = chans === 1 ? sd[s] : sd[s + 1], b = chans === 1 ? sd[s] : sd[s + 2];
        od[o] = 255 - a * (255 - r);
        od[o + 1] = 255 - a * (255 - g);
        od[o + 2] = 255 - a * (255 - b);
        od[o + 3] = 255;
      }
      cleanBorders(id);
      out.getContext('2d').putImageData(id, 0, 0);
      return out;
    } catch (e) {
      console.warn('Filter fehlgeschlagen', e);
      return canvas;
    } finally {
      mats.forEach((m) => m.delete());
    }
  }

  // Reste von Tisch oder Schatten an den Blatträndern entfernen. Von jeder Kante aus nach innen:
  // Tischrest-Linien werden weiß, kleine weiße Lücken werden übersprungen, bei Schrift wird gestoppt.
  function cleanBorders(id) {
    const { width: W, height: H, data: d } = id;
    const lum = (i) => (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
    // Linie einordnen: 0 = weiß, 1 = Tischrest, 2 = Inhalt (Schrift, Logo …).
    // Tischrest = überwiegend dunkel ODER ein langes, ununterbrochenes nicht-weißes Stück
    // (Tischkante, Holz). Schrift hat immer Lücken zwischen den Buchstaben.
    const classify = (horizontal, pos) => {
      const len = horizontal ? W : H;
      let dark = 0, notWhite = 0, run = 0, longest = 0;
      for (let j = 0; j < len; j += 2) {
        const i = horizontal ? (pos * W + j) * 4 : (j * W + pos) * 4;
        const v = lum(i);
        if (v < 140) dark++;
        if (v < 225) { notWhite++; run++; if (run > longest) longest = run; } else run = 0;
      }
      const n = len / 2;
      if (dark / n > 0.45 || longest / n > 0.18) return 1;
      return notWhite / n < 0.004 ? 0 : 2;
    };
    const whiten = (horizontal, pos) => {
      const len = horizontal ? W : H;
      for (let j = 0; j < len; j++) {
        const i = horizontal ? (pos * W + j) * 4 : (j * W + pos) * 4;
        d[i] = d[i + 1] = d[i + 2] = 255;
      }
    };
    const sides = [
      [true, (k) => k, H], [true, (k) => H - 1 - k, H],
      [false, (k) => k, W], [false, (k) => W - 1 - k, W],
    ];
    for (const [hor, at, size] of sides) {
      // höchstens 9 % tief; weiße Lücken bis 2 % werden übersprungen, Inhalt beendet die Suche
      const max = Math.round(size * 0.09), always = Math.round(size * 0.004), gapMax = Math.round(size * 0.02);
      let last = always - 1, gap = 0;
      for (let k = 0; k < max; k++) {
        const c = classify(hor, at(k));
        if (c === 1) { last = k; gap = 0; }
        else if (c === 0) { if (++gap > gapMax) break; }
        else break;
      }
      const upto = last >= always ? Math.min(max, last + Math.round(size * 0.004)) : last;
      for (let k = 0; k <= upto; k++) whiten(hor, at(k));
    }
    cleanSideSnippets(id);
  }

  // Fremde Schnipsel am linken/rechten Rand (z. B. ein Blatt, das darunter lag): Liegt zwischen dem
  // Rand-Inhalt und dem eigentlichen Brief ein durchgehend weißer Streifen, wird alles außerhalb weiß.
  // Nur seitlich – oben und unten stehen oft echte Angaben (Kopfzeile, Seitenzahl) nah am Rand.
  function cleanSideSnippets(id) {
    const { width: W, height: H, data: d } = id;
    const zone = Math.round(W * 0.07), gapNeed = Math.max(4, Math.round(W * 0.01));
    const ink = new Uint32Array(W);
    for (let x = 0; x < W; x++) {
      if (x >= zone && x < W - zone) continue;
      let c = 0;
      for (let y = 0; y < H; y += 2) {
        const i = (y * W + x) * 4;
        if ((d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10 < 200) c++;
      }
      ink[x] = c;
    }
    const isWhite = (x) => ink[x] <= 1;
    for (const dir of [1, -1]) {
      const at = (k) => (dir === 1 ? k : W - 1 - k);
      let sawInk = false, run = 0, cut = -1;
      for (let k = 0; k < zone; k++) {
        if (isWhite(at(k))) {
          run++;
          if (sawInk && run >= gapNeed) { cut = k; break; }
        } else { sawInk = true; run = 0; }
      }
      if (cut < 0) continue;
      for (let k = 0; k <= cut; k++) {
        const x = at(k);
        for (let y = 0; y < H; y++) { const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; }
      }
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
