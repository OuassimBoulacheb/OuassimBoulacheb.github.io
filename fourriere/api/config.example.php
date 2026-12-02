<?php
// Copie ce fichier en config.php et remplis tes infos MySQL.
// config.php ne doit jamais être mis sur GitHub.

const DB_DSN  = 'mysql:host=localhost;dbname=fourriere;charset=utf8mb4';
const DB_USER = 'fourriere';
const DB_PASS = 'change-moi';

// Doit être identique à SIG_SALT dans le jeu (src/main.js)
const SIG_SALT = 'fourriere-mmi-troyes';

// Sites autorisés à appeler l'API (si le jeu est servi ailleurs que l'API, ex. GitHub Pages)
const ALLOWED_ORIGINS = [
  'https://ouassimboulacheb.github.io',
];
