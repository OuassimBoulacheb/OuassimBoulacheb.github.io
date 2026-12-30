/* =========================================================
   Page contact
   1. Vérification et envoi du formulaire
   2. La carte postale : elle s'écrit pendant qu'on remplit le formulaire
   3. Au dos de la carte : le JSON qui correspond au message
   Les réglages (adresse, clé Web3Forms) sont dans data/site.json.
   ========================================================= */

(function () {
  const form = document.getElementById('contact-form');
  if (!form) return;
  const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'fr';
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const M = {
    fr: {
      name: 'Indiquez votre nom.',
      email: 'Indiquez une adresse e-mail valide.',
      message: 'Votre message doit faire au moins 10 caractères.',
      sending: 'Envoi en cours…',
      ok: 'Merci ! Votre message est bien parti, je vous réponds rapidement.',
      fail: "Le message n'a pas pu partir. Mon adresse e-mail est juste en dessous.",
      mailto: "Votre logiciel de messagerie s'ouvre avec le message déjà rempli. Il reste à l'envoyer.",
      subject: 'Portfolio : ',
      vide: 'Votre message s’écrira ici.',
      nom: 'Votre nom',
      code: 'Voir le code',
      carte: 'Voir la carte',
      // Une amorce de message par sujet, affichée dans le champ vide
      amorces: {
        stage: 'Bonjour Ouassim, nous cherchons un ou une stagiaire pour…',
        projet: "Bonjour Ouassim, j'aimerais vous parler d'un projet…",
        question: "Bonjour Ouassim, j'ai une question sur…",
        bonjour: "Bonjour Ouassim, j'ai vu votre site et…",
      },
      attendu: { name: 'il manque le nom', email: 'adresse pas encore valide', message: 'encore {n} caractères' },
    },
    en: {
      name: 'Please enter your name.',
      email: 'Please enter a valid email address.',
      message: 'Your message must be at least 10 characters long.',
      sending: 'Sending…',
      ok: 'Thank you! Your message has been sent, I will get back to you soon.',
      fail: 'The message could not be sent. My email address is just below.',
      mailto: 'Your email app is opening with the message filled in. All you have to do is send it.',
      subject: 'Portfolio: ',
      vide: 'Your message will appear here.',
      nom: 'Your name',
      code: 'See the code',
      carte: 'See the postcard',
      amorces: {
        stage: 'Hello Ouassim, we are looking for an intern to…',
        projet: 'Hello Ouassim, I would like to talk about a project…',
        question: 'Hello Ouassim, I have a question about…',
        bonjour: 'Hello Ouassim, I saw your website and…',
      },
      attendu: { name: 'name missing', email: 'address not valid yet', message: '{n} more characters' },
    },
  }[lang];

  const statut = form.querySelector('.form-status');
  const carte = document.querySelector('.carte');
  const champs = {
    name: (v) => v.trim().length > 0,
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
    message: (v) => v.trim().length >= 10,
  };
  const sujet = () => form.querySelector('[name="sujet"]:checked');
  const valeurs = () => ({
    subject: sujet().nextElementSibling.textContent,
    name: form.elements.name.value.trim(),
    email: form.elements.email.value.trim(),
    message: form.elements.message.value.trim(),
  });

  /* ---------- 1. Vérification et envoi ---------- */
  function verifier(nom) {
    const champ = form.elements[nom];
    const ok = champs[nom](champ.value);
    champ.setAttribute('aria-invalid', String(!ok));
    document.getElementById('error-' + nom).textContent = ok ? '' : M[nom];
    return ok;
  }
  Object.keys(champs).forEach((nom) => {
    const champ = form.elements[nom];
    champ.addEventListener('blur', () => champ.value && verifier(nom));
    // Une erreur affichée disparaît dès que c'est corrigé
    champ.addEventListener('input', () => champ.getAttribute('aria-invalid') === 'true' && champs[nom](champ.value) && verifier(nom));
  });

  const dire = (texte, classe = '') => {
    statut.className = 'form-status large ' + classe;
    statut.textContent = texte;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (Object.keys(champs).map(verifier).includes(false)) {
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }
    if (form.elements.botcheck.checked) return; // robot

    const site = window.reglagesSite;
    if (!site) return dire(M.fail, 'error'); // data/site.json n'a pas pu être lu
    const donnees = valeurs();
    const objet = M.subject + donnees.subject;

    // Sans clé Web3Forms : on ouvre la messagerie du visiteur
    if (!site.web3formsKey) {
      const corps = donnees.message + '\n\n' + donnees.name + ' (' + donnees.email + ')';
      const lien = 'mailto:' + site.email + '?subject=' + encodeURIComponent(objet) + '&body=' + encodeURIComponent(corps);
      partir();
      dire(M.mailto, 'ok');
      location.href = lien;
      return;
    }

    const bouton = form.querySelector('[type="submit"]');
    bouton.disabled = true;
    dire(M.sending);
    try {
      const rep = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: site.web3formsKey, from_name: donnees.name, ...donnees, subject: objet }),
      });
      const json = await rep.json();
      if (!json.success) throw new Error(json.message);
      partir();
      dire(M.ok, 'ok');
      form.reset();
      ecrire();
    } catch (err) {
      dire(M.fail, 'error');
    } finally {
      bouton.disabled = false;
    }
  });

  /* ---------- 2. La carte postale ---------- */
  const el = (nom) => carte.querySelector('[data-carte="' + nom + '"]');
  const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

  function ecrire() {
    const v = valeurs();
    const message = el('message');
    message.textContent = v.message || M.vide;
    message.classList.toggle('vide', !v.message);
    // Plus le message est long, plus on écrit petit, comme sur une vraie carte
    message.dataset.taille = v.message.length > 260 ? 's' : v.message.length > 100 ? 'm' : 'l';
    el('nom').textContent = v.name || M.nom;
    el('email').textContent = v.email;
    form.elements.message.placeholder = M.amorces[sujet().value];

    // Au dos : le même message, vu par le code
    const ligne = (cle, fin = ',') => '  <b>"' + cle + '"</b>: <i>' + esc(JSON.stringify(v[cle])) + '</i>' + fin;
    const etat = (cle) => {
      const ok = champs[cle](v[cle]);
      return '<span class="' + (ok ? 'bon' : 'attend') + '">// ' + cle + ' : ' + (ok ? 'ok' : M.attendu[cle].replace('{n}', 10 - v.message.length)) + '</span>';
    };
    el('json').innerHTML = ['{', ligne('subject'), ligne('name'), ligne('email'), ligne('message', ''), '}', '', etat('name'), etat('email'), etat('message')].join('\n');
  }
  form.addEventListener('input', ecrire);
  ecrire();

  // Le cachet porte la date et l'heure de Troyes
  const paris = (options) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...options }).format(new Date());
  const dater = () => {
    el('date').textContent = paris({ day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('/', '.');
    el('heure').textContent = paris({ hour: '2-digit', minute: '2-digit' });
  };
  dater();
  setInterval(dater, 20000);

  // La carte s'incline vers la souris
  const scene = carte.parentElement;
  if (!calme && matchMedia('(pointer: fine)').matches) {
    const borne = (v) => Math.max(-1, Math.min(1, v));
    scene.closest('section').addEventListener('pointermove', (e) => {
      const r = scene.getBoundingClientRect();
      carte.style.setProperty('--ry', borne((e.clientX - r.left - r.width / 2) / r.width) * 13 + 'deg');
      carte.style.setProperty('--rx', borne((e.clientY - r.top - r.height / 2) / r.height) * -11 + 'deg');
    });
  }

  // Envoyée, la carte s'envole, puis elle revient
  function partir() {
    if (calme) return;
    carte.animate(
      [
        { transform: 'none', opacity: 1, offset: 0 },
        { transform: 'translate(-3%, 5%) rotate(-3deg)', opacity: 1, offset: 0.18 },
        { transform: 'translate(70%, -120%) rotate(24deg) scale(.45)', opacity: 0, offset: 0.62 },
        { transform: 'translate(0, 40%)', opacity: 0, offset: 0.63 },
        { transform: 'none', opacity: 1, offset: 1 },
      ],
      { duration: 2200, easing: 'ease-in-out' }
    );
  }

  /* ---------- 3. Recto / verso ---------- */
  const retourner = document.querySelector('[data-retourner]');
  const faces = carte.querySelectorAll('.face');
  const tourner = (dos) => {
    carte.classList.toggle('dos', dos);
    retourner.textContent = dos ? M.carte : M.code;
    faces[0].inert = dos;
    faces[1].inert = !dos;
  };
  retourner.addEventListener('click', () => tourner(!carte.classList.contains('dos')));
  tourner(false);
})();
