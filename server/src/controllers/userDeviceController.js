// // const pool = require("../config/database");
// // const { decrypt } = require("../utils/encryption");

// // // =====================================================
// // // PUBLIC IMEI LOOKUP (no login / no account)
// // //
// // // Anyone with a valid IMEI can look up that device's
// // // basic info + latest reading. There is no more
// // // "user_devices" ownership table — "my devices" now
// // // lives entirely on the phone (frontend localStorage,
// // // see frontend/src/utils/deviceMeta.js). This endpoint
// // // is just a read of whatever the vendor/admin already
// // // registered in `devices`, keyed by imei.
// // //
// // // NOTE (security): since there's no account check
// // // anymore, knowing the IMEI is enough to view that
// // // device's data. That's an intentional product
// // // decision for this flow — flagging it here for anyone
// // // touching this file later.
// // // =====================================================

// // exports.lookupDeviceByImei = async (req, res) => {

// //     try {

// //         const imei = String(req.params.imei || req.query.imei || "").trim();

// //         const imeiRegex = /^\d{15}$/;

// //         if (!imeiRegex.test(imei)) {
// //             return res.status(400).json({
// //                 error: "Invalid IMEI"
// //             });
// //         }

// //         // =====================================================
// //         // FETCH DEVICE
// //         // =====================================================

// //         const [devices] = await pool.execute(
// //             `
// //             SELECT
// //                 id,
// //                 imei,
// //                 device_version,
// //                 solution,
// //                 rated_capacity_kw

// //             FROM devices

// //             WHERE imei = ?
// //             `,
// //             [imei]
// //         );

// //         if (devices.length === 0) {
// //             return res.status(404).json({
// //                 error: "Device not found"
// //             });
// //         }

// //         const device = devices[0];

// //         // =====================================================
// //         // LATEST TOTAL GENERATION (energy_history)
// //         // =====================================================

// //         const [energyRows] = await pool.execute(
// //             `
// //             SELECT lkwh
// //             FROM energy_history
// //             WHERE imei = ?
// //             ORDER BY recorded_at DESC, id DESC
// //             LIMIT 1
// //             `,
// //             [imei]
// //         );

// //         const totalGenerationKwh =
// //             energyRows.length > 0 ? energyRows[0].lkwh : null;

// //         // =====================================================
// //         // LATEST LIVE MESSAGE
// //         // =====================================================

// //         const [rows] = await pool.execute(
// //             `
// //             SELECT
// //                 payload,
// //                 iv,
// //                 auth_tag,
// //                 created_at
// //             FROM messages
// //             WHERE imei = ?
// //             ORDER BY created_at DESC
// //             LIMIT 1
// //             `,
// //             [imei]
// //         );

// //         let payload = null;
// //         let lastUpdated = null;

// //         if (rows.length > 0) {

// //             lastUpdated = rows[0].created_at;

// //             if (rows[0].iv && rows[0].auth_tag) {
// //                 const decrypted = decrypt(
// //                     rows[0].payload,
// //                     rows[0].iv,
// //                     rows[0].auth_tag
// //                 );
// //                 payload = JSON.parse(decrypted);
// //             } else {
// //                 payload = JSON.parse(rows[0].payload);
// //             }
// //         }

// //         res.set("Cache-Control", "no-store");

// //         return res.json({

// //             device: {
// //                 id: device.id,
// //                 imei: device.imei,
// //                 device_version: device.device_version,
// //                 solution: device.solution,
// //                 rated_capacity_kw: device.rated_capacity_kw,
// //                 total_generation_kwh: totalGenerationKwh
// //             },

// //             latest: {
// //                 payload,
// //                 created_at: lastUpdated
// //             }

// //         });

// //     } catch (err) {

// //         console.error("LOOKUP DEVICE ERROR:", err);

// //         return res.status(500).json({
// //             error: "Failed to fetch device details"
// //         });
// //     }
// // };

// const pool = require("../config/database");
// const { decrypt } = require("../utils/encryption");

// // =====================================================
// // PUBLIC DEVICE LOOKUP
// //
// // Accepts either:
// //   1. IMEI          -> 860522086689009
// //   2. Serial Number -> SSGS01K2600010
// //
// // Resolves both to the registered device's IMEI.
// //
// // IMPORTANT:
// // This is a public endpoint. Anyone who knows a valid
// // serial number or IMEI can retrieve the device data.
// // =====================================================

// exports.lookupDeviceByImei = async (req, res) => {
//     res.set("Cache-Control", "no-store");

//     try {
//         // =====================================================
//         // 1. READ SCANNED CODE
//         // =====================================================

//         const scannedCode = String(
//             req.params.imei ?? req.query.imei ?? ""
//         ).trim();

