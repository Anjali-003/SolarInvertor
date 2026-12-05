// =====================================================
// MNRE PM Surya Ghar OEM API - response codes
// (Inverter_OEM_API_Specification_v1.1, Section 8)
//
// Each entry: HTTP status + default message.
// The message wording may change; the code must not.
// =====================================================

const CODES = {
    "PMSG-0000": { http: 200, message: "Request processed successfully" },

    // 11xx - authentication / authorisation
    "PMSG-1101": { http: 401, message: "Invalid client credentials" },
    "PMSG-1102": { http: 401, message: "Authorization header missing" },
    "PMSG-1103": { http: 401, message: "Access token expired" },
    "PMSG-1104": { http: 401, message: "requestTimestamp outside allowed window" },
    "PMSG-1105": { http: 401, message: "Access token invalid" },
    "PMSG-1106": { http: 403, message: "Source IP not allowed" },
    "PMSG-1108": { http: 403, message: "Client disabled or locked" },

    // 12xx - request validation
    "PMSG-1201": { http: 400, message: "Request validation failed" },
    "PMSG-1202": { http: 400, message: "Mandatory field missing" },
    "PMSG-1203": { http: 400, message: "Invalid date format" },
    "PMSG-1204": { http: 400, message: "Invalid date range" },
    "PMSG-1206": { http: 400, message: "Too many items in request" },
    "PMSG-1207": { http: 400, message: "Malformed JSON" },
    "PMSG-1208": { http: 400, message: "Invalid field type or value" },
    "PMSG-1209": { http: 400, message: "Duplicate X-Request-ID" },
    "PMSG-1210": { http: 400, message: "X-Request-ID missing or not a valid UUID" },

    // 14xx - protocol
    "PMSG-1401": { http: 404, message: "Resource not found" },
    "PMSG-1402": { http: 405, message: "Method not allowed" },
    "PMSG-1403": { http: 415, message: "Content-Type must be application/json" },

    // 15xx - rate limiting
    "PMSG-1501": { http: 429, message: "Rate limit exceeded" },

    // 19xx - server side
    "PMSG-1901": { http: 500, message: "Internal server error" },
    "PMSG-1902": { http: 502, message: "Upstream dependency failure" },
    "PMSG-1903": { http: 503, message: "Service unavailable" },
    "PMSG-1904": { http: 504, message: "Upstream timeout" }
};

module.exports = CODES;
