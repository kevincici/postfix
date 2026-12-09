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
  window.Weg = { zu, zurueck };
})();