//         if (
//             !scannedCode ||
//             scannedCode.length > 100 ||
//             !/^[A-Za-z0-9_-]+$/.test(scannedCode)
//         ) {
//             return res.status(400).json({
//                 error: "Invalid device code"
//             });
//         }

//         // =====================================================
//         // 2. RESOLVE SERIAL NUMBER OR IMEI
//         // =====================================================

//         const [inventoryRows] = await pool.execute(
//             `
//             SELECT
//                 imei,
//                 serial_number
//             FROM imei_list
//             WHERE imei = ?
//                OR serial_number = ?
//             LIMIT 2
//             `,
//             [scannedCode, scannedCode]
//         );

//         if (inventoryRows.length === 0) {
//             return res.status(404).json({
//                 error: "Device code not found in factory inventory"
//             });
//         }

//         // Prevent ambiguous matches.
//         if (inventoryRows.length > 1) {
//             return res.status(409).json({
//                 error: "Device code matches multiple inventory records"
//             });
//         }

//         const inventory = inventoryRows[0];

// const resolvedImei = String(

//     inventory.imei ?? ""

// ).trim();

// if (!/^\d{15}$/.test(resolvedImei)) {

//     console.error(

//         "Invalid IMEI in factory inventory:",

//         inventory

//     );

//     return res.status(500).json({

//         error: "Invalid IMEI mapping in factory inventory"

//     });

// }
//         // =====================================================
//         // 3. FETCH REGISTERED DEVICE
//         // =====================================================

//         const [devices] = await pool.execute(
//             `
//             SELECT
//                 id,
//                 imei,
//                 device_version,
//                 solution,
//                 rated_capacity_kw
//             FROM devices
//             WHERE imei = ?
//             LIMIT 1
//             `,
//             [resolvedImei]
//         );

//         if (devices.length === 0) {
//             return res.status(404).json({
//                 error: "Device exists in inventory but is not registered"
//             });
//         }

//     const device = devices[0];

//         // =====================================================
//         // 4. LATEST TOTAL GENERATION
//         // =====================================================

//     const [energyRows] = await pool.execute(
//       `
//             SELECT lkwh
//             FROM energy_history
//             WHERE imei = ?
//             ORDER BY recorded_at DESC, id DESC
//             LIMIT 1
//             `,
//             [resolvedImei]
//         );

//         const totalGenerationKwh =
//             energyRows.length > 0
//                 ? energyRows[0].lkwh
//                 : null;

//         // =====================================================
//         // 5. LATEST LIVE MESSAGE
//         // =====================================================

//     const [rows] = await pool.execute(
//       `
//             SELECT
//                 payload,
//                 iv,
//                 auth_tag,
//                 created_at
//             FROM messages
//             WHERE imei = ?
//             ORDER BY created_at DESC, id DESC
//             LIMIT 1
//             `,
//             [resolvedImei]
//         );

//         let payload = null;
//         let lastUpdated = null;

//         if (rows.length > 0) {
//             lastUpdated = rows[0].created_at;

//             if (rows[0].iv && rows[0].auth_tag) {
//                 const decrypted = decrypt(
//                     rows[0].payload,
//                     rows[0].iv,
//                     rows[0].auth_tag
//                 );

//                 payload = JSON.parse(decrypted);
//             } else {
//                 payload = JSON.parse(rows[0].payload);
//             }
//         }

//         // =====================================================
//         // 6. RESPONSE
//         // =====================================================

//         return res.json({
//             device: {
//                 id: device.id,
//                 imei: device.imei,
//                 serial_number: inventory.serial_number,
//                 device_version: device.device_version,
//                 solution: device.solution,
//                 rated_capacity_kw: device.rated_capacity_kw,
//                 total_generation_kwh: totalGenerationKwh
//             },

//             latest: {
//                 payload,
//                 created_at: lastUpdated
//             }
//         });

//     } catch (err) {
//         console.error("LOOKUP DEVICE ERROR:", err);

//         return res.status(500).json({
//             error: "Failed to fetch device details"
//         });
//     }

//     res.set("Cache-Control", "no-store");

//     return res.json({
//       device: {
//         id: device.id,
//         imei: device.imei,
//         device_version: device.device_version,
//         solution: device.solution,
//         rated_capacity_kw: device.rated_capacity_kw,
//         total_generation_kwh: totalGenerationKwh,
//       },

//       latest: {
//         payload,
//         created_at: lastUpdated,
//       },
//     });
//   } catch (err) {
//     console.error("LOOKUP DEVICE ERROR:", err);

//     return res.status(500).json({
//       error: "Failed to fetch device details",
//     });
//   }
// };

const pool = require("../config/database");

