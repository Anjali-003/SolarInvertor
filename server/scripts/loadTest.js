// =====================================================
// Short way to run the k6 load test of MNRE API 2.
//
//   npm run k6:smoke     smoke  (5 requests: is everything connected?)
//   npm run k6:load      load   (300/min for 2 min: the spec minimum)
//   npm run k6:stress    stress (up to 900/min: past our limit, 429 expected)
//
// The client comes from server/.env (local only, never in git):
//   MNRE_LOADTEST_CLIENT_ID=k6-local
//   MNRE_LOADTEST_CLIENT_SECRET=<secret from npm run client>
//
// Uses the load-seed serials (npm run k6:seed), and
// BASE_URL from .env if set (default http://localhost:3000).
// The secret is passed to k6 as an environment variable,
// not on the command line, so it is not in terminal history.
// =====================================================

require("dotenv").config({ path: require("path").join(__dirname, "..", ".env"), quiet: true });

const { spawnSync } = require("child_process");

const TEST_TYPES = ["smoke", "load", "stress"];
const testType = process.argv[2] || "load";

const clientId = process.env.MNRE_LOADTEST_CLIENT_ID;
const clientSecret = process.env.MNRE_LOADTEST_CLIENT_SECRET;

if (!TEST_TYPES.includes(testType)) {
    console.log(`Unknown test "${testType}". Use: npm run k6:smoke | k6:load | k6:stress`);
    process.exit(1);
}

if (!clientId || !clientSecret) {
    console.log("Add these two lines to server/.env first (client from npm run client):");
    console.log("  MNRE_LOADTEST_CLIENT_ID=k6-local");
    console.log("  MNRE_LOADTEST_CLIENT_SECRET=<its secret>");
    process.exit(1);
}

console.log(`k6 ${testType} test, client ${clientId}. Is npm run k6:seed done and npm run mnre-only running?`);

// k6 reads these as __ENV.CLIENT_ID and so on
const k6 = spawnSync("k6", ["run", "tests/load/mnre/api2-verify.k6.js"], {
    cwd: require("path").join(__dirname, ".."),
    stdio: "inherit",
    env: {
        ...process.env,
        CLIENT_ID: clientId,
        CLIENT_SECRET: clientSecret,
        TEST_TYPE: testType,
        USE_LOAD_SEED: "true"
    }
});

if (k6.error) {
    console.log("Could not start k6. Is it installed? (k6 version)");
    process.exit(1);
}

// k6 exits with an error code when a threshold fails
process.exit(k6.status);
