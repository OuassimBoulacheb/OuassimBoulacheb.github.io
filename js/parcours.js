/* =========================================================
   Page À propos : le parcours sur un terrain de foot
   Le ballon passe d'une étape à l'autre quand on descend, et finit au but : le stage.
   Le tracé est calculé d'après la place des étapes, donc il suit aussi sur mobile.
   Sans JavaScript, ou avec moins d'animations, les étapes restent toutes lisibles.
   ========================================================= */

(function () {
  const section = document.querySelector('.parcours');
  const liste = section?.querySelector('ol');
  if (!liste) return;
  const anglais = document.documentElement.lang.startsWith('en');
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // La liste va du plus récent au plus ancien, le ballon va dans l'autre sens
  const etapes = [...liste.children].reverse();

  const but = document.createElement('div');
  but.className = 'but';
  but.setAttribute('aria-hidden', 'true');
  but.innerHTML = `<i></i><b>${anglais ? 'Goal: internship<br>April 2027' : 'Objectif : stage<br>avril 2027'}</b>`;
  const jeu = document.createElement('div');
  jeu.className = 'jeu';
  jeu.setAttribute('aria-hidden', 'true');
  jeu.innerHTML = '<svg><path class="prevu"/><path class="fait"/></svg><img src="/assets/img/ballon.svg" alt="" width="44" height="44">';
  section.classList.add('terrain-vert');
  liste.after(but);
  section.append(jeu);
  const [prevu, fait] = jeu.querySelectorAll('path');
  const balle = jeu.querySelector('img');

  let longueur = 0;
  let seuils = [];
  let position = calme ? 1 : 0;
  let tourne = false;

  function tracer() {
    const zone = section.getBoundingClientRect();
    const mobile = innerWidth <= 900;
    const place = (e) => ({ x: e.offsetLeft, y: e.offsetTop, l: e.offsetWidth, h: e.offsetHeight });
    // (les étapes sont placées par rapport à la liste, la liste par rapport à la section)
    const c = etapes.map(place).map((e) => ({ ...e, x: e.x + liste.offsetLeft, y: e.y + liste.offsetTop }));
    const b = place(but);
    const m = liste.offsetLeft;
    // Un point de passage par étape, puis le fond du but
    const points = mobile
      ? [{ x: m + 14, y: c[0].y - 50 }, ...c.map((e) => ({ x: m + 14, y: e.y + 40 })), { x: m + 14, y: c.at(-1).y + c.at(-1).h + 6 }, { x: b.x + b.l / 2, y: b.y + b.h * 0.45 }]
      : [{ x: -40, y: c[0].y + c[0].h * 0.7 }, ...c.map((e) => ({ x: e.x + 46, y: e.y - 34 })), { x: b.x + b.l * 0.55, y: b.y + b.h * 0.42 }];
    // Chaque passe est une courbe : en cloche sur ordi, légèrement enroulée sur mobile
    const morceaux = points.slice(1).map((p, i) => {
      const a = points[i];
      return mobile
        ? `C${a.x - 22} ${a.y + (p.y - a.y) * 0.35} ${p.x - 22} ${a.y + (p.y - a.y) * 0.7} ${p.x} ${p.y}`
        : `C${a.x + (p.x - a.x) * 0.3} ${Math.min(a.y, p.y) - 70} ${a.x + (p.x - a.x) * 0.7} ${Math.min(a.y, p.y) - 80} ${p.x} ${p.y}`;
    });
    const debut = `M${points[0].x} ${points[0].y}`;
    // Où se trouve chaque étape sur le tracé, de 0 à 1
    const longueurs = morceaux.map((_, i) => {
      prevu.setAttribute('d', debut + morceaux.slice(0, i + 1).join(''));
      return prevu.getTotalLength();
    });
    longueur = longueurs.at(-1);
    seuils = longueurs.slice(0, etapes.length).map((l) => l / longueur);
    fait.setAttribute('d', prevu.getAttribute('d'));
    fait.style.strokeDasharray = longueur;
    jeu.style.height = zone.height + 'px';
    dessiner();
    relancer();
  }

  function dessiner() {
    const p = prevu.getPointAtLength(position * longueur);
    balle.style.transform = `translate(${p.x - 22}px, ${p.y - 22}px) rotate(${(position * longueur) / 22 / 2}rad)`;
    fait.style.strokeDashoffset = longueur * (1 - position);
    etapes.forEach((e, i) => e.classList.toggle('jouee', position >= seuils[i] - 0.015));
    but.classList.toggle('marque', position > 0.985);
  }

  const cible = () => {
    const r = section.getBoundingClientRect();
    return Math.max(0, Math.min(1, (innerHeight * 0.72 - r.top) / (r.height * 0.86)));
  };
  function avancer() {
    const ecart = cible() - position;
    position += ecart * 0.11;
    if (Math.abs(ecart) < 0.0008) position = cible();
    dessiner();
    if (position !== cible()) requestAnimationFrame(avancer);
    else tourne = false;
  }
  const relancer = () => {
    if (tourne || calme || !longueur) return;
    tourne = true;
    requestAnimationFrame(avancer);
  };

  new ResizeObserver(tracer).observe(liste);
  addEventListener('scroll', relancer, { passive: true });
})();
