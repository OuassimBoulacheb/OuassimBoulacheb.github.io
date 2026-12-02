/* =====================================================================
   FOURRIÈRE — jeu de conduite / gestion en 3D low poly
   Ouassim Boulacheb — BUT MMI Troyes
   ===================================================================== */
import * as THREE from 'three';

/* ============================ CONFIG ============================ */
const API_URL = './api/scores.php';      // classement en ligne (PHP/MySQL sur le VPS)
const SIG_SALT = 'fourriere-mmi-troyes';  // doit être identique à config.php
const C = 12;          // taille d'une case de la grille
const LANE = 2.6;      // décalage d'une voie
const CURB = 4.7;      // stationnement le long du trottoir
const DEBUG = /debug/.test(location.search);

const VIOL = {
  pieton:   { label: 'Sur un passage piéton', fee: 135 },
  handi:    { label: 'Place handicapé',       fee: 135 },
  bus:      { label: 'Arrêt de bus',          fee: 120 },
  double:   { label: 'En double file',        fee: 95  },
  trottoir: { label: 'Sur le trottoir',       fee: 110 },
};

const LEVELS = [
  { name: 'Centre-ville', sub: 'Premier jour de boulot. On t\'explique.', bx: 3, bz: 3, depot: [0, 1], time: 150,
    traffic: 3, spawn: 7, maxIll: 4, legal: 8, pOwner: .95, mood: [1, 0, 0], abandon: 60, obj: ['tows', 4], stars: [450, 700], tuto: true },
  { name: 'Rue du Marché', sub: 'Jour de marché, tout le monde se gare n\'importe où.', bx: 4, bz: 3, depot: [1, 1], time: 180,
    traffic: 7, spawn: 6, maxIll: 5, legal: 14, pOwner: .85, mood: [.65, .35, 0], abandon: 50, obj: ['money', 900], stars: [1300, 1700] },
  { name: 'Les Pavillons', sub: 'Ici, personne ne vient rechercher sa voiture…', bx: 4, bz: 4, depot: [1, 2], time: 180,
    traffic: 6, spawn: 5.5, maxIll: 5, legal: 14, pOwner: .4, mood: [.6, .4, 0], abandon: 22, obj: ['crush', 3], stars: [1100, 1500] },
  { name: 'Zone commerciale', sub: 'Bouchons, doubles files et klaxons.', bx: 5, bz: 4, depot: [2, 1], time: 200,
    traffic: 16, spawn: 4.6, maxIll: 7, legal: 20, pOwner: .75, mood: [.5, .35, .15], abandon: 40, obj: ['money', 1800], stars: [2400, 3000] },
  { name: 'Soir de match', sub: 'Le stade est plein. Les trottoirs aussi.', bx: 5, bz: 4, depot: [0, 2], time: 200,
    traffic: 12, spawn: 3, maxIll: 11, legal: 18, pOwner: .7, mood: [.5, .35, .15], abandon: 38, obj: ['tows', 12], stars: [2600, 3300] },
  { name: 'Nuit blanche', sub: 'Ils viennent récupérer leur voiture… en douce.', bx: 5, bz: 4, depot: [2, 2], time: 200,
    traffic: 8, spawn: 4.2, maxIll: 8, legal: 16, pOwner: .8, mood: [.4, .25, .35], abandon: 40, obj: ['money', 2200], stars: [2900, 3600], night: true },
  { name: 'Grand Paris', sub: 'La totale. Bon courage.', bx: 6, bz: 5, depot: [2, 2], time: 240,
    traffic: 22, spawn: 2.8, maxIll: 12, legal: 26, pOwner: .7, mood: [.45, .35, .2], abandon: 34, obj: ['money', 3500], stars: [4500, 5600] },
];

const UPG = [
  { id: 'engine', name: 'Moteur gonflé', desc: 'Vitesse max et accélération.', prices: [400, 900, 1800] },
  { id: 'tires', name: 'Pneus sport', desc: 'La dépanneuse tourne plus sec.', prices: [300, 800] },
  { id: 'winch', name: 'Treuil rapide', desc: 'Accroche de plus loin, sans attendre.', prices: [500] },
  { id: 'bed', name: 'Plateau', desc: 'Transporte 2 voitures : une sur le plateau, une au crochet.', prices: [1500] },
  { id: 'horn', name: 'Gyrophare', desc: 'H : sirène, la circulation se range sur le côté.', prices: [350] },
  { id: 'lot', name: 'Agrandir la fourrière', desc: '+3 places de parking dans la fourrière.', prices: [600, 1200] },
  { id: 'clerk', name: 'Guichetier', desc: 'Encaisse les proprios tout seul quand tu n\'es pas là.', prices: [1200], hire: true },
  { id: 'scrap', name: 'Ferrailleur', desc: 'Écrase les épaves tout seul.', prices: [1500], hire: true },
  { id: 'driver', name: 'Dépanneur', desc: 'Un 2e camion qui remorque tout seul dans le quartier.', prices: [3000], hire: true },
];

const NAMES = ['Kevin', 'Sandrine', 'Patrick', 'Nadia', 'Jean-Mi', 'Sabrina', 'Bernard', 'Yanis', 'Chantal', 'Mehdi', 'Gérard', 'Inès', 'Thierry', 'Lola', 'Didier', 'Fatou', 'Michel', 'Jessica'];
const QUOTES = {
  calm: ['Bon… je vous dois combien ?', 'J\'étais garé deux minutes, mais bon.', 'Vous prenez la carte ?', 'Ok, j\'ai compris la leçon.', 'C\'est ma femme qui conduisait, hein.'],
  angry: ['C\'EST DU VOL !', 'Je connais le maire, vous allez voir !', 'J\'étais parti chercher du pain !', 'Tout ça pour cinq minutes ?!', 'Je vais mettre une étoile sur Google !'],
  caught: ['Euh… je faisais juste un tour.', 'Ok ok, je paie, lâchez-moi.', 'C\'est pas ce que vous croyez !'],
};

/* ============================ OUTILS ============================ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
function rngOf(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let R = Math.random;
const pick = arr => arr[(R() * arr.length) | 0];
const fmt = n => Math.round(n).toLocaleString('fr-FR') + ' €';
const $ = id => document.getElementById(id);

/* ============================ SAUVEGARDE ============================ */
const SAVE_KEY = 'fourriere_v1';
const S = { bank: 0, upg: {}, stars: {}, best: {}, unlocked: 0, pseudo: '', sfx: true, shadows: true, tuto: false, local: [] };
try { Object.assign(S, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch (e) { }
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } };
const U = id => S.upg[id] || 0;

/* ============================ AUDIO ============================ */
const Snd = (() => {
  let ctx = null, master, engO, engO2, engG, noiseBuf;
  function init() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = S.sfx ? .55 : 0; master.connect(ctx.destination);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      engG = ctx.createGain(); engG.gain.value = 0;
      engO = ctx.createOscillator(); engO.type = 'sawtooth';
      engO2 = ctx.createOscillator(); engO2.type = 'square';
      engO.connect(f); engO2.connect(f); f.connect(engG).connect(master); engO.start(); engO2.start();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
  }
  function tone(fr, d, type = 'square', v = .1, slide = 0, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(fr, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, fr + slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(master); o.start(t); o.stop(t + d + .05);
  }
  function noise(d, v = .2, freq = 800, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + d);
  }
  return {
    resume() { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    engine(v, on) {
      if (!ctx) return; const t = ctx.currentTime, a = Math.abs(v);
      engO.frequency.setTargetAtTime(34 + a * 3.6, t, .08); engO2.frequency.setTargetAtTime(17 + a * 1.8, t, .08);
      engG.gain.setTargetAtTime(on ? .05 + Math.min(.05, a * .003) : 0, t, .12);
    },
    hook() { tone(200, .1, 'square', .07, -90); noise(.18, .14, 2500, .04); tone(95, .22, 'square', .06, 0, .1); },
    drop() { noise(.2, .18, 700); tone(130, .15, 'square', .05, -50); },
    cash() { tone(1318, .08, 'triangle', .09); tone(1760, .28, 'triangle', .08, 0, .07); noise(.05, .06, 7000); },
    crush() { noise(.55, .4, 450); tone(70, .5, 'sawtooth', .12, -35); noise(.25, .2, 2000, .35); },
    thud(v = 1) { noise(.18, .25 * v, 380); tone(60, .14, 'sine', .15 * v); },
    honk() { tone(370, .32, 'square', .06); tone(466, .32, 'square', .045); },
    siren() { for (let i = 0; i < 4; i++) tone(680, .22, 'square', .045, 260, i * .24); },
    bad() { tone(240, .25, 'square', .07, -110); },
    good() { [523, 659, 784].forEach((f, i) => tone(f, .22, 'triangle', .07, 0, i * .07)); },
    click() { tone(700, .05, 'triangle', .05); },
    win() { [523, 659, 784, 1047, 1318].forEach((f, i) => tone(f, .4, 'triangle', .07, 0, i * .1)); },
    lose() { [392, 330, 262].forEach((f, i) => tone(f, .35, 'triangle', .07, 0, i * .14)); },
    tick() { tone(1200, .04, 'square', .03); },
    set(on) { if (master) master.gain.value = on ? .55 : 0; },
  };
})();

/* ============================ RENDU ============================ */
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = S.shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .5, 600);
function onResize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', onResize); onResize();

const hemi = new THREE.HemisphereLight(0xe8f2ff, 0x9a8670, 1.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 200 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = .02;
scene.add(sun, sun.target);

/* géométries & matériaux partagés */
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 6),
  ico: new THREE.IcosahedronGeometry(1, 0),
  plane: (() => { const p = new THREE.PlaneGeometry(1, 1); p.rotateX(-Math.PI / 2); return p; })(),
  wheel: (() => { const c = new THREE.CylinderGeometry(1, 1, 1, 10); c.rotateZ(Math.PI / 2); return c; })(),
};
const matCache = new Map();
function M(color, extra) {
  const k = color + (extra ? JSON.stringify(extra) : '');
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra }));
  return matCache.get(k);
}
const BASIC = (color, extra) => {
  const k = 'B' + color + (extra ? JSON.stringify(extra) : '');
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({ color, ...extra }));
  return matCache.get(k);
};
function part(geo, mat, sx, sy, sz, x, y, z, parent, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = true; if (parent) parent.add(m); return m;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const winTex = canvasTex(64, 64, g => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#6f7f99'; g.fillRect(13, 12, 38, 32);
  g.fillStyle = '#9fb0cc'; g.fillRect(13, 12, 38, 9);
  g.fillStyle = '#d9d2c4'; g.fillRect(10, 44, 44, 4);
});
winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
const winEmTex = canvasTex(256, 256, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (Math.random() < .42) { g.fillStyle = Math.random() < .5 ? '#ffd27a' : '#ffe9b0'; g.fillRect(x * 64 + 13, y * 64 + 12, 38, 32); }
});
winEmTex.wrapS = winEmTex.wrapT = THREE.RepeatWrapping; winEmTex.repeat.set(.25, .25);

function iconTex(draw) { return canvasTex(128, 128, draw); }
const TEX = {
  noPark: iconTex(g => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
    g.fillStyle = '#e63946'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
    g.fillStyle = '#1d4ed8'; g.beginPath(); g.arc(64, 64, 38, 0, 7); g.fill();
    g.strokeStyle = '#e63946'; g.lineWidth = 14; g.beginPath(); g.moveTo(37, 37); g.lineTo(91, 91); g.stroke();
  }),
  wreck: iconTex(g => {
    g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill();
    g.strokeStyle = '#ffc21a'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke();
    g.fillStyle = '#ffc21a'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ÉPAVE', 64, 66);
  }),
  mood: ['#4ade80', '#ff4d4d', '#9b5cff', '#ffc21a'].map((col, i) => iconTex(g => {
    g.fillStyle = col; g.beginPath(); g.arc(64, 56, 46, 0, 7); g.fill();
    g.beginPath(); g.moveTo(50, 92); g.lineTo(64, 120); g.lineTo(78, 92); g.fill();
    g.fillStyle = '#16181f'; g.font = 'bold 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(['€', '!!', '?', '€'][i], 64, 58);
  })),
};
const spriteMat = tex => new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });

