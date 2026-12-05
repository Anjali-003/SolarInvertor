-- =====================================================
-- 001 - MNRE API clients
--
-- Credentials the National Portal uses to call
-- POST /pmsgmby/v1/auth/token (MNRE API 1).
--
-- - secret_hash: bcrypt hash; the plain secret is never
--   stored.
-- - old_secret_hash / old_secret_expires_at: during secret
--   rotation the previous secret keeps working for 7 days
--   (Spec Section 3).
-- - status LOCKED: credentials are rejected with PMSG-1108.
--
-- Manage rows with: node scripts/mnreClient.js
-- Safe to run more than once.
-- Run: mysql -u <user> -p mqttdb < server/migrations/001_mnre_clients.sql
-- =====================================================

CREATE TABLE IF NOT EXISTS `mnre_clients` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `client_id` varchar(100) NOT NULL,
  `secret_hash` varchar(100) NOT NULL,
  `old_secret_hash` varchar(100) DEFAULT NULL,
  `old_secret_expires_at` datetime DEFAULT NULL,
  `status` enum('ACTIVE','LOCKED') NOT NULL DEFAULT 'ACTIVE',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_client_id` (`client_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
