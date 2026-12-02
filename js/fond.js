/* =========================================================
   Fond animé en WebGL : une fumée noire et rouge
   - calculée en direct par un shader (bruit fractal déformé)
   - se tord autour de la souris, s'éclaire quand elle va vite
   - avance avec le scroll, s'intensifie selon la section (data-fond)
   - pause : bouton [data-fond-toggle], onglet caché, ou mouvement réduit (une seule image)
   ========================================================= */

(function () {
  const canvas = document.querySelector('.fond');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) {
    canvas.remove(); // pas de WebGL : le fond uni du site suffit
    return;
  }

  const root = document.documentElement;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tactile = !matchMedia('(pointer: fine)').matches;

  /* ---------- Shaders ---------- */
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FRAG = `
    precision mediump float;
    uniform vec2 u_res;
    uniform float u_time, u_vel, u_scroll, u_int;
    uniform vec2 u_mouse;
    uniform vec3 u_bg, u_deep, u_red;

    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p){
      float v = 0.0, a = 0.5;
      mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
      for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
      return v;
    }

    void main(){
      vec2 uv = gl_FragCoord.xy / u_res;
      float ratio = u_res.x / u_res.y;
      vec2 p = vec2(uv.x * ratio, uv.y) * 2.2;
      vec2 m = vec2(u_mouse.x * ratio, u_mouse.y) * 2.2;
      p.y -= u_scroll * 3.0;
      m.y -= u_scroll * 3.0;
      float t = u_time * 0.045;

      // La souris repousse la fumée (plus fort quand elle va vite)
      float d = distance(p, m);
      vec2 dir = (p - m) / max(d, 0.001);
      p += dir * 0.4 * exp(-d * 2.2) * (0.35 + u_vel);

      // Bruit fractal déformé deux fois : effet de fumée qui s'enroule
      vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
      vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 1.5), fbm(p + 3.0 * q + vec2(8.3, 2.8) - t));
      float f = fbm(p + 3.0 * r);
      float fumee = smoothstep(0.32, 1.0, f * f * 1.7 + length(q) * 0.28);

      float halo = exp(-d * 2.8) * (0.18 + u_vel * 0.9);

      vec3 col = mix(u_bg, u_deep, clamp(fumee * u_int, 0.0, 1.0));
      col = mix(col, u_red, clamp(pow(fumee, 3.0) * u_int * 0.6 + halo * u_int, 0.0, 1.0));

      // Vignette : les bords retombent dans le fond
      col = mix(col, u_bg, smoothstep(0.35, 1.15, length(uv - 0.5) * 1.25) * 0.7);
      gl_FragColor = vec4(col, 1.0);
    }`;

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.warn('[fond] ' + err.message);
    canvas.remove();
    return;
  }
  gl.useProgram(prog);

  // Un grand triangle qui couvre l'écran
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  ['u_res', 'u_time', 'u_vel', 'u_scroll', 'u_int', 'u_mouse', 'u_bg', 'u_deep', 'u_red'].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));

  /* ---------- Couleurs selon le thème ---------- */
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const PALETTES = {
    dark: { bg: '#0a0a0b', deep: '#220908', red: '#8f1f18', max: 0.8 },
    light: { bg: '#f5f3f0', deep: '#ead7d2', red: '#d9897f', max: 0.75 },
  };
  let pal;
  function lirePalette() {
    pal = PALETTES[root.dataset.theme === 'light' ? 'light' : 'dark'];
    gl.uniform3fv(U.u_bg, hex(pal.bg));
    gl.uniform3fv(U.u_deep, hex(pal.deep));
    gl.uniform3fv(U.u_red, hex(pal.red));
  }
  lirePalette();
  window.addEventListener('themechange', () => {
    lirePalette();
    if (!enMarche) dessiner(performance.now());
  });

  /* ---------- Taille : rendu en basse résolution, étiré en CSS ---------- */
  const ECHELLE = tactile ? 0.35 : 0.5;
  function dimensionner() {
    canvas.width = Math.max(1, Math.round(innerWidth * ECHELLE));
    canvas.height = Math.max(1, Math.round(innerHeight * ECHELLE));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.u_res, canvas.width, canvas.height);
    if (!enMarche) dessiner(performance.now());
  }

  /* ---------- Souris, scroll, intensité par section ---------- */
  const souris = { x: 0.7, y: 0.6, cx: 0.7, cy: 0.6, vit: 0 };
  window.addEventListener('pointermove', (e) => {
    const nx = e.clientX / innerWidth;
    const ny = 1 - e.clientY / innerHeight;
    souris.vit = Math.min(1, souris.vit + Math.hypot(nx - souris.x, ny - souris.y) * 4);
    souris.x = nx;
    souris.y = ny;
  });

  let scroll = 0;
  let intensite = 0.6;
  let intensiteCible = 0.6;
  const zones = new Map();
  const obs = new IntersectionObserver(
    (entrees) => {
      entrees.forEach((e) => zones.set(e.target, e.intersectionRatio));
      let meilleure = 0;
      zones.forEach((ratio, el) => {
        if (ratio > meilleure) {
          meilleure = ratio;
          intensiteCible = parseFloat(el.dataset.fond) || 0.5;
        }
      });
    },
    { threshold: [0, 0.25, 0.5, 0.75, 1] }
  );
  document.querySelectorAll('[data-fond]').forEach((el) => obs.observe(el));

  /* ---------- Boucle ---------- */
  let enMarche = false;
  let raf = null;
  const debut = performance.now();

  function dessiner(maintenant) {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    scroll += (scrollY / max - scroll) * 0.08;
    intensite += (intensiteCible * pal.max - intensite) * 0.04;
    souris.cx += (souris.x - souris.cx) * 0.06;
    souris.cy += (souris.y - souris.cy) * 0.06;
    souris.vit *= 0.95;

    gl.uniform1f(U.u_time, (maintenant - debut) / 1000);
    gl.uniform1f(U.u_scroll, scroll);
    gl.uniform1f(U.u_int, intensite);
    gl.uniform1f(U.u_vel, souris.vit);
    gl.uniform2f(U.u_mouse, souris.cx, souris.cy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function boucle(t) {
    dessiner(t);
    raf = enMarche ? requestAnimationFrame(boucle) : null;
  }
  function demarrer() {
    if (enMarche || reduit || document.hidden || pause) return;
    enMarche = true;
    raf = requestAnimationFrame(boucle);
  }
  function arreter() {
    enMarche = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }

  /* ---------- Pause (bouton, mémorisée) ---------- */
  let pause = false;
  try {
    pause = localStorage.getItem('fond') === 'pause';
  } catch (e) {}
  const boutons = document.querySelectorAll('[data-fond-toggle]');
  function majBoutons() {
    boutons.forEach((b) => b.setAttribute('aria-pressed', String(pause)));
  }
  window.basculerFond = function () {
    pause = !pause;
    try {
      localStorage.setItem('fond', pause ? 'pause' : 'marche');
    } catch (e) {}
    majBoutons();
    pause ? arreter() : demarrer();
  };
  boutons.forEach((b) => b.addEventListener('click', window.basculerFond));
  majBoutons();

  document.addEventListener('visibilitychange', () => (document.hidden ? arreter() : demarrer()));
  window.addEventListener('resize', dimensionner);

  // Mouvement réduit ou pause : une seule image fixe, pas de boucle
  intensite = intensiteCible * pal.max;
  dimensionner();
  dessiner(performance.now() + 20000);
  root.classList.add('has-fond');
  demarrer();
})();
