const pool = require("../config/database");

const MAX_SERIAL_LENGTH = 50;
const MAX_CAPACITY_KW = 9999999.999;

const INVALID_SERIALS = new Set([
    "NA",
    "NONE",
    "NULL",
    "UNDEFINED",
    "UNKNOWN",
    "NOTAVAILABLE",
    "INVALID",
    "ERROR",
    "NIL"
]);


// =====================================================
// NORMALIZE INVERTER SERIAL NUMBER
// =====================================================

function normaliseInverterSerial(value) {

    if (typeof value !== "string") {
        return null;
    }

    const serial = value
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase();

    if (
        !serial ||
        serial.length > MAX_SERIAL_LENGTH ||
        /^0+$/.test(serial) ||
        INVALID_SERIALS.has(serial)
    ) {
        return null;
    }

    return serial;
}


// =====================================================
// VALIDATE RATED CAPACITY
// =====================================================

function normaliseCapacity(value) {

    if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value <= 0 ||
        value > MAX_CAPACITY_KW
    ) {
        return null;
    }

    const rounded = Number(value.toFixed(3));

    return rounded > 0 &&
        rounded <= MAX_CAPACITY_KW
        ? rounded
        : null;
}


// =====================================================
// PROCESS INVERTER ASSIGNMENT
// =====================================================

async function assignOnce(
    imei,
    invSerial,
    capacity,
    receivedAt
) {

    const connection = await pool.getConnection();

    try {

        await connection.beginTransaction();


        // =============================================
        // CHECK EXISTING ASSIGNMENT
        // =============================================

        const [rows] = await connection.execute(
            `
            SELECT
                di.id,
                di.imei,
                di.inv_serial,
                di.removed_at,
                di.last_communication_at,
                i.rated_capacity_kw

            FROM device_inverters AS di

            JOIN inverters AS i
                ON i.inv_serial = di.inv_serial

            WHERE di.imei = ?
               OR di.inv_serial = ?

            FOR UPDATE
            `,
            [
                imei,
                invSerial
            ]
        );


        // =============================================
        // EXISTING INVERTER / LOGGER PAIR
        // =============================================

        if (rows.length > 0) {

            const row = rows[0];


            // Do not allow automatic replacement.

            if (
                rows.length !== 1 ||
                row.imei !== imei ||
                row.inv_serial !== invSerial ||
                row.removed_at !== null
            ) {

                await connection.rollback();

                return {
                    status: "ASSIGNMENT_CONFLICT",
                    invSerial: null
                };

            }


            // =========================================
            // UPDATE COMMUNICATION TIMESTAMPS
            // =========================================

            await connection.execute(
                `
                UPDATE device_inverters

                SET
                    first_communication_at =
                        LEAST(
                            COALESCE(
                                first_communication_at,
                                ?
                            ),
                            ?
                        ),

                    last_communication_at =
                        GREATEST(
                            COALESCE(
                                last_communication_at,
                                ?
                            ),
                            ?
                        )

                WHERE id = ?
                `,
                [
                    receivedAt,
                    receivedAt,
                    receivedAt,
                    receivedAt,
                    row.id
                ]
            );


            // =========================================
            // UPDATE RATED CAPACITY ONLY IF REQUIRED
            // =========================================

            const storedCapacity =
                row.rated_capacity_kw === null
                    ? null
                    : Number(row.rated_capacity_kw);

            const lastTime =
                row.last_communication_at === null
                    ? null
                    : new Date(
                        row.last_communication_at
                    ).getTime();


            if (
                capacity !== null &&
                capacity !== storedCapacity &&
                (
                    storedCapacity === null ||
                    lastTime === null ||
                    (
                        Number.isFinite(lastTime) &&
                        receivedAt.getTime() >= lastTime
                    )
                )
            ) {

                await connection.execute(
                    `
                    UPDATE inverters

                    SET rated_capacity_kw = ?

                    WHERE inv_serial = ?
                    `,
                    [
                        capacity,
                        invSerial
                    ]
                );

            }


            await connection.commit();


            return {
                status: "EXISTING_PAIR",
                invSerial,
                assignmentId: row.id
            };

        }


        // =============================================
        // VERIFY REGISTERED DATALOGGER
        // =============================================

        const [registered] = await connection.execute(
            `
            SELECT imei

            FROM devices

            WHERE imei = ?

            FOR UPDATE
            `,
            [imei]
        );


        if (registered.length !== 1) {

            await connection.rollback();

            return {
                status: "UNREGISTERED_DEVICE",
                invSerial: null
            };

        }


        // =============================================
        // REGISTER NEW INVERTER
        // =============================================

        await connection.execute(
            `
            INSERT INTO inverters
            (
                inv_serial,
                rated_capacity_kw
            )

            VALUES (?, ?)

            ON DUPLICATE KEY UPDATE

                rated_capacity_kw =
                    COALESCE(
                        VALUES(rated_capacity_kw),
                        rated_capacity_kw
                    )
            `,
            [
                invSerial,
                capacity
            ]
        );


        // =============================================
        // CREATE INVERTER / DATALOGGER ASSIGNMENT
        // =============================================

        const [insert] = await connection.execute(
            `
            INSERT INTO device_inverters
            (
                imei,
                inv_serial,
                installed_at,
                first_communication_at,
                last_communication_at
            )

            VALUES (?, ?, ?, ?, ?)
            `,
            [
                imei,
                invSerial,
                receivedAt,
                receivedAt,
                receivedAt
            ]
        );


        await connection.commit();


        return {
            status: "NEW_PAIR",
            invSerial,
            assignmentId: insert.insertId
        };


    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();

    }

}


// =====================================================
// MAIN ASSIGNMENT FUNCTION
// =====================================================

async function assignInverter({

    imei,
    invSerial,
    ratedCapacityKw = null,
    receivedAt = new Date()

} = {}) {


    // Validate IMEI.

    if (
        typeof imei !== "string" ||
        !/^\d{15}$/.test(imei)
    ) {

        return {
            status: "INVALID_IMEI",
            invSerial: null
        };

    }


    // Validate inverter serial.

    const serial = normaliseInverterSerial(
        invSerial
    );

    if (serial === null) {

        return {
            status: "INVALID_SERIAL",
            invSerial: null
        };

    }


    // Validate receipt timestamp.

    if (
        !(receivedAt instanceof Date) ||
        !Number.isFinite(receivedAt.getTime())
    ) {

        return {
            status: "INVALID_TIMESTAMP",
            invSerial: null
        };

    }


    const capacity = normaliseCapacity(
        ratedCapacityKw
    );


    // Retry concurrent registration conflicts
    // and temporary database locking errors.

    for (
        let attempt = 0;
        attempt < 3;
        attempt++
    ) {

        try {

            return await assignOnce(
                imei,
                serial,
                capacity,
                receivedAt
            );

        } catch (error) {

            const retryable = [
                "ER_LOCK_DEADLOCK",
                "ER_LOCK_WAIT_TIMEOUT",
                "ER_DUP_ENTRY"
            ].includes(error.code);


            if (!retryable || attempt === 2) {
                throw error;
            }


            await new Promise(
                resolve => setTimeout(
                    resolve,
                    20 * (attempt + 1)
                )
            );

        }

    }

}


module.exports = {

    assignInverter,

    normaliseInverterSerial

};