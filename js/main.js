/* =========================================================
   Script commun à toutes les pages
   1. Menu mobile   2. Réglages du site (CV, clé du formulaire)
   3. Mur de captures de l'accueil   4. Les quatre couches d'un site (accueil)
   Le formulaire de contact est dans contact.js.
   ========================================================= */

(function () {
  const root = document.documentElement;
  const lang = root.lang.startsWith('en') ? 'en' : 'fr';
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Menu mobile ---------- */
  const menuBtn = document.querySelector('.menu');
  const nav = document.querySelector('.site-nav');
  const fermerMenu = () => {
    nav?.classList.remove('is-open');
    menuBtn?.setAttribute('aria-expanded', 'false');
  };
  menuBtn?.addEventListener('click', () => menuBtn.setAttribute('aria-expanded', String(nav.classList.toggle('is-open'))));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !nav?.classList.contains('is-open')) return;
    fermerMenu();
    menuBtn.focus();
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.tete') || e.target.closest('.site-nav a')) fermerMenu();
  });

  /* ---------- 2. Réglages du site (data/site.json) ---------- */
  fetch('/data/site.json')
    .then((r) => r.json())
    .then((site) => {
      // Bouton CV : caché tant que "cv" vaut null
      if (site.cv) {
        document.querySelectorAll('[data-cv]').forEach((a) => {
          a.href = site.cv;
          a.setAttribute('download', '');
          a.hidden = false;
        });
      }
      window.reglagesSite = site;
    })
    .catch(() => {});

  /* ---------- 3. Mur de captures ---------- */
  const hero = document.querySelector('.hero');
  if (hero) {
    const plan = hero.querySelector('.plan');
    const stop = hero.querySelector('.stop');
    stop.addEventListener('click', () => {
      hero.classList.toggle('pause');
      [stop.textContent, stop.dataset.autre] = [stop.dataset.autre, stop.textContent];
    });
    // Le mur s'incline un peu vers la souris
    if (!calme && matchMedia('(pointer: fine)').matches) {
      hero.addEventListener('pointermove', (e) => {
        plan.style.setProperty('--mx', (e.clientX / innerWidth) * 2 - 1);
        plan.style.setProperty('--my', 1 - (e.clientY / innerHeight) * 2);
      });
    }
  }

  /* ---------- 4. Les quatre couches d'un site ----------
     Elles s'écartent quand la section arrive à l'écran. Sur grand écran, la section
     reste ensuite en place et les couches s'allument une par une pendant qu'on descend.
     La couche concernée ressort aussi au survol de la liste. */
  const pile = document.querySelector('.pile');
  if (pile) {
    const iso = pile.querySelector('.iso');
    const couches = [...pile.querySelectorAll('.c')]; // de bas en haut
    const ecarter = () => {
      const arrivee = (innerHeight - pile.getBoundingClientRect().top) / (innerHeight * 0.75);
      const ouvert = calme ? 1 : Math.max(0, Math.min(1, arrivee));
      const espace = ouvert * (innerWidth <= 900 ? 78 : 122);
      iso.style.setProperty('--e', 14 + espace + 'px');
      iso.style.setProperty('--dy', espace * 1.25 + 'px');
    };
    addEventListener('scroll', ecarter, { passive: true });
    addEventListener('resize', ecarter);
    ecarter();

    const etages = [...document.querySelectorAll('.etages li')];
    let survol = -1;
    let etape = -1;
    const montrer = () => {
      const n = survol >= 0 ? survol : etape;
      pile.classList.toggle('choix', n >= 0);
      couches.forEach((c, i) => c.classList.toggle('on', couches.length - 1 - i === n));
      etages.forEach((li, i) => li.classList.toggle('on', i === n));
    };
    etages.forEach((li, i) => {
      const passer = (n) => () => {
        survol = n;
        montrer();
      };
      li.addEventListener('pointerenter', passer(i));
      li.addEventListener('pointerleave', passer(-1));
      li.addEventListener('focusin', passer(i));
      li.addEventListener('focusout', passer(-1));
    });

    // La piste donne la hauteur à parcourir, la section y reste collée
    const section = pile.closest('.couches');
    const piste = document.createElement('div');
    piste.className = 'piste';
    section.before(piste);
    piste.append(section);
    const coller = () => {
      piste.classList.remove('collee');
      piste.classList.toggle('collee', !calme && innerWidth > 900 && pile.nextElementSibling.offsetHeight + 40 <= innerHeight);
      avancer();
    };
    const avancer = () => {
      let n = -1;
      if (piste.classList.contains('collee')) {
        const p = -piste.getBoundingClientRect().top / (piste.offsetHeight - innerHeight);
        // Au début et à la fin, les quatre couches sont allumées
        if (p > 0.08 && p < 0.92) n = Math.min(3, Math.floor(((p - 0.08) / 0.84) * 4));
      }
      if (n === etape) return;
      etape = n;
      montrer();
    };
    addEventListener('scroll', avancer, { passive: true });
    addEventListener('resize', coller);
    document.fonts.ready.then(coller);
  }
})();
