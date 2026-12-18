// // const pool =
// //     require("../config/database");


// // function toMysqlDate(date) {

// //     const year =
// //         date.getFullYear();

// //     const month =
// //         String(
// //             date.getMonth() + 1
// //         ).padStart(2, "0");

// //     const day =
// //         String(
// //             date.getDate()
// //         ).padStart(2, "0");

// //     return `${year}-${month}-${day}`;
// // }


// // function getMonthKey(date) {

// //     return (
// //         `${date.getFullYear()}-` +
// //         `${String(
// //             date.getMonth() + 1
// //         ).padStart(2, "0")}-01`
// //     );
// // }


// // async function processGenerationReading(
// //     imei,
// //     currentLkwh,
// //     recordedAt = new Date()
// // ) {

// //     const lkwh =
// //         Number(currentLkwh);


// //     if (
// //         !imei ||
// //         !Number.isFinite(lkwh) ||
// //         lkwh < 0
// //     ) {
// //         return;
// //     }


// //     const recordDate =
// //         toMysqlDate(recordedAt);

// //     const monthKey =
// //         getMonthKey(recordedAt);


// //     const connection =
// //         await pool.getConnection();


// //     try {

// //         await connection.beginTransaction();


// //         // =============================================
// //         // LOCK CURRENT STATE
// //         // =============================================

// //         // const [stateRows] =
// //         //     await connection.execute(
// //         //         `
// //         //         SELECT
// //         //             current_lkwh,
// //         //             last_lkwh,
// //         //             today_generated_kwh,
// //         //             month_generated_kwh,
// //         //             continuous_generation_kwh,
// //         //             state_date,
// //         //             state_month,
// //         //             reset_pending

// //         //         FROM generation_state

// //         //         WHERE imei = ?

// //         //         FOR UPDATE
// //         //         `,
// //         //         [imei]
// //         //     );

// //         const [stateRows] =
// //     await connection.execute(
// //         `
// //         SELECT
// //             current_lkwh,
// //             last_lkwh,
// //             today_generated_kwh,
// //             month_generated_kwh,
// //             continuous_generation_kwh,

// //             DATE_FORMAT(
// //                 state_date,
// //                 '%Y-%m-%d'
// //             ) AS state_date,

// //             DATE_FORMAT(
// //                 state_month,
// //                 '%Y-%m-%d'
// //             ) AS state_month,

// //             reset_pending

// //         FROM generation_state

// //         WHERE imei = ?

// //         FOR UPDATE
// //         `,
// //         [imei]
// //     );


// //         // =============================================
// //         // FIRST READING EVER
// //         // =============================================

// //         if (
// //             stateRows.length === 0
// //         ) {

// //             /*
// //              * Existing inverter:
// //              *
// //              * Its current cumulative LKWH represents
// //              * generation already produced before this
// //              * state table was introduced.
// //              *
// //              * Therefore preserve it as continuous
// //              * generation.
// //              *
// //              * TODAY/MONTH begin from zero because this
// //              * is our new baseline.
// //              */

// //             await connection.execute(
// //                 `
// //                 INSERT INTO generation_state
// //                 (
// //                     imei,
// //                     current_lkwh,
// //                     last_lkwh,
// //                     today_generated_kwh,
// //                     month_generated_kwh,
// //                     continuous_generation_kwh,
// //                     state_date,
// //                     state_month,
// //                     reset_pending,
// //                     last_reading_at
// //                 )

// //                 VALUES (?, ?, ?, 0, 0, ?, ?, ?, 0, ?)
// //                 `,
// //                 [
// //                     imei,
// //                     lkwh,
// //                     lkwh,
// //                     lkwh,
// //                     recordDate,
// //                     monthKey,
// //                     recordedAt
// //                 ]
// //             );


// //             // Establish today's baseline.

// //             await connection.execute(
// //                 `
// //                 INSERT INTO daily_energy
// //                 (
// //                     imei,
// //                     record_date,
// //                     start_lkwh,
// //                     end_lkwh,
// //                     generated_kwh
// //                 )

// //                 VALUES (?, ?, ?, ?, 0)

// //                 ON DUPLICATE KEY UPDATE

// //                     end_lkwh =
// //                         VALUES(end_lkwh)
// //                 `,
// //                 [
// //                     imei,
// //                     recordDate,
// //                     lkwh,
// //                     lkwh
// //                 ]
// //             );


// //             await connection.commit();

// //             return;
// //         }


// //         const state =
// //             stateRows[0];


// //         let lastLkwh =
// //             Number(state.last_lkwh);

// //         let todayGenerated =
// //             Number(
// //                 state.today_generated_kwh
// //             ) || 0;

// //         let monthGenerated =
// //             Number(
// //                 state.month_generated_kwh
// //             ) || 0;

// //         let continuousGeneration =
// //             Number(
// //                 state.continuous_generation_kwh
// //             ) || 0;


// //         // const previousDate =
// //         //     state.state_date
// //         //         ? String(state.state_date)
// //         //             .slice(0, 10)
// //         //         : null;


// //         // const previousMonth =
// //         //     state.state_month
// //         //         ? String(state.state_month)
// //         //             .slice(0, 10)
// //         //         : null;

// //         const previousDate =
// //     state.state_date || null;

// // const previousMonth =
// //     state.state_month || null;


// //         const resetPending =
// //             Number(
// //                 state.reset_pending
// //             ) === 1;


// //         // =============================================
// //         // NEW DAY
// //         // =============================================

// //         const newDay =
// //             previousDate !==
// //             recordDate;


// //         if (newDay) {

// //             todayGenerated = 0;
// //         }


// //         // =============================================
// //         // NEW MONTH
// //         // =============================================

// //         const newMonth =
// //             previousMonth !==
// //             monthKey;


// //         if (newMonth) {

