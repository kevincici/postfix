/* POSTFIX – Backup: alles (Ablage + Programm) als ZIP auf einen Datenträger deiner Wahl (C:, D:, USB-Stick …).
 * Nur in der PC-App (vom Wächter); das Packen macht der Wächter (werkzeuge/backup.js), die App wählt das Ziel und zeigt den Stand. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const amPc = location.port === '47812';
  const mb = (n) => n >= 1073741824 ? (n / 1073741824).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(n / 1048576)) + ' MB';
  const api = async (pfad, post, body) => (await fetch('/ablage/backup/' + pfad, post ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) } : { cache: 'no-store' })).json();
  let timer = null;

  function ansicht(name) { for (const a of ['wahl', 'lauf', 'fertig']) $('bk-' + a).hidden = a !== name; }
  function meldung(t, fehler) { const m = $('bk-meldung'); m.textContent = t || ''; m.className = 'status' + (fehler ? ' fehler' : ''); }

  async function laufwerkeZeigen() {
    const box = $('bk-laufwerke');
    box.innerHTML = '<p class="muted">Suche Laufwerke …</p>';
    let l = [];
    try { l = (await api('laufwerke')).laufwerke || []; } catch { box.innerHTML = '<p class="muted">Der Wächter antwortet nicht – läuft POSTFIX am PC?</p>'; return; }
    const zuletzt = localStorage.getItem('postfix.backupZiel') || '';
    box.innerHTML = l.map((d) => `<button type="button" data-p="${esc(d.pfad)}" class="${zuletzt && zuletzt.toLowerCase().startsWith(d.pfad.toLowerCase()) ? 'aktiv' : ''}">
      <span class="ico">${d.typ.startsWith('USB') ? '🔌' : d.typ.startsWith('Netz') ? '🌐' : '💽'}</span>
      <span><b>${esc(d.pfad)}</b> ${esc(d.name)}<br><span class="muted">${esc(d.typ)}${d.gesamt ? ' · frei ' + mb(d.frei) + ' von ' + mb(d.gesamt) : ''}</span></span></button>`).join('') || '<p class="muted">Keine Laufwerke gefunden.</p>';
    box.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => starten(b.dataset.p)));
    $('bk-zuletzt').hidden = !zuletzt;
    $('bk-zuletzt').textContent = zuletzt ? 'Wie zuletzt: ' + zuletzt : '';
    $('bk-zuletzt').onclick = () => starten(zuletzt);
  }

  async function starten(ziel) {
    meldung('');
    const r = await api('start', true, { ziel });
    if (!r.ok) { meldung(r.fehler || 'Backup konnte nicht starten.', true); return; }
    localStorage.setItem('postfix.backupZiel', ziel);
    ansicht('lauf'); beobachten();
  }

  function beobachten() {
    clearInterval(timer);
    const tick = async () => {
      let s; try { s = await api('status'); } catch { return; }
      if (s.laeuft) {
        const p = s.bytes ? Math.min(100, Math.round(s.fertigBytes / s.bytes * 100)) : 0;
        $('bk-balken').style.width = p + '%';
        $('bk-text').textContent = `${s.phase} ${s.fertigDateien} von ${s.dateien} Dateien · ${mb(s.fertigBytes)} von ${mb(s.bytes)} (${p} %)`;
        $('bk-datei').textContent = s.datei || '';
      } else if (s.fertig) {
        clearInterval(timer);
        $('bk-ergebnis').innerHTML = `<b>${esc(s.name)}</b><br>${s.fertigDateien} Dateien · ${mb(s.zipBytes)} · ${s.dauer} s<br><span class="muted">${esc(s.ziel)}</span>` +
          (s.uebersprungen && s.uebersprungen.length ? `<br><span class="muted">Übersprungen: ${esc(s.uebersprungen.join(', '))}</span>` : '');
        ansicht('fertig');
      } else if (s.fehler) {
        clearInterval(timer);
        ansicht('wahl'); laufwerkeZeigen(); meldung(s.fehler, true);
      }
    };
    timer = setInterval(tick, 700); tick();
  }

  async function oeffnen() {
    meldung(''); $('dlg-backup').showModal();
    const s = await api('status').catch(() => null);
    if (s && s.laeuft) { ansicht('lauf'); beobachten(); return; }
    ansicht('wahl'); laufwerkeZeigen();
  }

  function init() {
    const knopf = $('btn-backup');
    if (!knopf) return;
    if (!amPc) return;                       // nur am PC: dort liegen die Dateien
    knopf.hidden = false;
    knopf.addEventListener('click', oeffnen);
    $('bk-anderer').addEventListener('click', async () => {
      meldung('Ordner-Fenster ist geöffnet (evtl. hinter diesem Fenster) …');
      const r = await api('ordner', true).catch(() => ({}));
      meldung('');
      if (r.pfad) starten(r.pfad);
    });
    $('bk-abbruch').addEventListener('click', () => api('abbruch', true));
    $('bk-zeigen').addEventListener('click', () => api('zeigen', true));
    for (const id of ['bk-zu1', 'bk-zu2']) $(id).addEventListener('click', () => { clearInterval(timer); $('dlg-backup').close(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
