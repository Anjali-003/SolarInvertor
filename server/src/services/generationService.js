// const pool =
//     require("../config/database");


// function toMysqlDate(date) {

//     const year =
//         date.getFullYear();

//     const month =
//         String(
//             date.getMonth() + 1
//         ).padStart(2, "0");

//     const day =
//         String(
//             date.getDate()
//         ).padStart(2, "0");

//     return `${year}-${month}-${day}`;
// }


// function getMonthKey(date) {

//     return (
//         `${date.getFullYear()}-` +
//         `${String(
//             date.getMonth() + 1
//         ).padStart(2, "0")}-01`
//     );
// }


// async function processGenerationReading(
//     imei,
//     currentLkwh,
//     recordedAt = new Date()
// ) {

//     const lkwh =
//         Number(currentLkwh);


//     if (
//         !imei ||
//         !Number.isFinite(lkwh) ||
//         lkwh < 0
//     ) {
//         return;
//     }


//     const recordDate =
//         toMysqlDate(recordedAt);

//     const monthKey =
//         getMonthKey(recordedAt);


//     const connection =
//         await pool.getConnection();


//     try {

//         await connection.beginTransaction();


//         // =============================================
//         // LOCK CURRENT STATE
//         // =============================================

//         // const [stateRows] =
//         //     await connection.execute(
//         //         `
//         //         SELECT
//         //             current_lkwh,
//         //             last_lkwh,
//         //             today_generated_kwh,
//         //             month_generated_kwh,
//         //             continuous_generation_kwh,
//         //             state_date,
//         //             state_month,
//         //             reset_pending

//         //         FROM generation_state

//         //         WHERE imei = ?

//         //         FOR UPDATE
//         //         `,
//         //         [imei]
//         //     );

//         const [stateRows] =
//     await connection.execute(
//         `
//         SELECT
//             current_lkwh,
//             last_lkwh,
//             today_generated_kwh,
//             month_generated_kwh,
//             continuous_generation_kwh,

//             DATE_FORMAT(
//                 state_date,
//                 '%Y-%m-%d'
//             ) AS state_date,

//             DATE_FORMAT(
//                 state_month,
//                 '%Y-%m-%d'
//             ) AS state_month,

//             reset_pending

//         FROM generation_state

//         WHERE imei = ?

//         FOR UPDATE
//         `,
//         [imei]
//     );


//         // =============================================
//         // FIRST READING EVER
//         // =============================================

//         if (
//             stateRows.length === 0
//         ) {

//             /*
//              * Existing inverter:
//              *
//              * Its current cumulative LKWH represents
//              * generation already produced before this
//              * state table was introduced.
//              *
//              * Therefore preserve it as continuous
//              * generation.
//              *
//              * TODAY/MONTH begin from zero because this
//              * is our new baseline.
//              */

//             await connection.execute(
//                 `
//                 INSERT INTO generation_state
//                 (
//                     imei,
//                     current_lkwh,
//                     last_lkwh,
//                     today_generated_kwh,
//                     month_generated_kwh,
//                     continuous_generation_kwh,
//                     state_date,
//                     state_month,
//                     reset_pending,
//                     last_reading_at
//                 )

//                 VALUES (?, ?, ?, 0, 0, ?, ?, ?, 0, ?)
//                 `,
//                 [
//                     imei,
//                     lkwh,
//                     lkwh,
//                     lkwh,
//                     recordDate,
//                     monthKey,
//                     recordedAt
//                 ]
//             );


//             // Establish today's baseline.

//             await connection.execute(
//                 `
//                 INSERT INTO daily_energy
//                 (
//                     imei,
//                     record_date,
//                     start_lkwh,
//                     end_lkwh,
//                     generated_kwh
//                 )

//                 VALUES (?, ?, ?, ?, 0)

//                 ON DUPLICATE KEY UPDATE

//                     end_lkwh =
//                         VALUES(end_lkwh)
//                 `,
//                 [
//                     imei,
//                     recordDate,
//                     lkwh,
//                     lkwh
//                 ]
//             );


//             await connection.commit();

//             return;
//         }


//         const state =
//             stateRows[0];


//         let lastLkwh =
//             Number(state.last_lkwh);

