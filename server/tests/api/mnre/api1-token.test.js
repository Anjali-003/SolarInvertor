// API 1: POST /pmsgmby/v1/auth/token (spec section 5)

const request = require("supertest");
const bcrypt = require("bcryptjs");
const {
    pool, buildApp, istNow, newRequestId,
    createTestClient, deleteTestClient, expectEnvelope
} = require("./helpers");

const app = buildApp();
const URL = "/pmsgmby/v1/auth/token";
let client;

beforeAll(async () => {
    client = await createTestClient();
});

afterAll(async () => {
    await deleteTestClient(client.clientId);
    await pool.end();
});

function goodBody(changes = {}) {
    return {
        clientId: client.clientId,
        clientSecret: client.secret,
        requestTimestamp: istNow(),
        ...changes
    };
}

function postToken(body, requestId = newRequestId()) {
    return request(app)
        .post(URL)
        .set("X-Request-ID", requestId)
        .send(body);
}

describe("success", () => {
    test("valid credentials give a 24-hour Bearer token", async () => {
        const requestId = newRequestId();
        const res = await postToken(goodBody(), requestId);

        expect(res.status).toBe(200);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-0000");
        expect(res.body.requestId).toBe(requestId);
        expect(res.body.data.tokenType).toBe("Bearer");
        expect(res.body.data.expiresIn).toBe(86400);
        expect(typeof res.body.data.accessToken).toBe("string");
        expect(res.body.data.issuedAt).toMatch(/\+05:30$/);
    });

    test("unknown extra fields are ignored", async () => {
        const res = await postToken(goodBody({ extra: "x" }));
        expect(res.status).toBe(200);
    });

    test("timestamp 4 minutes old is still accepted", async () => {
        const res = await postToken(goodBody({ requestTimestamp: istNow(-4 * 60000) }));
        expect(res.status).toBe(200);
    });

    test("X-Request-ID is echoed in the response header (spec 4.2, self-check 7)", async () => {
        const requestId = newRequestId();
        const res = await postToken(goodBody(), requestId);
        expect(res.headers["x-request-id"]).toBe(requestId);
    });
});

describe("credentials", () => {
    test.each([
        ["wrong secret", { clientSecret: "wrong" }],
        ["unknown clientId", { clientId: "no_such_client" }]
    ])("%s -> 401 PMSG-1101", async (_name, changes) => {
        const res = await postToken(goodBody(changes));
        expect(res.status).toBe(401);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1101");
    });

    test("LOCKED client -> 403 PMSG-1108, but a wrong secret still says 1101", async () => {
        await pool.execute("UPDATE mnre_clients SET status = 'LOCKED' WHERE client_id = ?", [client.clientId]);
        try {
            const locked = await postToken(goodBody());
            expect(locked.status).toBe(403);
            expect(locked.body.code).toBe("PMSG-1108");

            const wrong = await postToken(goodBody({ clientSecret: "wrong" }));
            expect(wrong.body.code).toBe("PMSG-1101");
        } finally {
            await pool.execute("UPDATE mnre_clients SET status = 'ACTIVE' WHERE client_id = ?", [client.clientId]);
        }
    });
});

describe("fields", () => {
    test.each([
        ["empty object", {}, 400, "PMSG-1202"],
        ["empty secret", { clientSecret: "" }, 400, "PMSG-1202"],
        ["clientId is a number", { clientId: 123 }, 400, "PMSG-1208"],
        ["timestamp in wrong format", { requestTimestamp: "08-12-2026 10:00" }, 400, "PMSG-1208"]
    ])("%s -> %i %s", async (_name, changes, status, code) => {
        const body = Object.keys(changes).length === 0 ? {} : goodBody(changes);
        const res = await postToken(body);
        expect(res.status).toBe(status);
        expect(res.body.code).toBe(code);
    });

    test("body is an array -> 400 PMSG-1208", async () => {
        const res = await postToken([goodBody()]);
        expect(res.status).toBe(400);
        expect(res.body.code).toBe("PMSG-1208");
    });
});

