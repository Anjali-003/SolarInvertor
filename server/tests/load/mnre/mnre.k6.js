// k6 load test of the three MNRE APIs.
//
//   npm run k6:load              all three APIs
//   npm run k6:load -- daily     only one: token | verify | daily | backfill
//   (k6:smoke = quick check, k6:stress = above our limit)
//
// scripts/loadTest.js starts this file and passes the settings (__ENV).
// Only for real serials instead of the fake ones, run k6 directly with:
//   GATEWAY_SERIALS_FILE, INVERTER_SERIALS_FILE   one serial per line
//   DAILY_DATE                                    the day asked from API 3
//
// Numbers like (9.1) in the comments are sections of the MNRE spec.

import http from "k6/http";
import { check } from "k6";
import exec from "k6/execution";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const TEST_TYPE = __ENV.TEST_TYPE || "smoke";
const SERIALS_PER_LIST = 2500; // x 2 lists = 5000, the spec maximum

const SERIALS_DAILY = 1000;    // the spec maximum of API 3
const DAILY_DATE = __ENV.DAILY_DATE || "2026-12-10";

// perMinute: the spec minimum we must allow (9.1). Our own limit is twice that.
// p95: the spec's expected response time in ms
// backfill is also API 3, but one inverter and all its days per request (7.1).
// It has no p95: the 3 s of the spec is for a single day only
const APIS = {
    token: { perMinute: 10, p95: 2000 },
    verify: { perMinute: 300, p95: 10000 },
    daily: { perMinute: 1000, p95: 3000 },
    backfill: { perMinute: 1000 }
};

const API = __ENV.API || "all";
if (API !== "all" && !APIS[API]) {
    throw new Error(`Unknown API "${API}". Use all, token, verify, daily or backfill`);
}
let CHOSEN = API === "all" ? Object.keys(APIS) : [API];

// daily and backfill share one rate limit (same API). So with "all", load runs
// backfill after daily, and stress leaves it out: npm run k6:stress -- backfill
if (API === "all" && TEST_TYPE === "stress") {
    CHOSEN = CHOSEN.filter((api) => api !== "backfill");
}

function makeScenario(api) {
    const { perMinute } = APIS[api];

    // Does it work at all: one user, a few requests
    if (TEST_TYPE === "smoke") {
        return { executor: "shared-iterations", vus: 1, iterations: 5 };
    }

    // The spec minimum. Every request must get 200, never 429.
    // maxVUs: enough for answers that take up to 30 s
    if (TEST_TYPE === "load") {
        return {
            executor: "constant-arrival-rate",
            rate: perMinute,
            timeUnit: "1m",
            duration: "2m",
            preAllocatedVUs: 20,
            maxVUs: Math.max(20, perMinute / 2)
        };
    }

    // stress: up to 3 times the spec minimum, past our limit (twice).
    // 429 + Retry-After is expected there; 5xx or timeouts never.
    return {
        executor: "ramping-arrival-rate",
        startRate: Math.ceil(perMinute / 5),
        timeUnit: "1m",
        preAllocatedVUs: 30,
        maxVUs: Math.max(30, perMinute),
        stages: [
            { target: perMinute, duration: "1m" },
            { target: perMinute * 2, duration: "1m" },
            { target: perMinute * 3, duration: "1m" },
            { target: 0, duration: "30s" }
        ]
    };
}

const scenarios = {};
const thresholds = {};
for (const api of CHOSEN) {
    scenarios[api] = Object.assign(makeScenario(api), { exec: api });
    if (api === "backfill" && API === "all" && TEST_TYPE === "load") {
        scenarios[api].startTime = "3m"; // daily ends at 2m, then 1m until its requests no longer count
    }

    const limits = ["max<30000"]; // the portal stops waiting after 30 s (9.2)
    if (APIS[api].p95) {
        limits.unshift(`p(95)<${APIS[api].p95}`);
    }
    thresholds[`http_req_duration{api:${api},expected_response:true}`] = limits;
    thresholds[`checks{check:${api}_no_server_error}`] = ["rate==1"];
    // In stress, 429 above the limit is expected, so 200 is not required.
    // In load we are at the spec minimum, so a single 429 breaks the spec.
    if (TEST_TYPE !== "stress") {
        thresholds[`checks{check:${api}_status_200}`] = ["rate==1"];
        thresholds[`checks{check:${api}_no_429}`] = ["rate==1"];
    }
}
if (TEST_TYPE === "smoke" && CHOSEN.includes("daily")) {
    thresholds["http_req_duration{api:daily_60_days}"] = ["max<30000"];
}