//         let todayGenerated =
//             Number(
//                 state.today_generated_kwh
//             ) || 0;

//         let monthGenerated =
//             Number(
//                 state.month_generated_kwh
//             ) || 0;

//         let continuousGeneration =
//             Number(
//                 state.continuous_generation_kwh
//             ) || 0;


//         // const previousDate =
//         //     state.state_date
//         //         ? String(state.state_date)
//         //             .slice(0, 10)
//         //         : null;


//         // const previousMonth =
//         //     state.state_month
//         //         ? String(state.state_month)
//         //             .slice(0, 10)
//         //         : null;

//         const previousDate =
//     state.state_date || null;

// const previousMonth =
//     state.state_month || null;


//         const resetPending =
//             Number(
//                 state.reset_pending
//             ) === 1;


//         // =============================================
//         // NEW DAY
//         // =============================================

//         const newDay =
//             previousDate !==
//             recordDate;


//         if (newDay) {

//             todayGenerated = 0;
//         }


//         // =============================================
//         // NEW MONTH
//         // =============================================

//         const newMonth =
//             previousMonth !==
//             monthKey;


//         if (newMonth) {

//             monthGenerated = 0;
//         }


//         console.log("\n========================================");
// console.log("GENERATION CALCULATION");
// console.log("========================================");
// console.log("IMEI:", imei);
// console.log("Recorded At:", recordedAt);
// console.log("");
// console.log("Current LKWH:", lkwh);
// console.log("Previous LKWH:", lastLkwh);
// console.log("");
// console.log("Record Date:", recordDate);
// console.log("Previous Date:", previousDate);
// console.log("New Day:", newDay);
// console.log("");
// console.log("Month Key:", monthKey);
// console.log("Previous Month:", previousMonth);
// console.log("New Month:", newMonth);
// console.log("");
// console.log("Today BEFORE:", todayGenerated);
// console.log("Month BEFORE:", monthGenerated);
// console.log("Continuous BEFORE:", continuousGeneration);


//         // =============================================
//         // RESET PENDING
//         //
//         // User has physically moved the logger /
//         // inverter and pressed RESET.
//         //
//         // This reading becomes the new baseline.
//         // =============================================

//         if (resetPending) {

//             await connection.execute(
//                 `
//                 UPDATE generation_state

//                 SET
//                     current_lkwh = ?,
//                     last_lkwh = ?,
//                     today_generated_kwh = 0,
//                     month_generated_kwh = 0,
//                     state_date = ?,
//                     state_month = ?,
//                     reset_pending = 0,
//                     last_reading_at = ?

//                 WHERE imei = ?
//                 `,
//                 [
//                     lkwh,
//                     lkwh,
//                     recordDate,
//                     monthKey,
//                     recordedAt,
//                     imei
//                 ]
//             );


//             // await connection.execute(
//             //     `
//             //     INSERT INTO daily_energy
//             //     (
//             //         imei,
//             //         record_date,
//             //         start_lkwh,
//             //         end_lkwh,
//             //         generated_kwh
//             //     )

//             //     VALUES (?, ?, ?, ?, 0)

//             //     ON DUPLICATE KEY UPDATE

//             //         start_lkwh =
//             //             VALUES(start_lkwh),

//             //         end_lkwh =
//             //             VALUES(end_lkwh),

//             //         generated_kwh = 0
//             //     `,
//             //     [
//             //         imei,
//             //         recordDate,
//             //         lkwh,
//             //         lkwh
//             //     ]
//             // );


//             await connection.commit();

//             return;
//         }


//         // =============================================
//         // CALCULATE DELTA
//         // =============================================

//         let delta = 0;


//         if (
//             Number.isFinite(lastLkwh)
//         ) {

//             delta =
//                 lkwh -
//                 lastLkwh;
//         }

//         console.log("");
// console.log("DELTA CALCULATION");
// console.log(
//     `${lkwh} - ${lastLkwh} = ${delta} kWh`
// );


//         /*
//          * Negative LKWH without an explicit reset:
//          *
//          * Do NOT count it.
//          *
//          * This protects historical generation from
//          * accidental meter rollback / inverter change.
//          */

//         if (
//             !Number.isFinite(delta) ||
//             delta < 0
//         ) {