describe("replay protection (spec 3.3)", () => {
    test.each([
        ["10 minutes old", -10 * 60000],
        ["10 minutes ahead", 10 * 60000]
    ])("timestamp %s -> 401 PMSG-1104", async (_name, offset) => {
        const res = await postToken(goodBody({ requestTimestamp: istNow(offset) }));
        expect(res.status).toBe(401);
        expect(res.body.code).toBe("PMSG-1104");
    });

    test("same X-Request-ID twice -> 400 PMSG-1209", async () => {
        const requestId = newRequestId();
        await postToken(goodBody(), requestId);
        const res = await postToken(goodBody(), requestId);
        expect(res.status).toBe(400);
        expect(res.body.code).toBe("PMSG-1209");
    });
});

describe("headers, body, routes", () => {
    test("no X-Request-ID -> 400 PMSG-1210", async () => {
        const res = await request(app).post(URL).send(goodBody());
        expect(res.status).toBe(400);
        expect(res.body.code).toBe("PMSG-1210");
    });

    test("X-Request-ID not a UUID -> 400 PMSG-1210", async () => {
        const res = await postToken(goodBody(), "123");
        expect(res.body.code).toBe("PMSG-1210");
    });

    test("Content-Type text/plain -> 415 PMSG-1403", async () => {
        const res = await request(app).post(URL)
            .set("X-Request-ID", newRequestId())
            .set("Content-Type", "text/plain")
            .send("hello");
        expect(res.status).toBe(415);
        expect(res.body.code).toBe("PMSG-1403");
    });

    test("broken JSON -> 400 PMSG-1207", async () => {
        const res = await request(app).post(URL)
            .set("X-Request-ID", newRequestId())
            .set("Content-Type", "application/json")
            .send('{"clientId":');
        expect(res.status).toBe(400);
        expect(res.body.code).toBe("PMSG-1207");
    });

    test("GET -> 405 PMSG-1402", async () => {
        const res = await request(app).get(URL).set("X-Request-ID", newRequestId());
        expect(res.status).toBe(405);
        expect(res.body.code).toBe("PMSG-1402");
    });

    test("unknown path -> 404 PMSG-1401", async () => {
        const res = await request(app).post("/pmsgmby/v1/abc").set("X-Request-ID", newRequestId());
        expect(res.status).toBe(404);
        expect(res.body.code).toBe("PMSG-1401");
    });
});

describe("secret rotation (spec 3.5)", () => {
    test("new and old secret both work for 7 days, then only the new one", async () => {
        const newSecret = "rotated-" + Date.now();
        await pool.execute(
            `UPDATE mnre_clients
             SET old_secret_hash = secret_hash,
                 old_secret_expires_at = DATE_ADD(NOW(), INTERVAL 7 DAY),
                 secret_hash = ?
             WHERE client_id = ?`,
            [await bcrypt.hash(newSecret, 10), client.clientId]
        );

        expect((await postToken(goodBody({ clientSecret: newSecret }))).status).toBe(200);
        expect((await postToken(goodBody())).status).toBe(200);

        await pool.execute(
            "UPDATE mnre_clients SET old_secret_expires_at = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE client_id = ?",
            [client.clientId]
        );
        const oldAfterExpiry = await postToken(goodBody());
        expect(oldAfterExpiry.status).toBe(401);
        expect(oldAfterExpiry.body.code).toBe("PMSG-1101");

        client.secret = newSecret; // later tests use the new one
    });
});

describe("IP whitelist (spec 3.4)", () => {
    afterEach(() => {
        process.env.MNRE_ALLOWED_IPS = "127.0.0.1";
    });

    test("caller IP not in the list -> 403 PMSG-1106, request ID still echoed", async () => {
        process.env.MNRE_ALLOWED_IPS = "43.205.168.112,13.232.73.132,175.100.144.138";
        const requestId = newRequestId();
        const res = await postToken(goodBody(), requestId);
        expect(res.status).toBe(403);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1106");
        expect(res.body.requestId).toBe(requestId);
        expect(res.headers["x-request-id"]).toBe(requestId);
    });
});