// //             monthGenerated = 0;
// //         }


// //         console.log("\n========================================");
// // console.log("GENERATION CALCULATION");
// // console.log("========================================");
// // console.log("IMEI:", imei);
// // console.log("Recorded At:", recordedAt);
// // console.log("");
// // console.log("Current LKWH:", lkwh);
// // console.log("Previous LKWH:", lastLkwh);
// // console.log("");
// // console.log("Record Date:", recordDate);
// // console.log("Previous Date:", previousDate);
// // console.log("New Day:", newDay);
// // console.log("");
// // console.log("Month Key:", monthKey);
// // console.log("Previous Month:", previousMonth);
// // console.log("New Month:", newMonth);
// // console.log("");
// // console.log("Today BEFORE:", todayGenerated);
// // console.log("Month BEFORE:", monthGenerated);
// // console.log("Continuous BEFORE:", continuousGeneration);


// //         // =============================================
// //         // RESET PENDING
// //         //
// //         // User has physically moved the logger /
// //         // inverter and pressed RESET.
// //         //
// //         // This reading becomes the new baseline.
// //         // =============================================

// //         if (resetPending) {

// //             await connection.execute(
// //                 `
// //                 UPDATE generation_state

// //                 SET
// //                     current_lkwh = ?,
// //                     last_lkwh = ?,
// //                     today_generated_kwh = 0,
// //                     month_generated_kwh = 0,
// //                     state_date = ?,
// //                     state_month = ?,
// //                     reset_pending = 0,
// //                     last_reading_at = ?

// //                 WHERE imei = ?
// //                 `,
// //                 [
// //                     lkwh,
// //                     lkwh,
// //                     recordDate,
// //                     monthKey,
// //                     recordedAt,
// //                     imei
// //                 ]
// //             );


// //             // await connection.execute(
// //             //     `
// //             //     INSERT INTO daily_energy
// //             //     (
// //             //         imei,
// //             //         record_date,
// //             //         start_lkwh,
// //             //         end_lkwh,
// //             //         generated_kwh
// //             //     )

// //             //     VALUES (?, ?, ?, ?, 0)

// //             //     ON DUPLICATE KEY UPDATE

// //             //         start_lkwh =
// //             //             VALUES(start_lkwh),

// //             //         end_lkwh =
// //             //             VALUES(end_lkwh),

// //             //         generated_kwh = 0
// //             //     `,
// //             //     [
// //             //         imei,
// //             //         recordDate,
// //             //         lkwh,
// //             //         lkwh
// //             //     ]
// //             // );


// //             await connection.commit();

// //             return;
// //         }


// //         // =============================================
// //         // CALCULATE DELTA
// //         // =============================================

// //         let delta = 0;


// //         if (
// //             Number.isFinite(lastLkwh)
// //         ) {

// //             delta =
// //                 lkwh -
// //                 lastLkwh;
// //         }

// //         console.log("");
// // console.log("DELTA CALCULATION");
// // console.log(
// //     `${lkwh} - ${lastLkwh} = ${delta} kWh`
// // );


// //         /*
// //          * Negative LKWH without an explicit reset:
// //          *
// //          * Do NOT count it.
// //          *
// //          * This protects historical generation from
// //          * accidental meter rollback / inverter change.
// //          */

// //         if (
// //             !Number.isFinite(delta) ||
// //             delta < 0
// //         ) {

// //             console.warn(
// //                 `Unexpected LKWH decrease for ${imei}:`,
// //                 {
// //                     previous: lastLkwh,
// //                     current: lkwh
// //                 }
// //             );

// //             delta = 0;
// //         }


// //         // =============================================
// //         // APPLY GENERATION
// //         // =============================================

// //         todayGenerated +=
// //             delta;

// //         monthGenerated +=
// //             delta;

// //         continuousGeneration +=
// //             delta;


// //             console.log("");
// // console.log("GENERATION AFTER DELTA");
// // console.log("Today:", todayGenerated, "kWh");
// // console.log("Month:", monthGenerated, "kWh");
// // console.log(
// //     "Continuous:",
// //     continuousGeneration,
// //     "kWh"
// // );
// // console.log("========================================\n");

// //         // =============================================
// //         // UPDATE STATE
// //         // =============================================

// //         await connection.execute(
// //             `
// //             UPDATE generation_state

// //             SET
// //                 current_lkwh = ?,
// //                 last_lkwh = ?,
// //                 today_generated_kwh = ?,
// //                 month_generated_kwh = ?,
// //                 continuous_generation_kwh = ?,
// //                 state_date = ?,
// //                 state_month = ?,
// //                 last_reading_at = ?

// //             WHERE imei = ?
// //             `,
// //             [
// //                 lkwh,
// //                 lkwh,
// //                 todayGenerated,
// //                 monthGenerated,
// //                 continuousGeneration,
// //                 recordDate,
// //                 monthKey,
// //                 recordedAt,
// //                 imei
// //             ]
// //         );


// //         // =============================================
// //         // DAILY ENERGY
// //         // =============================================

// //         if (newDay) {

// //             await connection.execute(
// //                 `
// //                 INSERT INTO daily_energy
// //                 (
// //                     imei,
// //                     record_date,
// //                     start_lkwh,
// //                     end_lkwh,
// //                     generated_kwh
// //                 )

// //                 VALUES (?, ?, ?, ?, ?)

// //                 ON DUPLICATE KEY UPDATE

// //                     end_lkwh =
// //                         VALUES(end_lkwh),

// //                     generated_kwh =
// //                         VALUES(generated_kwh)
// //                 `,
// //                 [
// //                     imei,
// //                     recordDate,
// //                     lastLkwh,
// //                     lkwh,
// //                     delta
// //                 ]
// //             );

// //         } else {

