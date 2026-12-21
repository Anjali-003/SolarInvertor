// =====================================================
// MNRE PM Surya Ghar OEM APIs
// Mounted at /pmsgmby/v1 in server/index.js, BEFORE the
// app-wide express.json() and the SPA fallback.
//
// Order for every request:
//   log -> IP whitelist -> X-Request-ID -> (per route)
// =====================================================

const express = require("express");

const ipWhitelist = require("./middleware/ipWhitelist");
const rateLimit = require("./middleware/rateLimit");
const jsonBody = require("./middleware/jsonBody");
const {
    requireRequestId,
    rejectReplayedRequestId
} = require("./middleware/requestId");
const { sendError } = require("./utils/envelope");

const tokenController = require("./controllers/tokenController");
const devicesController = require("./controllers/devicesController");
const bearerAuth = require("./middleware/bearerAuth");

const generationController = require(
    "./controllers/generationController"
);

const router = express.Router();
// =====================================================
// REQUEST LOG
// One line per call: X-Request-ID, endpoint, HTTP status,
// PMSG code. Never the body (secrets, tokens).
// =====================================================

//logs the request details
router.use((req, res, next) => {
    const startedAt = Date.now();

    res.on("finish", () => {
        console.log(
            "[MNRE]",
            res.locals.mnreRequestId ?? "-",
            req.method,
            req.originalUrl,
            res.statusCode,
            res.locals.mnreCode ?? "-",
            `${Date.now() - startedAt}ms`
        );
    });

    next();
});

router.use(ipWhitelist);
router.use(requireRequestId);
// IS IT CORRECT TO DO SO? 
// router.use(requireRequestId);
// router.use(ipWhitelist);

// =====================================================
// API 1 - GENERATE TOKEN
// =====================================================

router.post(
    "/auth/token",
    rateLimit(Number(process.env.MNRE_TOKEN_RATE_LIMIT) || 10),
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
    rateLimit(Number(process.env.MNRE_VERIFY_RATE_LIMIT) || 300),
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
    rateLimit(
        Number(process.env.MNRE_DAILY_RATE_LIMIT) || 1000
    ),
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
    sendError(res, "PMSG-1901");
});

module.exports = router;
