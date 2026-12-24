// =====================================================
// MNRE PM Surya Ghar OEM APIs
// Mounted at /pmsgmby/v1 in server/index.js, BEFORE the
// app-wide express.json() and the SPA fallback.
//
// Order for every request:
//   echo X-Request-ID -> log -> timeout guard -> IP whitelist
//   -> require X-Request-ID -> maintenance switch -> (per route)
// =====================================================

const express = require("express");

const ipWhitelist = require("./middleware/ipWhitelist");
const rateLimit = require("./middleware/rateLimit");
const { limitFor } = rateLimit;
const requestTimeout = require("./middleware/requestTimeout");
const maintenance = require("./middleware/maintenance");
const jsonBody = require("./middleware/jsonBody");
const {
    echoRequestId,
    requireRequestId,
    rejectReplayedRequestId
} = require("./middleware/requestId");
const { sendError } = require("./utils/envelope");
const serverErrorCode = require("./utils/serverError");
const { writeRequestLog } = require("./utils/requestLog");

const tokenController = require("./controllers/tokenController");
const devicesController = require("./controllers/devicesController");
const bearerAuth = require("./middleware/bearerAuth");

const generationController = require(
    "./controllers/generationController"
);

const router = express.Router();
// Read X-Request-ID first, so every answer echoes it
// (body + response header, Spec 4.2)
router.use(echoRequestId);

// =====================================================
// REQUEST LOG (Spec 9.4)
// Every call: X-Request-ID, timestamp, endpoint, HTTP
// status, PMSG code. Saved to a file for 90 days by winston
// (utils/requestLog.js), also printed to the console.
// Never the body (secrets, tokens).
// =====================================================

router.use((req, res, next) => {
    const startedAt = Date.now();

    res.on("finish", () => {
        const entry = {
            requestId: res.locals.mnreRequestId ?? null,
            method: req.method,
            endpoint: req.originalUrl.split("?")[0],
            httpStatus: res.statusCode,
            code: res.locals.mnreCode ?? null,
            durationMs: Date.now() - startedAt,
            clientIp: req.ip
        };

        console.log(
            "[MNRE]",
            entry.requestId ?? "-",
            entry.method,
            entry.endpoint,
            entry.httpStatus,
            entry.code ?? "-",
            `${entry.durationMs}ms`
        );

        writeRequestLog(entry);
    });

    next();
});

// Answer within the portal's 30 s (Spec 9.2): 504 PMSG-1904 at 25 s
router.use(requestTimeout(Number(process.env.MNRE_REQUEST_TIMEOUT_MS) || 25000));

router.use(ipWhitelist);
router.use(requireRequestId);
// IS IT CORRECT TO DO SO?
// router.use(requireRequestId);
// router.use(ipWhitelist);

// MNRE_MAINTENANCE=true: 503 PMSG-1903 for every API (Spec 9.2)
router.use(maintenance);

// =====================================================
// API 1 - GENERATE TOKEN
// =====================================================

router.post(
    "/auth/token",
    rateLimit(limitFor("token", process.env.MNRE_TOKEN_RATE_LIMIT)),
    rejectReplayedRequestId,
    jsonBody,
    tokenController.generateToken
);

router.all("/auth/token", (req, res) => sendError(res, "PMSG-1402"));

// =====================================================
// API 2 - VERIFY DEVICES
// No replay check here: the portal may retry API 2.
// =====================================================

router.post(
    "/devices/verify",
    rateLimit(limitFor("verify", process.env.MNRE_VERIFY_RATE_LIMIT)),
    bearerAuth,
    jsonBody,
    devicesController.verifyDevices
);



router.all("/devices/verify", (req, res) => sendError(res, "PMSG-1402"));



// =====================================================
// API 3 - DAILY ENERGY GENERATION
// =====================================================
router.post(
    "/generation/daily",
    rateLimit(limitFor("daily", process.env.MNRE_DAILY_RATE_LIMIT)),
    bearerAuth,
    jsonBody,
    generationController.getDailyGeneration
);

router.all(
    "/generation/daily",
    (req, res) => sendError(res, "PMSG-1402")
);



// =====================================================
// UNKNOWN ROUTES / UNEXPECTED ERRORS
// =====================================================

router.use((req, res) => sendError(res, "PMSG-1401"));


// runs when an unhandled error is thrown in any route or middleware
router.use((err, req, res, next) => {
    console.error("[MNRE] unhandled error:", err.code || err.name);
    sendError(res, serverErrorCode(err));
});

module.exports = router;