// =====================================================
// PUBLIC DEVICE LOOKUP
//
// Accepts either:
//   1. IMEI          -> 860522086689009
//   2. Serial Number -> SSGS01K2600010
//
// Resolves both to the registered device's IMEI.
//
// Device ownership is managed locally on the frontend.
//
// IMPORTANT:
// This is a public endpoint. Anyone who knows a valid
// serial number or IMEI can retrieve the device data.
// =====================================================

exports.lookupDeviceByImei = async (req, res) => {
    res.set("Cache-Control", "no-store");

    try {
        // =====================================================
        // 1. READ SCANNED CODE
        // =====================================================

        const scannedCode = String(req.params.imei ?? req.query.imei ?? "").trim();

        if (!scannedCode || scannedCode.length > 100 || !/^[A-Za-z0-9_-]+$/.test(scannedCode)) {
            return res.status(400).json({
                error: "Invalid device code",
            });
        }

        // =====================================================
        // 2. RESOLVE SERIAL NUMBER OR IMEI
        // =====================================================

        const [inventoryRows] = await pool.execute(
            `
            SELECT
                imei,
                serial_number
            FROM imei_list
            WHERE imei = ?
               OR serial_number = ?
            LIMIT 2
            `,
            [scannedCode, scannedCode],
        );

        if (inventoryRows.length === 0) {
            return res.status(404).json({
                error: "Device code not found in factory inventory",
            });
        }

        // Prevent ambiguous matches.

        if (inventoryRows.length > 1) {
            return res.status(409).json({
                error: "Device code matches multiple inventory records",
            });
        }

        const inventory = inventoryRows[0];

        const resolvedImei = String(inventory.imei ?? "").trim();

        // Validate IMEI resolved from inventory.

        if (!/^\d{15}$/.test(resolvedImei)) {
            console.error("Invalid IMEI in factory inventory:", inventory);

            return res.status(500).json({
                error: "Invalid IMEI mapping in factory inventory",
            });
        }

        // =====================================================
        // 3. FETCH REGISTERED DEVICE
        // =====================================================

        // const [devices] = await pool.execute(
        //     `
        //     SELECT
        //         id,
        //         imei,
        //         device_version,
        //         solution,
        //         rated_capacity_kw
        //     FROM devices
        //     WHERE imei = ?
        //     LIMIT 1
        //     `,
        //     [resolvedImei]
        // );

        const [devices] = await pool.execute(
            `
    SELECT
        d.id,
        d.imei,
        d.device_version,
        d.solution,
        i.rated_capacity_kw AS rated_capacity_kw

    FROM devices AS d

    LEFT JOIN device_inverters AS di
        ON di.imei = d.imei
        AND di.removed_at IS NULL

    LEFT JOIN inverters AS i
        ON i.inv_serial = di.inv_serial

    WHERE d.imei = ?

    LIMIT 1
    `,
            [resolvedImei],
        );

        if (devices.length === 0) {
            return res.status(404).json({
                error: "Device exists in inventory but is not registered",
            });
        }

        const device = devices[0];

        // =====================================================
        // 4. LATEST TOTAL GENERATION
        // =====================================================

        const [energyRows] = await pool.execute(
            `
            SELECT lkwh
            FROM energy_history
            WHERE imei = ?
            ORDER BY recorded_at DESC, id DESC
            LIMIT 1
            `,
            [resolvedImei],
        );

        const totalGenerationKwh = energyRows.length > 0 ? energyRows[0].lkwh : null;

        // =====================================================
        // 5. LATEST LIVE MESSAGE
        // =====================================================

        const [rows] = await pool.execute(
            `
            SELECT
                payload,
                created_at
            FROM messages
            WHERE imei = ?
            ORDER BY created_at DESC, id DESC
            LIMIT 1
            `,
            [resolvedImei],
        );

        let payload = null;
        let lastUpdated = null;

        if (rows.length > 0) {
            lastUpdated = rows[0].created_at;

            payload = JSON.parse(rows[0].payload);
        }

        // let payload = null;
        // let lastUpdated = null;

        // if (rows.length > 0) {

        //     lastUpdated = rows[0].created_at;

        //     if (rows[0].iv && rows[0].auth_tag) {

        //         const decrypted = decrypt(
        //             rows[0].payload,
        //             rows[0].iv,
        //             rows[0].auth_tag
        //         );

        //         payload = JSON.parse(decrypted);

        //     } else {

        //         payload = JSON.parse(
        //             rows[0].payload
        //         );

        //     }

        // }

        // =====================================================
        // 6. RESPONSE
        // =====================================================

        return res.json({
            device: {
                id: device.id,

                imei: device.imei,

                serial_number: inventory.serial_number,

                device_version: device.device_version,

                solution: device.solution,

                rated_capacity_kw: device.rated_capacity_kw,

                total_generation_kwh: totalGenerationKwh,
            },

            latest: {
                payload,

                created_at: lastUpdated,
            },
        });
    } catch (err) {
        console.error("LOOKUP DEVICE ERROR:", err);

        return res.status(500).json({
            error: "Failed to fetch device details",
        });
    }
};

