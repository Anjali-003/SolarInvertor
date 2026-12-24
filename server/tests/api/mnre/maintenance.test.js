// Maintenance switch (spec 8 and 9.2): with MNRE_MAINTENANCE=true every MNRE API
// answers 503 PMSG-1903 and says when to try again.

const request = require("supertest");
const { pool, buildApp, newRequestId, makeToken, expectEnvelope } = require("./helpers");

const app = buildApp();

const APIS = ["/auth/token", "/devices/verify", "/generation/daily"];

// A valid token and an empty body: without maintenance each API answers 400
function call(path, requestId = newRequestId()) {
    return request(app)
        .post("/pmsgmby/v1" + path)
        .set("X-Request-ID", requestId)
        .set("Authorization", "Bearer " + makeToken())
        .send({});
}

afterEach(() => {
    delete process.env.MNRE_MAINTENANCE;
    process.env.MNRE_ALLOWED_IPS = "127.0.0.1";
});

afterAll(() => pool.end());

test.each(APIS)("on: %s answers 503 PMSG-1903 with Retry-After", async (path) => {
    process.env.MNRE_MAINTENANCE = "true";
    const requestId = newRequestId();
    const res = await call(path, requestId);

    expect(res.status).toBe(503);
    expectEnvelope(res.body);
    expect(res.body).toMatchObject({ status: "FAILURE", code: "PMSG-1903", requestId, data: null });
    expect(res.headers["retry-after"]).toBe("900");
    expect(res.headers["x-request-id"]).toBe(requestId);
});

test.each([[undefined], ["false"], [""]])("off (%p): the APIs work as usual", async (value) => {
    if (value !== undefined) {
        process.env.MNRE_MAINTENANCE = value;
    }
    for (const path of APIS) {
        const res = await call(path);
        expect(res.status).toBe(400);
        expect(res.body.code).toBe("PMSG-1202");
        expect(res.headers["retry-after"]).toBeUndefined();
    }
});

test("on: an unknown IP still gets 403, it learns nothing about the maintenance", async () => {
    process.env.MNRE_MAINTENANCE = "true";
    process.env.MNRE_ALLOWED_IPS = "10.0.0.1";
    const res = await call("/auth/token");
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("PMSG-1106");
});
