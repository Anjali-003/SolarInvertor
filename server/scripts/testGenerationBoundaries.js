
const path = require("path");
const assert = require("node:assert/strict");

require("dotenv").config({
    path: path.join(__dirname, "../.env")
});

const pool = require("../src/config/database");

const {
    processGenerationReading
} = require("../src/services/generationService");

const imei = process.argv[2];

let passed = 0;
let failed = 0;


// =====================================================
// RESET TEST DEVICE
// =====================================================

async function clearTestData() {

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            "DELETE FROM daily_energy WHERE imei = ?",
            [imei]
        );

        await connection.execute(
            "DELETE FROM generation_state WHERE imei = ?",
            [imei]
        );

        await connection.commit();

    } catch (error) {

        await connection.rollback();
        throw error;

    } finally {

        connection.release();

    }
}


// =====================================================
// SEND GENERATION READING
// =====================================================

async function sendReading(timestamp, lkwh) {

    const recordedAt = new Date(timestamp);

    const result = await processGenerationReading(
        imei,
        lkwh,
        recordedAt
    );

    console.log({
        timestamp,
        incoming: lkwh,
        ...result
    });

    return result;
}


// =====================================================
// READ GENERATION STATE
// =====================================================

async function getState() {

    const [rows] = await pool.execute(
        `
        SELECT
            current_lkwh,
            last_lkwh,
            today_generated_kwh,
            month_generated_kwh,
            year_generated_kwh,
            continuous_generation_kwh,

            DATE_FORMAT(
                state_date, '%Y-%m-%d'
            ) AS state_date,

            DATE_FORMAT(
                state_month, '%Y-%m-%d'
            ) AS state_month,

            DATE_FORMAT(
                state_year, '%Y-%m-%d'
            ) AS state_year,

            reset_candidate_count,
            reset_candidate_start_lkwh,
            reset_candidate_last_lkwh,
            reset_candidate_at,
            last_reading_at

        FROM generation_state
        WHERE imei = ?
        `,
        [imei]
    );

    return rows[0];
}


// =====================================================
// READ DAILY ENERGY
// =====================================================

async function getDailyEnergy() {

    const [rows] = await pool.execute(
        `
        SELECT
            DATE_FORMAT(
                record_date, '%Y-%m-%d'
            ) AS record_date,

            start_lkwh,
            end_lkwh,
            generated_kwh

        FROM daily_energy
        WHERE imei = ?
        ORDER BY record_date
        `,
        [imei]
    );

    return rows;
}


// =====================================================
// ASSERT NUMERIC DATABASE VALUES
// =====================================================

function checkNumber(actual, expected, label) {

    assert.ok(
        actual !== null && actual !== undefined,
        `${label}: missing value`
    );

    assert.equal(
        Number(actual),
        expected,
        label
    );
}


// =====================================================
// CHECK DAILY ENERGY
// =====================================================

function checkDaily(rows, date, expected) {

    const row = rows.find(
        item => item.record_date === date
    );

    assert.ok(
        row,
        `Missing daily_energy row for ${date}`
    );

    checkNumber(
        row.generated_kwh,
        expected,
        `Daily generation for ${date}`
    );
}


// =====================================================
// TEST RUNNER
// =====================================================

async function runTest(name, callback) {

    console.log("\n==================================");
    console.log(name);
    console.log("==================================");

    try {

        await clearTestData();

        await callback();

        passed++;

        console.log(`PASS: ${name}`);

    } catch (error) {

        failed++;

        console.error(`FAIL: ${name}`);
        console.error(error.message);

    }

    console.log("\nGeneration state:");
    console.table([await getState()].filter(Boolean));

    console.log("\nDaily energy:");
    console.table(await getDailyEnergy());
}


// =====================================================
// NORMAL CALENDAR ROLLOVER
// =====================================================

