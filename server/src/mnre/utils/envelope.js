// =====================================================
// MNRE response envelope (Spec Section 4)
//
// Every MNRE response, success or failure, has the same
// shape:
// { status, code, message, requestId, timestamp, data, errors }
//
// Never put stack traces, SQL or internal details in
// message/errors.
// =====================================================

const CODES = require("./errorCodes");

// "YYYY-MM-DDTHH:mm:ss+05:30" in IST, independent of the
// server's own time zone.
function formatIST(date = new Date()) {
    const ist = new Date(date.getTime() + 330 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, "0");

    return (
        `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}` +
        `T${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}:${pad(ist.getUTCSeconds())}` +
        "+05:30"
    );
}

function build(res, status, code, message, data, errors) {
    // Used by the request logger (routes.js).
    res.locals.mnreCode = code;

    return {
        status,
        code,
        message,
        requestId: res.locals.mnreRequestId ?? null,
        timestamp: formatIST(),
        data,
        errors
    };
}

// Already answered (e.g. the timeout guard sent 504):
// a late second answer is dropped instead of crashing
// with "headers already sent".
function alreadyAnswered(res) {
    if (res.headersSent) {
        console.error("[MNRE] late response skipped, request already answered");
        return true;
    }
    return false;
}

function sendSuccess(res, data, message) {
    const code = "PMSG-0000";

    if (alreadyAnswered(res)) {
        return res;
    }

    return res
        .status(CODES[code].http)
        .json(build(res, "SUCCESS", code, message || CODES[code].message, data, []));
}
// errors: optional [{ field, code, message }]
function sendError(res, code, message, errors = []) {
    const def = CODES[code] || CODES["PMSG-1901"];

    if (alreadyAnswered(res)) {
        return res;
    }

    return res
        .status(def.http)
        .json(build(res, "FAILURE", code, message || def.message, null, errors));
}

module.exports = {
    formatIST,
    sendSuccess,
    sendError
};