/* ============================ MODÈLES ============================ */
const CAR_COLORS = ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#e9c46a', '#8d99ae', '#f1faee', '#6d597a', '#264653', '#ff8fab', '#90be6d', '#3a86ff'];
const CAR_KINDS = {
  //     larg, haut, long, cabL, cabH, cabZ
  sedan: [1.9, .62, 4.3, 2.1, .58, -.25],
  hatch: [1.8, .7, 3.7, 1.9, .62, -.35],
  suv: [2.0, .85, 4.4, 2.4, .7, -.3],
  van: [2.0, 1.15, 4.5, 2.9, .75, -.55],
  mini: [1.65, .62, 3.1, 1.7, .62, -.2],
};
function makeCar(color, kind = 'sedan', night = false) {
  const g = new THREE.Group();
  const [w, h, l, cl, ch, cz] = CAR_KINDS[kind];
  const body = M(color);
  const meshes = [];
  meshes.push(part(G.box, body, w, h, l, 0, .38 + h / 2, 0, g));
  part(G.box, M('#25303d'), w * .9, ch, cl, 0, .38 + h + ch / 2, cz, g);
  meshes.push(part(G.box, body, w * .86, .1, cl * .92, 0, .38 + h + ch + .03, cz, g));
  part(G.box, M('#1a1a1a'), w + .04, .18, l * .98, 0, .45, 0, g, false);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(G.wheel, M('#1b1b1f'), .3, .36, .36, sx * (w / 2 - .05), .36, sz * l * .32, g, false);
  const hl = night ? BASIC('#fff4c9') : M('#fff4c9');
  part(G.box, hl, .4, .16, .05, -w * .32, .38 + h * .6, l / 2 + .01, g, false);
  part(G.box, hl, .4, .16, .05, w * .32, .38 + h * .6, l / 2 + .01, g, false);
  part(G.box, night ? BASIC('#ff3b3b') : M('#c1121f'), .42, .14, .05, -w * .32, .38 + h * .6, -l / 2 - .01, g, false);
  part(G.box, night ? BASIC('#ff3b3b') : M('#c1121f'), .42, .14, .05, w * .32, .38 + h * .6, -l / 2 - .01, g, false);
  g.userData.body = meshes; g.userData.len = l;
  return g;
}
function makeTruck(color = '#ffc21a', ai = false) {
  const g = new THREE.Group();
  const paint = M(color), dark = M('#2a2d35'), glass = M('#1f2a38');
  part(G.box, dark, 2.3, .5, 6.4, 0, .75, -.2, g);                       // châssis
  part(G.box, paint, 2.35, 1.55, 2.3, 0, 1.75, 1.85, g);                 // cabine
  part(G.box, paint, 2.35, .7, .9, 0, 1.3, 3.3, g);                      // capot
  part(G.box, glass, 2.1, .65, .08, 0, 2.15, 3.01, g, false);            // pare-brise
  part(G.box, glass, 2.4, .55, 1.4, 0, 2.15, 1.95, g, false);            // vitres latérales
  part(G.box, M('#3b3f49'), 2.35, .25, 3.7, 0, 1.12, -1.35, g);           // plateau
  const stripes = canvasTex(128, 32, x => { for (let i = -2; i < 10; i++) { x.fillStyle = i % 2 ? '#16181f' : '#ffc21a'; x.beginPath(); x.moveTo(i * 16, 32); x.lineTo(i * 16 + 16, 0); x.lineTo(i * 16 + 32, 0); x.lineTo(i * 16 + 16, 32); x.fill(); } });
  part(G.box, new THREE.MeshLambertMaterial({ map: stripes }), 2.36, .32, .1, 0, .95, -3.35, g);
  const boom = new THREE.Group(); boom.position.set(0, 1.3, -.4); g.add(boom);
  part(G.box, M('#d1d5db'), .32, .32, 3.4, 0, .55, -1.5, boom).rotation.x = -.32;
  part(G.box, M('#d1d5db'), .5, .9, .5, 0, .3, .1, boom);
  const hook = part(G.box, M('#111'), .12, .9, .12, 0, .2, -3.1, boom, false);
  const lb = new THREE.Group(); lb.position.set(0, 2.62, 1.9); g.add(lb);
  const l1 = part(G.box, BASIC(ai ? '#5aa9ff' : '#ff9d00'), .7, .2, .35, -.45, 0, 0, lb, false);
  const l2 = part(G.box, BASIC(ai ? '#5aa9ff' : '#ff9d00'), .7, .2, .35, .45, 0, 0, lb, false);
  for (const sx of [-1, 1]) for (const z of [2.6, -1.3, -2.5]) part(G.wheel, M('#16161a'), .42, .5, .5, sx * 1.1, .5, z, g, false);
  part(G.box, BASIC('#fff6d6'), .45, .2, .05, -.75, 1.35, 3.76, g, false);
  part(G.box, BASIC('#fff6d6'), .45, .2, .05, .75, 1.35, 3.76, g, false);
  g.userData = { boom, hook, lights: [l1, l2] };
  return g;
}
function makePerson(shirt) {
  const g = new THREE.Group(); g.scale.setScalar(1.35);
  const skin = pick(['#f1c27d', '#c68642', '#8d5524', '#ffdbac', '#e0ac69']);
  const legs = part(G.box, M(pick(['#1f2937', '#334155', '#4b5563', '#1e3a8a'])), .5, .8, .3, 0, .4, 0, g);
  part(G.box, M(shirt), .62, .72, .36, 0, 1.18, 0, g);
  part(G.ico, M(skin), .26, .28, .26, 0, 1.78, 0, g);
  const armL = part(G.box, M(shirt), .16, .6, .18, -.4, 1.15, 0, g);
  const armR = part(G.box, M(shirt), .16, .6, .18, .4, 1.15, 0, g);
  const icon = new THREE.Sprite(spriteMat(TEX.mood[0])); icon.scale.set(1, 1, 1); icon.position.y = 2.75; icon.renderOrder = 5; g.add(icon);
  g.userData = { legs, armL, armR, icon };
  return g;
}

/* ============================ VILLE ============================ */
let city = null;
function disposeGroup(g) {
  g.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose();
  });
}
function buildCity(L, seed) {
  if (city) { scene.remove(city.group); disposeGroup(city.group); }
  R = rngOf(seed);
  const NX = L.bx * 4 + 1, NZ = L.bz * 4 + 1, ox = -NX * C / 2, oz = -NZ * C / 2;
  const grp = new THREE.Group(); scene.add(grp);
  const cx = i => ox + i * C + C / 2, cz = j => oz + j * C + C / 2;
  const night = !!L.night;
  const cityO = { L, NX, NZ, ox, oz, cx, cz, group: grp, cols: [], spots: [], props: [], night, W: NX * C, H: NZ * C };

  // sol
  part(G.box, M(night ? '#29371f' : '#a6b86e'), NX * C + 400, 1, NZ * C + 400, 0, -.55, 0, grp, false);
  const asphalt = M(night ? '#24262d' : '#4b4f5b');
  for (let j = 0; j < NZ; j += 4) part(G.box, asphalt, NX * C, .1, C, 0, 0, cz(j), grp, false);
  for (let i = 0; i < NX; i += 4) part(G.box, asphalt, C, .1, NZ * C, cx(i), .012, 0, grp, false);

  // marquages au sol (instanciés)
  const marks = [];
  const zebra = [];
  for (let j = 0; j < NZ; j += 4) for (let i = 0; i + 4 < NX; i += 4) {
    const x0 = cx(i) + 6, x1 = cx(i + 4) - 6, z = cz(j);
    for (let x = x0 + 5; x < x1 - 4; x += 4) marks.push([x, z, 2, .22]);
    for (const xs of [x0 + 2.2, x1 - 2.2]) for (let k = -4.2; k <= 4.3; k += 1.4) zebra.push([xs, z + k, 3, .75]);
  }
  for (let i = 0; i < NX; i += 4) for (let j = 0; j + 4 < NZ; j += 4) {
    const z0 = cz(j) + 6, z1 = cz(j + 4) - 6, x = cx(i);
    for (let z = z0 + 5; z < z1 - 4; z += 4) marks.push([x, z, .22, 2]);
    for (const zs of [z0 + 2.2, z1 - 2.2]) for (let k = -4.2; k <= 4.3; k += 1.4) zebra.push([x + k, zs, .75, 3]);
  }
  const instPlanes = (list, mat, y) => {
    const im = new THREE.InstancedMesh(G.plane, mat, list.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    list.forEach((d, k) => { p.set(d[0], y, d[1]); s.set(d[2], 1, d[3]); m4.compose(p, q, s); im.setMatrixAt(k, m4); });
    im.receiveShadow = true; grp.add(im); return im;
  };
  instPlanes(marks, BASIC(night ? '#8f8f8f' : '#f2f2f2'), .07);
  instPlanes(zebra, BASIC(night ? '#9a9a9a' : '#f5f5f5'), .071);

  // fourrière : bloc désigné
  const [dbx, dbz] = L.depot;
  const sideMat = M(night ? '#5d5a55' : '#d3ccbd');
  const palette = night ? ['#6b6f8a', '#7a6f6b', '#5a6b7a', '#7b6a8a', '#5f7268', '#8a7a5f'] : ['#e8a87c', '#d5cabd', '#7fb7be', '#f1d18a', '#c38d9e', '#9fb4c7', '#e27d60', '#b5c99a', '#f2e8cf', '#a3c4bc'];
  const bMats = new Map();
  const bMat = col => {
    if (!bMats.has(col)) {
      const side = new THREE.MeshLambertMaterial({ color: col, map: winTex, flatShading: true, ...(night ? { emissive: 0xffffff, emissiveMap: winEmTex, emissiveIntensity: .85 } : {}) });
      const top = M(new THREE.Color(col).multiplyScalar(.82).getStyle());
      bMats.set(col, [side, side, top, top, side, side]);
    }
    return bMats.get(col);
  };
  function building(x, z, w, d, h) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    for (let f = 0; f < 6; f++) {
      if (f === 2 || f === 3) continue;
      const fw = (f < 2 ? d : w) / 4.6, fh = h / 4.2;
      for (let v = 0; v < 4; v++) { const k = f * 4 + v; uv.setXY(k, uv.getX(k) * Math.max(1, Math.round(fw)), uv.getY(k) * Math.max(1, Math.round(fh))); }
    }
    const m = new THREE.Mesh(geo, bMat(pick(palette)));
    m.position.set(x, h / 2 + .3, z); m.castShadow = true; m.receiveShadow = true; grp.add(m);
    if (R() < .6) part(G.box, M('#9aa0a8'), Math.min(3, w * .3), 1, Math.min(3, d * .3), x + (R() - .5) * w * .4, h + .8, z + (R() - .5) * d * .4, grp);
    if (R() < .3) part(G.box, M('#c8ccd2'), .2, 3, .2, x + w * .3, h + 1.8, z - d * .3, grp, false);
  }
  function tree(x, z, s = 1) {
    part(G.cyl, M('#7a5230'), .22 * s, 1.6 * s, .22 * s, x, 1.1 * s, z, grp);
    const leaf = M(pick(night ? ['#2f4a2a', '#3a5530'] : ['#4caf50', '#5fae4a', '#3f8f3f', '#7cb342']));
    part(G.ico, leaf, 1.3 * s, 1.5 * s, 1.3 * s, x, 2.7 * s, z, grp);
    if (R() < .5) part(G.ico, leaf, .9 * s, 1 * s, .9 * s, x + .5 * s, 3.6 * s, z - .3 * s, grp);
  }
  for (let bx = 0; bx < L.bx; bx++) for (let bz = 0; bz < L.bz; bz++) {
    const X = cx(bx * 4 + 2), Z = cz(bz * 4 + 2);
    if (bx === dbx && bz === dbz) { cityO.depot = buildDepot(cityO, X, Z, cz((bz + 1) * 4)); continue; }
    part(G.box, sideMat, 36, .3, 36, X, .15, Z, grp, false);
    cityO.cols.push({ x0: X - 16.6, x1: X + 16.6, z0: Z - 16.6, z1: Z + 16.6 });
    // lampadaires aux coins
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      part(G.box, M('#3b3f49'), .18, 5, .18, X + sx * 17, 2.8, Z + sz * 17, grp, false);
      part(G.box, night ? BASIC('#ffe7a3') : M('#e5e7eb'), .6, .2, .6, X + sx * 16.7, 5.3, Z + sz * 16.7, grp, false);
    }
    const r = R();
    if (r < .17) {                                       // parc
      part(G.box, M(night ? '#2e4a2a' : '#7cc46b'), 32, .4, 32, X, .3, Z, grp, false);
      part(G.box, M(night ? '#6b6157' : '#d9c9a3'), 32, .42, 3, X, .31, Z, grp, false);
      for (let k = 0; k < 9; k++) tree(X + (R() - .5) * 26, Z + (R() < .5 ? -1 : 1) * (5 + R() * 9), .8 + R() * .5);
      if (R() < .6) { part(G.cyl, M('#9fb4c7'), 2.4, .5, 2.4, X, .6, Z + 9, grp); part(G.cyl, BASIC('#7fd3ff'), 2, .1, 2, X, .86, Z + 9, grp, false); }
    } else if (r < .3) {                                 // parking privé / supérette
      part(G.box, M(night ? '#3b3e46' : '#8a8f99'), 32, .35, 32, X, .3, Z, grp, false);
      building(X, Z - 9, 26, 12, 6 + R() * 3);
      part(G.box, M('#ffc21a'), 26.2, 1.2, .3, X, 5, Z - 2.9, grp);
      for (let k = 0; k < 3; k++) { const c = makeCar(pick(CAR_COLORS), pick(['sedan', 'hatch', 'suv']), night); c.position.set(X - 9 + k * 9, .3, Z + 8); grp.add(c); }
    } else {                                             // immeubles
      const lots = R() < .5 ? [[-8, -8, 15, 15], [8, -8, 15, 15], [-8, 8, 15, 15], [8, 8, 15, 15]]
        : R() < .5 ? [[0, -8, 31, 15], [-8, 8, 15, 15], [8, 8, 15, 15]] : [[-8, 0, 15, 31], [8, -8, 15, 15], [8, 8, 15, 15]];
      for (const [lx, lz, lw, ld] of lots) {
        if (R() < .12) { tree(X + lx, Z + lz, 1.1); continue; }
        building(X + lx, Z + lz, lw - 1.2 - R() * 2, ld - 1.2 - R() * 2, 5 + R() * (night ? 20 : 22));
      }
    }
  }

  // places de stationnement
  const gate = cityO.depot.gate;
  const addSpot = (x, z, a, type, ox2, oz2, ax) => {
    if (dist(x, z, gate.x, gate.z) < 17) return;
    cityO.spots.push({ x, z, a, type, ox: ox2, oz: oz2, ax, car: null });
  };
  for (let j = 0; j < NZ; j += 4) for (let i = 0; i < NX; i++) {
    if (i % 4 === 0) continue;
    for (const s of [-1, 1]) for (const k of [-1, 1]) {
      const x = cx(i) + k * 3, z = cz(j) + s * CURB;
      if ((j === 0 && s < 0) || (j === NZ - 1 && s > 0)) continue;
      const crosswalk = (i % 4 === 1 && k === -1) || (i % 4 === 3 && k === 1);
      const type = crosswalk ? 'pieton' : R() < .1 ? 'handi' : R() < .09 ? 'bus' : 'normal';
      addSpot(x, z, s > 0 ? Math.PI / 2 : -Math.PI / 2, type, 0, s, 'z');
    }
  }
  for (let i = 0; i < NX; i += 4) for (let j = 0; j < NZ; j++) {
    if (j % 4 === 0) continue;
    for (const s of [-1, 1]) for (const k of [-1, 1]) {
      const x = cx(i) + s * CURB, z = cz(j) + k * 3;
      if ((i === 0 && s < 0) || (i === NX - 1 && s > 0)) continue;
      const crosswalk = (j % 4 === 1 && k === -1) || (j % 4 === 3 && k === 1);
      const type = crosswalk ? 'pieton' : R() < .1 ? 'handi' : R() < .09 ? 'bus' : 'normal';
      addSpot(x, z, s > 0 ? Math.PI : 0, type, s, 0, 'x');
    }
  }
  // dessins au sol des places spéciales
  for (const sp of cityO.spots) {
    if (sp.type === 'handi') {
      const m = part(G.plane, BASIC(night ? '#1e3a8a' : '#2563eb'), 2.3, 1, 4.6, sp.x, .075, sp.z, grp, false); m.rotation.y = sp.a;
      const w = part(G.plane, BASIC('#ffffff'), .9, 1, .9, sp.x, .08, sp.z, grp, false); w.rotation.y = sp.a;
    } else if (sp.type === 'bus') {
      for (const d of [-1, 1]) {
        const m = part(G.plane, BASIC('#facc15'), .18, 1, 5, sp.x + sp.ox * d * 1.1 * 0 + (sp.ax === 'x' ? d * 1.1 : 0), .075, sp.z + (sp.ax === 'z' ? d * 1.1 : 0), grp, false);
        m.rotation.y = sp.a;
      }
      // abribus sur le trottoir
      const bx2 = sp.x + sp.ox * 2.9, bz2 = sp.z + sp.oz * 2.9;
      const sh = new THREE.Group(); sh.position.set(bx2, .3, bz2); sh.rotation.y = sp.a; grp.add(sh);
      part(G.box, M('#cfe8ff', { transparent: true, opacity: .55 }), 3.2, 2.2, .1, 0, 1.2, (sp.ox + sp.oz) > 0 ? .5 : -.5, sh, false);
      part(G.box, M('#3b82f6'), 3.4, .15, 1.4, 0, 2.35, 0, sh);
      part(G.box, M('#facc15'), .5, .5, .1, 1.5, 2.8, 0, sh, false);
    }
  }
  return cityO;
}