//             console.warn(
//                 `Unexpected LKWH decrease for ${imei}:`,
//                 {
//                     previous: lastLkwh,
//                     current: lkwh
//                 }
//             );

//             delta = 0;
//         }


//         // =============================================
//         // APPLY GENERATION
//         // =============================================

//         todayGenerated +=
//             delta;

//         monthGenerated +=
//             delta;

//         continuousGeneration +=
//             delta;


//             console.log("");
// console.log("GENERATION AFTER DELTA");
// console.log("Today:", todayGenerated, "kWh");
// console.log("Month:", monthGenerated, "kWh");
// console.log(
//     "Continuous:",
//     continuousGeneration,
//     "kWh"
// );
// console.log("========================================\n");

//         // =============================================
//         // UPDATE STATE
//         // =============================================

//         await connection.execute(
//             `
//             UPDATE generation_state

//             SET
//                 current_lkwh = ?,
//                 last_lkwh = ?,
//                 today_generated_kwh = ?,
//                 month_generated_kwh = ?,
//                 continuous_generation_kwh = ?,
//                 state_date = ?,
//                 state_month = ?,
//                 last_reading_at = ?

//             WHERE imei = ?
//             `,
//             [
//                 lkwh,
//                 lkwh,
//                 todayGenerated,
//                 monthGenerated,
//                 continuousGeneration,
//                 recordDate,
//                 monthKey,
//                 recordedAt,
//                 imei
//             ]
//         );


//         // =============================================
//         // DAILY ENERGY
//         // =============================================

//         if (newDay) {

//             await connection.execute(
//                 `
//                 INSERT INTO daily_energy
//                 (
//                     imei,
//                     record_date,
//                     start_lkwh,
//                     end_lkwh,
//                     generated_kwh
//                 )

//                 VALUES (?, ?, ?, ?, ?)

//                 ON DUPLICATE KEY UPDATE

//                     end_lkwh =
//                         VALUES(end_lkwh),

//                     generated_kwh =
//                         VALUES(generated_kwh)
//                 `,
//                 [
//                     imei,
//                     recordDate,
//                     lastLkwh,
//                     lkwh,
//                     delta
//                 ]
//             );

//         } else {

//             await connection.execute(
//                 `
//                 INSERT INTO daily_energy
//                 (
//                     imei,
//                     record_date,
//                     start_lkwh,
//                     end_lkwh,
//                     generated_kwh
//                 )

//                 VALUES (?, ?, ?, ?, ?)

//                 ON DUPLICATE KEY UPDATE

//                     end_lkwh =
//                         VALUES(end_lkwh),

//                     generated_kwh =
//                         generated_kwh + VALUES(generated_kwh)
//                 `,
//                 [
//                     imei,
//                     recordDate,
//                     lastLkwh,
//                     lkwh,
//                     delta
//                 ]
//             );
//         }


//         await connection.commit();


//     } catch (error) {

//         await connection.rollback();

//         throw error;

//     } finally {

//         connection.release();
//     }
// }


// module.exports = {
//     processGenerationReading
// };













const pool = require("../config/database");

// =====================================================
// DATE HELPERS
// =====================================================

