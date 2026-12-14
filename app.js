/* POSTFIX – App-Logik: Fotos aufnehmen, Seiten verwalten, PDF erzeugen. */
(function () {
  'use strict';

  const MAX_INPUT = 3000;      // Originalfoto wird auf diese Kantenlänge begrenzt (Speicher auf dem Handy)
  const THUMB = 360;
  const $ = (id) => document.getElementById(id);

  /** @type {{id:number, original:HTMLCanvasElement, corners:{x:number,y:number}[], rotation:number, filter:string, warped:HTMLCanvasElement, rendered:HTMLCanvasElement, thumb:string}[]} */
  const pages = [];
  let nextId = 1;
  let editing = null;      // { original, corners, pageId|null }
  let viewing = null;      // page, die gerade angesehen wird

  /* ---------- Hilfen ---------- */
  function show(screen) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-' + screen));
    if (screen === 'edit') requestAnimationFrame(drawEdit);
  }
  function busy(on, text) {
    $('busy').hidden = !on;
    if (text) $('busy-text').textContent = text;
  }
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  async function fileToCanvas(file) {
    let bmp;
    try {
      bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      bmp = await new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => rej(new Error('Bild konnte nicht gelesen werden'));
        img.src = URL.createObjectURL(file);
      });
    }
    const w = bmp.width, h = bmp.height;
    const k = Math.min(1, MAX_INPUT / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    return c;
  }

  function makeThumb(canvas) {
    const k = THUMB / Math.max(canvas.width, canvas.height);
    const t = document.createElement('canvas');
    t.width = Math.round(canvas.width * k); t.height = Math.round(canvas.height * k);
    t.getContext('2d').drawImage(canvas, 0, 0, t.width, t.height);
    return t.toDataURL('image/jpeg', 0.8);
  }

  function render(page) {
    let c = Scanner.applyFilter(page.warped, page.filter);
    for (let i = 0; i < page.rotation; i++) c = Scanner.rotate90(c);
    page.rendered = c;
    page.thumb = makeThumb(c);
    startOcr(page);
  }

  /* ---------- Texterkennung im Hintergrund (für durchsuchbares PDF) ---------- */
  function startOcr(page) {
    if (!window.Ocr) return;
    const token = {};
    page.ocrToken = token; page.words = null; page.ocrState = 'run';
    updateOcrStatus();
    Ocr.recognize(page.rendered).then((r) => {
      if (page.ocrToken !== token) return;
      page.words = r.words; page.text = r.text; page.ocrState = 'done';
      updateOcrStatus();
    }).catch((e) => {
      console.warn('Texterkennung', e);
      if (page.ocrToken !== token) return;
      page.ocrState = 'fail';
      updateOcrStatus();
    });
  }
  const ocrPending = () => pages.filter((p) => p.ocrState === 'run').length;
  function updateOcrStatus() {
    if ($('dlg-ablage').open) ablageOcrStatus();
    const el = $('pdf-ocr');
    if (!el || !$('dlg-pdf').open) return;
    const open = ocrPending();
    if (open) {
      el.textContent = `🔎 Text wird erkannt … noch ${open} ${open === 1 ? 'Seite' : 'Seiten'}`;
      $('pdf-go').disabled = true;
      $('pdf-skip').hidden = false;
    } else {
      const ok = pages.filter((p) => p.ocrState === 'done').length;
      el.textContent = ok === pages.length ? '✅ Text erkannt – das PDF ist durchsuchbar' : '⚠️ Texterkennung teilweise fehlgeschlagen – PDF ohne Suchtext';
      $('pdf-go').disabled = false;
      $('pdf-skip').hidden = true;
    }
  }

  async function ensureCv() {
    if (Scanner.cvReady()) return true;
    try {
      busy(true, 'Scanner wird geladen …');
      await Scanner.loadCv();
      return true;
    } catch { return false; }
  }

  /* ---------- OpenCV im Hintergrund laden ---------- */
  Scanner.loadCv().then(
    () => { const p = $('cv-status'); p.textContent = 'Scanner bereit'; p.className = 'pill ok'; },
    () => { const p = $('cv-status'); p.textContent = 'Ränder von Hand'; p.className = 'pill err'; }
  );

  /* ---------- Fotos aufnehmen ---------- */
  async function onFiles(files, interactive) {
    if (!files.length) return;
    busy(true, 'Foto wird gelesen …');
    await nextFrame();
    try {
      await ensureCv();
      if (interactive && files.length === 1) {
        const original = await fileToCanvas(files[0]);
        busy(true, 'Ränder werden gesucht …');
        await nextFrame();
        const corners = Scanner.detect(original);
        editing = { original, corners: corners || Scanner.defaultCorners(original.width, original.height), pageId: null, found: !!corners };
        busy(false);
        $('edit-hint').textContent = corners ? 'Ränder erkannt. Ecken bei Bedarf nachziehen.' : 'Keine Ränder gefunden. Ziehe die Ecken auf die Blattkanten.';
        show('edit');
        return;
      }
      // mehrere Bilder aus der Galerie: automatisch verarbeiten
      let n = 0;
      for (const f of files) {
        busy(true, `Seite ${++n} von ${files.length} …`);
        await nextFrame();
        const original = await fileToCanvas(f);
        const corners = Scanner.detect(original) || Scanner.defaultCorners(original.width, original.height, 0);
        await addPage(original, corners);
      }
      busy(false);
      toast(`${files.length} Seiten hinzugefügt`);
    } catch (e) {
      busy(false);
      console.error(e);
      toast('Fehler: ' + e.message);
    }
  }

  async function addPage(original, corners, filter = 'doc') {
    const page = { id: nextId++, original, corners, rotation: 0, filter };
    page.warped = Scanner.warp(original, corners);
    render(page);
    pages.push(page);
    renderList();
    return page;
  }

  $('in-camera').addEventListener('change', (e) => { onFiles([...e.target.files], true); e.target.value = ''; });

  /* ---------- Live-Scanner mit automatischem Auslöser ---------- */
  const live = {
    stream: null, track: null, timer: null, auto: true, armed: true,
    history: [], lastCorners: null, capturedAt: null, busy: false, added: 0, torch: false,
  };
  const STABLE_FRAMES = 5;        // so viele ruhige Erkennungen hintereinander (~1,2 s) → auslösen
  const LIVE_W = 400;             // Arbeitsbreite für die Erkennung im Livebild

  $('btn-shutter').addEventListener('click', () => {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext) openLive();
    else $('in-camera').click();       // ohne Live-Kamera: normale Kamera-App
  });

  async function openLive() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } },
      });
      live.stream = stream; live.track = stream.getVideoTracks()[0];
      const v = $('live-video');
      v.srcObject = stream;
      await v.play().catch(() => {});
      const caps = live.track.getCapabilities ? live.track.getCapabilities() : {};
      $('live-torch').hidden = !caps.torch;
      live.history = []; live.armed = true; live.added = 0; live.capturedAt = null;
      updateLiveCount();
      show('live');
      ensureCv().then(() => busy(false));
      live.timer = setInterval(liveTick, 240);
    } catch (e) {
      console.warn('Live-Kamera nicht verfügbar', e);
      toast('Kamera nicht verfügbar – normale Kamera-App');
      $('in-camera').click();
    }
  }

  function closeLive() {
    clearInterval(live.timer); live.timer = null;
    if (live.stream) live.stream.getTracks().forEach((t) => t.stop());
    live.stream = null; live.track = null;
    $('live-video').srcObject = null;
    show('home');
  }

  function updateLiveCount() {
    $('live-count').textContent = live.added ? `Fertig (${pages.length})` : 'Fertig';
  }

  const frameCanvas = document.createElement('canvas');
  function liveTick() {
    const v = $('live-video');
    if (!v.videoWidth || live.busy || !Scanner.cvReady()) return;
    const k = LIVE_W / v.videoWidth;
    frameCanvas.width = LIVE_W; frameCanvas.height = Math.round(v.videoHeight * k);
    frameCanvas.getContext('2d').drawImage(v, 0, 0, frameCanvas.width, frameCanvas.height);
    const c = Scanner.detect(frameCanvas);
    const diag = Math.hypot(frameCanvas.width, frameCanvas.height);
    drawLive(c, frameCanvas.width, frameCanvas.height);

    // Nach einer Aufnahme erst wieder scharf schalten, wenn sich das Bild deutlich geändert hat (nächste Seite)
    if (!live.armed) {
      if (!c || (live.capturedAt && maxShift(c, live.capturedAt) > 0.1 * diag)) live.armed = true, live.history = [];
      setRing(0);
      $('live-hint').textContent = live.armed ? 'Nächste Seite hinlegen …' : '✓ Aufgenommen – nächste Seite hinlegen';
      return;
    }
    if (!c) { live.history = []; setRing(0); $('live-hint').textContent = 'Kein Blatt erkannt – näher ran oder dunkler Untergrund'; return; }
    const area = Scanner.polygonArea(c) / (frameCanvas.width * frameCanvas.height);
    if (area < 0.2) { live.history = []; setRing(0); $('live-hint').textContent = 'Näher ran – Blatt soll das Bild füllen'; return; }
    // Liegt eine Ecke am Bildrand, ist das Blatt angeschnitten → nicht automatisch auslösen
    const mx = frameCanvas.width * 0.012, my = frameCanvas.height * 0.012;
    if (c.some((p) => p.x < mx || p.y < my || p.x > frameCanvas.width - mx || p.y > frameCanvas.height - my)) {
      live.history = []; setRing(0); $('live-hint').textContent = 'Ganzes Blatt ins Bild – etwas weiter weg'; return;
    }

    const prev = live.history[live.history.length - 1];
    if (prev && maxShift(c, prev) > 0.02 * diag) live.history = [];
    live.history.push(c);
    const progress = Math.min(1, live.history.length / STABLE_FRAMES);
    setRing(live.auto ? progress : 0);
    $('live-hint').textContent = live.auto ? 'Ruhig halten …' : 'Blatt erkannt – auslösen';
    if (live.auto && live.history.length >= STABLE_FRAMES) liveCapture(c, frameCanvas.width);
  }

  function maxShift(a, b) {
    return Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)));
  }
  function setRing(f) { $('live-ring').style.strokeDashoffset = String(226 * (1 - f)); }

  function drawLive(c, w, h) {
    const svg = $('live-overlay');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');    // passt zu object-fit: contain
    svg.innerHTML = c ? `<polygon class="${live.history.length >= 3 ? 'locked' : ''}" points="${c.map((p) => `${p.x},${p.y}`).join(' ')}"/>` : '';
  }

  async function grabPhoto() {
    // Android/Chrome: echtes Foto in voller Auflösung; sonst ein Bild aus dem Video
    if (window.ImageCapture && live.track) {
      try {
        const blob = await new ImageCapture(live.track).takePhoto();
        return await fileToCanvas(blob);
      } catch (e) { console.warn('takePhoto', e); }
    }
    const v = $('live-video');
    const k = Math.min(1, MAX_INPUT / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    return c;
  }

  async function liveCapture(liveCorners, liveW) {
    if (live.busy) return;
    live.busy = true;
    const f = $('live-flash');
    f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 60);
    if (navigator.vibrate) navigator.vibrate(40);
    $('live-hint').textContent = 'Seite wird verarbeitet …';
    await nextFrame();
    try {
      const original = await grabPhoto();
      let corners = Scanner.detect(original);
      if (!corners && liveCorners) {
        const s = original.width / liveW;
        corners = liveCorners.map((p) => ({ x: p.x * s, y: p.y * s }));
      }
      if (!corners) {
        // nichts erkannt (nur bei Handauslösung möglich): Ecken von Hand setzen
        closeLive();
        editing = { original, corners: Scanner.defaultCorners(original.width, original.height), pageId: null };
        $('edit-hint').textContent = 'Keine Ränder gefunden. Ziehe die Ecken auf die Blattkanten.';
        show('edit');
        return;
      }
      await addPage(original, corners);
      live.added++;
      live.capturedAt = liveCorners;
      live.armed = false; live.history = [];
      updateLiveCount();
      toast(`Seite ${pages.length} ✓`);
    } catch (e) {
      console.error(e);
      toast('Fehler: ' + e.message);
    } finally {
      live.busy = false;
    }
  }

  $('live-shutter').addEventListener('click', () => {
    const c = live.history[live.history.length - 1] || null;
    liveCapture(c, LIVE_W);
  });
  $('live-auto').addEventListener('click', () => {
    live.auto = !live.auto;
    $('live-auto').classList.toggle('on', live.auto);
    $('live-auto').setAttribute('aria-pressed', String(live.auto));
    $('live-auto').textContent = live.auto ? '⚡ Automatisch' : '✋ Von Hand';
    live.history = [];
  });
  $('live-torch').addEventListener('click', async () => {
    live.torch = !live.torch;
    try { await live.track.applyConstraints({ advanced: [{ torch: live.torch }] }); } catch { live.torch = false; }
  });
  $('live-close').addEventListener('click', closeLive);
  $('live-done').addEventListener('click', closeLive);
  $('live-app').addEventListener('click', () => { closeLive(); $('in-camera').click(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && live.stream) closeLive(); });
  $('in-gallery').addEventListener('change', (e) => { const f = [...e.target.files]; onFiles(f, f.length === 1); e.target.value = ''; });

  /* ---------- Seitenliste ---------- */
  function renderList() {
    const ul = $('pages');
    ul.innerHTML = '';
    pages.forEach((p, i) => {
      const li = document.createElement('li');
      li.className = 'page-card';
      li.innerHTML = `<img alt="Seite ${i + 1}" src="${p.thumb}">
        <div class="moves"><button data-mv="-1" aria-label="nach vorne" ${i === 0 ? 'disabled' : ''}>‹</button>
        <span class="num">${i + 1}</span>
        <button data-mv="1" aria-label="nach hinten" ${i === pages.length - 1 ? 'disabled' : ''}>›</button></div>`;
      li.addEventListener('click', (ev) => {
        const mv = ev.target.closest('[data-mv]');
        if (mv) {
          ev.stopPropagation();
          const j = i + Number(mv.dataset.mv);
          [pages[i], pages[j]] = [pages[j], pages[i]];
          renderList();
          return;
        }
        openPage(p);
      });
      ul.appendChild(li);
    });
    $('empty').hidden = pages.length > 0;
    $('btn-finish').disabled = pages.length === 0;
    $('btn-finish').querySelector('span').textContent = pages.length > 1 ? `PDF (${pages.length})` : 'PDF';
  }

  /* ---------- Ecken bearbeiten ---------- */
  const editCanvas = $('edit-canvas');
  const overlay = $('overlay');
  const stage = $('stage');
  let geom = null; // Abbildung Bild -> Bühne

  function drawEdit() {
    if (!editing) return;
    const o = editing.original;
    const sr = stage.getBoundingClientRect();
    const k = Math.min(sr.width / o.width, sr.height / o.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    editCanvas.width = Math.round(o.width * k * dpr);
    editCanvas.height = Math.round(o.height * k * dpr);
    editCanvas.style.width = Math.round(o.width * k) + 'px';
    editCanvas.style.height = Math.round(o.height * k) + 'px';
    editCanvas.getContext('2d').drawImage(o, 0, 0, editCanvas.width, editCanvas.height);
    requestAnimationFrame(() => {
      const cr = editCanvas.getBoundingClientRect();
      geom = { ox: cr.left - sr.left, oy: cr.top - sr.top, k: cr.width / o.width, sw: sr.width, sh: sr.height };
      drawOverlay();
    });
  }

  const toStage = (p) => ({ x: geom.ox + p.x * geom.k, y: geom.oy + p.y * geom.k });

  function drawOverlay() {
    if (!geom) return;
    const pts = editing.corners.map(toStage);
    const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');
    overlay.setAttribute('viewBox', `0 0 ${geom.sw} ${geom.sh}`);
    overlay.innerHTML =
      `<path class="shade" d="M${geom.ox},${geom.oy}h${editing.original.width * geom.k}v${editing.original.height * geom.k}h${-editing.original.width * geom.k}z M${pts.map((p) => `${p.x},${p.y}`).join(' L')} z"/>` +
      `<polygon class="quad" points="${poly}"/>` +
      pts.map((p, i) => `<circle class="hit" data-i="${i}" cx="${p.x}" cy="${p.y}" r="30"/><circle class="handle" data-i="${i}" cx="${p.x}" cy="${p.y}" r="11"/>`).join('');
  }

  let drag = null;
  overlay.addEventListener('pointerdown', (e) => {
    const i = e.target.dataset && e.target.dataset.i;
    if (i === undefined) return;
    drag = { i: Number(i), id: e.pointerId };
    overlay.setPointerCapture(e.pointerId);
    $('magnifier').hidden = false;
    e.preventDefault();
  });
  overlay.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const sr = stage.getBoundingClientRect();
    const o = editing.original;
    const x = Math.min(o.width, Math.max(0, (e.clientX - sr.left - geom.ox) / geom.k));
    const y = Math.min(o.height, Math.max(0, (e.clientY - sr.top - geom.oy) / geom.k));
    editing.corners[drag.i] = { x, y };
    drawOverlay();
    drawMagnifier(x, y, e.clientX - sr.left);
  });
  const endDrag = () => { drag = null; $('magnifier').hidden = true; };
  overlay.addEventListener('pointerup', endDrag);
  overlay.addEventListener('pointercancel', endDrag);

  function drawMagnifier(x, y, stageX) {
    const m = $('magnifier');
    m.style.left = stageX < geom.sw / 2 ? 'auto' : '8px';
    m.style.right = stageX < geom.sw / 2 ? '8px' : 'auto';
    const c = m.querySelector('canvas'), ctx = c.getContext('2d');
    const zoom = 3 * geom.k, size = c.width / zoom;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(editing.original, x - size / 2, y - size / 2, size, size, 0, 0, c.width, c.height);
    ctx.strokeStyle = '#4B5320'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(60, 48); ctx.lineTo(60, 72); ctx.moveTo(48, 60); ctx.lineTo(72, 60); ctx.stroke();
  }

  window.addEventListener('resize', () => { if ($('screen-edit').classList.contains('active')) drawEdit(); });

  $('edit-auto').addEventListener('click', async () => {
    if (!(await ensureCv())) { busy(false); toast('Auto-Erkennung nicht verfügbar'); return; }
    busy(false);
    const c = Scanner.detect(editing.original);
    if (c) { editing.corners = c; drawOverlay(); toast('Ränder erkannt'); } else toast('Keine Ränder gefunden');
  });
  $('edit-full').addEventListener('click', () => {
    editing.corners = Scanner.defaultCorners(editing.original.width, editing.original.height, 0);
    drawOverlay();
  });
  $('edit-cancel').addEventListener('click', () => {
    const back = editing && editing.pageId ? 'page' : 'home';
    editing = null;
    show(back);
  });
  $('edit-ok').addEventListener('click', async () => {
    const c = Scanner.orderCorners(editing.corners);
    if (Scanner.polygonArea(c) < 400) { toast('Fläche zu klein'); return; }
    busy(true, 'Seite wird gerade gezogen …');
    await nextFrame();
    try {
      if (editing.pageId) {
        const p = pages.find((x) => x.id === editing.pageId);
        p.corners = c;
        p.warped = Scanner.warp(p.original, c);
        render(p);
        renderList();
        editing = null;
        busy(false);
        openPage(p);
      } else {
        await addPage(editing.original, c);
        editing = null;
        busy(false);
        show('home');
        toast(`Seite ${pages.length} hinzugefügt`);
      }
    } catch (e) {
      busy(false);
      console.error(e);
      toast('Fehler: ' + e.message);
    }
  });

  /* ---------- Einzelne Seite ---------- */
  // Ganze Seite einpassen (nie abschneiden)
  function pageEinpassen() {
    const c = $('page-canvas'), st = $('page-stage');
    if (!c.width || !st.clientWidth) return;
    const k = Math.min((st.clientWidth - 8) / c.width, (st.clientHeight - 8) / c.height);
    c.style.width = Math.floor(c.width * k) + 'px';
    c.style.height = Math.floor(c.height * k) + 'px';
  }
  function drawPage() {
    const c = $('page-canvas'), r = viewing.rendered;
    c.width = r.width; c.height = r.height;
    c.getContext('2d').drawImage(r, 0, 0);
    const i = pages.indexOf(viewing);
    $('page-title').textContent = `Seite ${i + 1} von ${pages.length}`;
    $('page-prev').hidden = i <= 0;
    $('page-next').hidden = i >= pages.length - 1;
    const pk = $('page-punkte'); pk.innerHTML = '';
    if (pages.length > 1) pages.forEach((_, j) => { const s = document.createElement('span'); if (j === i) s.className = 'an'; pk.appendChild(s); });
    document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.filter === viewing.filter)));
    requestAnimationFrame(pageEinpassen);
  }
  function openPage(p) { viewing = p; show('page'); drawPage(); }
  function blaettern(d) {
    const j = pages.indexOf(viewing) + d;
    if (j < 0 || j >= pages.length) return;
    viewing = pages[j]; drawPage();
  }
  $('page-prev').addEventListener('click', () => blaettern(-1));
  $('page-next').addEventListener('click', () => blaettern(1));
  window.addEventListener('resize', () => { if ($('screen-page').classList.contains('active')) pageEinpassen(); });
  // Pfeiltasten am PC
  document.addEventListener('keydown', (e) => {
    if (!$('screen-page').classList.contains('active') || document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowLeft') blaettern(-1);
    else if (e.key === 'ArrowRight') blaettern(1);
    else if (e.key === 'Delete') $('page-delete').click();
  });
  // Wischen am Handy
  (() => {
    let x0 = null;
    const st = $('page-stage');
    st.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    st.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 60) blaettern(dx < 0 ? 1 : -1);
    });
  })();

  document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', async () => {
    if (viewing.filter === b.dataset.filter) return;
    viewing.filter = b.dataset.filter;
    busy(true, 'Filter …'); await nextFrame();
    render(viewing); busy(false); drawPage(); renderList();
  }));
  $('page-rotate').addEventListener('click', () => {
    viewing.rotation = (viewing.rotation + 1) % 4;
    render(viewing); drawPage(); renderList();
  });
  $('page-recrop').addEventListener('click', () => {
    editing = { original: viewing.original, corners: viewing.corners.map((p) => ({ ...p })), pageId: viewing.id };
    $('edit-hint').textContent = 'Ziehe die Ecken auf die Blattkanten.';
    show('edit');
  });
  $('page-delete').addEventListener('click', () => {
    const i = pages.indexOf(viewing);
    if (!confirm(`Seite ${i + 1} löschen?`)) return;
    pages.splice(i, 1);
    renderList();
    toast(`Seite ${i + 1} gelöscht`);
    if (!pages.length) { viewing = null; show('home'); return; }
    viewing = pages[Math.min(i, pages.length - 1)];   // gleich die nächste Seite zeigen
    drawPage();
  });
  $('page-back').addEventListener('click', () => show('home'));
  $('page-done').addEventListener('click', () => show('home'));

  /* ---------- PDF ---------- */
  function defaultName() {
    const d = new Date(), z = (n) => String(n).padStart(2, '0');
    return `Scan_${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`;
  }

  // Unsichtbarer Text genau über den erkannten Wörtern: Das PDF sieht aus wie der Scan,
  // man kann aber darin suchen, Text markieren und kopieren.
  function toPdfText(s) {
    return s.replace(/[„“”«»]/g, '"').replace(/[‚‘’‹›]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...')
      .replace(/[^\x20-\x7E\xA0-\xFF€]/g, '');
  }
  function addTextLayer(doc, words, ox, oy, k) {
    doc.setFont('helvetica', 'normal');
    for (const w of words) {
      const txt = toPdfText(w.text);
      if (!txt) continue;
      const hMm = (w.y1 - w.y0) * k, wMm = (w.x1 - w.x0) * k;
      if (hMm <= 0 || wMm <= 0) continue;
      doc.setFontSize(Math.max(2, hMm / 0.3528));       // mm → Punkt
      const natural = doc.getTextWidth(txt);
      doc.text(txt, ox + w.x0 * k, oy + w.y1 * k, {
        renderingMode: 'invisible',
        baseline: 'bottom',
        horizontalScale: natural > 0 ? wMm / natural : 1,
      });
    }
  }

  function buildPdf() {
    const { jsPDF } = window.jspdf;
    let doc = null;
    for (const p of pages) {
      const c = p.rendered;
      const landscape = c.width > c.height;
      const pw = landscape ? 297 : 210, ph = landscape ? 210 : 297;
      if (!doc) doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: landscape ? 'l' : 'p', compress: true });
      else doc.addPage('a4', landscape ? 'l' : 'p');
      const k = Math.min(pw / c.width, ph / c.height);
      const w = c.width * k, h = c.height * k;
      const jpg = c.toDataURL('image/jpeg', 0.88);
      const ox = (pw - w) / 2, oy = (ph - h) / 2;
      doc.addImage(jpg, 'JPEG', ox, oy, w, h, undefined, 'FAST');
      if (p.words && p.words.length) addTextLayer(doc, p.words, ox, oy, k);
    }
    doc.setProperties({ title: 'POSTFIX Scan', creator: 'POSTFIX' });
    return doc.output('blob');
  }

  $('btn-finish').addEventListener('click', () => { ab.datei = null; warteschlange.length = 0; openAblage(); });
  const direktAblage = () => !!(window.OneDrive && OneDrive.eingerichtet());
  function openTeilen() {
    $('pdf-name').value = defaultName();
    $('pdf-info').textContent = `${pages.length} ${pages.length === 1 ? 'Seite' : 'Seiten'} · A4`;
    const canShareFiles = !!(navigator.canShare && window.isSecureContext);
    $('pdf-tip').innerHTML = canShareFiles
      ? '<b>Ablage in OneDrive:</b><ol><li>Im Teilen-Menü <b>OneDrive</b> wählen</li><li>Ordner <b>POSTFIX › Eingang</b> öffnen</li><li>Hochladen / Sichern</li></ol>'
      : 'Teilen ist hier nicht möglich. Das PDF landet im Ordner <b>Downloads</b>.';
    $('pdf-go').textContent = canShareFiles ? 'Teilen → OneDrive' : 'Herunterladen';
    $('dlg-pdf').showModal();
    updateOcrStatus();
  }
  // Nicht auf die Texterkennung warten: PDF ohne Suchtext
  $('pdf-skip').addEventListener('click', () => {
    pages.forEach((p) => { if (p.ocrState === 'run') { p.ocrToken = null; p.ocrState = 'fail'; } });
    updateOcrStatus();
  });

  $('dlg-pdf').addEventListener('close', async () => {
    if ($('dlg-pdf').returnValue !== 'ok') return;
    let name = ($('pdf-name').value || defaultName()).replace(/[\\/:*?"<>|]+/g, '-').trim();
    if (!/\.pdf$/i.test(name)) name += '.pdf';
    busy(true, 'PDF wird erstellt …');
    await nextFrame();
    let blob;
    try { blob = buildPdf(); } catch (e) { busy(false); console.error(e); toast('PDF-Fehler: ' + e.message); return; }
    busy(false);
    const file = new File([blob], name, { type: 'application/pdf' });
    let saved = false;
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: name });
        saved = true;
      }
    } catch (e) {
      if (e.name === 'AbortError') return; // Teilen abgebrochen: Seiten behalten
      console.warn('Teilen nicht möglich, lade herunter', e);
    }
    if (!saved) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      saved = true;
    }
    toast(`${name} gespeichert (${Math.round(blob.size / 1024)} KB)`);
    setTimeout(() => {
      if (confirm('PDF gespeichert. Seiten leeren und neues Dokument beginnen?')) {
        pages.length = 0;
        renderList();
      }
    }, 600);
  });

  /* ---------- In OneDrive ablegen: Vorschlag → Ja / anderer Ordner ---------- */
  // ab.datei: hochgeladene fertige Datei (statt gescannter Seiten), siehe „Fertige Dateien hochladen“
  const ab = { vorschlag: null, ziel: null, erkannt: '', wahlKat: null, datei: null };
  const warteschlange = [];
  const quelleBlob = () => (ab.datei ? ab.datei.blob : buildPdf());

  // App läuft am PC vom Wächter → kann direkt in den Eingang speichern
  const lokalerPc = location.port === '47812';

  function ablageSicht(welche) {
    $('ab-pc').hidden = welche !== 'pc';
    $('ab-aktionen-pc').hidden = welche !== 'pc';
    $('ab-verfolgen').hidden = welche !== 'verfolgen';
    $('ab-vorschlag').hidden = welche !== 'vorschlag';
    $('ab-wahl').hidden = welche !== 'wahl';
    $('ab-fertig').hidden = welche !== 'fertig';
    $('ab-doc-nav').hidden = true; $('ab-fertig-zahl').hidden = true;   // nur bei „angekommen“ wieder an
    $('dlg-ablage').classList.remove('oben');
    $('ab-aktionen').hidden = welche !== 'vorschlag';
    $('ab-aktionen-fertig').hidden = welche !== 'fertig' && welche !== 'verfolgen';
    $('ab-fuss').hidden = welche === 'fertig' || welche === 'verfolgen';
    $('ab-titel').textContent = { fertig: 'Erledigt', verfolgen: 'Wird einsortiert …', pc: 'Speichern' }[welche]
      || (ab.datei ? 'Datei einordnen' : (lokalerPc ? 'Ordner wählen' : 'In OneDrive ablegen'));
    $('ab-teilen').textContent = lokalerPc ? 'Woanders speichern …' : 'Nur teilen / herunterladen';
    // Hochgeladene Datei: welche, wie viele noch; teilen/woanders speichern ergibt keinen Sinn, dafür „Claude entscheiden lassen“
    const d = ab.datei;
    $('ab-datei').hidden = !d;
    if (d) {
      const gesamt = d.nr + warteschlange.length;
      $('ab-datei').textContent = `📎 ${gesamt > 1 ? `Datei ${d.nr} von ${gesamt}: ` : ''}${d.name}`
        + (d.seiten ? ` · ${d.seiten} ${d.seiten === 1 ? 'Seite' : 'Seiten'}` : '');
    }
    $('ab-teilen').hidden = !!d;
    $('ab-claude').hidden = !(d && lokalerPc);
    $('ab-abbrechen').textContent = d && warteschlange.length ? 'Überspringen' : 'Abbrechen';
    $('ab-neu').textContent = d ? (warteschlange.length ? `Nächste Datei (${warteschlange.length} übrig)` : 'Fertig') : 'Neues Dokument';
  }
  const pfadText = (z) => [z.kategorie, z.absender].filter(Boolean).join(' › ');
  function zeigeZiel() {
    $('ab-pfad').textContent = pfadText(ab.ziel);
    const geaendert = ab.vorschlag && (ab.ziel.kategorie !== ab.vorschlag.kategorie || ab.ziel.absender !== ab.vorschlag.absender);
    $('ab-vorschlag-titel').textContent = geaendert ? 'Dein Ordner' : (ab.vorschlag && ab.vorschlag.gelernt ? 'Vorschlag (wie beim letzten Mal)' : 'Vorschlag');
    $('ab-frage').textContent = geaendert ? 'Hier ablegen?' : 'Passt dieser Ordner?';
    $('ab-ja').textContent = lokalerPc || !direktAblage() || OneDrive.verbunden() ? 'Ja, ablegen' : 'Ja – mit OneDrive verbinden';
    $('ab-hinweis').textContent = lokalerPc ? 'Wird direkt in diesen Ordner gelegt.'
      : (direktAblage() ? '' : 'Danach im Teilen-Menü: OneDrive → POSTFIX › Eingang. Der PC legt es dann in diesen Ordner.');
  }
  function status(t, fehler) { $('ab-status').textContent = t || ''; $('ab-status').classList.toggle('fehler', !!fehler); }

  function vorschlagBerechnen() {
    const d = ab.datei;
    const text = d ? d.text : pages.map((p) => p.text || '').join('\n');
    ab.vorschlag = Classify.vorschlag(text, d ? { datum: d.datum } : undefined);
    ab.erkannt = ab.vorschlag.absender;
    ab.ziel = { kategorie: ab.vorschlag.kategorie, absender: ab.vorschlag.absender };
    // Hochgeladene Datei ohne erkannten Absender: eigenen Namen behalten (meist aussagekräftiger als „Datum_Brief“)
    $('ab-name').value = d ? (ab.vorschlag.absender ? ab.vorschlag.dateiname.replace(/\.pdf$/i, '') : d.basis) + d.endung
      : ab.vorschlag.dateiname;
    zeigeZiel();
    // Für „Teilen“ das PDF schon jetzt bauen: Das Teilen-Menü darf nur direkt nach dem Tippen aufgehen
    ab.pdf = d ? d.blob : null;
    if (!d && !direktAblage()) setTimeout(() => { try { ab.pdf = buildPdf(); } catch (e) { console.warn(e); } }, 50);
  }

  function ablageOcrStatus() {
    if (ab.datei) return;      // hochgeladene Datei ist schon gelesen
    const offen = ocrPending();
    $('ab-ocr').textContent = offen ? `🔎 Text wird gelesen … noch ${offen} ${offen === 1 ? 'Seite' : 'Seiten'}` : '';
    $('ab-skip').hidden = !offen;
    $('ab-ja').disabled = $('ab-nein').disabled = $('ab-pc-eingang').disabled = $('ab-pc-selbst').disabled = !!offen;
    if (!offen && !ab.vorschlag) vorschlagBerechnen();
  }

  function openAblage() {
    ab.vorschlag = null;
    ab.unterordner = null;
    ablageSicht(lokalerPc && !ab.datei ? 'pc' : 'vorschlag');
    status('');
    $('ab-pfad').textContent = '…';
    if (!$('dlg-ablage').open) $('dlg-ablage').showModal();
    if (ab.datei) {
      $('ab-ocr').textContent = ''; $('ab-skip').hidden = true;
      $('ab-ja').disabled = $('ab-nein').disabled = false;
      vorschlagBerechnen();
    } else ablageOcrStatus();
  }

  /* ---------- Fertige Dateien hochladen: lesen → Ordner-Vorschlag → Ja / anderer Ordner ---------- */
  let liestGerade = false;
  async function dateienStarten(files) {
    const ok = files.filter(Dateien.unterstuetzt);
    if (ok.length < files.length) toast(`${files.length - ok.length} Datei(en) übersprungen – nur PDF, Bilder und Word`);
    if (!ok.length) return;
    // läuft schon eine Reihe: hinten anstellen
    if (liestGerade) { warteschlange.push(...ok); toast(`${ok.length} Datei(en) eingereiht`); return; }
    if (ab.datei && $('dlg-ablage').open) { warteschlange.push(...ok); ablageSicht($('ab-fertig').hidden ? 'vorschlag' : 'fertig'); toast(`${ok.length} Datei(en) eingereiht`); return; }
    warteschlange.length = 0;
    warteschlange.push(...ok);
    ab.datei = null;
    naechsteDatei(0);
  }
  async function naechsteDatei(nr) {
    const f = warteschlange.shift();
    if (!f) { ab.datei = null; if ($('dlg-ablage').open) $('dlg-ablage').close(); return; }
    if ($('dlg-ablage').open) $('dlg-ablage').close();
    verfolgt = null;      // Anzeige der vorigen Datei nicht mehr nachführen
    const gesamt = nr + 1 + warteschlange.length;
    const kopf = gesamt > 1 ? `Datei ${nr + 1} von ${gesamt}: ` : '';
    busy(true, kopf + 'wird gelesen …');
    liestGerade = true;
    await nextFrame();
    try {
      const d = await Dateien.lesen(f, (t) => busy(true, kopf + t));
      d.nr = nr + 1;
      ab.datei = d;
    } catch (e) {
      busy(false);
      console.error(e);
      toast(`${f.name}: ${e.message}`);
      return naechsteDatei(nr + 1);
    } finally { liestGerade = false; }
    busy(false);
    openAblage();
  }
  const weiterOderFertig = () => { if (warteschlange.length) naechsteDatei(ab.datei ? ab.datei.nr : 0); else { ab.datei = null; $('dlg-ablage').close(); } };

  $('in-dateien').addEventListener('change', (e) => { const f = [...e.target.files]; e.target.value = ''; dateienStarten(f); });
  // Am PC: Dateien von überall in die App ziehen (Explorer, Desktop, Mail-Anhang …)
  const hatDateien = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  const zielFlaeche = $('ziehen-flaeche');
  // Kontoauszüge haben ihr eigenes Ablagefeld; andere offene Fenster nicht stören
  const eigenesZiel = () => $('screen-konto').classList.contains('active')
    || [...document.querySelectorAll('dialog[open]')].some((d) => d.id !== 'dlg-ablage');
  const flaeche = (an) => {
    document.body.classList.toggle('datei-ziehen', an);
    zielFlaeche.hidden = !an;
    if (zielFlaeche.showPopover) { try { an ? zielFlaeche.showPopover() : zielFlaeche.hidePopover(); } catch (_) {} }
  };
  document.addEventListener('dragover', (e) => {
    if (!hatDateien(e)) return;
    e.preventDefault();                       // sonst öffnet der Browser die Datei selbst
    if (eigenesZiel()) { e.dataTransfer.dropEffect = e.target.closest && e.target.closest('#ka-ablage') ? 'copy' : 'none'; return; }
    e.dataTransfer.dropEffect = 'copy';
    if (zielFlaeche.hidden) flaeche(true);
  });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) flaeche(false); });
  document.addEventListener('dragend', () => flaeche(false));
  document.addEventListener('drop', (e) => {
    flaeche(false);
    if (!hatDateien(e)) return;
    e.preventDefault();
    if (eigenesZiel()) return;
    dateienStarten([...e.dataTransfer.files]);
  });
  $('ab-claude').addEventListener('click', () => inDenEingang(null, null));
  if (window.Dateien) setTimeout(() => { if (navigator.onLine !== false) Dateien.vorladen(); }, 4000);

  $('ab-skip').addEventListener('click', () => {
    pages.forEach((p) => { if (p.ocrState === 'run') { p.ocrToken = null; p.ocrState = 'fail'; } });
    updateOcrStatus();
  });
  $('ab-abbrechen').addEventListener('click', () => {
    if (ab.datei && warteschlange.length) return weiterOderFertig();   // „Überspringen“
    warteschlange.length = 0; $('dlg-ablage').close();
  });
  $('ab-teilen').addEventListener('click', () => {
    if (lokalerPc) return woandersSpeichern();
    $('dlg-ablage').close(); openTeilen();
  });
  $('ab-schliessen').addEventListener('click', () => { warteschlange.length = 0; $('dlg-ablage').close(); });
  $('ab-neu').addEventListener('click', () => {
    if (ab.datei) return weiterOderFertig();
    pages.length = 0; renderList(); $('dlg-ablage').close();
  });

  // ----- Ordner wählen -----
  $('ab-nein').addEventListener('click', () => zeigeKategorien());
  $('ab-pfad-btn').addEventListener('click', () => zeigeKategorien());
  $('ab-zurueck').addEventListener('click', () => {
    ablageSicht('vorschlag'); zeigeZiel();
  });

  // Vorhandene Unterordner je Kategorie: aus dem Archiv (Pfad Kategorie/Unterordner/Datei),
  // am PC zusätzlich die echten Ordner vom Wächter, mit OneDrive-Verbindung auch von dort.
  const unterSortiert = (set) => [...set].sort((x, y) => x.localeCompare(y, 'de', { sensitivity: 'base' }));
  const gemerkteOrdner = () => { try { return JSON.parse(localStorage.getItem('postfix-ordner') || '{}'); } catch { return {}; } };
  // Gleich beim Ablegen merken: ein neuer Unterordner steht so sofort in der Liste, nicht erst nach dem Sortieren
  function ordnerMerken(ziel) {
    if (!ziel || !ziel.kategorie || !ziel.absender) return;
    const g = gemerkteOrdner();
    g[ziel.kategorie] = [...new Set([...(g[ziel.kategorie] || []), ziel.absender])];
    try { localStorage.setItem('postfix-ordner', JSON.stringify(g)); } catch (_) { /* */ }
  }
  async function bekannteUnterordner() {
    const m = {};
    const dazu = (k, u) => { if (k && u && !u.startsWith('_')) (m[k] = m[k] || new Set()).add(u); };
    for (const [k, l] of Object.entries(gemerkteOrdner())) l.forEach((u) => dazu(k, u));
    if (lokalerPc) {
      try {
        const r = await fetch('/ablage/ordner', { cache: 'no-store' });
        if (r.ok) { const j = await r.json(); if (j.ok) for (const [k, l] of Object.entries(j.ordner || {})) l.forEach((u) => dazu(k, u)); }
      } catch (_) { /* älterer Wächter: nur aus dem Archiv */ }
    }
    let arch = window.Archiv && Archiv.aktuell();
    if (lokalerPc && window.Archiv) { try { arch = await Archiv.aktualisieren(); } catch (_) {} }
    for (const d of (arch && arch.dokumente) || []) {
      const t = String(d.datei || '').split(/[\\/]/);
      if (t.length >= 3) dazu(t[0], t[1]);
    }
    return m;
  }
  function zielWaehlen(kat, abs) {
    ab.ziel = { kategorie: kat, absender: abs };
    ablageSicht('vorschlag'); zeigeZiel(); status('');
  }

  // Ordnerwahl als Aufklappliste: Kategorie antippen → darunter alle Unterordner
  async function zeigeKategorien() {
    ab.wahlKat = null;
    ablageSicht('wahl');
    $('ab-wahl-titel').textContent = 'Ordner wählen';
    const liste = $('ab-liste');
    liste.innerHTML = '';
    if (!ab.unterordner) ab.unterordner = bekannteUnterordner();
    const m = await ab.unterordner;
    if ($('ab-wahl').hidden) return;
    liste.innerHTML = '';
    for (const k of Classify.KATEGORIEN) liste.appendChild(katGruppe(k, m));
    const offen = liste.querySelector('.kat-gruppe.offen');
    if (offen) offen.scrollIntoView({ block: 'nearest' });
  }

  function katGruppe(kat, m) {
    const gruppe = document.createElement('div');
    gruppe.className = 'kat-gruppe';
    const kopf = document.createElement('button');
    kopf.type = 'button'; kopf.className = 'kat-kopf';
    const name = document.createElement('span'); name.textContent = '📁 ' + kat;
    const zahl = document.createElement('small');
    const pfeil = document.createElement('i'); pfeil.setAttribute('aria-hidden', 'true'); pfeil.textContent = '▾';
    kopf.append(name, zahl, pfeil);
    const inhalt = document.createElement('div');
    inhalt.className = 'kat-inhalt'; inhalt.hidden = true;
    gruppe.append(kopf, inhalt);
    const namen = new Set(m[kat] || []);
    const zaehlen = () => { zahl.textContent = namen.size ? String(namen.size) : ''; };
    zaehlen();

    const knopf = (text, abs) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = text;
      if (ab.ziel && ab.ziel.kategorie === kat && (ab.ziel.absender || '') === abs) b.classList.add('aktiv');
      b.addEventListener('click', () => zielWaehlen(kat, abs));
      return b;
    };
    const fuellen = () => {
      inhalt.innerHTML = '';
      for (const n of unterSortiert(namen)) inhalt.appendChild(knopf('📁 ' + n, n));
      inhalt.appendChild(knopf('📂 Direkt in „' + kat + '“ (ohne Unterordner)', ''));
      // neuer Unterordner (vorbelegt mit dem erkannten Absender)
      const neu = document.createElement('div');
      neu.className = 'neu';
      neu.innerHTML = '<input type="text" placeholder="Neuer Unterordner (z. B. Absender)" aria-label="Neuer Unterordner"><button type="button">＋ Neu</button>';
      const feld = neu.querySelector('input');
      feld.value = ab.erkannt && !namen.has(ab.erkannt) ? ab.erkannt : '';
      neu.querySelector('button').addEventListener('click', () => {
        const v = feld.value.replace(/[\\/:*?"<>|]+/g, '-').trim();
        if (v) zielWaehlen(kat, v); else feld.focus();
      });
      inhalt.appendChild(neu);
    };

    let geladen = false;
    const klappen = async (auf) => {
      inhalt.hidden = !auf;
      gruppe.classList.toggle('offen', auf);
      kopf.setAttribute('aria-expanded', String(auf));
      if (!auf || geladen) return;
      geladen = true;
      fuellen();
      if (OneDrive.verbunden()) {
        try { (await OneDrive.ordner([kat])).forEach((n) => namen.add(n)); zaehlen(); fuellen(); }
        catch (_) { /* die bekannten Ordner stehen schon da */ }
      }
    };
    kopf.addEventListener('click', () => {
      const auf = inhalt.hidden;
      // immer nur eine Kategorie offen halten
      if (auf) gruppe.parentElement.querySelectorAll('.kat-gruppe.offen').forEach((g) => g.querySelector('.kat-kopf').click());
      klappen(auf);
      if (auf) gruppe.scrollIntoView({ block: 'nearest' });
    });
    kopf.setAttribute('aria-expanded', 'false');
    if (ab.ziel && ab.ziel.kategorie === kat) klappen(true);
    return gruppe;
  }

  // ----- Ablegen -----
  $('ab-ja').addEventListener('click', () => ablegen());

  function dateiname() {
    let n = ($('ab-name').value || ab.vorschlag.dateiname || defaultName()).replace(/[\\/:*?"<>|]+/g, '-').trim();
    const endung = ab.datei ? ab.datei.endung : '.pdf';
    if (!n.toLowerCase().endsWith(endung)) n = n.replace(/\.pdf$/i, '') + endung;
    return n;
  }

  async function ablegen(nachAnmeldung) {
    ordnerMerken(ab.ziel);
    const name = nachAnmeldung ? nachAnmeldung.name : dateiname();
    const ziel = nachAnmeldung ? nachAnmeldung.ziel : ab.ziel;
    if (lokalerPc) return inDenEingang(name, ziel);
    // Hochgeladene Datei: ohne Anmeldung teilen (übersteht die Weiterleitung zu Microsoft nicht), Word immer über den Eingang
    if (!direktAblage() || (ab.datei && (ab.datei.office || !OneDrive.verbunden()))) return teilenMitZiel(ziel, name);
    if (!OneDrive.verbunden()) {
      // Seiten sichern, dann zur Microsoft-Anmeldung – danach geht es automatisch weiter
      status('Weiter zur Microsoft-Anmeldung …');
      await Zwischenspeicher.sichern(pages, { name, ziel, erkannt: ab.erkannt, vorschlag: ab.vorschlag });
      weiterleiten = true;
      return OneDrive.anmelden();
    }
    $('ab-ja').disabled = $('ab-nein').disabled = true;
    status('PDF wird erstellt …');
    await nextFrame();
    try {
      const blob = quelleBlob();
      status('Wird in OneDrive abgelegt …');
      const teile = [ziel.kategorie, ziel.absender].filter(Boolean);
      const item = await OneDrive.ablegen(teile, name, blob);
      // Wurde der Vorschlag geändert, merkt sich die App das für diesen Absender
      const vs = nachAnmeldung ? nachAnmeldung.vorschlag : ab.vorschlag;
      if (vs && (vs.kategorie !== ziel.kategorie || vs.absender !== ziel.absender)) {
        Classify.merken(nachAnmeldung ? nachAnmeldung.erkannt : ab.erkannt, ziel.kategorie, ziel.absender);
      }
      $('ab-fertig-titel').textContent = 'Abgelegt in';
      $('ab-fertig-pfad').textContent = pfadText(ziel);
      $('ab-fertig-name').textContent = (item && item.name) || name;
      status('');
      ablageSicht('fertig');
      Zwischenspeicher.leeren();
    } catch (e) {
      console.error(e);
      if (e.code === 'login') { status('Anmeldung abgelaufen – bitte noch einmal „Ja“ tippen.', true); zeigeZiel(); }
      else status('Ablegen fehlgeschlagen: ' + e.message, true);
    } finally {
      $('ab-ja').disabled = $('ab-nein').disabled = false;
    }
  }

  // Ohne OneDrive-Anmeldung: teilen. Der bestätigte Ordner steckt im Dateinamen
  // („@@Kategorie~~Absender~~Name.pdf“); der Wächter am PC legt die Datei genau dorthin.
  function zielDateiname(ziel, name) {
    const s = (t) => (t || '').replace(/~/g, '-');
    return `@@${s(ziel.kategorie)}~~${s(ziel.absender)}~~${name}`;
  }
  async function teilenMitZiel(ziel, name) {
    let blob = ab.pdf;
    if (!blob) { status('PDF wird erstellt …'); await nextFrame(); blob = quelleBlob(); }
    const file = new File([blob], zielDateiname(ziel, name), { type: ab.datei ? ab.datei.mime : 'application/pdf' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: name });
      else herunterladen(blob, file.name);
    } catch (e) {
      if (e.name === 'AbortError') { status('Teilen abgebrochen – nichts abgelegt.'); return; }
      console.warn('Teilen nicht möglich, lade herunter', e);
      herunterladen(blob, file.name);
    }
    if (ab.vorschlag && (ab.vorschlag.kategorie !== ziel.kategorie || ab.vorschlag.absender !== ziel.absender)) {
      Classify.merken(ab.erkannt, ziel.kategorie, ziel.absender);
    }
    $('ab-fertig-titel').textContent = 'Landet in ca. 1 Minute in';
    $('ab-fertig-pfad').textContent = pfadText(ziel);
    $('ab-fertig-name').textContent = name + ' · sobald der PC es im Eingang sieht';
    status('');
    ablageSicht('fertig');
  }
  /* ----- Am PC: direkt in OneDrive › POSTFIX › Eingang, dann verfolgen, wo es landet ----- */
  $('ab-pc-eingang').addEventListener('click', () => inDenEingang(null, null));
  $('ab-pc-selbst').addEventListener('click', () => { ablageSicht('vorschlag'); zeigeZiel(); status(''); });

  function zeitName() {
    const d = new Date(), z = (x) => String(x).padStart(2, '0');
    return `Scan_${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.pdf`;
  }

  // ziel = null: Claude entscheidet. Sonst bestätigter Ordner (der Wächter legt genau dorthin).
  async function inDenEingang(name, ziel) {
    const knoepfe = ['ab-pc-eingang', 'ab-pc-selbst', 'ab-ja', 'ab-nein', 'ab-claude'];
    knoepfe.forEach((k) => { $(k).disabled = true; });
    const datei = ab.datei;
    status(datei ? 'Wird übertragen …' : 'PDF wird erstellt …');
    await nextFrame();
    try {
      const blob = quelleBlob();
      // „Claude entscheidet“ bei hochgeladener Datei: Originalname behalten, hilft beim Sortieren
      const dateiName = ziel ? zielDateiname(ziel, name) : (datei ? datei.basis + datei.endung : zeitName());
      status('Wird im Eingang gespeichert …');
      const r = await fetch('/ablage?name=' + encodeURIComponent(dateiName), { method: 'POST', headers: { 'Content-Type': datei ? datei.mime : 'application/pdf' }, body: blob });
      const j = await r.json();
      if (!j.ok) throw new Error(j.fehler || 'Speichern fehlgeschlagen');
      if (ziel && ab.vorschlag && (ab.vorschlag.kategorie !== ziel.kategorie || ab.vorschlag.absender !== ziel.absender)) {
        Classify.merken(ab.erkannt, ziel.kategorie, ziel.absender);
      }
      status('');
      const seitenZahl = datei ? 0 : pages.length;
      if (!datei) { pages.length = 0; renderList(); }          // sicher im Eingang → Seiten leeren
      verfolgen(j.name, !!ziel, seitenZahl);
    } catch (e) {
      status((e.message === 'Failed to fetch' ? 'Der Wächter antwortet nicht.' : e.message)
        + (datei ? ' – nichts gespeichert.' : ' – nichts gespeichert, die Seiten bleiben erhalten.'), true);
    } finally {
      knoepfe.forEach((k) => { $(k).disabled = false; });
    }
  }

  let verfolgt = null;
  function schritt(nr) {
    ['ab-s1', 'ab-s2', 'ab-s3'].forEach((id, i) => { $(id).className = i + 1 < nr ? 'erledigt' : (i + 1 === nr ? 'aktiv' : ''); });
  }
  function verfolgen(name, bestaetigt, seitenZahl) {
    const meinAuftrag = verfolgt = { name, start: Date.now(), seitenZahl };
    ablageSicht('verfolgen');
    $('ab-s2').textContent = bestaetigt ? 'Wird in deinen Ordner gelegt …' : 'Claude liest und sortiert …';
    $('ab-verfolgen-text').textContent = bestaetigt ? 'Dauert nur ein paar Sekunden.'
      : 'Das dauert meist 1–3 Minuten. Du kannst das Fenster schließen – POSTFIX meldet sich, sobald es abgelegt ist.';
    schritt(2);
    const runde = async () => {
      if (verfolgt !== meinAuftrag) return;
      let s;
      try { s = await (await fetch('/ablage/status?name=' + encodeURIComponent(name), { cache: 'no-store' })).json(); } catch { s = null; }
      if (s && s.zustand === 'fertig') return angekommen(s, meinAuftrag.seitenZahl);
      if (s && s.zustand === 'unbekannt' && Date.now() - meinAuftrag.start > 20000) {
        return angekommen({ datei: null }, meinAuftrag.seitenZahl);
      }
      if (s && s.geteilt) {
        $('ab-s2').textContent = `${s.dokumente.length} Dokumente erkannt – ${s.fertig} von ${s.dokumente.length} abgelegt …`;
      }
      if (Date.now() - meinAuftrag.start > 15 * 60 * 1000) {
        $('ab-verfolgen-text').textContent = 'Dauert ungewöhnlich lange. Das Dokument liegt sicher im Eingang – schau später in OneDrive › POSTFIX › Übersicht.md.';
        return;
      }
      setTimeout(runde, 3000);
    };
    setTimeout(runde, 1500);
  }
  // Ergebnis anzeigen. Wurde der Scan in mehrere Briefe geteilt, kommt jeder einzeln – mit Pfeilen blättern.
  function angekommen(s, seitenZahl) {
    verfolgt = null;
    schritt(4);
    ab.docs = s.dokumente && s.dokumente.length ? s.dokumente : [s];
    ablageSicht('fertig');
    const n = ab.docs.length;
    const zahl = $('ab-fertig-zahl');
    zahl.textContent = (seitenZahl ? `${seitenZahl} Seite${seitenZahl === 1 ? '' : 'n'} gescannt → ` : '')
      + `${n} Dokument${n === 1 ? '' : 'e'} abgelegt`;
    zahl.hidden = !(seitenZahl || n > 1);
    zeigeDoc(0);
    if (!$('dlg-ablage').open) {
      const d = ab.docs[0], teile = d.datei ? d.datei.split('/').slice(0, -1) : [];
      toast(n > 1 ? `${n} Dokumente einsortiert` : (d.datei ? 'Abgelegt in ' + teile.join(' › ') : 'Dokument einsortiert'));
    }
  }
  function zeigeDoc(i) {
    const n = ab.docs.length;
    ab.docIdx = Math.max(0, Math.min(n - 1, i));
    const s = ab.docs[ab.docIdx];
    $('ab-doc-nav').hidden = n < 2;
    $('dlg-ablage').classList.toggle('oben', n > 1);
    $('ab-doc-nr').textContent = `Dokument ${ab.docIdx + 1} von ${n}` + (s.seiten ? ` · Seite${/[–-]/.test(s.seiten) ? 'n' : ''} ${s.seiten}` : '');
    $('ab-doc-prev').disabled = ab.docIdx === 0;
    $('ab-doc-next').disabled = ab.docIdx === n - 1;
    const teile = s.datei ? s.datei.split('/') : [];
    const datei = teile.pop();
    $('ab-fertig-titel').textContent = s.zustand === 'laeuft' ? 'Wird noch einsortiert …'
      : s.wie === 'duplikat' ? 'Schon vorhanden – abgelegt als Duplikat in' : 'Abgelegt in';
    $('ab-fertig-pfad').textContent = s.datei ? ['POSTFIX', ...teile].join(' › ') : 'POSTFIX (siehe Übersicht.md)';
    $('ab-fertig-name').textContent = datei || 'Sortiert – den genauen Ort zeigt die Übersicht.';
    const info = $('ab-fertig-info'); info.innerHTML = '';
    const zeile = (t) => { const p = document.createElement('p'); p.textContent = t; info.appendChild(p); };
    if (s.betreff || s.absender) zeile('✉️ ' + [s.absender, s.betreff].filter(Boolean).join(' – '));
    if (s.nr) zeile('🔢 Nr. ' + s.nr + ' – aufs Papier-Original schreiben');
    if (s.kurz) zeile(({ rot: '🔴 ', gelb: '🟡 ', gruen: '🟢 ' }[s.ampel] || '') + s.kurz);
    if (s.was_tun && s.ampel !== 'gruen') zeile('👉 ' + s.was_tun);
    if (s.frist) zeile('⏰ bis ' + s.frist.split('-').reverse().join('.'));
    info.hidden = !info.childElementCount;
    $('ab-zeigen').hidden = !s.datei;
    ab.fertigDatei = s.datei;
  }
  $('ab-doc-prev').addEventListener('click', () => zeigeDoc(ab.docIdx - 1));
  $('ab-doc-next').addEventListener('click', () => zeigeDoc(ab.docIdx + 1));
  document.addEventListener('keydown', (e) => {
    if (!$('dlg-ablage').open || $('ab-doc-nav').hidden) return;
    if (e.key === 'ArrowLeft') zeigeDoc(ab.docIdx - 1);
    else if (e.key === 'ArrowRight') zeigeDoc(ab.docIdx + 1);
  });
  $('ab-zeigen').addEventListener('click', async () => {
    try {
      const j = await (await fetch('/ablage/zeigen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ datei: ab.fertigDatei }) })).json();
      if (!j.ok) toast(j.fehler);
    } catch { toast('Der Wächter antwortet nicht.'); }
  });

  // „Woanders speichern …“: normaler Speichern-unter-Dialog von Windows
  async function woandersSpeichern() {
    const name = (ab.vorschlag && ab.vorschlag.dateiname) || defaultName();
    let n = name.replace(/[\\/:*?"<>|]+/g, '-').trim(); if (!/\.pdf$/i.test(n)) n += '.pdf';
    status('PDF wird erstellt …'); await nextFrame();
    const blob = buildPdf();
    if (window.showSaveFilePicker) {
      try {
        const h = await window.showSaveFilePicker({ suggestedName: n, types: [{ description: 'PDF', accept: { 'application/pdf': ['.pdf'] } }] });
        const w = await h.createWritable(); await w.write(blob); await w.close();
        status('');
        $('ab-fertig-titel').textContent = 'Gespeichert als';
        $('ab-fertig-pfad').textContent = h.name;
        $('ab-fertig-name').textContent = 'Dort, wo du es gewählt hast. Nicht in POSTFIX einsortiert.';
        $('ab-fertig-info').hidden = true; $('ab-zeigen').hidden = true;
        ablageSicht('fertig');
        return;
      } catch (e) { if (e.name === 'AbortError') { status(''); return; } }
    }
    herunterladen(blob, n);
    status('Im Ordner „Downloads“ gespeichert.');
  }

  function herunterladen(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  /* ---------- Zwischenspeicher (IndexedDB): Seiten überstehen die Anmeldung bei Microsoft ---------- */
  const Zwischenspeicher = {
    db() {
      return new Promise((res, rej) => {
        const r = indexedDB.open('postfix', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    },
    async tx(mode, fn) {
      const db = await this.db();
      return new Promise((res, rej) => {
        const t = db.transaction('kv', mode); const s = t.objectStore('kv');
        const out = fn(s);
        t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error);
      });
    },
    async sichern(seiten, auftrag) {
      const daten = [];
      for (const p of seiten) {
        const blob = await new Promise((r) => p.rendered.toBlob(r, 'image/jpeg', 0.92));
        daten.push({ blob, words: p.words || null, text: p.text || '', w: p.rendered.width, h: p.rendered.height });
      }
      await this.tx('readwrite', (s) => s.put({ daten, auftrag, zeit: Date.now() }, 'ausstehend'));
    },
    async holen() { try { return await this.tx('readonly', (s) => s.get('ausstehend')); } catch { return null; } },
    async leeren() { try { await this.tx('readwrite', (s) => s.delete('ausstehend')); } catch { /* */ } },
  };

  async function seitenWiederherstellen(gesichert) {
    for (const d of gesichert.daten) {
      const c = await fileToCanvas(d.blob);
      const page = { id: nextId++, original: c, corners: Scanner.defaultCorners(c.width, c.height, 0), rotation: 0, filter: 'color', warped: c, rendered: c, thumb: makeThumb(c), words: d.words, text: d.text, ocrState: d.words ? 'done' : 'fail' };
      pages.push(page);
    }
    renderList();
  }

  // Beim Start: Rückkehr von der Microsoft-Anmeldung?
  (async () => {
    if (!window.OneDrive || !OneDrive.eingerichtet()) return;
    let angemeldet = false;
    try { angemeldet = await OneDrive.rueckkehr(); } catch (e) { toast('Anmeldung: ' + e.message); }
    const gesichert = await Zwischenspeicher.holen();
    if (!gesichert || !gesichert.daten || Date.now() - gesichert.zeit > 3600e3) return;
    await seitenWiederherstellen(gesichert);
    if (angemeldet || OneDrive.verbunden()) {
      ab.vorschlag = gesichert.auftrag.vorschlag; ab.erkannt = gesichert.auftrag.erkannt; ab.ziel = gesichert.auftrag.ziel;
      $('ab-name').value = gesichert.auftrag.name;
      ablageSicht('vorschlag'); zeigeZiel(); status('');
      $('dlg-ablage').showModal();
      ablegen(gesichert.auftrag);
    } else {
      toast('Seiten wiederhergestellt');
    }
  })();

  /* ---------- Echter Scanner am PC (wie die Windows-Scan-App) ---------- */
  // Spricht mit dem Scan-Dienst des Wächters auf diesem PC (werkzeuge/scan-dienst.js).
  // Läuft die App selbst vom Wächter (PC-Verknüpfung), ist es dieselbe Adresse.
  const SCAN_URL = location.port === '47812' ? location.origin : 'http://127.0.0.1:47812';
  const sc = { liste: [], laeuft: false, einst: {} };
  try { sc.einst = JSON.parse(localStorage.getItem('postfix-scanner') || '{}'); } catch { sc.einst = {}; }
  const QUELLE_TEXT = { flachbett: 'Flachbett', einzug: 'Einzug', duplex: 'Beidseitig' };
  const FARBE_TEXT = { farbe: 'Farbe', grau: 'Graustufen', sw: 'Schwarzweiß' };

  function scStatus(t, fehler) { const el = $('sc-status'); el.textContent = t || ''; el.classList.toggle('fehler', !!fehler); }
  function scMerken() { try { localStorage.setItem('postfix-scanner', JSON.stringify(sc.einst)); } catch { /* */ } }
  async function scAnfrage(pfad, body) {
    const r = await fetch(SCAN_URL + pfad, body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' });
    return r.json();
  }

  function scSeg(id, werte, texte, aktiv, onWahl) {
    const box = $(id); box.innerHTML = '';
    werte.forEach((w) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'radio'); b.textContent = texte[w] || w;
      b.setAttribute('aria-checked', String(w === aktiv));
      b.addEventListener('click', () => { onWahl(w); });
      box.appendChild(b);
    });
  }

  function scGeraet() { return sc.liste.find((s) => s.id === sc.einst.id) || sc.liste[0]; }

  function scZeichnen() {
    const g = scGeraet();
    const da = !!g;
    $('sc-optionen').hidden = !da;
    $('sc-vorschau-btn').disabled = !da || sc.laeuft;
    $('sc-scan').disabled = !da || sc.laeuft;
    if (!da) return;
    sc.einst.id = g.id;
    const sel = $('sc-geraet'); sel.innerHTML = '';
    sc.liste.forEach((s) => { const o = document.createElement('option'); o.value = s.id; o.textContent = s.name || 'Scanner'; o.selected = s.id === g.id; sel.appendChild(o); });
    const quellen = g.quellen && g.quellen.length ? g.quellen : ['flachbett'];
    if (!quellen.includes(sc.einst.quelle)) sc.einst.quelle = quellen[0];
    scSeg('sc-quelle', quellen, QUELLE_TEXT, sc.einst.quelle, (w) => { sc.einst.quelle = w; scMerken(); scZeichnen(); });
    if (!FARBE_TEXT[sc.einst.farbe]) sc.einst.farbe = 'farbe';
    scSeg('sc-farbe', ['farbe', 'grau', 'sw'], FARBE_TEXT, sc.einst.farbe, (w) => { sc.einst.farbe = w; scMerken(); scZeichnen(); });
    const dpis = g.dpi && g.dpi.length ? g.dpi : [150, 200, 300, 600];
    if (!dpis.includes(Number(sc.einst.dpi))) sc.einst.dpi = dpis.includes(300) ? 300 : dpis[Math.floor(dpis.length / 2)];
    const ds = $('sc-dpi'); ds.innerHTML = '';
    dpis.forEach((d) => { const o = document.createElement('option'); o.value = d; o.textContent = `${d} dpi${d === 300 ? ' (empfohlen)' : ''}`; o.selected = d === Number(sc.einst.dpi); ds.appendChild(o); });
    $('sc-vorschau-btn').hidden = sc.einst.quelle !== 'flachbett';
    scMerken();
  }

  async function scLaden() {
    $('sc-optionen').hidden = true; $('sc-keiner').hidden = true; $('sc-nicht-da').hidden = true;
    scStatus('Scanner werden gesucht …');
    try {
      const r = await scAnfrage('/scanner');
      if (!r.ok) throw new Error(r.fehler || 'Fehler');
      sc.liste = r.scanner || [];
      scStatus('');
      if (!sc.liste.length) { $('sc-keiner').hidden = false; }
      else {
        const g = scGeraet();
        if (g && g.hinweis) scStatus(g.hinweis, true);
      }
      scZeichnen();
    } catch (e) {
      sc.liste = []; scZeichnen();
      scStatus('');
      $('sc-nicht-da').hidden = false;
    }
  }

  async function scLos(vorschau) {
    if (sc.laeuft) return;
    sc.laeuft = true; scZeichnen();
    const g = scGeraet();
    scStatus(vorschau ? 'Vorschau wird gescannt …' : (sc.einst.quelle === 'flachbett' ? 'Wird gescannt …' : 'Einzug wird gescannt …'));
    if (!vorschau) busy(true, 'Wird gescannt …');
    try {
      const r = await scAnfrage('/scanner/scan', { id: g.id, quelle: sc.einst.quelle, farbe: sc.einst.farbe, dpi: Number(sc.einst.dpi), vorschau });
      if (!r.ok) throw new Error(r.fehler || 'Scannen fehlgeschlagen');
      if (vorschau) {
        const img = $('sc-bild'); img.src = r.seiten[0]; img.hidden = false; $('sc-leer').hidden = true;
        scStatus('Vorschau fertig. Liegt das Blatt richtig? Dann „Scannen“.');
      } else {
        let n = 0;
        for (const url of r.seiten) {
          busy(true, `Seite ${++n} von ${r.seiten.length} wird übernommen …`);
          await nextFrame();
          const blob = await (await fetch(url)).blob();
          const c = await fileToCanvas(blob);
          // Vom Scanner kommt schon ein sauberes, gerades Bild → so übernehmen (Filter später änderbar)
          await addPage(c, Scanner.defaultCorners(c.width, c.height, 0), sc.einst.farbe === 'sw' ? 'bw' : 'color');
        }
        const img = $('sc-bild'); img.src = r.seiten[r.seiten.length - 1]; img.hidden = false; $('sc-leer').hidden = true;
        busy(false);
        scStatus(`✓ ${n} ${n === 1 ? 'Seite' : 'Seiten'} übernommen – insgesamt ${pages.length}. Nächstes Blatt einlegen oder „Fertig“.`);
        $('sc-fertig-zahl').textContent = `Fertig (${pages.length})`;
      }
    } catch (e) {
      busy(false);
      scStatus(e.message === 'Failed to fetch' ? 'Der Scan-Dienst ist nicht erreichbar.' : e.message, true);
    } finally {
      sc.laeuft = false; scZeichnen();
    }
  }

  $('btn-scanner').addEventListener('click', () => {
    show('scanner');
    $('sc-fertig-zahl').textContent = pages.length ? `Fertig (${pages.length})` : 'Fertig';
    scLaden();
  });
  $('sc-zurueck').addEventListener('click', () => show('home'));
  $('sc-fertig').addEventListener('click', () => show('home'));
  $('sc-neu-suchen').addEventListener('click', scLaden);
  $('sc-nochmal').addEventListener('click', scLaden);
  $('sc-geraet').addEventListener('change', (e) => { sc.einst.id = e.target.value; scZeichnen(); });
  $('sc-dpi').addEventListener('change', (e) => { sc.einst.dpi = Number(e.target.value); scMerken(); });
  $('sc-vorschau-btn').addEventListener('click', () => scLos(true));
  $('sc-scan').addEventListener('click', () => scLos(false));

  let weiterleiten = false;
  window.addEventListener('beforeunload', (e) => { if (pages.length && !weiterleiten) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- Offline / Installierbar ---------- */
  if ('serviceWorker' in navigator && window.isSecureContext) {
    // Neue Version (siehe version.js): sofort neu laden (wenn gerade keine Seiten in Arbeit sind), sonst Hinweis.
    // Ohne das blieb nach einem Update erst einmal die alte Version aus dem Offline-Speicher sichtbar.
    const hatteAlte = !!navigator.serviceWorker.controller;
    let neuGeladen = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hatteAlte || neuGeladen) return;
      if (!pages.length) { neuGeladen = true; location.reload(); }
      else toast('Neue POSTFIX-Version da – nach dem Ablegen neu laden (F5).');
    });
    navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch((e) => console.warn('Service Worker', e));
  }

  $('app-version').textContent = 'v' + (window.POSTFIX_VERSION || '?');
  $('app-version').title = 'POSTFIX-Version ' + (window.POSTFIX_VERSION || '?');
  renderList();
  window.__postfix = { pages }; // für Tests
})();