function buildDepot(cityO, X, Z, roadZ) {
  const grp = cityO.group, night = cityO.night;
  const d = { x: X, z: Z, inside: { x0: X - 17.5, x1: X + 17.5, z0: Z - 17.5, z1: Z + 17.5 } };
  part(G.box, M(night ? '#3a3c43' : '#7b7f89'), 36, .2, 36, X, .1, Z, grp, false);
  // places
  d.slots = [];
  const rows = [[-12.5, 6], [-3.8, 6]];
  rows.forEach(([lz, n], ri) => {
    for (let k = 0; k < n; k++) {
      const lx = -13.75 + k * 5.5;
      d.slots.push({ x: X + lx, z: Z + lz, a: 0, car: null, row: ri, enabled: false });
      part(G.plane, BASIC('#f5f5f5'), .18, 1, 4.8, X + lx - 2.75, .21, Z + lz, grp, false);
      if (k === n - 1) part(G.plane, BASIC('#f5f5f5'), .18, 1, 4.8, X + lx + 2.75, .21, Z + lz, grp, false);
    }
  });
  // clôture
  const fenceMat = M('#a3a9b4'), postMat = M('#4b5563');
  const fence = (x0, z0, x1, z1) => {
    const len = dist(x0, z0, x1, z1), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, horiz = Math.abs(z1 - z0) < .01;
    const p = part(G.box, M('#c9ced6', { transparent: true, opacity: .55 }), horiz ? len : .12, 2.2, horiz ? .12 : len, mx, 1.3, mz, grp, false);
    part(G.box, fenceMat, horiz ? len : .2, .15, horiz ? .2 : len, mx, 2.45, mz, grp);
    for (let t = 0; t <= len; t += 4) part(G.box, postMat, .25, 2.6, .25, lerp(x0, x1, t / len), 1.3, lerp(z0, z1, t / len), grp);
    cityO.cols.push({ x0: Math.min(x0, x1) - .35, x1: Math.max(x0, x1) + .35, z0: Math.min(z0, z1) - .35, z1: Math.max(z0, z1) + .35 });
    return p;
  };
  fence(X - 18, Z - 18, X + 18, Z - 18);
  fence(X - 18, Z - 18, X - 18, Z + 18);
  fence(X + 18, Z - 18, X + 18, Z + 18);
  fence(X - 18, Z + 18, X - 6.5, Z + 18);
  fence(X + 6.5, Z + 18, X + 18, Z + 18);
  // portail + enseigne
  const stripeTex = canvasTex(32, 128, g => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#16181f' : '#ffc21a'; g.fillRect(0, i * 16, 32, 16); } });
  for (const sx of [-1, 1]) part(G.box, new THREE.MeshLambertMaterial({ map: stripeTex }), .6, 6, .6, X + sx * 6.6, 3, Z + 18, grp);
  const signTex = canvasTex(512, 128, g => {
    g.fillStyle = '#ffc21a'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#16181f'; g.fillRect(8, 8, 496, 112); g.fillStyle = '#ffc21a'; g.fillRect(14, 14, 484, 100);
    g.fillStyle = '#16181f'; g.font = '900 70px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FOURRIÈRE', 256, 68);
  });
  const sign = part(G.box, [M('#16181f'), M('#16181f'), M('#16181f'), M('#16181f'), new THREE.MeshLambertMaterial({ map: signTex, ...(night ? { emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: .6 } : {}) }), M('#16181f')], 13.6, 2.6, .3, X, 6.6, Z + 18, grp);
  sign.castShadow = true;
  // bureau / guichet
  const off = new THREE.Group(); off.position.set(X + 13.5, .2, Z + 8.5); grp.add(off);
  part(G.box, M('#e5e7eb'), 7, 3.8, 7, 0, 1.9, 0, off);
  part(G.box, M('#ffc21a'), 7.2, .5, 7.2, 0, 4, 0, off);
  part(G.box, night ? BASIC('#ffe9a8') : M('#9fb0cc'), .1, 1.4, 2.8, -3.52, 2.1, 0, off, false);
  part(G.box, M('#16181f'), .6, .2, 3.2, -3.7, 1.35, 0, off);
  const gTex = canvasTex(256, 64, g => { g.fillStyle = '#16181f'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#ffc21a'; g.font = 'bold 40px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GUICHET', 128, 34); });
  const gs = part(G.box, new THREE.MeshBasicMaterial({ map: gTex }), .1, .8, 3.2, -3.56, 3.4, 0, off, false);
  cityO.cols.push({ x0: X + 10, x1: X + 17, z0: Z + 5, z1: Z + 12 });
  d.clerkPos = { x: X + 11.6, z: Z + 8.5 };
  d.window = { x: X + 9.4, z: Z + 8.5 };
  d.pad = { x: X + 4.5, z: Z + 10.5, r: 3.6 };
  const padM = part(G.cyl, BASIC('#ffc21a', { transparent: true, opacity: .32 }), d.pad.r, .05, d.pad.r, d.pad.x, .24, d.pad.z, grp, false);
  d.padMesh = padM;
  // presse à épaves
  d.crusher = { x: X - 11.5, z: Z + 10.5, r: 4.2, busy: false };
  const cr = new THREE.Group(); cr.position.set(d.crusher.x, .2, d.crusher.z); grp.add(cr);
  part(G.box, M('#52525b'), 7, .3, 7, 0, .15, 0, cr);
  for (const sz of [-1, 1]) part(G.box, M('#f97316'), .9, 7, .9, -4, 3.5, sz * 3, cr);
  part(G.box, M('#f97316'), 1.2, 1, 7.6, -4, 7.2, 0, cr);
  part(G.box, M('#f97316'), 8, .8, .9, 0, 7.2, -3, cr);
  part(G.box, M('#f97316'), 8, .8, .9, 0, 7.2, 3, cr);
  const plate = part(G.box, M('#3f3f46'), 6, .6, 5.6, 0, 6, 0, cr);
  const piston = part(G.cyl, M('#d4d4d8'), .35, 1, .35, 0, 6.8, 0, cr);
  d.crusher.plate = plate; d.crusher.piston = piston;
  part(G.cyl, BASIC('#f97316', { transparent: true, opacity: .25 }), d.crusher.r - .6, .05, d.crusher.r - .6, d.crusher.x, .24, d.crusher.z, grp, false);
  for (const sz of [-1, 1]) cityO.cols.push({ x0: d.crusher.x - 4.6, x1: d.crusher.x - 3.4, z0: d.crusher.z + sz * 3 - .6, z1: d.crusher.z + sz * 3 + .6 });
  // repères
  d.gate = { x: X, z: roadZ };
  d.gateIn = { x: X, z: Z + 15 };
  d.queue0 = { x: X + 8.6, z: Z + 8.5 };
  return d;
}
function enabledSlots() { return city.depot.slots.filter(s => s.enabled); }
function setupSlots() { const n = 6 + U('lot') * 3; city.depot.slots.forEach((s, i) => s.enabled = i < n); }

/* ============================ ÉTAT ============================ */
const input = { up: 0, down: 0, left: 0, right: 0 };
let mode = 'menu';            // menu | play | pause | result
let lvIdx = 0, L = null;
let G_ = null;                // état de la partie
let truck = null, aiTruck = null;
let cars = [], traffic = [], people = [];
let clerk = null, scrapper = null;
let cam = { x: 0, z: 0, y: 30, back: 21 };
let shake = 0;

function newGameState() {
  return {
    t: L.time, money: 0, tows: 0, serves: 0, crushes: 0, penalties: 0, objDone: false,
    spawnT: 2, tutoStep: L.tuto && !S.tuto ? 0 : -1, tutoT: 0, ended: false, dialog: null, scrapT: 6, hornCD: 0, hitCD: 0,
  };
}

/* ---------- voitures ---------- */
function newCar(opts) {
  const kind = opts.kind || pick(['sedan', 'sedan', 'hatch', 'suv', 'van', 'mini']);
  const color = opts.color || pick(CAR_COLORS);
  const mesh = makeCar(color, kind, L.night);
  mesh.rotation.order = 'YXZ';
  scene.add(mesh);
  const c = Object.assign({ mesh, kind, color, x: 0, z: 0, a: 0, y: 0, state: 'parked', illegal: null, life: 0, spot: null, marker: null,
    abandoned: false, anim: null, lotT: 0, ownerAt: null, owner: null, claimed: null, ringScale: 1, tilt: 0, roll: 0 }, opts);
  cars.push(c);
  return c;
}
function removeCar(c) {
  scene.remove(c.mesh); disposeMarker(c);
  if (c.spot) c.spot.car = null;
  if (c.slot) c.slot.car = null;
  cars = cars.filter(o => o !== c);
}
function addMarker(c) {
  const g = new THREE.Group();
  const s = new THREE.Sprite(spriteMat(TEX.noPark)); s.scale.set(1.9, 1.9, 1.9); s.position.y = 4.6; s.renderOrder = 6; g.add(s);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.5, 3, 28), BASIC('#ff2d2d', { transparent: true, opacity: .7, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .1; g.add(ring);
  scene.add(g); c.marker = g; c.markerSprite = s; c.markerRing = ring;
}
function addWreckIcon(c) {
  const s = new THREE.Sprite(spriteMat(TEX.wreck)); s.scale.set(1.7, 1.7, 1.7); s.position.y = 3.6; s.renderOrder = 6;
  c.mesh.add(s); c.wreckIcon = s;
}
function disposeMarker(c) {
  if (c.marker) { scene.remove(c.marker); c.markerRing.geometry.dispose(); c.marker = null; }
}
function makeAbandoned(c) {
  if (c.abandoned) return;
  c.abandoned = true;
  for (const m of c.mesh.userData.body) m.material = M('#7d7468');
  c.mesh.traverse(o => { if (o.isMesh && o.material && o.material.color && o.material.color.getHexString() === '25303d') o.material = M('#3a3530'); });
  addWreckIcon(c);
}

function freeSpots(type) { return city.spots.filter(s => !s.car && (!type || s.type === type)); }
function clearOf(x, z, r) {
  for (const c of cars) if ((c.state === 'parked') && dist(c.x, c.z, x, z) < r) return false;
  for (const t of traffic) if (dist(t.x, t.z, x, z) < r) return false;
  if (truck && dist(truck.x, truck.z, x, z) < r + 2) return false;
  return true;
}
function placeLegal(n) {
  const spots = freeSpots('normal');
  for (let k = 0; k < n && spots.length; k++) {
    const sp = spots.splice((R() * spots.length) | 0, 1)[0];
    const c = newCar({ x: sp.x, z: sp.z, a: sp.a + (R() < .5 ? Math.PI : 0), spot: sp });
    sp.car = c;
  }
}
function spawnIllegal() {
  const w = [['pieton', .26], ['handi', .16], ['bus', .14], ['double', .26], ['trottoir', .18]];
  for (let tries = 0; tries < 12; tries++) {
    let r = R(), type = 'double';
    for (const [k, p] of w) { if ((r -= p) <= 0) { type = k; break; } }
    let x, z, a, sp = null, tilt = 0, roll = 0, y = 0;
    if (type === 'pieton' || type === 'handi' || type === 'bus') {
      const list = freeSpots(type).filter(s => !truck || dist(s.x, s.z, truck.x, truck.z) > 14);
      if (!list.length) continue;
      sp = pick(list); x = sp.x; z = sp.z; a = sp.a;
      if (!clearOf(x, z, 3.5)) continue;
    } else {
      const base = pick(city.spots.filter(s => s.type === 'normal'));
      if (!base) continue;
      const off = type === 'double' ? LANE : 6.4;
      x = base.x - base.ox * CURB + base.ox * off; z = base.z - base.oz * CURB + base.oz * off; a = base.a;
      if (type === 'trottoir') { y = .3; roll = (base.ox + base.oz) * .08; }
      if (!clearOf(x, z, 5.5)) continue;
      if (truck && dist(x, z, truck.x, truck.z) < 14) continue;
    }
    const c = newCar({ x, z, a, illegal: type, spot: sp, y, roll, life: 34 + R() * 24, fee: VIOL[type].fee });
    if (sp) sp.car = c;
    c.mesh.scale.setScalar(.01); c.pop = 0;
    addMarker(c);
    return c;
  }
  return null;
}

/* ---------- circulation ---------- */
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function nodeXZ(i, j) { return { x: city.cx(i), z: city.cz(j) }; }
function spawnTraffic(n) {
  for (let k = 0; k < n; k++) {
    for (let tries = 0; tries < 20; tries++) {
      const horiz = R() < .5;
      let i, j, d;
      if (horiz) { j = ((R() * ((city.NZ - 1) / 4 + 1)) | 0) * 4; i = ((R() * ((city.NX - 1) / 4)) | 0) * 4; d = [1, 0]; if (R() < .5) { i += 4; d = [-1, 0]; } }
      else { i = ((R() * ((city.NX - 1) / 4 + 1)) | 0) * 4; j = ((R() * ((city.NZ - 1) / 4)) | 0) * 4; d = [0, 1]; if (R() < .5) { j += 4; d = [0, -1]; } }
      const n0 = nodeXZ(i, j), s = 8 + R() * 20;
      const lx = n0.x + d[0] * s, lz = n0.z + d[1] * s;
      const rx = -d[1], rz = d[0];
      const x = lx + rx * LANE, z = lz + rz * LANE;
      if (!clearOf(x, z, 7)) continue;
      const mesh = makeCar(pick(CAR_COLORS), pick(['sedan', 'hatch', 'suv', 'van', 'mini']), L.night);
      mesh.rotation.order = 'YXZ'; scene.add(mesh);
      const t = { mesh, cx: lx, cz: lz, x, z, d, ti: i + d[0] * 4, tj: j + d[1] * 4, v: 6, vmax: 7 + R() * 3, a: Math.atan2(d[0], d[1]), lat: LANE, stopT: 0, ghost: 0, pull: 0, honkT: 0 };
      t.mesh.position.set(x, 0, z); t.mesh.rotation.y = t.a;
      traffic.push(t);
      break;
    }
  }
}
function vehiclesForAI() {
  const list = [];
  if (truck) { const fx = Math.sin(truck.a), fz = Math.cos(truck.a); list.push([truck.x + fx * 1.7, truck.z + fz * 1.7], [truck.x - fx * 1.7, truck.z - fz * 1.7]); }
  if (aiTruck) list.push([aiTruck.x, aiTruck.z]);
  for (const c of cars) if (c.state === 'parked' || c.state === 'towed') list.push([c.x, c.z]);
  return list;
}
function updateTraffic(dt) {
  const obs = vehiclesForAI();
  for (const t of traffic) {
    const rx = -t.d[1], rz = t.d[0];
    let blocked = false;
    if (t.ghost > 0) t.ghost -= dt;
    else {
      const test = (ox, oz) => {
        const ex = ox - t.x, ez = oz - t.z;
        const along = ex * t.d[0] + ez * t.d[1], lat = ex * rx + ez * rz;
        return along > .5 && along < 6.8 && Math.abs(lat) < 1.9;
      };
      for (const [ox, oz] of obs) if (test(ox, oz)) { blocked = true; break; }
      if (!blocked) for (const o of traffic) if (o !== t && test(o.x, o.z)) { blocked = true; break; }
    }
    if (t.pull > 0) { t.pull -= dt; blocked = true; t.lat = damp(t.lat, 4.6, 4, dt); }
    else t.lat = damp(t.lat, LANE, 3, dt);
    if (blocked) { t.v = damp(t.v, 0, 9, dt); t.stopT += dt; if (t.stopT > 5 && t.pull <= 0) { t.ghost = 2.2; t.stopT = 0; } if (t.stopT > 2.2 && t.honkT <= 0 && truck && dist(t.x, t.z, truck.x, truck.z) < 25) { Snd.honk(); t.honkT = 4 + R() * 3; } }
    else { t.v = damp(t.v, t.vmax, 1.8, dt); t.stopT = 0; }
    t.honkT -= dt;
    const tgt = nodeXZ(t.ti, t.tj);
    const remain = (tgt.x - t.cx) * t.d[0] + (tgt.z - t.cz) * t.d[1];
    const step = t.v * dt;
    if (step >= remain) {
      t.cx = tgt.x; t.cz = tgt.z;
      const opts = DIRS.filter(([dx, dz]) => !(dx === -t.d[0] && dz === -t.d[1]) && t.ti + dx * 4 >= 0 && t.ti + dx * 4 < city.NX && t.tj + dz * 4 >= 0 && t.tj + dz * 4 < city.NZ);
      const nd = opts.length ? pick(opts) : [-t.d[0], -t.d[1]];
      t.d = nd; t.ti += nd[0] * 4; t.tj += nd[1] * 4;
    } else { t.cx += t.d[0] * step; t.cz += t.d[1] * step; }
    const nrx = -t.d[1], nrz = t.d[0];
    t.x = t.cx + nrx * t.lat; t.z = t.cz + nrz * t.lat;
    const ta = Math.atan2(t.d[0], t.d[1]);
    t.a += angDiff(t.a, ta) * Math.min(1, dt * 7);
    t.mesh.position.x = damp(t.mesh.position.x, t.x, 9, dt);
    t.mesh.position.z = damp(t.mesh.position.z, t.z, 9, dt);
    t.mesh.rotation.y = t.a;
  }
}

/* ---------- dépanneuse du joueur ---------- */
function newTruck() {
  const mesh = makeTruck('#ffc21a'); scene.add(mesh);
  const d = city.depot;
  const t = { mesh, x: d.x, z: d.z + 6, a: 0, v: 0, vx: 0, vz: 0, steer: 0, cars: [], winch: 0, flash: 0 };
  if (L.night) {
    const sl = new THREE.SpotLight(0xfff1c8, 60, 45, .55, .5, 1.2); sl.position.set(0, 1.6, 3.6); sl.target.position.set(0, 0, 14);
    mesh.add(sl, sl.target);
    const pl = new THREE.PointLight(0xffd59a, 18, 30, 1.4); pl.position.set(0, 6, 0); mesh.add(pl);
  }
  return t;
}
const capacity = () => U('bed') ? 2 : 1;
function hitchOf(t) { const fx = Math.sin(t.a), fz = Math.cos(t.a); return { x: t.x - fx * 3.4, z: t.z - fz * 3.4 }; }

function circlePush(px, pz, r, cb) {
  // retourne la poussée pour sortir le cercle des colliders
  let mx = 0, mz = 0, hit = false;
  for (const b of city.cols) {
    const qx = clamp(px, b.x0, b.x1), qz = clamp(pz, b.z0, b.z1);
    let dx = px - qx, dz = pz - qz; const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      let d = Math.sqrt(d2), nx, nz, pen;
      if (d < 1e-4) {
        const l = px - b.x0, rr = b.x1 - px, t = pz - b.z0, bb = b.z1 - pz, m = Math.min(l, rr, t, bb);
        nx = m === l ? -1 : m === rr ? 1 : 0; nz = m === t ? -1 : m === bb ? 1 : 0; pen = m + r;
      } else { nx = dx / d; nz = dz / d; pen = r - d; }
      mx += nx * pen; mz += nz * pen; px += nx * pen; pz += nz * pen; hit = true;
    }
  }
  // limites de la carte
  const x0 = city.ox + 1, x1 = city.ox + city.W - 1, z0 = city.oz + 1, z1 = city.oz + city.H - 1;
  if (px < x0 + r) { mx += x0 + r - px; hit = true; } if (px > x1 - r) { mx -= px - (x1 - r); hit = true; }
  if (pz < z0 + r) { mz += z0 + r - pz; hit = true; } if (pz > z1 - r) { mz -= pz - (z1 - r); hit = true; }
  return hit ? [mx, mz] : null;
}
function updateTruck(t, dt) {
  const eng = U('engine'), tires = U('tires');
  const load = t.cars.length;
  const maxV = (14 + eng * 3.2) * (1 - .1 * load), acc = 11 + eng * 3.5;
  let thr = 0, brk = 0;
  if (input.up) thr = 1;
  if (input.down) { if (t.v > .8) brk = 1; else thr = -1; }
  if (thr > 0) t.v += acc * dt * (t.v < 0 ? 2.5 : 1);
  else if (thr < 0) t.v -= acc * .75 * dt;
  if (brk) t.v -= 32 * dt;
  if (!thr && !brk) t.v = damp(t.v, 0, 1.3, dt);
  t.v = clamp(t.v, -7, maxV);
  const st = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  t.steer = damp(t.steer, st, 10, dt);
  const sp = Math.abs(t.v);
  const turn = t.steer * (1.75 + .4 * tires) * clamp(sp / 4, 0, 1) * (1 - clamp((sp - 12) / 30, 0, .3)) * Math.sign(t.v || 1);
  t.a += turn * dt;
  const fx = Math.sin(t.a), fz = Math.cos(t.a);
  const k = clamp((6 + 2.5 * tires) * dt, 0, 1);
  t.vx = lerp(t.vx, fx * t.v, k); t.vz = lerp(t.vz, fz * t.v, k);
  t.x += t.vx * dt; t.z += t.vz * dt;
  // collisions décor
  let impact = 0;
  for (const off of [1.8, -1.6]) {
    const p = circlePush(t.x + fx * off, t.z + fz * off, 1.35);
    if (p) {
      t.x += p[0]; t.z += p[1];
      const l = Math.hypot(p[0], p[1]) || 1, nx = p[0] / l, nz = p[1] / l;
      const vn = t.vx * nx + t.vz * nz;
      if (vn < 0) { t.vx -= vn * nx * 1.25; t.vz -= vn * nz * 1.25; impact = Math.max(impact, -vn); }
    }
  }
  // collisions voitures garées / fourrière
  const solids = [];
  for (const c of cars) if ((c.state === 'parked' || c.state === 'lot' || c.state === 'leaving') && !c.anim) {
    const cfx = Math.sin(c.a), cfz = Math.cos(c.a);
    solids.push([c.x + cfx * 1.1, c.z + cfz * 1.1, 1.05], [c.x - cfx * 1.1, c.z - cfz * 1.1, 1.05]);
  }
  for (const tr of traffic) { const tfx = Math.sin(tr.a), tfz = Math.cos(tr.a); solids.push([tr.x + tfx * 1.1, tr.z + tfz * 1.1, 1.05, tr], [tr.x - tfx * 1.1, tr.z - tfz * 1.1, 1.05, tr]); }
  if (aiTruck && t !== aiTruck) solids.push([aiTruck.x, aiTruck.z, 1.6]);
  let hitTraffic = null;
  for (const off of [1.8, -1.6]) {
    let px = t.x + fx * off, pz = t.z + fz * off;
    for (const [sx, sz, sr, tr] of solids) {
      const dx = px - sx, dz = pz - sz, d = Math.hypot(dx, dz), m = 1.35 + sr;
      if (d < m && d > 1e-4) {
        const nx = dx / d, nz = dz / d, pen = m - d;
        t.x += nx * pen; t.z += nz * pen; px += nx * pen; pz += nz * pen;
        const vn = t.vx * nx + t.vz * nz;
        if (vn < 0) { t.vx -= vn * nx * 1.3; t.vz -= vn * nz * 1.3; impact = Math.max(impact, -vn); if (tr) hitTraffic = tr; }
      }
    }
  }
  t.v = t.vx * fx + t.vz * fz;
  if (impact > 3.5) {
    Snd.thud(clamp(impact / 12, .3, 1)); shake = Math.min(.5, impact * .04); sparks(t.x + fx * 2, 1, t.z + fz * 2);
    if (hitTraffic && impact > 4 && G_.hitCD <= 0 && t === truck) {
      G_.hitCD = 1.5; earn(-30, 'Accrochage'); toast('Accrochage ! −30 €', 'bad');
    }
  }
  // remorquage
  const hit = hitchOf(t);
  t.cars.forEach((c, idx) => {
    if (c.anim) return;
    if (capacity() === 2 && idx === 0 && t.cars.length >= 1 && c.onBed) {
      c.x = t.x - fx * 1.35; c.z = t.z - fz * 1.35; c.a = t.a; c.y = 1.05; c.tilt = 0;
    } else {
      let dx = hit.x - c.x, dz = hit.z - c.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      c.x = hit.x - dx * 2.25; c.z = hit.z - dz * 2.25; c.a = Math.atan2(dx, dz); c.y = .25; c.tilt = -.13;
      const p = circlePush(c.x, c.z, 1.1); if (p) { c.x += p[0] * .8; c.z += p[1] * .8; }
    }
  });
  // mesh
  t.mesh.position.set(t.x, 0, t.z);
  t.mesh.rotation.y = t.a;
  t.mesh.rotation.z = damp(t.mesh.rotation.z, -t.steer * clamp(sp / 16, 0, 1) * .05, 8, dt);
  const ud = t.mesh.userData;
  t.flash += dt;
  const on = t.cars.length > 0 || t.siren > 0;
  ud.lights[0].visible = on ? Math.sin(t.flash * 12) > 0 : true;
  ud.lights[1].visible = on ? Math.sin(t.flash * 12) <= 0 : true;
  if (t.siren > 0) { t.siren -= dt; ud.lights[0].material = BASIC(Math.sin(t.flash * 12) > 0 ? '#ff2d2d' : '#2d6bff'); ud.lights[1].material = ud.lights[0].material; }
  else if (t === truck) { ud.lights[0].material = BASIC('#ff9d00'); ud.lights[1].material = BASIC('#ff9d00'); }
  ud.boom.rotation.x = damp(ud.boom.rotation.x, t.cars.length ? .12 : 0, 5, dt);
}

/* ---------- action principale (Espace) ---------- */
function inDepot(x, z) { const b = city.depot.inside; return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; }
function action() {
  if (mode !== 'play' || G_.ended) return;
  if (G_.dialog) return;
  const t = truck, d = city.depot;
  if (inDepot(t.x, t.z)) {
    const carried = t.cars.filter(c => !c.anim);
    const wreck = carried.find(c => c.abandoned);
    if (wreck && dist(t.x, t.z, d.crusher.x, d.crusher.z) < d.crusher.r + 3.2) {
      if (d.crusher.busy) { toast('La presse tourne déjà…'); return; }
      t.cars = t.cars.filter(c => c !== wreck);
      crushCar(wreck, true);
      return;
    }
    const toDrop = carried.filter(c => !c.abandoned);
    if (toDrop.length) { dropCars(t, toDrop); return; }
    if (wreck) { toast('Amène l\'épave sur la presse orange', 'y'); return; }
    if (t.cars.length < capacity()) {
      const cand = cars.filter(c => c.state === 'lot' && c.abandoned && !c.anim && !c.crushing)
        .map(c => [c, dist(c.x, c.z, t.x, t.z)]).filter(([, dd]) => dd < 11).sort((a, b) => a[1] - b[1])[0];
      if (cand) { hookCar(t, cand[0], true); return; }
      if (cars.some(c => c.state === 'lot' && c.abandoned)) toast('Approche-toi d\'une épave pour l\'accrocher', 'y');
      else toast('Rien à faire ici. Va chercher des voitures mal garées !');
    }
    return;
  }
  if (t.cars.length >= capacity()) { toast(capacity() > 1 ? 'Plateau plein : retour à la fourrière !' : 'Déjà une voiture au crochet : retour à la fourrière !', 'y'); return; }
  if (Math.abs(t.v) > 6) { toast('Ralentis pour accrocher', 'y'); return; }
  const h = hitchOf(t), range = U('winch') ? 6.2 : 4.4;
  let best = null, bd = 1e9;
  for (const c of cars) {
    if (c.state !== 'parked' || c.anim || (c.pop !== undefined && c.pop < 1)) continue;
    const dd = Math.min(dist(c.x, c.z, h.x, h.z), dist(c.x, c.z, t.x, t.z) + 1.5);
    if (dd < range + 1.2 && dd < bd) { bd = dd; best = c; }
  }
  if (!best) { toast('Approche l\'arrière de ta dépanneuse d\'une voiture', 'y'); return; }
  if (!best.illegal) {
    earn(-60, 'Abus'); G_.penalties += 60; Snd.bad(); shake = .2;
    toast('Cette voiture est en règle ! Abus de pouvoir −60 €', 'bad');
    best.flashBad = .8;
    return;
  }
  hookCar(t, best, false);
}
function hookCar(t, c, wreck) {
  if (c.spot) { c.spot.car = null; c.spot = null; }
  if (c.slot) { c.slot.car = null; c.slot = null; }
  disposeMarker(c);
  if (c.claimed && c.claimed !== t) c.claimed.target = null;
  c.claimed = t;
  c.state = 'towed';
  c.onBed = capacity() === 2 && t.cars.length === 0;
  t.cars.push(c);
  const dur = U('winch') ? .25 : .75;
  c.anim = { t: 0, dur, from: { x: c.x, z: c.z, a: c.a, y: c.y || 0 }, follow: t };
  if (t === truck) {
    Snd.hook();
    if (!wreck) toast(`${VIOL[c.illegal].label} · ${c.fee} € à la dépose`, 'y');
    if (G_.tutoStep === 1) tutoNext();
  }
}
function dropCars(t, list) {
  let dropped = 0;
  for (const c of list) {
    const slot = enabledSlots().filter(s => !s.car).sort((a, b) => dist(a.x, a.z, t.x, t.z) - dist(b.x, b.z, t.x, t.z))[0];
    if (!slot) {
      if (t === truck) { toast('Fourrière pleine ! Rends des voitures ou écrase des épaves.', 'bad'); Snd.bad(); }
      break;
    }
    t.cars = t.cars.filter(o => o !== c);
    slot.car = c; c.slot = slot; c.state = 'lot'; c.onBed = false; c.claimed = null;
    c.anim = { t: 0, dur: .7, from: { x: c.x, z: c.z, a: c.a, y: c.y }, to: { x: slot.x, z: slot.z, a: slot.a, y: .2 } };
    c.lotT = 0; c.owner = null;
    c.ownerAt = R() < L.pOwner ? 5 + R() * 22 : null;
    c.abandonAt = L.abandon;
    const fee = c.fee || 90;
    earn(fee, VIOL[c.illegal] ? VIOL[c.illegal].label : 'Remorquage', c.x, c.z);
    G_.tows++; dropped++;
  }
  if (dropped) { Snd.drop(); if (t === truck && G_.tutoStep === 3) tutoNext(); }
}
function crushCar(c, byPlayer) {
  const cr = city.depot.crusher;
  cr.busy = true; c.state = 'crushing'; c.crushing = true; c.claimed = null;
  if (c.slot) { c.slot.car = null; c.slot = null; }
  c.anim = { t: 0, dur: .7, from: { x: c.x, z: c.z, a: c.a, y: c.y || 0 }, to: { x: cr.x, z: cr.z, a: c.a, y: .35 } };
  c.crushT = 0;
}
function updateCrusher(dt) {
  const cr = city.depot.crusher;
  const c = cars.find(o => o.state === 'crushing');
  if (!c) { cr.plate.position.y = damp(cr.plate.position.y, 6, 3, dt); cr.piston.scale.y = 1; cr.piston.position.y = 6.8; return; }
  if (c.anim) return;
  c.crushT += dt;
  const k = clamp((c.crushT - .2) / .45, 0, 1);
  cr.plate.position.y = lerp(6, 1.25 + .25, k);
  cr.piston.scale.y = 1 + k * 4.6; cr.piston.position.y = 6.8 - k * 2.3;
  c.mesh.scale.set(1 + k * .08, 1 - k * .7, 1 + k * .05);
  if (c.crushT > .2 && !c.crushedSnd) { c.crushedSnd = true; Snd.crush(); shake = .25; }
  if (c.crushT > 1.1) {
    const v = 120 + ((R() * 90) | 0);
    earn(v, 'Ferraille', cr.x, cr.z); G_.crushes++;
    for (let i = 0; i < 14; i++) sparks(cr.x + (R() - .5) * 4, 1, cr.z + (R() - .5) * 4);
    removeCar(c); cr.busy = false;
  }
}

/* ---------- argent / objectifs ---------- */
function earn(n, why, x, z) {
  G_.money += n;
  if (n > 0) Snd.cash();
  const p = x !== undefined ? [x, 2.5, z] : [truck.x, 3, truck.z];
  floatText(p, (n > 0 ? '+' : '−') + Math.abs(Math.round(n)) + ' €', n > 0 ? '' : 'bad');
  checkObjective();
}
function objValue() { const [k] = L.obj; return k === 'money' ? G_.money : k === 'tows' ? G_.tows : k === 'crush' ? G_.crushes : G_.serves; }
function objText() {
  const [k, n] = L.obj, v = Math.max(0, objValue());
  return k === 'money' ? `Gagner ${fmt(n)} · ${fmt(v)}` : k === 'tows' ? `Ramener ${n} voitures · ${Math.min(v, n)}/${n}` : k === 'crush' ? `Écraser ${n} épaves · ${Math.min(v, n)}/${n}` : `Encaisser ${n} proprios · ${Math.min(v, n)}/${n}`;
}
function checkObjective() {
  if (!G_.objDone && objValue() >= L.obj[1]) { G_.objDone = true; Snd.good(); toast('Objectif rempli ! Continue pour les étoiles', 'good'); }
}

/* ---------- proprios ---------- */
function spawnOwner(c) {
  const d = city.depot;
  const r = R(), [pc, pa] = L.mood;
  const type = r < pc ? 'calm' : r < pc + pa ? 'angry' : 'fraud';
  const mesh = makePerson(pick(['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316']));
  mesh.userData.icon.material = spriteMat(TEX.mood[type === 'calm' ? 0 : type === 'angry' ? 1 : 2]);
  scene.add(mesh);
  const p = { mesh, type, car: c, x: d.gate.x + (R() - .5) * 3, z: d.gate.z - 4, state: type === 'fraud' ? 'run' : 'walk', patience: 30, maxPat: 30, name: pick(NAMES), walk: 0, quote: null };
  c.owner = p;
  people.push(p);
  if (type === 'fraud' && G_.tutoStep < 0) toast('Un proprio rentre en douce ! Fonce-lui dessus', 'bad');
}
function queue() { return people.filter(p => p.state === 'queue' || p.state === 'walk' && p.target === 'queue'); }
function queuePos(i) { const q = city.depot.queue0; return { x: q.x - (i > 0 ? .3 : 0), z: q.z - i * 1.6 }; }
function updatePeople(dt) {
  const d = city.depot;
  const q = people.filter(p => p.state === 'walk' || p.state === 'queue');
  q.forEach((p, i) => { p.qi = i; });
  for (const p of [...people]) {
    let tx, tz, speed = 3.4;
    if (p.state === 'walk' || p.state === 'queue') {
      const qp = queuePos(p.qi);
      // passe par l'entrée avant de rejoindre la file
      if (p.z > d.gateIn.z + 1 && Math.abs(p.x - d.gate.x) > .5 && p.state === 'walk') { tx = d.gate.x; tz = d.gateIn.z; }
      else { tx = qp.x; tz = qp.z; }
      if (p.state === 'walk' && dist(p.x, p.z, qp.x, qp.z) < .3) p.state = 'queue';
      if (p.state === 'queue') {
        p.patience -= dt * (p.qi === 0 ? 1 : .5);
        const ratio = p.patience / p.maxPat;
        p.mesh.userData.icon.material.color.setRGB(1, .4 + .6 * ratio, .4 + .6 * ratio);
        if (p.patience <= 0) { leaveAngry(p); continue; }
      }
    } else if (p.state === 'run') {
      speed = 4.3;
      if (!p.car || p.car.state !== 'lot') { p.state = 'exit'; continue; }
      if (p.z > d.gateIn.z + 1 && p.x !== d.gate.x) { tx = d.gate.x; tz = d.gateIn.z; } else { tx = p.car.x + 1.6; tz = p.car.z + 1.5; }
      if (dist(p.x, p.z, p.car.x + 1.6, p.car.z + 1.5) < .5) {
        // il a atteint sa voiture : il s'enfuit
        toast(`${p.name} s'est enfui avec sa voiture sans payer !`, 'bad'); Snd.bad();
        releaseCar(p.car); removePerson(p); continue;
      }
      const tr = truck;
      const fx = Math.sin(tr.a), fz = Math.cos(tr.a);
      if (dist(p.x, p.z, tr.x + fx * 1.8, tr.z + fz * 1.8) < 2.2 || dist(p.x, p.z, tr.x - fx * 1.6, tr.z - fz * 1.6) < 2.2) {
        p.state = 'walk'; p.type = 'caught'; p.patience = 30; p.mesh.userData.icon.material = spriteMat(TEX.mood[3]);
        toast('Pris la main dans le sac ! Direction le guichet', 'good'); Snd.good(); shake = .15;
        continue;
      }
    } else if (p.state === 'exit' || p.state === 'paid') {
      tx = d.gate.x; tz = d.gate.z + 3; speed = p.state === 'exit' ? 4 : 3;
      if (p.z > d.gateIn.z + 1) tx = d.gate.x + (p.state === 'exit' ? 3 : -3);
      if (dist(p.x, p.z, tx, tz) < .6) { removePerson(p); continue; }
    }
    if (tx !== undefined) {
      const dx = tx - p.x, dz = tz - p.z, dd = Math.hypot(dx, dz);
      if (dd > .05) {
        const s = Math.min(dd, speed * dt);
        p.x += dx / dd * s; p.z += dz / dd * s;
        p.mesh.rotation.y = Math.atan2(dx, dz);
        p.walk += dt * speed * 3;
      }
      const sw = dd > .05 ? Math.sin(p.walk) * .5 : 0;
      p.mesh.userData.armL.rotation.x = sw; p.mesh.userData.armR.rotation.x = -sw;
      if (p.type === 'angry' && p.state === 'queue') p.mesh.userData.armR.rotation.x = -2.6 + Math.sin(performance.now() / 120) * .4;
    }
    p.mesh.position.set(p.x, .2 + (p.state === 'run' ? Math.abs(Math.sin(p.walk)) * .15 : 0), p.z);
    p.mesh.userData.icon.position.y = 2.75 + Math.sin(performance.now() / 300 + p.x) * .08;
  }
}
function removePerson(p) { scene.remove(p.mesh); people = people.filter(o => o !== p); if (G_.dialog && G_.dialog.p === p) closeDialog(); }
function leaveAngry(p) {
  toast(`${p.name} en a eu marre d'attendre. Sa voiture devient une épave.`, 'bad'); Snd.bad();
  if (p.car && p.car.state === 'lot') { makeAbandoned(p.car); p.car.owner = null; }
  p.state = 'exit'; p.mesh.userData.icon.material = spriteMat(TEX.mood[1]);
  if (G_.dialog && G_.dialog.p === p) closeDialog();
}
function garde(c) { return Math.round(90 + Math.min(c.lotT, 60) * 2); }
function releaseCar(c) {
  if (c.slot) { c.slot.car = null; c.slot = null; }
  c.state = 'leaving'; c.owner = null;
  const d = city.depot;
  c.path = [{ x: c.x, z: c.z + 5 }, { x: d.gate.x - 1.5, z: d.gateIn.z }, { x: d.gate.x - LANE, z: d.gate.z }, { x: d.gate.x - LANE - 40, z: d.gate.z }];
  c.pi = 0;
}
function resolveOwner(p, choice, auto) {
  const c = p.car, fee = garde(c);
  let paid = 0, msg = '', ok = true;
  if (p.type === 'calm') { paid = choice === 2 ? Math.round(fee * .7) : fee; msg = choice === 2 ? 'Merci, c\'est gentil !' : 'Bonne journée…'; }
  else if (p.type === 'caught') { paid = fee + 60; msg = 'Ok, ok… je paie.'; }
  else if (p.type === 'angry') {
    if (choice === 2) { paid = Math.round(fee * .7); msg = 'Bon… ça va pour cette fois.'; }
    else if (R() < .5) { paid = fee; msg = 'Voilà vos sous. Voleurs !'; }
    else { ok = false; msg = 'Je reviendrai avec mon avocat !'; }
  }
  if (ok) {
    earn(paid, 'Frais de garde', d0().window.x - 1, d0().window.z);
    G_.serves++; releaseCar(c); p.state = 'paid';
    if (!auto && G_.tutoStep === 4) tutoNext();
  } else {
    toast(`${p.name} part sans payer. Sa voiture devient une épave.`, 'bad'); Snd.bad();
    makeAbandoned(c); c.owner = null; p.state = 'exit';
  }
  floatText([p.x, 3.4, p.z], msg, ok ? 'good' : 'bad', 1.8, 15);
}
const d0 = () => city.depot;
function updateLot(dt) {
  for (const c of cars) {
    if (c.state !== 'lot' || c.anim) continue;
    c.lotT += dt;
    if (!c.abandoned && !c.owner && c.ownerAt !== null && c.lotT > c.ownerAt) spawnOwner(c);
    if (!c.abandoned && !c.owner && c.ownerAt === null && c.lotT > c.abandonAt) makeAbandoned(c);
    if (c.wreckIcon) c.wreckIcon.position.y = 3.6 + Math.sin(performance.now() / 250 + c.x) * .12;
  }
  // voitures qui repartent
  for (const c of [...cars]) {
    if (c.state !== 'leaving') continue;
    const tg = c.path[c.pi]; if (!tg) { removeCar(c); continue; }
    const dx = tg.x - c.x, dz = tg.z - c.z, dd = Math.hypot(dx, dz);
    c.lv = Math.min((c.lv || 0) + dt * 6, 8);
    if (dd < .6) c.pi++;
    else { const s = Math.min(dd, c.lv * dt); c.x += dx / dd * s; c.z += dz / dd * s; c.a += angDiff(c.a, Math.atan2(dx, dz)) * Math.min(1, dt * 6); }
    if (c.pi >= c.path.length) removeCar(c);
  }
  // guichetier
  const front = people.find(p => p.state === 'queue' && p.qi === 0);
  if (front && U('clerk') && !(G_.dialog && G_.dialog.p === front)) {
    front.clerkT = (front.clerkT || 0) + dt;
    if (front.clerkT > 3.2) resolveOwner(front, front.type === 'angry' ? 2 : 1, true);
  }
  // ferrailleur
  if (U('scrap')) {
    G_.scrapT -= dt;
    if (G_.scrapT <= 0 && !city.depot.crusher.busy) {
      const w = cars.find(c => c.state === 'lot' && c.abandoned && !c.anim);
      if (w) crushCar(w, false);
      G_.scrapT = 7;
    }
  }
}
function updateDialog(dt) {
  const d = city.depot, t = truck;
  const onPad = dist(t.x, t.z, d.pad.x, d.pad.z) < d.pad.r + .8 && Math.abs(t.v) < 4;
  const front = people.find(p => p.state === 'queue' && p.qi === 0);
  d.padMesh.material.opacity = front ? .3 + .25 * Math.abs(Math.sin(performance.now() / 300)) : .18;
  if (G_.dialog) {
    if (!onPad || !people.includes(G_.dialog.p) || G_.dialog.p.state !== 'queue') { closeDialog(); return; }
    const p = G_.dialog.p;
    $('dPat').style.width = clamp(p.patience / p.maxPat * 100, 0, 100) + '%';
    return;
  }
  if (onPad && front) openDialog(front);
}
function openDialog(p) {
  G_.dialog = { p };
  if (!p.quote) p.quote = pick(QUOTES[p.type === 'caught' ? 'caught' : p.type === 'angry' ? 'angry' : 'calm']);
  const fee = garde(p.car);
  const col = p.type === 'calm' ? '#16a34a' : p.type === 'angry' ? '#dc2626' : '#ca8a04';
  const moodTxt = p.type === 'calm' ? 'Calme' : p.type === 'angry' ? 'Énervé' : 'Pris en flag';
  const el = $('dialog');
  el.innerHTML = `<div class="who"><i style="background:${col}"></i>${p.name} · ${moodTxt}</div>
    <div class="q">« ${p.quote} »</div>
    <div class="fee">Frais de fourrière : <b>${fmt(fee)}</b>${p.type === 'caught' ? ' + 60 € d\'amende' : ''}${p.type === 'angry' ? ' · il peut partir sans payer si tu forces' : ''}</div>
    <div class="ch"><button class="a" id="dA"><kbd>1</kbd>Encaisser ${fmt(p.type === 'caught' ? fee + 60 : fee)}</button>
    ${p.type === 'caught' ? '' : `<button id="dB"><kbd>2</kbd>Geste commercial · ${fmt(fee * .7)}</button>`}</div>
    <div class="pat"><i id="dPat"></i></div>`;
  el.classList.remove('hidden');
  $('dA').onclick = () => chooseDialog(1);
  if ($('dB')) $('dB').onclick = () => chooseDialog(2);
  Snd.click();
}
function chooseDialog(n) {
  if (!G_.dialog) return;
  const p = G_.dialog.p;
  if (n === 2 && p.type === 'caught') return;
  closeDialog();
  resolveOwner(p, n, false);
}
function closeDialog() { G_.dialog = null; $('dialog').classList.add('hidden'); }

/* ---------- dépanneur IA (embauche) ---------- */
function newAiTruck() {
  const mesh = makeTruck('#5aa9ff', true); scene.add(mesh);
  const d = city.depot;
  return { mesh, x: d.gate.x + 4, z: d.gate.z, a: Math.PI / 2, v: 0, cars: [], target: null, path: [], state: 'idle', wait: 0, ai: true, flash: 0 };
}
function nearestNode(x, z) {
  const i = clamp(Math.round((x - city.ox - C / 2) / (4 * C)) * 4, 0, city.NX - 1);
  const j = clamp(Math.round((z - city.oz - C / 2) / (4 * C)) * 4, 0, city.NZ - 1);
  return [i, j];
}
function roadAxis(x, z) {
  // sur quelle route est ce point ? renvoie la case de route la plus proche
  const fi = (x - city.ox) / C - .5, fj = (z - city.oz) / C - .5;
  const ri = Math.round(fi / 4) * 4, rj = Math.round(fj / 4) * 4;
  return Math.abs(fi - ri) < Math.abs(fj - rj) ? { v: true, i: clamp(ri, 0, city.NX - 1) } : { v: false, j: clamp(rj, 0, city.NZ - 1) };
}
function route(fx, fz, tx, tz) {
  const pts = [];
  const a = roadAxis(fx, fz), b = roadAxis(tx, tz);
  // projette sur la route de départ, avance jusqu'au nœud le plus proche de la cible
  let cxp, czp;
  if (a.v) { cxp = city.cx(a.i); czp = fz; } else { cxp = fx; czp = city.cz(a.j); }
  pts.push({ x: cxp, z: czp });
  let ni, nj;
  if (a.v) { ni = a.i; nj = nearestNode(cxp, tz)[1]; } else { nj = a.j; ni = nearestNode(tx, czp)[0]; }
  // nœud de départ sur l'axe
  pts.push(nodeXZ(ni, nj));
  // nœud d'arrivée : sur la route de la cible
  let ei, ej;
  if (b.v) { ei = b.i; ej = nearestNode(tx, tz)[1]; } else { ej = b.j; ei = nearestNode(tx, tz)[0]; }
  if (ni !== ei) pts.push(nodeXZ(ei, nj));
  if (nj !== ej) pts.push(nodeXZ(ei, ej));
  if (b.v) pts.push({ x: city.cx(b.i), z: tz }); else pts.push({ x: tx, z: city.cz(b.j) });
  return pts;
}
function updateAi(t, dt) {
  const d = city.depot;
  t.flash += dt;
  if (t.state === 'idle') {
    t.wait -= dt;
    if (t.wait <= 0) {
      const cand = cars.filter(c => c.state === 'parked' && c.illegal && !c.claimed && (c.pop === undefined || c.pop >= 1))
        .sort((a, b) => dist(a.x, a.z, t.x, t.z) - dist(b.x, b.z, t.x, t.z))[0];
      if (cand && enabledSlots().some(s => !s.car)) {
        cand.claimed = t; t.target = cand; t.path = route(t.x, t.z, cand.x, cand.z); t.state = 'go';
      } else t.wait = 1.5;
    }
  }
  if (t.state === 'go' && (!t.target || t.target.state !== 'parked' || t.target.claimed !== t)) { t.target = null; t.state = 'idle'; t.wait = .5; }
  if (t.path.length) {
    const tg = t.path[0];
    const dx = tg.x - t.x, dz = tg.z - t.z, dd = Math.hypot(dx, dz);
    t.v = damp(t.v, 10, 2, dt);
    if (dd < .8) t.path.shift();
    else {
      const s = Math.min(dd, t.v * dt); t.x += dx / dd * s; t.z += dz / dd * s;
      t.a += angDiff(t.a, Math.atan2(dx, dz)) * Math.min(1, dt * 6);
    }
  } else {
    t.v = 0;
    if (t.state === 'go' && t.target) {
      t.wait += dt;
      if (t.wait > 1.2) { t.wait = 0; hookCar(t, t.target, false); t.target = null; t.state = 'back'; t.path = route(t.x, t.z, d.gate.x, d.gate.z); t.path.push({ x: d.gate.x, z: d.gateIn.z - 2 }, { x: d.x + 2, z: d.z + 3 }); }
    } else if (t.state === 'back') {
      dropCars(t, [...t.cars]);
      if (t.cars.length) { t.wait += dt; return finishAiMesh(t, dt); }
      t.state = 'out'; t.path = [{ x: d.gate.x, z: d.gateIn.z }, { x: d.gate.x + 3, z: d.gate.z }];
    } else if (t.state === 'out') { t.state = 'idle'; t.wait = 1; }
  }
  finishAiMesh(t, dt);
}
function finishAiMesh(t, dt) {
  const hit = hitchOf(t);
  for (const c of t.cars) {
    if (c.anim) continue;
    let dx = hit.x - c.x, dz = hit.z - c.z; const dd = Math.hypot(dx, dz) || 1; dx /= dd; dz /= dd;
    c.x = hit.x - dx * 2.25; c.z = hit.z - dz * 2.25; c.a = Math.atan2(dx, dz); c.y = .25; c.tilt = -.13;
  }
  t.mesh.position.set(t.x, 0, t.z); t.mesh.rotation.y = t.a;
  const ud = t.mesh.userData;
  ud.lights[0].visible = Math.sin(t.flash * 10) > 0; ud.lights[1].visible = !ud.lights[0].visible;
  ud.boom.rotation.x = damp(ud.boom.rotation.x, t.cars.length ? .12 : 0, 5, dt);
}

/* ---------- employés visibles ---------- */
function placeStaff() {
  const d = city.depot;
  if (U('clerk')) { clerk = makePerson('#ffc21a'); clerk.userData.icon.visible = false; clerk.position.set(d.clerkPos.x, .2, d.clerkPos.z); clerk.rotation.y = -Math.PI / 2; scene.add(clerk); }
  if (U('scrap')) { scrapper = makePerson('#f97316'); scrapper.userData.icon.visible = false; scrapper.position.set(d.crusher.x + 4.5, .2, d.crusher.z - 4); scrapper.rotation.y = -Math.PI / 2; scene.add(scrapper); }
}

/* ============================ EFFETS ============================ */
let fx = [];
function sparks(x, y, z) {
  const m = part(G.box, BASIC(pick(['#ffd166', '#ffb703', '#ffffff'])), .18, .18, .18, x, y, z, scene, false);
  fx.push({ m, vx: (R() - .5) * 8, vy: 3 + R() * 5, vz: (R() - .5) * 8, life: .5 + R() * .3 });
}
function updateFx(dt) {
  for (const f of fx) { f.life -= dt; f.vy -= 18 * dt; f.m.position.x += f.vx * dt; f.m.position.y = Math.max(.1, f.m.position.y + f.vy * dt); f.m.position.z += f.vz * dt; }
  fx = fx.filter(f => { if (f.life <= 0) { scene.remove(f.m); return false; } return true; });
}
const floats = [];
const _v = new THREE.Vector3();
function floatText(p, txt, cls = '', life = 1.3, size) {
  const el = document.createElement('div'); el.className = 'ft ' + cls; el.textContent = txt;
  if (size) el.style.fontSize = size + 'px';
  $('floats').appendChild(el); floats.push({ el, p: [...p], t: 0, life });
}
function updateFloats(dt) {
  for (const f of floats) {
    f.t += dt; _v.set(f.p[0], f.p[1] + f.t * 2.2, f.p[2]).project(camera);
    f.el.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; f.el.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px';
    f.el.style.opacity = clamp((f.life - f.t) / .4, 0, 1);
  }
  for (let i = floats.length - 1; i >= 0; i--) if (floats[i].t > floats[i].life) { floats[i].el.remove(); floats.splice(i, 1); }
}
function toast(txt, cls = '') {
  const box = $('toasts');
  if (box.children.length > 3) box.firstChild.remove();
  const el = document.createElement('div'); el.className = 'toast ' + cls; el.textContent = txt; box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2300); setTimeout(() => el.remove(), 2600);
}

/* flèche de guidage */
const arrow = (() => {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); shape.moveTo(0, 1.4); shape.lineTo(1, 0); shape.lineTo(.38, 0); shape.lineTo(.38, -1); shape.lineTo(-.38, -1); shape.lineTo(-.38, 0); shape.lineTo(-1, 0); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: .25, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, BASIC('#ffc21a', { transparent: true, opacity: .92, depthTest: false })); m.renderOrder = 8; g.add(m);
  return g;
})();
scene.add(arrow);
function guideTarget() {
  const d = city.depot, t = truck;
  if (t.cars.some(c => c.abandoned)) return { x: d.crusher.x, z: d.crusher.z };
  if (t.cars.length) return { x: d.x, z: d.z + 4 };
  const front = people.find(p => p.state === 'queue' && p.qi === 0);
  if (front && !U('clerk')) return { x: d.pad.x, z: d.pad.z };
  const fraud = people.find(p => p.state === 'run');
  if (fraud) return { x: fraud.x, z: fraud.z };
  let best = null, bd = 1e9;
  for (const c of cars) if (c.state === 'parked' && c.illegal && c.claimed !== aiTruck) { const dd = dist(c.x, c.z, t.x, t.z); if (dd < bd) { bd = dd; best = c; } }
  if (best) return { x: best.x, z: best.z };
  if (L.obj[0] === 'crush' && cars.some(c => c.state === 'lot' && c.abandoned)) return { x: d.x, z: d.z };
  return null;
}
function updateArrow(dt) {
  const tg = guideTarget();
  if (!tg || dist(tg.x, tg.z, truck.x, truck.z) < 7) { arrow.visible = false; return; }
  arrow.visible = true;
  const a = Math.atan2(tg.x - truck.x, tg.z - truck.z);
  arrow.position.set(truck.x + Math.sin(a) * 5.5, 4.2 + Math.sin(performance.now() / 200) * .15, truck.z + Math.cos(a) * 5.5);
  arrow.rotation.y = a + Math.PI;
  arrow.scale.setScalar(1.1);
}

