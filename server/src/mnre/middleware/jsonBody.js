// =====================================================
// JSON body (Spec Section 4)
//
// Content-Type must be application/json (PMSG-1403) and
// the body must be valid JSON (PMSG-1207). The MNRE router
// is mounted before the app-wide express.json(), so parse
// errors are answered in the MNRE envelope here.
// =====================================================

const express = require("express");
const { sendError } = require("../utils/envelope");

const parseJson = express.json({ limit: "1mb" });

function jsonBody(req, res, next) {
    if (!req.is("application/json")) {
        return sendError(res, "PMSG-1403");
    }

    parseJson(req, res, (err) => {
        if (err) {
            return sendError(res, "PMSG-1207");
        }

        // Empty body: let the controller report the missing
        // fields (PMSG-1202).
        if (req.body === undefined) {
            req.body = {};
        }

        if (
            req.body === null ||
            typeof req.body !== "object" ||
            Array.isArray(req.body)
        ) {
            return sendError(res, "PMSG-1208", "Request body must be a JSON object");
        }

        next();
    });
}

module.exports = jsonBody;
