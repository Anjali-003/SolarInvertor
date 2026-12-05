// const pool = require("../config/database");
// const { decrypt } = require("../utils/encryption");


// // =====================================================
// // CSV VALUE ESCAPE
// // =====================================================

// function csvValue(value) {
//     if (value === null || value === undefined) {
//         return "";
//     }

//     const text = String(value);
//     const escaped = text.replace(/"/g, '""');

//     if (
//         escaped.includes(",") ||
//         escaped.includes('"') ||
//         escaped.includes("\n")
//     ) {
//         return `"${escaped}"`;
//     }

//     return escaped;
// }


// // =====================================================
// // MYSQL DATETIME FORMAT
// // =====================================================

// function toMysqlDateTime(date) {
//     const year = date.getFullYear();

//     const month =
//         String(date.getMonth() + 1)
//             .padStart(2, "0");

//     const day =
//         String(date.getDate())
//             .padStart(2, "0");

//     const hours =
//         String(date.getHours())
//             .padStart(2, "0");

//     const minutes =
//         String(date.getMinutes())
//             .padStart(2, "0");

//     const seconds =
//         String(date.getSeconds())
//             .padStart(2, "0");

//     return (
//         `${year}-${month}-${day} ` +
//         `${hours}:${minutes}:${seconds}`
//     );
// }


// // =====================================================
// // CSV DATE FORMAT
// //
// // 31-08-2026.23:56:10
// // =====================================================

// function formatReportDate(dateValue) {

//     if (!dateValue) {
//         return "";
//     }

//     const date = new Date(dateValue);

//     if (Number.isNaN(date.getTime())) {
//         return "";
//     }

//     const day =
//         String(date.getDate())
//             .padStart(2, "0");

//     const month =
//         String(date.getMonth() + 1)
//             .padStart(2, "0");

//     const year =
//         date.getFullYear();

//     const hour =
//         String(date.getHours())
//             .padStart(2, "0");

//     const minute =
//         String(date.getMinutes())
//             .padStart(2, "0");

//     const second =
//         String(date.getSeconds())
//             .padStart(2, "0");

//     return (
//         `${day}-${month}-${year}.` +
//         `${hour}:${minute}:${second}`
//     );
// }


// // =====================================================
// // DECRYPT MESSAGE
// // =====================================================

// function parseMessage(row) {

//     if (
//         row.iv &&
//         row.auth_tag
//     ) {

//         const decrypted =
//             decrypt(
//                 row.payload,
//                 row.iv,
//                 row.auth_tag
//             );

//         return JSON.parse(
//             decrypted
//         );
//     }

//     return JSON.parse(
//         row.payload
//     );
// }


// // =====================================================
// // DOWNLOAD DAILY INVERTER REPORT
// // =====================================================

// exports.downloadInverterReport =
// async (req, res) => {

//     try {

//         // =============================================
//         // USER
//         // =============================================

//         const userId =
//             req.user?.id;

//         if (!userId) {
//             return res.status(401).json({
//                 error: "Unauthorized"
//             });
//         }


//         // =============================================
//         // INPUT
//         // =============================================

//         const deviceId =
//             Number(
//                 req.query.device_id
//             );

//         const startRaw =
//             req.query.start;

//         const endRaw =
//             req.query.end;


//         if (
//             !Number.isInteger(deviceId) ||
//             deviceId <= 0
//         ) {
//             return res.status(400).json({
//                 error: "Invalid device_id"
//             });
//         }


//         if (!startRaw || !endRaw) {
//             return res.status(400).json({
//                 error:
//                     "Start and end date are required"
//             });
//         }


//         const requestedStart =
//             new Date(startRaw);

//         const requestedEnd =
//             new Date(endRaw);


//         if (
//             Number.isNaN(
//                 requestedStart.getTime()
//             ) ||
//             Number.isNaN(
//                 requestedEnd.getTime()
//             )
//         ) {
//             return res.status(400).json({
//                 error:
//                     "Invalid start or end date"
//             });
//         }


//         if (
//             requestedStart >=
//             requestedEnd
//         ) {
//             return res.status(400).json({
//                 error:
//                     "End date must be after start date"
//             });
//         }


//         // =============================================
//         // VERIFY USER OWNS DEVICE
//         // =============================================

//         const [deviceRows] =
//             await pool.execute(
//                 `
//                 SELECT
//                     d.id,
//                     d.imei,
//                     d.solution,
//                     d.device_version,
//                     ud.location

//                 FROM user_devices ud

//                 INNER JOIN devices d
//                     ON d.id = ud.device_id

//                 WHERE
//                     ud.user_id = ?
//                     AND d.id = ?

//                 LIMIT 1
//                 `,
//                 [
//                     userId,
//                     deviceId
//                 ]
//             );


//         if (
//             deviceRows.length === 0
//         ) {
//             return res.status(403).json({
//                 error:
//                     "You do not have access to this device"
//             });
//         }


//         const device =
//             deviceRows[0];

//         const imei =
//             device.imei;


//         // =============================================
//         // FIRST AVAILABLE MESSAGE
//         // =============================================

//         const [firstRows] =
//             await pool.execute(
//                 `
//                 SELECT
//                     created_at

//                 FROM messages

//                 WHERE imei = ?

//                 ORDER BY
//                     created_at ASC,
//                     id ASC

//                 LIMIT 1
//                 `,
//                 [imei]
//             );


//         if (
//             firstRows.length === 0
//         ) {
//             return res.status(404).json({
//                 error:
//                     "No data available for this device"
//             });
//         }


//         const firstAvailable =
//             new Date(
//                 firstRows[0].created_at
//             );


//         // =============================================
//         // EFFECTIVE START
//         //
//         // Requested start too old?
//         // Use first available message.
//         // =============================================

//         const effectiveStart =
//             requestedStart <
//             firstAvailable

//                 ? firstAvailable

//                 : requestedStart;


//         // =============================================
//         // GET ONE MESSAGE PER DAY
//         //
//         // Rule:
//         // latest available message of each day
//         //
//         // ROW_NUMBER handles duplicate timestamps too.
//         // =============================================

//         const [rows] =
//             await pool.execute(
//                 `
//                 SELECT
//                     id,
//                     payload,
//                     iv,
//                     auth_tag,
//                     created_at

//                 FROM
//                 (
//                     SELECT
//                         m.id,
//                         m.payload,
//                         m.iv,
//                         m.auth_tag,
//                         m.created_at,

//                         ROW_NUMBER() OVER (
//                             PARTITION BY
//                                 DATE(m.created_at)

//                             ORDER BY
//                                 m.created_at DESC,
//                                 m.id DESC
//                         ) AS rn

//                     FROM messages m

//                     WHERE
//                         m.imei = ?
//                         AND m.created_at >= ?
//                         AND m.created_at <= ?
//                 ) ranked

//                 WHERE rn = 1

//                 ORDER BY
//                     created_at ASC
//                 `,
//                 [
//                     imei,

//                     toMysqlDateTime(
//                         effectiveStart
//                     ),

//                     toMysqlDateTime(
//                         requestedEnd
//                     )
//                 ]
//             );


//         if (
//             rows.length === 0
//         ) {
//             return res.status(404).json({
//                 error:
//                     "No data available in the selected date range"
//             });
//         }


//         // =============================================
//         // RESPONSE HEADERS
//         // =============================================

//         const filename =
//             `inverter-data-${imei}.csv`;


//         res.setHeader(
//             "Content-Type",
//             "text/csv; charset=utf-8"
//         );

//         res.setHeader(
//             "Content-Disposition",
//             `attachment; filename="${filename}"`
//         );


//         // Excel UTF-8 support
//         res.write("\uFEFF");


//         // =============================================
//         // REPORT METADATA
//         // =============================================

//         res.write(
//             `Report Type:,inverter-data\n`
//         );

//         res.write(
//             `IMEI:,${csvValue(imei)}\n`
//         );

//         res.write(
//             `Device Type:,${csvValue(device.solution)}\n`
//         );

//         res.write(
//             `Location:,${csvValue(device.location)}\n`
//         );

//         res.write(
//             `Requested Start:,${csvValue(
//                 formatReportDate(
//                     requestedStart
//                 )
//             )}\n`
//         );

//         res.write(
//             `Actual Start:,${csvValue(
//                 formatReportDate(
//                     effectiveStart
//                 )
//             )}\n`
//         );

//         res.write(
//             `Requested End:,${csvValue(
//                 formatReportDate(
//                     requestedEnd
//                 )
//             )}\n`
//         );

//         res.write(
//             `Sampling:,Latest reading of each day\n`
//         );

//         res.write("\n");


//         // =============================================
//         // HEADERS
//         // =============================================

//         // const headers = [
//         //     "Created At (dd-MM-yyyy.HH:mm:ss)",
//         //     "Inverter Voltage (V)",
//         //     "Inverter Current (A)",
//         //     "Inverter Frequency (Hz)",
//         //     "Grid Voltage (V)",
//         //     "Grid Frequency (Hz)",
//         //     "DC Voltage (V)",
//         //     "PV Voltage (V)",
//         //     "PV Current (A)",
//         //     "PV Power (W)",
//         //     "Inv Temperature (°C)",
//         //     "Export Power (W)",
//         //     "Cumulative Gen (kWh)",
//         //     "CUF"
//         // ];


//         const headers = [
//     "Created At (dd-MM-yyyy.HH:mm:ss)",
//     "Inverter Voltage (V)",
//     "Inverter Current (A)",
//     "Grid Voltage (V)",
//     "Grid Frequency (Hz)",
//     "DC Voltage (V)",
//     "PV Voltage (V)",
//     "PV Current (A)",
//     "PV Power (W)",
//     "Inv Temperature (°C)",
//     "Export Power (W)",
//     "Cumulative Gen (kWh)"
// ];


//         res.write(
//             headers
//                 .map(csvValue)
//                 .join(",") +
//             "\n"
//         );


//         // =============================================
//         // PROCESS DAILY ROWS
//         // =============================================

//         for (
//             const row of rows
//         ) {

//             let payload;

//             try {

//                 payload =
//                     parseMessage(row);

//             } catch (err) {

//                 console.error(
//                     "REPORT MESSAGE PARSE ERROR",
//                     {
//                         messageId:
//                             row.id,

//                         error:
//                             err.message
//                     }
//                 );

//                 // Skip corrupted message
//                 continue;
//             }


       

