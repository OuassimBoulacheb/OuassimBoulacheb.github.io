/* =========================================================
   Passage d'une page à l'autre
   Chargé dans le <head>, donc avant le premier affichage.
   Le navigateur photographie l'ancienne page et la nouvelle (View Transitions) :
   - vers un projet, sa capture grandit jusqu'à sa place dans la page
   - ailleurs, la nouvelle page s'ouvre en disque depuis l'endroit du clic
   Les animations sont dans style.css (« passage »). effets.js prépare le départ.
   Navigateur trop ancien : effets.js garde son disque de couleur.
   ========================================================= */

(function () {
  const root = document.documentElement;

  // Pendant une animation de passage, le navigateur montre une photo de la page :
  // un clic tombe sur <html>, et le bouton visé ne le reçoit pas.
  // On arrête alors l'animation, puis on rend le clic à l'élément qui est dessous.
  let enCours = null;
  window.suivrePassage = (passage) => {
    enCours = passage;
    passage.ready.catch(() => {}); // rejetée quand l'animation est coupée : rien à signaler
    passage.finished.catch(() => {}).then(() => enCours === passage && (enCours = null));
  };
  addEventListener('click', (e) => {
    if (!enCours || e.target !== root || !e.isTrusted) return;
    const { clientX, clientY, ctrlKey, metaKey, shiftKey } = e;
    enCours.finished.catch(() => {}).then(() => {
      const cible = document.elementFromPoint(clientX, clientY);
      if (!cible || cible === root) return;
      cible.closest('input, textarea, button, a')?.focus({ preventScroll: true });
      cible.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1, clientX, clientY, ctrlKey, metaKey, shiftKey }));
    });
    enCours.skipTransition();
  });

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.classList.add('anime');
  if (!('CSSViewTransitionRule' in window)) return;
  window.pagesFluides = true;

  addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    suivrePassage(e.viewTransition);
    let clic = null;
    try {
      clic = JSON.parse(sessionStorage.getItem('passage'));
      sessionStorage.removeItem('passage');
    } catch (err) {} // stockage bloqué : simple fondu
    root.classList.add('arrive');
    root.dataset.passage = !clic ? 'fondu' : clic.capture ? 'capture' : 'disque';
    if (clic) {
      root.style.setProperty('--px', clic.x + 'px');
      root.style.setProperty('--py', clic.y + 'px');
    }

    // On revient d'un projet : sa capture retourne dans sa carte
    const avant = window.navigation?.activation?.from?.url;
    const id = avant && /\/proje(t|ct)\.html$/.test(new URL(avant).pathname) && new URL(avant).searchParams.get('id');
    const carte = id && !document.querySelector('.grande') && [...document.querySelectorAll('.vedette, .ligne')].find((c) => c.querySelector('a')?.href.endsWith('?id=' + encodeURIComponent(id)));
    const image = carte && carte.getClientRects().length && carte.querySelector('img');
    if (image) image.style.viewTransitionName = 'capture';

    e.viewTransition.finished
      .catch(() => {})
      .then(() => {
        delete root.dataset.passage;
        if (image) image.style.viewTransitionName = '';
      });
  });
  // Page ressortie du cache par le bouton retour : on enlève les noms posés au départ
  addEventListener('pageshow', (e) => {
    if (e.persisted) document.querySelectorAll('img[style*="view-transition"]').forEach((i) => (i.style.viewTransitionName = ''));
  });
})();
