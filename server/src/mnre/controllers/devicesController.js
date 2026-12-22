// =====================================================
// MNRE API 2 - Verify Devices
// POST /pmsgmby/v1/devices/verify
// (Spec Section 6)
//
// Request:  { gatewaySerialNumbers, inverterSerialNumbers,
//             includeMetadata }
// Response: { gateways: [...], inverters: [...] }
//           one item per submitted serial, same order
// =====================================================

const pool = require("../../config/database");
const { sendSuccess, sendError, formatIST } = require("../utils/envelope");
const serverErrorCode = require("../utils/serverError");

const {
    normaliseSerial
} = require("../utils/generationUtils");

const MAX_SERIALS = 5000;
const MAX_SERIAL_LENGTH = 50;

// Spec 6.2: remove everything except A-Z, a-z, 0-9,
// then upper case. "inv-1234" and "INV 1234" -> "INV1234"
// function normaliseSerial(serial) {
//     const onlyLettersAndDigits = serial.replace(/[^A-Za-z0-9]/g, "");
//     return onlyLettersAndDigits.toUpperCase();
// }

// Returns an error message if the list is not
// undefined/null or an array of strings, else null.
function checkSerialList(list) {
    // if (list === undefined || list === null) {
        if (list === undefined) {

        return null;
    }

    if (!Array.isArray(list)) {
        return "must be an array";
    }

    for (const serial of list) {
        if (typeof serial !== "string") {
            return "must contain only strings";
        }
    }

    return null;
}

function isValidSerial(normalised) {
    return normalised !== "" && normalised.length <= MAX_SERIAL_LENGTH;
}

// Normalised form of every valid serial in the list
// (INVALID_FORMAT ones are left out of the DB query).
//OLD CODE
// function validNormalised(serials) {
//     const result = [];

//     for (const serial of serials) {
//         const normalised = normaliseSerial(serial);

//         if (isValidSerial(normalised)) {
//             result.push(normalised);
//         }
//     }

//     return result;
// }

// OLD CODE END

// NEW CODE
// ADDED SET() IN THIS FUNCTION
function validNormalised(serials) {

    const result = new Set();

    for (const serial of serials) {

        const normalised =
            normaliseSerial(serial);

        if (isValidSerial(normalised)) {

            result.add(normalised);

        }

    }

    return [...result];

}

// Logger (gateway) serials live in imei_list.serial_number.
// VERIFIED only if the logger is sold (IMEI in devices,
// admin registers it on sale) AND has sent data at least
// once (generation_state.last_reading_at). Spec 6.3 makes
// first/lastCommunicationAt mandatory for VERIFIED, and
// MNRE Q&A Q5 uses firstCommunicationAt as the API 3
// history start, so a never-communicated logger has
// nothing valid to report: NOT_FOUND.
// first_energy_at can be NULL on devices older than that
// column; then generation_state.created_at (the row is
// made on the first reading) is used.
// Site comes from the inverter now on this logger
// (device_inverters row with removed_at NULL); none = null.
// Returns a Map: normalised serial -> DB row


// OLD CODE
// async function findGateways(normalisedSerials) {
//     const found = new Map();

//     if (normalisedSerials.length === 0) {
//         return found;
//     }

//     // pool.query (not execute) expands IN (?) for an array.
//     const [rows] = await pool.query(
//         `
//         SELECT
//             il.serial_number,
//             il.imei,
//             d.solution,
//             d.firmware_version,
//             COALESCE(d.first_energy_at, gs.created_at) AS first_communication_at,
//             di.plant_name,
//             di.address,
//             di.latitude,
//             di.longitude,
//             gs.last_reading_at
//         FROM imei_list AS il
//         JOIN devices AS d ON d.imei = il.imei
//         LEFT JOIN device_inverters AS di
//             ON di.imei = il.imei AND di.removed_at IS NULL
//         JOIN generation_state AS gs ON gs.imei = il.imei
//         WHERE il.serial_number IN (?)
//           AND gs.last_reading_at IS NOT NULL
//         `,
//         [normalisedSerials]
//     );

//     for (const row of rows) {
//         const storedSerial = normaliseSerial(row.serial_number);
//         found.set(storedSerial, row);
//     }

//     return found;
// }

// OLD CODE END

// NEW CODE (ACCORDING TO THE NEW TABLES)
// =====================================================
// FIND GATEWAYS
//
// Gateway identity:
//     imei_list.serial_number
//
// Gateway information:
//     devices
//
// Assignment, site information and communication:
//     device_inverters
//
// No dependency on generation_state.
// =====================================================

