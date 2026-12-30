/* =========================================================
   Projets : tout vient de /data/projects.json
   - accueil : mur de captures (#mur), projets en vedette (#selection), autres (#autres)
   - page Projets : filtres + grille (#projects-grid)
   - page projet : détail d'un projet (?id=...)
   - ailleurs : les liens [data-projet] disparaissent si le projet est retiré du JSON
   Pour ajouter, cacher ou réordonner un projet : voir AJOUTER-UN-PROJET.md
   ========================================================= */

(function () {
  const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'fr';

  const T = {
    fr: {
      all: 'Tout',
      error: "Les projets n'ont pas pu être chargés. Vérifiez le fichier data/projects.json (une virgule ou un guillemet oublié ?).",
      notFound: "Ce projet n'existe pas",
      notFoundText: "Il a été retiré, ou son adresse a changé.",
      allProjects: 'Tous les projets',
      type: 'Projet',
      context: 'Cadre',
      role: 'Mon rôle',
      tools: 'Outils',
      demande: 'La demande',
      realisation: "Ce que j'ai fait",
      resultat: 'Le résultat',
      apprentissage: "Ce que j'en retiens",
      jeu: 'Jouer au jeu',
      site: 'Voir le site',
      code: 'Voir le code',
      pdf: 'Télécharger le dossier (PDF)',
      previous: 'Projet précédent',
      next: 'Projet suivant',
      others: 'Autres projets',
      gallery: 'Captures du projet',
      demo: 'à essayer dans la page',
      shown: (n) => n + (n > 1 ? ' projets affichés' : ' projet affiché'),
      suffix: ' · Ouassim Boulacheb',
      list: '/projets.html',
      url: '/projet.html?id=',
    },
    en: {
      all: 'All',
      error: 'Projects could not be loaded. Check the data/projects.json file (a missing comma or quote?).',
      notFound: 'This project does not exist',
      notFoundText: 'It was removed, or its address has changed.',
      allProjects: 'All projects',
      type: 'Project',
      context: 'Context',
      role: 'My role',
      tools: 'Tools',
      demande: 'The brief',
      realisation: 'What I did',
      resultat: 'The result',
      apprentissage: 'What I learned',
      jeu: 'Play the game',
      site: 'Visit the website',
      code: 'View the code',
      pdf: 'Download the report (PDF)',
      previous: 'Previous project',
      next: 'Next project',
      others: 'Other projects',
      gallery: 'Project screenshots',
      demo: 'try it on the page',
      shown: (n) => n + (n > 1 ? ' projects shown' : ' project shown'),
      suffix: ' · Ouassim Boulacheb',
      list: '/en/projects.html',
      url: '/en/project.html?id=',
    },
  }[lang];

  // Échappe le texte venant du JSON avant de l'insérer dans le HTML
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // Liens du JSON : seulement http(s), ou un PDF du dossier /fichier/
  const lienSur = (u) => (/^https?:\/\//i.test(String(u || '')) ? u : '');
  const pdfSur = (u) => (/^\/fichier\/[\w.-]+\.pdf$/i.test(String(u || '')) ? u : '');

  const url = (p) => T.url + encodeURIComponent(p.id);
  const teinte = (p) => (/^#[0-9a-f]{6}$/i.test(p.teinte || '') ? p.teinte : 'var(--encre)');
  // « Lumi, stratégie de communication » → « Lumi » ; « SAE203 · Site dynamique » → « Site dynamique »
  // \u2060 : caractère invisible qui empêche de couper un mot après son trait d'union
  const nom = (p) => esc(p[lang].titre.split(',')[0].replace(/-/g, '-\u2060'));
  const type = (p) => esc(p[lang].type.split(' · ').pop());
  const image = (src, alt = '', differe = true) => `<img src="${esc(src)}" alt="${esc(alt)}"${differe ? ' loading="lazy"' : ''} decoding="${differe ? 'async' : 'sync'}">`;
  const lien = (p) => `<a href="${url(p)}" data-teinte="${teinte(p)}">${nom(p)}</a>`;

  const videoSure = (u) => (/^\/assets\/projets\/[\w./-]+\.mp4$/i.test(String(u || '')) ? u : '');

  // Bouton vers le jeu ou le site du projet, ou son PDF à télécharger ; rien s'il n'a rien de tout ça
  function lienProjet(p) {
    const { jeu, site, pdf } = p.liens || {};
    const icone = (trace) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="${trace}"/></svg>`;
    if (lienSur(jeu)) return `<a class="btn" href="${esc(jeu)}" target="_blank" rel="noopener">${T.jeu}${icone('M7 17 17 7M8 7h9v9')}</a>`;
    if (lienSur(site)) return `<a class="btn" href="${esc(site)}" target="_blank" rel="noopener">${T.site}${icone('M7 17 17 7M8 7h9v9')}</a>`;
    if (pdfSur(pdf)) return `<a class="btn" href="${esc(pdf)}" download>${T.pdf}${icone('M12 4v12M6 11l6 6 6-6M5 21h14')}</a>`;
    return '';
  }

  // Projet précédent ou suivant, en bas d'une page projet
  function voisin(p, sens) {
    const avant = sens === 'avant';
    return `<a class="voisin ${sens}" href="${url(p)}" data-teinte="${teinte(p)}">
      <span class="fleche"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="${avant ? 'M20 12H4M11 5l-7 7 7 7' : 'M4 12h16M13 5l7 7-7 7'}"/></svg></span>
      ${image(p.couverture)}<span class="qui"><small>${avant ? T.previous : T.next}</small><b>${nom(p)}</b></span></a>`;
  }

  // Grand panneau de couleur d'un projet
  function panneau(p, { classe = '', vues = [p.couverture] } = {}) {
    return `<article class="vedette ${classe}" data-id="${esc(p.id)}" style="--t:${teinte(p)}">
      <div class="t"><p class="type">${type(p)}${p.demo ? `<span class="essai">${T.demo}</span>` : ''}</p><h3>${lien(p)}</h3><p class="res">${esc(p[lang].resume)}</p></div>
      <div class="vue">${vues.map((v) => image(v)).join('')}</div>
    </article>`;
  }

  /* ---------- Accueil ---------- */
  function accueil(projets) {
    const mur = document.getElementById('mur');
    if (!mur) return;

    // Le mur : une capture de chaque projet, puis les suivantes, réparties en trois colonnes.
    // Chaque colonne est doublée pour que le défilement boucle sans saut.
    const captures = [];
    for (let i = 0; i < 5; i++) {
      projets.forEach((p) => {
        const src = [p.couverture, ...(p.mur || [])][i];
        if (src) captures.push([src, p]);
      });
    }
    mur.innerHTML = [0, 1, 2]
      .map((c) => {
        const tuiles = captures
          .filter((_, i) => i % 3 === c)
          .map(([src, p]) => `<a href="${url(p)}" data-teinte="${teinte(p)}" data-nom="${nom(p)}" data-type="${type(p)}" data-texte="${esc(p[lang].resume)}"${p.demo ? ` data-essai="${T.demo}"` : ''} tabindex="-1">${image(src, '', false)}</a>`)
          .join('');
        return `<div class="col">${tuiles}${tuiles}</div>`;
      })
      .join('');

    // Le premier projet en vedette prend toute la largeur, les suivants vont par deux
    const [premier, ...suite] = projets.filter((p) => p.vedette);
    const selection = document.getElementById('selection');
    if (premier) {
      const im = premier.images || [];
      selection.innerHTML =
        panneau(premier, { classe: 'une', vues: [premier.couverture, im[0], im.length > 1 && im[im.length - 1]].filter(Boolean) }) +
        (suite.length ? `<div class="duo">${suite.map((p) => panneau(p, { classe: (p.images || []).length ? '' : 'plein' })).join('')}</div>` : '');
    }

    document.getElementById('autres').innerHTML = projets
      .filter((p) => !p.vedette)
      .map((p) => `<article class="ligne" style="--t:${teinte(p)}">${image(p.couverture)}<div><h3>${lien(p)}</h3><p>${esc(p[lang].resume)}</p></div></article>`)
      .join('');
  }

  /* ---------- Page Projets : filtres + grille ---------- */
  function pageProjets(data, projets) {
    const grille = document.getElementById('projects-grid');
    if (!grille) return;
    const filtres = document.getElementById('filters');
    const compteur = document.getElementById('projects-count');

    function afficher(categorie) {
      const liste = projets.filter((p) => !categorie || p.categories.includes(categorie));
      grille.innerHTML = liste.map(carte).join('');
      compteur.textContent = T.shown(liste.length);
    }

    const utilisees = Object.keys(data.categories).filter((c) => projets.some((p) => p.categories.includes(c)));
    filtres.innerHTML = [['', T.all], ...utilisees.map((c) => [c, data.categories[c][lang]])]
      .map(([cle, texte]) => `<button type="button" data-filter="${esc(cle)}" aria-pressed="${!cle}">${esc(texte)}</button>`)
      .join('');
    filtres.addEventListener('click', (e) => {
      const bouton = e.target.closest('button');
      if (!bouton) return;
      filtres.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === bouton)));
      glisser(grille, () => afficher(bouton.dataset.filter));
    });
    grille.addEventListener('pointermove', feuilleter);
    grille.addEventListener('pointerout', (e) => {
      const quittee = e.target.closest('.vedette');
      if (quittee && !quittee.contains(e.relatedTarget)) montrer(quittee.querySelector('.vue'), 0);
    });
    afficher('');
  }

  // Une carte de la page Projets : la capture, puis le texte dessous.
  // Les autres captures attendent dans data-suite : elles se chargent au premier survol.
  function carte(p) {
    const autres = (p.images || []).slice(0, 4);
    return `<article class="vedette" data-id="${esc(p.id)}">
      <div class="vue" data-suite="${esc(autres.join(' '))}">${image(p.couverture)}
        ${autres.length ? `<span class="reperes" aria-hidden="true"><i class="vu"></i>${'<i></i>'.repeat(autres.length)}</span>` : ''}</div>
      <div class="t"><h3>${lien(p)}</h3><p class="type">${type(p)}${p.demo ? `<span class="essai">${T.demo}</span>` : ''}</p><p class="res">${esc(p[lang].resume)}</p></div>
    </article>`;
  }

  // À la souris, on feuillette les captures en traversant l'image de gauche à droite
  function feuilleter(e) {
    if (e.pointerType !== 'mouse') return;
    const vue = e.target.closest('.vedette')?.querySelector('.vue');
    if (!vue) return;
    const r = vue.getBoundingClientRect();
    if (vue.dataset.suite) {
      vue.querySelector('img').insertAdjacentHTML('afterend', vue.dataset.suite.split(' ').map((src) => image(src, '', false)).join(''));
      vue.removeAttribute('data-suite');
    }
    const total = vue.querySelectorAll('img').length;
    if (e.clientY > r.bottom) return montrer(vue, 0);
    montrer(vue, Math.max(0, Math.min(total - 1, Math.floor(((e.clientX - r.left) / r.width) * total))));
  }
  function montrer(vue, n) {
    ['img', 'i'].forEach((balise) => vue.querySelectorAll(balise).forEach((e, k) => e.classList.toggle('vu', k === n)));
  }

  // Les cartes glissent vers leur nouvelle place quand on filtre (View Transitions)
  function glisser(grille, changer) {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return changer();
    const nommer = (oui) => grille.querySelectorAll('.vedette').forEach((c) => (c.style.viewTransitionName = oui ? 'carte-' + c.dataset.id : ''));
    nommer(true);
    const passage = document.startViewTransition(() => {
      changer();
      nommer(true);
    });
    window.suivrePassage?.(passage);
    passage.finished.catch(() => {}).then(() => nommer(false));
  }

  /* ---------- Page d'un projet ---------- */
  function pageProjet(projets) {
    const zone = document.getElementById('project');
    if (!zone) return;
    const id = new URLSearchParams(location.search).get('id');
    const i = projets.findIndex((p) => p.id === id);

    // Le lien FR/EN garde le projet affiché
    const autreLangue = document.querySelector('.lang-switch');
    if (autreLangue && id) autreLangue.href = autreLangue.getAttribute('href').split('?')[0] + '?id=' + encodeURIComponent(id);

    if (i === -1) {
      zone.innerHTML = `<section class="fiche"><h1>${T.notFound}</h1><p class="chapo">${T.notFoundText}</p><div class="actions"><a class="btn" href="${T.list}">${T.allProjects}</a></div></section>`;
      document.title = T.notFound + T.suffix;
      return;
    }

    const p = projets[i];
    const t = p[lang];
    const liens = p.liens || {};
    document.title = t.titre + T.suffix;
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.resume);
    const canon = document.querySelector('link[rel="canonical"]');
    if (canon) canon.href = location.origin + url(p);

    const info = (titre, valeur) => `<div><dt>${titre}</dt><dd>${esc(valeur)}</dd></div>`;
    const bloc = (cle) => (t[cle] ? `<div><h2>${T[cle]}</h2><p>${esc(t[cle])}</p></div>` : '');
    const boutons = [
      lienProjet(p),
      lienSur(liens.code) && `<a class="btn creux" href="${esc(liens.code)}" target="_blank" rel="noopener">${T.code}</a>`,
    ].filter(Boolean);
    const images = p.images || [];
    const legende = (n) => (t.alt.images || [])[n] || '';
    const suivant = projets[(i + 1) % projets.length];

    zone.innerHTML = `
      <section class="fiche" style="--t:${teinte(p)}">
        <a class="retour" href="${T.list}">${T.allProjects}</a>
        <h1>${nom(p)}</h1>
        <p class="chapo">${esc(t.resume)}</p>
        ${boutons.length ? `<div class="actions">${boutons.join('')}</div>` : ''}
        <dl class="infos">${info(T.type, p[lang].type.split(' · ').pop())}${info(T.context, `${t.cadre} (${p.annee})`)}${info(T.role, t.role)}${info(T.tools, p.outils.join(', '))}</dl>
      </section>
      <div class="grande">${image(p.couverture, t.alt.couverture, false)}</div>
      <section class="recit" style="--t:${teinte(p)}">
        <div class="petits">${bloc('demande')}${bloc('resultat')}${bloc('apprentissage')}</div>
        <div class="fait"><h2>${T.realisation}</h2><p>${esc(t.realisation)}</p>
          ${t.note ? `<p class="note">${esc(t.note)}</p>` : ''}
        </div>
      </section>
      ${p.demo ? `<section class="demo demo-${esc(p.demo)}" id="demo" style="--t:${teinte(p)}"></section>` : ''}
      ${videoSure(p.video) ? `<div class="video"><video src="${esc(p.video)}" poster="${esc(p.video.replace(/mp4$/i, 'webp'))}" width="1200" height="750" controls muted loop playsinline preload="none" aria-label="${esc(t.alt.video)}"></video></div>` : ''}
      ${images.length ? `<section class="galerie" style="--t:${teinte(p)}" aria-label="${T.gallery}">${images.map((src, n) => `<figure>${image(src, legende(n))}<figcaption>${esc(legende(n))}</figcaption></figure>`).join('')}</section>` : ''}
      ${projets.length > 1 ? `<nav class="voisins" aria-label="${T.others}">${voisin(projets.at(i - 1), 'avant')}${voisin(suivant, 'apres')}</nav>` : ''}`;
    chargerDemo(p);
  }

  // La démo du projet (js/demos.js), chargée seulement si le projet en a une
  function chargerDemo(p) {
    const zone = document.getElementById('demo');
    if (!zone) return;
    const script = document.createElement('script');
    script.src = '/js/demos.js';
    script.onload = () => (Object.hasOwn(window.demos, p.demo) ? window.demos[p.demo](zone) : zone.remove());
    script.onerror = () => zone.remove();
    document.head.appendChild(script);
  }

  /* ---------- Liens vers un projet écrits dans les pages ---------- */
  function liensProjets(projets) {
    document.querySelectorAll('a[data-projet]').forEach((a) => {
      const p = projets.find((x) => x.id === a.dataset.projet);
      if (!p) {
        const parent = a.parentElement;
        a.remove();
        if (!parent.querySelector('a')) parent.remove();
        return;
      }
      a.dataset.teinte = teinte(p);
      if (a.closest('.ou')) a.insertAdjacentHTML('afterbegin', image(p.couverture));
    });
  }

  /* ---------- Chargement ----------
     Le JSON est gardé le temps de la visite : la page suivante s'affiche d'un coup,
     sans « chargement », et la capture cliquée peut grandir jusqu'à sa place.
     Il est quand même relu à chaque page, et recharger la page (F5) ignore la copie. */
  const CLE = 'projets';
  function garde() {
    try {
      if (performance.getEntriesByType('navigation')[0]?.type === 'reload') return null;
      return JSON.parse(sessionStorage.getItem(CLE));
    } catch (e) {
      return null;
    }
  }
  function afficherTout(data) {
    const projets = data.projets.filter((p) => !p.cache).sort((a, b) => a.ordre - b.ordre);
    accueil(projets);
    pageProjets(data, projets);
    pageProjet(projets);
    liensProjets(projets);
    return projets;
  }
  const copie = garde();
  const lecture = fetch('/data/projects.json', { cache: 'no-cache' })
    .then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then((data) => {
      const change = copie && JSON.stringify(data) !== JSON.stringify(copie);
      try {
        sessionStorage.setItem(CLE, JSON.stringify(data));
      } catch (e) {} // stockage bloqué : on relit le fichier à chaque page
      if (change) location.reload(); // projects.json a été modifié entre-temps
      return data;
    });

  // effets.js (recherche rapide) et mur.js réutilisent cette promesse
  window.projetsPrets = (copie ? Promise.resolve(afficherTout(copie)) : lecture.then(afficherTout)).catch((err) => {
    console.error('[projets] ' + err.message);
    ['selection', 'projects-grid', 'project'].forEach((id) => {
      const zone = document.getElementById(id);
      if (zone) zone.innerHTML = `<p class="data-error" role="alert">${esc(T.error)}</p>`;
    });
    return [];
  });
  if (copie) lecture.catch(() => {}); // hors ligne : la copie suffit
})();
