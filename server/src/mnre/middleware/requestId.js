// =====================================================
// X-Request-ID (Spec Section 4)
//
// Mandatory on every MNRE call and must be a UUID.
// It is echoed back as "requestId" in the body and as the
// X-Request-ID response header (Spec 4.2).
// =====================================================

const { sendError } = require("../utils/envelope");

// const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Runs first on every MNRE call, so every answer (even a
// 403 from the IP whitelist) carries the request ID.
// Only a valid UUID is echoed; anything else is not.
function echoRequestId(req, res, next) {
    const requestId = req.get("X-Request-ID");

    if (requestId && UUID_REGEX.test(requestId)) {
        res.locals.mnreRequestId = requestId;
        res.set("X-Request-ID", requestId);
    } else {
        res.locals.mnreRequestId = null;
    }

    next();
}

// Missing or not a UUID -> 400 PMSG-1210
function requireRequestId(req, res, next) {
    if (!res.locals.mnreRequestId) {
        return sendError(res, "PMSG-1210");
    }

    next();
}

// =====================================================
// Replay protection for the token API (Spec Section 3)
//
// The same X-Request-ID seen again within 5 minutes is
// rejected. Kept in memory: a server restart clears it,
// which is acceptable for a 5-minute window.
// =====================================================

const REPLAY_WINDOW_MS = 5 * 60 * 1000;
const seenRequestIds = new Map(); // requestId -> first seen (ms)

function rejectReplayedRequestId(req, res, next) {
    const now = Date.now();

    for (const [id, seenAt] of seenRequestIds) {
        if (now - seenAt > REPLAY_WINDOW_MS) {
            seenRequestIds.delete(id);
        }
    }

    // const requestId = res.locals.mnreRequestId;
    const requestId = res.locals.mnreRequestId.toLowerCase();

    if (seenRequestIds.has(requestId)) {
        return sendError(res, "PMSG-1209");
    }

    // Mark this requestId as seen now. (executes for sure at t=0)
    seenRequestIds.set(requestId, now);
    next();
}

module.exports = {
    echoRequestId,
    requireRequestId,
    rejectReplayedRequestId,
};