// //             await connection.execute(
// //                 `
// //                 INSERT INTO daily_energy
// //                 (
// //                     imei,
// //                     record_date,
// //                     start_lkwh,
// //                     end_lkwh,
// //                     generated_kwh
// //                 )

// //                 VALUES (?, ?, ?, ?, ?)

// //                 ON DUPLICATE KEY UPDATE

// //                     end_lkwh =
// //                         VALUES(end_lkwh),

// //                     generated_kwh =
// //                         generated_kwh + VALUES(generated_kwh)
// //                 `,
// //                 [
// //                     imei,
// //                     recordDate,
// //                     lastLkwh,
// //                     lkwh,
// //                     delta
// //                 ]
// //             );
// //         }


// //         await connection.commit();


// //     } catch (error) {

// //         await connection.rollback();

// //         throw error;

// //     } finally {

// //         connection.release();
// //     }
// // }


// // module.exports = {
// //     processGenerationReading
// // };













// const pool = require("../config/database");

// // =====================================================
// // DATE HELPERS
// // =====================================================

// // function toMysqlDate(date) {
// //     const year = date.getFullYear();

// //     const month = String(
// //         date.getMonth() + 1
// //     ).padStart(2, "0");

// //     const day = String(
// //         date.getDate()
// //     ).padStart(2, "0");

// //     return `${year}-${month}-${day}`;
// // }

// // function getMonthKey(date) {
// //     return (
// //         `${date.getFullYear()}-` +
// //         `${String(
// //             date.getMonth() + 1
// //         ).padStart(2, "0")}-01`
// //     );
// // }

// // function getYearKey(date) {
// //     return `${date.getFullYear()}-01-01`;
// // }



// // =====================================================
// // IST DATE HELPERS
// // =====================================================

// const IST_OFFSET_MS = 330 * 60 * 1000;

// function toMysqlDate(date) {

//     const istDate = new Date(
//         date.getTime() + IST_OFFSET_MS
//     );

//     return istDate.toISOString().slice(0, 10);
// }

// function getMonthKey(date) {

//     return `${toMysqlDate(date).slice(0, 7)}-01`;

// }

// function getYearKey(date) {

//     return `${toMysqlDate(date).slice(0, 4)}-01-01`;

// }
// // =====================================================
// // PROCESS GENERATION READING
// // =====================================================

// async function processGenerationReading(
//     imei,
//     currentLkwh,
//     recordedAt = new Date()
// ) {


//     if (
//     !imei ||
//     (
//         typeof currentLkwh !== "number" &&
//         typeof currentLkwh !== "string"
//     ) ||
//     (
//         typeof currentLkwh === "string" &&
//         currentLkwh.trim() === ""
//     )
// ) {
//     return;
// }

// const lkwh = Number(currentLkwh);

// if (
//     !Number.isFinite(lkwh) ||
//     lkwh < 0
// ) {
//     return;
// }
//     // const lkwh = Number(currentLkwh);

//     // if (
//     //     !imei ||
//     //     currentLkwh === null ||
//     //     currentLkwh === undefined ||
//     //     currentLkwh === "" ||
//     //     !Number.isFinite(lkwh) ||
//     //     lkwh < 0
//     // ) {
//     //     return;
//     // }

//     const readingDate = new Date(recordedAt);

//     if (Number.isNaN(readingDate.getTime())) {
//         return;
//     }

//     const recordDate = toMysqlDate(readingDate);
//     const monthKey = getMonthKey(readingDate);
//     const yearKey = getYearKey(readingDate);

//     const connection = await pool.getConnection();

//     try {
//         await connection.beginTransaction();

//         // =====================================================
//         // LOCK CURRENT GENERATION STATE
//         // =====================================================

//         // const [stateRows] = await connection.execute(
//         //     `
//         //     SELECT
//         //         current_lkwh,
//         //         last_lkwh,
//         //         today_generated_kwh,
//         //         month_generated_kwh,
//         //         continuous_generation_kwh,

//         //         DATE_FORMAT(
//         //             state_date,
//         //             '%Y-%m-%d'
//         //         ) AS state_date,

//         //         DATE_FORMAT(
//         //             state_month,
//         //             '%Y-%m-%d'
//         //         ) AS state_month,

//         //         last_reading_at

//         //     FROM generation_state

//         //     WHERE imei = ?

//         //     FOR UPDATE
//         //     `,
//         //     [imei]
//         // );




//         const [stateRows] = await connection.execute(
//     `
//     SELECT
//         current_lkwh,
//         last_lkwh,
//         today_generated_kwh,
//         month_generated_kwh,
//         year_generated_kwh,
//         continuous_generation_kwh,

//         DATE_FORMAT(
//             state_date,
//             '%Y-%m-%d'
//         ) AS state_date,

//         DATE_FORMAT(
//             state_month,
//             '%Y-%m-%d'
//         ) AS state_month,

//         DATE_FORMAT(
//             state_year,
//             '%Y-%m-%d'
//         ) AS state_year,

//         last_reading_at

//     FROM generation_state

//     WHERE imei = ?

//     FOR UPDATE
//     `,
//     [imei]
// );

//         // =====================================================
//         // FIRST READING
//         // =====================================================

//         if (stateRows.length === 0) {
//             /*
//              * Preserve the existing initialization behavior:
//              *
//              * The first LKWH reading becomes the baseline.
//              *
//              * Continuous generation starts at the current
//              * cumulative LKWH value.
//              *
//              * Today and Month generation start at zero.
//              */

//             // await connection.execute(
//             //     `
//             //     INSERT INTO generation_state
//             //     (
//             //         imei,
//             //         current_lkwh,
//             //         last_lkwh,
//             //         today_generated_kwh,
//             //         month_generated_kwh,
//             //         continuous_generation_kwh,
//             //         state_date,
//             //         state_month,
//             //         last_reading_at
//             //     )