/* ============================ MINIMAP ============================ */
const mini = $('mini'), mctx = mini.getContext('2d');
let miniBg = null;
function drawMiniBg() {
  const c = document.createElement('canvas'); c.width = c.height = 380; const g = c.getContext('2d');
  const s = 340 / Math.max(city.W, city.H), ox = (380 - city.W * s) / 2, oz = (380 - city.H * s) / 2;
  g.fillStyle = '#2a2e38'; g.fillRect(ox, oz, city.W * s, city.H * s);
  g.fillStyle = '#5b6170';
  for (let j = 0; j < city.NZ; j += 4) g.fillRect(ox, oz + j * C * s, city.W * s, C * s);
  for (let i = 0; i < city.NX; i += 4) g.fillRect(ox + i * C * s, oz, C * s, city.H * s);
  const d = city.depot; g.fillStyle = '#ffc21a';
  g.fillRect(ox + (d.x - 18 - city.ox) * s, oz + (d.z - 18 - city.oz) * s, 36 * s, 36 * s);
  miniBg = { c, s, ox, oz };
}
function drawMini() {
  if (!miniBg) return;
  const { c, s, ox, oz } = miniBg, g = mctx;
  g.clearRect(0, 0, 380, 380); g.drawImage(c, 0, 0);
  const P = (x, z) => [ox + (x - city.ox) * s, oz + (z - city.oz) * s];
  const blink = Math.sin(performance.now() / 160) > 0;
  for (const t of traffic) { const [x, z] = P(t.x, t.z); g.fillStyle = '#9aa0ad'; g.fillRect(x - 3, z - 3, 6, 6); }
  for (const c2 of cars) {
    if (c2.state === 'parked' && c2.illegal) { const [x, z] = P(c2.x, c2.z); g.fillStyle = c2.life < 8 && blink ? '#ffffff' : '#ff3b3b'; g.beginPath(); g.arc(x, z, 7, 0, 7); g.fill(); }
  }
  if (people.some(p => p.state === 'queue')) { const [x, z] = P(city.depot.pad.x, city.depot.pad.z); g.fillStyle = blink ? '#4ade80' : '#16181f'; g.beginPath(); g.arc(x, z, 9, 0, 7); g.fill(); }
  for (const p of people) if (p.state === 'run') { const [x, z] = P(p.x, p.z); g.fillStyle = '#9b5cff'; g.beginPath(); g.arc(x, z, 7, 0, 7); g.fill(); }
  if (aiTruck) { const [x, z] = P(aiTruck.x, aiTruck.z); g.fillStyle = '#5aa9ff'; g.beginPath(); g.arc(x, z, 7, 0, 7); g.fill(); }
  const [tx, tz] = P(truck.x, truck.z);
  g.save(); g.translate(tx, tz); g.rotate(-truck.a + Math.PI); g.fillStyle = '#ffffff'; g.strokeStyle = '#16181f'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
}

