// const pool = require("../../config/database");

// const {
//     normaliseSerial,
//     getTodayIST,
//     getDateRange,
//     roundEnergy
// } = require("../utils/generationUtils");

// // =====================================================
// // FIND INVERTER ASSIGNMENTS
// // =====================================================

// async function findInverterAssignments(serials) {
//     const found = new Map();

//     if (serials.length === 0) {
//         return found;
//     }

//     const [rows] = await pool.query(
//         `
//         SELECT
//             di.id,
//             di.inv_serial,
//             di.imei,

//             DATE_FORMAT(
//                 di.installed_at,
//                 '%Y-%m-%d'
//             ) AS installed_date,

//             DATE_FORMAT(
//                 di.removed_at,
//                 '%Y-%m-%d'
//             ) AS removed_date

//         FROM device_inverters AS di

//         JOIN devices AS d
//             ON d.imei = di.imei

//         JOIN imei_list AS il
//             ON il.imei = di.imei

//         JOIN generation_state AS gs
//             ON gs.imei = di.imei

//         WHERE di.inv_serial IN (?)
//           AND gs.last_reading_at IS NOT NULL

//         ORDER BY di.installed_at, di.id
//         `,
//         [serials]
//     );

//     for (const row of rows) {
//         const serial = normaliseSerial(
//             row.inv_serial
//         );

//         if (!found.has(serial)) {
//             found.set(serial, []);
//         }

//         found.get(serial).push(row);
//     }

//     return found;
// }

// // =====================================================
// // FETCH DAILY ENERGY IN BULK
// // =====================================================

// async function findDailyEnergy(
//     imeis,
//     fromDate,
//     toDate
// ) {
//     const found = new Map();

//     if (imeis.length === 0) {
//         return found;
//     }

//     const [rows] = await pool.query(
//         `
//         SELECT
//             imei,

//             DATE_FORMAT(
//                 record_date,
//                 '%Y-%m-%d'
//             ) AS record_date,

//             generated_kwh

//         FROM daily_energy

//         WHERE imei IN (?)
//           AND record_date BETWEEN ? AND ?
//         `,
//         [imeis, fromDate, toDate]
//     );

//     for (const row of rows) {
//         if (!found.has(row.imei)) {
//             found.set(row.imei, new Map());
//         }

//         found.get(row.imei).set(
//             row.record_date,
//             Number(row.generated_kwh)
//         );
//     }

//     return found;
// }

// // =====================================================
// // UNKNOWN INVERTER RESPONSE
// // =====================================================

// function buildNotFound(serial) {
//     return {
//         serialNumber: serial,
//         maxDailyEnergyKwh: null,
//         totalEnergyKwh: null,
//         lifetimeEnergyKwh: null,
//         dailyGeneration: null
//     };
// }

// // =====================================================
// // CHECK ASSIGNMENT DATE
// // =====================================================

// function isAssignedOnDate(assignment, date) {
//     if (date < assignment.installed_date) {
//         return false;
//     }

//     if (
//         assignment.removed_date !== null &&
//         date > assignment.removed_date
//     ) {
//         return false;
//     }

//     return true;
// }

// // =====================================================
// // BUILD ONE INVERTER RESPONSE
// // =====================================================

// function buildInverterResult(
//     serial,
//     assignments,
//     dates,
//     energyMap,
//     today
// ) {
//     const dailyGeneration = [];

//     let maxDailyEnergyKwh = null;
//     let totalEnergyKwh = 0;
//     let availableDays = 0;

//     for (const date of dates) {
//         let energyKwh = null;

//         const assignedImeis = new Set();

//         for (const assignment of assignments) {
//             if (isAssignedOnDate(assignment, date)) {
//                 assignedImeis.add(assignment.imei);
//             }
//         }

//         for (const imei of assignedImeis) {
//             const deviceEnergy = energyMap.get(imei);

//             if (!deviceEnergy || !deviceEnergy.has(date)) {
//                 continue;
//             }

//             const value = deviceEnergy.get(date);

//             if (!Number.isFinite(value) || value < 0) {
//                 throw new Error(
//                     "Invalid stored daily generation"
//                 );
//             }

//             if (energyKwh === null) {
//                 energyKwh = 0;
//             }

//             energyKwh += value;
//         }

//         let dataStatus = null;

//         if (energyKwh !== null) {
//             energyKwh = roundEnergy(energyKwh);

//             availableDays++;

//             totalEnergyKwh += energyKwh;

