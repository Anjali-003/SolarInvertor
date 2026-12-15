// =====================================================
// MNRE API 1 - Generate Token
// POST /pmsgmby/v1/auth/token
// (Spec Section 5)
//
// Request:  { clientId, clientSecret, requestTimestamp }
// Response: { accessToken, tokenType: "Bearer",
//             expiresIn: 86400, issuedAt }
//
// Rules:
// - Wrong clientId and wrong clientSecret give the SAME
//   error (PMSG-1101), so callers cannot probe client IDs.
// - requestTimestamp must be within +/- 5 minutes of
//   server time (PMSG-1104).
// - A client that is LOCKED gets PMSG-1108, but only after
//   its credentials are verified.
// - During secret rotation the previous secret keeps
//   working until old_secret_expires_at (7 days).
// - Never log clientSecret or the issued token.
// =====================================================

const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

const pool = require("../../config/database");
const { sendSuccess, sendError, formatIST } = require("../utils/envelope");
const serverErrorCode = require("../utils/serverError");

const TOKEN_TTL_SECONDS = 86400;
const TIMESTAMP_WINDOW_MS = 5 * 60 * 1000;

// ISO-8601 with an explicit offset, e.g.
// 2026-08-12T10:15:00+05:30 (fractional seconds and "Z"
// also accepted).
const TIMESTAMP_REGEX =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

// Compared against when the clientId does not exist, so a
// wrong clientId takes about as long as a wrong secret.
const DUMMY_HASH = bcrypt.hashSync("dummy-secret-for-timing", 10);

exports.generateToken = async (req, res) => {
    try {
        const { clientId, clientSecret, requestTimestamp } = req.body;

        // =====================================================
        // MANDATORY FIELDS
        // =====================================================

        const fields = { clientId, clientSecret, requestTimestamp };

        const missing = Object.keys(fields).filter(
            (name) =>
                fields[name] === undefined ||
                fields[name] === null ||
                fields[name] === ""
        );

        if (missing.length > 0) {
            return sendError(
                res,
                "PMSG-1202",
                null,
                missing.map((field) => ({
                    field,
                    code: "PMSG-1202",
                    message: `${field} is required`
                }))
            );
        }

        // =====================================================
        // FIELD TYPES
        // =====================================================

        const wrongType = Object.keys(fields).filter(
            (name) => typeof fields[name] !== "string"
        );

        if (wrongType.length > 0) {
            return sendError(
                res,
                "PMSG-1208",
                null,
                wrongType.map((field) => ({
                    field,
                    code: "PMSG-1208",
                    message: `${field} must be a string`
                }))
            );
        }

        // =====================================================
        // REQUEST TIMESTAMP (+/- 5 MINUTES)
        // =====================================================

        const requestTime = Date.parse(requestTimestamp);

        if (
            !TIMESTAMP_REGEX.test(requestTimestamp) ||
            Number.isNaN(requestTime)
        ) {
            return sendError(res, "PMSG-1208", null, [
                {
                    field: "requestTimestamp",
                    code: "PMSG-1208",
                    message:
                        "requestTimestamp must be ISO-8601, e.g. 2026-08-12T10:15:00+05:30"
                }
            ]);
        }

        if (Math.abs(Date.now() - requestTime) > TIMESTAMP_WINDOW_MS) {
            return sendError(res, "PMSG-1104");
        }

        // =====================================================
        // VERIFY CLIENT CREDENTIALS
        // =====================================================

        // MAX_EXECUTION_TIME: MySQL stops the query after 20 s (ER_QUERY_TIMEOUT -> PMSG-1904), before the 25 s guard.
        const [rows] = await pool.execute(
            `
            SELECT /*+ MAX_EXECUTION_TIME(20000) */
                client_id,
                secret_hash,
                status,
                CASE
                    WHEN old_secret_hash IS NOT NULL
                     AND old_secret_expires_at > NOW()
                    THEN old_secret_hash
                    ELSE NULL
                END AS old_secret_hash
            FROM mnre_clients
            WHERE client_id = ?
            LIMIT 1
            `,
            [clientId]
        );

        const client = rows[0];

        let secretOk = await bcrypt.compare(
            clientSecret,
            client ? client.secret_hash : DUMMY_HASH
        );

        if (!secretOk && client && client.old_secret_hash) {
            secretOk = await bcrypt.compare(
                clientSecret,
                client.old_secret_hash
            );
        }

        if (!client || !secretOk) {
            return sendError(res, "PMSG-1101");
        }

        if (client.status !== "ACTIVE") {
            return sendError(res, "PMSG-1108");
        }

        // =====================================================
        // ISSUE JWT (24 HOURS)
        // =====================================================

        const jwtSecret = process.env.MNRE_JWT_SECRET;

        if (!jwtSecret) {
            console.error("[MNRE] MNRE_JWT_SECRET is not set");
            return sendError(res, "PMSG-1901");
        }

        const issuedAt = new Date();

        const accessToken = jwt.sign(
            {
                sub: client.client_id,
                scope: "read"
            },
            jwtSecret,
            {
                algorithm: "HS256",
                expiresIn: TOKEN_TTL_SECONDS,
                audience: "pmsgmby"
            }
        );

        return sendSuccess(
            res,
            {
                accessToken,
                tokenType: "Bearer",
                expiresIn: TOKEN_TTL_SECONDS,
                issuedAt: formatIST(issuedAt)
            },
            "Token generated successfully"
        );
    } catch (err) {
        // Log the error type only; never request data.
        console.error("[MNRE] token error:", err.code || err.name);
        return sendError(res, serverErrorCode(err));
    }
};
