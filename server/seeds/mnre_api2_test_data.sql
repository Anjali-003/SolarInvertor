-- =====================================================
-- Sample data for testing MNRE API 2 (POST /pmsgmby/v1/devices/verify)
--
-- LOCAL / TEST DATABASE ONLY. Never run on production:
-- it adds fake devices with a dummy mqtt_password.
--
-- Needs first: migrations/002_mnre_device_details.sql
--              migrations/003_imei_list_model.sql
--
-- Check first (devices, imei_list, generation_state have no
-- migration in this repo, so their indexes are not guaranteed):
--   SHOW INDEX FROM devices;          -- imei must be Non_unique = 0
--   SHOW INDEX FROM imei_list;        -- imei and serial_number Non_unique = 0
--   SHOW INDEX FROM generation_state; -- imei is the PRIMARY key
-- Without these, INSERT IGNORE cannot skip existing rows and
-- would add a second row for the same IMEI.
--
-- Safe to run more than once:
-- - devices, imei_list, generation_state: INSERT IGNORE,
--   so existing (real) rows are never changed.
-- - imei_list.model: filled only where it is still NULL.
-- - device_inverters: SAMPLEINV% rows are deleted and
--   inserted again. Other rows are not touched.
--
-- Run (from the repo root):
-- mysql -u <user> -p mqttdb < server/seeds/mnre_api2_test_data.sql
-- or open it in MySQL Workbench and run all.
--
-- Serials to use in Postman:
-- | Serial            | List     | Expected   | Why                              |
-- | SSGS01K2600010    | gateway  | VERIFIED   | sold + has sent data             |
-- | SSGS01K2600099    | gateway  | NOT_FOUND  | in imei_list, not sold (devices) |
-- | SAMPLEGW012345    | gateway  | NOT_FOUND  | sold, never sent data            |
-- | SAMPLEINV073685   | inverter | VERIFIED   | on logger SSGS01K2600010         |
-- | SAMPLEINV012345   | inverter | NOT_FOUND  | its logger never sent data       |
-- =====================================================

-- devices.registered_date is a TIMESTAMP; values below are IST.
SET time_zone = '+05:30';

-- All or nothing: if any statement fails (for example migration 003
-- not run, so imei_list.model is missing), nothing below is saved.
START TRANSACTION;

-- -----------------------------------------------------
-- 1. devices (sold loggers)
-- mqtt_password is NOT NULL; a dummy text is used. It is
-- not AES-encrypted, so the certificate/config API will
-- fail for these IMEIs. Not needed for MNRE tests.
-- -----------------------------------------------------
INSERT IGNORE INTO devices
    (imei, registered_date, solution, device_version, device_type, mqtt_password, rated_capacity_kw)
VALUES
    ('123456789012345', '2026-09-14 14:38:10', 'All Set',                   '2.0',   5, 'SAMPLE-NOT-ENCRYPTED', NULL),
    ('123456789012346', '2026-09-14 18:20:56', 'All is well',               '3.0',   5, 'SAMPLE-NOT-ENCRYPTED', NULL),
    ('123456789012347', '2026-09-14 18:53:41', 'AllIsWell',                 '4.0',   5, 'SAMPLE-NOT-ENCRYPTED', NULL),
    ('123456789012348', '2026-09-17 12:20:57', 'ProblemSolved',             '5.0',   5, 'SAMPLE-NOT-ENCRYPTED', NULL),
    ('123456789012349', '2026-09-17 12:27:58', 'Data Successfully Fetched', '6.0',   5, 'SAMPLE-NOT-ENCRYPTED', NULL),
    ('123456789012361', '2026-09-26 13:55:25', NULL,                        'DL01',  7, 'SAMPLE-NOT-ENCRYPTED', 27.360),
    ('863438080073685', '2026-09-11 15:57:42', 'DL01',                      'SST01', 5, 'SAMPLE-NOT-ENCRYPTED', 2.000),
    ('863438080073768', '2026-09-18 11:29:33', 'DL01',                      'SST01', 5, 'SAMPLE-NOT-ENCRYPTED', 2.000),
    ('863438080077942', '2026-09-17 16:03:45', 'Real Device 4',             '1.0',   5, 'SAMPLE-NOT-ENCRYPTED', NULL),
    ('863438080631565', '2026-09-17 16:03:17', 'Real Device 3',             '1.0',   5, 'SAMPLE-NOT-ENCRYPTED', NULL),
    ('963438080073678', '2026-09-17 17:23:56', 'DL01',                      'SST01', 5, 'SAMPLE-NOT-ENCRYPTED', 2.000);

-- -----------------------------------------------------
-- 2. imei_list (logger serial + logger model)
-- 123456789012350 is NOT in devices on purpose (not sold).
-- -----------------------------------------------------
INSERT IGNORE INTO imei_list (imei, serial_number, model)
VALUES
    ('123456789012345', 'SAMPLEGW012345', 'SAMPLE LOGGER DL01'),
    ('123456789012346', 'SAMPLEGW012346', 'SAMPLE LOGGER DL01'),
    ('123456789012347', 'SAMPLEGW012347', 'SAMPLE LOGGER DL01'),
    ('123456789012348', 'SAMPLEGW012348', 'SAMPLE LOGGER DL01'),
    ('123456789012349', 'SAMPLEGW012349', 'SAMPLE LOGGER DL01'),
    ('123456789012350', 'SSGS01K2600099', 'SAMPLE LOGGER DL01'),
    ('123456789012361', 'SAMPLEGW012361', 'SAMPLE LOGGER DL01'),
    ('863438080073685', 'SSGS01K2600010', 'SAMPLE LOGGER DL01'),
    ('863438080073768', 'SAMPLEGW073768', 'SAMPLE LOGGER DL01'),
    ('863438080077942', 'SAMPLEGW077942', 'SAMPLE LOGGER DL01'),
    ('863438080631565', 'SAMPLEGW631565', 'SAMPLE LOGGER DL01'),
    ('963438080073678', 'SAMPLEGW073678', 'SAMPLE LOGGER DL01');

