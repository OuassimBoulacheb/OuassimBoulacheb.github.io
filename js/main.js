/* =========================================================
   Script commun à toutes les pages
   1. Thème clair / sombre   2. Menu mobile et en-tête
   3. Réglages du site (CV, liens)   4. Formulaire de contact
   5. Grille de points de l'accueil   6. Animations (GSAP)
   ========================================================= */

(function () {
  const root = document.documentElement;
  const lang = root.lang.startsWith('en') ? 'en' : 'fr';
  const reduit = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. Thème ---------- */
  const boutonTheme = document.querySelector('.theme-toggle');
  function majBoutonTheme() {
    if (!boutonTheme) return;
    const clair = root.dataset.theme === 'light';
    boutonTheme.setAttribute('aria-pressed', String(clair));
  }
  majBoutonTheme();
  boutonTheme?.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    try {
      localStorage.setItem('theme', root.dataset.theme);
    } catch (e) {}
    majBoutonTheme();
    window.dispatchEvent(new Event('themechange'));
  });

  /* ---------- 2. Menu mobile et en-tête ---------- */
  const header = document.querySelector('.site-header');
  const menuBtn = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.site-nav');

  function fermerMenu() {
    nav?.classList.remove('is-open');
    menuBtn?.setAttribute('aria-expanded', 'false');
  }
  menuBtn?.addEventListener('click', () => {
    const ouvert = nav.classList.toggle('is-open');
    menuBtn.setAttribute('aria-expanded', String(ouvert));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fermerMenu();
  });
  nav?.addEventListener('click', (e) => {
    if (e.target.closest('a')) fermerMenu();
  });

  // Fond de l'en-tête dès qu'on a quitté le haut de page (sans écouteur scroll)
  const sentinelle = document.createElement('div');
  sentinelle.style.cssText = 'position:absolute;top:0;height:40px;width:1px;pointer-events:none';
  document.body.prepend(sentinelle);
  new IntersectionObserver(([e]) => header?.classList.toggle('is-scrolled', !e.isIntersecting)).observe(sentinelle);

  /* ---------- 3. Réglages du site (data/site.json) ---------- */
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

  /* ---------- 4. Formulaire de contact ---------- */
  const form = document.getElementById('contact-form');
  if (form) {
    const M = {
      fr: {
        name: 'Indiquez votre nom.',
        email: 'Indiquez une adresse e-mail valide.',
        message: 'Votre message doit faire au moins 10 caractères.',
        sending: 'Envoi en cours…',
        ok: 'Merci ! Votre message est bien parti, je vous réponds rapidement.',
        fail: "Le message n'a pas pu partir. Écrivez-moi directement à ",
        mailto: 'Votre logiciel de messagerie va s’ouvrir avec votre message.',
        subject: 'Message depuis le portfolio',
      },
      en: {
        name: 'Please enter your name.',
        email: 'Please enter a valid email address.',
        message: 'Your message must be at least 10 characters long.',
        sending: 'Sending…',
        ok: 'Thank you! Your message has been sent, I will get back to you soon.',
        fail: 'The message could not be sent. Please email me directly at ',
        mailto: 'Your email app is about to open with your message.',
        subject: 'Message from the portfolio',
      },
    }[lang];

    const statut = form.querySelector('.form-status');
    const champs = {
      name: (v) => v.trim().length > 0,
      email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
      message: (v) => v.trim().length >= 10,
    };

    function verifier(nom) {
      const champ = form.elements[nom];
      const ok = champs[nom](champ.value);
      const erreur = document.getElementById('error-' + nom);
      champ.setAttribute('aria-invalid', String(!ok));
      erreur.textContent = ok ? '' : M[nom];
      return ok;
    }
    Object.keys(champs).forEach((nom) => {
      form.elements[nom].addEventListener('blur', () => form.elements[nom].value && verifier(nom));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const resultats = Object.keys(champs).map(verifier);
      if (resultats.includes(false)) {
        form.querySelector('[aria-invalid="true"]').focus();
        return;
      }
      if (form.elements.botcheck.checked) return; // robot

      const site = window.reglagesSite || {};
      const email = site.email || 'boulachebouassim@gmail.com';
      const donnees = {
        name: form.elements.name.value.trim(),
        email: form.elements.email.value.trim(),
        message: form.elements.message.value.trim(),
      };

      // Sans clé Web3Forms : on ouvre la messagerie du visiteur
      if (!site.web3formsKey) {
        const corps = donnees.message + '\n\n' + donnees.name + ' (' + donnees.email + ')';
        location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(M.subject) + '&body=' + encodeURIComponent(corps);
        statut.className = 'form-status ok';
        statut.textContent = M.mailto;
        return;
      }

      const bouton = form.querySelector('[type="submit"]');
      bouton.disabled = true;
      statut.className = 'form-status';
      statut.textContent = M.sending;
      try {
        const rep = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ access_key: site.web3formsKey, subject: M.subject, from_name: donnees.name, ...donnees }),
        });
        const json = await rep.json();
        if (!json.success) throw new Error(json.message);
        statut.className = 'form-status ok';
        statut.textContent = M.ok;
        form.reset();
      } catch (err) {
        statut.className = 'form-status error';
        statut.textContent = M.fail + email + '.';
      } finally {
        bouton.disabled = false;
      }
    });
  }

  /* ---------- 5. Grille de points de l'accueil ----------
     Les points grossissent et s'écartent autour du curseur.
     Rien ne bouge tout seul : on ne redessine que quand la souris bouge. */
  const canvas = document.querySelector('.hero-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const ESPACE = 28;
    const RAYON = 170;
    let points = [];
    let couleurs = {};
    let souris = { x: -9999, y: -9999 };
    let force = 0; // 0 = calme, 1 = curseur actif
    let anim = null;
    let visible = true;
    let ondes = []; // { x, y, r, vie }

    function lireCouleurs() {
      const s = getComputedStyle(root);
      couleurs = { ligne: s.getPropertyValue('--line').trim(), accent: s.getPropertyValue('--accent').trim() };
    }

    function dimensionner() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      points = [];
      for (let y = ESPACE / 2; y < height; y += ESPACE) {
        for (let x = ESPACE / 2; x < width; x += ESPACE) points.push({ x, y });
      }
      dessiner();
    }

    function dessiner() {
      const { width, height } = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, width, height);
      for (const p of points) {
        const dx = p.x - souris.x;
        const dy = p.y - souris.y;
        const d = Math.hypot(dx, dy);
        let proche = d < RAYON ? (1 - d / RAYON) * force : 0;
        let decal = proche * 14;
        let x = p.x + (d ? (dx / d) * decal : 0);
        let y = p.y + (d ? (dy / d) * decal : 0);
        // Ondes de choc : un anneau qui s'élargit et repousse les points
        for (const o of ondes) {
          const ox = p.x - o.x;
          const oy = p.y - o.y;
          const od = Math.hypot(ox, oy);
          const front = Math.abs(od - o.r);
          if (front < 46 && od) {
            const k = (1 - front / 46) * o.vie;
            x += (ox / od) * k * 18;
            y += (oy / od) * k * 18;
            proche = Math.max(proche, k);
          }
        }
        ctx.globalAlpha = 0.55 + proche * 0.45;
        ctx.fillStyle = proche > 0.05 ? couleurs.accent : couleurs.ligne;
        ctx.beginPath();
        ctx.arc(x, y, 1.3 + proche * 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Boucle courte : elle s'arrête d'elle-même quand l'effet est retombé
    function boucle() {
      dessiner();
      force *= 0.94;
      ondes.forEach((o) => {
        o.r += 9;
        o.vie *= 0.965;
      });
      ondes = ondes.filter((o) => o.vie > 0.03);
      anim = (force > 0.01 || ondes.length) && visible ? requestAnimationFrame(boucle) : null;
    }

    lireCouleurs();
    dimensionner();
    new ResizeObserver(dimensionner).observe(canvas);
    window.addEventListener('themechange', () => {
      lireCouleurs();
      dessiner();
    });
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(canvas);

    // Clic ou tap dans le hero (hors liens) : une onde part du doigt
    if (!reduit.matches) {
      canvas.parentElement.addEventListener('pointerdown', (e) => {
        if (e.target.closest('a, button')) return;
        const r = canvas.getBoundingClientRect();
        ondes.push({ x: e.clientX - r.left, y: e.clientY - r.top, r: 0, vie: 1 });
        if (!anim) anim = requestAnimationFrame(boucle);
      });
    }

    if (!reduit.matches && matchMedia('(pointer: fine)').matches) {
      canvas.parentElement.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        canvas.parentElement.style.setProperty('--gx', e.clientX - r.left + 'px');
        canvas.parentElement.style.setProperty('--gy', e.clientY - r.top + 'px');
        souris = { x: e.clientX - r.left, y: e.clientY - r.top };
        force = 1;
        if (!anim) anim = requestAnimationFrame(boucle);
      });
    }
  }

  /* ---------- 6. Animations ---------- */
  // Échappe un texte avant de le remettre dans le HTML
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // Découpe un titre en lettres (le texte complet reste lisible via aria-label)
  function decouperLettres(el) {
    el.setAttribute('aria-label', el.textContent.trim().replace(/\s+/g, ' '));
    el.querySelectorAll('.line').forEach((ligne) => {
      const span = ligne.querySelector('.line-inner') || ligne;
      const texte = span.textContent;
      span.setAttribute('aria-hidden', 'true');
      span.innerHTML = [...texte].map((c) => (c === ' ' ? ' ' : '<span class="char">' + esc(c) + '</span>')).join('');
    });
  }
  function decouperMots(el) {
    el.innerHTML = el.textContent
      .trim()
      .split(/\s+/)
      .map((m) => '<span class="word">' + esc(m) + '</span>')
      .join(' ');
  }

  if (!window.gsap || !window.ScrollTrigger) return; // pas de GSAP : le site reste complet, sans animation
  gsap.registerPlugin(ScrollTrigger);

  // Défilement amorti (Lenis), synchronisé avec ScrollTrigger
  let lenis = null;
  if (window.Lenis && !reduit.matches) {
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    window.lenis = lenis;
  }

  const mm = gsap.matchMedia();

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    root.classList.add('anim-ready');
    return () => root.classList.remove('anim-ready');
  });

  // Intro de l'accueil : le nom monte lettre par lettre
  const titre = document.querySelector('.hero-title');
  if (titre) {
    decouperLettres(titre);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // L'intro attend la fin du préchargement (première visite)
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } });
      tl.from('.hero-title .char', { yPercent: 115, duration: 1.1, stagger: 0.035 })
        .from('.hero-badges > *, .hero-role, .hero-text, .hero .btn-row, .hero-extra', { opacity: 0, y: 24, duration: 0.8, stagger: 0.08 }, '-=0.7')
        .from('.scroll-hint', { opacity: 0, duration: 0.6 }, '-=0.3');
      (window.preloaderFini || Promise.resolve()).then(() => tl.play());

      // Les lettres du nom s'affinent et se soulèvent près du curseur (police variable 500 → 700)
      if (matchMedia('(pointer: fine)').matches) {
        const lettres = [...titre.querySelectorAll('.char')];
        const hero = titre.closest('.hero');
        const setters = lettres.map((c) => ({
          el: c,
          poids: gsap.quickTo(c, 'fontWeight', { duration: 0.4, ease: 'power2.out' }),
          y: gsap.quickTo(c, 'y', { duration: 0.4, ease: 'power2.out' }),
        }));
        const surMouvement = (e) => {
          if (tl.isActive()) return;
          setters.forEach((s) => {
            const r = s.el.getBoundingClientRect();
            const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
            const proche = Math.max(0, 1 - d / 260);
            s.poids(700 - proche * 200);
            s.y(-proche * r.height * 0.06);
          });
        };
        const surSortie = () => setters.forEach((s) => (s.poids(700), s.y(0)));
        hero.addEventListener('pointermove', surMouvement);
        hero.addEventListener('pointerleave', surSortie);
      }
      // Le nom s'éloigne doucement quand on descend
      gsap.to('.hero-inner', {
        yPercent: -12,
        opacity: 0.25,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
      });
    });
  }

  // Tout ce qui dépend des projets attend qu'ils soient affichés
  (window.projetsPrets || Promise.resolve()).then(() => {
    // 1) La section épinglée d'abord : elle rallonge la page (cf. web-anim)
    const showcase = document.querySelector('.showcase');
    const piste = document.getElementById('showcase-track');
    if (showcase && piste) {
      mm.add('(prefers-reduced-motion: no-preference) and (min-width: 900px)', () => {
        showcase.classList.add('is-pinned');
        const distance = () => piste.scrollWidth - innerWidth;
        const tween = gsap.to(piste, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: {
            trigger: showcase,
            start: 'top top',
            end: () => '+=' + distance(),
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });
        // Les cartes se penchent selon la vitesse du défilement, puis se redressent
        const cartes = piste.querySelectorAll('.showcase-card');
        const pencher = gsap.quickTo(cartes, 'skewX', { duration: 0.5, ease: 'power3.out' });
        let redresser;
        ScrollTrigger.create({
          trigger: showcase,
          start: 'top top',
          end: () => '+=' + distance(),
          onUpdate: (self) => {
            pencher(gsap.utils.clamp(-7, 7, self.getVelocity() / -250));
            redresser?.kill();
            redresser = gsap.delayedCall(0.12, () => pencher(0));
          },
        });
        // Compteur géant 01 → 04 : le chiffre bascule quand on change de projet
        const compteur = showcase.querySelector('.si-current span');
        const total = showcase.querySelector('.si-total');
        if (compteur && cartes.length) {
          const deux = (n) => String(n).padStart(2, '0');
          total.textContent = '/' + deux(cartes.length);
          let actuel = 1;
          ScrollTrigger.create({
            trigger: showcase,
            start: 'top top',
            end: () => '+=' + distance(),
            onUpdate: (self) => {
              const n = Math.min(cartes.length, Math.floor(self.progress * cartes.length) + 1);
              if (n === actuel) return;
              const sens = n > actuel ? 1 : -1;
              actuel = n;
              gsap
                .timeline()
                .to(compteur, { yPercent: -100 * sens, duration: 0.2, ease: 'power2.in' })
                .add(() => (compteur.textContent = deux(n)))
                .fromTo(compteur, { yPercent: 100 * sens }, { yPercent: 0, duration: 0.35, ease: 'power3.out' });
            },
          });
        }
        // Les images glissent un peu moins vite que leur carte : effet de profondeur
        piste.querySelectorAll('.project-media img').forEach((img) => {
          gsap.fromTo(
            img,
            { xPercent: -6, scale: 1.12 },
            {
              xPercent: 6,
              ease: 'none',
              scrollTrigger: { trigger: img.closest('.showcase-card'), containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
            }
          );
        });
        return () => showcase.classList.remove('is-pinned');
      });
    }

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // 2) Apparitions au scroll
      ScrollTrigger.batch('[data-reveal]', {
        start: 'top 88%',
        once: true,
        onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out', overwrite: true }),
      });

      // 3) Bandeau de compétences : avance avec le scroll, rien d'automatique
      const bandeau = document.querySelector('.marquee-track');
      if (bandeau) {
        gsap.fromTo(
          bandeau,
          { xPercent: 0 },
          { xPercent: -35, ease: 'none', scrollTrigger: { trigger: '.marquee', start: 'top bottom', end: 'bottom top', scrub: 0.5 } }
        );
      }

      // 4) Grand texte : les mots s'allument au fil de la lecture
      document.querySelectorAll('[data-words]').forEach((el) => {
        decouperMots(el);
        gsap.fromTo(
          el.querySelectorAll('.word'),
          { opacity: 0.18 },
          { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true } }
        );
      });

      // 5) Boutons principaux légèrement « aimantés » par la souris
      if (matchMedia('(pointer: fine)').matches) {
        document.querySelectorAll('.btn-primary').forEach((btn) => {
          const x = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' });
          const y = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' });
          btn.addEventListener('pointermove', (e) => {
            const r = btn.getBoundingClientRect();
            x((e.clientX - r.left - r.width / 2) * 0.25);
            y((e.clientY - r.top - r.height / 2) * 0.35);
          });
          btn.addEventListener('pointerleave', () => {
            x(0);
            y(0);
          });
        });
      }
    });

    // Polices et images chargées : on recalcule les positions
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    window.addEventListener('load', () => ScrollTrigger.refresh());
  });

  // Liens d'ancre internes avec Lenis
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !lenis || a.getAttribute('href') === '#') return;
    const cible = document.querySelector(a.getAttribute('href'));
    if (cible) {
      e.preventDefault();
      lenis.scrollTo(cible, { offset: -72 });
      if (a.classList.contains('skip-link')) cible.focus({ preventScroll: true });
    }
  });
})();
