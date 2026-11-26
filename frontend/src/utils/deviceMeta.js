// // =====================================================
// // LOCAL SAVED DEVICES (per-phone, no account/login)
// //
// // This is now the SOURCE OF TRUTH for "my devices" on
// // this phone. There is no backend account tying a user
// // to a device anymore — the user just looks up an IMEI
// // (a read-only backend call to fetch its live data), and
// // if they tap "Save", the record below is written to
// // this browser/phone's localStorage, keyed by IMEI.
// //
// // Next time they enter the SAME IMEI, or open "My
// // Devices", the phone remembers it — purely client-side.
// // A different phone / a cleared browser will not see it,
// // which is expected: saving is per-device, not per-account.
// //
// // Storage shape (single localStorage key):
// //
// // {
// //   "356789012345678": {
// //     nickname: "Main Roof Inverter",
// //     deviceType: "Grid-Tie Inverter",
// //     model: "Energiaa X3 - 3KW",
// //     location: "Main Roof Inverter - 12 MG Road, Delhi",
// //     addedAt: "2026-09-05T05:05:00.000Z"
// //   },
// //   ...
// // }
// // =====================================================

// const STORAGE_KEY = "deviceMeta";

// function readAll() {
//     try {
//         const raw = localStorage.getItem(STORAGE_KEY);
//         return raw ? JSON.parse(raw) : {};
//     } catch (err) {
//         console.error("deviceMeta read error:", err);
//         return {};
//     }
// }

// function writeAll(all) {
//     try {
//         localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
//     } catch (err) {
//         console.error("deviceMeta write error:", err);
//     }
// }

// // Save/merge the record for one IMEI (called when the user
// // taps "Save" after looking an IMEI up).
// export function saveDeviceMeta(imei, meta) {
//     if (!imei) return;

//     const all = readAll();

//     all[imei] = {
//         ...all[imei],
//         ...meta,
//     };

//     writeAll(all);
// }

// // Look up the saved record for one IMEI. Always returns an
// // object (never null) so callers can destructure safely.
// export function getDeviceMeta(imei) {
//     if (!imei) return {};
//     const all = readAll();
//     return all[imei] || {};
// }

// // Whether this IMEI has already been saved on this phone.
// export function isDeviceSaved(imei) {
//     if (!imei) return false;
//     const all = readAll();
//     return Boolean(all[imei]);
// }

// // All IMEIs saved on this phone, as an array of
// // { imei, ...meta } — this is what "My Devices" renders.
// export function getAllSavedDevices() {
//     const all = readAll();
//     return Object.entries(all).map(([imei, meta]) => ({
//         imei,
//         ...meta,
//     }));
// }

// // Remove the saved record for one IMEI (e.g. user removes
// // it from "My Devices" on this phone).
// export function clearDeviceMeta(imei) {
//     if (!imei) return;
//     const all = readAll();
//     delete all[imei];
//     writeAll(all);
// }



// CORRECTED CODE FOR VPS


// =====================================================
// LOCAL SAVED DEVICES
//
// Devices are stored in localStorage, keyed by IMEI.
// Serial numbers are only used for device lookup.
// =====================================================

const STORAGE_KEY = "deviceMeta";


// =====================================================
// VALIDATE IMEI
// =====================================================

export function isValidImei(value) {

    return /^\d{15}$/.test(
        String(value ?? "")
    );

}


// =====================================================
// READ ALL SAVED DEVICES
// =====================================================

function readAll() {

    try {

        const raw = localStorage.getItem(STORAGE_KEY);

        const parsed = raw ? JSON.parse(raw) : {};

        return (
            parsed &&
            typeof parsed === "object" &&
            !Array.isArray(parsed)
        ) ? parsed : {};

    } catch (err) {

        console.error("deviceMeta read error:", err);

        return {};

    }

}


// =====================================================
// WRITE ALL SAVED DEVICES
// =====================================================

function writeAll(all) {

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(all)
        );

        return true;

    } catch (err) {

        console.error("deviceMeta write error:", err);

        return false;

    }

}


// =====================================================
// SAVE DEVICE METADATA
// =====================================================

export function saveDeviceMeta(imei, meta) {

    const cleanImei = String(
        imei ?? ""
    ).trim();

    if (!isValidImei(cleanImei)) {

        console.error(
            "Cannot save device: Invalid IMEI",
            cleanImei
        );

        return false;

    }

    const all = readAll();

    all[cleanImei] = {

        ...all[cleanImei],

        ...meta,

        imei: cleanImei,

    };

    return writeAll(all);

}


// =====================================================
// GET DEVICE METADATA
// =====================================================

export function getDeviceMeta(imei) {

    if (!imei) return {};

    const all = readAll();

    return all[imei] || {};

}


// =====================================================
// CHECK IF DEVICE IS SAVED
// =====================================================

export function isDeviceSaved(imei) {

    if (!imei) return false;

    const all = readAll();

    return Boolean(all[imei]);

}


// =====================================================
// GET ALL SAVED DEVICES
//
// IMPORTANT:
// Storage key takes priority over metadata IMEI.
// Legacy serial-number keys are returned so Context
// can resolve and migrate them.
// =====================================================

export function getAllSavedDevices() {

    const all = readAll();

    return Object.entries(all).map(
        ([imei, meta]) => ({

            ...meta,

            imei,

        })
    );

}


// =====================================================
// MIGRATE OLD DEVICE IDENTIFIER TO CORRECT IMEI
//
// Example:
// SSGS01K2600048 -> resolved 15-digit IMEI
//
// Preserves existing device metadata.
// =====================================================

export function migrateDeviceMeta(
    oldIdentifier,
    resolvedImei,
    serialNumber
) {

    const oldKey = String(
        oldIdentifier ?? ""
    );

    const newKey = String(
        resolvedImei ?? ""
    ).trim();

    if (
        !oldKey ||
        !isValidImei(newKey)
    ) {

        return false;

    }

    const all = readAll();

    // Do not recreate a device that has been removed
    // while its lookup request was running.

    if (
        !Object.prototype.hasOwnProperty.call(
            all,
            oldKey
        )
    ) {

        return false;

    }

    const oldMeta = all[oldKey] || {};

    const existingMeta = all[newKey] || {};

    // Preserve metadata.
    // If both keys exist, the canonical IMEI record
    // takes priority.

    const mergedMeta = {

        ...oldMeta,

        ...existingMeta,

        imei: newKey,

    };

    if (serialNumber != null) {

        mergedMeta.serial_number = serialNumber;

    }

    all[newKey] = mergedMeta;

    // Remove the old serial-number key only after
    // preparing the correct IMEI record.

    if (oldKey !== newKey) {

        delete all[oldKey];

    }

    const saved = writeAll(all);

    if (!saved) {

        return false;

    }

    // Correct the saved selected device as well.

    try {

        const selectedId = localStorage.getItem(
            "selectedDeviceId"
        );

        if (selectedId === oldKey) {

            localStorage.setItem(
                "selectedDeviceId",
                newKey
            );

        }

    } catch (err) {

        console.error(
            "Selected device migration error:",
            err
        );

    }

    return true;

}


// =====================================================
// REMOVE SAVED DEVICE
// =====================================================

export function clearDeviceMeta(imei) {

    if (!imei) return;

    const all = readAll();

    delete all[imei];

    writeAll(all);

}
