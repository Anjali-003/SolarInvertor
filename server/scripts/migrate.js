// =====================================================
// Run all pending migrations in server/migrations, in order
//
// Usage (from the server folder):
//   npm run migrate                 (local database)
//   npm run migrate -- --remote     (any other DB_HOST, e.g. the VPS)
//
// Each file that has run is written to the table schema_migrations,
// so it never runs twice. Run it again at any time: it only does
// the files that are new.
//
// Files run before this script existed: if a file fails because
// its table or column is already there, it is marked as done.
// =====================================================

require("dotenv").config({ quiet: true });
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

const MIGRATIONS_FOLDER = path.join(__dirname, "..", "migrations");
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"];

// MySQL errors that mean "this change is already in the database"
const ALREADY_DONE_ERRORS = [
    "ER_TABLE_EXISTS_ERROR", // CREATE TABLE, table exists
    "ER_DUP_FIELDNAME",      // ADD COLUMN, column exists
    "ER_DUP_KEYNAME"         // ADD INDEX, index exists
];

async function main() {
    const isLocal = LOCAL_HOSTS.includes(process.env.DB_HOST);
    if (!isLocal && !process.argv.includes("--remote")) {
        console.log("Stopped: DB_HOST in .env is not this computer.");
        console.log("To migrate that database on purpose: npm run migrate -- --remote");
        process.exitCode = 1;
        return;
    }

    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        database: process.env.DB_NAME,
        multipleStatements: true // a file can have many statements
    });

    try {
        console.log(`Database: ${process.env.DB_NAME} (${isLocal ? "local" : "REMOTE"})`);

        await connection.query(
            `CREATE TABLE IF NOT EXISTS schema_migrations (
                file_name varchar(255) NOT NULL PRIMARY KEY,
                run_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
            )`
        );

        const [doneRows] = await connection.query("SELECT file_name FROM schema_migrations");
        const doneFiles = doneRows.map((row) => row.file_name);

        // 001_..., 002_..., 003_...: name order is run order
        const allFiles = fs.readdirSync(MIGRATIONS_FOLDER)
            .filter((name) => name.endsWith(".sql"))
            .sort();

        let ranCount = 0;

        for (const fileName of allFiles) {
            if (doneFiles.includes(fileName)) {
                continue;
            }

            const sql = fs.readFileSync(path.join(MIGRATIONS_FOLDER, fileName), "utf8");

            try {
                await connection.query(sql);
                console.log(`Ran:          ${fileName}`);
                ranCount++;
            } catch (err) {
                if (!ALREADY_DONE_ERRORS.includes(err.code)) {
                    throw new Error(`${fileName}: ${err.message}`);
                }
                console.log(`Already done: ${fileName} (${err.message})`);
            }

            await connection.query(
                "INSERT INTO schema_migrations (file_name) VALUES (?)",
                [fileName]
            );
        }

        console.log(ranCount === 0 ? "Nothing new to run." : `${ranCount} migration(s) ran.`);
    } finally {
        await connection.end();
    }
}

main().catch((err) => {
    console.error("Error:", err.message);
    process.exitCode = 1;
});