-- Rows that already existed (without a model) get the sample model,
-- but only when BOTH imei and serial match the sample above.
-- A real logger on one of these IMEIs with another serial is not touched.
UPDATE imei_list
SET model = 'SAMPLE LOGGER DL01'
WHERE model IS NULL
  AND (imei, serial_number) IN (
    ('123456789012345', 'SAMPLEGW012345'),
    ('123456789012346', 'SAMPLEGW012346'),
    ('123456789012347', 'SAMPLEGW012347'),
    ('123456789012348', 'SAMPLEGW012348'),
    ('123456789012349', 'SAMPLEGW012349'),
    ('123456789012350', 'SSGS01K2600099'),
    ('123456789012361', 'SAMPLEGW012361'),
    ('863438080073685', 'SSGS01K2600010'),
    ('863438080073768', 'SAMPLEGW073768'),
    ('863438080077942', 'SAMPLEGW077942'),
    ('863438080631565', 'SAMPLEGW631565'),
    ('963438080073678', 'SAMPLEGW073678')
  );

-- If a sample serial below says NOT_FOUND on your DB, check which
-- serial your DB already has for that IMEI (INSERT IGNORE kept yours):
--   SELECT imei, serial_number, model FROM imei_list WHERE imei = '863438080073685';

-- -----------------------------------------------------
-- 3. generation_state: only 863438080073685 has "sent data"
-- (last_reading_at not NULL). That is what makes
-- SSGS01K2600010 and SAMPLEINV073685 VERIFIED.
-- created_at = first communication (2026-09-11 16:05 IST).
-- -----------------------------------------------------
INSERT IGNORE INTO generation_state
    (imei, current_lkwh, last_lkwh, state_date, last_reading_at, created_at)
VALUES
    ('863438080073685', 1250.500, 1250.500, '2026-12-08', '2026-12-08 17:30:00', '2026-09-11 16:05:00');

-- -----------------------------------------------------
-- 4. device_inverters (inverter serial -> logger, site)
-- -----------------------------------------------------
DELETE FROM device_inverters WHERE inv_serial LIKE 'SAMPLEINV%';

INSERT INTO device_inverters
    (imei, inv_serial, inv_model, plant_name, address, latitude, longitude, installed_at, removed_at)
VALUES
    ('863438080073685', 'SAMPLEINV073685', 'SAMPLE INV VD5', 'SAMPLE PLANT 073685', 'SAMPLE ADDRESS 1, Sector 5, Noida 201301',  28.536500, 77.392000, '2026-09-11 15:57:42', NULL),
    ('123456789012345', 'SAMPLEINV012345', 'SAMPLE INV VD5', 'SAMPLE PLANT 012345', 'SAMPLE ADDRESS 2, Sector 5, Noida 201301',  28.537500, 77.393000, '2026-09-14 14:38:10', NULL),
    ('123456789012346', 'SAMPLEINV012346', 'SAMPLE INV VD5', 'SAMPLE PLANT 012346', 'SAMPLE ADDRESS 3, Sector 5, Noida 201301',  28.538500, 77.394000, '2026-09-14 18:20:56', NULL),
    ('123456789012347', 'SAMPLEINV012347', 'SAMPLE INV VD5', 'SAMPLE PLANT 012347', 'SAMPLE ADDRESS 4, Sector 5, Noida 201301',  28.539500, 77.395000, '2026-09-14 18:53:41', NULL),
    ('123456789012348', 'SAMPLEINV012348', 'SAMPLE INV VD5', 'SAMPLE PLANT 012348', 'SAMPLE ADDRESS 5, Sector 5, Noida 201301',  28.540500, 77.396000, '2026-09-17 12:20:57', NULL),
    ('123456789012349', 'SAMPLEINV012349', 'SAMPLE INV VD5', 'SAMPLE PLANT 012349', 'SAMPLE ADDRESS 6, Sector 5, Noida 201301',  28.541500, 77.397000, '2026-09-17 12:27:58', NULL),
    ('863438080631565', 'SAMPLEINV631565', 'SAMPLE INV VD5', 'SAMPLE PLANT 631565', 'SAMPLE ADDRESS 7, Sector 5, Noida 201301',  28.542500, 77.398000, '2026-09-17 16:03:17', NULL),
    ('863438080077942', 'SAMPLEINV077942', 'SAMPLE INV VD5', 'SAMPLE PLANT 077942', 'SAMPLE ADDRESS 8, Sector 5, Noida 201301',  28.543500, 77.399000, '2026-09-17 16:03:45', NULL),
    ('963438080073678', 'SAMPLEINV073678', 'SAMPLE INV VD5', 'SAMPLE PLANT 073678', 'SAMPLE ADDRESS 9, Sector 5, Noida 201301',  28.544500, 77.400000, '2026-09-17 17:23:56', NULL),
    ('863438080073768', 'SAMPLEINV073768', 'SAMPLE INV VD5', 'SAMPLE PLANT 073768', 'SAMPLE ADDRESS 10, Sector 5, Noida 201301', 28.545500, 77.401000, '2026-09-18 11:29:33', NULL),
    ('123456789012361', 'SAMPLEINV012361', 'SAMPLE INV VD7', 'SAMPLE PLANT 012361', 'SAMPLE ADDRESS 11, Sector 5, Noida 201301', 28.546500, 77.402000, '2026-09-26 13:55:25', NULL);

COMMIT;
