// =====================================================
// Bearer token check for MNRE API 2 and API 3
// Header: Authorization: Bearer <accessToken from API 1>
//
// PMSG-1102  header missing or not "Bearer <token>"
// PMSG-1103  token expired
// PMSG-1105  token invalid (signature, audience, garbage)
// =====================================================

const jwt = require("jsonwebtoken");
const { sendError } = require("../utils/envelope");

function bearerAuth(req, res, next) {
    const header = req.get("Authorization");

    if (!header) {
        return sendError(res, "PMSG-1102");
    }

    // Expect exactly two parts: "Bearer" and the token.
    // Spec: PMSG-1102 = header "missing or malformed".
    const parts = header.split(" ");

    if (parts.length !== 2 || parts[0] !== "Bearer") {
        return sendError(res, "PMSG-1102");
    }

    const token = parts[1];
    const jwtSecret = process.env.MNRE_JWT_SECRET;

    if (!jwtSecret) {
        console.error("[MNRE] MNRE_JWT_SECRET is not set");
        return sendError(res, "PMSG-1901");
    }

    // Same options that tokenController uses when signing.
    const options = {
        algorithms: ["HS256"],
        audience: "pmsgmby"
    };

    let payload;

    try {
        payload = jwt.verify(token, jwtSecret, options);
    } catch (err) {
        if (err.name === "TokenExpiredError") {
            return sendError(res, "PMSG-1103");
        }

        return sendError(res, "PMSG-1105");
    }

    // clientId of the caller, for later use if needed.
    res.locals.mnreClientId = payload.sub;
    next();
}

module.exports = bearerAuth;
