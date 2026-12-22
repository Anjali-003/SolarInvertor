// =====================================================
// Which PMSG code for a server-side error (Spec 8.2)
//
//   PMSG-1904 (504): a dependency did not answer in time
//   PMSG-1902 (502): a dependency (the database) failed
//   PMSG-1901 (500): anything else
//
// The portal retries all three (Spec 9.3); the right code
// shows in its report and in our log where the fault was.
// =====================================================

// MySQL stopped the query at MAX_EXECUTION_TIME, or the
// connection to MySQL timed out
const TIMEOUT_CODES = [
    "ER_QUERY_TIMEOUT",
    "PROTOCOL_SEQUENCE_TIMEOUT",
    "ETIMEDOUT"
]

// MySQL is down, unreachable, refusing or full
const DATABASE_DOWN_CODES = [
    "ECONNREFUSED",
    "ECONNRESET",
    "ENOTFOUND",
    "EHOSTUNREACH",
    "PROTOCOL_CONNECTION_LOST",
    "ER_CON_COUNT_ERROR",
    "ER_ACCESS_DENIED_ERROR"
];

function serverErrorCode(err) {
    const errorCode = err && err.code;

    if (TIMEOUT_CODES.includes(errorCode)) {
        return "PMSG-1904";
    }

    if (DATABASE_DOWN_CODES.includes(errorCode)) {
        return "PMSG-1902";
    }

    return "PMSG-1901";
}

module.exports = serverErrorCode;