/* ============================ TUTO ============================ */
const TUTO = [
  'Conduis avec <kbd>↑ ↓ ← →</kbd> ou <kbd>ZQSD</kbd>',
  'Les voitures avec le panneau rouge sont mal garées. Mets l\'arrière de ta dépanneuse contre l\'une d\'elles et appuie sur <kbd>Espace</kbd>',
  'Accrochée ! Ramène-la à la fourrière : suis la flèche jaune',
  'Dans la fourrière, appuie sur <kbd>Espace</kbd> pour la déposer et encaisser l\'amende',
  'Un proprio va venir la chercher. Gare-toi sur le rond jaune devant le GUICHET pour encaisser',
  'Attention : les voitures sans panneau sont en règle. Si tu les embarques, c\'est toi qui paies !',
];
const TOUCH = matchMedia('(pointer:coarse)').matches;
function tutoShow() {
  const el = $('tuto');
  if (TOUCH) { TUTO[0] = 'Conduis avec les flèches à l\'écran'; TUTO[1] = TUTO[1].replace('<kbd>Espace</kbd>', '<kbd>ACTION</kbd>'); TUTO[3] = TUTO[3].replace('<kbd>Espace</kbd>', '<kbd>ACTION</kbd>'); }
  if (G_.tutoStep < 0 || G_.tutoStep >= TUTO.length) { el.classList.add('hidden'); return; }
  el.innerHTML = TUTO[G_.tutoStep]; el.classList.remove('hidden');
}
function tutoNext() { G_.tutoStep++; G_.tutoT = 0; Snd.good(); if (G_.tutoStep >= TUTO.length) { G_.tutoStep = -1; S.tuto = true; persist(); } tutoShow(); }
function updateTuto(dt) {
  if (G_.tutoStep < 0) return;
  G_.tutoT += dt;
  if (G_.tutoStep === 0 && dist(truck.x, truck.z, city.depot.x, city.depot.z + 6) > 14) tutoNext();
  else if (G_.tutoStep === 2 && inDepot(truck.x, truck.z)) tutoNext();
  else if (G_.tutoStep === 4 && G_.tutoT > 40) tutoNext();
  else if (G_.tutoStep === 5 && G_.tutoT > 7) tutoNext();
}

