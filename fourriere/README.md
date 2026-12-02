# Fourrière

Jeu de conduite et de gestion en 3D low poly, dans le navigateur.
Tu conduis une dépanneuse, tu remorques les voitures mal garées, tu encaisses les proprios (calmes, énervés ou fraudeurs) et tu écrases les épaves.

Three.js + Web Audio, sans framework. Classement en ligne en PHP/MySQL.

## Contenu

```
fourriere/
├── index.html              le jeu complet (un seul fichier, ~650 Ko)
└── api/
    ├── scores.php          API du classement
    ├── config.example.php  à copier en config.php
    ├── schema.sql          table MySQL
    └── .htaccess           bloque l'accès à config.php et schema.sql
```

## Jouer en local

Le jeu doit être servi en http, pas ouvert en double-clic :

```bash
cd fourriere
php -S localhost:8000      # ou : python -m http.server
```

Puis http://localhost:8000. Sans base de données, le classement passe en mode local (scores gardés dans le navigateur).

## Mise en ligne sur le VPS (avec classement)

1. Copier le dossier `fourriere/` dans le dossier web du VPS.
2. Créer la base : `mysql -u root -p < api/schema.sql`, puis créer un utilisateur MySQL avec seulement SELECT et INSERT (lignes en commentaire en bas du fichier).
3. `cp api/config.example.php api/config.php` et remplir les identifiants.
4. Vérifier : `https://ton-domaine/fourriere/api/scores.php?level=0` doit renvoyer `{"rows":[]}`.

## Sur GitHub Pages

GitHub Pages ne fait pas tourner de PHP. Deux options :
- mettre seulement `index.html` sur GitHub Pages et changer `API_URL` dans `src/main.js` pour pointer vers l'API du VPS (l'origine GitHub est déjà autorisée dans `config.example.php`) ;
- ou héberger tout le jeu sur le VPS et mettre un lien ou une iframe dans le portfolio.

Ne jamais pousser `api/config.php` sur GitHub.

## Modifier le jeu

Le code source est dans `src/` (`main.js` + `index.html`). Pour regénérer le fichier final :

```bash
npm install
node build.mjs     # → dist/fourriere/index.html
```

Ajouter `?debug` à l'URL expose `window.__F` dans la console (état de la partie, téléportation, avance rapide avec `__F.tick(secondes)`).

## Commandes

| Clavier | Tactile | Action |
|---|---|---|
| ↑ ↓ ← → ou ZQSD | flèches | conduire |
| Espace | ACTION | accrocher / déposer / presse |
| 1 / 2 | boutons | encaisser / geste commercial |
| H | H | klaxon (sirène avec le gyrophare) |
| Échap ou P | II | pause |
| M | | couper le son |
