/* =========================================================
   Démos à essayer dans les pages projet
   Un projet a une démo si son champ "demo" est rempli dans data/projects.json :
   - "newsletter" : le formulaire, avec le code PHP qui s'allume ligne par ligne
   - "toystory"   : on modifie le JSON, les cartes se refont
   - "forgejo"    : on suit une requête jusqu'au serveur, et on peut tout casser
   projets.js charge ce fichier seulement sur les pages concernées,
   puis appelle window.demos[nom](zone).
   ========================================================= */

(function () {
  const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'fr';
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const attendre = (ms) => new Promise((fini) => setTimeout(fini, calme ? 0 : ms));
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const cadre = (titre, texte, contenu) => `
    <div class="demo-tete"><h2>${titre}</h2><p>${texte}</p></div>
    <div class="demo-corps">${contenu}</div>`;

  /* ---------- 1. Newsletter : validation.php, ligne par ligne ----------
     Les lignes affichées viennent du vrai fichier (dépôt formulaire-inscription-php).
     GitHub Pages ne sait pas exécuter du PHP : le même parcours est refait ici en JS. */
  function newsletter(zone) {
    const T = {
      fr: {
        titre: 'Essayez le formulaire',
        texte: "Le code affiché vient de mon vrai fichier PHP. Validez le formulaire : les lignes par lesquelles il passe s'allument. Ce site n'a pas de PHP, donc le parcours est rejoué ici en JavaScript, et rien n'est envoyé.",
        prenom: 'Prénom',
        email: 'Adresse e-mail',
        envoyer: 'Valider',
        merci: (p) => 'Merci ' + p + ', vos données sont valides !',
        reponse: 'Réponse du serveur',
      },
      en: {
        titre: 'Try the form',
        texte: 'The code shown comes from my real PHP file. Submit the form and the lines it goes through light up. This site has no PHP, so the steps are replayed here in JavaScript, and nothing is sent.',
        prenom: 'First name',
        email: 'Email address',
        envoyer: 'Check',
        merci: (p) => 'Thank you ' + p + ', your data is valid!',
        reponse: 'Server response',
      },
    }[lang];
    const PHP = [
      "if ($prenom === '') {",
      "    $erreurs['prenom'] = 'Prénom requis';",
      "} elseif (!preg_match('/^\\p{L}{3,15}$/u', $prenom)) {",
      "    $erreurs['prenom'] = 'Le prénom doit contenir entre 3 et 15 lettres';",
      '}',
      '',
      "if ($email === '') {",
      "    $erreurs['email'] = 'Email requis';",
      '} elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {',
      "    $erreurs['email'] = 'Adresse email incorrecte';",
      '}',
      '',
      'if (count($erreurs) > 0) {',
      '    echo json_encode($erreurs);',
      '} else {',
      '    echo json_encode(true);',
      '}',
    ];
    zone.innerHTML = cadre(
      T.titre,
      T.texte,
      `<form class="demo-form" novalidate>
        <div><label for="d-prenom">${T.prenom}</label><input id="d-prenom" autocomplete="off" value="Al" aria-describedby="d-e-prenom"><p id="d-e-prenom" class="demo-erreur"></p></div>
        <div><label for="d-email">${T.email}</label><input id="d-email" autocomplete="off" inputmode="email" value="al@exemple" aria-describedby="d-e-email"><p id="d-e-email" class="demo-erreur"></p></div>
        <button class="btn" type="submit">${T.envoyer}</button>
        <p class="demo-ok" role="status"></p>
      </form>
      <div class="code"><p class="code-nom">validation.php</p><pre tabindex="0" aria-label="validation.php">${PHP.map((l) => `<span class="l">${esc(l) || ' '}</span>`).join('')}</pre>
      <p class="code-sortie"><b>${T.reponse}</b><code>…</code></p></div>`
    );
    const form = zone.querySelector('form');
    const lignes = [...zone.querySelectorAll('.l')];
    const sortie = zone.querySelector('.code-sortie code');
    let tour = 0;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const moi = ++tour; // un nouvel envoi annule le parcours en cours
      const prenom = form.querySelector('#d-prenom').value.trim();
      const email = form.querySelector('#d-email').value.trim();
      const erreurs = {};
      const passage = [0]; // numéros des lignes traversées
      if (prenom === '') {
        erreurs.prenom = 'Prénom requis';
        passage.push(1);
      } else {
        passage.push(2);
        if (!/^\p{L}{3,15}$/u.test(prenom)) {
          erreurs.prenom = 'Le prénom doit contenir entre 3 et 15 lettres';
          passage.push(3);
        }
      }
      passage.push(6);
      if (email === '') {
        erreurs.email = 'Email requis';
        passage.push(7);
      } else {
        passage.push(8);
        if (!/^[\w.!#$%&'*+/=?^`{|}~-]+@[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)+$/i.test(email)) {
          erreurs.email = 'Adresse email incorrecte';
          passage.push(9);
        }
      }
      const rate = Object.keys(erreurs).length > 0;
      passage.push(12, ...(rate ? [13] : [14, 15]));

      lignes.forEach((l) => (l.className = 'l'));
      sortie.textContent = '…';
      zone.querySelector('.demo-ok').textContent = '';
      for (const n of passage) {
        await attendre(190);
        if (moi !== tour) return;
        lignes[n].classList.add('vu');
        if ([1, 3, 7, 9].includes(n)) lignes[n].classList.add('faux');
      }
      sortie.textContent = rate ? JSON.stringify(erreurs) : 'true';
      ['prenom', 'email'].forEach((nom) => {
        zone.querySelector('#d-e-' + nom).textContent = erreurs[nom] || '';
        zone.querySelector('#d-' + nom).setAttribute('aria-invalid', String(!!erreurs[nom]));
      });
      if (!rate) zone.querySelector('.demo-ok').textContent = T.merci(prenom);
    });
  }

  /* ---------- 2. Toy Story : le JSON pilote les cartes ---------- */
  function toystory(zone) {
    const T = {
      fr: {
        titre: 'Modifiez le JSON',
        texte: "C'est le fichier de l'exercice, réduit à trois personnages. Changez un nom, une statistique ou une image (images/rex.png, images/jessie.png…) : les cartes se refont à chaque frappe.",
        champ: 'datastory.json, modifiable',
        refaire: 'Remettre le JSON de départ',
        erreur: 'JSON invalide : ',
        liste: 'Il faut une liste entre crochets [ ].',
        stats: { vie: 'Vie', discretion: 'Discrétion', action: 'Action' },
      },
      en: {
        titre: 'Edit the JSON',
        texte: 'This is the file from the exercise, cut down to three characters. Change a name, a stat or a picture (images/rex.png, images/jessie.png…) and the cards are rebuilt on every keystroke.',
        champ: 'datastory.json, editable',
        refaire: 'Restore the original JSON',
        erreur: 'Invalid JSON: ',
        liste: 'It has to be a list in square brackets [ ].',
        stats: { vie: 'Health', discretion: 'Stealth', action: 'Action' },
      },
    }[lang];
    const DOSSIER = '/exercices/sequence1/';
    zone.innerHTML = cadre(
      T.titre,
      T.texte,
      `<div class="code"><label class="code-nom" for="d-json">${T.champ}</label><textarea id="d-json" spellcheck="false" autocapitalize="off" aria-describedby="d-json-etat"></textarea>
        <p class="code-sortie"><code id="d-json-etat" role="status"></code><button class="texte-btn" type="button">${T.refaire}</button></p></div>
      <div class="demo-cartes"></div>`
    );
    const champ = zone.querySelector('textarea');
    const etat = zone.querySelector('#d-json-etat');
    const cartes = zone.querySelector('.demo-cartes');
    // Une image n'est acceptée que si elle vient du dossier de l'exercice
    const photo = (p) => (/^images\/[\w-]+\.png$/.test(p || '') ? DOSSIER + p : '');

    function construire() {
      let liste;
      try {
        liste = JSON.parse(champ.value);
        if (!Array.isArray(liste)) throw new Error(T.liste);
      } catch (err) {
        etat.textContent = T.erreur + err.message;
        etat.className = 'faux';
        return; // on garde les dernières cartes valides
      }
      etat.textContent = 'JSON ok';
      etat.className = '';
      cartes.innerHTML = liste
        .slice(0, 6)
        .map((e) => `<div class="demo-carte">${photo(e?.photo) ? `<img src="${photo(e.photo)}" alt="">` : '<div class="demo-vide"></div>'}<b>${esc(e?.nom)}</b><p>${esc(e?.info)}</p>
          <dl>${Object.entries(T.stats).map(([cle, nom]) => `<div><dt>${nom}</dt><dd>${esc(e?.[cle])}</dd></div>`).join('')}</dl></div>`)
        .join('');
    }
    let depart = '[]';
    champ.addEventListener('input', construire);
    zone.querySelector('button').addEventListener('click', () => {
      champ.value = depart;
      construire();
    });
    fetch(DOSSIER + 'exo4/datastory.json')
      .then((r) => r.json())
      .then((liste) => {
        // Deux fautes de frappe du fichier d'origine, corrigées seulement à l'affichage
        depart = JSON.stringify(liste.slice(0, 3), null, 2).replace('est la pour', 'est là pour').replace('l ordre', "l'ordre");
        champ.value = depart;
        construire();
      })
      .catch(() => zone.remove());
  }

  /* ---------- 3. Forgejo : suivre une requête ---------- */
  function forgejo(zone) {
    const T = {
      fr: {
        titre: 'Suivez une requête',
        texte: "Ce qui se passe quand on ouvre mon Forgejo. Envoyez une requête, puis coupez un morceau de l'installation pour voir où ça casse.",
        envoyer: 'Envoyer une requête',
        attente: 'Prêt.',
        pannes: { conteneur: 'Arrêter le conteneur', certificat: 'Retirer le certificat' },
        noms: { nav: 'Navigateur', https: 'Certificat HTTPS', apache: 'Apache', docker: 'Conteneur Forgejo', base: 'SQLite' },
        details: { nav: 'le visiteur', https: "Let's Encrypt", apache: 'reverse proxy', docker: 'Docker Compose', base: 'la base de données' },
        aller: {
          nav: 'Le navigateur demande la page en HTTPS.',
          https: 'Le certificat est valide : la connexion est chiffrée.',
          apache: "Apache reçoit la demande. C'est le seul service ouvert vers l'extérieur, il la passe au conteneur.",
          docker: "Forgejo n'écoute qu'en local sur le serveur. Il prépare la page.",
          base: 'Il lit les dépôts et les comptes dans sa base SQLite.',
        },
        ok: '200 OK. La page revient par le même chemin.',
        panneCert: "Le navigateur s'arrête là : sans certificat valide, il affiche un avertissement de sécurité.",
        panneDocker: "503. Apache répond, mais il n'y a plus personne derrière lui.",
      },
      en: {
        titre: 'Follow a request',
        texte: 'What happens when you open my Forgejo site. Send a request, then switch off part of the setup to see where it breaks.',
        envoyer: 'Send a request',
        attente: 'Ready.',
        pannes: { conteneur: 'Stop the container', certificat: 'Remove the certificate' },
        noms: { nav: 'Browser', https: 'HTTPS certificate', apache: 'Apache', docker: 'Forgejo container', base: 'SQLite' },
        details: { nav: 'the visitor', https: "Let's Encrypt", apache: 'reverse proxy', docker: 'Docker Compose', base: 'the database' },
        aller: {
          nav: 'The browser asks for the page over HTTPS.',
          https: 'The certificate is valid: the connection is encrypted.',
          apache: 'Apache receives the request. It is the only service open to the outside, and it passes it on to the container.',
          docker: 'Forgejo only listens locally on the server. It prepares the page.',
          base: 'It reads the repositories and accounts from its SQLite database.',
        },
        ok: '200 OK. The page comes back the same way.',
        panneCert: 'The browser stops here: without a valid certificate, it shows a security warning.',
        panneDocker: '503. Apache answers, but nothing is running behind it any more.',
      },
    }[lang];
    const ETAPES = ['nav', 'https', 'apache', 'docker', 'base'];
    zone.innerHTML = cadre(
      T.titre,
      T.texte,
      `<div class="trajet">
        <ol>${ETAPES.map((e) => `<li data-e="${e}"><b>${T.noms[e]}</b><span>${T.details[e]}</span></li>`).join('')}</ol>
        <p class="trajet-dit" role="status">${T.attente}</p>
        <div class="actions"><button class="btn" type="button" data-envoyer>${T.envoyer}</button>
          ${Object.entries(T.pannes).map(([cle, nom]) => `<label class="bascule"><input type="checkbox" role="switch" data-panne="${cle}"><span>${nom}</span></label>`).join('')}</div>
      </div>`
    );
    const dit = zone.querySelector('.trajet-dit');
    const etape = (e) => zone.querySelector(`[data-e="${e}"]`);
    const enPanne = (cle) => zone.querySelector(`[data-panne="${cle}"]`).checked;
    let tour = 0;

    const effacer = () => ETAPES.forEach((e) => etape(e).classList.remove('ici', 'vu', 'faux', 'retour'));
    zone.querySelectorAll('[data-panne]').forEach((c) =>
      c.addEventListener('change', () => {
        tour++;
        effacer();
        etape('docker').classList.toggle('coupe', enPanne('conteneur'));
        etape('https').classList.toggle('coupe', enPanne('certificat'));
        dit.textContent = T.attente;
      })
    );

    zone.querySelector('[data-envoyer]').addEventListener('click', async () => {
      const moi = ++tour;
      effacer();
      let fin = ETAPES.length - 1;
      let conclusion = T.ok;
      for (let i = 0; i < ETAPES.length; i++) {
        const e = ETAPES[i];
        if (i) etape(ETAPES[i - 1]).classList.replace('ici', 'vu');
        const bloque = (e === 'https' && enPanne('certificat')) || (e === 'docker' && enPanne('conteneur'));
        etape(e).classList.add('ici');
        if (bloque) {
          etape(e).classList.replace('ici', 'faux');
          fin = i - 1;
          conclusion = e === 'https' ? T.panneCert : T.panneDocker;
          break;
        }
        dit.textContent = T.aller[e];
        await attendre(1700);
        if (moi !== tour) return;
      }
      dit.textContent = conclusion;
      // Le retour : les étapes s'allument dans l'autre sens
      for (let i = fin; i >= 0; i--) {
        etape(ETAPES[i]).classList.remove('ici', 'vu');
        etape(ETAPES[i]).classList.add('retour');
        await attendre(230);
        if (moi !== tour) return;
      }
    });
  }

  window.demos = { newsletter, toystory, forgejo };
})();
