-- 2500 fake devices for the k6 load test of the MNRE APIs. LOCAL DATABASE ONLY.
-- Run from the server folder: npm run k6:seed   (remove: npm run k6:clean)
--
-- Kept in seeds/load/, so a plain "npm run seed" does not add them.
--
-- Every device has sent data (device_inverters.last_communication_at is set),
-- so API 2 answers VERIFIED with full details: the heaviest case.
-- The first 1000 inverters have energy for 60 days (12 Oct to 10 Dec 2026) for API 3.
--
--   device n (1 to 2500)
--   IMEI            9900000000 + n in 5 digits   e.g. 990000000000001
--   logger serial   LOADGW + n in 5 digits       e.g. LOADGW00001
--   inverter serial LOADINV + n in 5 digits      e.g. LOADINV00001
--
-- Do not start the full server (npm run dev) while these rows exist: it
-- subscribes an MQTT topic for every device. Use npm run mnre-only instead.
-- Safe to run again: old load-test rows are removed first.

SET time_zone = '+05:30';          -- dates below are IST
SET SESSION cte_max_recursion_depth = 3000; -- default 1000, we count to 2500

START TRANSACTION; -- all or nothing

-- 0. Remove rows from an earlier run
DELETE FROM daily_energy     WHERE inv_serial LIKE 'LOADINV%';
DELETE FROM device_inverters WHERE imei LIKE '9900000000%';
DELETE FROM generation_state WHERE inv_serial LIKE 'LOADINV%';
DELETE FROM imei_list        WHERE imei LIKE '9900000000%';
DELETE FROM devices          WHERE imei LIKE '9900000000%';
DELETE FROM inverters        WHERE inv_serial LIKE 'LOADINV%';

-- 1. devices
INSERT INTO devices
    (imei, registered_date, solution, device_version, device_type)
WITH RECURSIVE seq (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 2500)
SELECT CONCAT('9900000000', LPAD(n, 5, '0')), '2026-09-01 10:00:00', 'LOADTEST', 'LOAD', 5
FROM seq;

-- 2. imei_list (logger serial)
INSERT INTO imei_list (imei, serial_number)
WITH RECURSIVE seq (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 2500)
SELECT CONCAT('9900000000', LPAD(n, 5, '0')), CONCAT('LOADGW', LPAD(n, 5, '0'))
FROM seq;

-- 3. inverters (must exist before generation_state and device_inverters)
INSERT INTO inverters (inv_serial, rated_capacity_kw)
WITH RECURSIVE seq (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 2500)
SELECT CONCAT('LOADINV', LPAD(n, 5, '0')), 3.000
FROM seq;

-- 4. generation_state: every inverter has sent data
INSERT INTO generation_state
    (inv_serial, current_lkwh, last_lkwh, state_date, last_reading_at, created_at)
WITH RECURSIVE seq (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 2500)
SELECT CONCAT('LOADINV', LPAD(n, 5, '0')), 1000.000, 1000.000, '2026-12-10',
       '2026-12-10 17:30:00', '2026-09-01 10:05:00'
FROM seq;

-- 5. device_inverters (one inverter per logger)
INSERT INTO device_inverters
    (imei, inv_serial, inv_model, plant_name, address, latitude, longitude, installed_at, removed_at,
     first_communication_at, last_communication_at)
WITH RECURSIVE seq (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 2500)
SELECT CONCAT('9900000000', LPAD(n, 5, '0')), CONCAT('LOADINV', LPAD(n, 5, '0')), 'LOAD INV VD5',
       CONCAT('LOAD PLANT ', n), CONCAT('LOAD ADDRESS ', n, ', Sector 5, Noida 201301'),
       28.536500, 77.392000, '2026-09-01 10:00:00', NULL,
       '2026-09-01 10:05:00', '2026-12-10 17:30:00'
FROM seq;

-- 6. daily_energy: 1000 inverters x 60 days = 60000 rows, 10 kWh a day
INSERT INTO daily_energy (inv_serial, record_date, start_lkwh, end_lkwh, generated_kwh)
WITH RECURSIVE
    inv (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM inv WHERE n < 1000),
    days (d) AS (SELECT 0 UNION ALL SELECT d + 1 FROM days WHERE d < 59)
SELECT CONCAT('LOADINV', LPAD(n, 5, '0')), '2026-10-12' + INTERVAL d DAY,
       400 + d * 10, 410 + d * 10, 10.000
FROM inv CROSS JOIN days;

COMMIT;
