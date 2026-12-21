// Rate limit middleware on its own (spec 9.1). No database, no MNRE routes.
// Time is controlled by mocking Date.now, so no test waits 60 seconds.

const express = require("express");
const request = require("supertest");
const rateLimit = require("../../../src/mnre/middleware/rateLimit");

const START = 1_800_000_000_000; // a fixed moment, in ms
let now = START;

beforeEach(() => {
    now = START;
    jest.spyOn(Date, "now").mockImplementation(() => now);
});

afterEach(() => {
    jest.restoreAllMocks();
});

function moveClock(seconds) {
    now += seconds * 1000;
}

// A tiny app: limit of 3 per minute, then "ok"
function buildApp() {
    const app = express();
    app.set("trust proxy", true); // lets a test pick the client IP with X-Forwarded-For
    app.get("/x", rateLimit(3), (req, res) => res.json({ ok: true }));
    return app;
}

function hit(app, ip = "1.1.1.1") {
    return request(app).get("/x").set("X-Forwarded-For", ip);
}

test("up to the limit every request passes", async () => {
    const app = buildApp();
    for (let i = 0; i < 3; i++) {
        const res = await hit(app);
        expect(res.status).toBe(200);
    }
});

test("one over the limit -> 429 PMSG-1501 with Retry-After", async () => {
    const app = buildApp();
    for (let i = 0; i < 3; i++) await hit(app);

    const res = await hit(app);

    expect(res.status).toBe(429);
    expect(res.body.code).toBe("PMSG-1501");
    expect(res.headers["retry-after"]).toBe("60");
});

test("Retry-After counts down to when the oldest request leaves the window", async () => {
    const app = buildApp();
    for (let i = 0; i < 3; i++) await hit(app);

    moveClock(20);
    const res = await hit(app);

    expect(res.status).toBe(429);
    expect(res.headers["retry-after"]).toBe("40");
});

test("after waiting Retry-After seconds the request passes again", async () => {
    const app = buildApp();
    for (let i = 0; i < 3; i++) await hit(app);

    const blocked = await hit(app);
    moveClock(Number(blocked.headers["retry-after"]));
    const res = await hit(app);

    expect(res.status).toBe(200);
});

test("blocked requests do not use up the limit", async () => {
    const app = buildApp();
    for (let i = 0; i < 3; i++) await hit(app);
    for (let i = 0; i < 5; i++) await hit(app); // all blocked

    moveClock(60);
    const res = await hit(app);

    expect(res.status).toBe(200);
});

test("sliding window: requests spread over a minute still count together", async () => {
    const app = buildApp();
    await hit(app);
    moveClock(30);
    await hit(app);
    await hit(app);
    moveClock(29); // 59 s after the first request

    expect((await hit(app)).status).toBe(429);

    moveClock(1); // first request is now 60 s old and leaves the window
    expect((await hit(app)).status).toBe(200);
});

test("each client IP has its own limit", async () => {
    const app = buildApp();
    for (let i = 0; i < 3; i++) await hit(app, "1.1.1.1");

    expect((await hit(app, "1.1.1.1")).status).toBe(429);
    expect((await hit(app, "2.2.2.2")).status).toBe(200);
});