//             //     VALUES (?, ?, ?, 0, 0, ?, ?, ?, ?)
//             //     `,
//             //     [
//             //         imei,
//             //         lkwh,
//             //         lkwh,
//             //         lkwh,
//             //         recordDate,
//             //         monthKey,
//             //         readingDate
//             //     ]
//             // );



//             await connection.execute(
//     `
//     INSERT INTO generation_state
//     (
//         imei,
//         current_lkwh,
//         last_lkwh,
//         today_generated_kwh,
//         month_generated_kwh,
//         year_generated_kwh,
//         continuous_generation_kwh,
//         state_date,
//         state_month,
//         state_year,
//         last_reading_at
//     )

//     VALUES (?, ?, ?, 0, 0, 0, ?, ?, ?, ?, ?)
//     `,
//     [
//         imei,
//         lkwh,
//         lkwh,
//         lkwh,
//         recordDate,
//         monthKey,
//         yearKey,
//         readingDate
//     ]
// );

//             // Establish today's initial baseline.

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

//                     end_lkwh = VALUES(end_lkwh)
//                 `,
//                 [
//                     imei,
//                     recordDate,
//                     lkwh,
//                     lkwh
//                 ]
//             );

//                         // =====================================================
// // INITIALIZE FIRST VALID ENERGY TIMESTAMP
// // =====================================================

// await connection.execute(
//     `
//     UPDATE devices

//     SET first_energy_at = ?

//     WHERE imei = ?
//       AND first_energy_at IS NULL
//     `,
//     [
//         readingDate,
//         imei
//     ]
// );

//             await connection.commit();
//             return;
//         }

//         // =====================================================
//         // EXISTING STATE
//         // =====================================================

//         const state = stateRows[0];

//         // const lastLkwh = Number(state.last_lkwh);
//         const lastLkwh =
//     state.last_lkwh === null ||
//     state.last_lkwh === undefined ||
//     String(state.last_lkwh).trim() === ""

//         ? null

//         : Number(state.last_lkwh);

//         let todayGenerated =
//             Number(state.today_generated_kwh) || 0;

//         let monthGenerated =
//             Number(state.month_generated_kwh) || 0;
        
//             let yearGenerated =
//     Number(state.year_generated_kwh) || 0;

//         let continuousGeneration =
//             Number(state.continuous_generation_kwh) || 0;

//         const previousDate = state.state_date || null;
//         const previousMonth = state.state_month || null;
//         const previousYear = state.state_year || null;

//         // =====================================================
//         // REJECT INVALID OR OUT-OF-ORDER READINGS
//         // =====================================================

//         // if (
//         //     state.last_reading_at &&
//         //     readingDate.getTime() <
//         //         new Date(state.last_reading_at).getTime()
//         // ) {
//         //     console.warn(
//         //         `Out-of-order generation reading ignored: ${imei}`
//         //     );

//         //     await connection.rollback();
//         //     return;
//         // }


//         if (
//     state.last_reading_at &&
//     readingDate.getTime() <=
//         new Date(state.last_reading_at).getTime()
// ) {

//     console.warn(
//         `Duplicate or out-of-order generation reading ignored: ${imei}`
//     );

//     await connection.rollback();

//     return;
// }


//         if (
//     lastLkwh === null ||
//     !Number.isFinite(lastLkwh) ||
//     lastLkwh < 0
// ) {

//     console.warn(
//         `Invalid previous LKWH for device ${imei}`
//     );

//     await connection.rollback();

//     return;
// }

//         // if (!Number.isFinite(lastLkwh)) {
//         //     console.warn(
//         //         `Invalid previous LKWH for device ${imei}`
//         //     );

//         //     await connection.rollback();
//         //     return;
//         // }

//         // if (lkwh < lastLkwh) {
//         //     console.warn(
//         //         `Unexpected LKWH decrease for ${imei}`,
//         //         {
//         //             previous: lastLkwh,
//         //             current: lkwh
//         //         }
//         //     );

//         //     // Do not replace the previous baseline.
//         //     await connection.rollback();
//         //     return;
//         // }

//         // =====================================================
// // DETECT COUNTER RESET
// // =====================================================

// const counterReset = lkwh < lastLkwh;

// if (counterReset) {

//     console.warn(
//         `LKWH counter decrease detected for ${imei}`,
//         {
//             previous: lastLkwh,
//             current: lkwh
//         }
//     );

// }

//         // =====================================================
//         // AUTOMATIC DAY AND MONTH ROLLOVER
//         // =====================================================

//         const newDay = previousDate !== recordDate;
//         const newMonth = previousMonth !== monthKey;
//         const newYear = previousYear !== yearKey;


//         if (newDay) {
//             todayGenerated = 0;
//         }

//         if (newMonth) {
//             monthGenerated = 0;
//         }
//         if (newYear) {
//     yearGenerated = 0;
// }

//         // =====================================================
//         // CALCULATE GENERATION
//         // =====================================================

//         // const delta = lkwh - lastLkwh;

//         // =====================================================
// // CALCULATE POSITIVE GENERATION DELTA
// // =====================================================

// const delta = Math.max(
//     0,
//     lkwh - lastLkwh
// );

//         todayGenerated += delta;
//         monthGenerated += delta;
//         yearGenerated += delta;
//         continuousGeneration += delta;

//         // =====================================================
//         // UPDATE GENERATION STATE
//         // =====================================================

//         // await connection.execute(
//         //     `
//         //     UPDATE generation_state

//         //     SET
//         //         current_lkwh = ?,
//         //         last_lkwh = ?,
//         //         today_generated_kwh = ?,
//         //         month_generated_kwh = ?,
//         //         continuous_generation_kwh = ?,
//         //         state_date = ?,
//         //         state_month = ?,
//         //         last_reading_at = ?