export const options = { scenarios, thresholds };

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

const VERIFY_BODY = JSON.stringify({
    gatewaySerialNumbers: GATEWAYS.serials,
    inverterSerialNumbers: INVERTERS.serials,
    includeMetadata: true
});

// The load seed has energy for these 1000 inverters only
const DAILY_SERIALS = INVERTERS.serials.slice(0, SERIALS_DAILY);

function dailyBody(serials, fromDate, toDate) {
    return JSON.stringify({ inverterSerialNumbers: serials, fromDate, toDate });
}

const DAILY_BODY = dailyBody(DAILY_SERIALS, DAILY_DATE, DAILY_DATE);

// The 60 days that end on DAILY_DATE
const FIRST_DAY = new Date(Date.parse(DAILY_DATE) - 59 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const DAILY_60_BODY = dailyBody(DAILY_SERIALS, FIRST_DAY, DAILY_DATE);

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

// api: name used in the results (tags and checks)
function callApi(api, path, body, token) {
    const headers = { "Content-Type": "application/json", "X-Request-ID": uuidV4() };
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }
    return http.post(`${BASE_URL}/pmsgmby/v1${path}`, body, { headers, tags: { api }, timeout: "30s" });
}

// k6 tags every check with its name, so the thresholds above can use these names
function checkAnswer(api, res) {
    check(res, {
        [`${api}_status_200`]: (r) => r.status === 200,
        [`${api}_no_server_error`]: (r) => r.status !== 0 && r.status < 500,
        [`${api}_no_429`]: (r) => r.status !== 429
    });
    if (res.status === 429) {
        check(res, { retry_after_on_429: (r) => Boolean(r.headers["Retry-After"]) });
    }
}

function requestToken(api) {
    const body = JSON.stringify({
        clientId: __ENV.CLIENT_ID,
        clientSecret: __ENV.CLIENT_SECRET,
        requestTimestamp: istNow()
    });
    return callApi(api, "/auth/token", body);
}

// ---------- setup: one token from API 1, like the portal does ----------

export function setup() {
    if (!__ENV.CLIENT_ID || !__ENV.CLIENT_SECRET) {
        throw new Error("Pass -e CLIENT_ID=... -e CLIENT_SECRET=...");
    }
    console.log(`APIs: ${CHOSEN.join(", ")}. Real serials: ${GATEWAYS.realCount} gateway, ${INVERTERS.realCount} inverter`);

    const res = requestToken("setup");
    if (res.status !== 200) {
        throw new Error(`API 1 failed: HTTP ${res.status} ${res.body}`);
    }
    const token = res.json("data.accessToken");

    // Days without data are a lighter case, so say it
    if (CHOSEN.includes("daily")) {
        const first = callApi("setup", "/generation/daily", DAILY_BODY, token).json("data.inverters.0.dailyGeneration.0.energyKwh");
        if (first === null || first === undefined) {
            console.warn(`API 3 has no energy for the first inverter on ${DAILY_DATE}. Is npm run k6:seed done?`);
        }
    }
    return { token };
}

// ---------- one function for each API (scenario "exec") ----------

export function token() {
    checkAnswer("token", requestToken("token"));
}

export function verify(data) {
    checkAnswer("verify", callApi("verify", "/devices/verify", VERIFY_BODY, data.token));
}

export function daily(data) {
    checkAnswer("daily", callApi("daily", "/generation/daily", DAILY_BODY, data.token));

    if (TEST_TYPE === "smoke") {
        checkAnswer("daily", callApi("daily_60_days", "/generation/daily", DAILY_60_BODY, data.token));
    }
}

// One-time backfill: each request asks the 60 days of the next inverter
export function backfill(data) {
    const serial = DAILY_SERIALS[exec.scenario.iterationInTest % DAILY_SERIALS.length];
    const body = dailyBody([serial], FIRST_DAY, DAILY_DATE);
    checkAnswer("backfill", callApi("backfill", "/generation/daily", body, data.token));
}
