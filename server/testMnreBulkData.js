require("dotenv").config();

const { randomInt, randomBytes } = require("crypto");

const pool = require("./src/config/database");


// =====================================================
// TEST CONFIGURATION
// =====================================================

const DEVICE_COUNT = 2500;

const HISTORY_DAYS = 30;

const BATCH_SIZE = 500;

const START_DATE = "2026-11-20";

const END_DATE = "2026-12-19";

const TEST_DEVICE_VERSION = "mnre-perf-test";

const DAILY_GENERATION = 5;


// =====================================================
// GENERATE TEST IDENTIFIERS
// =====================================================

function buildDevices(runId) {

    return Array.from(

        { length: DEVICE_COUNT },

        (_, index) => {

            const number = String(index + 1)
                .padStart(5, "0");

            return {

                imei: `99${runId}${number}`,

                gatewaySerial:
                    `PERF${runId}GW${number}`,

                inverterSerial:
                    `PERF${runId}INV${number}`

            };

        }

    );

}


// =====================================================
// BATCH INSERT HELPER
// =====================================================

async function insertRows(connection, sql, rows) {

    for (
        let offset = 0;
        offset < rows.length;
        offset += BATCH_SIZE
    ) {

        const batch = rows.slice(
            offset,
            offset + BATCH_SIZE
        );

        await connection.query(sql, [batch]);

    }

}


// =====================================================
// CREATE TEMPORARY TEST DATA
// =====================================================

async function seed(connection, runId, devices) {

    const firstCommunication =
        `${START_DATE} 06:00:00`;

    const lastCommunication =
        `${END_DATE} 18:00:00`;


    // =============================================
    // 1. REGISTER GATEWAY SERIAL NUMBERS
    // =============================================

    await insertRows(

        connection,

        `
        INSERT INTO imei_list
        (
            imei,
            serial_number,
            model
        )
        VALUES ?
        `,

        devices.map(device => [

            device.imei,

            device.gatewaySerial,

            "DL01"

        ])

    );

    console.log("Gateway records created:", DEVICE_COUNT);


    // =============================================
    // 2. REGISTER DEVICES
    // =============================================

    await insertRows(

        connection,

        `
        INSERT INTO devices
        (
            imei,
            solution,
            device_version,
            device_type,
            mqtt_password,
            rated_capacity_kw,
            firmware_version,
            firmware_vd
        )
        VALUES ?
        `,

        devices.map(device => [

            device.imei,

            "DL01",

            TEST_DEVICE_VERSION,

            5,

            randomBytes(24).toString("hex"),

            2,

            "0",

            "5"

        ])

    );

    console.log("Device records created:", DEVICE_COUNT);


    // =============================================
    // 3. REGISTER INVERTERS
    // =============================================

    await insertRows(

        connection,

        `
        INSERT INTO inverters
        (
            inv_serial,
            rated_capacity_kw,
            first_energy_at
        )
        VALUES ?
        `,

        devices.map(device => [

            device.inverterSerial,

            2,

            firstCommunication

        ])

    );

    console.log("Inverters created:", DEVICE_COUNT);


    // =============================================
    // 4. CREATE INVERTER ASSIGNMENTS
    // =============================================

    await insertRows(

        connection,

        `
        INSERT INTO device_inverters
        (
            imei,
            inv_serial,
            inv_model,
            plant_name,
            address,
            latitude,
            longitude,
            installed_at,
            first_communication_at,
            last_communication_at
        )
        VALUES ?
        `,

        devices.map(device => [

            device.imei,

            device.inverterSerial,

            "TEST-2KW",

            `MNRE PERFORMANCE TEST ${runId}`,

            "Synthetic performance test address",

            28.5,

            77.4,

            firstCommunication,

            firstCommunication,

            lastCommunication

        ])

    );

    console.log("Inverter assignments created:", DEVICE_COUNT);


    // =============================================
    // 5. CREATE HISTORICAL DAILY ENERGY
    // =============================================

    const dailyRows = [];

    const startTime = Date.parse(
        `${START_DATE}T00:00:00Z`
    );


    for (const device of devices) {

        for (
            let day = 0;
            day < HISTORY_DAYS;
            day++
        ) {

            const date = new Date(

                startTime + day * 86400000

            ).toISOString().slice(0, 10);


            const startLkwh =
                100 + day * DAILY_GENERATION;

            const endLkwh =
                startLkwh + DAILY_GENERATION;


            dailyRows.push([

                device.inverterSerial,

                date,

                startLkwh,

                endLkwh,

                DAILY_GENERATION

            ]);

        }

    }


    await insertRows(

        connection,

        `
        INSERT INTO daily_energy
        (
            inv_serial,
            record_date,
            start_lkwh,
            end_lkwh,
            generated_kwh
        )
        VALUES ?
        `,

        dailyRows

    );

    console.log(
        "Daily energy records created:",
        dailyRows.length
    );

}


