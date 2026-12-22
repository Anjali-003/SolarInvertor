// Request log (spec 9.4): every MNRE call is written to a file with
// X-Request-ID, timestamp, endpoint, HTTP status and PMSG code, and kept 90 days.
// Each test run uses its own temp folder.

const fs = require("fs");
const os = require("os");
const path = require("path");

const LOG_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mnre-log-test-"));
process.env.MNRE_LOG_DIR = LOG_DIR; // before helpers.js / routes load

const request = require("supertest");
const { KEEP_DAYS, fileTransport, logger } = require("../../../src/mnre/utils/requestLog");
const { pool, buildApp, newRequestId, makeToken, createTestClient, deleteTestClient, istNow } = require("./helpers");

const app = buildApp();

afterAll(async () => {
    await pool.end();
    logger.close(); // let go of the open log file before deleting the folder
    await wait(200);
    fs.rmSync(LOG_DIR, { recursive: true, force: true });
});

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// All log lines of all files in the folder, as objects
function readAllLogLines() {
    return fs.readdirSync(LOG_DIR)
        .filter((name) => name.endsWith(".log"))
        .flatMap((name) => fs.readFileSync(path.join(LOG_DIR, name), "utf8").trim().split("\n"))
        .filter(Boolean)
        .map((line) => JSON.parse(line));
}

// The log is written after the answer is sent, so wait a little for the line
async function findLogLine(requestId) {
    for (let i = 0; i < 20; i++) {
        const line = readAllLogLines().find((entry) => entry.requestId === requestId);
        if (line) return line;
        await wait(50);
    }
    return undefined;
}

describe("what is logged", () => {
    test("successful API 2 call -> one line with all spec 9.4 fields", async () => {
        const requestId = newRequestId();

        await request(app).post("/pmsgmby/v1/devices/verify")
            .set("X-Request-ID", requestId)
            .set("Authorization", `Bearer ${makeToken()}`)
            .send({ gatewaySerialNumbers: ["SSGS01K2600010"] });

        const line = await findLogLine(requestId);
        expect(line).toBeDefined();
        expect(line.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/);
        expect(line.method).toBe("POST");
        expect(line.endpoint).toBe("/pmsgmby/v1/devices/verify");
        expect(line.httpStatus).toBe(200);
        expect(line.code).toBe("PMSG-0000");
        expect(typeof line.durationMs).toBe("number");
    });

    test("error call is logged too (401 PMSG-1102)", async () => {
        const requestId = newRequestId();

        await request(app).post("/pmsgmby/v1/devices/verify")
            .set("X-Request-ID", requestId)
            .send({});

        const line = await findLogLine(requestId);
        expect(line.httpStatus).toBe(401);
        expect(line.code).toBe("PMSG-1102");
    });

    test("call without X-Request-ID is logged with requestId null", async () => {
        const before = readAllLogLines().length;

        await request(app).post("/pmsgmby/v1/devices/verify").send({});
        await wait(200);

        const newLines = readAllLogLines().slice(before);
        expect(newLines.some((entry) => entry.requestId === null && entry.code === "PMSG-1210")).toBe(true);
    });

    test("secret, token and body never reach the log (spec 3.4)", async () => {
        const client = await createTestClient();
        const requestId = newRequestId();
        const token = makeToken();

        try {
            await request(app).post("/pmsgmby/v1/auth/token")
                .set("X-Request-ID", requestId)
                .send({ clientId: client.clientId, clientSecret: client.secret, requestTimestamp: istNow() });
            await request(app).post("/pmsgmby/v1/devices/verify")
                .set("X-Request-ID", newRequestId())
                .set("Authorization", `Bearer ${token}`)
                .send({ gatewaySerialNumbers: ["SSGS01K2600010"], includeMetadata: true });
            await findLogLine(requestId);
            await wait(200);
        } finally {
            await deleteTestClient(client.clientId);
        }

        const allText = fs.readdirSync(LOG_DIR)
            .map((name) => fs.readFileSync(path.join(LOG_DIR, name), "utf8"))
            .join("");
        expect(allText).not.toContain(client.secret);
        expect(allText).not.toContain(token);
        expect(allText).not.toContain("SSGS01K2600010");
        expect(allText).not.toContain("accessToken");
    });
});

describe("files and the 90-day limit (winston-daily-rotate-file)", () => {
    // Rotation and deleting old files are done by the library;
    // here we only check that it is set up the way spec 9.4 needs.

    test("one file per day, named mnre-YYYY-MM-DD.log, in MNRE_LOG_DIR", () => {
        expect(fileTransport.dirname).toBe(LOG_DIR);
        expect(fileTransport.filename).toBe("mnre-%DATE%.log");
        expect(fileTransport.options.datePattern).toBe("YYYY-MM-DD");
    });

    test("keeps 90 days", () => {
        expect(KEEP_DAYS).toBe(90);
        expect(fileTransport.options.maxFiles).toBe("90d");
    });

    test("after a call, today's file exists", async () => {
        const requestId = newRequestId();

        await request(app).post("/pmsgmby/v1/devices/verify")
            .set("X-Request-ID", requestId)
            .send({});
        await findLogLine(requestId);

        const d = new Date();
        const pad = (n) => String(n).padStart(2, "0");
        const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        expect(fs.existsSync(path.join(LOG_DIR, `mnre-${today}.log`))).toBe(true);
    });
});