//         //     WHERE imei = ?
//         //     `,
//         //     [
//         //         lkwh,
//         //         lkwh,
//         //         todayGenerated,
//         //         monthGenerated,
//         //         continuousGeneration,
//         //         recordDate,
//         //         monthKey,
//         //         readingDate,
//         //         imei
//         //     ]
//         //);

//         await connection.execute(
//     `
//     UPDATE generation_state

//     SET
//         current_lkwh = ?,
//         last_lkwh = ?,
//         today_generated_kwh = ?,
//         month_generated_kwh = ?,
//         year_generated_kwh = ?,
//         continuous_generation_kwh = ?,
//         state_date = ?,
//         state_month = ?,
//         state_year = ?,
//         last_reading_at = ?

//     WHERE imei = ?
//     `,
//     [
//         lkwh,
//         lkwh,
//         todayGenerated,
//         monthGenerated,
//         yearGenerated,
//         continuousGeneration,
//         recordDate,
//         monthKey,
//         yearKey,
//         readingDate,
//         imei
//     ]
// );

//         // =====================================================
//         // UPDATE DAILY ENERGY
//         // =====================================================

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

//                     end_lkwh = VALUES(end_lkwh),

//                     generated_kwh = VALUES(generated_kwh)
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

//                     end_lkwh = VALUES(end_lkwh),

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



















// #OLD CODE


// const pool = require("../config/database");

// const {
//     toValidEnergy,
//     roundEnergy,
//     evaluateGenerationReading
// } = require("../utils/generationCounter");


// // =====================================================
// // IST DATE HELPERS
// // =====================================================

// const IST_OFFSET_MS = 330 * 60 * 1000;

// function toMysqlDate(date) {

//     const istDate = new Date(
//         date.getTime() + IST_OFFSET_MS
//     );

//     return istDate.toISOString().slice(0, 10);

// }

// function getMonthKey(date) {

//     return `${toMysqlDate(date).slice(0, 7)}-01`;

// }

// function getYearKey(date) {

//     return `${toMysqlDate(date).slice(0, 4)}-01-01`;

// }


// // =====================================================
// // PROCESS GENERATION READING
// // =====================================================

// async function processGenerationReading(
//     imei,
//     currentLkwh,
//     recordedAt = new Date()
// ) {

//     // =================================================
//     // VALIDATE INCOMING ENERGY
//     // =================================================

//     const lkwh = toValidEnergy(currentLkwh);

//     if (!imei || lkwh === null) {

//         return {
//             status: "INVALID_READING"
//         };

//     }


//     // =================================================
//     // VALIDATE TIMESTAMP
//     // =================================================

//     if (
//         recordedAt === null ||
//         recordedAt === "" ||
//         typeof recordedAt === "boolean"
//     ) {

//         return {
//             status: "INVALID_TIMESTAMP"
//         };

//     }

//     const readingDate = new Date(recordedAt);

//     if (
//         !Number.isFinite(
//             readingDate.getTime()
//         )
//     ) {

//         return {
//             status: "INVALID_TIMESTAMP"
//         };

//     }


//     const recordDate = toMysqlDate(readingDate);

//     const monthKey = getMonthKey(readingDate);

//     const yearKey = getYearKey(readingDate);


//     const connection = await pool.getConnection();


//     try {

//         await connection.beginTransaction();


//         // =============================================
//         // LOCK CURRENT GENERATION STATE
//         // =============================================

//         const [stateRows] =
//             await connection.execute(
//                 `
//                 SELECT

//                     current_lkwh,
//                     last_lkwh,

//                     today_generated_kwh,
//                     month_generated_kwh,
//                     year_generated_kwh,
//                     continuous_generation_kwh,

//                     DATE_FORMAT(
//                         state_date,
//                         '%Y-%m-%d'
//                     ) AS state_date,

//                     DATE_FORMAT(
//                         state_month,
//                         '%Y-%m-%d'
//                     ) AS state_month,

//                     DATE_FORMAT(
//                         state_year,
//                         '%Y-%m-%d'
//                     ) AS state_year,

//                     last_reading_at,

//                     reset_candidate_count,
//                     reset_candidate_start_lkwh,
//                     reset_candidate_last_lkwh,
//                     reset_candidate_at

//                 FROM generation_state

//                 WHERE imei = ?

//                 FOR UPDATE
//                 `,
//                 [imei]
//             );


//         // =============================================
//         // FIRST READING
//         // =============================================

//         if (stateRows.length === 0) {

//             await connection.execute(
//                 `
//                 INSERT INTO generation_state
//                 (
//                     imei,
//                     current_lkwh,
//                     last_lkwh,

//                     today_generated_kwh,
//                     month_generated_kwh,
//                     year_generated_kwh,
//                     continuous_generation_kwh,

//                     state_date,
//                     state_month,
//                     state_year,

//                     last_reading_at
//                 )

//                 VALUES (
//                     ?, ?, ?,
//                     0, 0, 0, ?,
//                     ?, ?, ?, ?
//                 )
//                 `,
//                 [
//                     imei,
//                     lkwh,
//                     lkwh,

//                     lkwh,

//                     recordDate,
//                     monthKey,
//                     yearKey,

//                     readingDate
//                 ]
//             );


//             // Establish today's initial baseline.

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

//                     end_lkwh = VALUES(end_lkwh)
//                 `,
//                 [
//                     imei,
//                     recordDate,
//                     lkwh,
//                     lkwh
//                 ]
//             );


//             // Initialize first valid energy timestamp.

//             await connection.execute(
//                 `
//                 UPDATE devices

//                 SET first_energy_at = ?

//                 WHERE imei = ?
//                   AND first_energy_at IS NULL
//                 `,
//                 [
//                     readingDate,
//                     imei
//                 ]
//             );


//             await connection.commit();


//             return {