//             let inverterVoltage = "";
//             let inverterCurrent = "";
//             // let inverterFrequency = "";

//             let gridVoltage = "";
//             let gridFrequency = "";

//             let dcVoltage = "";
//             let pvVoltage = "";
//             let pvCurrent = "";
//             let pvPower = "";

//             let temperature = "";
//             let exportPower = "";
//             let cumulativeGeneration = "";

//             let rating = null;


//                 // Adjust these mappings if your
//                 // protocol definition differs.

//                 inverterVoltage =
//                     payload?.VN ?? "";

//                 inverterCurrent =
//                     payload?.DCI1 ?? "";

//                 inverterFrequency =
//                     payload?.GFREQ ?? "";

//                 gridVoltage =
//                     payload?.VN ?? "";

//                 gridFrequency =
//                     payload?.GFREQ ?? "";

//                 dcVoltage =
//                     payload?.DCV1 ?? "";

//                 pvVoltage =
//                     payload?.PV ?? "";

//                 pvCurrent =
//                     payload?.PI ?? "";

//                 pvPower =
//                     payload?.PPOW ?? "";

//                 temperature =
//                     payload?.TEMP ?? "";

//                 exportPower =
//                     payload?.POW ?? "";

//                 cumulativeGeneration =
//                     payload?.LKWH ?? "";

//                 rating =
//                     Number(
//                         payload?.RAT
//                     );


          


//             // =========================================
//             // CUF
//             //
//             // Daily CUF cannot be calculated from a
//             // single cumulative reading alone unless
//             // we derive that day's generated energy.
//             //
//             // Leave blank for now.
//             // =========================================

//             // const cuf =
//             //     "";


//             // =========================================
//             // CSV ROW
//             // =========================================

//             // const csvRow = [

//             //     formatReportDate(
//             //         row.created_at
//             //     ),

//             //     inverterVoltage,

//             //     inverterCurrent,

//             //     inverterFrequency,

//             //     gridVoltage,

//             //     gridFrequency,

//             //     dcVoltage,

//             //     pvVoltage,

//             //     pvCurrent,

//             //     pvPower,

//             //     temperature,

//             //     exportPower,

//             //     cumulativeGeneration,

//             //     cuf
//             // ];


//             const csvRow = [

//                 formatReportDate(
//                     row.created_at
//                 ),

//                 inverterVoltage,

//                 inverterCurrent,


//                 gridVoltage,

//                 gridFrequency,

//                 dcVoltage,

//                 pvVoltage,

//                 pvCurrent,

//                 pvPower,

//                 temperature,

//                 exportPower,

//                 cumulativeGeneration,

//             ];



//             res.write(
//                 csvRow
//                     .map(csvValue)
//                     .join(",") +
//                 "\n"
//             );
//         }


//         return res.end();


//     } catch (err) {

//         console.error(
//             "INVERTER REPORT ERROR:",
//             err
//         );


//         if (
//             res.headersSent
//         ) {
//             return res.end();
//         }


//         return res.status(500).json({
//             error:
//                 "Failed to generate inverter report"
//         });
//     }
// };









//  WORKING CODE FOR DOWNLING THE FILE FOR VD5 ALONE


// const pool = require("../config/database");
// const { decrypt } = require("../utils/encryption");


// // =====================================================
// // CSV HELPERS
// // =====================================================

// function csvValue(value) {

//     if (
//         value === null ||
//         value === undefined
//     ) {
//         return "";
//     }

//     const text =
//         String(value);

//     const escaped =
//         text.replace(/"/g, '""');

//     if (
//         escaped.includes(",") ||
//         escaped.includes('"') ||
//         escaped.includes("\n")
//     ) {
//         return `"${escaped}"`;
//     }

//     return escaped;
// }


// function formatReportDate(dateValue) {

//     if (!dateValue) {
//         return "";
//     }

//     const date =
//         new Date(dateValue);

//     if (
//         Number.isNaN(
//             date.getTime()
//         )
//     ) {
//         return "";
//     }

//     const day =
//         String(date.getDate())
//             .padStart(2, "0");

//     const month =
//         String(date.getMonth() + 1)
//             .padStart(2, "0");

//     const year =
//         date.getFullYear();

//     const hour =
//         String(date.getHours())
//             .padStart(2, "0");

//     const minute =
//         String(date.getMinutes())
//             .padStart(2, "0");

//     const second =
//         String(date.getSeconds())
//             .padStart(2, "0");

//     return (
//         `${day}-${month}-${year}.` +
//         `${hour}:${minute}:${second}`
//     );
// }


// // Used for filename:
// //
// // 2026-08-31
// function formatFilenameDate(dateValue) {

//     const date =
//         new Date(dateValue);

//     const year =
//         date.getFullYear();

//     const month =
//         String(date.getMonth() + 1)
//             .padStart(2, "0");

//     const day =
//         String(date.getDate())
//             .padStart(2, "0");

//     return `${year}-${month}-${day}`;
// }


// function toMysqlDateTime(date) {

//     const year =
//         date.getFullYear();

//     const month =
//         String(date.getMonth() + 1)
//             .padStart(2, "0");

//     const day =
//         String(date.getDate())
//             .padStart(2, "0");

//     const hour =
//         String(date.getHours())
//             .padStart(2, "0");

//     const minute =
//         String(date.getMinutes())
//             .padStart(2, "0");

//     const second =
//         String(date.getSeconds())
//             .padStart(2, "0");

//     return (
//         `${year}-${month}-${day} ` +
//         `${hour}:${minute}:${second}`
//     );
// }


// // =====================================================
// // PAYLOAD
// // =====================================================

// function parsePayload(row) {

//     if (
//         row.iv &&
//         row.auth_tag
//     ) {

//         const decrypted =
//             decrypt(
//                 row.payload,
//                 row.iv,
//                 row.auth_tag
//             );

//         return JSON.parse(
//             decrypted
//         );
//     }

//     return JSON.parse(
//         row.payload
//     );
// }



// function getGenerationDateRange(
//     reportType
// ) {

//     const end =
//         new Date();

//     // End of today
//     end.setHours(
//         23,
//         59,
//         59,
//         999
//     );


//     const start =
//         new Date(end);


//     if (
//         reportType ===
//         "generation-7-days"
//     ) {

//         // Your sample:
//         // Sep 4 -> Aug 28
//         start.setDate(
//             start.getDate() - 7
//         );

//     } else if (
//         reportType ===
//         "generation-1-month"
//     ) {

//         start.setMonth(
//             start.getMonth() - 1
//         );

//     } else if (
//         reportType ===
//         "generation-3-months"
//     ) {

//         start.setMonth(
//             start.getMonth() - 3
//         );
//     }


//     start.setHours(
//         0,
//         0,
//         0,
//         0
//     );


//     return {
//         start,
//         end
//     };
// }

// // =====================================================
// // BIT HELPER
// // =====================================================

// function bitIsSet(value, bit) {

//     const number =
//         Number(value);

//     if (
//         !Number.isFinite(number)
//     ) {
//         return false;
//     }

//     return Boolean(
//         number &
//         (1 << bit)
//     );
// }


// function csvBoolean(value) {

//     return value
//         ? "TRUE"
//         : "FALSE";
// }


// // =====================================================
// // INVERTER DATA CSV
// // =====================================================

// function writeInverterReport(
//     res,
//     rows
// ) {

//     const headers = [

//         "Created At (dd-MM-yyyy.HH:mm:ss)",

//         "Inverter Voltage (V)",
//         "Inverter Current (A)",

//         "Grid Voltage (V)",
//         "Grid Frequency (Hz)",

//         "DC Voltage (V)",

//         "PV Voltage (V)",
//         "PV Current (A)",
//         "PV Power (W)",

//         "Inv Temperature (°C)",

//         "Export Power (W)",

//         "Cumulative Gen (kWh)"
//     ];


//     res.write(
//         headers
//             .map(csvValue)
//             .join(",") +
//         "\n"
//     );


//     for (
//         const row
//         of rows
//     ) {

//         let payload;

//         try {

//             payload =
//                 parsePayload(row);

//         } catch (err) {

//             console.error(
//                 "REPORT PAYLOAD ERROR:",
//                 row.id,
//                 err.message
//             );

//             continue;
//         }


//         // -------------------------------------------------
//         // Current mapping only.
//         //
//         // No VD=5 / VD=7 branching yet.
//         // -------------------------------------------------

//         const csvRow = [

//             formatReportDate(
//                 row.created_at
//             ),

//             payload?.VN ?? "",
//             payload?.DCI1 ?? "",

//             payload?.VN ?? "",
//             payload?.GFREQ ?? "",

//             payload?.DCV1 ?? "",

//             payload?.PV ?? "",
//             payload?.PI ?? "",
//             payload?.PPOW ?? "",

//             payload?.TEMP ?? "",

//             payload?.POW ?? "",

//             payload?.LKWH ?? ""
//         ];


//         res.write(
//             csvRow
//                 .map(csvValue)
//                 .join(",") +
//             "\n"
//         );
//     }
// }


// // =====================================================
// // FAULT CSV
// // =====================================================

// function writeFaultReport(
//     res,
//     rows
// ) {

//     const headers = [

//         "Created At (dd-MM-yyyy.HH:mm:ss)",

//         // ST1
//         "Grid Over-Voltage",
//         "Grid Under-Voltage",
//         "Grid Over-Frequency",
//         "Grid Under-Frequency",
//         "Inverter Over-Current",
//         "Inverter Current-Unbalance",
//         "Over Temperature",

//         // ST2
//         "PV Over-Voltage",
//         "PV Under-Voltage",
//         "PV Over-Current",
//         "DC Over-Voltage",
//         "DC Under-Voltage",
//         "Earth Fault",

//         // ST3
//         "IRS",
//         "GRS",
//         "PFS",

//         // Telemetry
//         "Inverter Voltage (V)",
//         "Inverter Current (A)",

//         "Grid Voltage (V)",
//         "Grid Frequency (Hz)",

//         "DC Voltage (V)",

//         "PV Voltage (V)",
//         "PV Current (A)",
//         "PV Power (W)",

//         "Inv Temperature (°C)",
//         "Export Power (W)"
//     ];


//     res.write(
//         headers
//             .map(csvValue)
//             .join(",") +
//         "\n"
//     );


//     for (
//         const row
//         of rows
//     ) {

//         let payload;

//         try {

//             payload =
//                 parsePayload(row);