async function testNormalRollover(
    oldDate,
    newDate,
    sameMonth,
    sameYear
) {

    await sendReading(
        `${oldDate}T23:57:00+05:30`, 100
    );

    await sendReading(
        `${oldDate}T23:59:00+05:30`, 105
    );

    await sendReading(
        `${newDate}T00:01:00+05:30`, 107
    );

    const state = await getState();
    const daily = await getDailyEnergy();

    checkNumber(state.last_lkwh, 107, "LKWH");

    checkNumber(
        state.today_generated_kwh, 2, "Today"
    );

    checkNumber(
        state.month_generated_kwh,
        sameMonth ? 7 : 2,
        "Month"
    );

    checkNumber(
        state.year_generated_kwh,
        sameYear ? 7 : 2,
        "Year"
    );

    checkNumber(
        state.continuous_generation_kwh,
        107,
        "Continuous"
    );

    assert.equal(state.state_date, newDate);

    assert.equal(
        state.state_month,
        `${newDate.slice(0, 7)}-01`
    );

    assert.equal(
        state.state_year,
        `${newDate.slice(0, 4)}-01-01`
    );

    checkDaily(daily, oldDate, 5);
    checkDaily(daily, newDate, 2);

    assert.equal(daily.length, 2);
}


// =====================================================
// GENUINE RESET ACROSS CALENDAR BOUNDARY
// =====================================================

async function testResetRollover(
    oldDate,
    newDate,
    sameMonth,
    sameYear
) {

    await sendReading(
        `${oldDate}T23:55:00+05:30`, 100
    );

    await sendReading(
        `${oldDate}T23:57:00+05:30`, 110
    );

    await sendReading(
        `${oldDate}T23:58:00+05:30`, 0
    );

    await sendReading(
        `${oldDate}T23:59:00+05:30`, 1
    );

    const pendingState = await getState();

    checkNumber(
        pendingState.last_lkwh,
        110,
        "Preserved baseline"
    );

    checkNumber(
        pendingState.reset_candidate_count,
        2,
        "Pending candidate count"
    );

    await sendReading(
        `${newDate}T00:00:00+05:30`, 2
    );

    await sendReading(
        `${newDate}T00:01:00+05:30`, 3
    );

    const state = await getState();
    const daily = await getDailyEnergy();

    checkNumber(state.last_lkwh, 3, "LKWH");

    checkNumber(
        state.continuous_generation_kwh,
        113,
        "Continuous"
    );

    checkNumber(
        state.reset_candidate_count,
        0,
        "Cleared candidate count"
    );

    assert.equal(
        state.reset_candidate_start_lkwh,
        null
    );

    assert.equal(
        state.reset_candidate_last_lkwh,
        null
    );

    assert.equal(state.reset_candidate_at, null);
    assert.equal(state.state_date, newDate);

    assert.equal(
        state.state_month,
        `${newDate.slice(0, 7)}-01`
    );

    assert.equal(
        state.state_year,
        `${newDate.slice(0, 4)}-01-01`
    );

    const total = daily.reduce(
        (sum, row) =>
            sum + Number(row.generated_kwh),
        0
    );

    checkNumber(total, 13, "Total daily generation");

    // Target: generation attributed to reading dates.
    // Collect all attribution failures before reporting.

    const errors = [];

    const checks = [
        () => checkDaily(daily, oldDate, 11),
        () => checkDaily(daily, newDate, 2),

        () => checkNumber(
            state.today_generated_kwh,
            2,
            "Today"
        ),

        () => checkNumber(
            state.month_generated_kwh,
            sameMonth ? 13 : 2,
            "Month"
        ),

        () => checkNumber(
            state.year_generated_kwh,
            sameYear ? 13 : 2,
            "Year"
        )
    ];

    for (const check of checks) {

        try {
            check();
        } catch (error) {
            errors.push(error.message);
        }
    }

    assert.equal(
        errors.length,
        0,
        errors.join("\n")
    );
}


// =====================================================
// FALSE RESET ACROSS MIDNIGHT
// =====================================================