//                 status: "INITIALIZED",

//                 acceptedLkwh: lkwh,

//                 delta: 0

//             };

//         }


//         // =============================================
//         // EXISTING STATE
//         // =============================================

//         const state = stateRows[0];


//         // =============================================
//         // REJECT DUPLICATE / OUT-OF-ORDER READINGS
//         // =============================================

//         if (state.last_reading_at) {

//             const lastReadingTime = new Date(
//                 state.last_reading_at
//             ).getTime();

//             if (
//                 !Number.isFinite(lastReadingTime) ||
//                 readingDate.getTime() <=
//                     lastReadingTime
//             ) {

//                 await connection.rollback();

//                 return {
//                     status: "STALE_READING"
//                 };

//             }

//         }


//         // =============================================
//         // VALIDATE EXISTING BASELINE
//         // =============================================

//         const lastLkwh = toValidEnergy(
//             state.last_lkwh
//         );

//         if (lastLkwh === null) {

//             console.warn(
//                 `Invalid previous LKWH for ${imei}`
//             );

//             await connection.rollback();

//             return {
//                 status: "INVALID_BASELINE"
//             };

//         }


//         // =============================================
//         // EVALUATE GENERATION COUNTER
//         // =============================================

//         const result = evaluateGenerationReading(
//             state,
//             lkwh,
//             readingDate
//         );


//         const {
//             status,
//             acceptedLkwh,
//             delta,
//             candidate
//         } = result;


//         // =============================================
//         // RESET STILL AWAITING CONFIRMATION
//         //
//         // IMPORTANT:
//         //
//         // Do not change accepted LKWH.
//         // Do not change generation totals.
//         // Do not update daily_energy.
//         //
//         // Only persist candidate information and
//         // the latest processed reading timestamp.
//         // =============================================

//         if (status === "RESET_PENDING") {

//             await connection.execute(
//                 `
//                 UPDATE generation_state

//                 SET

//                     reset_candidate_count = ?,

//                     reset_candidate_start_lkwh = ?,

//                     reset_candidate_last_lkwh = ?,

//                     reset_candidate_at = ?,

//                     last_reading_at = ?

//                 WHERE imei = ?
//                 `,
//                 [
//                     candidate.count,

//                     candidate.startLkwh,

//                     candidate.lastLkwh,

//                     candidate.startedAt,

//                     readingDate,

//                     imei
//                 ]
//             );


//             await connection.commit();


//             console.warn(
//                 `LKWH reset candidate for ${imei}`,
//                 {
//                     baseline: lastLkwh,
//                     incoming: lkwh,
//                     count: candidate.count
//                 }
//             );


//             return result;

//         }


//         // =============================================
//         // LOAD EXISTING GENERATION TOTALS
//         // =============================================

//         let todayGenerated =
//             Number(state.today_generated_kwh) || 0;

//         let monthGenerated =
//             Number(state.month_generated_kwh) || 0;

//         let yearGenerated =
//             Number(state.year_generated_kwh) || 0;

//         let continuousGeneration =
//             Number(
//                 state.continuous_generation_kwh
//             ) || 0;


//         // =============================================
//         // AUTOMATIC CALENDAR ROLLOVER
//         // =============================================

//         const newDay =
//             state.state_date !== recordDate;

//         const newMonth =
//             state.state_month !== monthKey;

//         const newYear =
//             state.state_year !== yearKey;


//         if (newDay) {

//             todayGenerated = 0;

//         }

//         if (newMonth) {

//             monthGenerated = 0;

//         }

//         if (newYear) {

//             yearGenerated = 0;

//         }


//         // =============================================
//         // APPLY VERIFIED GENERATION
//         // =============================================

//         todayGenerated = roundEnergy(
//             todayGenerated + delta
//         );

//         monthGenerated = roundEnergy(
//             monthGenerated + delta
//         );

//         yearGenerated = roundEnergy(
//             yearGenerated + delta
//         );

//         continuousGeneration = roundEnergy(
//             continuousGeneration + delta
//         );


//         // =============================================
//         // UPDATE ACCEPTED GENERATION STATE
//         // =============================================

//         await connection.execute(
//             `
//             UPDATE generation_state

//             SET

//                 current_lkwh = ?,
//                 last_lkwh = ?,

//                 today_generated_kwh = ?,
//                 month_generated_kwh = ?,
//                 year_generated_kwh = ?,

//                 continuous_generation_kwh = ?,

//                 state_date = ?,
//                 state_month = ?,
//                 state_year = ?,

//                 last_reading_at = ?,

//                 reset_candidate_count = 0,

//                 reset_candidate_start_lkwh = NULL,

//                 reset_candidate_last_lkwh = NULL,

//                 reset_candidate_at = NULL

//             WHERE imei = ?
//             `,
//             [
//                 acceptedLkwh,
//                 acceptedLkwh,

//                 todayGenerated,
//                 monthGenerated,
//                 yearGenerated,

//                 continuousGeneration,

//                 recordDate,
//                 monthKey,
//                 yearKey,

//                 readingDate,

//                 imei
//             ]
//         );


//         // =============================================
//         // DETERMINE DAILY BASELINE
//         // =============================================

//         const dailyStartLkwh =

//             status === "RESET_CONFIRMED"

//                 ? Number(
//                     state.reset_candidate_start_lkwh
//                 )

//                 : lastLkwh;


//         // =============================================
//         // UPDATE DAILY ENERGY
//         //
//         // Preserve existing daily generation.
//         // Only add newly verified generation.
//         // =============================================

//         await connection.execute(
//             `
//             INSERT INTO daily_energy
//             (
//                 imei,
//                 record_date,
//                 start_lkwh,
//                 end_lkwh,
//                 generated_kwh
//             )

//             VALUES (?, ?, ?, ?, ?)