//         } catch (err) {

//             console.error(
//                 "FAULT REPORT PAYLOAD ERROR:",
//                 row.id,
//                 err.message
//             );

//             continue;
//         }


//         const st1 =
//             payload?.ST1 ?? 0;

//         const st2 =
//             payload?.ST2 ?? 0;

//         const st3 =
//             payload?.ST3 ?? 0;


//         const csvRow = [

//             // =========================================
//             // CREATED AT
//             // =========================================

//             formatReportDate(
//                 row.created_at
//             ),


//             // =========================================
//             // ST1 FAULTS
//             // =========================================

//             csvBoolean(
//                 bitIsSet(st1, 0)
//             ),

//             csvBoolean(
//                 bitIsSet(st1, 1)
//             ),

//             csvBoolean(
//                 bitIsSet(st1, 2)
//             ),

//             csvBoolean(
//                 bitIsSet(st1, 3)
//             ),

//             csvBoolean(
//                 bitIsSet(st1, 4)
//             ),

//             csvBoolean(
//                 bitIsSet(st1, 5)
//             ),

//             csvBoolean(
//                 bitIsSet(st1, 6)
//             ),


//             // =========================================
//             // ST2 FAULTS
//             // =========================================

//             csvBoolean(
//                 bitIsSet(st2, 0)
//             ),

//             csvBoolean(
//                 bitIsSet(st2, 1)
//             ),

//             csvBoolean(
//                 bitIsSet(st2, 2)
//             ),

//             csvBoolean(
//                 bitIsSet(st2, 3)
//             ),

//             csvBoolean(
//                 bitIsSet(st2, 4)
//             ),

//             csvBoolean(
//                 bitIsSet(st2, 5)
//             ),


//             // =========================================
//             // ST3 STATUS
//             //
//             // bit 0 = IRS
//             // bit 1 = GRS
//             // bit 2 = intentionally NOT exported
//             // bit 3 = PFS
//             // =========================================

//             csvBoolean(
//                 bitIsSet(st3, 0)
//             ),

//             csvBoolean(
//                 bitIsSet(st3, 1)
//             ),

//             csvBoolean(
//                 bitIsSet(st3, 3)
//             ),


//             // =========================================
//             // TELEMETRY
//             // =========================================

//             payload?.VN ?? "",

//             payload?.DCI1 ?? "",

//             payload?.VN ?? "",

//             payload?.GFREQ ?? "",

//             payload?.DCV1 ?? "",

//             payload?.PV ?? "",

//             payload?.PI ?? "",

//             payload?.PPOW ?? "",

//             payload?.TEMP ?? "",

//             payload?.POW ?? ""
//         ];


//         res.write(
//             csvRow
//                 .map(csvValue)
//                 .join(",") +
//             "\n"
//         );
//     }
// }

// function mysqlDateToLocalDate(value) {

//     const [
//         year,
//         month,
//         day
//     ] =
//         String(value)
//             .slice(0, 10)
//             .split("-")
//             .map(Number);

//     return new Date(
//         year,
//         month - 1,
//         day,
//         0,
//         0,
//         0,
//         0
//     );
// }

// function formatMysqlDate(
//     date
// ) {

//     const year =
//         date.getFullYear();

//     const month =
//         String(
//             date.getMonth() + 1
//         ).padStart(
//             2,
//             "0"
//         );

//     const day =
//         String(
//             date.getDate()
//         ).padStart(
//             2,
//             "0"
//         );

//     return (
//         `${year}-${month}-${day}`
//     );
// }


// async function generateGenerationHistoryReport({
//     res,
//     imei,
//     reportType,
//     start,
//     end
// }) {

//     // =====================================================
//     // FIRST AVAILABLE CUF RECORD
//     // =====================================================

//     const [firstRows] =
//         await pool.execute(
//             `
//             SELECT
//                 record_date

//             FROM cuf_history

//             WHERE imei = ?

//             ORDER BY
//                 record_date ASC,
//                 id ASC

//             LIMIT 1
//             `,
//             [
//                 imei
//             ]
//         );


//     if (
//         firstRows.length === 0
//     ) {

//         return res
//             .status(404)
//             .json({
//                 error:
//                     "No generation history available for this device"
//             });
//     }


//     // const firstAvailableDate =
//     //     new Date(
//     //         firstRows[0].record_date
//     //     );

//     const firstAvailableDate =
//     mysqlDateToLocalDate(
//         firstRows[0].record_date
//     );

//     // Same behavior as your other report:
//     // If requested period starts before
//     // available history, begin from first record.

//     const effectiveStart =
//         start <
//         firstAvailableDate
//             ? firstAvailableDate
//             : start;


//     // =====================================================
//     // GET CUF HISTORY
//     // =====================================================

//     const [rows] =
//         await pool.execute(
//             `
//             SELECT
//                 record_date,
//                 daily_generated_kwh,
//                 cumulative_generation_kwh,
//                 daily_cuf,
//                 monthly_cuf,
//                 yearly_cuf,
//                 updated_at

//             FROM cuf_history

//             WHERE
//                 imei = ?
//                 AND record_date >= ?
//                 AND record_date <= ?

//             ORDER BY
//                 record_date ASC
//             `,
//             [
//                 imei,
//                 formatMysqlDate(
//                     effectiveStart
//                 ),
//                 formatMysqlDate(
//                     end
//                 )
//             ]
//         );


//     if (
//         rows.length === 0
//     ) {

//         return res
//             .status(404)
//             .json({
//                 error:
//                     "No generation history available for selected period"
//             });
//     }


//     // =====================================================
//     // FILE NAME
//     // =====================================================

//     const fromDate =
//         formatFilenameDate(
//             effectiveStart
//         );

//     const toDate =
//         formatFilenameDate(
//             end
//         );


//     const filename =
//         `${imei}_${reportType}_${fromDate}T${toDate}.csv`;


//     res.setHeader(
//         "Content-Type",
//         "text/csv; charset=utf-8"
//     );

//     res.setHeader(
//         "Content-Disposition",
//         `attachment; filename="${filename}"`
//     );


//     res.write(
//         "\uFEFF"
//     );


//     // =====================================================
//     // METADATA
//     // =====================================================

//     // res.write(
//     //     `Report Type:,${csvValue(reportType)}\n`
//     // );

//     // res.write(
//     //     `IMEI:,${csvValue(imei)}\n`
//     // );

//     // res.write(
//     //     `From:,${csvValue(
//     //         formatReportDate(
//     //             effectiveStart
//     //         )
//     //     )}\n`
//     // );

//     // res.write(
//     //     `To:,${csvValue(
//     //         formatReportDate(
//     //             end
//     //         )
//     //     )}\n`
//     // );


// //     res.write(
// //     `From:,${csvValue(
// //         formatFilenameDate(
// //             effectiveStart
// //         )
// //     )}\n`
// // );

// // res.write(
// //     `To:,${csvValue(
// //         formatFilenameDate(
// //             end
// //         )
// //     )}\n`
// // );

// //     res.write("\n");

// res.write(
//     `Report Type:,${csvValue(reportType)}\n`
// );


// res.write(
//     `IMEI:,${csvValue(imei)}\n`
// );

// res.write(
//     `From:,${csvValue(
//         formatReportDate(
//             effectiveStart
//         )
//     )}\n`
// );

// res.write(
//     `To:,${csvValue(
//         formatReportDate(
//             end
//         )
//     )}\n`
// );

// res.write("\n");


//     // =====================================================
//     // HEADERS
//     // =====================================================

//     const headers = [

//         "Created At (dd-MM-yyyy.HH:mm:ss)",

//         "tkWh",

//         "Cumulative Gen (kWh)",

//         "cuf",

//         "monthly_cuf",

//         "yearly_cuf"
//     ];


//     res.write(
//         headers
//             .map(csvValue)
//             .join(",") +
//         "\n"
//     );


//     // =====================================================
//     // ROWS
//     // =====================================================

//     for (
//         const row
//         of rows
//     ) {

//         const csvRow = [

//             formatReportDate(
//                 row.updated_at
//             ),

//             row.daily_generated_kwh,

//             row.cumulative_generation_kwh,

//             row.daily_cuf,

//             row.monthly_cuf,

//             row.yearly_cuf
//         ];


//         res.write(
//             csvRow
//                 .map(csvValue)
//                 .join(",") +
//             "\n"
//         );
//     }


//     return res.end();
// }


// // =====================================================
// // DOWNLOAD REPORT
// // =====================================================

// exports.downloadReport =
// async (req, res) => {

//     try {

//         // =================================================
//         // PUBLIC — no login. Device identified by IMEI.
//         // =================================================

//         const imeiParam =
//             String(
//                 req.query.imei || ""
//             ).trim();


//         // =================================================
//         // REQUEST VALUES
//         // =================================================

//         const reportType =
//             req.query.report_type;

//         const startRaw =
//             req.query.start;

//         const endRaw =
//             req.query.end;


//         // =================================================
//         // REPORT TYPE
//         // =================================================

//         // const allowedTypes = [

//         //     "inverter-data",

//         //     "event-fault-log"
//         // ];

//         const allowedTypes = [
//     "inverter-data",
//     "event-fault-log",
//     "generation-7-days",
//     "generation-1-month",
//     "generation-3-months"
// ];

// const isGenerationReport =
//     reportType === "generation-7-days" ||
//     reportType === "generation-1-month" ||
//     reportType === "generation-3-months";

//         if (
//             !allowedTypes.includes(
//                 reportType
//             )
//         ) {

//             return res
//                 .status(400)
//                 .json({
//                     error:
//                         "Invalid report type"
//                 });
//         }


//         // =================================================
//         // DEVICE
//         // =================================================

//         if (
//             !/^\d{15}$/.test(imeiParam)
//         ) {

//             return res
//                 .status(400)
//                 .json({
//                     error:
//                         "Invalid imei"
//                 });
//         }


//         // =================================================
//         // DATES
//         // =================================================

//         // if (
//         //     !startRaw ||
//         //     !endRaw
//         // ) {

//         //     return res
//         //         .status(400)
//         //         .json({
//         //             error:
//         //                 "Start and end date are required"
//         //         });
//         // }


//         // const requestedStart =
//         //     new Date(startRaw);

//         // const requestedEnd =
//         //     new Date(endRaw);


//         // if (
//         //     Number.isNaN(
//         //         requestedStart.getTime()
//         //     ) ||
//         //     Number.isNaN(
//         //         requestedEnd.getTime()
//         //     )
//         // ) {

