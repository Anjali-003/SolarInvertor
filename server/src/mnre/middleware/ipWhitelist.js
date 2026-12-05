// =====================================================
// IP whitelist (Spec Section 3)
//
// Only National Portal / Avion IPs may call the MNRE APIs.
//
// .env:
//   MNRE_ALLOWED_IPS=ip1,ip2,ip3
//   MNRE_IP_WHITELIST_ENABLED=true   (false only for local testing)
//
// NOTE: behind a reverse proxy (nginx), req.ip is the
// proxy's address unless Express "trust proxy" is set.
// Confirm the server setup before enabling in production.
// =====================================================

const { sendError } = require("../utils/envelope");

function normaliseIp(ip) {
    if (!ip) return "";
    // IPv4 mapped into IPv6, e.g. "::ffff:43.205.168.112"
    return ip.startsWith("::ffff:") ? ip.slice(7) : ip;
}

function ipWhitelist(req, res, next) {
    if (process.env.MNRE_IP_WHITELIST_ENABLED === "false") {
        return next();
    }

    const allowed = (process.env.MNRE_ALLOWED_IPS || "")
        .split(",")
        .map((ip) => ip.trim())
        .filter(Boolean);

    if (!allowed.includes(normaliseIp(req.ip))) {
        return sendError(res, "PMSG-1106");
    }

    next();
}

module.exports = ipWhitelist;
