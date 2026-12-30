/* =========================================================
   Page Compétences : le réseau
   Chaque compétence est reliée aux projets où elle a servi.
   Les liens sont lus dans la liste de la page (.savoir) : pour modifier
   le réseau, on modifie la liste, il n'y a rien à changer ici.
   Le réseau est décoratif pour un lecteur d'écran (aria-hidden) :
   la liste en dessous donne les mêmes informations.
   ========================================================= */

(function () {
  const zone = document.getElementById('reseau');
  if (!zone || !window.projetsPrets) return;
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

  window.projetsPrets.then((projets) => {
    if (!projets.length) return void (zone.hidden = true); // rien à relier : on rend la place

    /* ---------- Points et liens ---------- */
    const points = [];
    const liens = [];
    const parProjet = new Map();
    document.querySelectorAll('.savoir li').forEach((li) => {
      const cibles = [...li.querySelectorAll('.ou a')];
      if (!cibles.length) return;
      const competence = { el: document.createElement('button'), fort: !!li.querySelector('.fort') };
      competence.el.type = 'button';
      competence.el.className = 'pt competence' + (competence.fort ? ' fort' : '');
      competence.el.textContent = li.querySelector('strong').textContent;
      points.push(competence);
      cibles.forEach((a) => {
        if (!parProjet.has(a.dataset.projet)) {
          const p = { el: document.createElement('a'), projet: true };
          p.el.className = 'pt projet';
          p.el.href = a.href;
          p.el.draggable = false;
          p.el.dataset.teinte = a.dataset.teinte;
          p.el.style.setProperty('--t', a.dataset.teinte);
          const img = a.querySelector('img')?.cloneNode();
          if (img) {
            img.loading = 'eager';
            img.draggable = false;
            p.el.append(img);
          }
          p.el.append(Object.assign(document.createElement('span'), { textContent: a.textContent }));
          parProjet.set(a.dataset.projet, p);
          points.push(p);
        }
        liens.push({ a: competence, b: parProjet.get(a.dataset.projet) });
      });
    });
    if (points.length < 4) return void (zone.hidden = true);

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    liens.forEach((l) => {
      l.el = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      svg.append(l.el);
    });
    zone.append(svg, ...points.map((p) => p.el));
    zone.classList.add('pret');
    points.forEach((p) => (p.el.tabIndex = -1));

    /* ---------- Physique ----------
       Trois forces : les points se repoussent, les liens tirent comme des ressorts,
       et tout est ramené doucement vers le centre. */
    let L = 0;
    let H = 0;
    let chaleur = 1; // baisse à chaque image : quand elle est presque nulle, on s'arrête
    let boucle = 0;
    let tenu = null;

    function mesurer() {
      L = zone.clientWidth;
      H = zone.clientHeight;
      points.forEach((p) => {
        p.l = p.el.offsetWidth;
        p.h = p.el.offsetHeight;
      });
    }
    const borner = (p) => {
      p.x = Math.max(p.l / 2, Math.min(L - p.l / 2, p.x));
      p.y = Math.max(p.h / 2, Math.min(H - p.h / 2, p.y));
    };
    // Deux étiquettes ne doivent pas se chevaucher : on les écarte par le côté le plus court.
    // Plusieurs passages, car en écarter deux peut en pousser une troisième.
    function separer() {
      for (let tour = 0; tour < 10; tour++) {
        let propre = true;
        for (let i = 0; i < points.length; i++) {
          for (let j = i + 1; j < points.length; j++) {
            const [a, b] = [points[i], points[j]];
            const dx = b.x - a.x || 0.1;
            const dy = b.y - a.y || 0.1;
            const cx = (a.l + b.l) / 2 + 10 - Math.abs(dx);
            const cy = (a.h + b.h) / 2 + 8 - Math.abs(dy);
            if (cx <= 0 || cy <= 0) continue;
            propre = false;
            const axe = cx < cy ? 'x' : 'y';
            const pas = axe === 'x' ? (Math.sign(dx) * cx) / 2 : (Math.sign(dy) * cy) / 2;
            if (a !== tenu) a[axe] -= pas * 0.6;
            if (b !== tenu) b[axe] += pas * 0.6;
            borner(a);
            borner(b);
          }
        }
        if (propre) return;
      }
    }
    function avancer() {
      const longueur = Math.min(L, H * 1.7) * 0.15;
      points.forEach((p) => {
        p.vx += (L / 2 - p.x) * 0.0032 * chaleur * (H / L);
        p.vy += (H / 2 - p.y) * 0.0045 * chaleur;
      });
      for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
          const [a, b] = [points[i], points[j]];
          const dx = b.x - a.x || 0.1;
          const dy = b.y - a.y || 0.1;
          const d2 = Math.max(dx * dx + dy * dy, 400);
          const f = (L * H * 0.02 * chaleur) / d2;
          const d = Math.sqrt(d2);
          a.vx -= (dx / d) * f * 1.4;
          b.vx += (dx / d) * f * 1.4;
          a.vy -= (dy / d) * f;
          b.vy += (dy / d) * f;
        }
      }
      liens.forEach(({ a, b }) => {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const f = (d - longueur) * 0.02 * chaleur;
        a.vx += (dx / d) * f;
        a.vy += (dy / d) * f;
        b.vx -= (dx / d) * f;
        b.vy -= (dy / d) * f;
      });
      points.forEach((p) => {
        if (p === tenu) {
          p.vx = p.vy = 0;
          return;
        }
        p.vx *= 0.82;
        p.vy *= 0.82;
        p.x += p.vx;
        p.y += p.vy;
        borner(p);
      });
      separer();
      chaleur *= 0.985;
    }
    function peindre() {
      points.forEach((p) => (p.el.style.transform = `translate(${(p.x - p.l / 2).toFixed(1)}px, ${(p.y - p.h / 2).toFixed(1)}px)`));
      liens.forEach(({ a, b, el }) => {
        el.setAttribute('x1', a.x);
        el.setAttribute('y1', a.y);
        el.setAttribute('x2', b.x);
        el.setAttribute('y2', b.y);
      });
    }
    function tourner() {
      avancer();
      peindre();
      boucle = chaleur > 0.03 || tenu ? requestAnimationFrame(tourner) : 0;
    }
    function relancer(force) {
      chaleur = Math.max(chaleur, force);
      if (calme) {
        for (let i = 0; i < 400; i++) avancer();
        peindre();
      } else if (!boucle) boucle = requestAnimationFrame(tourner);
    }

    mesurer();
    // Départ : les projets au centre, les compétences en cercle autour
    points.forEach((p, i) => {
      const angle = (i / points.length) * Math.PI * 2;
      const rayon = p.projet ? 0.12 : 0.34;
      Object.assign(p, { x: L / 2 + Math.cos(angle) * L * rayon, y: H / 2 + Math.sin(angle) * H * rayon, vx: 0, vy: 0 });
    });
    document.fonts.ready.then(() => {
      mesurer();
      relancer(1);
    });
    let largeur = L;
    new ResizeObserver(() => {
      if (zone.clientWidth === largeur) return;
      largeur = zone.clientWidth;
      const [l, h] = [L, H];
      mesurer();
      points.forEach((p) => {
        p.x *= L / (l || 1);
        p.y *= H / (h || 1);
      });
      relancer(0.6);
    }).observe(zone);

    /* ---------- Survol : on allume les voisins ---------- */
    const allumer = (p) => {
      zone.classList.toggle('choix', !!p);
      const voisins = new Set([p]);
      liens.forEach((l) => {
        const oui = l.a === p || l.b === p;
        l.el.classList.toggle('on', oui);
        if (oui) voisins.add(l.a).add(l.b);
      });
      points.forEach((q) => q.el.classList.toggle('on', voisins.has(q)));
    };

    points.forEach((p) => {
      p.el.addEventListener('pointerenter', () => !tenu && allumer(p));
      p.el.addEventListener('pointerleave', () => !tenu && allumer(null));
      let bouge = 0;
      let depart;
      p.el.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        tenu = p;
        bouge = 0;
        depart = { x: e.clientX - p.x, y: e.clientY - p.y, ox: e.clientX, oy: e.clientY };
        p.el.setPointerCapture(e.pointerId);
        allumer(p);
      });
      p.el.addEventListener('pointermove', (e) => {
        if (tenu !== p) return;
        bouge = Math.max(bouge, Math.hypot(e.clientX - depart.ox, e.clientY - depart.oy));
        if (bouge < 5) return;
        p.x = Math.max(p.l / 2, Math.min(L - p.l / 2, e.clientX - depart.x));
        p.y = Math.max(p.h / 2, Math.min(H - p.h / 2, e.clientY - depart.y));
        relancer(0.35);
      });
      const lacher = (e) => {
        if (tenu !== p) return;
        tenu = null;
        if (e.pointerType === 'mouse' && !p.el.matches(':hover')) allumer(null);
      };
      p.el.addEventListener('pointerup', lacher);
      p.el.addEventListener('pointercancel', lacher);
      // Un déplacement ne doit pas ouvrir le projet
      p.el.addEventListener('click', (e) => bouge >= 5 && e.preventDefault());
    });
  });
})();
