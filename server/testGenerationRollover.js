require("dotenv").config();

const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

const pool = require("./src/config/database");

const {
    processGenerationReading
} = require("./src/services/generationService");

// =====================================================
// CREATE UNIQUE TEMPORARY TEST INVERTER
// =====================================================

const invSerial =

    "TESTROLLOVER" +

    randomUUID()
        .replace(/-/g, "")
        .toUpperCase();

// =====================================================
// CONTROLLED TEST READINGS
// =====================================================

const readings = [

    {
        timestamp: "2025-12-31T23:58:00+05:30",
        lkwh: 100,
        expected: [0, 0, 0, 100]
    },

    {
        timestamp: "2025-12-31T23:59:00+05:30",
        lkwh: 101,
        expected: [1, 1, 1, 101]
    },

    {
        timestamp: "2026-01-01T00:01:00+05:30",
        lkwh: 102,
        expected: [1, 1, 1, 102]
    },

    {
        timestamp: "2026-01-01T00:02:00+05:30",
        lkwh: 103,
        expected: [2, 2, 2, 103]
    },

    {
        timestamp: "2026-01-03T00:01:00+05:30",
        lkwh: 103,
        expected: [0, 2, 2, 103]
    },

    {
        timestamp: "2026-01-03T00:02:00+05:30",
        lkwh: 104,
        expected: [1, 3, 3, 104]
    }

];

// =====================================================
// RUN TEST
// =====================================================

async function runTest() {

    let created = false;

    try {

        await pool.execute(
            `
            INSERT INTO inverters
                (inv_serial, rated_capacity_kw)
            VALUES (?, ?)
            `,
            [invSerial, 2]
        );

        created = true;

        console.log("Test inverter:", invSerial);

        for (const reading of readings) {

            const result =

                await processGenerationReading(

                    invSerial,

                    reading.lkwh,

                    new Date(reading.timestamp)

                );

            const [rows] = await pool.execute(

                `
                SELECT
                    current_lkwh,
                    today_generated_kwh,
                    month_generated_kwh,
                    year_generated_kwh,
                    continuous_generation_kwh
                FROM generation_state
                WHERE inv_serial = ?
                `,

                [invSerial]

            );

            const state = rows[0];

            const actual = [

                Number(state.today_generated_kwh),

                Number(state.month_generated_kwh),

                Number(state.year_generated_kwh),

                Number(state.continuous_generation_kwh)

            ];

            assert.equal(

                Number(state.current_lkwh),

                reading.lkwh

            );

            assert.deepEqual(

                actual,

                reading.expected,

                `Incorrect generation at ${reading.timestamp}`

            );

            console.log({

                timestamp: reading.timestamp,

                lkwh: reading.lkwh,

                status: result.status,

                daily: actual[0],

                monthly: actual[1],

                yearly: actual[2],

                continuous: actual[3],

                test: "PASSED"

            });

        }

        // =============================================
        // VERIFY DAILY HISTORY
        // =============================================

        const [dailyRows] = await pool.execute(

            `
            SELECT

                DATE_FORMAT(
                    record_date,
                    '%Y-%m-%d'
                ) AS record_date,

                generated_kwh

            FROM daily_energy

            WHERE inv_serial = ?

            ORDER BY record_date

            `,

            [invSerial]

        );

        console.table(dailyRows);

        const actualDaily = dailyRows.map(
            row => [

                row.record_date,

                Number(row.generated_kwh)

            ]
        );

        assert.deepEqual(

            actualDaily,

            [

                ["2025-12-31", 1],

                ["2026-01-01", 2],

                ["2026-01-03", 1]

            ]

        );

        console.log(
            "ALL CALENDAR ROLLOVER TESTS PASSED"
        );

    } catch (error) {

        console.error("TEST FAILED:", error.message);

        process.exitCode = 1;

    } finally {

        // Remove only the temporary inverter created
        // by this script and its generated test records.

        try {

            if (created) {

                await pool.execute(
                    "DELETE FROM daily_energy WHERE inv_serial = ?",
                    [invSerial]
                );

                await pool.execute(
                    "DELETE FROM generation_state WHERE inv_serial = ?",
                    [invSerial]
                );

                await pool.execute(
                    "DELETE FROM inverters WHERE inv_serial = ?",
                    [invSerial]
                );

                console.log(
                    "Temporary test data removed"
                );

            }

        } finally {

            await pool.end();

        }

    }

}

runTest().catch(error => {

    console.error(error.message);

    process.exitCode = 1;

});