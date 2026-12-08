-- =====================================================
-- 002 - Device details for MNRE API 2 / API 3
--
-- device_inverters: which inverter (nameplate serial)
-- was on which logger (IMEI), where, from when to when.
-- MNRE asks by INVERTER serial; our data is by IMEI.
-- - removed_at NULL = inverter is on this logger now.
-- - Logger or inverter replaced, or logger moved to
--   another site: set removed_at on the old row, insert
--   a new row. Never delete old rows: MNRE wants each
--   inverter's full history.
-- - Site (plant_name, address, latitude, longitude) is
--   kept per row, so an old row keeps its old site even
--   if the logger later moves to another house.
-- - inv_serial stored normalised (A-Z, 0-9, upper case),
--   max 50 characters (MNRE spec 6.2).
--
-- imei_list.serial_number stays the DATA LOGGER serial.
--
-- Run once:
-- mysql -u <user> -p mqttdb < server/migrations/002_mnre_device_details.sql
-- =====================================================

CREATE TABLE IF NOT EXISTS `device_inverters` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `imei` varchar(50) NOT NULL,
  `inv_serial` varchar(50) NOT NULL,
  `inv_model` varchar(50) DEFAULT NULL,
  `plant_name` varchar(100) DEFAULT NULL,
  `address` varchar(500) DEFAULT NULL,
  `latitude` decimal(9,6) DEFAULT NULL,
  `longitude` decimal(9,6) DEFAULT NULL,
  `installed_at` datetime NOT NULL,
  `removed_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_device_inverters_serial` (`inv_serial`),
  KEY `idx_device_inverters_imei` (`imei`, `installed_at`),
  CONSTRAINT `fk_device_inverters_device` FOREIGN KEY (`imei`) REFERENCES `devices` (`imei`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