async function testFalseResetRollover() {

    await sendReading(
        "2026-12-10T23:55:00+05:30", 100
    );

    await sendReading(
        "2026-12-10T23:57:00+05:30", 110
    );

    await sendReading(
        "2026-12-10T23:59:00+05:30", 0
    );

    await sendReading(
        "2026-12-11T00:00:00+05:30", 1
    );

    const pending = await getState();

    checkNumber(
        pending.last_lkwh,
        110,
        "Preserved baseline"
    );

    checkNumber(
        pending.reset_candidate_count,
        2,
        "Pending count"
    );

    console.log("State date while reset pending:");
    console.log(pending.state_date);

    await sendReading(
        "2026-12-11T00:01:00+05:30", 110
    );

    await sendReading(
        "2026-12-11T00:02:00+05:30", 112
    );

    const state = await getState();
    const daily = await getDailyEnergy();

    checkNumber(state.last_lkwh, 112, "LKWH");

    checkNumber(
        state.today_generated_kwh, 2, "Today"
    );

    checkNumber(
        state.month_generated_kwh, 12, "Month"
    );

    checkNumber(
        state.year_generated_kwh, 12, "Year"
    );

    checkNumber(
        state.continuous_generation_kwh,
        112,
        "Continuous"
    );

    checkNumber(
        state.reset_candidate_count,
        0,
        "Cleared candidate count"
    );

    checkDaily(daily, "2026-12-10", 10);
    checkDaily(daily, "2026-12-11", 2);
}


// =====================================================
// MAIN
// =====================================================

async function main() {

    if (!imei || !process.argv.includes("--confirm-delete")) {

        throw new Error(
            "Usage: node scripts/testGenerationBoundaries.js " +
            "<TEST_IMEI> --confirm-delete"
        );
    }

    if (process.env.NODE_ENV === "production") {

        throw new Error(
            "Do not run this test in production."
        );
    }

    const localHosts = [
        "localhost",
        "127.0.0.1",
        "::1"
    ];

    if (!localHosts.includes(process.env.DB_HOST)) {

        throw new Error(
            "Only a localhost database is allowed."
        );
    }

    if (
        new Date(
            "2026-12-10T00:00:00+05:30"
        ).getTimezoneOffset() !== -330
    ) {

        throw new Error(
            "Node.js must use IST for these tests."
        );
    }

    const [devices] = await pool.execute(
        "SELECT imei FROM devices WHERE imei = ?",
        [imei]
    );

    assert.equal(
        devices.length,
        1,
        "Test device must exist"
    );

    await runTest(
        "Normal midnight rollover",
        () => testNormalRollover(
            "2026-12-10", "2026-12-11",
            true, true
        )
    );

    await runTest(
        "Normal month-end rollover",
        () => testNormalRollover(
            "2026-11-30", "2026-12-01",
            false, true
        )
    );

    await runTest(
        "Normal year-end rollover",
        () => testNormalRollover(
            "2026-12-31", "2027-01-01",
            false, false
        )
    );

    await runTest(
        "False reset across midnight",
        testFalseResetRollover
    );

    await runTest(
        "Genuine reset across midnight",
        () => testResetRollover(
            "2026-12-10", "2026-12-11",
            true, true
        )
    );

    await runTest(
        "Genuine reset across month-end",
        () => testResetRollover(
            "2026-11-30", "2026-12-01",
            false, true
        )
    );

    await runTest(
        "Genuine reset across year-end",
        () => testResetRollover(
            "2026-12-31", "2027-01-01",
            false, false
        )
    );

    console.log("\n==================================");
    console.log("BOUNDARY TEST SUMMARY");
    console.log("==================================");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Total: ${passed + failed}`);
    console.log("==================================");

    if (failed > 0) {
        process.exitCode = 1;
    }
}

main()
    .catch(error => {

        console.error(error);
        process.exitCode = 1;

    })
    .finally(async () => {

        await pool.end();

    });