// =====================================================
// SAVE PHONE LOCATION
//
// The app sends the phone's GPS position each time a
// logger serial is entered. We store it on the logger's
// open device_inverters row (the inverter it sits on).
//
// 400 -> bad IMEI or not a real coordinate (0,0 too)
// 422 -> GPS fix worse than 100 m
// 409 -> this logger has no inverter row yet
// =====================================================

const MAX_ACCURACY_M = 100;

exports.saveDeviceLocation = async (req, res) => {
    // 1. Read what the app sent
    const imei = String(req.params.imei ?? "").trim();
    // const latitude = Number(req.body?.latitude);
    // const longitude = Number(req.body?.longitude);
    // const accuracyM = Number(req.body?.accuracyM);

    const { latitude, longitude, accuracyM } = req.body ?? {};

    // 2. IMEI must be 15 digits
    if (!/^\d{15}$/.test(imei)) {
        return res.status(400).json({ error: "Invalid IMEI" });
    }

    // 3. Must be a real coordinate
    const latOk = Number.isFinite(latitude) && latitude >= -90 && latitude <= 90;
    const lonOk = Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
    const isZero = latitude === 0 && longitude === 0;

    if (!latOk || !lonOk || isZero) {
        return res.status(400).json({ error: "Invalid location" });
    }

    // 4. Reject a blurry fix
    // if (!Number.isFinite(accuracyM) || accuracyM > MAX_ACCURACY_M) {
    if (!Number.isFinite(accuracyM) || accuracyM < 0 || accuracyM > MAX_ACCURACY_M) {
        return res.status(422).json({ error: "Location not accurate enough" });
    }

    // 5. Write it
    try {
        const [result] = await pool.query(
            `UPDATE device_inverters
             SET latitude = ?, longitude = ?
             WHERE imei = ? AND removed_at IS NULL`,
            [latitude, longitude, imei],
        );

        if (result.affectedRows === 0) {
            return res.status(409).json({
                error: "No inverter linked to this Data Logger yet",
            });
        }

        return res.json({ saved: true });
    } catch (err) {
        console.error("SAVE LOCATION ERROR:", err.message);

        return res.status(500).json({ error: "Could not save location" });
    }
};

// =====================================================
// SAVE SITE DETAILS
//
// The nickname the user types in the app is the plant
// name. It and the address are kept in localStorage AND
// stored here, on the logger's open device_inverters row.
//
// invModel is the product type picked in the app
// ("Grid-Tie Inverter"). It is optional: when it is not
// sent, the saved inv_model stays.
//
// 400 -> bad IMEI, or a field empty / too long
// 409 -> this logger has no inverter row yet
// =====================================================

const MAX_PLANT_NAME = 100;
const MAX_ADDRESS = 500;
const MAX_INV_MODEL = 50;

exports.saveDeviceSite = async (req, res) => {
    // 1. Read what the app sent
    const imei = String(req.params.imei ?? "").trim();
    const plantName = String(req.body?.plantName ?? "").trim();
    const address = String(req.body?.address ?? "").trim();
    const invModel = String(req.body?.invModel ?? "").trim();

    // 2. Check it
    if (!/^\d{15}$/.test(imei)) {
        return res.status(400).json({ error: "Invalid IMEI" });
    }

    if (!plantName || plantName.length > MAX_PLANT_NAME) {
        return res.status(400).json({
            error: `Plant name must be 1-${MAX_PLANT_NAME} characters`,
        });
    }

    if (!address || address.length > MAX_ADDRESS) {
        return res.status(400).json({
            error: `Address must be 1-${MAX_ADDRESS} characters`,
        });
    }

    if (invModel.length > MAX_INV_MODEL) {
        return res.status(400).json({
            error: `Inverter model must be up to ${MAX_INV_MODEL} characters`,
        });
    }

    // 3. Write it
    try {
        const [result] = await pool.query(
            `UPDATE device_inverters
             SET plant_name = ?, address = ?, inv_model = COALESCE(?, inv_model)
             WHERE imei = ? AND removed_at IS NULL`,
            [plantName, address, invModel || null, imei],
        );

        if (result.affectedRows === 0) {
            return res.status(409).json({
                error: "No inverter linked to this Data Logger yet",
            });
        }

        return res.json({ saved: true });
    } catch (err) {
        console.error("SAVE SITE ERROR:", err.message);

        return res.status(500).json({ error: "Could not save site details" });
    }
};
