# Ton portfolio : mise en ligne et mises à jour

## 0. La première mise en ligne

Le site remplace celui qui est sur `ouassimboulacheb.github.io` (ton dépôt `ouassimboulacheb.github.io`).

1. **Garde une copie de l'ancien site** : sur GitHub, bouton « Code » > « Download ZIP », ou crée une branche `ancien-site`.
2. Dans ton dossier local du dépôt, supprime les anciens fichiers du site : `index.html`, `contact.html`, `projets.html`,
   `css/`, `js/`, `img/`, `og-image.png`, `favicon.svg`, `robots.txt`, `sitemap.xml`.
   **Ne supprime pas** :
   - le dossier caché `.git` ;
   - le dossier `exercices/` (tes exercices en ligne, dont celui de Toy Story relié au portfolio) ;
   - le fichier `google8ad24f0c0cd63af7.html` (il prouve à Google Search Console que le site est à toi).
3. Colle à la place tout le contenu de ce zip, **y compris le fichier `.nojekyll`** (il est caché sur certains ordinateurs).
4. Publie :
   ```bash
   git add -A
   git commit -m "Nouveau portfolio"
   git push
   ```
5. Attends une ou deux minutes, puis ouvre https://ouassimboulacheb.github.io (fais Ctrl+F5 pour vider le cache).


---

# Ajouter, cacher ou réordonner un projet

Pour changer les couleurs du site, tout est dans `:root`, en haut de `css/style.css`.

Tu n'as aucun HTML à toucher. Un projet, c'est **un dossier d'images** et **un bloc dans `data/projects.json`**.
L'accueil, la page Projets, les filtres, la page détaillée et la recherche rapide (Ctrl+K) se mettent à jour tout seuls.

## 1. Les images

1. Crée un dossier `assets/projets/mon-projet/` (minuscules, tirets, pas d'accents ni d'espaces).
2. Mets-y :
   - `couverture.webp` : l'image principale, de préférence en 16:10 (1600 × 1000 px par exemple) ;
   - `01.webp`, `02.webp`… : les autres captures, dans l'ordre voulu (facultatif).
3. Convertis tes images en WebP, 1920 px de large maximum. Le site [squoosh.app](https://squoosh.app) le fait gratuitement.

⚠️ Pas d'images qui ne sont pas à toi (affiches de films, personnages, œuvres d'art) : montre **tes interfaces**.

## 2. Le bloc dans `data/projects.json`

Ouvre `data/projects.json`, copie un bloc existant (de `{` à `}`), colle-le à la fin de la liste `"projets"`,
**ajoute une virgule** après le bloc précédent, puis remplace les valeurs :

| Champ | À quoi ça sert |
| --- | --- |
| `id` | Le nom du dossier d'images. Il sert aussi dans l'adresse : `projet.html?id=mon-projet` |
| `ordre` | La position du projet (1 = en premier) |
| `cache` | `true` pour cacher le projet partout sans l'effacer (accueil, page Projets, compétences, recherche). Enlève la ligne pour le remettre |
| `vedette` | L'accueil montre tous les projets dans la roue 3D, dans l'ordre de `ordre`. `vedette` sert seulement quand la roue ne peut pas s'afficher (navigateur ancien, animations réduites) : `true` pour un grand panneau, `false` pour la liste |
| `teinte` | La couleur du projet, en hexadécimal (`#1f3d2a`). Choisis-la foncée : le texte blanc est posé dessus |
| `annee` | L'année |
| `categories` | Les filtres où il apparaît : `site`, `exercice`, `php`, `javascript`, `base-de-donnees`, `communication`, `serveur`, `jeu`, `graphisme` |
| `outils` | La liste affichée sur la page du projet |
| `equipe` | `1` si tu étais seul, sinon le nombre de personnes (`null` affiche « En groupe ») |
| `liens` | `jeu` (bouton « Jouer au jeu »), `site` et/ou `code` (adresses complètes en `https://`), et/ou `pdf` (un PDF déposé dans `fichier/`, par exemple `/fichier/mon-dossier.pdf`). Enlève la ligne si tu n'en as pas |
| `couverture`, `images` | Les chemins vers tes images, qui commencent par `/assets/projets/...` |
| `video` | Une vidéo `.mp4` du dossier du projet (facultatif), avec une image du même nom en `.webp` pour l'aperçu, et son texte dans `alt.video` |
| `mur` | D'autres captures du projet à montrer dans le mur de l'accueil, en plus de la couverture (facultatif) |
| `fr` et `en` | Les textes dans chaque langue : titre, type, cadre, rôle, résumé, demande, réalisation, résultat, ce que tu en retiens, une note éventuelle, et les textes alternatifs des images (`alt`) |

Une nouvelle catégorie ? Ajoute-la en haut du fichier dans `"categories"`, avec son nom en français et en anglais.

## 3. Vérifier avant de publier

1. Lance le site en local : `npx serve .` (ou Live Server dans VS Code), puis ouvre l'adresse affichée.
2. Si un message rouge dit que les projets n'ont pas pu être chargés, c'est une erreur dans le JSON :
   une virgule en trop ou en moins, ou un guillemet oublié. Colle le fichier dans [jsonlint.com](https://jsonlint.com) pour trouver la ligne.
3. Ajoute la page du projet dans `sitemap.xml` : copie deux blocs `<url>` d'un projet existant et change l'`id`.

## 4. Publier

```bash
git add .
git commit -m "Ajout du projet mon-projet"
git push
```

GitHub Pages met le site à jour en une ou deux minutes.

## Brancher ton CV

Dépose ton PDF dans `fichier/` (par exemple `fichier/cv-ouassim-boulacheb.pdf`), puis dans `data/site.json`
remplace `"cv": null` par `"cv": "/fichier/cv-ouassim-boulacheb.pdf"`. Les boutons « Télécharger mon CV » apparaissent partout.

## Brancher le formulaire de contact

Sans réglage, le formulaire ouvre la messagerie du visiteur avec son message déjà écrit.
Pour recevoir les messages directement : crée une clé gratuite sur [web3forms.com](https://web3forms.com) avec ton adresse
e-mail, puis colle-la dans `data/site.json` à la place de `"web3formsKey": null` (entre guillemets).
Cette clé peut être publique, c'est prévu comme ça par Web3Forms.
**Dans ce cas, préviens Jibril** : les messages passeront par Web3Forms, et il faudra le dire dans les mentions légales.

## Les démos à essayer

Trois projets ont une démo dans leur page, grâce au champ `"demo"` : `"newsletter"`, `"toystory"` ou `"forgejo"`.
Le code de ces démos est dans `js/demos.js`. Pour enlever une démo, supprimez la ligne `"demo"` du projet.

Le réseau de la page Compétences se construit tout seul à partir de la liste de cette page.