function toMysqlDate(date) {
    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getMonthKey(date) {
    return (
        `${date.getFullYear()}-` +
        `${String(
            date.getMonth() + 1
        ).padStart(2, "0")}-01`
    );
}

function getYearKey(date) {
    return `${date.getFullYear()}-01-01`;
}

// =====================================================
// PROCESS GENERATION READING
// =====================================================

async function processGenerationReading(
    imei,
    currentLkwh,
    recordedAt = new Date()
) {
    const lkwh = Number(currentLkwh);

    if (
        !imei ||
        currentLkwh === null ||
        currentLkwh === undefined ||
        currentLkwh === "" ||
        !Number.isFinite(lkwh) ||
        lkwh < 0
    ) {
        return;
    }

    const readingDate = new Date(recordedAt);

    if (Number.isNaN(readingDate.getTime())) {
        return;
    }

    const recordDate = toMysqlDate(readingDate);
    const monthKey = getMonthKey(readingDate);
    const yearKey = getYearKey(readingDate);

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // =====================================================
        // LOCK CURRENT GENERATION STATE
        // =====================================================

        // const [stateRows] = await connection.execute(
        //     `
        //     SELECT
        //         current_lkwh,
        //         last_lkwh,
        //         today_generated_kwh,
        //         month_generated_kwh,
        //         continuous_generation_kwh,

        //         DATE_FORMAT(
        //             state_date,
        //             '%Y-%m-%d'
        //         ) AS state_date,

        //         DATE_FORMAT(
        //             state_month,
        //             '%Y-%m-%d'
        //         ) AS state_month,

        //         last_reading_at

        //     FROM generation_state

        //     WHERE imei = ?

        //     FOR UPDATE
        //     `,
        //     [imei]
        // );




        const [stateRows] = await connection.execute(
    `
    SELECT
        current_lkwh,
        last_lkwh,
        today_generated_kwh,
        month_generated_kwh,
        year_generated_kwh,
        continuous_generation_kwh,

        DATE_FORMAT(
            state_date,
            '%Y-%m-%d'
        ) AS state_date,

        DATE_FORMAT(
            state_month,
            '%Y-%m-%d'
        ) AS state_month,

        DATE_FORMAT(
            state_year,
            '%Y-%m-%d'
        ) AS state_year,

        last_reading_at

    FROM generation_state

    WHERE imei = ?

    FOR UPDATE
    `,
    [imei]
);

        // =====================================================
        // FIRST READING
        // =====================================================

        if (stateRows.length === 0) {
            /*
             * Preserve the existing initialization behavior:
             *
             * The first LKWH reading becomes the baseline.
             *
             * Continuous generation starts at the current
             * cumulative LKWH value.
             *
             * Today and Month generation start at zero.
             */

            // await connection.execute(
            //     `
            //     INSERT INTO generation_state
            //     (
            //         imei,
            //         current_lkwh,
            //         last_lkwh,
            //         today_generated_kwh,
            //         month_generated_kwh,
            //         continuous_generation_kwh,
            //         state_date,
            //         state_month,
            //         last_reading_at
            //     )

            //     VALUES (?, ?, ?, 0, 0, ?, ?, ?, ?)
            //     `,
            //     [
            //         imei,
            //         lkwh,
            //         lkwh,
            //         lkwh,
            //         recordDate,
            //         monthKey,
            //         readingDate
            //     ]
            // );



            await connection.execute(
    `
    INSERT INTO generation_state
    (
        imei,
        current_lkwh,
        last_lkwh,
        today_generated_kwh,
        month_generated_kwh,
        year_generated_kwh,
        continuous_generation_kwh,
        state_date,
        state_month,
        state_year,
        last_reading_at
    )

    VALUES (?, ?, ?, 0, 0, 0, ?, ?, ?, ?, ?)
    `,
    [
        imei,
        lkwh,
        lkwh,
        lkwh,
        recordDate,
        monthKey,
        yearKey,
        readingDate
    ]
);

            // Establish today's initial baseline.

            await connection.execute(
                `
                INSERT INTO daily_energy
                (
                    imei,
                    record_date,
                    start_lkwh,
                    end_lkwh,
                    generated_kwh
                )

                VALUES (?, ?, ?, ?, 0)

                ON DUPLICATE KEY UPDATE

                    end_lkwh = VALUES(end_lkwh)
                `,
                [
                    imei,
                    recordDate,
                    lkwh,
                    lkwh
                ]
            );

                        // =====================================================
// INITIALIZE FIRST VALID ENERGY TIMESTAMP
// =====================================================

await connection.execute(
    `
    UPDATE devices

    SET first_energy_at = ?

    WHERE imei = ?
      AND first_energy_at IS NULL
    `,
    [
        readingDate,
        imei
    ]
);

            await connection.commit();
            return;
        }

        // =====================================================
        // EXISTING STATE
        // =====================================================

        const state = stateRows[0];

        const lastLkwh = Number(state.last_lkwh);

        let todayGenerated =
            Number(state.today_generated_kwh) || 0;

        let monthGenerated =
            Number(state.month_generated_kwh) || 0;
        
            let yearGenerated =
    Number(state.year_generated_kwh) || 0;

        let continuousGeneration =
            Number(state.continuous_generation_kwh) || 0;

        const previousDate = state.state_date || null;
        const previousMonth = state.state_month || null;
        const previousYear = state.state_year || null;

        // =====================================================
        // REJECT INVALID OR OUT-OF-ORDER READINGS
        // =====================================================

        if (
            state.last_reading_at &&
            readingDate.getTime() <
                new Date(state.last_reading_at).getTime()
        ) {
            console.warn(
                `Out-of-order generation reading ignored: ${imei}`
            );

            await connection.rollback();
            return;
        }

        if (!Number.isFinite(lastLkwh)) {
            console.warn(
                `Invalid previous LKWH for device ${imei}`
            );

            await connection.rollback();
            return;
        }

        if (lkwh < lastLkwh) {
            console.warn(
                `Unexpected LKWH decrease for ${imei}`,
                {
                    previous: lastLkwh,
                    current: lkwh
                }
            );

            // Do not replace the previous baseline.
            await connection.rollback();
            return;
        }

        // =====================================================
        // AUTOMATIC DAY AND MONTH ROLLOVER
        // =====================================================

        const newDay = previousDate !== recordDate;
        const newMonth = previousMonth !== monthKey;
        const newYear = previousYear !== yearKey;


        if (newDay) {
            todayGenerated = 0;
        }

        if (newMonth) {
            monthGenerated = 0;
        }
        if (newYear) {
    yearGenerated = 0;
}

        // =====================================================
        // CALCULATE GENERATION
        // =====================================================

        const delta = lkwh - lastLkwh;

        todayGenerated += delta;
        monthGenerated += delta;
        yearGenerated += delta;
        continuousGeneration += delta;

        // =====================================================
        // UPDATE GENERATION STATE
        // =====================================================

        // await connection.execute(
        //     `
        //     UPDATE generation_state

        //     SET
        //         current_lkwh = ?,
        //         last_lkwh = ?,
        //         today_generated_kwh = ?,
        //         month_generated_kwh = ?,
        //         continuous_generation_kwh = ?,
        //         state_date = ?,
        //         state_month = ?,
        //         last_reading_at = ?

        //     WHERE imei = ?
        //     `,
        //     [
        //         lkwh,
        //         lkwh,
        //         todayGenerated,
        //         monthGenerated,
        //         continuousGeneration,
        //         recordDate,
        //         monthKey,
        //         readingDate,
        //         imei
        //     ]
        //);

        await connection.execute(
    `
    UPDATE generation_state

    SET
        current_lkwh = ?,
        last_lkwh = ?,
        today_generated_kwh = ?,
        month_generated_kwh = ?,
        year_generated_kwh = ?,
        continuous_generation_kwh = ?,
        state_date = ?,
        state_month = ?,
        state_year = ?,
        last_reading_at = ?

    WHERE imei = ?
    `,
    [
        lkwh,
        lkwh,
        todayGenerated,
        monthGenerated,
        yearGenerated,
        continuousGeneration,
        recordDate,
        monthKey,
        yearKey,
        readingDate,
        imei
    ]
);

        // =====================================================
        // UPDATE DAILY ENERGY
        // =====================================================

        if (newDay) {
            await connection.execute(
                `
                INSERT INTO daily_energy
                (
                    imei,
                    record_date,
                    start_lkwh,
                    end_lkwh,
                    generated_kwh
                )

                VALUES (?, ?, ?, ?, ?)

                ON DUPLICATE KEY UPDATE

                    end_lkwh = VALUES(end_lkwh),

                    generated_kwh = VALUES(generated_kwh)
                `,
                [
                    imei,
                    recordDate,
                    lastLkwh,
                    lkwh,
                    delta
                ]
            );
        } else {
            await connection.execute(
                `
                INSERT INTO daily_energy
                (
                    imei,
                    record_date,
                    start_lkwh,
                    end_lkwh,
                    generated_kwh
                )

                VALUES (?, ?, ?, ?, ?)

                ON DUPLICATE KEY UPDATE

                    end_lkwh = VALUES(end_lkwh),

                    generated_kwh =
                        generated_kwh + VALUES(generated_kwh)
                `,
                [
                    imei,
                    recordDate,
                    lastLkwh,
                    lkwh,
                    delta
                ]
            );
        }

        await connection.commit();

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}

module.exports = {
    processGenerationReading
};
