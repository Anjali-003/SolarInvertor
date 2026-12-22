require("dotenv").config({
    path: require("path").resolve(
        __dirname,
        "../.env"
    )
});

const assert = require("node:assert/strict");

const pool = require("../src/config/database");

const {
    processGenerationReading
} = require(
    "../src/services/generationService"
);


const TEST_IMEI = process.argv[2];


async function runTest() {

    if (!/^\d{15}$/.test(TEST_IMEI || "")) {

        throw new Error(
            "Provide a registered dummy IMEI"
        );

    }


    // =============================================
    // VERIFY TEST DEVICE
    // =============================================

    const [devices] = await pool.execute(
        `
        SELECT imei

        FROM devices

        WHERE imei = ?
        `,
        [TEST_IMEI]
    );


    assert.equal(
        devices.length,
        1,
        "Test device is not registered"
    );


    // =============================================
    // PREVENT MODIFICATION OF EXISTING STATE
    // =============================================

    const [existingState] = await pool.execute(
        `
        SELECT imei

        FROM generation_state

        WHERE imei = ?
        `,
        [TEST_IMEI]
    );


    assert.equal(
        existingState.length,
        0,
        "Use a fresh dummy device without generation state"
    );


    const [existingDaily] = await pool.execute(
        `
        SELECT id

        FROM daily_energy

        WHERE imei = ?

        LIMIT 1
        `,
        [TEST_IMEI]
    );


    assert.equal(
        existingDaily.length,
        0,
        "Dummy device already has daily energy records"
    );


    // =============================================
    // TEST READINGS
    // =============================================

    const readings = [

        100,

        105,

        0,

        1,

        106,

        110,

        0,

        1,

        2,

        3

    ];


    const startTime = new Date(
        "2026-12-10T08:00:00+05:30"
    ).getTime();


    for (
        let index = 0;
        index < readings.length;
        index++
    ) {

        const recordedAt = new Date(
            startTime + index * 60000
        );


        const result =
            await processGenerationReading(
                TEST_IMEI,
                readings[index],
                recordedAt
            );


        console.log({

            incoming: readings[index],

            status: result.status,

            acceptedLkwh:
                result.acceptedLkwh,

            delta: result.delta

        });

    }


    // =============================================
    // VERIFY FINAL GENERATION STATE
    // =============================================

    const [stateRows] = await pool.execute(
        `
        SELECT *

        FROM generation_state

        WHERE imei = ?
        `,
        [TEST_IMEI]
    );


    const state = stateRows[0];


    assert.equal(
        Number(state.current_lkwh),
        3
    );

    assert.equal(
        Number(state.last_lkwh),
        3
    );

    assert.equal(
        Number(state.today_generated_kwh),
        13
    );

    assert.equal(
        Number(state.month_generated_kwh),
        13
    );

    assert.equal(
        Number(state.year_generated_kwh),
        13
    );

    assert.equal(
        Number(state.continuous_generation_kwh),
        113
    );

    assert.equal(
        Number(state.reset_candidate_count),
        0
    );


    // =============================================
    // VERIFY DAILY ENERGY
    // =============================================

    const [dailyRows] = await pool.execute(
        `
        SELECT *

        FROM daily_energy

        WHERE imei = ?
          AND record_date = ?
        `,
        [
            TEST_IMEI,
            "2026-12-10"
        ]
    );


    assert.equal(dailyRows.length, 1);

    assert.equal(
        Number(dailyRows[0].generated_kwh),
        13
    );


    // =============================================
    // TEST DUPLICATE READING
    // =============================================

    const duplicateTime = new Date(
        startTime +
        (readings.length - 1) * 60000
    );


    const duplicateResult =
        await processGenerationReading(
            TEST_IMEI,
            3,
            duplicateTime
        );


    assert.equal(
        duplicateResult.status,
        "STALE_READING"
    );


    // =============================================
    // TEST OUT-OF-ORDER READING
    // =============================================

    const staleResult =
        await processGenerationReading(
            TEST_IMEI,
            500,
            new Date(startTime)
        );


    assert.equal(
        staleResult.status,
        "STALE_READING"
    );


    console.log(
        "\nALL GENERATION INTEGRATION TESTS PASSED"
    );

    console.table(stateRows);

    console.table(dailyRows);

}


runTest()

    .catch(error => {

        console.error(
            "INTEGRATION TEST FAILED:",
            error
        );

        process.exitCode = 1;

    })

    .finally(async () => {

        await pool.end();

    });