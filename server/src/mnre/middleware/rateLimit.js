// =====================================================
// Rate limit (Spec Section 9.1)
//
// The spec gives MINIMUMS per minute that we MUST allow:
// token 10, verify 300, daily 1000. Above our limit:
// HTTP 429 + Retry-After, PMSG-1501.
//
// We allow twice the minimum (token 20, verify 600,
// daily 2000). Requests reach us with network delay, so
// a portal that keeps exactly to 10 per minute can still
// look like 11 in our 60 s window. The extra room stops
// us from blocking a portal that follows the rules.
// Full reasons: notes/mnre-api/api1-token.md (Rate limit).
//
// Simple in-memory sliding window per client IP. Enough
// for a single server process.
// =====================================================

const { sendError } = require("../utils/envelope");

const WINDOW_MS = 60 * 1000;

const SPEC_MINIMUM = { token: 10, verify: 300, daily: 1000 };
const HEADROOM = 2;

// Limit for one API. The env value may raise it, never
// lower it below twice the spec minimum.
function limitFor(api, envValue) {
    const lowest = SPEC_MINIMUM[api] * HEADROOM;
    const wanted = Number(envValue) || lowest;

    if (wanted < lowest) {
        console.warn(`[MNRE] ${api} rate limit ${wanted} is too low, using ${lowest}`);
        return lowest;
    }
    return wanted;
}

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
module.exports.limitFor = limitFor;
module.exports.SPEC_MINIMUM = SPEC_MINIMUM;
