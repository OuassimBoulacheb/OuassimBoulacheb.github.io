-- Base du classement de Fourrière
CREATE DATABASE IF NOT EXISTS fourriere CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE fourriere;

CREATE TABLE IF NOT EXISTS fourriere_scores (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pseudo     VARCHAR(16)  NOT NULL,
  level      TINYINT      NOT NULL,
  score      INT          NOT NULL,
  stars      TINYINT      NOT NULL DEFAULT 0,
  ip_hash    CHAR(64)     NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_level_score (level, score),
  INDEX idx_pseudo (pseudo),
  INDEX idx_ip_time (ip_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Utilisateur dédié (remplace le mot de passe)
-- CREATE USER 'fourriere'@'localhost' IDENTIFIED BY 'change-moi';
-- GRANT SELECT, INSERT ON fourriere.* TO 'fourriere'@'localhost';
