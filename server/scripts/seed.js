// Load test data from server/seeds. LOCAL DATABASE ONLY.
//
//   npm run seed                            all files in seeds/, in name order
//   npm run seed -- mnre_api2_test_data     one file (.sql is optional)
//
// Run npm run migrate first.

require("dotenv").config({ quiet: true });
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

const SEEDS_FOLDER = path.join(__dirname, "..", "seeds");
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"];

function pickFiles() {
    const wanted = process.argv[2];

    if (!wanted) {
        return fs.readdirSync(SEEDS_FOLDER)
            .filter((name) => name.endsWith(".sql"))
            .sort();
    }

    const fileName = wanted.endsWith(".sql") ? wanted : `${wanted}.sql`;
    if (!fs.existsSync(path.join(SEEDS_FOLDER, fileName))) {
        throw new Error(`No such file: seeds/${fileName}`);
    }
    return [fileName];
}

async function main() {
    // Seeds add fake devices: never on the production database
    if (!LOCAL_HOSTS.includes(process.env.DB_HOST)) {
        console.log("Stopped: DB_HOST in .env is not this computer. Seeds are for a local database only.");
        process.exitCode = 1;
        return;
    }

    const files = pickFiles();

    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
        database: process.env.DB_NAME,
        multipleStatements: true // a seed file has many statements
    });

    try {
        console.log(`Database: ${process.env.DB_NAME} (local)`);

        for (const fileName of files) {
            const sql = fs.readFileSync(path.join(SEEDS_FOLDER, fileName), "utf8");
            try {
                await connection.query(sql);
            } catch (err) {
                // Each seed file has START TRANSACTION, so nothing of it was saved
                throw new Error(`${fileName}: ${err.message} (nothing from this file was saved; missing table or column? run npm run migrate)`);
            }
            console.log(`Seeded: ${fileName}`);
        }
    } finally {
        await connection.end();
    }
}

main().catch((err) => {
    console.error("Error:", err.message);
    process.exitCode = 1;
});
