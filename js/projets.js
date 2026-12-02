/* =========================================================
   Projets : tout vient de /data/projects.json
   - accueil : rangée de projets (#showcase-track)
   - page Projets : filtres + grille (#projects-grid)
   - page projet : détail d'un projet (?id=...)
   Pour ajouter un projet : voir AJOUTER-UN-PROJET.md
   ========================================================= */

(function () {
  const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'fr';

  const T = {
    fr: {
      all: 'Tous',
      see: 'Voir le projet',
      error: "Les projets n'ont pas pu être chargés. Vérifiez le fichier data/projects.json (une virgule ou un guillemet oublié ?).",
      notFound: "Ce projet n'existe pas, ou son adresse a changé.",
      backToProjects: 'Retour aux projets',
      year: 'Année',
      context: 'Cadre',
      team: 'Équipe',
      role: 'Mon rôle',
      tools: 'Outils',
      solo: 'Seul',
      people: (n) => n + ' personnes',
      demande: 'La demande',
      realisation: 'Ce que j’ai fait',
      resultat: 'Le résultat',
      apprentissage: 'Ce que j’en retiens',
      site: 'Voir le site',
      code: 'Voir le code',
      pdf: 'Télécharger le dossier (PDF)',
      prev: 'Projet précédent',
      next: 'Projet suivant',
      shown: (n) => n + (n > 1 ? ' projets' : ' projet'),
      titleSuffix: ' · Ouassim Boulacheb',
    },
    en: {
      all: 'All',
      see: 'View project',
      error: 'Projects could not be loaded. Check the data/projects.json file (a missing comma or quote?).',
      notFound: 'This project does not exist, or its address has changed.',
      backToProjects: 'Back to projects',
      year: 'Year',
      context: 'Context',
      team: 'Team',
      role: 'My role',
      tools: 'Tools',
      solo: 'Solo',
      people: (n) => n + ' people',
      demande: 'The brief',
      realisation: 'What I did',
      resultat: 'The result',
      apprentissage: 'What I learned',
      site: 'Visit the website',
      code: 'View the code',
      pdf: 'Download the report (PDF)',
      prev: 'Previous project',
      next: 'Next project',
      shown: (n) => n + (n > 1 ? ' projects' : ' project'),
      titleSuffix: ' · Ouassim Boulacheb',
    },
  }[lang];

  const urlProjet = (id) => (lang === 'en' ? '/en/project.html?id=' : '/projet.html?id=') + encodeURIComponent(id);

  const ICON_ARROW =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';

  // Échappe le texte venant du JSON avant de l'insérer dans le HTML
  function esc(texte) {
    return String(texte ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  // Lien externe du JSON : seulement http(s), jamais « javascript: »
  const lienSur = (url) => (/^https?:\/\//i.test(String(url || '')) ? url : '');
  // Fichier PDF hébergé dans le site (dossier /fichier/), rien d'autre
  const pdfSur = (url) => (/^\/fichier\/[\w.-]+\.pdf$/i.test(String(url || '')) ? url : '');
  const ICON_DOWNLOAD =
    '<svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';

  function carte(p, index, data) {
    const t = p[lang];
    const tags = p.categories
      .map((c) => '<li class="tag">' + esc(data.categories[c] ? data.categories[c][lang] : c) + '</li>')
      .join('');
    return (
      '<a class="project-card" href="' + urlProjet(p.id) + '">' +
        '<div class="project-media">' +
          '<img src="' + esc(p.couverture) + '" alt="' + esc(t.alt.couverture) + '" loading="lazy" decoding="async" width="1600" height="1000">' +
          '<span class="project-num">' + String(index + 1).padStart(2, '0') + '</span>' +
        '</div>' +
        '<div class="project-body">' +
          '<span class="project-type">' + esc(t.type) + '</span>' +
          '<h3 class="project-title">' + esc(t.titre) + ICON_ARROW + '</h3>' +
          '<p class="project-resume">' + esc(t.resume) + '</p>' +
          '<ul class="tags" aria-label="' + esc(T.tools) + '">' + tags + '</ul>' +
        '</div>' +
      '</a>'
    );
  }

  function afficherErreur(zone, message) {
    zone.innerHTML = '<p class="data-error" role="alert">' + esc(message) + '</p>';
  }

  /* ---------- Accueil ---------- */
  function accueil(data, projets) {
    const piste = document.getElementById('showcase-track');
    if (!piste) return;
    const fin = piste.querySelector('.showcase-end');
    piste.querySelectorAll('.showcase-card').forEach((el) => el.remove());
    projets.forEach((p, i) => {
      const div = document.createElement('div');
      div.className = 'showcase-card';
      div.innerHTML = carte(p, i, data);
      piste.insertBefore(div, fin);
    });
  }

  /* ---------- Page Projets : filtres + grille ---------- */
  function pageProjets(data, projets) {
    const grille = document.getElementById('projects-grid');
    const zoneFiltres = document.getElementById('filters');
    const compteur = document.getElementById('projects-count');
    if (!grille) return;

    grille.innerHTML = projets
      .map((p, i) => '<li data-categories="' + esc(p.categories.join(' ')) + '">' + carte(p, i, data) + '</li>')
      .join('');

    // Un filtre par catégorie réellement utilisée
    const utilisees = Object.keys(data.categories).filter((c) => projets.some((p) => p.categories.includes(c)));
    const boutons = [['tous', T.all, projets.length]].concat(
      utilisees.map((c) => [c, data.categories[c][lang], projets.filter((p) => p.categories.includes(c)).length])
    );
    zoneFiltres.innerHTML = boutons
      .map(
        ([cle, nom, n], i) =>
          '<button type="button" class="filter-btn" data-filter="' + esc(cle) + '" aria-pressed="' + (i === 0) + '">' +
          esc(nom) + '<span class="filter-count">' + n + '</span></button>'
      )
      .join('');

    const items = [...grille.children];
    const majCompteur = (n) => compteur && (compteur.textContent = T.shown(n));
    majCompteur(projets.length);

    zoneFiltres.addEventListener('click', (e) => {
      const bouton = e.target.closest('.filter-btn');
      if (!bouton) return;
      const filtre = bouton.dataset.filter;
      zoneFiltres.querySelectorAll('.filter-btn').forEach((b) => b.setAttribute('aria-pressed', String(b === bouton)));

      const visibles = [];
      items.forEach((li) => {
        const ok = filtre === 'tous' || li.dataset.categories.split(' ').includes(filtre);
        li.hidden = !ok;
        if (ok) visibles.push(li);
      });
      majCompteur(visibles.length);

      // Petite entrée animée des cartes visibles (si GSAP est là et le mouvement autorisé)
      if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.fromTo(visibles, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.06, ease: 'power3.out' });
      }
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    });
  }

  /* ---------- Page d'un projet ---------- */
  function pageProjet(data, projets) {
    const zone = document.getElementById('project');
    if (!zone) return;
    const id = new URLSearchParams(location.search).get('id');
    const index = projets.findIndex((p) => p.id === id);

    // Le lien FR/EN garde le projet affiché
    const switchLang = document.querySelector('.lang-switch');
    if (switchLang && id) switchLang.href = switchLang.getAttribute('href').split('?')[0] + '?id=' + encodeURIComponent(id);

    if (index === -1) {
      zone.innerHTML =
        '<h1>' + esc(T.notFound) + '</h1><p style="margin-top:2rem"><a class="btn btn-primary" href="' +
        (lang === 'en' ? '/en/projects.html' : '/projets.html') + '">' + esc(T.backToProjects) + '</a></p>';
      document.title = T.notFound + T.titleSuffix;
      return;
    }

    const p = projets[index];
    const t = p[lang];
    document.title = t.titre + T.titleSuffix;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', t.resume);
    const canon = document.querySelector('link[rel="canonical"]');
    if (canon) canon.href = location.origin + urlProjet(p.id);

    const liens = [];
    if (p.liens && lienSur(p.liens.site)) liens.push('<a class="btn btn-primary" href="' + esc(p.liens.site) + '" target="_blank" rel="noopener">' + esc(T.site) + ICON_ARROW + '</a>');
    if (p.liens && lienSur(p.liens.code)) liens.push('<a class="btn" href="' + esc(p.liens.code) + '" target="_blank" rel="noopener">' + esc(T.code) + ICON_ARROW + '</a>');
    if (p.liens && pdfSur(p.liens.pdf)) liens.push('<a class="btn' + (liens.length ? '' : ' btn-primary') + '" href="' + esc(p.liens.pdf) + '" download>' + esc(T.pdf) + ICON_DOWNLOAD + '</a>');

    const bloc = (cle) =>
      t[cle] ? '<section class="story-block" data-reveal><h2>' + esc(T[cle]) + '</h2><p>' + esc(t[cle]) + '</p></section>' : '';

    const galerie = (p.images || [])
      .map(
        (src, i) =>
          '<li data-reveal><figure><img src="' + esc(src) + '" alt="' + esc((t.alt.images || [])[i] || '') +
          '" loading="lazy" decoding="async"><figcaption>' + esc((t.alt.images || [])[i] || '') + '</figcaption></figure></li>'
      )
      .join('');

    const prec = projets[(index - 1 + projets.length) % projets.length];
    const suiv = projets[(index + 1) % projets.length];

    zone.innerHTML =
      '<a class="back-link" href="' + (lang === 'en' ? '/en/projects.html' : '/projets.html') + '">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>' +
        esc(T.backToProjects) + '</a>' +
      '<header class="project-header">' +
        '<span class="eyebrow">' + esc(t.type) + '</span>' +
        '<h1>' + esc(t.titre) + '</h1>' +
        '<p class="lead">' + esc(t.resume) + '</p>' +
      '</header>' +
      '<dl class="project-meta">' +
        '<div><dt>' + esc(T.year) + '</dt><dd>' + esc(p.annee) + '</dd></div>' +
        '<div><dt>' + esc(T.context) + '</dt><dd>' + esc(t.cadre) + '</dd></div>' +
        '<div><dt>' + esc(T.team) + '</dt><dd>' + esc(p.equipe > 1 ? T.people(p.equipe) : T.solo) + '</dd></div>' +
        '<div><dt>' + esc(T.role) + '</dt><dd>' + esc(t.role) + '</dd></div>' +
        '<div><dt>' + esc(T.tools) + '</dt><dd>' + esc(p.outils.join(', ')) + '</dd></div>' +
      '</dl>' +
      (liens.length ? '<div class="btn-row" style="margin-bottom:2.5rem">' + liens.join('') + '</div>' : '') +
      '<figure class="project-cover" data-reveal><img src="' + esc(p.couverture) + '" alt="' + esc(t.alt.couverture) + '" decoding="async"></figure>' +
      '<div class="project-story">' + bloc('demande') + bloc('realisation') + bloc('resultat') + bloc('apprentissage') + '</div>' +
      (t.note ? '<p class="project-note">' + esc(t.note) + '</p>' : '') +
      (galerie ? '<ul class="gallery">' + galerie + '</ul>' : '') +
      (projets.length > 1
        ? '<nav class="project-pager" aria-label="' + esc(T.prev + ' / ' + T.next) + '">' +
            '<a class="pager-link" href="' + urlProjet(prec.id) + '"><span>← ' + esc(T.prev) + '</span><strong>' + esc(prec[lang].titre) + '</strong></a>' +
            '<a class="pager-link next" href="' + urlProjet(suiv.id) + '"><span>' + esc(T.next) + ' →</span><strong>' + esc(suiv[lang].titre) + '</strong></a>' +
          '</nav>'
        : '');
  }

  /* ---------- Chargement ---------- */
  const zones = ['showcase-track', 'projects-grid', 'project'].map((id) => document.getElementById(id)).filter(Boolean);

  // main.js attend cette promesse avant de lancer les animations au scroll
  window.projetsPrets = zones.length
    ? fetch('/data/projects.json')
        .then((r) => {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then((data) => {
          const projets = data.projets.slice().sort((a, b) => a.ordre - b.ordre);
          accueil(data, projets);
          pageProjets(data, projets);
          pageProjet(data, projets);
        })
        .catch((err) => {
          console.error('[projets] ' + err.message);
          zones.forEach((z) => afficherErreur(z, T.error));
        })
    : Promise.resolve();
})();
