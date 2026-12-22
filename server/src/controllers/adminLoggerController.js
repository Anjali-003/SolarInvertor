// =====================================================
// DATA LOGGERS IN THE FACTORY LIST (imei_list)
// Shown on the admin Upload IMEI page.
//
// GET /api/admin/logger-stats
//   -> { total, missing }          missing = no serial number
// GET /api/admin/loggers?search=&missing=true&page=1
//   -> { loggers, total, pages }   newest first
// GET /api/admin/loggers/excel?missing=true
//   -> Excel of all loggers, or only those without a serial
// POST /api/admin/loggers { loggers: [{ imei, serial }] }
//   -> { results, undoId }         adds a few loggers, the good ones
//                                  are saved. One result per logger,
//                                  in the same order:
//                                  { imei, serial, outcome } or
//                                  { imei, serial, error }
// POST /api/admin/loggers/serial { imei, serial }
//   -> { serial }                  adds the missing serial number
// PUT /api/admin/loggers/serial { imei, oldSerial, serial }
//   -> { serial }                  corrects a wrong serial number,
//                                  only if not registered yet
//
// search  part of an IMEI or serial number
// total   loggers that match, on all pages together
// =====================================================

const ExcelJS = require("exceljs");

const pool = require("../config/database");
const { findFormatError, processIMEIs } = require("../services/imeiUploadService");
const { rememberUpload } = require("../services/uploadUndoService");

const LOGGERS_PER_PAGE = 20;

// Typed by hand in one go. Same limit as frontend AddLoggers.jsx
const MAX_TYPED_LOGGERS = 20;

const SERIAL_MISSING = "(l.serial_number IS NULL OR TRIM(l.serial_number) = '')";

const IS_REGISTERED = "EXISTS (SELECT 1 FROM devices AS d WHERE d.imei = l.imei)";

// Spaces are removed: neither an IMEI nor a serial has any
function removeSpaces(value) {
    return String(value || "").replace(/\s/g, "");
}

function cleanSerial(value) {
    return removeSpaces(value).toUpperCase();
}

exports.getLoggerStats = async (req, res) => {
    try {
        const [[row]] = await pool.execute(
            `
            SELECT
                COUNT(*) AS total,
                COALESCE(SUM(${SERIAL_MISSING}), 0) AS missing
            FROM imei_list AS l
            `
        );

        return res.json({
            total: row.total,
            missing: Number(row.missing)
        });
    } catch (err) {
        console.error("Logger stats failed:", err);

        return res.status(500).json({
            error: "Failed to load totals."
        });
    }
};

exports.getLoggers = async (req, res) => {
    // Only letters and digits, like the saved IMEIs and serials
    const search = String(req.query.search || "").replace(/[^a-z0-9]/gi, "").slice(0, 50);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const offset = (page - 1) * LOGGERS_PER_PAGE;

    const where = ["1 = 1"];
    const params = [];

    if (search) {
        where.push("(l.imei LIKE ? OR l.serial_number LIKE ?)");
        params.push(`%${search}%`, `%${search}%`);
    }

    if (req.query.missing === "true") {
        where.push(SERIAL_MISSING);
    }

    const conditions = where.join(" AND ");

    try {
        const [[{ total }]] = await pool.execute(
            `SELECT COUNT(*) AS total FROM imei_list AS l WHERE ${conditions}`,
            params
        );

        const [rows] = await pool.execute(
            `
            SELECT
                l.id,
                l.imei,
                l.serial_number AS serial,
                ${IS_REGISTERED} AS registered
            FROM imei_list AS l
            WHERE ${conditions}
            ORDER BY l.id DESC
            LIMIT ${LOGGERS_PER_PAGE} OFFSET ${offset}
            `,
            params
        );

        const loggers = rows.map((row) => ({
            ...row,
            registered: row.registered === 1
        }));

        return res.json({
            loggers,
            total,
            pages: Math.ceil(total / LOGGERS_PER_PAGE)
        });
    } catch (err) {
        console.error("Logger list failed:", err);

        return res.status(500).json({
            error: "Failed to load Data Loggers."
        });
    }
};