/* ============================ BOUCLE ============================ */
function startLevel(i) {
  lvIdx = i; L = LEVELS[i];
  clearWorld();
  city = buildCity(L, 1000 + i * 77);
  R = Math.random;
  setupSlots();
  applyAmbience(L.night);
  G_ = newGameState();
  truck = newTruck();
  aiTruck = U('driver') ? newAiTruck() : null;
  placeLegal(L.legal);
  spawnTraffic(L.traffic);
  placeStaff();
  for (let k = 0; k < Math.min(2, L.maxIll); k++) { const c = spawnIllegal(); if (c) { c.pop = 1; c.mesh.scale.setScalar(1); } }
  drawMiniBg();
  cam.x = truck.x; cam.z = truck.z;
  $('hLvl').textContent = `Quartier ${i + 1} · ${L.name}`;
  tutoShow();
  showScreen(null); $('hud').classList.remove('hidden');
  if (matchMedia('(pointer:coarse)').matches) $('touch').classList.add('active');
  mode = 'play';
  Snd.resume();
  toast(L.sub, 'y');
}
function clearWorld() {
  for (const c of cars) { scene.remove(c.mesh); disposeMarker(c); }
  for (const t of traffic) scene.remove(t.mesh);
  for (const p of people) scene.remove(p.mesh);
  for (const f of fx) scene.remove(f.m);
  if (truck) scene.remove(truck.mesh);
  if (aiTruck) scene.remove(aiTruck.mesh);
  if (clerk) scene.remove(clerk); if (scrapper) scene.remove(scrapper);
  cars = []; traffic = []; people = []; fx = []; truck = null; aiTruck = null; clerk = null; scrapper = null;
  floats.forEach(f => f.el.remove()); floats.length = 0;
  $('toasts').innerHTML = '';
  if (G_ && G_.dialog) closeDialog();
}
function applyAmbience(night) {
  const sky = night ? 0x0d1224 : 0xbfe3f5;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, night ? 50 : 110, night ? 150 : 260);
  hemi.intensity = night ? .7 : 1.6; hemi.color.set(night ? 0x7a8cc8 : 0xe8f2ff);
  sun.intensity = night ? .35 : 2.6; sun.color.set(night ? 0x8aa0ff : 0xfff0d8);
  renderer.toneMappingExposure = night ? 1.25 : 1.05;
}

