// Starts the k6 load test of the MNRE APIs (tests/load/mnre/mnre.k6.js).
//
//   npm run k6:smoke | k6:load | k6:stress      all three APIs
//   npm run k6:load -- daily                    only one: token | verify | daily | backfill
//
// Needs in server/.env: MNRE_LOADTEST_CLIENT_ID, MNRE_LOADTEST_CLIENT_SECRET
// (from npm run client), and BASE_URL if not http://localhost:3000.

require("dotenv").config({ quiet: true });
const { spawnSync } = require("child_process");

const testType = process.argv[2];
const api = process.argv[3] || "all";

// k6 reads these as __ENV.CLIENT_ID and so on.
// Not on the command line, so the secret is not in terminal history.
const env = {
    ...process.env,
    CLIENT_ID: process.env.MNRE_LOADTEST_CLIENT_ID,
    CLIENT_SECRET: process.env.MNRE_LOADTEST_CLIENT_SECRET,
    TEST_TYPE: testType,
    API: api,
    USE_LOAD_SEED: "true"
};

const k6 = spawnSync("k6", ["run", "tests/load/mnre/mnre.k6.js"], { stdio: "inherit", env });

if (k6.error) {
    console.log("Could not start k6. Is it installed?");
}
process.exit(k6.status ?? 1); // not 0 when a limit was crossed