// =====================================================
// REMOVE TEMPORARY TEST DATA
// =====================================================

async function cleanup(connection, runId, devices) {

    const inverterSerials = devices.map(
        device => device.inverterSerial
    );

    const imeis = devices.map(
        device => device.imei
    );


    // =============================================
    // VERIFY THESE ARE OUR TEST RECORDS
    // =============================================

    const [rows] = await connection.query(

        `
        SELECT

            di.imei,

            di.inv_serial,

            di.plant_name,

            d.device_version,

            il.serial_number

        FROM device_inverters AS di

        JOIN devices AS d
            ON d.imei = di.imei

        JOIN imei_list AS il
            ON il.imei = di.imei

        WHERE di.inv_serial IN (?)

        FOR UPDATE
        `,

        [inverterSerials]

    );


    const expected = new Map(

        devices.map(device => [

            device.inverterSerial,

            device

        ])

    );


    const validRecords =

        rows.length === DEVICE_COUNT &&

        rows.every(row => {

            const device = expected.get(
                row.inv_serial
            );

            return (

                device &&

                row.imei === device.imei &&

                row.serial_number ===
                    device.gatewaySerial &&

                row.device_version ===
                    TEST_DEVICE_VERSION &&

                row.plant_name ===
                    `MNRE PERFORMANCE TEST ${runId}`

            );

        });


    if (!validRecords) {

        throw new Error(

            "Cleanup aborted: test record verification failed"

        );

    }


    // =============================================
    // DELETE IN FOREIGN-KEY SAFE ORDER
    // =============================================

    await connection.query(

        `
        DELETE FROM daily_energy
        WHERE inv_serial IN (?)
        `,

        [inverterSerials]

    );


    await connection.query(

        `
        DELETE FROM device_inverters
        WHERE inv_serial IN (?)
        `,

        [inverterSerials]

    );


    await connection.query(

        `
        DELETE FROM inverters
        WHERE inv_serial IN (?)
        `,

        [inverterSerials]

    );


    await connection.query(

        `
        DELETE FROM devices
        WHERE imei IN (?)
          AND device_version = ?
        `,

        [imeis, TEST_DEVICE_VERSION]

    );


    await connection.query(

        `
        DELETE FROM imei_list
        WHERE imei IN (?)
        `,

        [imeis]

    );

}


// =====================================================
// MAIN
// =====================================================

async function main() {

    const mode = process.argv[2];


    if (
        !["seed", "cleanup"].includes(mode) ||
        !process.argv.includes("--local")
    ) {

        throw new Error(

            "Use seed --local or cleanup RUN_ID --local"

        );

    }


    const runId = mode === "seed"

        ? String(randomInt(10000000, 100000000))

        : process.argv[3];


    if (!/^\d{8}$/.test(runId || "")) {

        throw new Error("Invalid test run ID");

    }


    const connection = await pool.getConnection();


    try {

        // =========================================
        // PREVENT REMOTE DATABASE EXECUTION
        // =========================================

        const host =

            connection.connection?.config?.host ??

            connection.config?.host;


        if (
            !["localhost", "127.0.0.1", "::1"]
                .includes(host)
        ) {

            throw new Error(

                "This script must use a local MySQL database"

            );

        }


        const [dbRows] = await connection.query(

            "SELECT DATABASE() AS database_name"

        );

        console.log(
            "Database:",
            dbRows[0].database_name
        );

        console.log("Test run ID:", runId);


        const devices = buildDevices(runId);


        // =========================================
        // TRANSACTION
        // =========================================

        await connection.beginTransaction();


        try {

            if (mode === "seed") {

                await seed(
                    connection,
                    runId,
                    devices
                );

            } else {

                await cleanup(
                    connection,
                    runId,
                    devices
                );

            }


            await connection.commit();


            if (mode === "seed") {

                console.log("\nTEST DATA CREATED SUCCESSFULLY");

                console.log("Run ID:", runId);

                console.log("First gateway:", devices[0].gatewaySerial);

                console.log("First inverter:", devices[0].inverterSerial);

                console.log("From date:", START_DATE);

                console.log("To date:", END_DATE);

                console.log(

                    `Cleanup: node testMnreBulkData.js cleanup ${runId} --local`

                );

            } else {

                console.log(

                    "TEMPORARY TEST DATA REMOVED SUCCESSFULLY"

                );

            }

        } catch (error) {

            await connection.rollback();

            throw error;

        }

    } finally {

        connection.release();

    }

}


main()

    .catch(error => {

        console.error("TEST DATA ERROR:", error.message);

        process.exitCode = 1;

    })

    .finally(async () => {

        await pool.end();

    });