//             if (
//                 maxDailyEnergyKwh === null ||
//                 energyKwh > maxDailyEnergyKwh
//             ) {
//                 maxDailyEnergyKwh = energyKwh;
//             }

//             if (date === today) {
//                 dataStatus = "PARTIAL";
//             }
//         }

//         dailyGeneration.push({
//             date,
//             energyKwh,
//             dataStatus
//         });
//     }

//     return {
//         serialNumber: serial,

//         maxDailyEnergyKwh,

//         totalEnergyKwh:
//             availableDays > 0
//                 ? roundEnergy(totalEnergyKwh)
//                 : null,

//         lifetimeEnergyKwh: null,

//         dailyGeneration
//     };
// }

// // =====================================================
// // MAIN API 3 SERVICE
// // =====================================================

// async function getDailyGenerationData(
//     inverterSerialNumbers,
//     fromDate,
//     toDate
// ) {
//     const today = getTodayIST();

//     const dates = getDateRange(
//         fromDate,
//         toDate
//     );

//     // Remove duplicates only for database queries.
//     // Original request order is preserved in the response.

//     const normalisedSerials = [
//         ...new Set(
//             inverterSerialNumbers
//                 .map(normaliseSerial)
//                 .filter(Boolean)
//         )
//     ];

//     // Query 1: inverter-to-logger assignments.

//     const assignmentsMap =
//         await findInverterAssignments(
//             normalisedSerials
//         );

//     const imeis = new Set();

//     for (const assignments of assignmentsMap.values()) {
//         for (const assignment of assignments) {
//             imeis.add(assignment.imei);
//         }
//     }

//     // Query 2: daily generation for all relevant loggers.

//     const energyMap = await findDailyEnergy(
//         [...imeis],
//         fromDate,
//         toDate
//     );

//     const inverters = inverterSerialNumbers.map(
//         (serial) => {
//             const normalised = normaliseSerial(serial);

//             const assignments =
//                 assignmentsMap.get(normalised);

//             if (!assignments) {
//                 return buildNotFound(serial);
//             }

//             return buildInverterResult(
//                 serial,
//                 assignments,
//                 dates,
//                 energyMap,
//                 today
//             );
//         }
//     );

//     return {
//         fromDate,
//         toDate,
//         unit: "kWh",
//         inverters
//     };
// }

// module.exports = {
//     getDailyGenerationData
// };


const pool = require("../../config/database");

const {
    normaliseSerial,
    getTodayIST,
    getDateRange,
    roundEnergy
} = require("../utils/generationUtils");


// =====================================================
// VALIDATE NORMALISED SERIAL NUMBER
// =====================================================

function normaliseRequestedSerial(serial) {

    const normalised = normaliseSerial(serial);

    return normalised.length > 0 &&
           normalised.length <= 50

        ? normalised

        : null;

}


// =====================================================
// FIND KNOWN INVERTERS
//
// Inverter identity comes from inverters.
//
// Communication timestamps come from
// device_inverters.
//
// No IMEI-based generation lookup.
// =====================================================

async function findInverters(serials) {

    const found = new Map();

    if (serials.length === 0) {

        return found;

    }

    const [rows] = await pool.query(
        `
SELECT /*+ MAX_EXECUTION_TIME(20000) */

    i.inv_serial,
            i.inv_serial,

            DATE_FORMAT(
                di.first_communication_at,
                '%Y-%m-%d'
            ) AS first_communication_date,

            DATE_FORMAT(
                di.last_communication_at,
                '%Y-%m-%d'
            ) AS last_communication_date

        FROM inverters AS i

        JOIN device_inverters AS di
            ON di.inv_serial = i.inv_serial

        WHERE i.inv_serial IN (?)

          AND di.first_communication_at IS NOT NULL

          AND di.last_communication_at IS NOT NULL

          AND di.last_communication_at >=
              di.first_communication_at

        `,
        [serials]
    );


    for (const row of rows) {

        if (found.has(row.inv_serial)) {

            throw new Error(
                "Duplicate inverter assignment"
            );

        }

        found.set(row.inv_serial, row);

    }

    return found;

}


// =====================================================
// FETCH DAILY ENERGY IN BULK
//
// Generation is retrieved directly using inv_serial.
//
// No installation date calculations.
// No datalogger history calculations.
// No recalculation of LKWH.
// =====================================================