//         //     return res
//         //         .status(400)
//         //         .json({
//         //             error:
//         //                 "Invalid date range"
//         //         });
//         // }


//         // if (
//         //     requestedStart >=
//         //     requestedEnd
//         // ) {

//         //     return res
//         //         .status(400)
//         //         .json({
//         //             error:
//         //                 "End date must be after start date"
//         //         });
//         // }


//         let requestedStart = null;
// let requestedEnd = null;

// if (!isGenerationReport) {

//     if (
//         !startRaw ||
//         !endRaw
//     ) {
//         return res
//             .status(400)
//             .json({
//                 error:
//                     "Start and end date are required"
//             });
//     }

//     requestedStart =
//         new Date(startRaw);

//     requestedEnd =
//         new Date(endRaw);

//     if (
//         Number.isNaN(
//             requestedStart.getTime()
//         ) ||
//         Number.isNaN(
//             requestedEnd.getTime()
//         )
//     ) {
//         return res
//             .status(400)
//             .json({
//                 error:
//                     "Invalid date range"
//             });
//     }

//     if (
//         requestedStart >=
//         requestedEnd
//     ) {
//         return res
//             .status(400)
//             .json({
//                 error:
//                     "End date must be after start date"
//             });
//     }
// }

//         // =================================================
//         // FETCH DEVICE
//         // =================================================

//         const [deviceRows] =
//             await pool.execute(
//                 `
//                 SELECT
//                     id,
//                     imei,
//                     solution,
//                     device_version

//                 FROM devices

//                 WHERE imei = ?

//                 LIMIT 1
//                 `,
//                 [
//                     imeiParam
//                 ]
//             );


//         if (
//             deviceRows.length === 0
//         ) {

//             return res
//                 .status(404)
//                 .json({
//                     error:
//                         "Device not found"
//                 });
//         }


//         const device =
//             deviceRows[0];

//         const imei =
//             device.imei;



//             if (isGenerationReport) {

//     const {
//         start,
//         end
//     } =
//         getGenerationDateRange(
//             reportType
//         );


//     return await generateGenerationHistoryReport({
//         res,
//         imei,
//         reportType,
//         start,
//         end
//     });
// }


//         // =================================================
//         // FIRST AVAILABLE MESSAGE
//         // =================================================

//         const [firstRows] =
//             await pool.execute(
//                 `
//                 SELECT
//                     created_at

//                 FROM messages

//                 WHERE imei = ?

//                 ORDER BY
//                     created_at ASC,
//                     id ASC

//                 LIMIT 1
//                 `,
//                 [
//                     imei
//                 ]
//             );


//         if (
//             firstRows.length === 0
//         ) {

//             return res
//                 .status(404)
//                 .json({
//                     error:
//                         "No data available for this device"
//                 });
//         }


//         const firstAvailable =
//             new Date(
//                 firstRows[0].created_at
//             );


//         // =================================================
//         // EFFECTIVE START
//         // =================================================

//         const effectiveStart =
//             requestedStart <
//             firstAvailable

//                 ? firstAvailable

//                 : requestedStart;


//         // =================================================
//         // LATEST MESSAGE OF EACH DAY
//         // =================================================

//         const [rows] =
//             await pool.execute(
//                 `
//                 SELECT
//                     id,
//                     payload,
//                     iv,
//                     auth_tag,
//                     created_at

//                 FROM
//                 (
//                     SELECT
//                         m.id,
//                         m.payload,
//                         m.iv,
//                         m.auth_tag,
//                         m.created_at,

//                         ROW_NUMBER() OVER (
//                             PARTITION BY
//                                 DATE(m.created_at)

//                             ORDER BY
//                                 m.created_at DESC,
//                                 m.id DESC
//                         ) AS rn

//                     FROM messages m

//                     WHERE
//                         m.imei = ?
//                         AND m.created_at >= ?
//                         AND m.created_at <= ?
//                 ) ranked

//                 WHERE rn = 1

//                 ORDER BY
//                     created_at ASC
//                 `,
//                 [
//                     imei,

//                     toMysqlDateTime(
//                         effectiveStart
//                     ),

//                     toMysqlDateTime(
//                         requestedEnd
//                     )
//                 ]
//             );


//         if (
//             rows.length === 0
//         ) {

//             return res
//                 .status(404)
//                 .json({
//                     error:
//                         "No data available in selected date range"
//                 });
//         }


//         // =================================================
//         // GET SERIAL NUMBER
//         // =================================================

//         let serialNumber =
//             imei;


//         try {

//             const firstPayload =
//                 parsePayload(
//                     rows[0]
//                 );


//             // Use whatever protocol provides.
//             // Fallback to IMEI.
//             serialNumber =
//                 firstPayload?.SRN_H ||
//                 firstPayload?.SRN_L ||
//                 imei;

//         } catch {

//             serialNumber =
//                 imei;
//         }


//         // =================================================
//         // FILE NAME
//         //
//         // Example:
//         //
//         // event-fault-log_863..._
//         // 2026-08-31_to_2026-09-02.csv
//         // =================================================

//         const fromDate =
//             formatFilenameDate(
//                 effectiveStart
//             );

//         const toDate =
//             formatFilenameDate(
//                 requestedEnd
//             );


//         const filename =
//             `${imei}_${reportType}_${fromDate}T${toDate}.csv`;


//         res.setHeader(
//             "Content-Type",
//             "text/csv; charset=utf-8"
//         );


//         res.setHeader(
//             "Content-Disposition",
//             `attachment; filename="${filename}"`
//         );


//         // Excel UTF-8 BOM
//         res.write("\uFEFF");


//         // =================================================
//         // FILE METADATA
//         // =================================================

//         // res.write(
//         //     `Report Type:,${csvValue(reportType)}\n`
//         // );


//         // res.write(
//         //     `Serial Number:,${csvValue(serialNumber)}\n`
//         // );


//         // res.write(
//         //     `IMEI:,${csvValue(imei)}\n`
//         // );


//         // res.write(
//         //     `From:,${csvValue(
//         //         formatReportDate(
//         //             effectiveStart
//         //         )
//         //     )}\n`
//         // );


//         // res.write(
//         //     `To:,${csvValue(
//         //         formatReportDate(
//         //             requestedEnd
//         //         )
//         //     )}\n`
//         // );


//         // res.write("\n");


//         res.write(
//     `Report Type:,${csvValue(reportType)}\n`
// );

// res.write(
//     `IMEI:,${csvValue(imei)}\n`
// );

// res.write(
//     `From:,${csvValue(
//         formatFilenameDate(
//             effectiveStart
//         )
//     )}\n`
// );

// // res.write(
// //     `To:,${csvValue(
// //         formatFilenameDate(
// //             end
// //         )
// //     )}\n`
// // );
// res.write(
//     `To:,${csvValue(
//         formatFilenameDate(
//             requestedEnd
//         )
//     )}\n`
// );

// res.write("\n");


//         // =================================================
//         // GENERATE SELECTED REPORT
//         // =================================================

//         if (
//             reportType ===
//             "inverter-data"
//         ) {

//             writeInverterReport(
//                 res,
//                 rows
//             );

//         } else {

//             writeFaultReport(
//                 res,
//                 rows
//             );
//         }


//         return res.end();


//     } catch (err) {

//         console.error(
//             "REPORT DOWNLOAD ERROR:",
//             err
//         );


//         if (
//             res.headersSent
//         ) {

//             return res.end();
//         }


//         return res
//             .status(500)
//             .json({
//                 error:
//                     "Failed to generate report"
//             });
//     }
// };






// CODE FOR BOTH VD5 AND VD7

const pool = require("../config/database");
const { decrypt } = require("../utils/encryption");
const {
    calculatePeriodCUF
} = require("../utils/cufUtils");


// =====================================================
// CSV HELPERS
// =====================================================