function update(dt) {
  G_.t -= dt;
  G_.hitCD -= dt;
  if (G_.t <= 0) { G_.t = 0; endLevel(); return; }
  if (G_.t < 10 && Math.floor(G_.t) !== Math.floor(G_.t + dt)) Snd.tick();
  updateTruck(truck, dt);
  if (aiTruck) updateAi(aiTruck, dt);
  updateTraffic(dt);
  updateLot(dt);
  updatePeople(dt);
  updateCrusher(dt);
  updateDialog(dt);
  updateTuto(dt);
  // apparitions
  G_.spawnT -= dt;
  const nIll = cars.filter(c => c.state === 'parked' && c.illegal).length;
  if (G_.spawnT <= 0) { if (nIll < L.maxIll) spawnIllegal(); G_.spawnT = L.spawn * (.7 + R() * .6) * (G_.tutoStep >= 0 && G_.tutoStep < 4 ? 1.8 : 1); }
  // voitures : animations, durée de vie, rendu
  for (const c of [...cars]) {
    if (c.pop !== undefined && c.pop < 1) { c.pop = Math.min(1, c.pop + dt * 3); c.mesh.scale.setScalar(.01 + .99 * (1 - Math.pow(1 - c.pop, 3))); }
    if (c.anim) {
      const an = c.anim; an.t += dt; const k = clamp(an.t / an.dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
      let to = an.to;
      if (an.follow) {
        const t = an.follow, f2x = Math.sin(t.a), f2z = Math.cos(t.a);
        if (c.onBed) to = { x: t.x - f2x * 1.35, z: t.z - f2z * 1.35, a: t.a, y: 1.05 };
        else { const h = hitchOf(t); to = { x: h.x - f2x * 2.25, z: h.z - f2z * 2.25, a: t.a, y: .25 }; }
      }
      c.x = lerp(an.from.x, to.x, e); c.z = lerp(an.from.z, to.z, e); c.a = an.from.a + angDiff(an.from.a, to.a) * e; c.y = lerp(an.from.y, to.y, e) + Math.sin(k * Math.PI) * .9;
      c.tilt = an.follow && !c.onBed ? -.13 * e : 0;
      if (k >= 1) c.anim = null;
    }
    if (c.state === 'parked' && c.illegal) {
      c.life -= dt;
      if (c.life <= 0) { poof(c); continue; }
      const urgent = c.life < 8;
      if (c.marker) {
        c.marker.position.set(c.x, 0, c.z);
        c.markerSprite.position.y = 4.6 + Math.sin(performance.now() / 220 + c.x) * .2;
        c.markerSprite.visible = !urgent || Math.sin(performance.now() / 90) > 0;
        c.markerRing.scale.setScalar(1 + Math.sin(performance.now() / 250) * .05);
      }
    }
    if (c.state === 'lot' || c.state === 'parked') c.tilt = damp(c.tilt, 0, 6, dt);
    if (c.flashBad > 0) { c.flashBad -= dt; c.mesh.visible = Math.sin(c.flashBad * 40) > -.3; } else c.mesh.visible = true;
    c.mesh.position.set(c.x, c.y || 0, c.z);
    c.mesh.rotation.set(c.tilt || 0, c.a, c.roll || 0);
  }
  if (G_.dialog === null) $('dialog').classList.add('hidden');
  updateFx(dt);
  updateArrow(dt);
}
function poof(c) {
  for (let i = 0; i < 5; i++) sparks(c.x + (R() - .5) * 2, .8, c.z + (R() - .5) * 2);
  if (truck && dist(c.x, c.z, truck.x, truck.z) < 30) floatText([c.x, 2.5, c.z], 'Reparti…', 'bad', 1.1, 16);
  removeCar(c);
}
function updateCamera(dt, menu) {
  if (menu) {
    const t = performance.now() / 1000 * .06;
    const r = city ? Math.max(city.W, city.H) * .55 : 80;
    camera.position.set(Math.sin(t) * r, r * .55, Math.cos(t) * r);
    camera.lookAt(0, 0, 0);
    sun.position.set(-40, 80, 30); sun.target.position.set(0, 0, 0);
    return;
  }
  const sp = Math.abs(truck.v);
  const look = clamp(sp / 18, 0, 1) * 6;
  const tx = truck.x + truck.vx * .35, tz = truck.z + truck.vz * .35;
  cam.x = damp(cam.x, tx, 5, dt); cam.z = damp(cam.z, tz, 5, dt);
  const h = 44 + look * 2, back = 25 + look * 1.2;
  let sx = 0, sz = 0;
  if (shake > 0) { shake = Math.max(0, shake - dt); sx = (Math.random() - .5) * shake * 3; sz = (Math.random() - .5) * shake * 3; }
  camera.position.set(cam.x + sx, h, cam.z + back + sz);
  camera.lookAt(cam.x, 0, cam.z - 1);
  sun.position.set(cam.x - 22, 50, cam.z + 18); sun.target.position.set(cam.x, 0, cam.z);
}
function updateHud() {
  const s = Math.ceil(G_.t);
  $('hTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('hTime').classList.toggle('low', G_.t < 15);
  $('hMoney').textContent = fmt(G_.money);
  const st = starsFor(G_.money, G_.objDone);
  $('hSub').innerHTML = `${'★'.repeat(st)}${'☆'.repeat(3 - st)} · ★★ ${fmt(L.stars[0])} · ★★★ ${fmt(L.stars[1])}`;
  $('hObj').textContent = objText();
  $('hBar').querySelector('i').style.width = clamp(Math.max(0, objValue()) / L.obj[1] * 100, 0, 100) + '%';
  $('hBar').classList.toggle('done', G_.objDone);
  const slots = enabledSlots(), used = slots.filter(s2 => s2.car).length;
  const q = people.filter(p => p.state === 'queue').length;
  const wrecks = cars.filter(c => c.state === 'lot' && c.abandoned).length;
  $('hBL').innerHTML = `<span class="it"><span class="dot"></span>Fourrière ${used}/${slots.length}</span>
    <span class="it"><span class="dot" style="background:#4ade80"></span>Guichet ${q}</span>
    <span class="it"><span class="dot" style="background:#8d8578"></span>Épaves ${wrecks}</span>
    <span class="it"><span class="dot" style="background:#fff"></span>Crochet ${truck.cars.length}/${capacity()}</span>`;
}
function starsFor(money, obj) { if (!obj) return 0; return 1 + (money >= L.stars[0] ? 1 : 0) + (money >= L.stars[1] ? 1 : 0); }

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (mode === 'play') {
    update(dt);
    if (mode === 'play') { updateCamera(dt); updateHud(); drawMini(); updateFloats(dt); Snd.engine(truck.v, true); }
  } else if (mode === 'menu') {
    if (city) { updateTraffic(dt); for (const c of cars) { c.mesh.position.set(c.x, c.y || 0, c.z); c.mesh.rotation.set(c.tilt || 0, c.a, c.roll || 0); } }
    updateCamera(dt, true); Snd.engine(0, false);
  } else { Snd.engine(0, false); }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ============================ FIN DE NIVEAU ============================ */
async function endLevel() {
  if (G_.ended) return;
  G_.ended = true; mode = 'result'; closeDialog();
  $('hud').classList.add('hidden'); $('touch').classList.remove('active');
  const ok = G_.objDone, stars = starsFor(G_.money, ok), money = Math.round(G_.money);
  const prevBest = S.best[lvIdx];
  const record = ok && (prevBest === undefined || money > prevBest);
  if (ok) {
    S.stars[lvIdx] = Math.max(S.stars[lvIdx] || 0, stars);
    if (record) S.best[lvIdx] = money;
    S.unlocked = Math.max(S.unlocked, Math.min(LEVELS.length - 1, lvIdx + 1));
  }
  S.bank += Math.max(0, money);
  persist();
  ok ? Snd.win() : Snd.lose();
  const next = lvIdx + 1 < LEVELS.length && ok;
  $('resBody').innerHTML = `
    <div class="verdict" style="color:${ok ? 'var(--g)' : 'var(--r)'}">${ok ? 'Service terminé' : 'Objectif raté'}</div>
    <div class="small">Quartier ${lvIdx + 1} · ${L.name}</div>
    <div class="bigstars">${[0, 1, 2].map(i => i < stars ? `<b style="animation-delay:${.2 + i * .2}s">★</b>` : '★').join('')}</div>
    <div class="money">${fmt(money)}</div>
    ${record ? '<div class="small" style="color:var(--y);font-weight:800">Nouveau record !</div>' : ''}
    <div class="lines">
      <span>Voitures ramenées</span><span>${G_.tows}</span>
      <span>Proprios encaissés</span><span>${G_.serves}</span>
      <span>Épaves écrasées</span><span>${G_.crushes}</span>
      <span>Amendes pour toi</span><span>${G_.penalties ? '−' + fmt(G_.penalties) : '0 €'}</span>
      <span>Caisse du garage</span><span>${fmt(S.bank)}</span>
    </div>
    <div class="small" id="resRank">${ok ? 'Envoi au classement…' : `Objectif : ${objText().split('·')[0]}`}</div>
    <div class="row" style="margin-top:18px">
      ${next ? '<button class="btn main" id="rNext">Quartier suivant</button>' : ''}
      <button class="btn ${next ? '' : 'main'}" id="rRetry">Rejouer</button>
      <button class="btn" id="rShop">Garage</button>
      <button class="btn" id="rMenu">Menu</button>
    </div>`;
  showScreen('sRes');
  if (next) $('rNext').onclick = () => { Snd.click(); startLevel(lvIdx + 1); };
  $('rRetry').onclick = () => { Snd.click(); startLevel(lvIdx); };
  $('rShop').onclick = () => { Snd.click(); openShop(); };
  $('rMenu').onclick = () => { Snd.click(); toMenu(); };
  if (ok) {
    const r = await submitScore(lvIdx + 1, money, stars);
    const el = $('resRank'); if (!el) return;
    el.textContent = r && r.rank ? `${r.rank}${r.rank === 1 ? 'er' : 'e'} au classement du quartier en ligne` : 'Classement en ligne indisponible : score gardé sur cet appareil';
  }
}

/* ============================ CLASSEMENT ============================ */
function sig(p, l, s) {
  let h = 0x811c9dc5; const bytes = new TextEncoder().encode(`${p}|${l}|${s}|${SIG_SALT}`);
  for (const b of bytes) { h ^= b; h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
function pseudo() {
  if (!S.pseudo) { S.pseudo = 'Dépanneur' + ((Math.random() * 9000 + 1000) | 0); persist(); }
  return S.pseudo;
}
async function submitScore(level, score, stars) {
  const p = pseudo();
  S.local.push({ p, level, score, d: Date.now() }); S.local = S.local.slice(-200); persist();
  try {
    const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pseudo: p, level, score, stars, sig: sig(p, level, score) }) });
    if (!r.ok) throw 0; return await r.json();
  } catch (e) { return null; }
}
async function fetchBoard(level) {
  try {
    const r = await fetch(`${API_URL}?level=${level}`, { cache: 'no-store' });
    if (!r.ok) throw 0; const j = await r.json(); if (!Array.isArray(j.rows)) throw 0; return { online: true, rows: j.rows };
  } catch (e) {
    const best = {};
    for (const s of S.local) {
      if (level && s.level !== level) continue;
      const k = level ? s.p : s.p + '|' + s.level;
      best[k] = Math.max(best[k] || 0, s.score);
    }
    let rows;
    if (level) rows = Object.entries(best).map(([p, sc]) => ({ pseudo: p, score: sc }));
    else { const tot = {}; for (const [k, v] of Object.entries(best)) { const p = k.split('|')[0]; tot[p] = (tot[p] || 0) + v; } rows = Object.entries(tot).map(([p, sc]) => ({ pseudo: p, score: sc })); }
    rows.sort((a, b) => b.score - a.score);
    return { online: false, rows };
  }
}
let lbLevel = 0;
async function openLb(level = lbLevel) {
  lbLevel = level; showScreen('sLb');
  const tabs = $('lbTabs'); tabs.innerHTML = '';
  ['Général', ...LEVELS.map((l, i) => `${i + 1}. ${l.name}`)].forEach((n, i) => {
    const b = document.createElement('button'); b.textContent = n; if (i === level) b.className = 'on';
    b.onclick = () => { Snd.click(); openLb(i); }; tabs.appendChild(b);
  });
  $('lbTable').innerHTML = '<tr><td colspan="3">Chargement…</td></tr>';
  const { online, rows } = await fetchBoard(level);
  if (lbLevel !== level) return;
  $('lbTable').innerHTML = rows.length ? rows.slice(0, 20).map((r, i) => `<tr class="${r.pseudo === S.pseudo ? 'me' : ''}"><td>${i + 1}</td><td>${escapeHtml(r.pseudo)}</td><td>${fmt(r.score)}</td></tr>`).join('')
    : '<tr><td colspan="3">Aucun score pour l\'instant. À toi de jouer !</td></tr>';
  $('lbNote').textContent = online ? (level ? 'Meilleur score de chaque joueur sur ce quartier.' : 'Somme des meilleurs scores de chaque quartier.') : 'Classement en ligne injoignable : seuls tes scores sur cet appareil sont affichés.';
}
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ============================ ÉCRANS ============================ */
const SCREENS = ['sMenu', 'sLevels', 'sShop', 'sLb', 'sPause', 'sRes'];
let backTo = 'sMenu';
function showScreen(id) { SCREENS.forEach(s => $(s).classList.toggle('hidden', s !== id)); }
function toMenu() {
  mode = 'menu'; clearWorld();
  L = LEVELS[Math.min(S.unlocked, LEVELS.length - 1)];
  city = buildCity(L, 4242); R = Math.random;
  applyAmbience(L.night);
  G_ = newGameState();
  placeLegal(18); spawnTraffic(10);
  $('hud').classList.add('hidden'); $('touch').classList.remove('active');
  refreshMenu(); showScreen('sMenu'); backTo = 'sMenu';
}
function refreshMenu() {
  $('iPseudo').value = S.pseudo || '';
  $('bSnd').textContent = 'Son : ' + (S.sfx ? 'oui' : 'non');
  $('bShadow').textContent = 'Ombres : ' + (S.shadows ? 'oui' : 'non');
  const st = Object.values(S.stars).reduce((a, b) => a + b, 0);
  $('mBank').textContent = `Caisse : ${fmt(S.bank)} · ★ ${st}/${LEVELS.length * 3}`;
  $('bPlay').textContent = S.unlocked > 0 ? `Continuer · Quartier ${S.unlocked + 1}` : 'Prendre son service';
}
function openLevels() {
  const g = $('levelGrid'); g.innerHTML = '';
  LEVELS.forEach((l, i) => {
    const locked = i > S.unlocked, st = S.stars[i] || 0;
    const [k, n] = l.obj;
    const objT = k === 'money' ? `Gagner ${fmt(n)}` : k === 'tows' ? `Ramener ${n} voitures` : `Écraser ${n} épaves`;
    const b = document.createElement('button'); b.className = 'card'; b.disabled = locked;
    b.innerHTML = `<span class="n">QUARTIER ${i + 1}${l.night ? ' · NUIT' : ''}</span><span class="t">${l.name}</span><span class="s">${l.sub}</span>
      <span class="o">Objectif : ${objT} · ${Math.floor(l.time / 60)}:${String(l.time % 60).padStart(2, '0')}</span>
      <span class="st">${'<b>★</b>'.repeat(st)}${'★'.repeat(3 - st)}</span>
      ${S.best[i] !== undefined ? `<span class="o">Record : ${fmt(S.best[i])}</span>` : ''}${locked ? '<span class="lock">Verrouillé</span>' : ''}`;
    b.onclick = () => { if (!locked) { Snd.click(); startLevel(i); } };
    g.appendChild(b);
  });
  showScreen('sLevels');
}
function openShop() {
  const g = $('shopGrid'); g.innerHTML = '';
  $('shopBank').textContent = 'Caisse : ' + fmt(S.bank);
  UPG.forEach(u => {
    const lv = U(u.id), max = u.prices.length, price = u.prices[lv];
    const d = document.createElement('div'); d.className = 'ug';
    d.innerHTML = `${u.hire ? '<span class="tag">EMBAUCHE</span>' : ''}<span class="t">${u.name}</span><span class="d">${u.desc}</span>
      <span class="lv">${u.prices.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>`;
    const b = document.createElement('button');
    if (lv >= max) { b.className = 'btn'; b.disabled = true; b.textContent = u.hire ? 'Embauché' : 'Max'; }
    else { b.className = 'btn buy'; b.textContent = `${u.hire ? 'Embaucher' : 'Acheter'} · ${fmt(price)}`; b.disabled = S.bank < price; }
    b.onclick = () => { if (S.bank >= price && lv < max) { S.bank -= price; S.upg[u.id] = lv + 1; persist(); Snd.cash(); openShop(); } };
    d.appendChild(b); g.appendChild(d);
  });
  showScreen('sShop');
}
function pause() { if (mode !== 'play') return; mode = 'pause'; showScreen('sPause'); }
function resume() { if (mode !== 'pause') return; mode = 'play'; showScreen(null); last = performance.now(); }

