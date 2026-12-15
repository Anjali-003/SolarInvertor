const pool = require("../../config/database");

const {
    normaliseSerial,
    getTodayIST,
    getDateRange,
    roundEnergy
} = require("../utils/generationUtils");

// =====================================================
// FIND INVERTER ASSIGNMENTS
// =====================================================

async function findInverterAssignments(serials) {
    const found = new Map();

    if (serials.length === 0) {
        return found;
    }

    const [rows] = await pool.query(
        `
        SELECT
            di.id,
            di.inv_serial,
            di.imei,

            DATE_FORMAT(
                di.installed_at,
                '%Y-%m-%d'
            ) AS installed_date,

            DATE_FORMAT(
                di.removed_at,
                '%Y-%m-%d'
            ) AS removed_date

        FROM device_inverters AS di

        JOIN devices AS d
            ON d.imei = di.imei

        JOIN imei_list AS il
            ON il.imei = di.imei

        JOIN generation_state AS gs
            ON gs.imei = di.imei

        WHERE di.inv_serial IN (?)
          AND gs.last_reading_at IS NOT NULL

        ORDER BY di.installed_at, di.id
        `,
        [serials]
    );

    for (const row of rows) {
        const serial = normaliseSerial(
            row.inv_serial
        );

        if (!found.has(serial)) {
            found.set(serial, []);
        }

        found.get(serial).push(row);
    }

    return found;
}

// =====================================================
// FETCH DAILY ENERGY IN BULK
// =====================================================

async function findDailyEnergy(
    imeis,
    fromDate,
    toDate
) {
    const found = new Map();

    if (imeis.length === 0) {
        return found;
    }

    const [rows] = await pool.query(
        `
        SELECT
            imei,

            DATE_FORMAT(
                record_date,
                '%Y-%m-%d'
            ) AS record_date,

            generated_kwh

        FROM daily_energy

        WHERE imei IN (?)
          AND record_date BETWEEN ? AND ?
        `,
        [imeis, fromDate, toDate]
    );

    for (const row of rows) {
        if (!found.has(row.imei)) {
            found.set(row.imei, new Map());
        }

        found.get(row.imei).set(
            row.record_date,
            Number(row.generated_kwh)
        );
    }

    return found;
}

// =====================================================
// UNKNOWN INVERTER RESPONSE
// =====================================================

function buildNotFound(serial) {
    return {
        serialNumber: serial,
        maxDailyEnergyKwh: null,
        totalEnergyKwh: null,
        lifetimeEnergyKwh: null,
        dailyGeneration: null
    };
}

// =====================================================
// CHECK ASSIGNMENT DATE
// =====================================================

function isAssignedOnDate(assignment, date) {
    if (date < assignment.installed_date) {
        return false;
    }

    if (
        assignment.removed_date !== null &&
        date > assignment.removed_date
    ) {
        return false;
    }

    return true;
}

// =====================================================
// BUILD ONE INVERTER RESPONSE
// =====================================================

function buildInverterResult(
    serial,
    assignments,
    dates,
    energyMap,
    today
) {
    const dailyGeneration = [];

    let maxDailyEnergyKwh = null;
    let totalEnergyKwh = 0;
    let availableDays = 0;

    for (const date of dates) {
        let energyKwh = null;

        const assignedImeis = new Set();

        for (const assignment of assignments) {
            if (isAssignedOnDate(assignment, date)) {
                assignedImeis.add(assignment.imei);
            }
        }

        for (const imei of assignedImeis) {
            const deviceEnergy = energyMap.get(imei);

            if (!deviceEnergy || !deviceEnergy.has(date)) {
                continue;
            }

            const value = deviceEnergy.get(date);

            if (!Number.isFinite(value) || value < 0) {
                throw new Error(
                    "Invalid stored daily generation"
                );
            }

            if (energyKwh === null) {
                energyKwh = 0;
            }

            energyKwh += value;
        }

        let dataStatus = null;

        if (energyKwh !== null) {
            energyKwh = roundEnergy(energyKwh);

            availableDays++;

            totalEnergyKwh += energyKwh;

            if (
                maxDailyEnergyKwh === null ||
                energyKwh > maxDailyEnergyKwh
            ) {
                maxDailyEnergyKwh = energyKwh;
            }

            if (date === today) {
                dataStatus = "PARTIAL";
            }
        }

        dailyGeneration.push({
            date,
            energyKwh,
            dataStatus
        });
    }

    return {
        serialNumber: serial,

        maxDailyEnergyKwh,

        totalEnergyKwh:
            availableDays > 0
                ? roundEnergy(totalEnergyKwh)
                : null,

        lifetimeEnergyKwh: null,

        dailyGeneration
    };
}

// =====================================================
// MAIN API 3 SERVICE
// =====================================================

async function getDailyGenerationData(
    inverterSerialNumbers,
    fromDate,
    toDate
) {
    const today = getTodayIST();

    const dates = getDateRange(
        fromDate,
        toDate
    );

    // Remove duplicates only for database queries.
    // Original request order is preserved in the response.

    const normalisedSerials = [
        ...new Set(
            inverterSerialNumbers
                .map(normaliseSerial)
                .filter(Boolean)
        )
    ];

    // Query 1: inverter-to-logger assignments.

    const assignmentsMap =
        await findInverterAssignments(
            normalisedSerials
        );

    const imeis = new Set();

    for (const assignments of assignmentsMap.values()) {
        for (const assignment of assignments) {
            imeis.add(assignment.imei);
        }
    }

    // Query 2: daily generation for all relevant loggers.

    const energyMap = await findDailyEnergy(
        [...imeis],
        fromDate,
        toDate
    );

    const inverters = inverterSerialNumbers.map(
        (serial) => {
            const normalised = normaliseSerial(serial);

            const assignments =
                assignmentsMap.get(normalised);

            if (!assignments) {
                return buildNotFound(serial);
            }

            return buildInverterResult(
                serial,
                assignments,
                dates,
                energyMap,
                today
            );
        }
    );

    return {
        fromDate,
        toDate,
        unit: "kWh",
        inverters
    };
}

module.exports = {
    getDailyGenerationData
};