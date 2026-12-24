// =====================================================
// Maintenance switch (Spec 8, 9.2)
//
// .env:
//   MNRE_MAINTENANCE=true   (restart the server after a change)
//
// While it is on, every MNRE API answers 503 PMSG-1903 with
// Retry-After, so the portal knows it should try again later.
// The app for users and admins is not affected.
//
// Planned maintenance is allowed only from 20:00 to 23:00
// IST, and MNRE must be told 48 hours before.
// =====================================================

const { sendError } = require("../utils/envelope");

const RETRY_AFTER_SECONDS = 15 * 60;

function maintenance(req, res, next) {
    if (process.env.MNRE_MAINTENANCE !== "true") {
        return next();
    }

    res.set("Retry-After", String(RETRY_AFTER_SECONDS));
    return sendError(res, "PMSG-1903");
}

module.exports = maintenance;
