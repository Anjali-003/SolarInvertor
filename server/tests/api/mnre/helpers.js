// Shared setup for the MNRE API tests.
// Runs only the MNRE router (no MQTT, no listen) against the LOCAL database.

require("dotenv").config({ quiet: true });

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"];
if (!LOCAL_HOSTS.includes(process.env.DB_HOST)) {
    throw new Error("Tests write to the database: DB_HOST in .env must be this computer.");
}

// Test settings for this process only; .env is not changed
process.env.MNRE_IP_WHITELIST_ENABLED = "true";
process.env.MNRE_ALLOWED_IPS = "127.0.0.1";
process.env.MNRE_TOKEN_RATE_LIMIT = process.env.MNRE_TOKEN_RATE_LIMIT_TEST || "1000";
process.env.MNRE_VERIFY_RATE_LIMIT = process.env.MNRE_VERIFY_RATE_LIMIT_TEST || "1000";
// Request logs go to a temp folder, not server/logs
process.env.MNRE_LOG_DIR = process.env.MNRE_LOG_DIR ||
    require("path").join(require("os").tmpdir(), "mnre-jest-logs");

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");

const pool = require("../../../src/config/database");
const mnreRoutes = require("../../../src/mnre/routes");

// The MNRE router mounted the same way as in index.js
function buildApp() {
    const app = express();
    app.use("/pmsgmby/v1", mnreRoutes);
    return app;
}

// Current IST time as 2026-12-09T10:15:00+05:30, shifted by offsetMs
function istNow(offsetMs = 0) {
    const ist = new Date(Date.now() + offsetMs + 330 * 60 * 1000);
    return ist.toISOString().slice(0, 19) + "+05:30";
}

function newRequestId() {
    return crypto.randomUUID();
}

// A token like API 1 gives; options can change expiry or audience
function makeToken({ expiresIn = 600, audience = "pmsgmby", secret = process.env.MNRE_JWT_SECRET } = {}) {
    return jwt.sign({ sub: "jest_test", scope: "read" }, secret, { algorithm: "HS256", audience, expiresIn });
}

// Temporary MNRE client for API 1 tests; removed by deleteTestClient
async function createTestClient() {
    const clientId = "jest_" + crypto.randomBytes(4).toString("hex");
    const secret = crypto.randomBytes(32).toString("base64url");
    await pool.execute(
        "INSERT INTO mnre_clients (client_id, secret_hash) VALUES (?, ?)",
        [clientId, await bcrypt.hash(secret, 10)]
    );
    return { clientId, secret };
}

async function deleteTestClient(clientId) {
    await pool.execute("DELETE FROM mnre_clients WHERE client_id = ?", [clientId]);
}

// Loads server/seeds/mnre_api2_test_data.sql (safe to run again)
async function loadApi2Seed() {
    const sql = fs.readFileSync(path.join(__dirname, "../../../seeds/mnre_api2_test_data.sql"), "utf8");
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        database: process.env.DB_NAME,
        multipleStatements: true
    });
    try {
        await connection.query(sql);
    } catch (err) {
        throw new Error(`Seed failed (${err.message}). Run: npm run migrate`);
    } finally {
        await connection.end();
    }
}

// Every MNRE response, success or error, has exactly these keys (spec 4.3)
function expectEnvelope(body) {
    expect(Object.keys(body).sort()).toEqual(
        ["code", "data", "errors", "message", "requestId", "status", "timestamp"]
    );
    expect(body.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/);
}

module.exports = {
    pool,
    buildApp,
    istNow,
    newRequestId,
    makeToken,
    createTestClient,
    deleteTestClient,
    loadApi2Seed,
    expectEnvelope
};
