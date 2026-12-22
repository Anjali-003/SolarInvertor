// Change password: PUT /api/admin/password (admin Profile page)
//
// Runs on the LOCAL database with a temporary admin, which is
// removed at the end. Run only this file: npm test -- password

require("dotenv").config({ quiet: true });

if (!["localhost", "127.0.0.1", "::1"].includes(process.env.DB_HOST)) {
    throw new Error("Tests write to the database: DB_HOST in .env must be this computer.");
}

const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const express = require("express");
const request = require("supertest");

const pool = require("../../../src/config/database");
const adminAuthRoutes = require("../../../src/routes/adminAuthRoutes");

// Only the admin routes: no MQTT, no listen
const app = express();
app.use(express.json());
app.use("/api/admin", adminAuthRoutes);

const EMAIL = `jest_${crypto.randomBytes(4).toString("hex")}@example.test`;
const OLD = "old-password-1";
const NEW = "new-password-2";

let token;

function login(password) {
    return request(app).post("/api/admin/login").send({ email: EMAIL, password });
}

function changePassword(currentPassword, newPassword) {
    return request(app)
        .put("/api/admin/password")
        .set("Authorization", `Bearer ${token}`)
        .send({ currentPassword, newPassword });
}

beforeAll(async () => {
    await pool.execute("INSERT INTO admins (name, email, password) VALUES (?, ?, ?)", [
        "Jest",
        EMAIL,
        await bcrypt.hash(OLD, 10),
    ]);
    token = (await login(OLD)).body.token;
});

afterAll(async () => {
    await pool.execute("DELETE FROM admins WHERE email = ?", [EMAIL]);
    await pool.end();
});

describe("refused, the old password stays", () => {
    afterEach(async () => {
        expect((await login(OLD)).status).toBe(200);
    });

    test("without a login", async () => {
        const res = await request(app)
            .put("/api/admin/password")
            .send({ currentPassword: OLD, newPassword: NEW });
        expect(res.status).toBe(401);
    });

    test.each([
        ["wrong current password", "wrong-password", NEW, "The current password is wrong."],
        ["no current password", "", NEW, "Please enter the current password."],
        ["no new password", OLD, undefined, "at least 8 characters"],
        ["7 characters", OLD, "a".repeat(7), "at least 8 characters"],
        ["73 characters", OLD, "a".repeat(73), "too long"],
        ["same as the current one", OLD, OLD, "same as the current one"],
        ["not text", OLD, { a: 1 }, "at least 8 characters"],
    ])("%s", async (name, currentPassword, newPassword, message) => {
        const res = await changePassword(currentPassword, newPassword);
        expect(res.status).toBe(400);
        expect(res.body.error).toContain(message);
    });
});

describe("changed", () => {
    // Each test starts with the old password
    beforeEach(async () => {
        await pool.execute("UPDATE admins SET password = ? WHERE email = ?", [
            await bcrypt.hash(OLD, 10),
            EMAIL,
        ]);
    });

    test("only the new password logs in", async () => {
        const res = await changePassword(OLD, NEW);
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ changed: true });

        expect((await login(OLD)).status).toBe(401);
        expect((await login(NEW)).status).toBe(200);
    });

    test.each([8, 72])("%i characters are accepted", async (length) => {
        const password = "a".repeat(length);
        expect((await changePassword(OLD, password)).status).toBe(200);
        expect((await login(password)).status).toBe(200);
    });

    test("the database holds a hash, not the password", async () => {
        await changePassword(OLD, NEW);
        const [rows] = await pool.execute("SELECT password FROM admins WHERE email = ?", [EMAIL]);
        expect(rows[0].password).toMatch(/^\$2/);
        expect(rows[0].password).not.toContain(NEW);
    });
});
