// API 2: POST /pmsgmby/v1/devices/verify (spec section 6)
// Uses the sample data in server/seeds/mnre_api2_test_data.sql

const request = require("supertest");
const {
    pool, buildApp, newRequestId, makeToken,
    createTestClient, deleteTestClient, istNow,
    loadApi2Seed, expectEnvelope
} = require("./helpers");

const app = buildApp();
const URL = "/pmsgmby/v1/devices/verify";
const IST_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/;
const token = makeToken();

beforeAll(async () => {
    await loadApi2Seed();
});

afterAll(async () => {
    await pool.end();
});

function verify(body, { auth = `Bearer ${token}`, requestId = newRequestId() } = {}) {
    const req = request(app).post(URL).set("X-Request-ID", requestId);
    if (auth) {
        req.set("Authorization", auth);
    }
    return req.send(body);
}

function statuses(items) {
    return items.map((item) => item.verificationStatus);
}

describe("gateway (logger) verification", () => {
    test("sold logger that has sent data -> VERIFIED, no metadata by default", async () => {
        const res = await verify({ gatewaySerialNumbers: ["SSGS01K2600010"] });

        expect(res.status).toBe(200);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-0000");
        expect(res.body.message).toBe("Verification completed");
        expect(res.body.data.inverters).toEqual([]);
        expect(res.body.data.gateways).toEqual([{
            requestedSerialNumber: "SSGS01K2600010",
            serialNumber: "SSGS01K2600010",
            verificationStatus: "VERIFIED",
            metadata: null
        }]);
    });

    test("includeMetadata: true -> metadata follows spec 6.3 and Q&A Q1-Q4", async () => {
        const res = await verify({ gatewaySerialNumbers: ["SSGS01K2600010"], includeMetadata: true });
        const metadata = res.body.data.gateways[0].metadata;

        expect(metadata).toMatchObject({
            gatewaySerialNumber: "SSGS01K2600010",
            gatewayMacId: null,               // Q4: null when there is no MAC
            imei: "863438080073685",          // mandatory for M2M_SIM
            model: "DL01",                    // devices.solution
            connectivityType: "M2M_SIM",
            ratedCapacityKw: null             // null for gateways
        });
        expect(metadata.firstCommunicationAt).toMatch(IST_TIMESTAMP);
        expect(metadata.lastCommunicationAt).toMatch(IST_TIMESTAMP);
    });

    test.each([
        ["in imei_list but not sold", "SSGS01K2600099"],
        ["sold but never sent data", "SAMPLEGW012345"],
        ["unknown serial", "ABC999"]
    ])("%s -> NOT_FOUND", async (_name, serial) => {
        const res = await verify({ gatewaySerialNumbers: [serial], includeMetadata: true });
        expect(res.status).toBe(200);
        expect(res.body.data.gateways[0]).toEqual({
            requestedSerialNumber: serial,
            serialNumber: null,
            verificationStatus: "NOT_FOUND",
            metadata: null
        });
    });
});

describe("inverter verification", () => {
    test("inverter on a logger that has sent data -> VERIFIED with metadata", async () => {
        const res = await verify({ inverterSerialNumbers: ["SAMPLEINV073685"], includeMetadata: true });
        const item = res.body.data.inverters[0];

        expect(item.verificationStatus).toBe("VERIFIED");
        expect(item.metadata).toMatchObject({
            gatewaySerialNumber: "SSGS01K2600010",
            model: "SAMPLE INV VD5",
            firmwareVersion: null,            // Q2: never the logger's firmware
            connectivityType: "M2M_SIM",
            plantName: "SAMPLE PLANT 073685"
        });
        expect(typeof item.metadata.ratedCapacityKw).toBe("number");
    });

    test("inverter whose logger never sent data -> NOT_FOUND", async () => {
        const res = await verify({ inverterSerialNumbers: ["SAMPLEINV012345"] });
        expect(res.body.data.inverters[0].verificationStatus).toBe("NOT_FOUND");
    });
});

describe("serial normalisation (spec 6.2)", () => {
    test("lowercase, dash and space are cleaned before matching", async () => {
        const res = await verify({ gatewaySerialNumbers: ["ssgs-01k2 600010"] });
        expect(res.body.data.gateways[0]).toMatchObject({
            requestedSerialNumber: "ssgs-01k2 600010",
            serialNumber: "SSGS01K2600010",
            verificationStatus: "VERIFIED"
        });
    });

    test.each([
        ["only symbols", "---"],
        ["51 characters after cleaning", "A".repeat(51)]
    ])("%s -> INVALID_FORMAT", async (_name, serial) => {
        const res = await verify({ gatewaySerialNumbers: [serial] });
        expect(res.status).toBe(200);
        expect(res.body.data.gateways[0].verificationStatus).toBe("INVALID_FORMAT");
    });

    test("results keep the submitted order", async () => {
        const res = await verify({ gatewaySerialNumbers: ["ABC999", "SSGS01K2600010", "---"] });
        expect(statuses(res.body.data.gateways)).toEqual(["NOT_FOUND", "VERIFIED", "INVALID_FORMAT"]);
    });
});

