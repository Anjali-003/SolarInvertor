// const pool = require("../config/database");

// exports.processIMEIs = async (imeis) => {

//     let connection;

//     try {

//         connection = await pool.getConnection();

//         await connection.beginTransaction();

//         // ----------------------------------
//         // Remove duplicates inside Excel
//         // ----------------------------------

//         const seen = new Set();

//         const duplicateInExcelList = [];

//         const uniqueIMEIs = [];

//         for (const imei of imeis) {

//             if (seen.has(imei)) {

//                 if (!duplicateInExcelList.includes(imei)) {

//                     duplicateInExcelList.push(imei);

//                 }

//             } else {

//                 seen.add(imei);

//                 uniqueIMEIs.push(imei);

//             }

//         }

//         // ----------------------------------
//         // Validate IMEIs
//         // ----------------------------------

//         const invalidList = [];

//         const validIMEIs = uniqueIMEIs.filter((imei) => {

//             const valid = /^\d{15}$/.test(imei);

//             if (!valid) {

//                 invalidList.push(imei);

//             }

//             return valid;

//         });

//         // ----------------------------------
//         // Nothing valid
//         // ----------------------------------

//         if (validIMEIs.length === 0) {

//             await connection.commit();

//             return {

//                 duplicateInExcel:
//                     duplicateInExcelList.length,

//                 duplicateInExcelList,

//                 invalidIMEIs:
//                     invalidList.length,

//                 invalidList,

//                 alreadyInDatabase: 0,

//                 existingList: [],

//                 inserted: 0

//             };

//         }

//         // ----------------------------------
//         // Check existing IMEIs
//         // ----------------------------------

//         const placeholders =
//             validIMEIs.map(() => "?").join(",");

//         const [rows] = await connection.execute(

//             `
//             SELECT imei
//             FROM imei_list
//             WHERE imei IN (${placeholders})
//             `,

//             validIMEIs

//         );

//         const existingList =
//             rows.map(row => row.imei);

//         const existingSet =
//             new Set(existingList);

//         // ----------------------------------
//         // Keep only new IMEIs
//         // ----------------------------------

//         const newIMEIs =
//             validIMEIs.filter(

//                 imei => !existingSet.has(imei)

//             );

//         // ----------------------------------
//         // Bulk Insert
//         // ----------------------------------

//         if (newIMEIs.length > 0) {

//             const values =
//                 newIMEIs.map(
//                     imei => [imei]
//                 );

//             await connection.query(

//                 `
//                 INSERT INTO imei_list (imei)
//                 VALUES ?
//                 `,

//                 [values]

//             );

//         }

//         await connection.commit();

//         return {

//             duplicateInExcel:
//                 duplicateInExcelList.length,

//             duplicateInExcelList,

//             invalidIMEIs:
//                 invalidList.length,

//             invalidList,

//             alreadyInDatabase:
//                 existingList.length,

//             existingList,

//             inserted:
//                 newIMEIs.length

//         };

//     }

//     catch (err) {

//         if (connection) {

//             await connection.rollback();

//         }

//         throw err;

//     }

//     finally {

//         if (connection) {

//             connection.release();

//         }

//     }

// };









const pool = require("../config/database");

// MNRE API 2 compares serials as letters and digits only,
// so a serial with any other character would never match.
const IMEI_FORMAT = /^\d{15}$/;
const SERIAL_FORMAT = /^[A-Z0-9]+$/;
const MAX_SERIAL_LENGTH = 50; // MNRE spec, section 6

// Adds value to the Set stored under key.
function addToSet(map, key, value) {
    if (!map.has(key)) {
        map.set(key, new Set());
    }

    map.get(key).add(value);
}

// Why a row cannot be saved on its own, or null if it is fine.
// Both are needed: an IMEI without its serial is never saved.
function findFormatError(row) {
    if (!IMEI_FORMAT.test(row.imei)) {
        return "IMEI must be exactly 15 digits";
    }

    if (row.serial === "") {
        return "Serial number is missing";
    }

    if (!SERIAL_FORMAT.test(row.serial)) {
        return "Serial number can have only letters and digits";
    }

    if (row.serial.length > MAX_SERIAL_LENGTH) {
        return `Serial number is too long: ${row.serial.length} characters, the most is ${MAX_SERIAL_LENGTH}`;
    }

    return null;
}

exports.findFormatError = findFormatError;

