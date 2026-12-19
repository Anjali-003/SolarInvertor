// =====================================================
// UNDO OF AN UPLOAD (admin Upload IMEI page)
// An upload is an Excel file, or loggers added by hand.
//
// Only the last uploads are kept, in memory. So they cannot be
// undone after a server restart.
// =====================================================

const { randomUUID } = require("crypto");

const pool = require("../config/database");

const NOT_REGISTERED = "NOT EXISTS (SELECT 1 FROM devices AS d WHERE d.imei = l.imei)";

const MAX_UPLOADS = 10;

let uploads = []; // [{ id, newImeis, filled: [[imei, serial]] }], newest first

// Returns the id to undo this upload, or null if it changed nothing
exports.rememberUpload = ({ insertedList, serialFilledList }) => {
    if (insertedList.length === 0 && serialFilledList.length === 0) {
        return null;
    }

    const upload = {
        id: randomUUID(),
        newImeis: insertedList.map((device) => device.imei),
        filled: serialFilledList.map((device) => [device.imei, device.serial])
    };

    uploads = [upload, ...uploads].slice(0, MAX_UPLOADS);

    return upload.id;
};

// Removes the new loggers, and the serial numbers that were added
// to old ones. Registered loggers are already in use: not touched.
// Returns { removed, cleared, kept }, or null if it is too late.
exports.undoUpload = async (id) => {
    const upload = uploads.find((item) => item.id === id);

    if (!upload) {
        return null;
    }

    const { newImeis, filled } = upload;
    const connection = await pool.getConnection();

    let removed = 0;
    let cleared = 0;

    try {
        await connection.beginTransaction();

        if (newImeis.length > 0) {
            const [result] = await connection.query(
                `DELETE l FROM imei_list AS l WHERE l.imei IN (?) AND ${NOT_REGISTERED}`,
                [newImeis]
            );
            removed = result.affectedRows;
        }

        // The serial is compared too, so that one corrected by hand
        // after the upload stays
        if (filled.length > 0) {
            const [result] = await connection.query(
                `
                UPDATE imei_list AS l
                SET l.serial_number = NULL
                WHERE (l.imei, l.serial_number) IN (?)
                  AND ${NOT_REGISTERED}
                `,
                [filled]
            );
            cleared = result.affectedRows;
        }

        await connection.commit();
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }

    uploads = uploads.filter((item) => item.id !== id);

    return { removed, cleared, kept: newImeis.length + filled.length - removed - cleared };
};
