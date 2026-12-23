const ExcelJS = require("exceljs");
const fs = require("fs");

const pool = require("../config/database");
const {
    processIMEIs
} = require("../services/imeiUploadService");

const uploadUndoService = require("../services/uploadUndoService");

// Spaces are removed: neither an IMEI nor a serial has any.
function removeSpaces(value) {
    return String(value || "").replace(/\s/g, "");
}

// cell.text also works for formula and formatted cells.
function readCell(row, column) {
    return removeSpaces(row.getCell(column).text);
}

// Column A = IMEI, column B = data logger serial number.
function readRows(worksheet) {
    const rows = [];

    worksheet.eachRow((excelRow, rowNumber) => {
        const imei = readCell(excelRow, 1);
        const serial = readCell(excelRow, 2).toUpperCase();

        const isEmpty = imei === "" && serial === "";
        const isHeading = rows.length === 0 && /^imei/i.test(imei);

        if (!isEmpty && !isHeading) {
            rows.push({ row: rowNumber, imei, serial });
        }
    });

    return rows;
}

// Rows corrected on the page before saving. The Excel file is still
// the old one, so the page sends them with it, as JSON:
//   { "12": { "imei": "...", "serial": "..." } }   12 = Excel row
function applyCorrections(rows, json) {
    const corrections = JSON.parse(json || "{}");

    return rows.map((row) => {
        const corrected = corrections[row.row];

        if (!corrected) {
            return row;
        }

        return {
            row: row.row,
            imei: removeSpaces(corrected.imei),
            serial: removeSpaces(corrected.serial).toUpperCase()
        };
    });
}

// An Excel with only IMEIs is fine on the Register Device page. Such
// rows get registered: true if the logger is registered already, so
// that the page does not call them a mistake.
async function markRegistered(invalidList) {
    const onlyImei = invalidList.filter((item) => item.imei && !item.serial);
    if (onlyImei.length === 0) return;

    const [rows] = await pool.query("SELECT imei FROM devices WHERE imei IN (?)", [
        onlyImei.map((item) => item.imei)
    ]);
    const registered = new Set(rows.map((row) => row.imei));

    for (const item of onlyImei) item.registered = registered.has(item.imei);
}

// Excel with only the rows that were not saved, as base64.
// IMEI and serial stay in columns A and B, so the admin can
// correct this same file and upload it again.
async function buildCorrectionFile(conflictList, invalidList) {
    const rows = [...conflictList, ...invalidList];

    if (rows.length === 0) {
        return null;
    }

    rows.sort((a, b) => a.row - b.row);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Needs correction");

    // "@" = Text, so Excel does not show an IMEI as 8.6E+14
    worksheet.columns = [
        { header: "IMEI", key: "imei", width: 22, style: { numFmt: "@" } },
        { header: "Serial Number", key: "serial", width: 22, style: { numFmt: "@" } },
        { header: "What to correct", key: "reason", width: 60 },
        { header: "Row in your file", key: "row", width: 16 }
    ];

    worksheet.getRow(1).font = { bold: true };
    worksheet.addRows(rows);

    const buffer = await workbook.xlsx.writeBuffer();

    return Buffer.from(buffer).toString("base64");
}

// POST /upload-imei/undo { undoId }
//   -> { removed, cleared, kept }   kept = already registered, or
//                                   changed after the upload
exports.undoUpload = async (req, res) => {
    try {
        const result = await uploadUndoService.undoUpload(req.body?.undoId);

        if (!result) {
            return res.status(410).json({
                error: "This can no longer be undone."
            });
        }

        return res.json(result);
    } catch (err) {
        console.error("Undo of IMEI upload failed:", err);

        return res.status(500).json({
            error: "Undo did not work. Nothing was removed."
        });
    }
};

// POST /upload-imei            only checks the file, saves nothing
// POST /upload-imei?save=true  checks again and saves the good rows
exports.uploadIMEIs = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            error: "Please upload an Excel file."
        });
    }

    const filePath = req.file.path;
    const save = req.query.save === "true";

    try {
        const workbook = new ExcelJS.Workbook();

        try {
            await workbook.xlsx.readFile(filePath);
        } catch (err) {
            console.error("IMEI upload: cannot read Excel file:", err.message);

            return res.status(400).json({
                error: "This file could not be read. Please save it again as .xlsx and upload."
            });
        }

        const worksheet = workbook.worksheets[0];
        const rows = worksheet ? readRows(worksheet) : [];

        if (rows.length === 0) {
            return res.status(400).json({
                error: "No data found. Put the IMEI in column A and the serial number in column B of the first sheet."
            });
        }

        const correctedRows = applyCorrections(rows, req.body?.corrections);
        const result = await processIMEIs(correctedRows, save);
        if (!save) await markRegistered(result.invalidList);

        const undoId = save ? uploadUndoService.rememberUpload(result) : null;

        // The good rows are saved by now, so a problem here must not
        // turn into the "Nothing was saved" error below.
        let correctionFile = null;

        try {
            correctionFile = await buildCorrectionFile(result.conflictList, result.invalidList);
        } catch (err) {
            console.error("IMEI upload: correction file failed:", err);
        }

        return res.json({
            success: true,
            saved: save,
            undoId,
            totalRows: rows.length,
            ...result,
            correctionFile
        });
    } catch (err) {
        console.error(err);

        return res.status(500).json({
            error: "Failed to process Excel file. Nothing was saved."
        });
    } finally {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }
};
