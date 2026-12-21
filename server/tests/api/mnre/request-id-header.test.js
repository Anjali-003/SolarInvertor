// X-Request-ID response header (spec 4.2): every MNRE answer, success or
// error, sends back the same X-Request-ID it received.

const request = require("supertest");
const { pool, buildApp, newRequestId, makeToken } = require("./helpers");

const app = buildApp();

afterAll(async () => {
    await pool.end();
});

test("API 2 success -> header echoed", async () => {
    const requestId = newRequestId();

    const res = await request(app).post("/pmsgmby/v1/devices/verify")
        .set("X-Request-ID", requestId)
        .set("Authorization", `Bearer ${makeToken()}`)
        .send({ gatewaySerialNumbers: ["SSGS01K2600010"] });

    expect(res.status).toBe(200);
    expect(res.headers["x-request-id"]).toBe(requestId);
});

test.each([
    ["401 no token", (id) => request(app).post("/pmsgmby/v1/devices/verify").set("X-Request-ID", id).send({})],
    ["400 bad body", (id) => request(app).post("/pmsgmby/v1/devices/verify").set("X-Request-ID", id)
        .set("Authorization", `Bearer ${makeToken()}`).send({})],
    ["405 wrong method", (id) => request(app).get("/pmsgmby/v1/devices/verify").set("X-Request-ID", id)],
    ["404 unknown path", (id) => request(app).post("/pmsgmby/v1/abc").set("X-Request-ID", id)]
])("error (%s) -> header echoed", async (name, send) => {
    const requestId = newRequestId();

    const res = await send(requestId);

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.headers["x-request-id"]).toBe(requestId);
    expect(res.body.requestId).toBe(requestId);
});

test("X-Request-ID missing -> 400 PMSG-1210, no header", async () => {
    const res = await request(app).post("/pmsgmby/v1/devices/verify").send({});

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("PMSG-1210");
    expect(res.headers["x-request-id"]).toBeUndefined();
});

test("X-Request-ID not a UUID -> 400 PMSG-1210, the bad value is not echoed", async () => {
    const res = await request(app).post("/pmsgmby/v1/devices/verify")
        .set("X-Request-ID", "not-a-uuid")
        .send({});

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("PMSG-1210");
    expect(res.headers["x-request-id"]).toBeUndefined();
    expect(res.body.requestId).toBeNull();
});
