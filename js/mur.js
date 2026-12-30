/* =========================================================
   Accueil : le mur de captures et la roue, en WebGL (sans bibliothèque)
   Un seul <canvas> plein écran reste collé derrière l'accueil :
   - à l'ouverture, un rouleau de captures tourne puis se déroule en mur
   - le mur s'attrape à la souris, se gonfle sous elle et garde son élan
   - quand on descend, il s'enroule en roue et présente les projets un par un,
     sur la couleur de chacun
   projets.js écrit d'abord une version HTML/CSS (#mur, #selection, #autres).
   Sans WebGL2, ou si l'utilisateur préfère moins d'animations, elle reste en place.
   ========================================================= */

(function () {
  const voyage = document.getElementById('voyage');
  if (!voyage || !window.projetsPrets || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hero = voyage.querySelector('.hero');
  const section = document.getElementById('projets');
  const T = document.documentElement.lang.startsWith('en')
    ? { voir: 'See the project', liste: 'Go to a project' }
    : { voir: 'Voir le projet', liste: 'Aller à un projet' };

  // Taille d'une capture et de l'espace entre deux, en unités du mur
  const L = 1.6;
  const H = 1;
  const ESPACE = 0.11;
  const PAS = H + ESPACE;
  const PRINCIPALE = 1; // la colonne qui devient la roue des projets

  const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const doux = (v) => v * v * (3 - 2 * v);
  const melange = (a, b, t) => a + (b - a) * t;

  /* ---------- Shaders ----------
     Un mur plat et une roue sont la même chose avec une courbure différente :
     uCourbe vaut 0 pour le mur, et 1 / rayon quand la colonne est enroulée.
     La même formule existe en JS (fonction poser) pour savoir quelle capture est sous la souris. */
  const VERTEX = `#version 300 es
    in vec2 a;
    uniform mat4 uVue;
    uniform vec2 uCentre, uSouris;
    uniform float uTemps, uVague, uGonfle, uLeve, uCourbe, uPlat;
    out vec2 vUv;
    out vec3 vNormale;
    out float vProfondeur;
    float relief(vec2 p) {
      float d = distance(p, uSouris);
      return -.035 * p.x * p.x + sin(p.y * 1.15 + p.x * .6 + uTemps) * uVague + .34 * uGonfle * exp(-d * d * .8);
    }
    vec3 poser(vec2 p) {
      float z = relief(p) * uPlat;
      if (uCourbe < .001) return vec3(p, z);
      float angle = p.y * uCourbe;
      return vec3(p.x, sin(angle) / uCourbe, (cos(angle) - 1.) / uCourbe + z);
    }
    void main() {
      vec2 p = uCentre + a * vec2(${L.toFixed(2)}, ${H.toFixed(2)}) * (1. + .05 * uLeve * uPlat);
      vec3 q = poser(p);
      float e = .02;
      vNormale = normalize(cross(poser(p + vec2(e, 0.)) - q, poser(p + vec2(0., e)) - q));
      vec4 pos = uVue * vec4(q + vNormale * .14 * uLeve * uPlat, 1.);
      vUv = a + .5;
      vProfondeur = pos.w;
      gl_Position = pos;
    }`;

  const FRAGMENT = `#version 300 es
    precision highp float;
    in vec2 vUv;
    in vec3 vNormale;
    in float vProfondeur;
    uniform sampler2D uImage;
    uniform vec3 uFond;
    uniform vec3 uBrume;  // début, force, maximum
    uniform vec4 uMasque; // sens (0 : horizontal, 1 : vertical), début, fin, force
    uniform float uDecale, uLeve, uAlpha;
    out vec4 couleur;
    void main() {
      // Coins arrondis : distance au bord d'un rectangle arrondi
      vec2 q = abs(vUv - .5) * vec2(${L.toFixed(2)}, ${H.toFixed(2)}) - vec2(${(L / 2).toFixed(2)}, ${(H / 2).toFixed(2)}) + .05;
      float bord = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .05;
      float alpha = 1. - smoothstep(-fwidth(bord), 0., bord);
      // À grande vitesse, le rouge et le bleu se séparent un peu
      vec2 uv = vec2(vUv.x, 1. - vUv.y);
      vec3 c = vec3(
        texture(uImage, uv + vec2(0., uDecale)).r,
        texture(uImage, uv).g,
        texture(uImage, uv - vec2(0., uDecale)).b);
      float lumiere = .55 + .5 * max(0., dot(normalize(vNormale), normalize(vec3(-.35, .45, 1.))));
      c *= mix(lumiere, 1.04, uLeve * .6);
      c = mix(c, uFond, clamp((vProfondeur - uBrume.x) * uBrume.y, 0., uBrume.z));
      // Le mur s'efface sous le texte de l'accueil
      float place = uMasque.x < .5 ? gl_FragCoord.x : gl_FragCoord.y;
      float reste = clamp((place - uMasque.y) / (uMasque.z - uMasque.y), 0., 1.);
      alpha *= mix(1., reste * reste * (3. - 2. * reste), uMasque.w) * uAlpha;
      couleur = vec4(c * alpha, alpha);
    }`;

  /* ---------- Petites matrices 4x4 (en colonnes, comme WebGL les attend) ---------- */
  const multiplier = (a, b) => {
    const r = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) r[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k];
    return r;
  };
  const rotation = (axe, deg) => {
    const c = Math.cos((deg * Math.PI) / 180);
    const s = Math.sin((deg * Math.PI) / 180);
    if (axe === 'x') return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
    if (axe === 'y') return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
    return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  };
  const deplacer = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  // f : la focale. sx, sy : décalage de l'image dans l'écran (1 = une demi-largeur)
  const perspective = (f, ratio, sx, sy) => [f / ratio, 0, 0, 0, 0, f, 0, 0, -sx, -sy, -1.002, -1, 0, 0, -0.2002, 0];
  const hexa = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  function demarrer(projets) {
    // Les captures viennent des liens du mur HTML : src → lien
    const liens = new Map([...voyage.querySelectorAll('#mur a')].map((a) => [a.querySelector('img').getAttribute('src'), a]));
    const couvertures = projets.map((p) => liens.get(p.couverture)).filter(Boolean);
    const N = couvertures.length;
    if (N < 2) return;
    const autres = [...liens.values()].filter((a) => !couvertures.includes(a)).concat(couvertures.slice().reverse());

    const canvas = document.createElement('canvas');
    canvas.className = 'toile';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' });
    if (!gl) return;

    /* ---------- Programme et maillage ---------- */
    const programme = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([genre, source]) => {
      const s = gl.createShader(genre);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(programme, s);
    });
    gl.linkProgram(programme);
    if (!gl.getProgramParameter(programme, gl.LINK_STATUS)) return; // on garde la version HTML
    gl.useProgram(programme);
    const u = {};
    ['uVue', 'uCentre', 'uSouris', 'uTemps', 'uVague', 'uGonfle', 'uLeve', 'uCourbe', 'uPlat', 'uFond', 'uBrume', 'uMasque', 'uDecale', 'uAlpha'].forEach((n) => (u[n] = gl.getUniformLocation(programme, n)));

    // Une capture = une grille de 18 x 12 carrés, pour qu'elle puisse se courber
    const NX = 18;
    const NY = 12;
    const points = [];
    for (let y = 0; y < NY; y++) {
      for (let x = 0; x < NX; x++) {
        const [g, d, b, h] = [x / NX - 0.5, (x + 1) / NX - 0.5, y / NY - 0.5, (y + 1) / NY - 0.5];
        points.push(g, b, d, b, g, h, g, h, d, b, d, h);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    const attribut = gl.getAttribLocation(programme, 'a');
    gl.enableVertexAttribArray(attribut);
    gl.vertexAttribPointer(attribut, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    /* ---------- Textures ---------- */
    const anisotropie = gl.getExtension('EXT_texture_filter_anisotropic');
    async function texture(a) {
      const img = new Image();
      img.src = a.querySelector('img').src;
      await img.decode();
      // Les couvertures passent en grand dans la roue : elles gardent plus de détail
      const l = couvertures.includes(a) ? 1600 : 1024;
      const h = l / 1.6;
      const tampon = document.createElement('canvas');
      tampon.width = l;
      tampon.height = h;
      // Même cadrage que object-fit: cover
      const e = Math.max(l / img.naturalWidth, h / img.naturalHeight);
      const [il, ih] = [img.naturalWidth * e, img.naturalHeight * e];
      tampon.getContext('2d').drawImage(img, (l - il) / 2, (h - ih) / 2, il, ih);
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tampon);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (anisotropie) gl.texParameteri(gl.TEXTURE_2D, anisotropie.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return t;
    }

    /* ---------- Le texte de la roue ----------
       Un nom par projet pour y aller directement, et une fiche par projet.
       Une seule fiche est active : les autres sont inertes. */
    const fixe = document.createElement('div');
    fixe.className = 'roue-fixe';
    const noms = document.createElement('ol');
    noms.className = 'roue-noms';
    noms.setAttribute('aria-label', T.liste);
    const fiches = document.createElement('div');
    fiches.className = 'roue-fiches';
    const ajouter = (parent, balise, classe, texte) => {
      const e = document.createElement(balise);
      if (classe) e.className = classe;
      if (texte) e.textContent = texte;
      parent.append(e);
      return e;
    };
    couvertures.forEach((a, i) => {
      const bouton = ajouter(ajouter(noms, 'li'), 'button', '', a.dataset.nom);
      bouton.type = 'button';
      const aller = () => scrollTo({ top: hautRoue + i * pasRoue, behavior: 'smooth' });
      bouton.addEventListener('click', (e) => {
        aller();
        if (e.detail) return; // vrai clic de souris
        // Entrée au clavier : la sélection passe sur « Voir le projet » de la bonne fiche
        if (i === actif) lien.focus({ preventScroll: true });
        else choisi = i;
      });
      // Au clavier, la roue suit le nom sélectionné
      bouton.addEventListener('focus', () => {
        choisi = -1;
        if (bouton.matches(':focus-visible')) aller();
      });
      const fiche = ajouter(fiches, 'article');
      fiche.inert = true;
      const type = ajouter(fiche, 'p', 'type', a.dataset.type);
      if (a.dataset.essai) ajouter(type, 'span', 'essai', a.dataset.essai);
      ajouter(fiche, 'h3', '', a.dataset.nom);
      ajouter(fiche, 'p', 'res', a.dataset.texte);
      const lien = ajouter(fiche, 'a', 'btn', T.voir);
      lien.href = a.href;
      lien.dataset.teinte = a.dataset.teinte;
      lien.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button || !window.pagesFluides) return;
        e.preventDefault();
        ouvrir(principale().find((t) => t.projet === i), e);
      });
    });
    fixe.append(noms, fiches, section.querySelector('.titre .lien').cloneNode(true));
    // Le titre visible est caché par la roue : on en garde un pour les lecteurs d'écran
    fixe.prepend(ajouter(fixe, 'h2', 'visually-hidden', section.querySelector('h2').textContent));
    section.append(fixe);
    section.style.setProperty('--n', N);
    // Le cadre a la hauteur de tout le voyage : le canvas y reste collé, sans dépasser sur la suite
    const cadre = document.createElement('div');
    cadre.className = 'cadre';
    cadre.append(canvas);
    voyage.prepend(cadre);
    voyage.classList.add('gl');
    document.querySelector('.autres')?.setAttribute('hidden', ''); // la roue montre déjà tous les projets

    /* ---------- Mise en place ---------- */
    const etiquette = document.createElement('span');
    etiquette.className = 'mur-nom';
    etiquette.setAttribute('aria-hidden', 'true');
    document.body.append(etiquette);
    let colonnes = [];
    let tuiles = [];
    let textures = new Map();
    let vue;
    let etroit;
    let couche; // téléphone tenu en largeur : la roue passe à droite du texte
    let [ecranL, ecranH, hautRoue, pasRoue, basTexte, hautFiches] = [1, 1, 1, 1, 0, 1];
    const rangees = N * Math.ceil(7 / N); // il faut au moins 7 captures pour faire le tour
    const hauteur = rangees * PAS;
    const principale = () => tuiles.filter((t) => t.col === colonnes[PRINCIPALE]);

    function dimensionner() {
      [ecranL, ecranH] = [canvas.clientWidth, canvas.clientHeight];
      const densite = Math.min(devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(ecranL * densite);
      canvas.height = Math.round(ecranH * densite);
      gl.viewport(0, 0, canvas.width, canvas.height);
      etroit = innerWidth <= 900;
      couche = etroit && ecranH < 500 && ecranL > ecranH;
      hautRoue = section.offsetTop;
      pasRoue = (section.offsetHeight - fixe.offsetHeight) / (N - 1);
      basTexte = hero.querySelector('.texte').lastElementChild.getBoundingClientRect().bottom + scrollY;
      hautFiches = fiches.offsetTop; // sur mobile, la roue s'arrête au-dessus du texte
      const n = etroit ? 3 : 4;
      if (colonnes.length === n) return;
      colonnes = Array.from({ length: n }, (_, c) => ({ c, x: (c - (n - 1) / 2) * (L + ESPACE), sens: c % 2 ? 1 : -1, vitesse: 0.13 + 0.035 * (c % 3), y: c * 0.47, enroule: 0 }));
      tuiles = colonnes.flatMap((col) =>
        Array.from({ length: rangees }, (_, rang) => {
          const projet = col.c === PRINCIPALE ? rang % N : -1;
          return { col, rang, projet, lien: projet < 0 ? autres[(rang * (n - 1) + col.c) % autres.length] : couvertures[projet], leve: 0, y: 0 };
        })
      );
    }

    /* ---------- État animé ---------- */
    const souris = { x: 0, y: 0, dedans: false, px: 0, py: 0 }; // px, py : pixels dans l'écran
    const point = { x: 9, y: 9 }; // la souris, posée sur le plan du mur
    let [gonfle, incX, incY, elan, vague, temps, avant, depart] = [0, 0, 0, 0, 0, 0, 0, 0];
    let morphe = 0; // 0 : le mur, 1 : la roue
    let cadrage = 0; // 1 : la capture ouverte se met bien en face
    let visible = true;
    let tire = null;
    let survolee = null;
    let ouverte = null;
    let actif = -1;
    let choisi = -1; // projet choisi avec Entrée, en attendant que la roue y arrive
    const nuit = hexa(getComputedStyle(document.documentElement).getPropertyValue('--nuit').trim());
    let fond = nuit;

    const relief = (x, y) => {
      const d2 = (x - point.x) ** 2 + (y - point.y) ** 2;
      return -0.035 * x * x + Math.sin(y * 1.15 + x * 0.6 + temps) * vague + 0.34 * gonfle * Math.exp(-d2 * 0.8);
    };
    const poser = (t, dx, dy) => {
      const [x, y, k] = [t.col.x + dx, t.y + dy, t.col.courbe];
      const z = relief(x, y) * (1 - t.col.enroule);
      return k < 0.001 ? [x, y, z] : [x, Math.sin(y * k) / k, (Math.cos(y * k) - 1) / k + z];
    };
    const projeter = ([x, y, z]) => {
      const w = vue[3] * x + vue[7] * y + vue[11] * z + vue[15];
      return [
        (((vue[0] * x + vue[4] * y + vue[8] * z + vue[12]) / w + 1) / 2) * ecranL,
        ((1 - (vue[1] * x + vue[5] * y + vue[9] * z + vue[13]) / w) / 2) * ecranH,
        w,
      ];
    };
    const coins = (t) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => projeter(poser(t, (i * L) / 2, (j * H) / 2)));
    const deFace = (t) => Math.abs(t.y * t.col.courbe) < 1.3;
    // Le pixel est-il dans la capture ? On projette ses quatre coins et on regarde de quel côté on est.
    function contient(t) {
      if (!deFace(t)) return false;
      const c = coins(t);
      const cotes = c.map(([x1, y1], i) => {
        const [x2, y2] = c[(i + 1) % 4];
        return (x2 - x1) * (souris.py - y1) - (y2 - y1) * (souris.px - x1) > 0;
      });
      return cotes.every((v) => v === cotes[0]);
    }
    const sousLaSouris = () => tuiles.filter((t) => alpha(t) > 0.5 && contient(t)).sort((a, b) => Math.abs(a.y * a.col.courbe) - Math.abs(b.y * b.col.courbe))[0];
    // Position de la souris sur le plan du mur : on cherche le point qui se projette sous elle
    function viser() {
      let x = 0;
      let y = 0;
      for (let i = 0; i < 6; i++) {
        const [a, b] = projeter([x, y, 0]);
        const [ax, ay] = projeter([x + 0.01, y, 0]);
        const [bx, by] = projeter([x, y + 0.01, 0]);
        const [j1, j2, j3, j4] = [(ax - a) * 100, (bx - a) * 100, (ay - b) * 100, (by - b) * 100];
        const det = j1 * j4 - j2 * j3 || 1;
        const [ex, ey] = [souris.px - a, souris.py - b];
        x += (j4 * ex - j2 * ey) / det;
        y += (j1 * ey - j3 * ex) / det;
      }
      return [x, y];
    }
    // Dans la roue, les colonnes à gauche des projets laissent la place au texte
    const alpha = (t) => (t === ouverte && t.sortie ? 0 : t.col.c < PRINCIPALE ? 1 - borne(morphe * 1.6) : 1);

    /* ---------- Les deux points de vue ----------
       px : taille à l'écran d'une unité du mur. d : distance. sx, sy : place dans l'écran. */
    function camera(m, defile) {
      const mur = etroit
        ? { d: 5.5, px: ecranL * 0.36, sx: 0, sy: 1 - (basTexte - defile + ecranH) / ecranH, rx: -20, ry: -18, rz: -8, tx: 0 }
        : { d: 6.6, px: ecranH * 0.205, sx: 0.29, sy: 0, rx: -20, ry: -27, rz: -8, tx: 0.85 };
      const roue = etroit && !couche
        ? { d: 3.6, px: Math.min(ecranL * 0.84, hautFiches * 0.95) / L, sx: 0, sy: 1 - hautFiches / ecranH, rx: -3, ry: -10, rz: 2, tx: 0 }
        : { d: 3.6, px: Math.min(ecranL * 0.53, ecranH * 0.94) / L, sx: 0.31, sy: 0, rx: -4, ry: -17, rz: 3, tx: 0 };
      const c = {};
      Object.keys(mur).forEach((k) => (c[k] = melange(mur[k], roue[k], m)));
      return c;
    }

    function dessiner(dt) {
      temps += dt * 0.8;
      const vers = (valeur, but, force) => valeur + (but - valeur) * (1 - Math.exp(-force * dt));
      incX = vers(incX, ouverte ? 0 : souris.x, 3);
      incY = vers(incY, ouverte ? 0 : souris.y, 3);
      cadrage = vers(cadrage, ouverte ? 1 : 0, 11);
      if (!tire) elan *= Math.exp(-2.1 * dt);
      vague = vers(vague, Math.min(Math.abs(elan) * 0.055, 0.26), 6);

      /* Où en est-on dans la page ? */
      const defile = scrollY;
      const secondes = (performance.now() - depart) / 1000;
      const roule = 1 - doux(borne((secondes - 0.45) / 1.35)); // l'ouverture : le rouleau se déroule
      morphe = vers(morphe, doux(borne((defile / hautRoue - 0.08) / 0.84)), 12);
      const p = borne((defile - hautRoue) / pasRoue, 0, N - 1);
      // La roue marque un arrêt sur chaque projet, puis passe au suivant
      const tour = Math.floor(p) + doux(borne(((p % 1) - 0.28) / 0.44));
      choisir(Math.round(tour));
      voyage.classList.toggle('en-roue', morphe > 0.12);
      gonfle = vers(gonfle, souris.dedans && !tire && morphe < 0.1 && roule < 0.1 ? 1 : 0, 5);

      const cam = camera(morphe, defile);
      const droit = 1 - cadrage;
      const centre = colonnes[PRINCIPALE].x * morphe;
      vue = [
        rotation('x', (cam.rx - incY * 5) * droit),
        rotation('y', (cam.ry + incX * 6 - roule * 16) * droit),
        rotation('z', cam.rz * droit),
        deplacer(-centre, 0, 0),
      ].reduce(multiplier, multiplier(perspective((cam.px * cam.d) / (ecranH / 2), ecranL / ecranH, cam.sx, cam.sy), deplacer(cam.tx, 0, -cam.d)));

      if (souris.dedans && morphe < 0.1) {
        const [x, y] = viser();
        point.x = vers(point.x, x, 14);
        point.y = vers(point.y, y, 14);
      }

      const pause = hero.classList.contains('pause');
      colonnes.forEach((col, c) => {
        // Chaque colonne s'enroule un peu après la précédente
        const m = Math.max(morphe, roule);
        col.enroule = doux(borne(m * 1.35 - (0.35 * c) / (colonnes.length - 1)));
        col.courbe = (col.enroule * 2 * Math.PI) / hauteur;
        const libre = pause || tire || (souris.dedans && survolee && morphe < 0.1) ? 0 : col.sens * col.vitesse;
        col.y += (libre + elan + roule * roule * 9 * col.sens) * dt;
        if (c === PRINCIPALE && morphe > 0.02) {
          // La roue des projets suit le défilement, par le chemin le plus court
          const but = tour * PAS + Math.round((col.y - tour * PAS) / hauteur) * hauteur;
          col.y = vers(col.y, but, 13 * morphe * morphe);
        }
      });
      tuiles.forEach((t) => (t.y = ((((t.col.y - t.rang * PAS + hauteur / 2) % hauteur) + hauteur) % hauteur) - hauteur / 2));
      survolee = souris.dedans && !tire && !ouverte ? sousLaSouris() : null;

      const cible = morphe > 0.45 ? couleurs[Math.max(0, actif)] : nuit;
      fond = fond.map((v, i) => vers(v, cible[i], 5));
      gl.clearColor(...fond, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniformMatrix4fv(u.uVue, false, vue);
      gl.uniform3fv(u.uFond, fond);
      gl.uniform3f(u.uBrume, cam.d * melange(1.09, 1.02, morphe), melange(1.05, 2.5, morphe) / cam.d, melange(0.7, 0.93, morphe));
      const densite = canvas.width / ecranL;
      if (etroit && !couche && morphe > 0.5) gl.uniform4f(u.uMasque, 1, (ecranH - hautFiches - 6) * densite, (ecranH - hautFiches + 70) * densite, morphe * 2 - 1);
      else if (etroit) gl.uniform4f(u.uMasque, 1, (ecranH - basTexte + defile + 10) * densite, (ecranH - basTexte + defile - 90) * densite, Math.max(0, 1 - morphe * 2));
      else gl.uniform4f(u.uMasque, 0, ecranL * 0.41 * densite, ecranL * 0.63 * densite, 1 - morphe);
      gl.uniform2f(u.uSouris, point.x, point.y);
      gl.uniform1f(u.uTemps, temps);
      gl.uniform1f(u.uVague, vague);
      gl.uniform1f(u.uGonfle, gonfle);
      gl.uniform1f(u.uDecale, borne(elan * 0.0035 * (1 - morphe), -0.02, 0.02));
      tuiles.forEach((t) => (t.leve = vers(t.leve, t === survolee ? 1 : 0, 9)));
      // Sans tampon de profondeur : on dessine du plus loin au plus proche
      const apparait = borne(secondes / 0.5);
      tuiles
        .filter((t) => textures.get(t.lien) && alpha(t) > 0.01)
        .map((t) => [t, projeter(poser(t, 0, 0))[2] - t.leve * (1 - morphe) * 9])
        .sort((a, b) => b[1] - a[1])
        .forEach(([t]) => {
          gl.bindTexture(gl.TEXTURE_2D, textures.get(t.lien));
          gl.uniform2f(u.uCentre, t.col.x, t.y);
          gl.uniform1f(u.uLeve, t.leve);
          gl.uniform1f(u.uCourbe, t.col.courbe);
          gl.uniform1f(u.uPlat, 1 - t.col.enroule);
          gl.uniform1f(u.uAlpha, alpha(t) * apparait * (t === ouverte ? 1 : 1 - cadrage * 0.8));
          gl.drawArrays(gl.TRIANGLES, 0, points.length / 2);
        });

      canvas.style.cursor = tire ? 'grabbing' : survolee ? 'pointer' : 'grab';
      // Pas d'étiquette pendant que le mur s'enroule, ni sur le projet déjà nommé à gauche
      const nommer = survolee && (morphe < 0.1 || (morphe > 0.9 && survolee.projet !== actif));
      etiquette.classList.toggle('on', !!nommer);
      if (survolee) {
        etiquette.textContent = survolee.lien.dataset.nom;
        etiquette.style.transform = `translate(${souris.px + 18}px, ${souris.py + 20}px)`;
      }
    }

    const couleurs = couvertures.map((a) => (/^#/.test(a.dataset.teinte) ? hexa(a.dataset.teinte) : nuit));
    function choisir(i) {
      if (i === actif) return;
      actif = i;
      [...fiches.children].forEach((f, n) => {
        f.inert = n !== i;
        if (n === i && n === choisi) {
          f.querySelector('a').focus({ preventScroll: true });
          choisi = -1;
        }
        f.classList.toggle('on', n === i);
        f.classList.toggle('passe', n < i);
      });
      noms.querySelectorAll('button').forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    }

    function boucle(t) {
      if (!visible) return;
      const dt = Math.min(0.05, (t - avant) / 1000 || 0.016);
      avant = t;
      dessiner(dt);
      requestAnimationFrame(boucle);
    }

    /* ---------- Ouvrir un projet ----------
       La capture se met de face, puis une vraie <img> prend sa place :
       la page suivante la reprend et l'agrandit (voir « passage » dans style.css). */
    function ouvrir(t, e) {
      const cliquer = () => t.lien.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }));
      if (!window.pagesFluides || e.ctrlKey || e.metaKey || e.shiftKey || morphe < 0.9) return cliquer();
      if (ouverte) return;
      ouverte = t;
      setTimeout(() => {
        const c = coins(t);
        const img = new Image();
        img.src = t.lien.querySelector('img').src;
        img.className = 'capture';
        img.alt = '';
        img.style.cssText = `left:${c[3][0]}px;top:${c[3][1]}px;width:${c[1][0] - c[3][0]}px;height:${c[1][1] - c[3][1]}px`;
        document.body.append(img);
        img.decode().catch(() => {}).then(() => {
          t.sortie = true;
          dessiner(0);
          cliquer();
        });
      }, 380);
    }
    // Retour arrière : le navigateur peut ressortir la page telle qu'on l'a laissée
    addEventListener('pageshow', () => {
      if (!ouverte) return;
      ouverte.sortie = false;
      ouverte = null;
      document.querySelectorAll('.capture').forEach((i) => i.remove());
    });

    /* ---------- Souris et doigt ---------- */
    const placer = (e) => {
      const r = canvas.getBoundingClientRect();
      souris.px = e.clientX - r.left;
      souris.py = e.clientY - r.top;
    };
    voyage.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      souris.x = (e.clientX / innerWidth) * 2 - 1;
      souris.y = 1 - (e.clientY / innerHeight) * 2;
      souris.dedans = e.target === canvas;
      placer(e);
    });
    voyage.addEventListener('pointerleave', () => (souris.dedans = false));

    let bouge = 0;
    canvas.addEventListener('pointerdown', (e) => {
      bouge = 0;
      if (e.button || e.pointerType !== 'mouse') return;
      placer(e);
      elan = 0;
      tire = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!tire) return;
      bouge += Math.abs(tire.y - e.clientY) + Math.abs(tire.x - e.clientX);
      const pixels = tire.y - e.clientY;
      if (morphe > 0.5) {
        scrollBy({ top: pixels * 1.6, behavior: 'instant' }); // tirer la roue, c'est défiler
      } else {
        const unites = (pixels + (e.clientX - tire.x) * 0.4) / (ecranH * 0.205);
        const duree = Math.max(8, e.timeStamp - tire.t) / 1000;
        colonnes.forEach((col) => (col.y += unites));
        elan = elan * 0.6 + borne(unites / duree, -9, 9) * 0.4;
      }
      tire = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    });
    const lacher = () => (tire = null);
    canvas.addEventListener('pointerup', lacher);
    canvas.addEventListener('pointercancel', lacher);
    canvas.addEventListener('click', (e) => {
      if (bouge > 8) return; // c'était un glissement, pas un clic
      placer(e);
      const t = sousLaSouris();
      if (!t) return;
      // Dans la roue, une capture qui n'est pas devant passe d'abord devant
      if (morphe > 0.9 && t.projet >= 0 && t.projet !== actif) scrollTo({ top: hautRoue + t.projet * pasRoue, behavior: 'smooth' });
      else ouvrir(t, e);
    });

    // Faire défiler la page donne aussi de l'élan au mur
    let ancien = scrollY;
    addEventListener('scroll', () => {
      elan = borne(elan + (scrollY - ancien) * 0.006 * (1 - morphe * 0.6), -7, 7);
      ancien = scrollY;
    }, { passive: true });

    /* ---------- Départ ---------- */
    dimensionner();
    choisir(0);
    gl.clearColor(...nuit, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const aCharger = [...new Set([...couvertures, ...autres])];
    Promise.all(aCharger.map((a) => texture(a).then((t) => textures.set(a, t)).catch(() => {}))).then(() => {
      new ResizeObserver(dimensionner).observe(canvas);
      document.fonts?.ready.then(dimensionner);
      // Si on arrive déjà plus bas dans la page, pas d'ouverture
      depart = performance.now() - (scrollY > 60 ? 5000 : 0);
      new IntersectionObserver(([entree]) => {
        const etait = visible;
        visible = entree.isIntersecting;
        if (visible && !etait) requestAnimationFrame(boucle);
      }).observe(voyage);
      requestAnimationFrame(boucle);
      // La vue 3D du site (capot.js) a besoin d'une image du canvas
      window.photoDuMur = () => {
        dessiner(0);
        return canvas.toDataURL('image/webp', 0.8);
      };
    });
    canvas.addEventListener('webglcontextlost', () => {
      visible = false;
      voyage.classList.remove('gl');
      document.querySelector('.autres')?.removeAttribute('hidden');
      [cadre, etiquette, fixe].forEach((e) => e.remove());
    });
  }

  window.projetsPrets.then((projets) => projets.length && demarrer(projets));
})();
