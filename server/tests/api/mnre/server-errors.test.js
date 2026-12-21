// Server-side errors get the right PMSG code (spec 8.2):
//   database did not answer in time -> 504 PMSG-1904
//   database down / unreachable     -> 502 PMSG-1902
//   anything else                   -> 500 PMSG-1901
// The database failures are simulated by mocking pool.query / pool.execute.

const request = require("supertest");
const serverErrorCode = require("../../../src/mnre/utils/serverError");
const {
    pool, buildApp, istNow, newRequestId, makeToken, expectEnvelope
} = require("./helpers");

const app = buildApp();

afterEach(() => {
    jest.restoreAllMocks();
});

afterAll(async () => {
    await pool.end();
});

// An error like mysql2 throws, with the given code
function dbError(code) {
    const err = new Error("simulated database error");
    err.code = code;
    return err;
}

function callVerify() {
    return request(app).post("/pmsgmby/v1/devices/verify")
        .set("X-Request-ID", newRequestId())
        .set("Authorization", `Bearer ${makeToken()}`)
        .send({ gatewaySerialNumbers: ["SSGS01K2600010"] });
}

function callToken() {
    return request(app).post("/pmsgmby/v1/auth/token")
        .set("X-Request-ID", newRequestId())
        .send({ clientId: "jest_any", clientSecret: "any", requestTimestamp: istNow() });
}

describe("serverErrorCode: error -> PMSG code", () => {
    test.each([
        ["ER_QUERY_TIMEOUT", "PMSG-1904"],
        ["PROTOCOL_SEQUENCE_TIMEOUT", "PMSG-1904"],
        ["ETIMEDOUT", "PMSG-1904"],
        ["ECONNREFUSED", "PMSG-1902"],
        ["PROTOCOL_CONNECTION_LOST", "PMSG-1902"],
        ["ER_CON_COUNT_ERROR", "PMSG-1902"],
        ["ER_ACCESS_DENIED_ERROR", "PMSG-1902"],
        ["ER_PARSE_ERROR", "PMSG-1901"],
        [undefined, "PMSG-1901"]
    ])("%s -> %s", (code, expected) => {
        expect(serverErrorCode(dbError(code))).toBe(expected);
    });

    test("not even an Error object -> PMSG-1901", () => {
        expect(serverErrorCode(undefined)).toBe("PMSG-1901");
    });
});

test("real MySQL: MAX_EXECUTION_TIME stops a slow query with ER_QUERY_TIMEOUT -> PMSG-1904", async () => {
    // A cross join that takes far longer than 200 ms
    const slowQuery =
        "SELECT /*+ MAX_EXECUTION_TIME(200) */ COUNT(*) " +
        "FROM information_schema.columns a, information_schema.columns b, information_schema.columns c";

    const err = await pool.query(slowQuery).catch((e) => e);

    expect(err.code).toBe("ER_QUERY_TIMEOUT");
    expect(serverErrorCode(err)).toBe("PMSG-1904");
});

describe("API 2 (verify)", () => {
    test("database down -> 502 PMSG-1902", async () => {
        jest.spyOn(pool, "query").mockRejectedValue(dbError("ECONNREFUSED"));

        const res = await callVerify();

        expect(res.status).toBe(502);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1902");
    });

    test("query stopped by MAX_EXECUTION_TIME -> 504 PMSG-1904", async () => {
        jest.spyOn(pool, "query").mockRejectedValue(dbError("ER_QUERY_TIMEOUT"));

        const res = await callVerify();

        expect(res.status).toBe(504);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1904");
    });

    test("any other error -> 500 PMSG-1901", async () => {
        jest.spyOn(pool, "query").mockRejectedValue(dbError("ER_PARSE_ERROR"));

        const res = await callVerify();

        expect(res.status).toBe(500);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1901");
    });

    test("error message never leaks internal details", async () => {
        jest.spyOn(pool, "query").mockRejectedValue(dbError("ECONNREFUSED"));

        const res = await callVerify();

        expect(JSON.stringify(res.body)).not.toContain("simulated database error");
        expect(JSON.stringify(res.body)).not.toContain("ECONNREFUSED");
    });
});

describe("API 1 (token)", () => {
    test("database down -> 502 PMSG-1902", async () => {
        jest.spyOn(pool, "execute").mockRejectedValue(dbError("ECONNREFUSED"));

        const res = await callToken();

        expect(res.status).toBe(502);
        expectEnvelope(res.body);
        expect(res.body.code).toBe("PMSG-1902");
    });

    test("query stopped by MAX_EXECUTION_TIME -> 504 PMSG-1904", async () => {
        jest.spyOn(pool, "execute").mockRejectedValue(dbError("ER_QUERY_TIMEOUT"));

        const res = await callToken();

        expect(res.status).toBe(504);
        expect(res.body.code).toBe("PMSG-1904");
    });
});
