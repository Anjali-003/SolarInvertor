-- =====================================================
-- 003 - Data logger model in imei_list
--
-- MNRE API 2 (spec 6.3) needs metadata.model for every
-- VERIFIED gateway (data logger). It is mandatory.
-- imei_list.serial_number is the logger serial, so the
-- logger model sits next to it.
--
-- NULL until filled (Excel upload or admin).
-- The inverter's own model is device_inverters.inv_model.
--
-- Run: npm run migrate   (from the server folder)
-- It runs this file only once (MySQL has no ADD COLUMN IF NOT EXISTS).
-- =====================================================

ALTER TABLE `imei_list`
  ADD COLUMN `model` varchar(50) DEFAULT NULL AFTER `serial_number`;
