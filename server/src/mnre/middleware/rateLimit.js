// =====================================================
// Rate limit (Spec Section 9)
//
// MNRE minimums per minute: token 10, verify 300,
// daily 1000. Above the limit: HTTP 429 + Retry-After,
// PMSG-1501.
//
// Simple in-memory sliding window per client IP. Enough
// for a single server process.
// =====================================================

const { sendError } = require("../utils/envelope");

const WINDOW_MS = 60 * 1000;

function rateLimit(maxPerMinute) {
    const hits = new Map(); // ip -> [timestamps]

    return function (req, res, next) {
        const now = Date.now();
        const key = req.ip || "unknown";

        const recent = (hits.get(key) || []).filter(
            (t) => now - t < WINDOW_MS
        );

        if (recent.length >= maxPerMinute) {
            const retryAfterSec = Math.ceil(
                (WINDOW_MS - (now - recent[0])) / 1000
            );

            //hits is map and recent is an array of recent timestamps
            hits.set(key, recent);
            res.set("Retry-After", String(Math.max(retryAfterSec, 1)));
            return sendError(res, "PMSG-1501");
        }

        recent.push(now);
        hits.set(key, recent);
        next();
    };
}

module.exports = rateLimit;