//             ON DUPLICATE KEY UPDATE

//                 end_lkwh = VALUES(end_lkwh),

//                 generated_kwh =
//                     generated_kwh +
//                     VALUES(generated_kwh)
//             `,
//             [
//                 imei,
//                 recordDate,
//                 dailyStartLkwh,
//                 acceptedLkwh,
//                 delta
//             ]
//         );


//         // =============================================
//         // COMMIT TRANSACTION
//         // =============================================

//         await connection.commit();


//         if (status === "RESET_CONFIRMED") {

//             console.warn(
//                 `LKWH reset confirmed for ${imei}`,
//                 {
//                     previousBaseline: lastLkwh,

//                     resetStart:
//                         state.reset_candidate_start_lkwh,

//                     newBaseline: acceptedLkwh,

//                     recoveredGeneration: delta
//                 }
//             );

//         }


//         if (status === "RESET_CANCELLED") {

//             console.log(
//                 `False LKWH reset cancelled for ${imei}`,
//                 {
//                     preservedBaseline: lastLkwh,

//                     incoming: lkwh,

//                     delta
//                 }
//             );

//         }


//         return result;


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

// #OLD CODE





const pool = require("../config/database");

const {
    toValidEnergy,
    roundEnergy,
    evaluateGenerationReading
} = require("../utils/generationCounter");


// =====================================================
// IST DATE HELPERS
// =====================================================

const IST_OFFSET_MS = 330 * 60 * 1000;


function toMysqlDate(date) {

    const istDate = new Date(
        date.getTime() + IST_OFFSET_MS
    );

    return istDate.toISOString().slice(0, 10);

}


function getMonthKey(date) {

    return `${toMysqlDate(date).slice(0, 7)}-01`;

}


function getYearKey(date) {

    return `${toMysqlDate(date).slice(0, 4)}-01-01`;

}


// =====================================================
// PROCESS GENERATION READING
// =====================================================