function csvValue(value) {

    if (
        value === null ||
        value === undefined
    ) {
        return "";
    }

    const text =
        String(value);

    const escaped =
        text.replace(/"/g, '""');

    if (
        escaped.includes(",") ||
        escaped.includes('"') ||
        escaped.includes("\n")
    ) {
        return `"${escaped}"`;
    }

    return escaped;
}


function formatReportDate(dateValue) {

    if (!dateValue) {
        return "";
    }

    const date =
        new Date(dateValue);

    if (
        Number.isNaN(
            date.getTime()
        )
    ) {
        return "";
    }

    const day =
        String(date.getDate())
            .padStart(2, "0");

    const month =
        String(date.getMonth() + 1)
            .padStart(2, "0");

    const year =
        date.getFullYear();

    const hour =
        String(date.getHours())
            .padStart(2, "0");

    const minute =
        String(date.getMinutes())
            .padStart(2, "0");

    const second =
        String(date.getSeconds())
            .padStart(2, "0");

    return (
        `${day}-${month}-${year}.` +
        `${hour}:${minute}:${second}`
    );
}


// =====================================================
// FILENAME DATE
//
// Example:
//
// 2026-09-24
// =====================================================

function formatFilenameDate(dateValue) {

    const date =
        new Date(dateValue);

    if (
        Number.isNaN(
            date.getTime()
        )
    ) {
        return "";
    }

    const year =
        date.getFullYear();

    const month =
        String(date.getMonth() + 1)
            .padStart(2, "0");

    const day =
        String(date.getDate())
            .padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function buildReportFilename(
    serialNumber,
    reportType,
    fromDate,
    toDate
) {
    const reportNames = {
        "generation-7-days": "daily-7",
        "generation-1-month": "daily-30",
        "generation-3-months": "daily-90"
    };

    const filenameReportType =
        reportNames[reportType] || reportType;

    const safeSerialNumber =
        String(serialNumber ?? "").trim()
            .replace(/[^a-zA-Z0-9_-]/g, "_")
        || "unknown-serial";

    return `${safeSerialNumber}_${filenameReportType}_${fromDate}T${toDate}.csv`;
}

// =====================================================
// MYSQL DATETIME
// =====================================================

function toMysqlDateTime(date) {

    const year =
        date.getFullYear();

    const month =
        String(date.getMonth() + 1)
            .padStart(2, "0");

    const day =
        String(date.getDate())
            .padStart(2, "0");

    const hour =
        String(date.getHours())
            .padStart(2, "0");

    const minute =
        String(date.getMinutes())
            .padStart(2, "0");

    const second =
        String(date.getSeconds())
            .padStart(2, "0");

    return (
        `${year}-${month}-${day} ` +
        `${hour}:${minute}:${second}`
    );
}


// =====================================================
// PAYLOAD
// =====================================================

function parsePayload(row) {

    if (
        row.iv &&
        row.auth_tag
    ) {

        const decrypted =
            decrypt(
                row.payload,
                row.iv,
                row.auth_tag
            );

        return JSON.parse(
            decrypted
        );
    }

    return JSON.parse(
        row.payload
    );
}


// =====================================================
// DEVICE TYPE
// =====================================================

function getPayloadDeviceType(payload) {

    const deviceType =
        Number(
            payload?.VD
        );

    if (
        deviceType === 5 ||
        deviceType === 7
    ) {
        return deviceType;
    }

    return null;
}


// =====================================================
// COMBINE TWO 16-BIT REGISTERS
// =====================================================

function combineUint16(
    high,
    low
) {

    const highValue =
        Number(high);

    const lowValue =
        Number(low);

    if (
        !Number.isFinite(highValue) ||
        !Number.isFinite(lowValue) ||
        highValue < 0 ||
        lowValue < 0
    ) {
        return "";
    }

    return (
        (
            ((highValue & 0xffff) << 16) |
            (lowValue & 0xffff)
        ) >>> 0
    );
}


// =====================================================
// BIT HELPERS
// =====================================================

function bitIsSet(
    value,
    bit
) {

    const number =
        Number(value);

    if (
        !Number.isFinite(number)
    ) {
        return false;
    }

    return Boolean(
        number &
        (1 << bit)
    );
}


function csvBoolean(value) {

    return value
        ? "TRUE"
        : "FALSE";
}


// =====================================================
// GENERATION DATE RANGE
// =====================================================

function getGenerationDateRange(
    reportType
) {

    const end =
        new Date();

    // End of today
    end.setHours(
        23,
        59,
        59,
        999
    );

    const start =
        new Date(end);


    if (
        reportType ===
        "generation-7-days"
    ) {

        start.setDate(
            start.getDate() - 6
        );

    } else if (
        reportType ===
        "generation-1-month"
    ) {

        start.setMonth(
            start.getMonth() - 1
        );

    } else if (
        reportType ===
        "generation-3-months"
    ) {

        start.setMonth(
            start.getMonth() - 3
        );
    }


    start.setHours(
        0,
        0,
        0,
        0
    );


    return {
        start,
        end
    };
}


// =====================================================
// VD5 INVERTER REPORT
// =====================================================

function writeVD5InverterReport(
    res,
    rows
) {

    const headers = [

        "Created At (dd-MM-yyyy.HH:mm:ss)",

        "Inverter Voltage (V)",
        "Inverter Current (A)",

        "Grid Voltage (V)",
        "Grid Frequency (Hz)",

        "DC Voltage (V)",

        "PV Voltage (V)",
        "PV Current (A)",
        "PV Power (W)",

        "Inv Temperature (°C)",

        "Export Power (W)",

        "Cumulative Gen (kWh)"
    ];


    res.write(
        headers
            .map(csvValue)
            .join(",") +
        "\n"
    );


    for (
        const row
        of rows
    ) {

        let payload;

        try {

            payload =
                parsePayload(row);

        } catch (err) {

            console.error(
                "VD5 REPORT PAYLOAD ERROR:",
                row.id,
                err.message
            );

            continue;
        }


        // const cumulativeEnergy =
        //     combineUint16(
        //         payload?.LKWH,
        //         payload?.LKWL
        //     );

        const combinedEnergy =
    combineUint16(
        payload?.LKWH,
        payload?.LKWL
    );

const cumulativeEnergy =
    combinedEnergy !== ""
        ? combinedEnergy / 10
        : "";

        const csvRow = [

            formatReportDate(
                row.created_at
            ),

            payload?.VN ?? "",
            payload?.DCI1 ?? "",

            payload?.VN ?? "",
            payload?.GFREQ ?? "",

            payload?.DCV1 ?? "",

            payload?.PV ?? "",
            payload?.PI ?? "",
            payload?.PPOW ?? "",

            payload?.TEMP ?? "",

            payload?.POW ?? "",

            cumulativeEnergy
        ];


        res.write(
            csvRow
                .map(csvValue)
                .join(",") +
            "\n"
        );
    }
}


// =====================================================
// VD7 INVERTER REPORT
// =====================================================

function writeVD7InverterReport(
    res,
    rows
) {

    const headers = [

        "Created At (dd-MM-yyyy.HH:mm:ss)",

        // PV / DC INPUTS
        "PV1 Voltage (V)",
        "PV1 Current (A)",
        "PV1 Power (W)",

        "PV2 Voltage (V)",
        "PV2 Current (A)",
        "PV2 Power (W)",

        "PV3 Voltage (V)",
        "PV3 Current (A)",
        "PV3 Power (W)",

        "PV4 Voltage (V)",
        "PV4 Current (A)",
        "PV4 Power (W)",

        // 3-PHASE AC
        "Inverter Voltage RY (V)",
        "Inverter Voltage YB (V)",
        "Inverter Voltage BR (V)",

        "Inverter Current R (A)",
        "Inverter Current Y (A)",
        "Inverter Current B (A)",

        // GRID
        "Grid Frequency (Hz)",

        // POWER
        "Apparent Power (VA)",
        "Reactive Power (VAR)",
        "Power Factor",
        "Export Power (W)",

        // OTHER
        "Temperature (°C)",
        "Positive Insulation Resistance",
        "Negative Insulation Resistance",

        "Inverter Status",

        "Cumulative Gen (kWh)"
    ];


    res.write(
        headers
            .map(csvValue)
            .join(",") +
        "\n"
    );


    for (
        const row
        of rows
    ) {

        let payload;

        try {

            payload =
                parsePayload(row);

        } catch (err) {

            console.error(
                "VD7 REPORT PAYLOAD ERROR:",
                row.id,
                err.message
            );

            continue;
        }


        const cumulativeEnergy =
            combineUint16(
                payload?.LKWH_H,
                payload?.LKWH_L
            );


        const ist =
            Number(
                payload?.IST
            );


        const inverterStatus =
            ist === 1
                ? "ON"
                : ist === 0
                    ? "OFF"
                    : "";


        const csvRow = [

            formatReportDate(
                row.created_at
            ),


            // =========================================
            // PV / DC INPUTS
            // =========================================

            payload?.DCV1 ?? "",
            payload?.DCI1 ?? "",
            payload?.DCP1 ?? "",

            payload?.DCV2 ?? "",
            payload?.DCI2 ?? "",
            payload?.DCP2 ?? "",

            payload?.DCV3 ?? "",
            payload?.DCI3 ?? "",
            payload?.DCP3 ?? "",

            payload?.DCV4 ?? "",
            payload?.DCI4 ?? "",
            payload?.DCP4 ?? "",


            // =========================================
            // AC
            // =========================================

            payload?.VIRY ?? "",
            payload?.VIYB ?? "",
            payload?.VIBR ?? "",

            payload?.IIRN ?? "",
            payload?.IIYN ?? "",
            payload?.IIBN ?? "",


            // =========================================
            // GRID
            // =========================================

            payload?.GFREQ ?? "",


            // =========================================
            // POWER
            // =========================================

            payload?.APOW ?? "",
            payload?.RPOW ?? "",
            payload?.PF ?? "",
            payload?.EXPW ?? "",


            // =========================================
            // OTHER
            // =========================================

            payload?.TEMP ?? "",

            payload?.PIR ?? "",
            payload?.NIR ?? "",

            inverterStatus,

            cumulativeEnergy
        ];


        res.write(
            csvRow
                .map(csvValue)
                .join(",") +
            "\n"
        );
    }
}


// =====================================================
// INVERTER REPORT DISPATCHER
// =====================================================

function writeInverterReport(
    res,
    rows,
    deviceType
) {

    if (
        deviceType === 7
    ) {

        return writeVD7InverterReport(
            res,
            rows
        );
    }


    return writeVD5InverterReport(
        res,
        rows
    );
}


// =====================================================
// VD5 FAULT REPORT
// =====================================================

function writeVD5FaultReport(
    res,
    rows
) {

    const headers = [

        "Created At (dd-MM-yyyy.HH:mm:ss)",

        // ST1
        "Grid Over-Voltage",
        "Grid Under-Voltage",
        "Grid Over-Frequency",
        "Grid Under-Frequency",
        "Inverter Over-Current",
        "Inverter Current-Unbalance",
        "Over Temperature",

        // ST2
        "PV Over-Voltage",
        "PV Under-Voltage",
        "PV Over-Current",
        "DC Over-Voltage",
        "DC Under-Voltage",
        "Earth Fault",

        // ST3
        "IRS",
        "GRS",
        "PFS",

        // TELEMETRY
        "Inverter Voltage (V)",
        "Inverter Current (A)",

        "Grid Voltage (V)",
        "Grid Frequency (Hz)",

        "DC Voltage (V)",

        "PV Voltage (V)",
        "PV Current (A)",
        "PV Power (W)",

        "Inv Temperature (°C)",
        "Export Power (W)"
    ];


    res.write(
        headers
            .map(csvValue)
            .join(",") +
        "\n"
    );


    for (
        const row
        of rows
    ) {

        let payload;

        try {

            payload =
                parsePayload(row);

        } catch (err) {

            console.error(
                "VD5 FAULT REPORT PAYLOAD ERROR:",
                row.id,
                err.message
            );

            continue;
        }


        const st1 =
            payload?.ST1 ?? 0;

        const st2 =
            payload?.ST2 ?? 0;

        const st3 =
            payload?.ST3 ?? 0;


        const csvRow = [

            formatReportDate(
                row.created_at
            ),


            // =========================================
            // ST1
            // =========================================

            csvBoolean(
                bitIsSet(st1, 0)
            ),

            csvBoolean(
                bitIsSet(st1, 1)
            ),

            csvBoolean(
                bitIsSet(st1, 2)
            ),

            csvBoolean(
                bitIsSet(st1, 3)
            ),

            csvBoolean(
                bitIsSet(st1, 4)
            ),

            csvBoolean(
                bitIsSet(st1, 5)
            ),

            csvBoolean(
                bitIsSet(st1, 6)
            ),


            // =========================================
            // ST2
            // =========================================

            csvBoolean(
                bitIsSet(st2, 0)
            ),

            csvBoolean(
                bitIsSet(st2, 1)
            ),

            csvBoolean(
                bitIsSet(st2, 2)
            ),

            csvBoolean(
                bitIsSet(st2, 3)
            ),

            csvBoolean(
                bitIsSet(st2, 4)
            ),

            csvBoolean(
                bitIsSet(st2, 5)
            ),


            // =========================================
            // ST3
            // =========================================

            csvBoolean(
                bitIsSet(st3, 0)
            ),

            csvBoolean(
                bitIsSet(st3, 1)
            ),

            csvBoolean(
                bitIsSet(st3, 3)
            ),


            // =========================================
            // TELEMETRY
            // =========================================

            payload?.VN ?? "",
            payload?.DCI1 ?? "",

            payload?.VN ?? "",
            payload?.GFREQ ?? "",

            payload?.DCV1 ?? "",

            payload?.PV ?? "",
            payload?.PI ?? "",
            payload?.PPOW ?? "",

            payload?.TEMP ?? "",
            payload?.POW ?? ""
        ];


        res.write(
            csvRow
                .map(csvValue)
                .join(",") +
            "\n"
        );
    }
}


// =====================================================
// VD7 FAULT REPORT
//
// ST1-ST4 mapping comes directly from the VD7 table
// provided.
//
// ST5/ST6 intentionally NOT interpreted because their
// bit definitions have not yet been provided.
// =====================================================

function writeVD7FaultReport(
    res,
    rows
) {

    const headers = [

        "Created At (dd-MM-yyyy.HH:mm:ss)",


        // =============================================
        // STATUS 1
        // =============================================

        "Grid Over-Voltage",
        "Grid Under-Voltage",
        "Grid Over-Frequency",
        "Grid Under-Frequency",
        "Inverter Over-Current",
        "High Residual Current",
        "Over Temperature",


        // =============================================
        // STATUS 2
        // =============================================

        "PV1 Over-Voltage",
        "PV1 Under-Voltage",
        "PV1 Over-Current",

        "PV2 Over-Voltage",
        "PV2 Under-Voltage",
        "PV2 Over-Current",


        // =============================================
        // STATUS 3
        // =============================================

        "DC_0 Bus Over-Voltage",
        "DC_0 Bus Under-Voltage",

        "DC_1 Bus Over-Voltage",
        "DC_1 Bus Under-Voltage",

        "PV Positive Insulation Low",
        "PV Negative Insulation Low",

        "DC Voltage Unbalanced",


        // =============================================
        // STATUS 4 - ANALYSIS
        // =============================================

        "Grid Over-Voltage Analysis",
        "Inverter Over-Current Analysis",

        "PV1 Over-Voltage Analysis",
        "PV1 Over-Current Analysis",

        "PV2 Over-Voltage Analysis",
        "PV2 Over-Current Analysis",

        "DC Bus Over-Voltage Analysis",


        // =============================================
        // TELEMETRY
        // =============================================

        "PV1 Voltage (V)",
        "PV1 Current (A)",
        "PV1 Power (W)",

        "PV2 Voltage (V)",
        "PV2 Current (A)",
        "PV2 Power (W)",

        "PV3 Voltage (V)",
        "PV3 Current (A)",
        "PV3 Power (W)",

        "PV4 Voltage (V)",
        "PV4 Current (A)",
        "PV4 Power (W)",

        "Inverter Voltage RY (V)",
        "Inverter Voltage YB (V)",
        "Inverter Voltage BR (V)",

        "Inverter Current R (A)",
        "Inverter Current Y (A)",
        "Inverter Current B (A)",

        "Grid Frequency (Hz)",

        "Temperature (°C)",

        "Apparent Power (VA)",
        "Reactive Power (VAR)",
        "Power Factor",
        "Export Power (W)",

        "Inverter Status"
    ];


    res.write(
        headers
            .map(csvValue)
            .join(",") +
        "\n"
    );


    for (
        const row
        of rows
    ) {

        let payload;

        try {

            payload =
                parsePayload(row);

        } catch (err) {

            console.error(
                "VD7 FAULT REPORT PAYLOAD ERROR:",
                row.id,
                err.message
            );

            continue;
        }


        const st1 =
            payload?.ST1 ?? 0;

        const st2 =
            payload?.ST2 ?? 0;

        const st3 =
            payload?.ST3 ?? 0;

        const st4 =
            payload?.ST4 ?? 0;


        const ist =
            Number(
                payload?.IST
            );


        const inverterStatus =
            ist === 1
                ? "ON"
                : ist === 0
                    ? "OFF"
                    : "";


        const csvRow = [

            formatReportDate(
                row.created_at
            ),


            // =========================================
            // ST1
            //
            // bit 0 Grid OV
            // bit 1 Grid UV
            // bit 2 Grid OF
            // bit 3 Grid UF
            // bit 4 Inverter OC
            // bit 5 Residual Current
            // bit 6 Temperature
            // bit 7 always 0
            // =========================================

            csvBoolean(
                bitIsSet(st1, 0)
            ),

            csvBoolean(
                bitIsSet(st1, 1)
            ),

            csvBoolean(
                bitIsSet(st1, 2)
            ),

            csvBoolean(
                bitIsSet(st1, 3)
            ),

            csvBoolean(
                bitIsSet(st1, 4)
            ),

            csvBoolean(
                bitIsSet(st1, 5)
            ),

            csvBoolean(
                bitIsSet(st1, 6)
            ),


            // =========================================
            // ST2
            //
            // bit 0 always 0
            // bit 1 PV1 OV
            // bit 2 PV1 UV
            // bit 3 PV1 OC
            // bit 4 always 0
            // bit 5 PV2 OV
            // bit 6 PV2 UV
            // bit 7 PV2 OC
            // =========================================

            csvBoolean(
                bitIsSet(st2, 1)
            ),

            csvBoolean(
                bitIsSet(st2, 2)
            ),

            csvBoolean(
                bitIsSet(st2, 3)
            ),

            csvBoolean(
                bitIsSet(st2, 5)
            ),

            csvBoolean(
                bitIsSet(st2, 6)
            ),

            csvBoolean(
                bitIsSet(st2, 7)
            ),


            // =========================================
            // ST3
            //
            // bit 0 DC_0 bus OV
            // bit 1 DC_0 bus UV
            // bit 2 DC_1 bus OV
            // bit 3 DC_1 bus UV
            // bit 4 PV + insulation
            // bit 5 PV - insulation
            // bit 6 DC voltage balancing
            // =========================================

            csvBoolean(
                bitIsSet(st3, 0)
            ),

            csvBoolean(
                bitIsSet(st3, 1)
            ),

            csvBoolean(
                bitIsSet(st3, 2)
            ),

            csvBoolean(
                bitIsSet(st3, 3)
            ),

            csvBoolean(
                bitIsSet(st3, 4)
            ),

            csvBoolean(
                bitIsSet(st3, 5)
            ),

            csvBoolean(
                bitIsSet(st3, 6)
            ),


            // =========================================
            // ST4
            //
            // Analysis bits
            // =========================================

            csvBoolean(
                bitIsSet(st4, 0)
            ),

            csvBoolean(
                bitIsSet(st4, 1)
            ),

            csvBoolean(
                bitIsSet(st4, 2)
            ),

            csvBoolean(
                bitIsSet(st4, 3)
            ),

            csvBoolean(
                bitIsSet(st4, 4)
            ),

            csvBoolean(
                bitIsSet(st4, 5)
            ),

            csvBoolean(
                bitIsSet(st4, 6)
            ),


            // =========================================
            // TELEMETRY
            // =========================================

            payload?.DCV1 ?? "",
            payload?.DCI1 ?? "",
            payload?.DCP1 ?? "",

            payload?.DCV2 ?? "",
            payload?.DCI2 ?? "",
            payload?.DCP2 ?? "",

            payload?.DCV3 ?? "",
            payload?.DCI3 ?? "",
            payload?.DCP3 ?? "",

            payload?.DCV4 ?? "",
            payload?.DCI4 ?? "",
            payload?.DCP4 ?? "",

            payload?.VIRY ?? "",
            payload?.VIYB ?? "",
            payload?.VIBR ?? "",

            payload?.IIRN ?? "",
            payload?.IIYN ?? "",
            payload?.IIBN ?? "",

            payload?.GFREQ ?? "",

            payload?.TEMP ?? "",

            payload?.APOW ?? "",
            payload?.RPOW ?? "",
            payload?.PF ?? "",
            payload?.EXPW ?? "",

            inverterStatus
        ];


        res.write(
            csvRow
                .map(csvValue)
                .join(",") +
            "\n"
        );
    }
}


// =====================================================
// FAULT REPORT DISPATCHER
// =====================================================

function writeFaultReport(
    res,
    rows,
    deviceType
) {

    if (
        deviceType === 7
    ) {

        return writeVD7FaultReport(
            res,
            rows
        );
    }


    return writeVD5FaultReport(
        res,
        rows
    );
}


// =====================================================
// MYSQL DATE -> LOCAL DATE
// =====================================================

function mysqlDateToLocalDate(value) {

    const [
        year,
        month,
        day
    ] =
        String(value)
            .slice(0, 10)
            .split("-")
            .map(Number);

    return new Date(
        year,
        month - 1,
        day,
        0,
        0,
        0,
        0
    );
}


// =====================================================
// FORMAT MYSQL DATE
// =====================================================

function formatMysqlDate(
    date
) {

    const year =
        date.getFullYear();

    const month =
        String(
            date.getMonth() + 1
        ).padStart(
            2,
            "0"
        );

    const day =
        String(
            date.getDate()
        ).padStart(
            2,
            "0"
        );

    return (
        `${year}-${month}-${day}`
    );
}


// =====================================================
// GENERATION HISTORY REPORT
//
// COMMON FOR VD5 + VD7
//
// This reads normalized values from cuf_history,
// therefore no VD-specific telemetry mapping is needed.
// =====================================================

// async function generateGenerationHistoryReport({
//     res,
//     imei,
//     reportType,
//     start,
//     end
// }) {

//     // =====================================================
//     // FIRST AVAILABLE CUF RECORD
//     // =====================================================

//     const [firstRows] =
//         await pool.execute(
//             `
//             SELECT
//                 record_date

//             FROM cuf_history

//             WHERE imei = ?

//             ORDER BY
//                 record_date ASC,
//                 id ASC

//             LIMIT 1
//             `,
//             [
//                 imei
//             ]
//         );


//     if (
//         firstRows.length === 0
//     ) {

//         return res
//             .status(404)
//             .json({
//                 error:
//                     "No generation history available for this device"
//             });
//     }


//     const firstAvailableDate =
//         mysqlDateToLocalDate(
//             firstRows[0].record_date
//         );


//     const effectiveStart =
//         start <
//         firstAvailableDate

//             ? firstAvailableDate

//             : start;


//     // =====================================================
//     // GET CUF HISTORY
//     // =====================================================

//     const [rows] =
//         await pool.execute(
//             `
//             SELECT
//                 record_date,
//                 daily_generated_kwh,
//                 cumulative_generation_kwh,
//                 daily_cuf,
//                 monthly_cuf,
//                 yearly_cuf,
//                 updated_at

//             FROM cuf_history

//             WHERE
//                 imei = ?
//                 AND record_date >= ?
//                 AND record_date <= ?

//             ORDER BY
//                 record_date ASC
//             `,
//             [
//                 imei,

//                 formatMysqlDate(
//                     effectiveStart
//                 ),

//                 formatMysqlDate(
//                     end
//                 )
//             ]
//         );


//     if (
//         rows.length === 0
//     ) {

//         return res
//             .status(404)
//             .json({
//                 error:
//                     "No generation history available for selected period"
//             });
//     }


//     // =====================================================
//     // FILE NAME
//     // =====================================================

//     const fromDate =
//         formatFilenameDate(
//             effectiveStart
//         );

//     const toDate =
//         formatFilenameDate(
//             end
//         );


//     const filename =
//         `${imei}_${reportType}_${fromDate}T${toDate}.csv`;


//     res.setHeader(
//         "Content-Type",
//         "text/csv; charset=utf-8"
//     );

//     res.setHeader(
//         "Content-Disposition",
//         `attachment; filename="${filename}"`
//     );


//     // Excel UTF-8 BOM
//     res.write(
//         "\uFEFF"
//     );


//     // =====================================================
//     // METADATA
//     // =====================================================

//     res.write(
//         `Report Type:,${csvValue(reportType)}\n`
//     );

//     res.write(
//         `IMEI:,${csvValue(imei)}\n`
//     );

//     res.write(
//         `From:,${csvValue(
//             formatReportDate(
//                 effectiveStart
//             )
//         )}\n`
//     );

//     res.write(
//         `To:,${csvValue(
//             formatReportDate(
//                 end
//             )
//         )}\n`
//     );

//     res.write("\n");


//     // =====================================================
//     // HEADERS
//     // =====================================================

//     const headers = [

//         "Created At (dd-MM-yyyy.HH:mm:ss)",

//         "tkWh",

//         "Cumulative Gen (kWh)",

//         "cuf",

//         "monthly_cuf",

//         "yearly_cuf"
//     ];


//     res.write(
//         headers
//             .map(csvValue)
//             .join(",") +
//         "\n"
//     );


//     // =====================================================
//     // ROWS
//     // =====================================================

//     for (
//         const row
//         of rows
//     ) {

//         const csvRow = [

//             formatReportDate(
//                 row.updated_at
//             ),

//             row.daily_generated_kwh,

//             row.cumulative_generation_kwh,

//             row.daily_cuf,

//             row.monthly_cuf,

//             row.yearly_cuf
//         ];


//         res.write(
//             csvRow
//                 .map(csvValue)
//                 .join(",") +
//             "\n"
//         );
//     }


//     return res.end();
// }


async function generateGenerationHistoryReport({
    res,
    imei,
    serialNumber,
    reportType,
    start,
    end,
    capacityKw,
    firstEnergyAt

}) {

    // =====================================================
    // CUF HELPER
    // =====================================================

    // function calculateCUF(energy, capacity, hours) {

    //     const generatedEnergy = Number(energy);
    //     const ratedCapacity = Number(capacity);

    //     if (
    //         energy === null ||
    //         energy === undefined ||
    //         !Number.isFinite(generatedEnergy) ||
    //         generatedEnergy < 0 ||
    //         !Number.isFinite(ratedCapacity) ||
    //         ratedCapacity <= 0 ||
    //         !Number.isFinite(hours) ||
    //         hours <= 0
    //     ) {
    //         return null;
    //     }

    //     return Number(
    //         (
    //             (generatedEnergy /
    //                 (ratedCapacity * hours)) *
    //             100
    //         ).toFixed(3)
    //     );
    // }


    // =====================================================
    // FIRST AVAILABLE DAILY ENERGY RECORD
    // =====================================================

    const [firstRows] = await pool.execute(
        `
        SELECT
            DATE_FORMAT(
                record_date,
                '%Y-%m-%d'
            ) AS record_date

        FROM daily_energy

        WHERE imei = ?

        ORDER BY record_date ASC

        LIMIT 1
        `,
        [imei]
    );


    if (firstRows.length === 0) {

        return res.status(404).json({
            error:
                "No generation history available for this device"
        });
    }


    const firstAvailableDate =
        mysqlDateToLocalDate(
            firstRows[0].record_date
        );


    const effectiveStart =
        start < firstAvailableDate
            ? firstAvailableDate
            : start;


    // =====================================================
    // REPORT DATE RANGE
    // =====================================================

    const startDate =
        formatMysqlDate(effectiveStart);

    const endDate =
        formatMysqlDate(end);


    // =====================================================
    // FETCH GENERATION HISTORY
    //
    // Start from January 1 of the first report year.
    //
    // This allows correct month-to-date and
    // year-to-date generation calculations.
    // =====================================================

    const calculationStart =
        `${effectiveStart.getFullYear()}-01-01`;


    const [historyRows] = await pool.execute(
        `
        SELECT

            DATE_FORMAT(
                record_date,
                '%Y-%m-%d'
            ) AS record_date,

            generated_kwh,

            end_lkwh,

            updated_at

        FROM daily_energy

        WHERE imei = ?
          AND record_date >= ?
          AND record_date <= ?

        ORDER BY record_date ASC
        `,
        [
            imei,
            calculationStart,
            endDate
        ]
    );


    // =====================================================
    // CALCULATE DAILY, MONTHLY AND YEARLY CUF
    // =====================================================

    const now = new Date();

    let currentMonth = null;
    let currentYear = null;

    let monthlyGeneration = 0;
    let yearlyGeneration = 0;

    const rows = [];


    for (const row of historyRows) {

        const dateKey =
            row.record_date;

        const monthKey =
            dateKey.slice(0, 7);

        const yearKey =
            dateKey.slice(0, 4);


        const dailyGeneration =
            Number(row.generated_kwh);


        if (
            !Number.isFinite(dailyGeneration) ||
            dailyGeneration < 0
        ) {
            continue;
        }


        // Reset yearly accumulator.

        if (currentYear !== yearKey) {

            currentYear = yearKey;

            yearlyGeneration = 0;
        }


        // Reset monthly accumulator.

        if (currentMonth !== monthKey) {

            currentMonth = monthKey;

            monthlyGeneration = 0;
        }


        monthlyGeneration += dailyGeneration;

        yearlyGeneration += dailyGeneration;


        // Historical records before the selected report
        // range contribute to CUF, but not CSV rows.

        if (dateKey < startDate) {
            continue;
        }


        // =================================================
        // DATE BOUNDARIES
        // =================================================

        const dayStart =
            mysqlDateToLocalDate(dateKey);


        const nextDay =
            new Date(dayStart);

        nextDay.setDate(
            nextDay.getDate() + 1
        );


        // Completed days use the end of the day.
        // Today uses the current time.

        const calculationEnd =
            new Date(
                Math.min(
                    nextDay.getTime(),
                    now.getTime()
                )
            );


        const monthStart = new Date(
            dayStart.getFullYear(),
            dayStart.getMonth(),
            1
        );


        const yearStart = new Date(
            dayStart.getFullYear(),
            0,
            1
        );


        const dailyHours =
            (
                calculationEnd.getTime() -
                dayStart.getTime()
            ) / 3600000;


        const monthlyHours =
            (
                calculationEnd.getTime() -
                monthStart.getTime()
            ) / 3600000;


        const yearlyHours =
            (
                calculationEnd.getTime() -
                yearStart.getTime()
            ) / 3600000;


        // =================================================
        // BUILD REPORT ROW
        // =================================================
rows.push({

    record_date: dateKey,

    updated_at: row.updated_at,

    daily_generated_kwh:
        Number(
            dailyGeneration.toFixed(3)
        ),

    cumulative_generation_kwh:
        row.end_lkwh,


    daily_cuf:
        calculatePeriodCUF(
            dailyGeneration,
            capacityKw,
            dayStart,
            calculationEnd,
            firstEnergyAt
        ),


    monthly_cuf:
        calculatePeriodCUF(
            monthlyGeneration,
            capacityKw,
            monthStart,
            calculationEnd,
            firstEnergyAt
        ),


    yearly_cuf:
        calculatePeriodCUF(
            yearlyGeneration,
            capacityKw,
            yearStart,
            calculationEnd,
            firstEnergyAt
        )

});

        // rows.push({

        //     record_date: dateKey,

        //     updated_at: row.updated_at,

        //     daily_generated_kwh:
        //         Number(dailyGeneration.toFixed(3)),

        //     cumulative_generation_kwh:
        //         row.end_lkwh,

        //     daily_cuf:
        //         calculateCUF(
        //             dailyGeneration,
        //             capacityKw,
        //             dailyHours
        //         ),

        //     monthly_cuf:
        //         calculateCUF(
        //             monthlyGeneration,
        //             capacityKw,
        //             monthlyHours
        //         ),

        //     yearly_cuf:
        //         calculateCUF(
        //             yearlyGeneration,
        //             capacityKw,
        //             yearlyHours
        //         )
        // });
    }


    // =====================================================
    // CHECK REPORT DATA
    // =====================================================

    if (rows.length === 0) {

        return res.status(404).json({
            error:
                "No generation history available for selected period"
        });
    }


    // =====================================================
    // FILE NAME
    // =====================================================

    const fromDate =
        formatFilenameDate(effectiveStart);

    const toDate =
        formatFilenameDate(end);


    // const filename =
    //     `${imei}_${reportType}_${fromDate}T${toDate}.csv`;
    const filename =
    buildReportFilename(
        serialNumber,
        reportType,
        fromDate,
        toDate
    );


    // =====================================================
    // RESPONSE HEADERS
    // =====================================================

    res.setHeader(
        "Content-Type",
        "text/csv; charset=utf-8"
    );

    res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
    );


    // Excel UTF-8 BOM

    res.write("\uFEFF");


    // =====================================================
    // METADATA
    // =====================================================

    res.write(
        `Report Type:,${csvValue(reportType)}\n`
    );

    // res.write(
    //     `IMEI:,${csvValue(imei)}\n`
    // );

    res.write(
    `Serial Number:,${csvValue(serialNumber || "N/A")}\n`
);

    res.write(
        `From:,${csvValue(
            formatReportDate(effectiveStart)
        )}\n`
    );

    res.write(
        `To:,${csvValue(
            formatReportDate(end)
        )}\n`
    );

    res.write("\n");


    // =====================================================
    // CSV HEADERS
    // =====================================================

    const headers = [

        "Created At (dd-MM-yyyy.HH:mm:ss)",

        "tkWh",

        "Cumulative Gen (kWh)",

        "cuf",

        "monthly_cuf",

        "yearly_cuf"
    ];


    res.write(
        headers.map(csvValue).join(",") + "\n"
    );


    // =====================================================
    // WRITE CSV ROWS
    // =====================================================

    for (const row of rows) {

        const csvRow = [

            formatReportDate(row.updated_at),

            row.daily_generated_kwh,

            row.cumulative_generation_kwh,

            row.daily_cuf,

            row.monthly_cuf,

            row.yearly_cuf
        ];


        res.write(
            csvRow.map(csvValue).join(",") + "\n"
        );
    }


    return res.end();
}

// =====================================================
// DOWNLOAD REPORT
// =====================================================

exports.downloadReport =
async (req, res) => {

    try {

        // =================================================
        // IMEI
        // =================================================

        const imeiParam =
            String(
                req.query.imei || ""
            ).trim();


        // =================================================
        // REQUEST VALUES
        // =================================================

        const reportType =
            req.query.report_type;

        const startRaw =
            req.query.start;

        const endRaw =
            req.query.end;


        // =================================================
        // ALLOWED REPORT TYPES
        // =================================================

        const allowedTypes = [

            "inverter-data",

            "event-fault-log",

            "generation-7-days",

            "generation-1-month",

            "generation-3-months"
        ];


        const isGenerationReport =

            reportType ===
                "generation-7-days" ||

            reportType ===
                "generation-1-month" ||

            reportType ===
                "generation-3-months";


        if (
            !allowedTypes.includes(
                reportType
            )
        ) {

            return res
                .status(400)
                .json({
                    error:
                        "Invalid report type"
                });
        }


        // =================================================
        // IMEI VALIDATION
        // =================================================

        if (
            !/^\d{15}$/.test(
                imeiParam
            )
        ) {

            return res
                .status(400)
                .json({
                    error:
                        "Invalid imei"
                });
        }


        // =================================================
        // DATES
        //
        // Only inverter-data and event-fault-log require
        // manually selected start/end values.
        // =================================================

        let requestedStart =
            null;

        let requestedEnd =
            null;


        if (
            !isGenerationReport
        ) {

            if (
                !startRaw ||
                !endRaw
            ) {

                return res
                    .status(400)
                    .json({
                        error:
                            "Start and end date are required"
                    });
            }


            requestedStart =
                new Date(
                    startRaw
                );

            requestedEnd =
                new Date(
                    endRaw
                );


            if (
                Number.isNaN(
                    requestedStart.getTime()
                ) ||
                Number.isNaN(
                    requestedEnd.getTime()
                )
            ) {

                return res
                    .status(400)
                    .json({
                        error:
                            "Invalid date range"
                    });
            }


            if (
                requestedStart >=
                requestedEnd
            ) {

                return res
                    .status(400)
                    .json({
                        error:
                            "End date must be after start date"
                    });
            }
        }


        // =================================================
        // FETCH DEVICE
        // =================================================

        // const [deviceRows] =
        //     await pool.execute(
        //         `
        //         SELECT
        //             id,
        //             imei,
        //             solution,
        //             device_version

        //         FROM devices

        //         WHERE imei = ?

        //         LIMIT 1
        //         `,
        //         [
        //             imeiParam
        //         ]
        //     );


//         const [deviceRows] =
//             await pool.execute(
//                 `
//                 SELECT
//     id,
//     imei,
//     solution,
//     device_version,
//     rated_capacity_kw,
//         first_energy_at


// FROM devices

// WHERE imei = ?

// LIMIT 1
//                 `,
//                 [
//                     imeiParam
//                 ]
//             );

const [deviceRows] =
    await pool.execute(
        `
        SELECT
            d.id,
            d.imei,
            d.solution,
            d.device_version,
            d.rated_capacity_kw,
            d.first_energy_at,
            il.serial_number
        FROM devices AS d
        LEFT JOIN imei_list AS il
            ON d.imei = il.imei
        WHERE d.imei = ?
        LIMIT 1
        `,
        [
            imeiParam
        ]
    );
        if (
            deviceRows.length === 0
        ) {

            return res
                .status(404)
                .json({
                    error:
                        "Device not found"
                });
        }


        const device =
            deviceRows[0];

        const imei =
            device.imei;


        // =================================================
        // GENERATION REPORT
        //
        // Common VD5 + VD7 normalized cuf_history.
        // =================================================

        if (
            isGenerationReport
        ) {

            const {
                start,
                end
            } =
                getGenerationDateRange(
                    reportType
                );


            return await generateGenerationHistoryReport({
                res,
                imei,
                serialNumber: device.serial_number,
                reportType,
                start,
                end,
                capacityKw: device.rated_capacity_kw,
                firstEnergyAt: device.first_energy_at


            });
        }


        // =================================================
        // FIRST AVAILABLE MESSAGE
        // =================================================

        const [firstRows] =
            await pool.execute(
                `
                SELECT
                    created_at

                FROM messages

                WHERE imei = ?

                ORDER BY
                    created_at ASC,
                    id ASC

                LIMIT 1
                `,
                [
                    imei
                ]
            );


        if (
            firstRows.length === 0
        ) {

            return res
                .status(404)
                .json({
                    error:
                        "No data available for this device"
                });
        }


        const firstAvailable =
            new Date(
                firstRows[0].created_at
            );


        // =================================================
        // EFFECTIVE START
        // =================================================

        const effectiveStart =
            requestedStart <
            firstAvailable

                ? firstAvailable

                : requestedStart;


        // =================================================
        // LATEST MESSAGE OF EACH DAY
        //
        // INTENTIONAL:
        //
        // You confirmed that the report should currently
        // use the latest data entry for each day.
        // =================================================

        const [rows] =
            await pool.execute(
                `
                SELECT
                    id,
                    payload,
                    iv,
                    auth_tag,
                    created_at

                FROM
                (
                    SELECT
                        m.id,
                        m.payload,
                        m.iv,
                        m.auth_tag,
                        m.created_at,

                        ROW_NUMBER() OVER (
                            PARTITION BY
                                DATE(m.created_at)

                            ORDER BY
                                m.created_at DESC,
                                m.id DESC
                        ) AS rn

                    FROM messages m

                    WHERE
                        m.imei = ?
                        AND m.created_at >= ?
                        AND m.created_at <= ?
                ) ranked

                WHERE rn = 1

                ORDER BY
                    created_at ASC
                `,
                [
                    imei,

                    toMysqlDateTime(
                        effectiveStart
                    ),

                    toMysqlDateTime(
                        requestedEnd
                    )
                ]
            );


        if (
            rows.length === 0
        ) {

            return res
                .status(404)
                .json({
                    error:
                        "No data available in selected date range"
                });
        }


        // =================================================
        // DETECT DEVICE TYPE
        //
        // Detect from actual payload.VD.
        // =================================================

        let firstPayload;

        try {

            firstPayload =
                parsePayload(
                    rows[0]
                );

        } catch (err) {

            console.error(
                "REPORT DEVICE TYPE PAYLOAD ERROR:",
                err.message
            );


            return res
                .status(500)
                .json({
                    error:
                        "Unable to determine device type"
                });
        }


        const deviceType =
            getPayloadDeviceType(
                firstPayload
            );


        if (
            deviceType !== 5 &&
            deviceType !== 7
        ) {

            return res
                .status(400)
                .json({
                    error:
                        "Unsupported device type"
                });
        }


        // =================================================
        // FILE NAME
        // =================================================

        const fromDate =
            formatFilenameDate(
                effectiveStart
            );

        const toDate =
            formatFilenameDate(
                requestedEnd
            );


        // const filename =
        //     `${imei}_${reportType}_${fromDate}T${toDate}.csv`;
        const filename =
    buildReportFilename(
        device.serial_number,
        reportType,
        fromDate,
        toDate
    );


        // =================================================
        // RESPONSE HEADERS
        // =================================================

        res.setHeader(
            "Content-Type",
            "text/csv; charset=utf-8"
        );


        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${filename}"`
        );


        // Excel UTF-8 BOM
        res.write(
            "\uFEFF"
        );


        // =================================================
        // FILE METADATA
        // =================================================

        res.write(
            `Report Type:,${csvValue(reportType)}\n`
        );

        // res.write(
        //                 `IMEI:,${csvValue(imei)}\n`

        // );


        // res.write(
        //     `Device Type:,VD${csvValue(deviceType)}\n`
        // );


        res.write(
    `Serial Number:,${csvValue(device.serial_number || "N/A")}\n`
);

        res.write(
            `From:,${csvValue(
                formatFilenameDate(
                    effectiveStart
                )
            )}\n`
        );

        res.write(
            `To:,${csvValue(
                formatFilenameDate(
                    requestedEnd
                )
            )}\n`
        );

        res.write("\n");


        // =================================================
        // GENERATE SELECTED REPORT
        // =================================================

        if (
            reportType ===
            "inverter-data"
        ) {

            writeInverterReport(
                res,
                rows,
                deviceType
            );

        } else if (
            reportType ===
            "event-fault-log"
        ) {

            writeFaultReport(
                res,
                rows,
                deviceType
            );
        }


        return res.end();


    } catch (err) {

        console.error(
            "REPORT DOWNLOAD ERROR:",
            err
        );


        if (
            res.headersSent
        ) {

            return res.end();
        }


        return res
            .status(500)
            .json({
                error:
                    "Failed to generate report"
            });
    }
};