async function findGateways(normalisedSerials) {

    const found = new Map();

    if (normalisedSerials.length === 0) {

        return found;

    }

    // pool.query (not execute) expands IN (?) for an array.
    // MAX_EXECUTION_TIME: MySQL stops the query after 20 s (ER_QUERY_TIMEOUT -> PMSG-1904), before the 25 s guard.
    const [rows] = await pool.query(
        `
        SELECT /*+ MAX_EXECUTION_TIME(20000) */
            il.serial_number,

            d.imei,

            d.solution,

            il.model,
            d.firmware_version,

            di.plant_name,

            di.address,

            di.latitude,

            di.longitude,

            di.first_communication_at,

            di.last_communication_at

        FROM imei_list AS il

        JOIN devices AS d
            ON d.imei = il.imei

        JOIN device_inverters AS di
            ON di.imei = d.imei

        WHERE CAST(
            UPPER(
                REGEXP_REPLACE(
                    il.serial_number,
                    '[^A-Za-z0-9]',
                    '',
                    1,
                    0,
                    'c'
                )
            ) AS BINARY
        ) IN (?)

          AND di.first_communication_at IS NOT NULL

          AND di.last_communication_at IS NOT NULL

          AND di.last_communication_at >=
              di.first_communication_at

        `,
        [normalisedSerials]
    );

    for (const row of rows) {

        const storedSerial =
            normaliseSerial(row.serial_number);

        if (found.has(storedSerial)) {

            throw new Error(
                "Duplicate normalized gateway serial"
            );

        }

        found.set(storedSerial, row);

    }

    return found;

}

// Inverter serials live in device_inverters.inv_serial
// (one row per "this inverter was on this logger").
// An inverter can have several rows if its logger was
// replaced; all of them count, so a removed inverter is
// still VERIFIED (MNRE wants its full history).
// A row counts only if its logger has sent data
// (same rule as gateways).
// Returns a Map: normalised serial -> latest row, plus
// first_installed_at (from the oldest row).

// OLD CODE
// async function findInverters(normalisedSerials) {
//     const found = new Map();

//     if (normalisedSerials.length === 0) {
//         return found;
//     }

//     const [rows] = await pool.query(
//         `
//         SELECT
//             di.inv_serial,
//             di.inv_model,
//             di.imei,
//             di.installed_at,
//             di.removed_at,
//             il.serial_number AS logger_serial,
//             di.plant_name,
//             di.address,
//             di.latitude,
//             di.longitude,
//             d.rated_capacity_kw,
//             gs.last_reading_at
//         FROM device_inverters AS di
//         JOIN devices AS d ON d.imei = di.imei
//         JOIN imei_list AS il ON il.imei = di.imei
//         JOIN generation_state AS gs ON gs.imei = di.imei
//         WHERE di.inv_serial IN (?)
//           AND gs.last_reading_at IS NOT NULL
//         ORDER BY di.installed_at
//         `,
//         [normalisedSerials]
//     );

//     // Rows come oldest first, so the last one wins as
//     // "latest", and the first one gives first_installed_at.
//     for (const row of rows) {
//         const storedSerial = normaliseSerial(row.inv_serial);
//         const earlier = found.get(storedSerial);

//         if (earlier) {
//             row.first_installed_at = earlier.first_installed_at;
//         } else {
//             row.first_installed_at = row.installed_at;
//         }

//         found.set(storedSerial, row);
//     }

//     return found;
// }

// OLD CODE END

// =====================================================
// FIND INVERTERS
//
// Inverter identity and capacity:
//     inverters
//
// Gateway mapping and communication:
//     device_inverters
//
// Gateway serial:
//     imei_list
//
// No dependency on generation_state.
// =====================================================

async function findInverters(normalisedSerials) {

    const found = new Map();

    if (normalisedSerials.length === 0) {

        return found;

    }

    const [rows] = await pool.query(
        `
        SELECT /*+ MAX_EXECUTION_TIME(20000) */

            i.inv_serial,

            i.rated_capacity_kw,

            di.inv_model,

            di.imei,

            di.plant_name,

            di.address,

            di.latitude,

            di.longitude,

            di.first_communication_at,

            di.last_communication_at,

            il.serial_number AS logger_serial

        FROM inverters AS i

        JOIN device_inverters AS di
            ON di.inv_serial = i.inv_serial

        JOIN devices AS d
            ON d.imei = di.imei

        JOIN imei_list AS il
            ON il.imei = di.imei

        WHERE i.inv_serial IN (?)

          AND di.first_communication_at IS NOT NULL

          AND di.last_communication_at IS NOT NULL

          AND di.last_communication_at >=
              di.first_communication_at

        `,
        [normalisedSerials]
    );

    for (const row of rows) {

        const storedSerial =
            normaliseSerial(row.inv_serial);

        if (found.has(storedSerial)) {

            throw new Error(
                "Duplicate inverter assignment"
            );

        }

        found.set(storedSerial, row);

    }

    return found;

}

