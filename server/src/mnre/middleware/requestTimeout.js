// =====================================================
// Request timeout guard (Spec 9.2)
//
// The portal gives up after 30 s. If we have not answered
// by maxMs (25 s in routes.js), send 504 PMSG-1904 so the
// portal gets a clear answer in time and can retry.
//
// This only answers the portal. The database work is
// stopped separately: MNRE queries carry a MySQL
// MAX_EXECUTION_TIME of 20 s, which fires first.
// A late sendSuccess/sendError after the 504 is skipped
// in envelope.js.
// =====================================================

const { sendError } = require("../utils/envelope");

function requestTimeout(maxMs) {
    return function (req, res, next) {
        const timer = setTimeout(() => {
            if (res.headersSent) {
                return;
            }
            console.error("[MNRE] request timed out after", maxMs, "ms:", req.originalUrl);
            sendError(res, "PMSG-1904");
        }, maxMs);

        // Answered or connection closed: the guard is not needed any more
        res.on("finish", () => clearTimeout(timer));
        res.on("close", () => clearTimeout(timer));

        next();
    };
}

module.exports = requestTimeout;
