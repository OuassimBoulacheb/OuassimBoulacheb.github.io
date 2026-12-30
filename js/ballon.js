/* =========================================================
   Pages À propos et 404 : un ballon de foot dans le titre
   Il arrive tout seul en rebondissant sous le titre. On peut ensuite
   l'attraper et le lancer dans les lettres, ou cliquer dessus pour tirer.
   Les lettres touchées tombent, roulent, puis reviennent à leur place.
   La physique est faite à la main : gravité, rebonds, frottement.
   effets.js a déjà découpé le titre en lettres (.l).
   ========================================================= */

(function () {
  const terrain = document.querySelector('.terrain');
  if (!terrain || !window.titresPrets) return; // titresPrets n'existe pas si l'utilisateur préfère moins d'animations
  const aide = document.documentElement.lang.startsWith('en') ? 'Grab the ball and throw it at the letters.' : 'Attrapez le ballon et lancez-le dans les lettres.';
  let lettres = [];

  const ballon = document.createElement('div');
  ballon.className = 'ballon';
  ballon.setAttribute('aria-hidden', 'true');
  ballon.innerHTML = '<img src="/assets/img/ballon.svg" alt="" draggable="false">';

  const GRAVITE = 2300; // pixels par seconde, par seconde
  const b = { x: 0, y: 0, vx: 0, vy: 0, r: 40, angle: 0 };
  let corps = [];
  let largeur = 0;
  let sol = 0;
  let avant = 0;
  let tourne = false;
  let visible = true;
  let tenu = null;
  let consigne = null; // la phrase d'aide
  let attrape = false; // déjà joué : la phrase ne sert plus
  let entree = true; // le ballon n'est pas encore dans le terrain

  // La place de chaque lettre, au repos
  function mesurer() {
    const zone = terrain.getBoundingClientRect();
    largeur = zone.width;
    sol = zone.height;
    b.r = Math.max(24, Math.min(46, zone.width * 0.032));
    ballon.style.width = ballon.style.height = b.r * 2 + 'px';
    corps = lettres.map((el, i) => {
      el.style.transform = '';
      const r = el.getBoundingClientRect();
      // Une lettre est plus petite que sa boîte : on garde le milieu
      return { ...corps[i], el, w: r.width * 0.86, h: r.height * 0.62, x0: r.left - zone.left + r.width / 2, y0: r.top - zone.top + r.height * 0.53, dx: 0, dy: 0, a: 0, vx: 0, vy: 0, va: 0, libre: 0 };
    });
  }

  function toucher(l) {
    // Le point de la lettre le plus proche du centre du ballon
    const [cx, cy] = [l.x0 + l.dx, l.y0 + l.dy];
    const px = Math.max(cx - l.w / 2, Math.min(b.x, cx + l.w / 2));
    const py = Math.max(cy - l.h / 2, Math.min(b.y, cy + l.h / 2));
    let [nx, ny] = [b.x - px, b.y - py];
    const d = Math.hypot(nx, ny);
    if (d >= b.r) return;
    if (d < 0.01) [nx, ny] = [b.x - cx || 1, b.y - cy];
    const n = Math.hypot(nx, ny);
    nx /= n;
    ny /= n;
    b.x += nx * (b.r - d);
    b.y += ny * (b.r - d);
    const choc = (b.vx - l.vx) * nx + (b.vy - l.vy) * ny;
    if (choc >= -30) return; // ils s'éloignent, ou se frôlent
    // La lettre est plus légère que le ballon : elle part plus vite qu'il ne ralentit
    b.vx -= choc * 0.75 * nx;
    b.vy -= choc * 0.75 * ny;
    l.vx += choc * 1.05 * nx;
    l.vy += choc * 1.05 * ny - 160;
    l.va += (nx * (py - cy) - ny * (px - cx)) * choc * 0.09 + (Math.random() - 0.5) * 260;
    l.libre = 2.6;
  }

  function avancer(dt) {
    if (tenu) {
      // Tenu à la souris, le ballon la suit et retient sa vitesse
      b.vx = (tenu.x - b.x) / Math.max(dt, 0.012) * 0.35;
      b.vy = (tenu.y - b.y) / Math.max(dt, 0.012) * 0.35;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    } else {
      b.vy += GRAVITE * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    if (b.y > sol - b.r) {
      b.y = sol - b.r;
      b.vy = b.vy > 90 ? -b.vy * 0.66 : 0;
      b.vx *= Math.exp(-0.9 * dt) * (b.vy ? 0.985 : 1);
    }
    if (b.y < b.r && b.vy < 0 && !entree) {
      b.y = b.r;
      b.vy *= -0.6;
    }
    if (b.x < largeur - b.r) entree = false;
    if (b.x < b.r || (b.x > largeur - b.r && !entree)) {
      b.x = b.x < b.r ? b.r : largeur - b.r;
      b.vx *= -0.7;
    }
    b.angle += ((b.vx * dt) / b.r) * 57.3;

    corps.forEach((l) => {
      toucher(l);
      if (l.libre > 0) {
        l.libre -= dt;
        l.vy += GRAVITE * dt;
        l.dx += l.vx * dt;
        l.dy += l.vy * dt;
        l.a += l.va * dt;
        const bas = sol - l.h / 2 - l.y0;
        if (l.dy > bas) {
          l.dy = bas;
          l.vy *= -0.45;
          l.vx *= 0.7;
          l.va *= 0.6;
        }
        const x = l.x0 + l.dx;
        if (x < l.w / 2 || x > largeur - l.w / 2) {
          l.dx = (x < l.w / 2 ? l.w / 2 : largeur - l.w / 2) - l.x0;
          l.vx *= -0.6;
        }
        if (l.libre <= 0) l.a = ((l.a + 180) % 360 + 360) % 360 - 180; // elle reviendra par le chemin le plus court
      } else if (l.dx || l.dy || l.a) {
        // Un ressort la ramène à sa place
        const k = 70;
        const frein = 15;
        l.vx += (-k * l.dx - frein * l.vx) * dt;
        l.vy += (-k * l.dy - frein * l.vy) * dt;
        l.va += (-k * l.a - frein * l.va) * dt;
        l.dx += l.vx * dt;
        l.dy += l.vy * dt;
        l.a += l.va * dt;
        if (Math.abs(l.dx) + Math.abs(l.dy) + Math.abs(l.a) < 0.4 && Math.abs(l.vx) + Math.abs(l.vy) < 6) l.dx = l.dy = l.a = l.vx = l.vy = l.va = 0;
      }
    });
  }

  function boucle(t) {
    const dt = Math.min(0.034, (t - avant) / 1000 || 0.016);
    avant = t;
    for (let i = 0; i < 4; i++) avancer(dt / 4); // quatre petits pas : le ballon ne traverse pas les lettres
    ballon.style.transform = `translate(${b.x - b.r}px, ${b.y - b.r}px) rotate(${b.angle}deg)`;
    corps.forEach((l) => (l.el.style.transform = l.dx || l.dy || l.a ? `translate(${l.dx}px, ${l.dy}px) rotate(${l.a}deg)` : ''));
    // La consigne attend que les lettres soient revenues, pour ne pas être cachée dessous
    const rangees = corps.every((l) => l.libre <= 0 && !l.dx && !l.dy && !l.a);
    if (consigne) consigne.classList.toggle('on', rangees && !attrape);
    const repos = !tenu && Math.abs(b.vx) < 4 && !b.vy && b.y >= sol - b.r - 1 && rangees;
    if (visible && !repos) requestAnimationFrame(boucle);
    else tourne = false;
  }
  function relancer() {
    if (tourne || !visible) return;
    tourne = true;
    avant = performance.now();
    requestAnimationFrame(boucle);
  }

  /* ---------- Attraper et tirer ---------- */
  const place = (e) => {
    const zone = terrain.getBoundingClientRect();
    return { x: e.clientX - zone.left, y: e.clientY - zone.top };
  };
  let bouge = 0;
  ballon.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    attrape = true;
    tenu = place(e);
    bouge = 0;
    ballon.setPointerCapture(e.pointerId);
    ballon.classList.add('tenu');
    relancer();
  });
  ballon.addEventListener('pointermove', (e) => {
    if (!tenu) return;
    const p = place(e);
    bouge += Math.hypot(p.x - tenu.x, p.y - tenu.y);
    tenu = p;
  });
  const lacher = () => {
    if (!tenu) return;
    tenu = null;
    ballon.classList.remove('tenu');
    if (bouge < 8) tirer();
    b.vx = Math.max(-2600, Math.min(2600, b.vx));
    b.vy = Math.max(-2600, Math.min(2600, b.vy));
  };
  ballon.addEventListener('pointerup', lacher);
  ballon.addEventListener('pointercancel', lacher);

  // Un tir en cloche vers une lettre au hasard
  function tirer() {
    const l = corps[Math.floor(Math.random() * corps.length)];
    const duree = 0.34;
    b.vx = (l.x0 - b.x) / duree;
    b.vy = (l.y0 - b.y) / duree - (GRAVITE * duree) / 2;
  }

  /* ---------- Coup d'envoi ---------- */
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && corps.length) relancer();
  }).observe(terrain);
  let largeurVue = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === largeurVue) return; // sur mobile, la barre d'adresse change seulement la hauteur
    largeurVue = innerWidth;
    mesurer();
    b.x = Math.min(b.x, largeur - b.r);
    relancer();
  });
  window.titresPrets.then(() => {
    lettres = [...terrain.querySelectorAll('h1 .l')];
    terrain.append(ballon);
    setTimeout(() => {
      mesurer();
      // Il entre par la droite, au ras du sol : le titre reste lisible tant qu'on n'a pas joué
      b.x = largeur + b.r * 2;
      b.y = sol - b.r * 3;
      b.vx = -largeur * 0.62;
      b.vy = -260;
      ballon.classList.add('pret');
      relancer();
      const p = document.createElement('p');
      p.className = 'aide';
      p.setAttribute('aria-hidden', 'true');
      p.textContent = aide;
      terrain.append(p);
      consigne = p;
    }, 1350); // le temps que les lettres se posent
  });
})();
