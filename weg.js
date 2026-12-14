/* POSTFIX Weg: merkt sich, aus welchem Fenster man kommt. Der Zurück-Pfeil führt genau dorthin –
 * an dieselbe Stelle (Scroll-Position) und in ein zuvor offenes Detail-Fenster. Ohne Herkunft: Startseite. */
(() => {
  'use strict';
  const stapel = [];   // [{ id, oben, wieder }]
  const aktiv = () => { const s = document.querySelector('.screen.active'); return s ? s.id : 'screen-home'; };
  const inhalt = (id) => document.querySelector(`#${id} .content`);
  const umschalten = (id) => document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));

  // Fenster öffnen. wieder = Funktion, die beim Zurückkommen z. B. das Detail-Fenster erneut öffnet
  function zu(id, wieder) {
    const von = aktiv();
    if (von === id) return;
    if (von === 'screen-home') stapel.length = 0;   // von der Startseite beginnt ein neuer Weg
    stapel.push({ id: von, oben: (inhalt(von) || {}).scrollTop || 0, wieder });
    umschalten(id);
    const c = inhalt(id); if (c) c.scrollTop = 0;
  }
  function zurueck() {
    const z = stapel.pop() || { id: 'screen-home', oben: 0 };
    umschalten(z.id);
    const c = inhalt(z.id); if (c) c.scrollTop = z.oben;
    if (z.wieder) z.wieder();
  }
  function heim() { stapel.length = 0; umschalten('screen-home'); }
  window.Weg = { zu, zurueck, heim };

  // Die POSTFIX-Zeile mit Konto, Dashboard und Lupe bleibt auch in diesen Fenstern oben stehen
  function leisten() {
    for (const id of ['screen-dashboard', 'screen-archiv', 'screen-konto']) {
      const s = document.getElementById(id);
      const leiste = document.createElement('nav');
      leiste.className = 'marke-leiste';
      const marke = document.createElement('button');
      marke.type = 'button'; marke.className = 'marke'; marke.title = 'Zur Startseite';
      marke.innerHTML = '<img src="icons/icon.svg" alt="" width="28" height="28"><b>POSTFIX</b>';
      marke.addEventListener('click', heim);
      const rechts = document.createElement('div');
      rechts.className = 'top-rechts';
      for (const [ziel, fenster] of [['btn-konto', 'screen-konto'], ['btn-dashboard', 'screen-dashboard'], ['btn-archiv', 'screen-archiv']]) {
        const original = document.getElementById(ziel);
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'icon-btn' + (id === fenster ? ' hier' : '');
        b.title = original.title; b.setAttribute('aria-label', original.title);
        b.innerHTML = original.innerHTML;
        b.addEventListener('click', () => original.click());
        rechts.appendChild(b);
      }
      leiste.append(marke, rechts);
      s.prepend(leiste);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', leisten); else leisten();
})();
