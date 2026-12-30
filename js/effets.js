/* =========================================================
   Effets et options du site
   1. Notifications (toast) et copie de l'e-mail
   2. Heure de Troyes en direct
   3. Changement de page : la capture du projet grandit, ou la page s'ouvre depuis le clic
   4. Recherche rapide (Ctrl+K ou /)
   5. Résumé express pour les recruteurs
   6. Bouton « sous le capot » (le reste est dans capot.js)
   7. Titres lettre par lettre, qui réagissent à la souris
   Tout est coupé si l'utilisateur préfère moins d'animations.
   ========================================================= */

(function () {
  const root = document.documentElement;
  const lang = root.lang.startsWith('en') ? 'en' : 'fr';
  const bouge = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EMAIL = 'boulachebouassim@gmail.com';

  const T = {
    fr: {
      copied: 'Adresse e-mail copiée',
      copyFail: 'Copie impossible : ' + EMAIL,
      local: 'heure locale',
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
      otherLang: 'Switch to English',
      copy: 'Copier mon adresse e-mail',
      resume: 'Résumé express en 30 secondes',
      cv: 'Télécharger mon CV',
      egg: 'Un petit secret… ⚽',
      capot: 'Voir cette page sous le capot',
      projectUrl: '/projet.html?id=',
    },
    en: {
      copied: 'Email address copied',
      copyFail: 'Could not copy: ' + EMAIL,
      local: 'local time',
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
      otherLang: 'Passer en français',
      copy: 'Copy my email address',
      resume: '30-second summary',
      cv: 'Download my CV',
      egg: 'A little secret… ⚽',
      capot: 'Look under the hood of this page',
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
    // Une fenêtre ouverte passe devant toute la page : le message s'affiche dedans
    (document.querySelector('dialog[open]') || document.body).append(toast);
    toast.getBoundingClientRect(); // force un premier rendu, sinon il apparaît d'un coup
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

  /* ---------- 3. Changement de page ----------
     Navigateur récent : on note l'endroit du clic et la capture à agrandir, passage.js fait la suite.
     Sinon : un disque de couleur s'agrandit depuis le clic, puis on change de page. */
  const versProjet = (url) => /\/proje(t|ct)\.html$/.test(new URL(url, location.href).pathname);
  const versListe = (url) => /\/proje(ts|cts)\.html$/.test(new URL(url, location.href).pathname);
  function aller(url, couleur, x = innerWidth / 2, y = innerHeight / 2, capture = null) {
    if (!bouge) return (location.href = url);
    if (window.pagesFluides) {
      const grande = document.querySelector('.grande img');
      // Une seule image à la fois peut porter le nom « capture »
      if (grande && !versListe(url)) grande.style.viewTransitionName = 'none';
      if (capture) capture.style.viewTransitionName = 'capture';
      try {
        sessionStorage.setItem('passage', JSON.stringify({ x, y, capture: !!capture }));
      } catch (e) {} // stockage bloqué : simple fondu
      return (location.href = url);
    }
    const voile = document.createElement('div');
    voile.className = 'voile';
    voile.style.setProperty('--t', couleur || 'var(--nuit)');
    voile.style.setProperty('--x', x + 'px');
    voile.style.setProperty('--y', y + 'px');
    document.body.appendChild(voile);
    voile.getBoundingClientRect(); // force un premier rendu, sinon la transition ne part pas
    voile.classList.add('on');
    setTimeout(() => (location.href = url), 430);
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download') || a.hasAttribute('data-cv')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.search === location.search) return; // ancre sur la même page
    e.preventDefault();
    const r = a.getBoundingClientRect();
    // Au clavier, clientX vaut 0 : on part du lien
    const images = [document.querySelector('.capture'), a.closest('.vedette, .ligne')?.querySelector('img'), a.querySelector('img')];
    const capture = versProjet(url.href) ? images.find((i) => i && i.getClientRects().length) : null;
    aller(url.href, a.dataset.teinte, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2, capture);
  });
  // Retour arrière : la page peut revenir du cache avec son voile
  // ou une fenêtre restée ouverte
  addEventListener('pageshow', (e) => {
    document.querySelectorAll('.voile').forEach((v) => v.remove());
    if (e.persisted) document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  });

  /* ---------- 4. Recherche rapide ---------- */
  const palette = document.getElementById('palette');
  const resume = document.getElementById('resume');
  let projets = [];
  window.projetsPrets?.then((liste) => (projets = liste)); // chargés par projets.js

  function actions() {
    const liste = T.pages.map(([nom, url]) => ({ groupe: T.groups.pages, nom, faire: () => aller(url) }));
    projets.forEach((p) => liste.push({ groupe: T.groups.projets, nom: p[lang].titre, info: p[lang].type, faire: () => aller(T.projectUrl + p.id, p.teinte) }));
    const switchLang = document.querySelector('.lang-switch');
    liste.push(
      { groupe: T.groups.actions, nom: T.resume, faire: () => ouvrirResume() },
      { groupe: T.groups.actions, nom: T.capot, faire: capot },
      { groupe: T.groups.actions, nom: T.otherLang, faire: () => switchLang && aller(switchLang.href) },
      { groupe: T.groups.actions, nom: T.copy, faire: copierEmail },
      { groupe: T.groups.actions, nom: 'LinkedIn', faire: () => window.open('https://www.linkedin.com/in/ouassim-b-bba0633ab/', '_blank', 'noopener') },
      { groupe: T.groups.actions, nom: 'GitHub', faire: () => window.open('https://github.com/OuassimBoulacheb', '_blank', 'noopener') }
    );
    if (window.reglagesSite && window.reglagesSite.cv) liste.push({ groupe: T.groups.actions, nom: T.cv, faire: () => (location.href = window.reglagesSite.cv) });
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
    };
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

  /* ---------- 5. Résumé express ---------- */
  function ouvrirResume() {
    if (!resume || resume.open) return;
    resume.showModal();
  }
  if (resume) {
    resume.addEventListener('click', (e) => {
      if (e.target === resume || e.target.closest('[data-close]')) resume.close();
    });
    document.querySelectorAll('button[data-resume]').forEach((b) => b.addEventListener('click', ouvrirResume));
  }

  /* ---------- 6. Sous le capot ----------
     Le fichier n'est chargé qu'au premier clic */
  function capot() {
    if (window.basculerCapot) return window.basculerCapot();
    const script = document.createElement('script');
    script.src = '/js/capot.js';
    script.onload = () => window.basculerCapot();
    document.head.appendChild(script);
  }
  document.querySelectorAll('[data-capot]').forEach((b) => b.addEventListener('click', capot));

  /* ---------- 7. Titres lettre par lettre ----------
     Chaque lettre a sa boîte, à sa largeur finale : la police variable peut
     s'affiner ou grossir dedans sans faire bouger les mots. */
  const titres = [];
  function lettrer(titre) {
    if (!titre || titre.classList.contains('lettres')) return;
    const taille = parseFloat(getComputedStyle(titre).fontSize);
    const zone = document.createRange();
    const textes = [];
    const parcours = document.createTreeWalker(titre, NodeFilter.SHOW_TEXT);
    while (parcours.nextNode()) textes.push(parcours.currentNode);
    // On mesure tout avant de toucher au titre
    const largeurs = textes.map((n) =>
      [...n.data].map((_, i) => {
        zone.setStart(n, i);
        zone.setEnd(n, i + 1);
        return zone.getBoundingClientRect().width / taille;
      })
    );
    titre.setAttribute('aria-label', titre.innerText.replace(/\s+/g, ' ').trim());
    const lettres = [];
    textes.forEach((n, t) => {
      const morceaux = document.createDocumentFragment();
      let i = 0;
      // Un mot ne se coupe pas, sauf après un trait d'union sur un très petit écran
      n.data.split(innerWidth < 380 ? /( +|(?<=-))/ : /( +)/).filter(Boolean).forEach((mot) => {
        if (/^ +$/.test(mot)) {
          morceaux.append(' ');
          i += mot.length;
          return;
        }
        const m = document.createElement('span');
        m.className = 'm';
        m.setAttribute('aria-hidden', 'true');
        [...mot].forEach((c) => {
          const l = document.createElement('span');
          l.className = 'l';
          l.textContent = c;
          l.style.width = largeurs[t][i++].toFixed(4) + 'em';
          l.style.setProperty('--i', lettres.length);
          m.append(l);
          lettres.push(l);
        });
        morceaux.append(m);
      });
      n.replaceWith(morceaux);
    });
    titre.classList.add('lettres');
    titres.push({ titre, lettres, proche: false });
  }

  // Les cartes de la page Projets s'inclinent vers la souris, avec un reflet
  const grille = document.getElementById('projects-grid');
  if (grille && bouge && matchMedia('(pointer: fine)').matches) {
    grille.addEventListener('pointermove', (e) => {
      const carte = e.target.closest('.vedette');
      if (!carte) return;
      const r = carte.getBoundingClientRect();
      const [x, y] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
      carte.style.setProperty('--rx', ((0.5 - y) * 7).toFixed(2) + 'deg');
      carte.style.setProperty('--ry', ((x - 0.5) * 9).toFixed(2) + 'deg');
      carte.style.setProperty('--lx', (x * 100).toFixed(1) + '%');
      carte.style.setProperty('--ly', (y * 100).toFixed(1) + '%');
    });
  }

  if (bouge) {
    // Il faut la vraie police pour mesurer ; au pire, on n'attend pas plus d'une seconde
    const police = Promise.race([document.fonts.load('800 20px "Mona Sans"'), new Promise((ok) => setTimeout(ok, 1000))]).catch(() => {});
    window.titresPrets = Promise.all([police, window.projetsPrets]).then(() => {
      document.querySelectorAll('h1, .stage h2').forEach(lettrer);
      // À propos : les mots du premier paragraphe s'allument en descendant (style.css)
      const intro = document.querySelector('.presentation .prose p');
      if (intro && CSS.supports('animation-timeline: view()')) {
        const mots = intro.textContent.trim().split(/\s+/);
        intro.replaceChildren(...mots.flatMap((mot, k) => {
          const m = document.createElement('span');
          m.className = 'allume';
          m.style.setProperty('--k', (k / mots.length).toFixed(3));
          m.textContent = mot;
          return [m, ' '];
        }));
      }
      // La vague du bloc « stage » part quand on arrive dessus
      const vigie = new IntersectionObserver((entrees) => entrees.forEach((e) => e.target.classList.toggle('vue', e.isIntersecting)), { threshold: 0.6 });
      document.querySelectorAll('.stage h2').forEach((h) => vigie.observe(h));
    });

    // Les lettres s'affinent autour de la souris
    let souris = null;
    const affiner = () => {
      titres.forEach((t) => {
        const r = t.titre.getBoundingClientRect();
        const portee = r.height ? Math.max(90, parseFloat(getComputedStyle(t.titre).fontSize) * 1.5) : 0;
        const proche = !!souris && souris.y > r.top - portee && souris.y < r.bottom + portee && souris.x < r.right + portee;
        if (!proche && !t.proche) return;
        t.proche = proche;
        t.lettres
          .map((l) => l.getBoundingClientRect()) // toutes les mesures d'abord, les changements ensuite
          .forEach((b, i) => {
            const d = proche ? Math.hypot(b.left + b.width / 2 - souris.x, b.top + b.height / 2 - souris.y) : portee;
            t.lettres[i].style.setProperty('--p', Math.max(0, 1 - d / portee).toFixed(2));
          });
      });
      attente = false;
    };
    let attente = false;
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      souris = { x: e.clientX, y: e.clientY };
      if (!attente) requestAnimationFrame(affiner);
      attente = true;
    });
    root.addEventListener('pointerleave', () => {
      souris = null;
      requestAnimationFrame(affiner);
    });
  }
})();