// Date from DB -> "YYYY-MM-DDTHH:mm:ss+05:30", or null.
function toIST(date) {
    if (!date) {
        return null;
    }

    return formatIST(date);
}

// DECIMAL comes from mysql2 as a string ("28.536500").
function toNumber(value) {
    if (value === null || value === undefined) {
        return null;
    }

    return Number(value);
}

// Spec 6.3 metadata for a logger (gateway).

// OLD CODE
// function buildGatewayMetadata(serial, row) {
//     return {
//         plantName: row.plant_name,
//         address: row.address,
//         latitude: toNumber(row.latitude),
//         longitude: toNumber(row.longitude),
//         gatewaySerialNumber: serial,          // gateway: itself
//         gatewayMacId: null,                   // SIM logger, no MAC
//         imei: row.imei,
//         model: row.solution,                  // DL01 / DL02
//         hardwareVersion: null,                // not available
//         firmwareVersion: row.firmware_version, // logger firmware
//         firstCommunicationAt: toIST(row.first_communication_at),
//         lastCommunicationAt: toIST(row.last_reading_at),
//         connectivityType: "M2M_SIM",
//         ratedCapacityKw: null                 // null for gateways
//     };
// }

// OLD CODE END

// ACCORDING TO NEW TABLES

// =====================================================
// BUILD GATEWAY METADATA
// =====================================================

function buildGatewayMetadata(serial, row) {

    return {

        plantName: row.plant_name,

        address: row.address,

        latitude: toNumber(row.latitude),

        longitude: toNumber(row.longitude),

        gatewaySerialNumber: serial,

        gatewayMacId: null,

        imei: row.imei,

        model: row.solution,

        hardwareVersion: null,

        firmwareVersion: row.firmware_version,

        firstCommunicationAt:
            toIST(row.first_communication_at),

        lastCommunicationAt:
            toIST(row.last_communication_at),

        connectivityType: "M2M_SIM",

        ratedCapacityKw: null

    };

}

// Spec 6.3 metadata for an inverter. Uses its latest row
// (the logger it is on now, or was on last).

// OLD CODE
// function buildInverterMetadata(serial, row) {
//     // Removed inverter: last data came when it was removed.
//     let lastCommunication = row.last_reading_at;

//     if (row.removed_at) {
//         lastCommunication = row.removed_at;
//     }

//     return {
//         plantName: row.plant_name,
//         address: row.address,
//         latitude: toNumber(row.latitude),
//         longitude: toNumber(row.longitude),
//         gatewaySerialNumber: normaliseSerial(row.logger_serial), // its logger
//         gatewayMacId: null,                   // SIM logger, no MAC
//         imei: row.imei,                       // logger's SIM IMEI
//         model: row.inv_model,
//         hardwareVersion: null,                // not available
//         firmwareVersion: null,                // inverter's own: not available
//         // Install time of the first logger. Never later than
//         // our first data, as the spec requires.
//         firstCommunicationAt: toIST(row.first_installed_at),
//         lastCommunicationAt: toIST(lastCommunication),
//         connectivityType: "M2M_SIM",          // via external SIM logger
//         ratedCapacityKw: toNumber(row.rated_capacity_kw)
//     };
// }

// OLD CODE END

// ACCORDING TO NEW TABLES
// =====================================================
// BUILD INVERTER METADATA
// =====================================================

function buildInverterMetadata(serial, row) {

    return {

        plantName: row.plant_name,

        address: row.address,

        latitude: toNumber(row.latitude),

        longitude: toNumber(row.longitude),

        gatewaySerialNumber:
            normaliseSerial(row.logger_serial),

        gatewayMacId: null,

        imei: row.imei,

        model: row.inv_model,

        hardwareVersion: null,

        firmwareVersion: null,

        firstCommunicationAt:
            toIST(row.first_communication_at),

        lastCommunicationAt:
            toIST(row.last_communication_at),

        connectivityType: "M2M_SIM",

        ratedCapacityKw:
            toNumber(row.rated_capacity_kw)

    };

}