/* ============================ ENTRÉES ============================ */
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', KeyZ: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', KeyQ: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  Snd.resume();
  const k = KEYMAP[e.code];
  if (k) { input[k] = 1; e.preventDefault(); return; }
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) action(); }
  else if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'pause') resume(); }
  else if (e.code === 'KeyH') horn();
  else if (e.code === 'Digit1' || e.code === 'Numpad1') chooseDialog(1);
  else if (e.code === 'Digit2' || e.code === 'Numpad2') chooseDialog(2);
  else if (e.code === 'KeyM') { S.sfx = !S.sfx; Snd.set(S.sfx); persist(); refreshMenu(); }
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) input[k] = 0; });
addEventListener('blur', () => { Object.keys(input).forEach(k => input[k] = 0); if (mode === 'play') pause(); });
function horn() {
  if (mode !== 'play') return;
  if (U('horn')) {
    if (G_.hornCD > performance.now()) return;
    G_.hornCD = performance.now() + 5000; truck.siren = 3; Snd.siren();
    for (const t of traffic) if (dist(t.x, t.z, truck.x, truck.z) < 26) t.pull = 3;
    toast('Sirène ! La circulation se range', 'y');
  } else Snd.honk();
}
document.querySelectorAll('#touch button').forEach(b => {
  const k = b.dataset.k;
  const on = e => { e.preventDefault(); Snd.resume(); b.classList.add('on'); if (k === 'act') action(); else if (k === 'horn') horn(); else input[k] = 1; };
  const off = e => { e.preventDefault(); b.classList.remove('on'); if (input[k] !== undefined) input[k] = 0; };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
});

$('bPlay').onclick = () => { Snd.resume(); Snd.click(); startLevel(Math.min(S.unlocked, LEVELS.length - 1)); };
$('bLevels').onclick = () => { Snd.resume(); Snd.click(); openLevels(); };
$('bShop').onclick = () => { Snd.resume(); Snd.click(); openShop(); };
$('bLb').onclick = () => { Snd.resume(); Snd.click(); openLb(0); };
$('bSnd').onclick = () => { S.sfx = !S.sfx; Snd.resume(); Snd.set(S.sfx); persist(); refreshMenu(); Snd.click(); };
$('bShadow').onclick = () => { S.shadows = !S.shadows; renderer.shadowMap.enabled = S.shadows; scene.traverse(o => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); } }); persist(); refreshMenu(); };
$('iPseudo').addEventListener('input', e => { S.pseudo = e.target.value.replace(/[^\p{L}\p{N}_\- ]/gu, '').slice(0, 16).trim(); persist(); });
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { Snd.click(); if (mode === 'result') showScreen('sRes'); else { refreshMenu(); showScreen('sMenu'); } });
$('bResume').onclick = resume;
$('bRestart').onclick = () => { Snd.click(); startLevel(lvIdx); };
$('bQuit').onclick = () => { Snd.click(); toMenu(); };
$('pauseB').onclick = pause;

/* ============================ DÉMARRAGE ============================ */
toMenu();
$('loading').remove();
requestAnimationFrame(frame);
if (DEBUG) window.__F = { get S() { return S; }, get G() { return G_; }, get truck() { return truck; }, get cars() { return cars; }, get people() { return people; }, get city() { return city; }, startLevel, action, input, endLevel, U, chooseDialog, LEVELS, get mode() { return mode; },
  tick(sec) { for (let i = 0; i < sec * 30; i++) if (mode === 'play') update(1 / 30); }, get ai() { return aiTruck; }, get traffic() { return traffic; } };