// Saved like a small Excel, so the rules are the same: the format,
// one serial on one IMEI, and a serial that is already saved is
// never changed.
exports.addLoggers = async (req, res) => {
    const typed = req.body?.loggers;

    if (!Array.isArray(typed) || typed.length === 0 || typed.length > MAX_TYPED_LOGGERS) {
        return res.status(400).json({
            error: `Please enter 1 to ${MAX_TYPED_LOGGERS} Data Loggers.`
        });
    }

    const loggers = typed.map((logger, i) => ({
        row: i,
        imei: removeSpaces(logger?.imei),
        serial: cleanSerial(logger?.serial)
    }));

    const results = loggers.map(({ imei, serial }) => ({ imei, serial }));

    try {
        const saved = await processIMEIs(loggers, true);

        for (const { row } of saved.insertedList) results[row].outcome = "added";
        for (const { row } of saved.serialFilledList) results[row].outcome = "serialAdded";
        for (const { row } of saved.existingList) results[row].outcome = "existing";
        for (const { row } of saved.duplicateList) results[row].outcome = "repeated";

        for (const { row, reason } of [...saved.invalidList, ...saved.conflictList]) {
            // The reasons are written for an Excel
            results[row].error = reason.replace("in the Excel", "in these rows");
        }

        return res.json({ results, undoId: rememberUpload(saved) });
    } catch (err) {
        console.error("Adding loggers failed:", err);

        return res.status(500).json({
            error: "The Data Loggers could not be saved. Nothing was saved."
        });
    }
};

// Adds the missing serial number of one saved logger, with the
// same rules.
exports.addSerial = async (req, res) => {
    const imei = String(req.body?.imei || "").trim();
    const serial = cleanSerial(req.body?.serial);

    if (!serial) {
        return res.status(400).json({
            error: "Please enter the serial number."
        });
    }

    try {
        // Without this, an unknown IMEI would be added as a new logger
        const [found] = await pool.execute("SELECT id FROM imei_list WHERE imei = ?", [imei]);

        if (found.length === 0) {
            return res.status(404).json({
                error: "This IMEI is not in the factory list."
            });
        }

        const result = await processIMEIs([{ row: 1, imei, serial }], true);
        const problem = result.invalidList[0] || result.conflictList[0];

        if (problem) {
            return res.status(400).json({
                error: problem.reason
            });
        }

        return res.json({ serial });
    } catch (err) {
        console.error("Adding serial number failed:", err);

        return res.status(500).json({
            error: "The serial number could not be saved."
        });
    }
};

// A registered logger is not changed: the user's Add Device and
// MNRE already use its serial number.
exports.changeSerial = async (req, res) => {
    const imei = String(req.body?.imei || "").trim();
    const oldSerial = cleanSerial(req.body?.oldSerial);
    const serial = cleanSerial(req.body?.serial);

    const formatError = findFormatError({ imei, serial });

    if (!oldSerial || !serial || formatError) {
        return res.status(400).json({
            error: formatError || "Please enter the serial number."
        });
    }

    try {
        const [[owner]] = await pool.execute(
            "SELECT imei FROM imei_list WHERE serial_number = ?",
            [serial]
        );

        if (owner && owner.imei !== imei) {
            return res.status(400).json({
                error: `Serial number is already saved for IMEI ${owner.imei}`
            });
        }

        const [result] = await pool.execute(
            `
            UPDATE imei_list AS l
            SET l.serial_number = ?
            WHERE l.imei = ?
              AND l.serial_number = ?
              AND NOT ${IS_REGISTERED}
            `,
            [serial, imei, oldSerial]
        );

        if (result.affectedRows === 0) {
            return res.status(409).json({
                error: "Not changed: this Data Logger is registered, or its serial number was changed meanwhile. Refresh the page and check."
            });
        }

        return res.json({ serial });
    } catch (err) {
        console.error("Changing serial number failed:", err);

        return res.status(500).json({
            error: "The serial number could not be saved."
        });
    }
};

// IMEI and serial are in columns A and B like in the upload, so
// this file can be filled and uploaded again. Column C is only
// for reading, the upload ignores it.
exports.downloadExcel = async (req, res) => {
    const missing = req.query.missing === "true";

    try {
        const [rows] = await pool.execute(
            `
            SELECT
                l.imei,
                l.serial_number AS serial,
                IF(${IS_REGISTERED}, 'Yes', 'No') AS registered
            FROM imei_list AS l
            ${missing ? `WHERE ${SERIAL_MISSING}` : ""}
            ORDER BY l.id
            `
        );

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet("Data Loggers");

        // "@" = Text, so Excel does not show an IMEI as 8.6E+14
        worksheet.columns = [
            { header: "IMEI", key: "imei", width: 22, style: { numFmt: "@" } },
            { header: "Serial Number", key: "serial", width: 22, style: { numFmt: "@" } },
            { header: "Registered", key: "registered", width: 12 }
        ];

        worksheet.getRow(1).font = { bold: true };
        worksheet.addRows(rows);

        const buffer = await workbook.xlsx.writeBuffer();

        res.attachment("data-loggers.xlsx");
        return res.send(Buffer.from(buffer));
    } catch (err) {
        console.error("Loggers Excel failed:", err);

        return res.status(500).json({
            error: "Failed to create the Excel file."
        });
    }
};
