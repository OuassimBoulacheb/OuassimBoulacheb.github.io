/* =========================================================
   Page d'un projet : la galerie devient une bande
   Sur grand écran, on descend et les captures passent de droite à gauche,
   en pivotant comme sur un présentoir. Ailleurs, la grille normale reste.
   ========================================================= */

(function () {
  if (!window.projetsPrets || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const large = matchMedia('(min-width: 901px) and (min-height: 560px)');

  window.projetsPrets.then(() => {
    const galerie = document.querySelector('.galerie');
    const figures = galerie ? [...galerie.querySelectorAll('figure')] : [];
    if (figures.length < 2) return;
    const bande = document.createElement('div');
    bande.className = 'bande';
    bande.append(...figures);
    galerie.append(bande);
    figures.forEach((f) => (f.querySelector('img').loading = 'eager')); // hors écran sur le côté, elles ne se chargeraient pas
    let course = 0;
    let attente = false;

    function placer() {
      attente = false;
      if (!large.matches) return;
      const r = galerie.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const avance = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight)));
      figures.forEach((f) => {
        const x = f.offsetLeft - avance * course;
        const ecart = Math.max(-1.2, Math.min(1.2, (x + f.offsetWidth / 2 - innerWidth / 2) / innerWidth));
        f.style.transform = `translateX(${-avance * course}px) perspective(1400px) rotateY(${ecart * -18}deg)`;
      });
    }
    function mesurer() {
      galerie.classList.toggle('film', large.matches);
      if (!large.matches) {
        galerie.style.height = '';
        figures.forEach((f) => (f.style.transform = ''));
        return;
      }
      const derniere = figures.at(-1);
      // On s'arrête quand la dernière capture est au milieu
      course = derniere.offsetLeft + derniere.offsetWidth / 2 - innerWidth / 2;
      galerie.style.height = innerHeight + course * 0.9 + 'px';
      placer();
    }
    addEventListener('scroll', () => {
      if (!attente) requestAnimationFrame(placer);
      attente = true;
    }, { passive: true });
    addEventListener('resize', mesurer);
    figures.forEach((f) => f.querySelector('img').addEventListener('load', mesurer));
    mesurer();
  });
})();
