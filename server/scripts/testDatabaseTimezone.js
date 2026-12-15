require("dotenv").config({
    path: require("path").join(
        __dirname,
        "../.env"
    )
});

const pool = require(
    "../src/config/database"
);

async function runTest() {

    console.log("\nNODE.JS TIMEZONE");

    console.log({
        timezone:
            Intl.DateTimeFormat()
                .resolvedOptions()
                .timeZone,

        localTime:
            new Date().toString(),

        utcTime:
            new Date().toISOString(),

        offset:
            new Date().getTimezoneOffset()
    });

    const [rows] = await pool.execute(`
        SELECT
            @@global.time_zone
                AS global_timezone,

            @@session.time_zone
                AS session_timezone,

            @@system_time_zone
                AS system_timezone,

            CAST(NOW() AS CHAR)
                AS mysql_current_time,

            CAST(UTC_TIMESTAMP() AS CHAR)
                AS mysql_utc_time,

            TIMEDIFF(
                NOW(),
                UTC_TIMESTAMP()
            ) AS timezone_difference
    `);

    console.log("\nMYSQL TIMEZONE");

    console.table(rows);

    const testDate = new Date();

    const [dateRows] = await pool.execute(
        `
        SELECT CAST(? AS CHAR) AS driver_date
        `,
        [testDate]
    );

    console.log("\nDRIVER DATE CONVERSION");

    console.log({
        originalUtc: testDate.toISOString(),
        originalLocal: testDate.toString(),
        mysqlDriverDate: dateRows[0].driver_date
    });

}

runTest()
    .catch(error => {

        console.error(error.message);

        process.exitCode = 1;

    })
    .finally(async () => {

        await pool.end();

    });