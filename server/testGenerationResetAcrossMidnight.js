require("dotenv").config();

const { randomUUID } = require("crypto");

const pool = require("./src/config/database");

const {
    processGenerationReading
} = require("./src/services/generationService");


// =====================================================
// TEMPORARY TEST INVERTER
// =====================================================

const invSerial =
    "TESTRESET" +
    randomUUID()
        .replace(/-/g, "")
        .toUpperCase();


async function runTest() {

    let inverterCreated = false;

    try {

        console.log("Test inverter:", invSerial);


        // =============================================
        // CREATE TEMPORARY INVERTER
        // =============================================

        await pool.execute(
            `
            INSERT INTO inverters
            (
                inv_serial,
                rated_capacity_kw
            )
            VALUES (?, ?)
            `,
            [invSerial, 2]
        );

        inverterCreated = true;


        // =============================================
        // SIMULATE RESET ACROSS MIDNIGHT
        // =============================================

        const readings = [

            {
                timestamp: "2026-01-01T23:56:00+05:30",
                lkwh: 100
            },

            {
                timestamp: "2026-01-01T23:57:00+05:30",
                lkwh: 102
            },

            {
                timestamp: "2026-01-01T23:58:00+05:30",
                lkwh: 1
            },

            {
                timestamp: "2026-01-01T23:59:00+05:30",
                lkwh: 1.2
            },

            {
                timestamp: "2026-01-02T00:01:00+05:30",
                lkwh: 1.5
            }

        ];


        // =============================================
        // PROCESS EACH READING
        // =============================================

        for (const reading of readings) {

            const result =
                await processGenerationReading(
                    invSerial,
                    reading.lkwh,
                    new Date(reading.timestamp)
                );


            const [stateRows] = await pool.execute(
                `
                SELECT
                    current_lkwh,
                    today_generated_kwh,
                    month_generated_kwh,
                    year_generated_kwh,
                    continuous_generation_kwh,
                    reset_candidate_count
                FROM generation_state
                WHERE inv_serial = ?
                `,
                [invSerial]
            );


            const state = stateRows[0];

            console.log({

                timestamp: reading.timestamp,

                lkwh: reading.lkwh,

                status: result.status,

                acceptedLkwh:
                    Number(state.current_lkwh),

                daily:
                    Number(state.today_generated_kwh),

                monthly:
                    Number(state.month_generated_kwh),

                yearly:
                    Number(state.year_generated_kwh),

                continuous:
                    Number(state.continuous_generation_kwh),

                resetCandidateCount:
                    state.reset_candidate_count

            });

        }


        // =============================================
        // CHECK DAILY ENERGY ALLOCATION
        // =============================================

        const [dailyRows] = await pool.execute(
            `
            SELECT

                DATE_FORMAT(
                    record_date,
                    '%Y-%m-%d'
                ) AS record_date,

                start_lkwh,

                end_lkwh,

                generated_kwh

            FROM daily_energy

            WHERE inv_serial = ?

            ORDER BY record_date
            `,
            [invSerial]
        );


        console.log("\nDaily energy records:");

        console.table(dailyRows);


        // =============================================
        // VERIFY EXPECTED RESULTS
        // =============================================

        const expected = {

            "2026-01-01": 2.2,

            "2026-01-02": 0.3

        };


        let allPassed = true;


        for (const [date, expectedEnergy] of
            Object.entries(expected)) {

            const row = dailyRows.find(
                item => item.record_date === date
            );

            const actualEnergy = row
                ? Number(row.generated_kwh)
                : null;


            const passed =
                actualEnergy !== null &&
                Math.abs(
                    actualEnergy - expectedEnergy
                ) < 0.0001;


            if (!passed) {
                allPassed = false;
            }


            console.log({

                date,

                expected: expectedEnergy,

                actual: actualEnergy,

                test: passed ? "PASSED" : "FAILED"

            });

        }


        console.log(

            allPassed

                ? "\nRESET ACROSS MIDNIGHT TEST PASSED"

                : "\nRESET ACROSS MIDNIGHT TEST FAILED"

        );

        if (!allPassed) {
            process.exitCode = 1;
        }


    } catch (error) {

        console.error("TEST ERROR:", error);

        process.exitCode = 1;

    } finally {

        // =============================================
        // REMOVE ONLY TEMPORARY TEST DATA
        // =============================================

        try {

            if (inverterCreated) {

                await pool.execute(
                    `
                    DELETE FROM daily_energy
                    WHERE inv_serial = ?
                    `,
                    [invSerial]
                );

                await pool.execute(
                    `
                    DELETE FROM generation_state
                    WHERE inv_serial = ?
                    `,
                    [invSerial]
                );

                await pool.execute(
                    `
                    DELETE FROM inverters
                    WHERE inv_serial = ?
                    `,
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

runTest();