// =====================================================
// Manage MNRE API clients (table mnre_clients)
//
// Run from the server folder:
//   node scripts/mnreClient.js create <clientId>
//   node scripts/mnreClient.js rotate <clientId>
//   node scripts/mnreClient.js lock   <clientId>
//   node scripts/mnreClient.js unlock <clientId>
//   node scripts/mnreClient.js list
//
// create / rotate print the new secret ONCE. It is not
// stored anywhere in plain text: copy it straight into the
// password-protected file for MNRE (Spec Section 3), never
// into chat, email body, notes or git.
//
// rotate keeps the previous secret valid for 7 days.
// =====================================================

require("dotenv").config({ path: require("path").join(__dirname, "..", ".env"), quiet: true });

const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const pool = require("../src/config/database");

const ROTATION_DAYS = 7;

//creates new client Secret
function newSecret() {
    return crypto.randomBytes(32).toString("base64url");
}

//prints the clientId and secret to console
function printSecret(clientId, secret) {
    console.log("");
    console.log("clientId     :", clientId);
    console.log("clientSecret :", secret);
    console.log("");
    console.log("Shown only once. Store it securely now.");
}

//finds client in database by clientId
async function findClient(clientId) {
    const [rows] = await pool.execute(
        "SELECT client_id, status FROM mnre_clients WHERE client_id = ? LIMIT 1",
        [clientId]
    );
    return rows[0];
}

//main function to handle command line arguments and perform actions
async function main() {
    const [command, clientId] = process.argv.slice(2);

    if (command === "list") {
        const [rows] = await pool.execute(
            `SELECT client_id, status,
                    old_secret_expires_at, created_at, updated_at
             FROM mnre_clients ORDER BY id`
        );
        console.table(rows);
        return;
    }

    if (!["create", "rotate", "lock", "unlock"].includes(command) || !clientId) {
        console.log("Usage: node scripts/mnreClient.js <create|rotate|lock|unlock> <clientId>");
        console.log("       node scripts/mnreClient.js list");
        process.exitCode = 1;
        return;
    }

    const existing = await findClient(clientId);

    if (command === "create") {
        if (existing) {
            console.log(`Client "${clientId}" already exists. Use rotate.`);
            process.exitCode = 1;
            return;
        }

        const secret = newSecret();

        await pool.execute(
            "INSERT INTO mnre_clients (client_id, secret_hash) VALUES (?, ?)",
            [clientId, await bcrypt.hash(secret, 10)]
        );

        printSecret(clientId, secret);
        return;
    }

    // For rotate, lock, unlock, the client must already exist.
    if (!existing) {
        console.log(`Client "${clientId}" not found.`);
        process.exitCode = 1;
        return;
    }

    if (command === "rotate") {
        const secret = newSecret();

        await pool.execute(
            `UPDATE mnre_clients
             SET old_secret_hash = secret_hash,
                 old_secret_expires_at = DATE_ADD(NOW(), INTERVAL ? DAY),
                 secret_hash = ?
             WHERE client_id = ?`,
            [ROTATION_DAYS, await bcrypt.hash(secret, 10), clientId]
        );

        printSecret(clientId, secret);
        console.log(`Previous secret stays valid for ${ROTATION_DAYS} days.`);
        return;
    }

    const status = command === "lock" ? "LOCKED" : "ACTIVE";

    await pool.execute(
        "UPDATE mnre_clients SET status = ? WHERE client_id = ?",
        [status, clientId]
    );

    console.log(`Client "${clientId}" is now ${status}.`);
}

main()
    .catch((err) => {
        console.error("Error:", err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
