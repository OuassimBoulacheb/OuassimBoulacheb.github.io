/* =========================================================
   « Sous le capot » : voir comment la page est faite
   1. Un panneau avec les vrais chiffres de la page
   2. Un inspecteur : on survole un élément, on voit sa balise, sa taille, son style
   3. Une vue 3D : ce qui est à l'écran est découpé en couches, selon
      l'imbrication du HTML
   effets.js charge ce fichier au premier clic sur le bouton </>.
   ========================================================= */

(function () {
  const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'fr';
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = {
    fr: {
      titre: 'Sous le capot',
      aide: 'Survolez la page : chaque élément montre sa balise et son style.',
      aide3d: "Tournez la page en la glissant. Plus une couche est haute, plus l'élément est imbriqué dans le HTML.",
      elements: 'éléments HTML',
      fichiers: 'fichiers chargés',
      poids: 'Ko au total',
      temps: 'ms pour afficher',
      libs: 'framework',
      vue: 'Voir la page en 3D',
      plat: 'Remettre à plat',
      ecart: 'Écart entre les couches',
      code: 'Le code sur GitHub',
      fermer: 'Fermer',
      texte: 'texte',
      contraste: 'contraste',
    },
    en: {
      titre: 'Under the hood',
      aide: 'Hover over the page: each element shows its tag and its style.',
      aide3d: 'Drag to turn the page around. The higher the layer, the deeper the element sits in the HTML.',
      elements: 'HTML elements',
      fichiers: 'files loaded',
      poids: 'KB in total',
      temps: 'ms to display',
      libs: 'frameworks',
      vue: 'See the page in 3D',
      plat: 'Back to the flat page',
      ecart: 'Space between layers',
      code: 'The code on GitHub',
      fermer: 'Close',
      texte: 'text',
      contraste: 'contrast',
    },
  }[lang];
  const A_NOUS = '.capot-panneau, .capot-boite, .capot-3d, .toast, .voile';

  let panneau;
  let boite;
  let scene;
  let ouvreur;

  /* ---------- 1. Les chiffres, lus dans le navigateur ---------- */
  function chiffres() {
    const ressources = performance.getEntriesByType('resource').filter((r) => r.name.startsWith(location.origin));
    const page = performance.getEntriesByType('navigation')[0];
    const octets = ressources.reduce((s, r) => s + r.encodedBodySize, page?.encodedBodySize || 0);
    const peinture = performance.getEntriesByName('first-contentful-paint')[0];
    // Ouverte dans un onglet en arrière-plan, la page n'est peinte que quand on la regarde :
    // on donne alors le moment où elle était prête
    const pret = page?.domContentLoadedEventEnd;
    const temps = peinture && (pret && peinture.startTime > page.loadEventEnd + 1000 ? pret : peinture.startTime);
    return [
      [[...document.querySelectorAll('*')].filter((e) => !e.closest(A_NOUS)).length, T.elements],
      [new Set(ressources.map((r) => r.name)).size + 1, T.fichiers],
      [Math.round(octets / 1024), T.poids],
      temps && [Math.round(temps), T.temps],
      [0, T.libs],
    ].filter(Boolean);
  }

  /* ---------- 2. Inspecteur ---------- */
  const rvb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
  // Contraste entre deux couleurs, formule du WCAG
  const clarte = ([r, v, b]) => {
    const f = (x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(v) + 0.0722 * f(b);
  };
  function fondDe(el) {
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.backgroundImage !== 'none') return null; // image ou dégradé : pas de réponse honnête
      const c = rvb(s.backgroundColor);
      if (c.length === 3) return c;
      if (c[3] > 0) return null;
    }
    return [255, 255, 255];
  }
  const aDuTexte = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());

  function decrire(el) {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const classe = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    const infos = [`${Math.round(r.width)} × ${Math.round(r.height)}`];
    if (s.display.includes('grid') || s.display.includes('flex')) infos.push('display: ' + s.display);
    if (aDuTexte(el)) {
      infos.push(`${T.texte} ${Math.round(parseFloat(s.fontSize))}px / ${s.fontWeight}`);
      const fond = fondDe(el);
      const texte = rvb(s.color);
      if (fond && texte.length === 3) {
        const [a, b] = [clarte(texte), clarte(fond)].sort((x, y) => y - x);
        infos.push(`${T.contraste} ${((a + 0.05) / (b + 0.05)).toFixed(1)}`);
      }
    }
    return [el.tagName.toLowerCase() + classe, infos.join('   ')];
  }

  function viser(e) {
    if (scene) return;
    const el = e.target;
    if (!(el instanceof Element) || el.closest(A_NOUS) || el === document.documentElement || el === document.body) {
      boite.hidden = true;
      return;
    }
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const [nom, infos] = decrire(el);
    boite.hidden = false;
    Object.assign(boite.style, {
      left: r.left + 'px',
      top: r.top + 'px',
      width: r.width + 'px',
      height: r.height + 'px',
      borderWidth: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].join(' '), // la marge intérieure, en couleur
    });
    const etiquette = boite.firstChild;
    etiquette.innerHTML = '<b></b><span></span>';
    etiquette.children[0].textContent = nom;
    etiquette.children[1].textContent = infos;
    // L'étiquette reste dans l'écran, au-dessus de l'élément si possible
    const l = etiquette.offsetWidth;
    const h = etiquette.offsetHeight;
    const y = r.top > h + 8 ? r.top - h - 6 : Math.min(Math.max(r.top, 0) + 6, innerHeight - h - 6);
    etiquette.style.left = Math.max(6, Math.min(r.left, innerWidth - l - 6)) + 'px';
    etiquette.style.top = y + 'px';
  }

  /* ---------- 3. Vue 3D ---------- */
  const EN_LIGNE = new Set(['B', 'I', 'EM', 'STRONG', 'SPAN', 'SMALL', 'BR', 'CODE', 'KBD']);

  function couche(el, profondeur, monde) {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || el.matches(A_NOUS + ', [inert], script, dialog, .skip-link, .visually-hidden, noscript')) return;
    const r = el.getBoundingClientRect();
    const dedans = r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    if (dedans && r.width > 6 && r.height > 6 && monde.childElementCount < 420) {
      const div = document.createElement('div');
      // On rogne à l'écran, sinon un bloc très haut sortirait de la vue
      const [haut, bas] = [Math.max(0, r.top), Math.min(innerHeight, r.bottom)];
      const [gauche, droite] = [Math.max(0, r.left), Math.min(innerWidth, r.right)];
      div.style.cssText = `left:${gauche}px;top:${haut}px;width:${droite - gauche}px;height:${bas - haut}px;--z:${profondeur}`;
      div.style.backgroundColor = s.backgroundColor;
      div.style.borderRadius = s.borderRadius;
      const image = el.tagName === 'IMG' ? el.currentSrc : el.tagName === 'CANVAS' && window.photoDuMur ? window.photoDuMur() : '';
      if (image) {
        div.style.backgroundImage = `url("${image}")`;
        div.style.backgroundSize = 'cover';
        div.style.backgroundPosition = 'center';
      }
      const feuille = aDuTexte(el) && [...el.children].every((e) => EN_LIGNE.has(e.tagName));
      if (feuille) {
        const copie = document.createElement('span');
        [...el.childNodes].forEach((n) => copie.append(n.nodeName === 'BR' ? document.createElement('br') : document.createTextNode(n.textContent)));
        ['fontFamily', 'fontSize', 'fontWeight', 'fontStretch', 'lineHeight', 'letterSpacing', 'textAlign', 'color', 'whiteSpace', 'textWrap', 'padding'].forEach((p) => (copie.style[p] = s[p]));
        copie.style.top = r.top - haut + 'px';
        copie.style.width = r.width + 1 + 'px';
        if (s.display.includes('flex')) copie.style.cssText += `;display:flex;align-items:${s.alignItems};justify-content:${s.justifyContent};height:${r.height}px`;
        div.append(copie);
      }
      monde.append(div);
      if (feuille) return;
      profondeur++;
    }
    if (el.tagName !== 'svg') [...el.children].forEach((e) => couche(e, profondeur, monde));
  }

  function ouvrir3d() {
    boite.hidden = true;
    scene = document.createElement('div');
    scene.className = 'capot-3d';
    scene.innerHTML = '<div class="monde"></div>';
    const monde = scene.firstChild;
    couche(document.body, 0, monde);
    document.body.append(scene);
    document.documentElement.classList.add('capot-fige');
    const angle = { x: 0, y: 0 };
    const poser = () => {
      monde.style.setProperty('--rx', angle.x + 'deg');
      monde.style.setProperty('--ry', angle.y + 'deg');
    };
    poser();
    scene.getBoundingClientRect(); // premier rendu à plat, pour voir la page se décoller
    Object.assign(angle, { x: 22, y: -34 });
    scene.classList.add('on');
    poser();

    let tire = null;
    scene.addEventListener('pointerdown', (e) => {
      tire = { x: e.clientX, y: e.clientY };
      scene.setPointerCapture(e.pointerId);
      monde.classList.add('direct'); // sans transition pendant qu'on tourne
    });
    scene.addEventListener('pointermove', (e) => {
      if (!tire) return;
      angle.y += (e.clientX - tire.x) * 0.25;
      angle.x = Math.max(-80, Math.min(80, angle.x - (e.clientY - tire.y) * 0.25));
      tire = { x: e.clientX, y: e.clientY };
      poser();
    });
    const lacher = () => {
      tire = null;
      monde.classList.remove('direct');
    };
    scene.addEventListener('pointerup', lacher);
    scene.addEventListener('pointercancel', lacher);
    regler(true);
  }

  function fermer3d() {
    if (!scene) return;
    const s = scene;
    scene = null;
    document.documentElement.classList.remove('capot-fige');
    s.classList.remove('on');
    s.firstChild.style.setProperty('--rx', '0deg');
    s.firstChild.style.setProperty('--ry', '0deg');
    setTimeout(() => s.remove(), calme ? 0 : 700);
    regler(false);
  }

  /* ---------- Panneau ---------- */
  function regler(en3d) {
    panneau.querySelector('.capot-aide').textContent = en3d ? T.aide3d : T.aide;
    panneau.querySelector('[data-3d]').textContent = en3d ? T.plat : T.vue;
    panneau.querySelector('.capot-ecart').hidden = !en3d;
  }

  function ouvrir() {
    ouvreur = document.activeElement;
    boite = document.createElement('div');
    boite.className = 'capot-boite';
    boite.hidden = true;
    boite.innerHTML = '<p></p>';
    panneau = document.createElement('section');
    panneau.className = 'capot-panneau';
    panneau.setAttribute('aria-label', T.titre);
    panneau.innerHTML = `
      <div class="capot-haut"><h2 tabindex="-1">${T.titre}</h2><button class="icone" type="button" data-fermer aria-label="${T.fermer}">✕</button></div>
      <dl>${chiffres().map(([n, nom]) => `<div><dd>${n}</dd><dt>${nom}</dt></div>`).join('')}</dl>
      <p class="capot-aide" role="status"></p>
      <label class="capot-ecart" hidden>${T.ecart}<input type="range" min="0" max="90" value="38"></label>
      <div class="actions"><button class="btn" type="button" data-3d></button><a href="https://github.com/OuassimBoulacheb/OuassimBoulacheb.github.io" target="_blank" rel="noopener">${T.code}</a></div>`;
    document.body.append(boite, panneau);
    regler(false);
    panneau.querySelector('[data-fermer]').addEventListener('click', fermer);
    panneau.querySelector('[data-3d]').addEventListener('click', () => (scene ? fermer3d() : ouvrir3d()));
    panneau.querySelector('input').addEventListener('input', (e) => scene?.style.setProperty('--ecart', e.target.value + 'px'));
    document.addEventListener('pointerover', viser);
    document.addEventListener('scroll', cacher, { passive: true });
    document.addEventListener('keydown', clavier);
    panneau.querySelector('h2').focus({ preventScroll: true });
  }
  function cacher() {
    boite.hidden = true;
  }
  function clavier(e) {
    if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (scene) fermer3d();
    else fermer();
  }
  function fermer() {
    fermer3d();
    document.removeEventListener('pointerover', viser);
    document.removeEventListener('scroll', cacher);
    document.removeEventListener('keydown', clavier);
    panneau.remove();
    boite.remove();
    panneau = null;
    ouvreur?.focus?.({ preventScroll: true });
  }

  window.basculerCapot = () => (panneau ? fermer() : ouvrir());
})();