// Splits the Excel rows, without using the database:
//   devices    one { row, imei, serial } per IMEI, ready to save
//   duplicates same IMEI repeated with the same serial
//   invalid    wrong IMEI or serial format, or no serial
//   conflicts  one IMEI with two serials, or one serial on two IMEIs
function checkExcelRows(rows) {
    const invalid = [];
    const validRows = [];

    for (const row of rows) {
        const reason = findFormatError(row);

        if (reason) {
            invalid.push({ ...row, reason });
        } else {
            validRows.push(row);
        }
    }

    const serialsOfImei = new Map();
    const imeisOfSerial = new Map();

    for (const row of validRows) {
        addToSet(serialsOfImei, row.imei, row.serial);
        addToSet(imeisOfSerial, row.serial, row.imei);
    }

    const conflicts = [];
    const duplicates = [];
    const devices = new Map();

    for (const row of validRows) {
        if (serialsOfImei.get(row.imei).size > 1) {
            conflicts.push({ ...row, reason: "This IMEI has different serial numbers in the Excel" });
            continue;
        }

        if (imeisOfSerial.get(row.serial).size > 1) {
            conflicts.push({ ...row, reason: "This serial number is on different IMEIs in the Excel" });
            continue;
        }

        if (devices.has(row.imei)) {
            duplicates.push(row);
        } else {
            devices.set(row.imei, row);
        }
    }

    return { devices: [...devices.values()], duplicates, invalid, conflicts };
}

// Compares the Excel devices with imei_list rows.
// A serial that is already saved is never changed.
function compareWithDatabase(devices, dbRows) {
    const serialInDb = new Map();
    const imeiInDb = new Map();

    for (const dbRow of dbRows) {
        const serial = (dbRow.serial_number || "").trim().toUpperCase();

        serialInDb.set(dbRow.imei, serial);

        if (serial !== "") {
            imeiInDb.set(serial, dbRow.imei);
        }
    }

    const toInsert = [];
    const toFillSerial = [];
    const existing = [];
    const conflicts = [];

    for (const device of devices) {
        const { imei, serial } = device;
        const savedSerial = serialInDb.get(imei);
        const serialOwner = imeiInDb.get(serial);

        if (serialOwner && serialOwner !== imei) {
            conflicts.push({ ...device, reason: `Serial number is already saved for IMEI ${serialOwner}` });
            continue;
        }

        if (savedSerial && savedSerial !== serial) {
            conflicts.push({ ...device, reason: `IMEI is already saved with serial number ${savedSerial}` });
            continue;
        }

        if (!serialInDb.has(imei)) {
            toInsert.push(device);
        } else if (!savedSerial) {
            toFillSerial.push(device);
        } else {
            existing.push(device);
        }
    }

    return { toInsert, toFillSerial, existing, conflicts };
}

async function findInDatabase(connection, devices) {
    const imeis = devices.map((device) => device.imei);
    const serials = devices.map((device) => device.serial);

    const [byImei] = await connection.query(
        "SELECT imei, serial_number FROM imei_list WHERE imei IN (?)",
        [imeis]
    );

    const [bySerial] = await connection.query(
        "SELECT imei, serial_number FROM imei_list WHERE serial_number IN (?)",
        [serials]
    );

    return [...byImei, ...bySerial];
}

async function saveDevices(connection, toInsert, toFillSerial) {
    if (toInsert.length > 0) {
        const values = toInsert.map((device) => [device.imei, device.serial]);

        await connection.query("INSERT INTO imei_list (imei, serial_number) VALUES ?", [values]);
    }

    for (const device of toFillSerial) {
        await connection.execute(
            `
            UPDATE imei_list
            SET serial_number = ?
            WHERE imei = ?
              AND (serial_number IS NULL OR TRIM(serial_number) = '')
            `,
            [device.serial, device.imei]
        );
    }
}

// rows: [{ row, imei, serial }], row = Excel row number,
// serial = "" when the cell is empty.
// save = false only checks: same answer, nothing is written.
exports.processIMEIs = async (rows, save) => {
    const excel = checkExcelRows(rows);

    let database = {
        toInsert: [],
        toFillSerial: [],
        existing: [],
        conflicts: []
    };

    if (excel.devices.length > 0) {
        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            const dbRows = await findInDatabase(connection, excel.devices);
            database = compareWithDatabase(excel.devices, dbRows);

            if (save) {
                await saveDevices(connection, database.toInsert, database.toFillSerial);
            }

            await connection.commit();
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    }

    return {
        insertedList: database.toInsert,
        serialFilledList: database.toFillSerial,
        existingList: database.existing,
        duplicateList: excel.duplicates,
        invalidList: excel.invalid,
        conflictList: [...excel.conflicts, ...database.conflicts]
    };
};
