// Rate limits on the real MNRE routes (spec 9.1).
// The spec gives MINIMUMS per minute: token 10, verify 300, daily 1000.
// We allow twice that (20, 600, 2000) as room for network delay, so the portal must
// never get a 429 at or below 20 / 600 / 2000, and must get one above.
// Set before helpers.js loads, because the limits are read when routes load.
process.env.MNRE_TOKEN_RATE_LIMIT_TEST = "20";
process.env.MNRE_VERIFY_RATE_LIMIT_TEST = "600";
process.env.MNRE_DAILY_RATE_LIMIT = "2000";

const request = require("supertest");
const { pool, buildApp, newRequestId, makeToken, expectEnvelope } = require("./helpers");

const TOKEN_LIMIT = 20;
const VERIFY_LIMIT = 600;
const DAILY_LIMIT = 2000;

// The MNRE router (and its limiters) is loaded once for the whole file.
// So before each test the clock moves 61 s ahead: earlier requests leave
// the 1-minute window and every test starts with an empty limit.
const app = buildApp();
let now = Date.now();

beforeEach(() => {
    now += 61_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);
});

afterEach(() => {
    jest.restoreAllMocks();
});

afterAll(async () => {
    await pool.end();
});

function moveClock(seconds) {
    now += seconds * 1000;
}

// API 1 call. An empty body is rejected later (400), but the rate limit counts it first.
function callToken() {
    return request(app).post("/pmsgmby/v1/auth/token")
        .set("X-Request-ID", newRequestId())
        .send({});
}

function callVerify() {
    return request(app).post("/pmsgmby/v1/devices/verify")
        .set("X-Request-ID", newRequestId())
        .set("Authorization", `Bearer ${makeToken()}`)
        .send({ gatewaySerialNumbers: ["X"] });
}

// API 3 call. An empty body is rejected later (400), but the rate limit counts it first.
function callDaily() {
    return request(app).post("/pmsgmby/v1/generation/daily")
        .set("X-Request-ID", newRequestId())
        .set("Authorization", `Bearer ${makeToken()}`)
        .send({});
}

// Sends count requests one by one and returns how many got a 429
async function count429(count, call) {
    let blocked = 0;
    for (let i = 0; i < count; i++) {
        const res = await call();
        if (res.status === 429) blocked++;
    }
    return blocked;
}

describe("API 1 (token): 20 per minute (spec minimum 10, twice for headroom)", () => {
    test("20 requests in a minute: none gets 429", async () => {
        expect(await count429(TOKEN_LIMIT, callToken)).toBe(0);
    });

    test("21st request -> 429 PMSG-1501 with Retry-After", async () => {
        await count429(TOKEN_LIMIT, callToken);

        const res = await callToken();

        expect(res.status).toBe(429);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1501");
        expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
    });

    test("after Retry-After seconds it works again", async () => {
        await count429(TOKEN_LIMIT, callToken);
        const blocked = await callToken();

        moveClock(Number(blocked.headers["retry-after"]));
        const res = await callToken();

        expect(res.status).not.toBe(429);
    });
});

describe("API 2 (verify): 600 per minute (spec minimum 300, twice for headroom)", () => {
    test("600 requests in a minute: none gets 429", async () => {
        expect(await count429(VERIFY_LIMIT, callVerify)).toBe(0);
    }, 120_000);

    test("601st request -> 429 PMSG-1501 with Retry-After", async () => {
        await count429(VERIFY_LIMIT, callVerify);

        const res = await callVerify();

        expect(res.status).toBe(429);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1501");
        expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
    }, 120_000);
});

describe("API 3 (daily): 2000 per minute (spec minimum 1000, twice for headroom)", () => {
    test("2000 requests: none gets 429, the 2001st -> 429 PMSG-1501 with Retry-After", async () => {
        expect(await count429(DAILY_LIMIT, callDaily)).toBe(0);

        const res = await callDaily();

        expect(res.status).toBe(429);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1501");
        expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
    }, 120_000);
});

// Portal keeps exactly to 10 per 60 s by its own clock, but network delay
// makes the 11th one arrive 59.8 s after the 1st by ours. Must not be blocked.
test("API 1: 10 requests, then 10 more 59.8 s later -> none gets 429", async () => {
    let blocked = await count429(10, callToken);
    moveClock(59.8);
    blocked += await count429(10, callToken);

    expect(blocked).toBe(0);
});

describe("limitFor: never below twice the spec minimum", () => {
    const { limitFor } = require("../../../src/mnre/middleware/rateLimit");

    test("no env value -> twice the minimum", () => {
        expect(limitFor("token", undefined)).toBe(20);
        expect(limitFor("verify", undefined)).toBe(600);
        expect(limitFor("daily", undefined)).toBe(2000);
    });

    test("env value lower than that (e.g. old 10) -> raised to 20", () => {
        jest.spyOn(console, "warn").mockImplementation(() => {});
        expect(limitFor("token", "10")).toBe(20);
    });

    test("env value higher -> used as is", () => {
        expect(limitFor("token", "50")).toBe(50);
    });
});

test("each API has its own limit: token limit used up, verify still works", async () => {
    await count429(TOKEN_LIMIT + 1, callToken);

    const res = await callVerify();

    expect(res.status).not.toBe(429);
});
