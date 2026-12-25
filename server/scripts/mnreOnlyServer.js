// =====================================================
// MNRE APIs only, without MQTT. For local k6 load tests.
//
//   npm run mnre-only        (port from .env PORT, else 3000)
//
// Why: the full server (npm run dev) subscribes an MQTT
// topic for every row in devices. With the 2500 load-test
// devices (npm run k6:seed) that would load the real
// broker for nothing. This one serves /pmsgmby/v1 only,
// the same router as index.js, so k6 tests the same code.
//
// Do not run it together with npm run dev: same port.
// =====================================================

// The app always runs on IST, whatever the server is set to. Keep this first.
process.env.TZ = "Asia/Kolkata";

require("dotenv").config({ path: require("path").join(__dirname, "..", ".env"), quiet: true });

const express = require("express");
const mnreRoutes = require("../src/mnre/routes");

const PORT = Number(process.env.PORT) || 3000;

const app = express();
// nginx on this machine passes the caller's real IP (needed by the MNRE IP whitelist)
app.set("trust proxy", "loopback");
app.use("/pmsgmby/v1", mnreRoutes);

// Express 5 calls this also when listening failed, with the error
app.listen(PORT, (err) => {
    if (err && err.code === "EADDRINUSE") {
        console.error(`Port ${PORT} is busy. Stop npm run dev / node index.js first.`);
        process.exit(1);
    }
    if (err) {
        console.error("Server error:", err.code || err.name);
        process.exit(1);
    }
    console.log(`MNRE APIs only (no MQTT) on http://localhost:${PORT}/pmsgmby/v1`);
});