async function processOnce(
    invSerial,
    lkwh,
    readingDate
) {

    const recordDate = toMysqlDate(readingDate);

    const monthKey = getMonthKey(readingDate);

    const yearKey = getYearKey(readingDate);


    const connection = await pool.getConnection();


    try {

        await connection.beginTransaction();


        // =============================================
        // LOCK INVERTER MASTER
        //
        // Prevents two concurrent first readings
        // from initializing the same inverter.
        // =============================================

        const [inverterRows] =
            await connection.execute(
                `
                SELECT inv_serial

                FROM inverters

                WHERE inv_serial = ?

                FOR UPDATE
                `,
                [invSerial]
            );


        if (
            inverterRows.length !== 1 ||
            inverterRows[0].inv_serial !== invSerial
        ) {

            await connection.rollback();

            return {
                status: "UNKNOWN_INVERTER"
            };

        }


        // =============================================
        // LOCK CURRENT GENERATION STATE
        // =============================================

        const [stateRows] =
            await connection.execute(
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

                    last_reading_at,

                    reset_candidate_count,
                    reset_candidate_start_lkwh,
                    reset_candidate_last_lkwh,
                    reset_candidate_at

                FROM generation_state

                WHERE inv_serial = ?

                FOR UPDATE
                `,
                [invSerial]
            );


        // =============================================
        // FIRST VALID ENERGY READING
        // =============================================

        if (stateRows.length === 0) {

            await connection.execute(
                `
                INSERT INTO generation_state
                (
                    inv_serial,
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

                VALUES (
                    ?, ?, ?,
                    0, 0, 0, ?,
                    ?, ?, ?, ?
                )
                `,
                [
                    invSerial,
                    lkwh,
                    lkwh,

                    lkwh,

                    recordDate,
                    monthKey,
                    yearKey,

                    readingDate
                ]
            );


            // Establish the initial daily baseline.

            await connection.execute(
                `
                INSERT INTO daily_energy
                (
                    inv_serial,
                    record_date,
                    start_lkwh,
                    end_lkwh,
                    generated_kwh
                )

                VALUES (?, ?, ?, ?, 0)
                `,
                [
                    invSerial,
                    recordDate,
                    lkwh,
                    lkwh
                ]
            );


            // Save first valid energy timestamp
            // in the inverter master table.

            await connection.execute(
                `
                UPDATE inverters

                SET first_energy_at =
                    LEAST(
                        COALESCE(first_energy_at, ?),
                        ?
                    )

                WHERE inv_serial = ?
                `,
                [
                    readingDate,
                    readingDate,
                    invSerial
                ]
            );


            await connection.commit();


            return {

                status: "INITIALIZED",

                acceptedLkwh: lkwh,

                delta: 0

            };

        }


        // =============================================
        // EXISTING GENERATION STATE
        // =============================================

        const state = stateRows[0];


        // =============================================
        // REJECT DUPLICATE / OUT-OF-ORDER RECEIPT TIMES
        // =============================================

        if (state.last_reading_at) {

            const lastReadingTime = new Date(
                state.last_reading_at
            ).getTime();


            if (
                !Number.isFinite(lastReadingTime) ||
                readingDate.getTime() <= lastReadingTime
            ) {

                await connection.rollback();

                return {
                    status: "STALE_READING"
                };

            }

        }


        // =============================================
        // VALIDATE EXISTING BASELINE
        // =============================================

        const lastLkwh = toValidEnergy(
            state.last_lkwh
        );


        if (lastLkwh === null) {

            console.warn(
                `Invalid previous LKWH for ${invSerial}`
            );

            await connection.rollback();

            return {
                status: "INVALID_BASELINE"
            };

        }


        // =============================================
        // EVALUATE GENERATION COUNTER
        // =============================================

        const result = evaluateGenerationReading(
            state,
            lkwh,
            readingDate
        );


        const {
            status,
            acceptedLkwh,
            delta,
            candidate
        } = result;


        // =============================================
        // RESET STILL AWAITING CONFIRMATION
        // =============================================

        if (status === "RESET_PENDING") {

            await connection.execute(
                `
                UPDATE generation_state

                SET

                    reset_candidate_count = ?,

                    reset_candidate_start_lkwh = ?,

                    reset_candidate_last_lkwh = ?,

                    reset_candidate_at = ?,

                    last_reading_at = ?

                WHERE inv_serial = ?
                `,
                [
                    candidate.count,

                    candidate.startLkwh,

                    candidate.lastLkwh,

                    candidate.startedAt,

                    readingDate,

                    invSerial
                ]
            );


            await connection.commit();


            console.warn(
                `LKWH reset candidate for ${invSerial}`,
                {
                    baseline: lastLkwh,
                    incoming: lkwh,
                    count: candidate.count
                }
            );


            return result;

        }


        // =============================================
        // LOAD EXISTING GENERATION TOTALS
        // =============================================

        let todayGenerated =
            Number(state.today_generated_kwh) || 0;

        let monthGenerated =
            Number(state.month_generated_kwh) || 0;

        let yearGenerated =
            Number(state.year_generated_kwh) || 0;

        let continuousGeneration =
            Number(
                state.continuous_generation_kwh
            ) || 0;


        // =============================================
        // AUTOMATIC CALENDAR ROLLOVER
        // =============================================

        const newDay =
            state.state_date !== recordDate;

        const newMonth =
            state.state_month !== monthKey;

        const newYear =
            state.state_year !== yearKey;


        if (newDay) {

            todayGenerated = 0;

        }


        if (newMonth) {

            monthGenerated = 0;

        }


        if (newYear) {

            yearGenerated = 0;

        }


        // =============================================
        // APPLY VERIFIED GENERATION
        // =============================================

        todayGenerated = roundEnergy(
            todayGenerated + delta
        );

        monthGenerated = roundEnergy(
            monthGenerated + delta
        );

        yearGenerated = roundEnergy(
            yearGenerated + delta
        );

        continuousGeneration = roundEnergy(
            continuousGeneration + delta
        );


        // =============================================
        // UPDATE ACCEPTED GENERATION STATE
        // =============================================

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

                last_reading_at = ?,

                reset_candidate_count = 0,

                reset_candidate_start_lkwh = NULL,

                reset_candidate_last_lkwh = NULL,

                reset_candidate_at = NULL

            WHERE inv_serial = ?
            `,
            [
                acceptedLkwh,
                acceptedLkwh,

                todayGenerated,
                monthGenerated,
                yearGenerated,

                continuousGeneration,

                recordDate,
                monthKey,
                yearKey,

                readingDate,

                invSerial
            ]
        );


        // =============================================
        // DETERMINE DAILY BASELINE
        // =============================================

        const dailyStartLkwh =

            status === "RESET_CONFIRMED"

                ? Number(
                    state.reset_candidate_start_lkwh
                )

                : lastLkwh;


        // =============================================
        // UPDATE DAILY ENERGY
        // =============================================

        await connection.execute(
            `
            INSERT INTO daily_energy
            (
                inv_serial,
                record_date,
                start_lkwh,
                end_lkwh,
                generated_kwh
            )

            VALUES (?, ?, ?, ?, ?)

            ON DUPLICATE KEY UPDATE

                end_lkwh = VALUES(end_lkwh),

                generated_kwh =
                    generated_kwh +
                    VALUES(generated_kwh)
            `,
            [
                invSerial,
                recordDate,
                dailyStartLkwh,
                acceptedLkwh,
                delta
            ]
        );


        // =============================================
        // COMMIT TRANSACTION
        // =============================================

        await connection.commit();


        if (status === "RESET_CONFIRMED") {

            console.warn(
                `LKWH reset confirmed for ${invSerial}`,
                {
                    previousBaseline: lastLkwh,

                    resetStart:
                        state.reset_candidate_start_lkwh,

                    newBaseline: acceptedLkwh,

                    recoveredGeneration: delta
                }
            );

        }


        if (status === "RESET_CANCELLED") {

            console.log(
                `False LKWH reset cancelled for ${invSerial}`,
                {
                    preservedBaseline: lastLkwh,

                    incoming: lkwh,

                    delta
                }
            );

        }


        return result;


    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();

    }

}


// =====================================================
// MAIN GENERATION FUNCTION
// =====================================================

async function processGenerationReading(
    invSerial,
    currentLkwh,
    recordedAt = new Date()
) {


    // =============================================
    // VALIDATE INCOMING ENERGY AND INVERTER SERIAL
    // =============================================

    const lkwh = toValidEnergy(currentLkwh);


    if (
        typeof invSerial !== "string" ||
        !/^[A-Z0-9]{1,50}$/.test(invSerial) ||
        lkwh === null
    ) {

        return {
            status: "INVALID_READING"
        };

    }


    // =============================================
    // VALIDATE TIMESTAMP
    // =============================================

    if (
        recordedAt === null ||
        recordedAt === "" ||
        typeof recordedAt === "boolean"
    ) {

        return {
            status: "INVALID_TIMESTAMP"
        };

    }


    const readingDate = new Date(recordedAt);


    if (
        !Number.isFinite(readingDate.getTime())
    ) {

        return {
            status: "INVALID_TIMESTAMP"
        };

    }


    // =============================================
    // PROCESS READING WITH DATABASE LOCK RETRY
    // =============================================

    for (
        let attempt = 0;
        attempt < 3;
        attempt++
    ) {

        try {

            return await processOnce(
                invSerial,
                lkwh,
                readingDate
            );

        } catch (error) {

            const retryable = [
                "ER_LOCK_DEADLOCK",
                "ER_LOCK_WAIT_TIMEOUT"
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

    processGenerationReading

};