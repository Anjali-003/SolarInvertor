// =====================================================
// MNRE call log (Spec Section 9.4)
//
// Every call: X-Request-ID, timestamp, endpoint, HTTP
// status, PMSG code. Kept for 90 days.
//
// winston + winston-daily-rotate-file write one JSON
// line per call into a file per day:
//   server/logs/mnre/mnre-2026-12-10.log
// Files older than 90 days are deleted by the library.
// It only deletes files listed in its audit file
// (.<hash>-audit.json in the same folder): never delete it.
//
// The file's day follows the server's time zone, so the
// server must run with TZ=Asia/Kolkata. The "timestamp"
// inside each line is always IST.
//
// Never the body, headers, tokens or secrets (Spec 3.4).
// Folder can be changed with MNRE_LOG_DIR.
// =====================================================

const path = require("path");
const winston = require("winston");
require("winston-daily-rotate-file");
const { formatIST } = require("./envelope");

const KEEP_DAYS = 90;
const DEFAULT_DIR = path.join(__dirname, "../../../logs/mnre");

// Server time zone is not IST: file days would not match IST days
if (new Date().getTimezoneOffset() !== -330) {
    console.warn("[MNRE] server time zone is not IST, log file days will not match IST. Set TZ=Asia/Kolkata");
}

const fileTransport = new winston.transports.DailyRotateFile({
    dirname: process.env.MNRE_LOG_DIR || DEFAULT_DIR,
    filename: "mnre-%DATE%.log",
    datePattern: "YYYY-MM-DD",
    maxFiles: `${KEEP_DAYS}d`
});

// One line: {"timestamp":"2026-12-10T11:30:00+05:30","requestId":...}
const ownFormat = winston.format.printf(({ level, message, ...entry }) =>
    JSON.stringify({ timestamp: formatIST(), ...entry })
);

const logger = winston.createLogger({
    format: ownFormat,
    transports: [fileTransport]
});

fileTransport.on("error", (err) => {
    console.error("[MNRE] could not write request log:", err.code || err.name);
});

function writeRequestLog(entry) {
    logger.info("mnre call", entry);
}

module.exports = {
    KEEP_DAYS,
    fileTransport,
    logger,
    writeRequestLog
};
