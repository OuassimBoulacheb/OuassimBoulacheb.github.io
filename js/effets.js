/* =========================================================
   Effets et options du site
   1. Notifications (toast) et copie de l'e-mail
   2. Heure de Troyes en direct
   3. Préchargement (première visite)
   4. Transitions entre les pages (rideau)
   5. Palette de commandes (Ctrl+K ou /)
   6. Résumé express pour les recruteurs
   7. Effets à la souris : curseur, cartes 3D, liens brouillés
   8. Titres révélés, barre de progression, nom géant
   Tout est coupé si l'utilisateur préfère moins d'animations.
   ========================================================= */

(function () {
  const root = document.documentElement;
  const lang = root.lang.startsWith('en') ? 'en' : 'fr';
  const bouge = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const souris = matchMedia('(pointer: fine)').matches;
  const EMAIL = 'boulachebouassim@gmail.com';

  const T = {
    fr: {
      copied: 'Adresse e-mail copiée',
      copyFail: 'Copie impossible : ' + EMAIL,
      local: 'heure locale',
      view: 'Voir',
      search: 'Où voulez-vous aller ?',
      none: 'Aucun résultat',
      groups: { pages: 'Pages', projets: 'Projets', actions: 'Actions' },
      pages: [
        ['Accueil', '/'],
        ['Projets', '/projets.html'],
        ['Compétences', '/competences.html'],
        ['À propos', '/a-propos.html'],
        ['Contact', '/contact.html'],
        ['Mentions légales', '/mentions-legales.html'],
      ],
      theme: 'Basculer mode clair / sombre',
      otherLang: 'Switch to English',
      copy: 'Copier mon adresse e-mail',
      resume: 'Résumé express en 30 secondes',
      cv: 'Télécharger mon CV',
      egg: 'Un petit secret… ⚽',
      fond: 'Mettre en pause / relancer le fond animé',
      projectUrl: '/projet.html?id=',
    },
    en: {
      copied: 'Email address copied',
      copyFail: 'Could not copy: ' + EMAIL,
      local: 'local time',
      view: 'View',
      search: 'Where do you want to go?',
      none: 'No results',
      groups: { pages: 'Pages', projets: 'Projects', actions: 'Actions' },
      pages: [
        ['Home', '/en/'],
        ['Projects', '/en/projects.html'],
        ['Skills', '/en/skills.html'],
        ['About', '/en/about.html'],
        ['Contact', '/en/contact.html'],
        ['Legal notice', '/en/legal-notice.html'],
      ],
      theme: 'Toggle light / dark mode',
      otherLang: 'Passer en français',
      copy: 'Copy my email address',
      resume: '30-second summary',
      cv: 'Download my CV',
      egg: 'A little secret… ⚽',
      fond: 'Pause / resume the animated background',
      projectUrl: '/en/project.html?id=',
    },
  }[lang];

  /* ---------- 1. Toast et copie de l'e-mail ---------- */
  const toast = document.createElement('p');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  let toastMinuteur;
  function notifier(texte) {
    toast.textContent = texte;
    toast.classList.add('is-visible');
    clearTimeout(toastMinuteur);
    toastMinuteur = setTimeout(() => toast.classList.remove('is-visible'), 2600);
  }
  async function copierEmail() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      notifier('✓ ' + T.copied);
    } catch (e) {
      notifier(T.copyFail);
    }
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-copy-email]')) copierEmail();
  });

  /* ---------- 2. Heure de Troyes ---------- */
  const horloges = document.querySelectorAll('[data-clock]');
  if (horloges.length) {
    const format = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
    const maj = () => horloges.forEach((h) => (h.textContent = 'Troyes · ' + format.format(new Date()) + ' (' + T.local + ')'));
    maj();
    setInterval(maj, 20000);
  }

  /* ---------- 3. Préchargement ----------
     Le <head> pose la classe "pl" lors de la première visite de la session :
     un fond couvre la page dès le premier affichage, puis on joue le compteur. */
  window.preloaderFini = new Promise((fini) => {
    if (!root.classList.contains('pl') || !window.gsap) {
      root.classList.remove('pl');
      return fini();
    }
    const pre = document.createElement('div');
    pre.className = 'preloader';
    pre.setAttribute('aria-hidden', 'true');
    pre.innerHTML = '<span class="preloader-mark">OB</span><span class="preloader-count">0</span><span class="preloader-bar"></span>';
    document.body.appendChild(pre);
    root.classList.remove('pl');
    const compteur = { v: 0 };
    gsap
      .timeline({ onComplete: () => pre.remove() })
      .to(compteur, {
        v: 100,
        duration: 1.1,
        ease: 'power2.inOut',
        onUpdate: () => (pre.querySelector('.preloader-count').textContent = Math.round(compteur.v)),
      })
      .to('.preloader-bar', { scaleX: 1, duration: 1.1, ease: 'power2.inOut' }, 0)
      .to('.preloader-mark, .preloader-count', { yPercent: -40, opacity: 0, duration: 0.4, ease: 'power2.in' })
      .to(pre, { yPercent: -100, duration: 0.8, ease: 'expo.inOut', onStart: fini }, '-=0.1');
  });

  /* ---------- 4. Transitions entre les pages ----------
     Au clic sur un lien interne : le rideau monte, puis on change de page.
     La page suivante démarre couverte (classe "pt-in" posée dans le <head>) et le rideau s'en va. */
  function aller(url) {
    if (!bouge) return (location.href = url);
    try {
      sessionStorage.setItem('pt', '1');
    } catch (err) {}
    root.classList.add('pt-out');
    setTimeout(() => (location.href = url), 520);
  }

  if (bouge) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === '_blank' || a.hasAttribute('download') || a.hasAttribute('data-cv')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.protocol.indexOf('http') !== 0) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // ancre sur la même page
      e.preventDefault();
      aller(url.href);
    });
    // Retour arrière : la page revient du cache, on enlève le rideau
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) root.classList.remove('pt-out', 'pt-in');
    });
  }

  /* ---------- 5. Palette de commandes ---------- */
  const palette = document.getElementById('palette');
  const resume = document.getElementById('resume');
  let projets = [];
  fetch('/data/projects.json')
    .then((r) => r.json())
    .then((d) => (projets = d.projets.slice().sort((a, b) => a.ordre - b.ordre)))
    .catch(() => {});

  function actions() {
    const liste = T.pages.map(([nom, url]) => ({ groupe: T.groups.pages, nom, faire: () => aller(url) }));
    projets.forEach((p) => liste.push({ groupe: T.groups.projets, nom: p[lang].titre, info: p[lang].type, faire: () => aller(T.projectUrl + p.id) }));
    const switchLang = document.querySelector('.lang-switch');
    liste.push(
      { groupe: T.groups.actions, nom: T.resume, faire: () => ouvrirResume() },
      { groupe: T.groups.actions, nom: T.theme, faire: () => document.querySelector('.theme-toggle')?.click() },
      { groupe: T.groups.actions, nom: T.otherLang, faire: () => switchLang && aller(switchLang.href) },
      { groupe: T.groups.actions, nom: T.copy, faire: copierEmail },
      { groupe: T.groups.actions, nom: 'LinkedIn', faire: () => window.open('https://www.linkedin.com/in/ouassim-b-bba0633ab/', '_blank', 'noopener') },
      { groupe: T.groups.actions, nom: 'GitHub', faire: () => window.open('https://github.com/OuassimBoulacheb', '_blank', 'noopener') }
    );
    if (window.reglagesSite && window.reglagesSite.cv) liste.push({ groupe: T.groups.actions, nom: T.cv, faire: () => (location.href = window.reglagesSite.cv) });
    if (window.basculerFond) liste.push({ groupe: T.groups.actions, nom: T.fond, faire: window.basculerFond });
    if (window.lancerEasterEgg) liste.push({ groupe: T.groups.actions, nom: T.egg, faire: window.lancerEasterEgg });
    return liste;
  }

  // Échappe un texte avant de le remettre dans le HTML
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const sansAccent = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  if (palette) {
    const champ = palette.querySelector('input');
    const ul = palette.querySelector('ul');
    let resultats = [];
    let actif = 0;

    function afficher() {
      const q = sansAccent(champ.value.trim());
      resultats = actions().filter((a) => !q || sansAccent(a.nom + ' ' + (a.info || '') + ' ' + a.groupe).includes(q));
      actif = Math.min(actif, Math.max(resultats.length - 1, 0));
      let groupe = '';
      ul.innerHTML = resultats.length
        ? resultats
            .map((a, i) => {
              const titre = a.groupe !== groupe ? '<li class="palette-group" role="presentation">' + esc(a.groupe) + '</li>' : '';
              groupe = a.groupe;
              return (
                titre +
                '<li role="option" id="pal-' + i + '" data-i="' + i + '" aria-selected="' + (i === actif) + '">' +
                '<span>' + esc(a.nom) + '</span>' + (a.info ? '<small>' + esc(a.info) + '</small>' : '') +
                '</li>'
              );
            })
            .join('')
        : '<li class="palette-empty" role="presentation">' + esc(T.none) + '</li>';
      champ.setAttribute('aria-activedescendant', resultats.length ? 'pal-' + actif : '');
      ul.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    }
    function executer(i) {
      const a = resultats[i];
      if (!a) return;
      palette.close();
      a.faire();
    }
    window.ouvrirPalette = function () {
      if (palette.open) return;
      champ.value = '';
      actif = 0;
      afficher();
      palette.showModal();
      window.lenis?.stop();
    };
    palette.addEventListener('close', () => window.lenis?.start());
    champ.addEventListener('input', () => {
      actif = 0;
      afficher();
    });
    champ.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const n = resultats.length;
        if (!n) return;
        actif = (actif + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
        afficher();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        executer(actif);
      }
    });
    ul.addEventListener('click', (e) => {
      const li = e.target.closest('[data-i]');
      if (li) executer(+li.dataset.i);
    });
    palette.addEventListener('click', (e) => {
      if (e.target === palette) palette.close(); // clic sur le fond
    });
    document.addEventListener('keydown', (e) => {
      const dansChamp = e.target.closest?.('input, textarea, [contenteditable]');
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !dansChamp)) {
        e.preventDefault();
        window.ouvrirPalette();
      }
    });
    document.querySelectorAll('[data-palette]').forEach((b) => b.addEventListener('click', window.ouvrirPalette));
  }

  /* ---------- 6. Résumé express ---------- */
  function ouvrirResume() {
    if (!resume || resume.open) return;
    resume.showModal();
    window.lenis?.stop();
    if (bouge && window.gsap) {
      gsap.from(resume.querySelectorAll('.resume-row'), { opacity: 0, x: -16, duration: 0.45, stagger: 0.06, ease: 'power3.out' });
    }
  }
  if (resume) {
    resume.addEventListener('close', () => window.lenis?.start());
    resume.addEventListener('click', (e) => {
      if (e.target === resume || e.target.closest('[data-close]')) resume.close();
    });
    document.querySelectorAll('[data-resume]').forEach((b) => b.addEventListener('click', ouvrirResume));
  }

  if (!bouge) return; // la suite n'est que du mouvement

  /* ---------- 7. Effets à la souris ---------- */
  if (souris && window.gsap) {
    // Curseur : un anneau qui suit avec un léger retard (le curseur normal reste visible)
    const anneau = document.createElement('div');
    anneau.className = 'cursor';
    anneau.setAttribute('aria-hidden', 'true');
    anneau.innerHTML = '<span>' + T.view + '</span>';
    document.body.appendChild(anneau);
    const ax = gsap.quickTo(anneau, 'x', { duration: 0.35, ease: 'power3.out' });
    const ay = gsap.quickTo(anneau, 'y', { duration: 0.35, ease: 'power3.out' });
    window.addEventListener('pointermove', (e) => {
      ax(e.clientX);
      ay(e.clientY);
      anneau.classList.add('is-on');
    });
    document.addEventListener('pointerleave', () => anneau.classList.remove('is-on'));
    document.addEventListener('pointerover', (e) => {
      const carte = e.target.closest('.project-card');
      const lien = e.target.closest('a, button, [role="option"], label');
      const texte = e.target.closest('input, textarea');
      anneau.classList.toggle('is-view', !!carte);
      anneau.classList.toggle('is-link', !carte && !!lien);
      anneau.classList.toggle('is-hidden', !!texte);
    });

    // Cartes projets : inclinaison 3D + reflet qui suit la souris
    document.addEventListener('pointermove', (e) => {
      const carte = e.target.closest('.project-card');
      if (!carte) return;
      const r = carte.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      carte.style.setProperty('--mx', px * 100 + '%');
      carte.style.setProperty('--my', py * 100 + '%');
      gsap.to(carte, { rotateY: (px - 0.5) * 8, rotateX: (0.5 - py) * 8, duration: 0.5, ease: 'power3.out', transformPerspective: 900 });
    });
    document.addEventListener(
      'pointerout',
      (e) => {
        const carte = e.target.closest('.project-card');
        if (carte && !carte.contains(e.relatedTarget)) gsap.to(carte, { rotateY: 0, rotateX: 0, duration: 0.7, ease: 'power3.out' });
      },
      true
    );
  }

  /* ---------- 8. Animations au scroll ---------- */
  if (!window.gsap || !window.ScrollTrigger) return;

  // Titres : chaque mot sort d'un masque
  function decouperTitre(h) {
    if (h.dataset.split) return;
    h.dataset.split = '1';
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    h.innerHTML = h.innerHTML
      .split(/<br\s*\/?>/i)
      .map((ligne) =>
        ligne
          .replace(/<[^>]+>/g, '')
          .trim()
          .split(/\s+/)
          .map((m) => '<span class="mask" aria-hidden="true"><span class="mask-in">' + m + '</span></span>')
          .join(' ')
      )
      .join('<br>');
    gsap.from(h.querySelectorAll('.mask-in'), {
      yPercent: 110,
      duration: 0.9,
      stagger: 0.06,
      ease: 'expo.out',
      scrollTrigger: { trigger: h, start: 'top 88%', once: true },
    });
  }

  Promise.all([window.preloaderFini, window.projetsPrets || Promise.resolve()]).then(() => {
    requestAnimationFrame(() => {
      document.querySelectorAll('.h2, .page-hero h1, .project-header h1, .cta h2').forEach(decouperTitre);

      // Barre de progression de lecture
      const barre = document.createElement('div');
      barre.className = 'progress';
      barre.setAttribute('aria-hidden', 'true');
      document.body.appendChild(barre);
      gsap.to(barre, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

      // Images des projets : un volet se lève et l'image se pose (zoom arrière)
      document.querySelectorAll('.project-media, .project-cover, .gallery figure').forEach((bloc) => {
        const dansRangee = bloc.closest('.showcase');
        gsap.fromTo(
          bloc,
          { clipPath: 'inset(100% 0% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: dansRangee || bloc, start: 'top 80%', once: true } }
        );
        const img = bloc.querySelector('img');
        if (img && !dansRangee) gsap.from(img, { scale: 1.25, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: bloc, start: 'top 80%', once: true } });
      });

      // Filet de sécurité : si on a défilé trop vite (avant la fin du chargement),
      // une image déjà passée pouvait rester cachée derrière son volet. On la montre.
      const montrerImagesRatees = () => {
        document.querySelectorAll('.project-media, .project-cover, .gallery figure').forEach((bloc) => {
          if (bloc.getBoundingClientRect().top < innerHeight * 0.9 && getComputedStyle(bloc).clipPath !== 'none' && !gsap.isTweening(bloc)) {
            gsap.to(bloc, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'expo.out', overwrite: true });
          }
        });
      };
      ScrollTrigger.addEventListener('scrollEnd', montrerImagesRatees);
      // Sans dépendre de GSAP : une image visible depuis plus d'une seconde
      // et encore cachée est affichée directement (onglet en arrière-plan, scroll par script...)
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entrees) => {
          entrees.forEach((e) => {
            if (!e.isIntersecting) return;
            setTimeout(() => {
              const bloc = e.target;
              if (getComputedStyle(bloc).clipPath !== 'none' && !gsap.isTweening(bloc)) {
                gsap.killTweensOf(bloc);
                bloc.style.clipPath = 'none';
              }
            }, 1200);
          });
        }, { threshold: 0.15 });
        document.querySelectorAll('.project-media, .project-cover, .gallery figure').forEach((bloc) => io.observe(bloc));
      }
      // Dernier filet, sans animation : après chaque défilement, on affiche d'un coup
      // les images visibles encore cachées (utile quand l'onglet tourne au ralenti)
      let attente;
      addEventListener('scroll', () => {
        clearTimeout(attente);
        attente = setTimeout(() => {
          document.querySelectorAll('.project-media, .project-cover, .gallery figure').forEach((bloc) => {
            const r = bloc.getBoundingClientRect();
            if (r.top < innerHeight * 0.85 && r.bottom > 0 && getComputedStyle(bloc).clipPath !== 'none' && !gsap.isTweening(bloc)) {
              gsap.set(bloc, { clipPath: 'none' });
            }
          });
        }, 900);
      }, { passive: true });
      addEventListener('load', () => { ScrollTrigger.refresh(); setTimeout(montrerImagesRatees, 300); });
      setTimeout(montrerImagesRatees, 2500);

      ScrollTrigger.refresh();
    });
  });
})();
