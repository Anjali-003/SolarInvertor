
-- =====================================================
-- MIGRATION 002
-- INVERTER IDENTITY AND COMMUNICATION
-- PART A: ADDITIVE SCHEMA CHANGES
-- =====================================================

USE mqttdb;


-- =====================================================
-- 1. CREATE INVERTER MASTER TABLE
-- =====================================================

CREATE TABLE inverters (

    inv_serial VARCHAR(50) NOT NULL,

    rated_capacity_kw DECIMAL(10,3)
        DEFAULT NULL,

    first_communication_at DATETIME(3)
        DEFAULT NULL,

    last_communication_at DATETIME(3)
        DEFAULT NULL,

    first_energy_at DATETIME(3)
        DEFAULT NULL,

    created_at DATETIME NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    updated_at DATETIME NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (inv_serial)

) ENGINE = InnoDB

DEFAULT CHARSET = utf8mb4

COLLATE = utf8mb4_0900_ai_ci;


-- =====================================================
-- 2. DATALOGGER COMMUNICATION TIMESTAMPS
-- =====================================================

ALTER TABLE devices

ADD COLUMN first_communication_at
    DATETIME(3) DEFAULT NULL
    AFTER first_energy_at,

ADD COLUMN last_communication_at
    DATETIME(3) DEFAULT NULL
    AFTER first_communication_at;


-- =====================================================
-- 3. RAW MESSAGE IDENTITY
-- =====================================================

ALTER TABLE messages

ADD COLUMN inv_serial
    VARCHAR(50) DEFAULT NULL
    AFTER imei,

ADD INDEX idx_messages_inv_serial_time (
    inv_serial,
    created_at,
    id
);


-- =====================================================
-- 4. ENERGY HISTORY IDENTITY
-- =====================================================

ALTER TABLE energy_history

ADD COLUMN inv_serial
    VARCHAR(50) DEFAULT NULL
    AFTER imei,

ADD INDEX idx_energy_inv_serial_time (
    inv_serial,
    recorded_at
);


-- =====================================================
-- 5. SOLAR POWER HISTORY IDENTITY
-- =====================================================

ALTER TABLE solar_power_history

ADD COLUMN inv_serial
    VARCHAR(50) DEFAULT NULL
    AFTER imei,

ADD INDEX idx_solar_power_inv_serial_time (
    inv_serial,
    recorded_at
);


-- =====================================================
-- 6. GENERATION STATE IDENTITY
-- =====================================================

ALTER TABLE generation_state

ADD COLUMN inv_serial
    VARCHAR(50) DEFAULT NULL
    AFTER imei;


-- =====================================================
-- 7. DAILY ENERGY IDENTITY
-- =====================================================

ALTER TABLE daily_energy

ADD COLUMN inv_serial
    VARCHAR(50) DEFAULT NULL
    AFTER imei;


-- =====================================================
-- END OF PART A
--
-- Existing primary keys and foreign keys are retained.
-- No historical records are deleted.
-- No historical generation is recalculated.
-- =====================================================
