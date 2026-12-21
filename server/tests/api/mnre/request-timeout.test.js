// Timeout guard (spec 9.2): the portal gives up after 30 s, so we answer
// 504 PMSG-1904 at 25 s if the request is still running.
// Here the limit is set to a few hundred ms so the tests are quick.
// Set before helpers.js loads, because the limit is read when routes load.
process.env.MNRE_REQUEST_TIMEOUT_MS = "300";

const express = require("express");
const request = require("supertest");
const requestTimeout = require("../../../src/mnre/middleware/requestTimeout");
const { sendSuccess } = require("../../../src/mnre/utils/envelope");
const { pool, buildApp, newRequestId, makeToken, expectEnvelope } = require("./helpers");

afterEach(() => {
    jest.restoreAllMocks();
});

afterAll(async () => {
    await pool.end();
});

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// A tiny app with a 100 ms guard and routes of different speed
function buildTestApp() {
    const app = express();
    app.use(requestTimeout(100));

    app.get("/fast", (req, res) => sendSuccess(res, { ok: true }));

    app.get("/never", () => {
        // never answers
    });

    app.get("/late", async (req, res) => {
        await wait(200);
        sendSuccess(res, { ok: true }); // after the 504 has gone
    });

    return app;
}

describe("guard on its own", () => {
    test("request still running at the limit -> 504 PMSG-1904 envelope", async () => {
        const startedAt = Date.now();

        const res = await request(buildTestApp()).get("/never");

        expect(res.status).toBe(504);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1904");
        expect(Date.now() - startedAt).toBeLessThan(1000);
    });

    test("fast request is not touched", async () => {
        const res = await request(buildTestApp()).get("/fast");

        expect(res.status).toBe(200);
        expect(res.body.code).toBe("PMSG-0000");
    });

    test("controller answering after the 504 does not crash, the late answer is dropped", async () => {
        const errorLog = jest.spyOn(console, "error").mockImplementation(() => {});

        const res = await request(buildTestApp()).get("/late");
        await wait(200); // let the late sendSuccess run

        expect(res.status).toBe(504);
        expect(errorLog).toHaveBeenCalledWith(
            "[MNRE] late response skipped, request already answered"
        );
    });
});

describe("guard on the real MNRE routes", () => {
    test("API 2 stuck on the database -> 504 PMSG-1904 with the request ID", async () => {
        // The query never answers
        jest.spyOn(pool, "query").mockReturnValue(new Promise(() => {}));
        const requestId = newRequestId();

        const res = await request(buildApp()).post("/pmsgmby/v1/devices/verify")
            .set("X-Request-ID", requestId)
            .set("Authorization", `Bearer ${makeToken()}`)
            .send({ gatewaySerialNumbers: ["SSGS01K2600010"] });

        expect(res.status).toBe(504);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1904");
        expect(res.body.requestId).toBe(requestId);
    });
});
