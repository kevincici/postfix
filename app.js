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

  async function addPage(original, corners) {
    const page = { id: nextId++, original, corners, rotation: 0, filter: 'doc' };
    page.warped = Scanner.warp(original, corners);
    render(page);
    pages.push(page);
    renderList();
    return page;
  }

  $('in-camera').addEventListener('change', (e) => { onFiles([...e.target.files], true); e.target.value = ''; });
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
    ctx.strokeStyle = '#4fd1c5'; ctx.lineWidth = 1.5;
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
  function drawPage() {
    const c = $('page-canvas'), r = viewing.rendered;
    c.width = r.width; c.height = r.height;
    c.getContext('2d').drawImage(r, 0, 0);
    $('page-title').textContent = `Seite ${pages.indexOf(viewing) + 1} von ${pages.length}`;
    document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.filter === viewing.filter)));
  }
  function openPage(p) { viewing = p; show('page'); drawPage(); }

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
    if (!confirm('Diese Seite löschen?')) return;
    pages.splice(pages.indexOf(viewing), 1);
    viewing = null;
    renderList();
    show('home');
  });
  $('page-back').addEventListener('click', () => show('home'));
  $('page-done').addEventListener('click', () => show('home'));

  /* ---------- PDF ---------- */
  function defaultName() {
    const d = new Date(), z = (n) => String(n).padStart(2, '0');
    return `Scan_${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`;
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
      doc.addImage(jpg, 'JPEG', (pw - w) / 2, (ph - h) / 2, w, h, undefined, 'FAST');
    }
    doc.setProperties({ title: 'POSTFIX Scan', creator: 'POSTFIX' });
    return doc.output('blob');
  }

  $('btn-finish').addEventListener('click', () => {
    $('pdf-name').value = defaultName();
    $('pdf-info').textContent = `${pages.length} ${pages.length === 1 ? 'Seite' : 'Seiten'} · A4`;
    const canShareFiles = !!(navigator.canShare && window.isSecureContext);
    $('pdf-tip').innerHTML = canShareFiles
      ? '<b>Ablage in OneDrive:</b><ol><li>Im Teilen-Menü <b>OneDrive</b> wählen</li><li>Ordner <b>POSTFIX › Eingang</b> öffnen</li><li>Hochladen / Sichern</li></ol>'
      : 'Teilen ist hier nicht möglich. Das PDF landet im Ordner <b>Downloads</b>.';
    $('pdf-go').textContent = canShareFiles ? 'Teilen → OneDrive' : 'Herunterladen';
    $('dlg-pdf').showModal();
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

  window.addEventListener('beforeunload', (e) => { if (pages.length) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- Offline / Installierbar ---------- */
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service Worker', e));
  }

  renderList();
  window.__postfix = { pages }; // für Tests
})();
