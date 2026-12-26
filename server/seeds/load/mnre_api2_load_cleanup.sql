-- Removes the k6 load-test devices added by mnre_api2_load_data.sql.
-- LOCAL DATABASE ONLY. Run from the server folder: npm run k6:clean
--
-- Load-test devices are the only ones whose IMEI starts with 9900000000,
-- and whose inverter serial starts with LOADINV.

START TRANSACTION; -- all or nothing

DELETE FROM daily_energy     WHERE inv_serial LIKE 'LOADINV%';
DELETE FROM device_inverters WHERE imei LIKE '9900000000%';
DELETE FROM generation_state WHERE inv_serial LIKE 'LOADINV%';
DELETE FROM imei_list        WHERE imei LIKE '9900000000%';
DELETE FROM devices          WHERE imei LIKE '9900000000%';
DELETE FROM inverters        WHERE inv_serial LIKE 'LOADINV%';

COMMIT;
