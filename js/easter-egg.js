/* =========================================================
   Easter egg : clin d'œil à Cristiano Ronaldo
   Déclencheurs : taper « siuu » au clavier, ou cliquer 7 fois
   sur le petit « 7 » du pied de page (pratique sur téléphone).
   Effet : un ballon arrive, rebondit, puis « SIUUU » et une pluie de 7.
   ========================================================= */

(function () {
  const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'fr';
  const TXT = {
    fr: { found: 'Easter egg trouvé : SIUUU ! Cliquez ou appuyez sur Échap pour fermer.', sub: '⚽ Easter egg trouvé · un clin d’œil à CR7' },
    en: { found: 'Easter egg found: SIUUU! Click or press Escape to close.', sub: '⚽ Easter egg found · a nod to CR7' },
  }[lang];

  console.log(
    lang === 'en' ? '%cPsst… curious recruiter? Type « siuu » on the page ⚽' : '%cPsst… recruteur curieux ? Tapez « siuu » sur la page ⚽',
    'color:#1b2fc4;font:600 14px system-ui'
  );

  const BALLON =
    '<svg class="egg-ball" viewBox="0 0 100 100" aria-hidden="true">' +
    '<circle cx="50" cy="50" r="46" fill="#f4f4f8" stroke="#10163f" stroke-width="3"/>' +
    '<polygon points="50,30 66,42 60,61 40,61 34,42" fill="#10163f"/>' +
    '<path d="M50 30V8M66 42l20-8M60 61l13 18M40 61L27 79M34 42l-20-8" stroke="#10163f" stroke-width="3" fill="none"/>' +
    '</svg>';

  let enCours = false;
  const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Annonce pour les lecteurs d'écran
  const annonce = document.createElement('p');
  annonce.className = 'visually-hidden';
  annonce.setAttribute('aria-live', 'polite');
  document.body.appendChild(annonce);

  // GSAP ne sert qu'ici : on le charge seulement quand quelqu'un trouve le secret
  const chargerGsap = () =>
    window.gsap || reduit()
      ? Promise.resolve()
      : new Promise((fini) => {
          const s = document.createElement('script');
          s.src = '/js/vendor/gsap.min.js';
          s.onload = s.onerror = fini;
          document.head.appendChild(s);
        });

  async function lancer() {
    if (enCours) return;
    enCours = true;
    await chargerGsap();
    annonce.textContent = TXT.found;

    const egg = document.createElement('div');
    egg.className = 'egg';
    egg.innerHTML =
      BALLON +
      '<div class="egg-word" aria-hidden="true">' + [...'SIUUU'].map((l) => '<span>' + l + '</span>').join('') + '</div>' +
      '<p class="egg-sub">' + TXT.sub + '</p>';
    document.body.appendChild(egg);

    let fini = false;
    function fermer() {
      if (fini) return;
      fini = true;
      document.removeEventListener('keydown', echap);
      const retirer = () => {
        egg.remove();
        enCours = false;
      };
      if (window.gsap && !reduit()) gsap.to(egg, { opacity: 0, duration: 0.4, onComplete: retirer });
      else retirer();
    }
    const echap = (e) => e.key === 'Escape' && fermer();
    egg.addEventListener('click', fermer);
    document.addEventListener('keydown', echap);

    // Mouvement réduit ou pas de GSAP : message simple, fermeture auto
    if (!window.gsap || reduit()) {
      egg.querySelector('.egg-ball').style.display = 'none';
      setTimeout(fermer, 3500);
      return;
    }

    const ballon = egg.querySelector('.egg-ball');
    const lettres = egg.querySelectorAll('.egg-word span');
    const w = innerWidth;
    const h = innerHeight;

    // Pluie de 7
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('span');
      s.className = 'egg-seven';
      s.textContent = '7';
      s.setAttribute('aria-hidden', 'true');
      s.style.left = Math.random() * 100 + '%';
      s.style.fontSize = 1 + Math.random() * 3 + 'rem';
      egg.appendChild(s);
      gsap.to(s, {
        y: h * 1.3,
        rotation: (Math.random() - 0.5) * 360,
        opacity: 0.2 + Math.random() * 0.8,
        duration: 1.6 + Math.random() * 1.4,
        delay: 1 + Math.random() * 0.8,
        ease: 'power1.in',
      });
    }

    gsap.set(lettres, { yPercent: 120, opacity: 0, display: 'inline-block' });
    gsap
      .timeline({ onComplete: () => setTimeout(fermer, 1400) })
      .from(egg, { opacity: 0, duration: 0.25 })
      // Le ballon arrive du coin en bas à gauche, en cloche…
      .fromTo(ballon, { x: -w * 0.6, y: h * 0.45, rotation: 0 }, { x: 0, y: -h * 0.18, rotation: 540, duration: 0.7, ease: 'power2.out' })
      // …retombe et rebondit au centre
      .to(ballon, { y: h * 0.12, duration: 0.35, ease: 'power2.in' })
      .to(ballon, { y: -h * 0.05, scaleY: 1, duration: 0.3, ease: 'power2.out' })
      .to(ballon, { scale: 0, opacity: 0, duration: 0.25, ease: 'back.in(2)' })
      // SIUUU !
      .to(lettres, { yPercent: 0, opacity: 1, duration: 0.5, stagger: 0.07, ease: 'back.out(2.2)' }, '-=0.1')
      .to(egg.querySelector('.egg-word'), { scale: 1.08, duration: 0.18, yoyo: true, repeat: 1, ease: 'power1.inOut' })
      .from(egg.querySelector('.egg-sub'), { opacity: 0, y: 20, duration: 0.4 }, '-=0.2');
  }

  window.lancerEasterEgg = lancer; // utilisé par la palette de commandes

  // Clavier : « siuu » (ou plus de u), sauf quand on écrit dans un champ
  let tape = '';
  document.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, [contenteditable]') || e.key.length !== 1) return;
    tape = (tape + e.key.toLowerCase()).slice(-8);
    if (/siuu+$/.test(tape)) {
      tape = '';
      lancer();
    }
  });

  // 7 clics sur le « 7 » du pied de page
  const sept = document.querySelector('.egg-hint');
  let clics = 0;
  let minuteur;
  sept?.addEventListener('click', () => {
    clics++;
    clearTimeout(minuteur);
    minuteur = setTimeout(() => (clics = 0), 2500);
    if (window.gsap && !reduit()) gsap.fromTo(sept, { rotation: -20 }, { rotation: 0, duration: 0.3, ease: 'back.out(3)' });
    if (clics >= 7) {
      clics = 0;
      lancer();
    }
  });
})();