describe("authentication", () => {
    test("a token from API 1 works on API 2", async () => {
        const client = await createTestClient();
        try {
            const tokenRes = await request(app).post("/pmsgmby/v1/auth/token")
                .set("X-Request-ID", newRequestId())
                .send({ clientId: client.clientId, clientSecret: client.secret, requestTimestamp: istNow() });
            const res = await verify(
                { gatewaySerialNumbers: ["SSGS01K2600010"] },
                { auth: `Bearer ${tokenRes.body.data.accessToken}` }
            );
            expect(res.status).toBe(200);
        } finally {
            await deleteTestClient(client.clientId);
        }
    });

    test.each([
        ["no Authorization header", null, 401, "PMSG-1102"],
        ["only the word Bearer", "Bearer", 401, "PMSG-1102"],
        ["garbage token", "Bearer abc.def.ghi", 401, "PMSG-1105"],
        ["wrong signing secret", `Bearer ${makeToken({ secret: "not-the-real-secret" })}`, 401, "PMSG-1105"],
        ["wrong audience", `Bearer ${makeToken({ audience: "other" })}`, 401, "PMSG-1105"],
        ["expired token", `Bearer ${makeToken({ expiresIn: -60 })}`, 401, "PMSG-1103"]
    ])("%s -> %i %s", async (_name, auth, status, code) => {
        const res = await verify({ gatewaySerialNumbers: ["SSGS01K2600010"] }, { auth });
        expect(res.status).toBe(status);
        expectEnvelope(res.body);
        expect(res.body.code).toBe(code);
    });
});

describe("request body", () => {
    test.each([
        ["empty object", {}, "PMSG-1202"],
        ["both lists empty", { gatewaySerialNumbers: [], inverterSerialNumbers: [] }, "PMSG-1202"],
        ["list is a string", { gatewaySerialNumbers: "SSGS01K2600010" }, "PMSG-1208"],
        ["list has a number", { gatewaySerialNumbers: [123] }, "PMSG-1208"],
        ["body is an array", ["SSGS01K2600010"], "PMSG-1208"],
        ["5001 serials", { gatewaySerialNumbers: Array.from({ length: 5001 }, (_, i) => `S${i}`) }, "PMSG-1206"]
    ])("%s -> 400 %s", async (_name, body, code) => {
        const res = await verify(body);
        expect(res.status).toBe(400);
        expectEnvelope(res.body);
        expect(res.body.code).toBe(code);
    });

    test("5000 serials is allowed", async () => {
        const serials = Array.from({ length: 5000 }, (_, i) => `S${i}`);
        const res = await verify({ gatewaySerialNumbers: serials });
        expect(res.status).toBe(200);
        expect(res.body.data.gateways).toHaveLength(5000);
    });

    test("Content-Type text/plain -> 415 PMSG-1403", async () => {
        const res = await request(app).post(URL)
            .set("X-Request-ID", newRequestId())
            .set("Authorization", `Bearer ${token}`)
            .set("Content-Type", "text/plain")
            .send("hello");
        expect(res.status).toBe(415);
        expect(res.body.code).toBe("PMSG-1403");
    });

    test("broken JSON -> 400 PMSG-1207", async () => {
        const res = await request(app).post(URL)
            .set("X-Request-ID", newRequestId())
            .set("Authorization", `Bearer ${token}`)
            .set("Content-Type", "application/json")
            .send('{"gatewaySerialNumbers":');
        expect(res.status).toBe(400);
        expect(res.body.code).toBe("PMSG-1207");
    });
});

describe("headers and routes", () => {
    test("same X-Request-ID twice -> 200 both times (portal may retry, spec 9.3)", async () => {
        const requestId = newRequestId();
        const first = await verify({ gatewaySerialNumbers: ["SSGS01K2600010"] }, { requestId });
        const second = await verify({ gatewaySerialNumbers: ["SSGS01K2600010"] }, { requestId });
        expect(first.status).toBe(200);
        expect(second.status).toBe(200);
        expect(second.body.data).toEqual(first.body.data);
    });

    test("no X-Request-ID -> 400 PMSG-1210", async () => {
        const res = await request(app).post(URL)
            .set("Authorization", `Bearer ${token}`)
            .send({ gatewaySerialNumbers: ["SSGS01K2600010"] });
        expect(res.status).toBe(400);
        expect(res.body.code).toBe("PMSG-1210");
    });

    test("GET -> 405 PMSG-1402", async () => {
        const res = await request(app).get(URL).set("X-Request-ID", newRequestId());
        expect(res.status).toBe(405);
        expect(res.body.code).toBe("PMSG-1402");
    });

    test.todo("X-Request-ID is echoed in the response header (spec 4.2, self-check 7)");
});
