<?php
/* Classement de Fourrière
   GET  scores.php?level=0        → classement général (somme des meilleurs scores par quartier)
   GET  scores.php?level=1..7     → meilleur score de chaque joueur sur un quartier
   POST scores.php  {pseudo, level, score, stars, sig}  → enregistre un score, renvoie le rang
*/
declare(strict_types=1);
require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, ALLOWED_ORIGINS, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
}
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

const LEVELS = 7;
// score maximum plausible par quartier (anti-triche basique)
const MAX_SCORE = [1 => 4000, 2 => 6000, 3 => 6000, 4 => 9000, 5 => 10000, 6 => 10000, 7 => 16000];

function out(array $data, int $code = 200): void { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }

try {
    $pdo = new PDO(DB_DSN, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (Throwable $e) { out(['error' => 'db'], 503); }

/* ---------- lecture ---------- */
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $level = filter_input(INPUT_GET, 'level', FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => LEVELS]]);
    if ($level === false || $level === null) $level = 0;
    if ($level === 0) {
        $sql = 'SELECT pseudo, SUM(best) AS score FROM (
                  SELECT pseudo, level, MAX(score) AS best FROM fourriere_scores GROUP BY pseudo, level
                ) t GROUP BY pseudo ORDER BY score DESC LIMIT 20';
        $rows = $pdo->query($sql)->fetchAll();
    } else {
        $st = $pdo->prepare('SELECT pseudo, MAX(score) AS score FROM fourriere_scores WHERE level = ? GROUP BY pseudo ORDER BY score DESC LIMIT 20');
        $st->execute([$level]);
        $rows = $st->fetchAll();
    }
    foreach ($rows as &$r) $r['score'] = (int)$r['score'];
    out(['rows' => $rows]);
}

/* ---------- écriture ---------- */
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['error' => 'method'], 405);

$raw = file_get_contents('php://input', false, null, 0, 2048);
$in = json_decode($raw ?: '', true);
if (!is_array($in)) out(['error' => 'json'], 400);

$pseudo = trim((string)($in['pseudo'] ?? ''));
$level  = (int)($in['level'] ?? 0);
$score  = (int)($in['score'] ?? -1);
$stars  = (int)($in['stars'] ?? 0);
$sig    = (string)($in['sig'] ?? '');

if (!preg_match('/^[\p{L}\p{N}_\- ]{2,16}$/u', $pseudo)) out(['error' => 'pseudo'], 400);
if ($level < 1 || $level > LEVELS) out(['error' => 'level'], 400);
if ($score < 0 || $score > MAX_SCORE[$level]) out(['error' => 'score'], 400);
if ($stars < 0 || $stars > 3) out(['error' => 'stars'], 400);

// signature simple (FNV-1a 32 bits), même calcul que dans le jeu
$expected = hash('fnv1a32', "$pseudo|$level|$score|" . SIG_SALT);
if (!hash_equals($expected, strtolower($sig))) out(['error' => 'sig'], 403);

// limite : 10 envois par minute et par IP
$ip = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . SIG_SALT);
$st = $pdo->prepare('SELECT COUNT(*) FROM fourriere_scores WHERE ip_hash = ? AND created_at > (NOW() - INTERVAL 1 MINUTE)');
$st->execute([$ip]);
if ((int)$st->fetchColumn() >= 10) out(['error' => 'rate'], 429);

$st = $pdo->prepare('INSERT INTO fourriere_scores (pseudo, level, score, stars, ip_hash) VALUES (?, ?, ?, ?, ?)');
$st->execute([$pseudo, $level, $score, $stars, $ip]);

// rang du joueur sur ce quartier
$st = $pdo->prepare('SELECT MAX(score) FROM fourriere_scores WHERE level = ? AND pseudo = ?');
$st->execute([$level, $pseudo]);
$best = (int)$st->fetchColumn();
$st = $pdo->prepare('SELECT COUNT(*) FROM (SELECT pseudo, MAX(score) AS b FROM fourriere_scores WHERE level = ? GROUP BY pseudo) t WHERE t.b > ?');
$st->execute([$level, $best]);
out(['ok' => true, 'best' => $best, 'rank' => (int)$st->fetchColumn() + 1]);