// Builds the result for one submitted serial.
// found: Map from findGateways or findInverters.
// makeMetadata: function(serial, row), or null when
// includeMetadata is not true.
function buildResult(serial, found, makeMetadata) {
    const normalised = normaliseSerial(serial);

    if (!isValidSerial(normalised)) {
        return {
            requestedSerialNumber: serial,
            serialNumber: null,
            verificationStatus: "INVALID_FORMAT",
            metadata: null
        };
    }

    if (!found.has(normalised)) {
        return {
            requestedSerialNumber: serial,
            serialNumber: null,
            verificationStatus: "NOT_FOUND",
            metadata: null
        };
    }

    let metadata = null;

    if (makeMetadata) {
        const row = found.get(normalised);
        metadata = makeMetadata(normalised, row);
    }

    return {
        requestedSerialNumber: serial,
        serialNumber: normalised,
        verificationStatus: "VERIFIED",
        metadata
    };
}

exports.verifyDevices = async (req, res) => {
    try {
        const gatewaySerials = req.body.gatewaySerialNumbers;
        const inverterSerials = req.body.inverterSerialNumbers;
        const includeMetadata = req.body.includeMetadata;

        // =====================================================
        // FIELD TYPES (PMSG-1208)
        // =====================================================

        const typeErrors = [];

        const gatewayProblem = checkSerialList(gatewaySerials);
        if (gatewayProblem) {
            typeErrors.push({
                field: "gatewaySerialNumbers",
                code: "PMSG-1208",
                message: `gatewaySerialNumbers ${gatewayProblem}`
            });
        }

        const inverterProblem = checkSerialList(inverterSerials);
        if (inverterProblem) {
            typeErrors.push({
                field: "inverterSerialNumbers",
                code: "PMSG-1208",
                message: `inverterSerialNumbers ${inverterProblem}`
            });
        }

        if (includeMetadata !== undefined && typeof includeMetadata !== "boolean") {
            typeErrors.push({
                field: "includeMetadata",
                code: "PMSG-1208",
                message: "includeMetadata must be true or false"
            });
        }

        if (typeErrors.length > 0) {
            return sendError(res, "PMSG-1208", null, typeErrors);
        }

        // =====================================================
        // AT LEAST ONE NON-EMPTY LIST (PMSG-1202)
        // =====================================================

        const gateways = gatewaySerials || [];
        const inverters = inverterSerials || [];

        if (gateways.length === 0 && inverters.length === 0) {
            return sendError(res, "PMSG-1202", null, [
                {
                    field: "gatewaySerialNumbers / inverterSerialNumbers",
                    code: "PMSG-1202",
                    message: "At least one serial number list must be present and non-empty"
                }
            ]);
        }

        // =====================================================
        // MAX 5000 SERIALS IN TOTAL (PMSG-1206)
        // =====================================================

        const total = gateways.length + inverters.length;

        if (total > MAX_SERIALS) {
            return sendError(res, "PMSG-1206", null, [
                {
                    field: "gatewaySerialNumbers / inverterSerialNumbers",
                    code: "PMSG-1206",
                    message: `Maximum ${MAX_SERIALS} serial numbers in total; received ${total}`
                }
            ]);
        }

        // =====================================================
        // RESULT PER SERIAL, IN THE ORDER SUBMITTED
        // =====================================================

        // One DB query per list, for all valid serials.
        const foundGateways = await findGateways(validNormalised(gateways));
        const foundInverters = await findInverters(validNormalised(inverters));

        // Metadata only when includeMetadata is exactly true.
        let gatewayMetadata = null;
        let inverterMetadata = null;

        if (includeMetadata === true) {
            gatewayMetadata = buildGatewayMetadata;
            inverterMetadata = buildInverterMetadata;
        }

        const gatewayResults = gateways.map(
            (serial) => buildResult(serial, foundGateways, gatewayMetadata)
        );
        const inverterResults = inverters.map(
            (serial) => buildResult(serial, foundInverters, inverterMetadata)
        );

        const data = {
            gateways: gatewayResults,
            inverters: inverterResults
        };

        return sendSuccess(res, data, "Verification completed");
    } catch (err) {
        // Log the error type only; never request data.
        console.error("[MNRE] verify error:", err.code || err.name);
        return sendError(res, serverErrorCode(err));
    }
};