async function findDailyEnergy(
    serials,
    fromDate,
    toDate
) {

    const found = new Map();

    if (serials.length === 0) {

        return found;

    }

    const [rows] = await pool.query(
        `
SELECT /*+ MAX_EXECUTION_TIME(20000) */
    i.inv_serial,
            inv_serial,

            DATE_FORMAT(
                record_date,
                '%Y-%m-%d'
            ) AS record_date,

            generated_kwh

        FROM daily_energy

        WHERE inv_serial IN (?)

          AND record_date BETWEEN ? AND ?

        `,
        [
            serials,
            fromDate,
            toDate
        ]
    );


    for (const row of rows) {

        const value = Number(
            row.generated_kwh
        );

        if (
            row.generated_kwh === null ||
            !Number.isFinite(value) ||
            value < 0
        ) {

            throw new Error(
                "Invalid stored daily generation"
            );

        }

        if (!found.has(row.inv_serial)) {

            found.set(
                row.inv_serial,
                new Map()
            );

        }

        found.get(row.inv_serial).set(
            row.record_date,
            value
        );

    }

    return found;

}


// =====================================================
// UNKNOWN INVERTER RESPONSE
//
// MNRE Section 7.3:
//
// Unknown inverter must not cause the complete
// request to fail.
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
// BUILD DAILY GENERATION RESPONSE
// =====================================================

function buildInverterResult(
    serial,
    inverter,
    dates,
    dailyEnergy,
    today
) {

    let maxDailyEnergyKwh = null;

    let totalEnergyKwh = 0;

    let availableDays = 0;


    const dailyGeneration = dates.map(date => {

        let energyKwh = null;

        let dataStatus = null;


        // =============================================
        // BEFORE FIRST COMMUNICATION
        // =============================================

        if (
            date < inverter.first_communication_date
        ) {

            dataStatus = "NO_DATA";

        }


        // =============================================
        // STORED DAILY GENERATION EXISTS
        // =============================================

        else if (dailyEnergy?.has(date)) {

            energyKwh = roundEnergy(
                dailyEnergy.get(date)
            );

            availableDays++;

            totalEnergyKwh += energyKwh;


            // Maximum generation within requested range.

            if (
                maxDailyEnergyKwh === null ||
                energyKwh > maxDailyEnergyKwh
            ) {

                maxDailyEnergyKwh = energyKwh;

            }


            // Today is incomplete.
            //
            // For historical days we do not claim
            // ACTUAL without checking offline gaps.

            dataStatus =
                date === today
                    ? "PARTIAL"
                    : null;

        }


        // =============================================
        // AFTER LAST COMMUNICATION
        // =============================================

        else if (
            date > inverter.last_communication_date
        ) {

            dataStatus = "NO_DATA";

        }


        // =============================================
        // MISSING DAILY RECORD WITHIN COMMUNICATION RANGE
        //
        // energyKwh remains null.
        // dataStatus remains null because completeness
        // cannot be determined from daily_energy alone.
        // =============================================


        return {

            date,

            energyKwh,

            dataStatus

        };

    });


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
// MAIN MNRE API 3 SERVICE
// =====================================================

async function getDailyGenerationData(
    inverterSerialNumbers,
    fromDate,
    toDate
) {

    const today = getTodayIST();


    // =============================================
    // NORMALISE AND DEDUPLICATE SERIAL NUMBERS
    //
    // Deduplication is only for database queries.
    // Response order and duplicates are preserved.
    // =============================================

    const serials = [

        ...new Set(

            inverterSerialNumbers

                .map(normaliseRequestedSerial)

                .filter(Boolean)

        )

    ];


    // =============================================
    // QUERY 1: FIND INVERTERS
    // =============================================

    const known = await findInverters(
        serials
    );


    // =============================================
    // QUERY 2: FETCH DAILY GENERATION
    // =============================================

    const energyMap = await findDailyEnergy(

        [...known.keys()],

        fromDate,

        toDate

    );


    // =============================================
    // BUILD INCLUSIVE DATE RANGE
    // =============================================

    const dates =

        known.size > 0

            ? getDateRange(fromDate, toDate)

            : [];


    // =============================================
    // BUILD INDIVIDUAL INVERTER RESPONSES
    // =============================================

    const inverters = inverterSerialNumbers.map(

        serial => {

            const normalised =
                normaliseRequestedSerial(serial);


            const inverter = known.get(
                normalised
            );


            if (!inverter) {

                return buildNotFound(serial);

            }


            return buildInverterResult(

                serial,

                inverter,

                dates,

                energyMap.get(normalised),

                today

            );

        }

    );


    // =============================================
    // FINAL RESPONSE
    // =============================================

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