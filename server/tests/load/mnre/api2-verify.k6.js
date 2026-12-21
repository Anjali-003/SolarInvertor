// k6 performance / load test for MNRE API 2 (POST /pmsgmby/v1/devices/verify)
// Needs k6: https://grafana.com/docs/k6/latest/set-up/install-k6/
//
//   k6 run -e CLIENT_ID=... -e CLIENT_SECRET=... tests/load/mnre/api2-verify.k6.js
//
// Options (-e NAME=value):
//   BASE_URL       default http://localhost:3000
//   CLIENT_ID      MNRE client (npm run client); the token comes from API 1
//   CLIENT_SECRET
//   TEST_TYPE      smoke (default) | load | stress
//   USE_LOAD_SEED=true      send the 2500 + 2500 serials of npm run k6:seed
//                           (all VERIFIED: the heaviest case; no files needed)
//   GATEWAY_SERIALS_FILE    or: data logger serials (imei_list.serial_number), one per line
//   INVERTER_SERIALS_FILE   and inverter serials (device_inverters.inv_serial), one per line
//
// Each request sends 2500 gateway + 2500 inverter serials (spec max is 5000 in total),
// so both API 2 lookups run under load. Real serials give the worst case, because
// found devices are read from the DB; without a file, or when a file has fewer than
// 2500, the rest are made-up serials that are not found.
//
// Spec limits checked as thresholds: p95 <= 10 s for 5000 serials (6), 30 s max (9.2).
// Run load and stress on UAT, never on Production.

import http from "k6/http";
import { check } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const TEST_TYPE = __ENV.TEST_TYPE || "smoke";
const SERIALS_PER_LIST = 2500; // x 2 lists = 5000, the spec maximum

const SCENARIOS = {
    // Does it work at all: one user, a few requests
    smoke: {
        executor: "shared-iterations",
        vus: 1,
        iterations: 5
    },
    // Spec minimum we must allow: 300 requests per minute (5 per second).
    // Every one must get 200, never 429 (our limit is 600).
    // maxVUs: at 5/s, answers taking up to 30 s need up to 150 requests open at once.
    load: {
        executor: "constant-arrival-rate",
        rate: 5,
        timeUnit: "1s",
        duration: "2m",
        preAllocatedVUs: 20,
        maxVUs: 150
    },
    // Past our limit (600/min = 10/s, twice the spec minimum): up to 15/s.
    // 429 + Retry-After is expected above 600/min; 5xx or timeouts never.
    stress: {
        executor: "ramping-arrival-rate",
        startRate: 1,
        timeUnit: "1s",
        preAllocatedVUs: 30,
        maxVUs: 300,
        stages: [
            { target: 5, duration: "1m" },
            { target: 10, duration: "1m" },
            { target: 15, duration: "1m" },
            { target: 0, duration: "30s" }
        ]
    }
};

const thresholds = {
    "http_req_duration{api:verify,expected_response:true}": ["p(95)<10000", "max<30000"],
    "checks{check:no_server_error}": ["rate==1"]
};
// In stress, 429 above the limit is expected, so 200 is not required.
// In load we are at the spec minimum, so a single 429 breaks the spec.
if (TEST_TYPE !== "stress") {
    thresholds["checks{check:status_200}"] = ["rate>0.99"];
    thresholds["checks{check:no_429}"] = ["rate==1"];
}

export const options = {
    scenarios: { [TEST_TYPE]: SCENARIOS[TEST_TYPE] },
    thresholds
};

// ---------- request body (built once) ----------

// Real serials from the file (if given), then made-up ones up to 2500
function loadSerials(file, fakePrefix) {
    const fromFile = file
        ? open(file).split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
        : [];
    const serials = fromFile.slice(0, SERIALS_PER_LIST);
    const realCount = serials.length;
    while (serials.length < SERIALS_PER_LIST) {
        serials.push(`${fakePrefix}${serials.length}`);
    }
    return { serials, realCount };
}

// The serials made by seeds/load/mnre_api2_load_data.sql: LOADGW00001 ... LOADGW02500
function loadSeedSerials(prefix) {
    const serials = [];
    for (let n = 1; n <= SERIALS_PER_LIST; n++) {
        serials.push(prefix + String(n).padStart(5, "0"));
    }
    return { serials, realCount: SERIALS_PER_LIST };
}

const USE_LOAD_SEED = __ENV.USE_LOAD_SEED === "true";

const GATEWAYS = USE_LOAD_SEED
    ? loadSeedSerials("LOADGW")
    : loadSerials(__ENV.GATEWAY_SERIALS_FILE, "K6GW");
const INVERTERS = USE_LOAD_SEED
    ? loadSeedSerials("LOADINV")
    : loadSerials(__ENV.INVERTER_SERIALS_FILE, "K6INV");

const BODY = JSON.stringify({
    gatewaySerialNumbers: GATEWAYS.serials,
    inverterSerialNumbers: INVERTERS.serials,
    includeMetadata: true
});

// ---------- helpers ----------

function uuidV4() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
}

function istNow() {
    const ist = new Date(Date.now() + 330 * 60 * 1000);
    return ist.toISOString().slice(0, 19) + "+05:30";
}

// ---------- setup: one token from API 1, like the portal does ----------

export function setup() {
    const madeUp = 2 * SERIALS_PER_LIST - GATEWAYS.realCount - INVERTERS.realCount;
    console.log(`Real serials per request: ${GATEWAYS.realCount} gateway, ${INVERTERS.realCount} inverter, ${madeUp} made-up`);

    if (!__ENV.CLIENT_ID || !__ENV.CLIENT_SECRET) {
        throw new Error("Pass -e CLIENT_ID=... -e CLIENT_SECRET=...");
    }
    const res = http.post(
        `${BASE_URL}/pmsgmby/v1/auth/token`,
        JSON.stringify({ clientId: __ENV.CLIENT_ID, clientSecret: __ENV.CLIENT_SECRET, requestTimestamp: istNow() }),
        { headers: { "Content-Type": "application/json", "X-Request-ID": uuidV4() } }
    );
    if (res.status !== 200) {
        throw new Error(`API 1 failed: HTTP ${res.status} ${res.body}`);
    }
    return { token: res.json("data.accessToken") };
}

// ---------- each iteration: one API 2 call ----------

export default function (data) {
    const res = http.post(`${BASE_URL}/pmsgmby/v1/devices/verify`, BODY, {
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${data.token}`,
            "X-Request-ID": uuidV4()
        },
        tags: { api: "verify" },
        timeout: "30s"
    });

    // k6 tags every check with its name, so the thresholds above can use these names
    check(res, { status_200: (r) => r.status === 200 });
    check(res, { no_server_error: (r) => r.status !== 0 && r.status < 500 });
    check(res, { no_429: (r) => r.status !== 429 });
    if (res.status === 429) {
        check(res, { retry_after_on_429: (r) => Boolean(r.headers["Retry-After"]) });
    }
}
