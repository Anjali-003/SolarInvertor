// =====================================================
// Manage MNRE API clients (table mnre_clients)
//
// Run from the server folder.
//
// Easy way, a menu asks what to do (arrow keys + Enter):
//   npm run client
//
// Or in one line:
//   npm run client -- create <clientId>
//   npm run client -- rotate <clientId>
//   npm run client -- lock   <clientId>
//   npm run client -- unlock <clientId>
//   npm run client -- list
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
const { select, input, confirm } = require("@inquirer/prompts");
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

// =====================================================
// ACTIONS
// =====================================================

async function listClients() {
    const [rows] = await pool.execute(
        `SELECT client_id, status,
                old_secret_expires_at, created_at, updated_at
         FROM mnre_clients ORDER BY id`
    );
    return rows;
}

async function createClient(clientId) {
    if (await findClient(clientId)) {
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
}

async function rotateSecret(clientId) {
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
}

async function setStatus(clientId, status) {
    await pool.execute(
        "UPDATE mnre_clients SET status = ? WHERE client_id = ?",
        [status, clientId]
    );

    console.log(`Client "${clientId}" is now ${status}.`);
}

// Runs one command. clientId is already checked to exist,
// except for create.
async function run(command, clientId) {
    if (command === "list") {
        console.table(await listClients());
        return;
    }

    if (command === "create") {
        await createClient(clientId);
        return;
    }

    if (!(await findClient(clientId))) {
        console.log(`Client "${clientId}" not found.`);
        process.exitCode = 1;
        return;
    }

    if (command === "rotate") {
        await rotateSecret(clientId);
        return;
    }

    await setStatus(clientId, command === "lock" ? "LOCKED" : "ACTIVE");
}

// =====================================================
// MENU (npm run client, with no arguments)
// =====================================================

async function askAndRun() {
    const command = await select({
        message: "What do you want to do?",
        choices: [
            { name: "List clients", value: "list" },
            { name: "Create a new client", value: "create" },
            { name: "Rotate secret (old one works 7 more days)", value: "rotate" },
            { name: "Lock a client", value: "lock" },
            { name: "Unlock a client", value: "unlock" }
        ]
    });

    if (command === "list") {
        await run("list");
        return;
    }

    if (command === "create") {
        const clientId = await input({
            message: "New clientId:",
            validate: (value) => value.trim() !== "" || "clientId cannot be empty"
        });
        await run("create", clientId.trim());
        return;
    }

    // rotate / lock / unlock: pick from the clients that exist
    const clients = await listClients();
    if (clients.length === 0) {
        console.log("No clients yet. Create one first.");
        return;
    }

    const clientId = await select({
        message: "Which client?",
        choices: clients.map((c) => ({ name: `${c.client_id} (${c.status})`, value: c.client_id }))
    });

    // Rotate gives the portal a new secret, and lock stops it
    // (on Production that turns the MNRE APIs off), so ask once more
    if (command === "rotate" || command === "lock") {
        const sure = await confirm({ message: `${command} "${clientId}"? Are you sure?`, default: false });
        if (!sure) {
            console.log("Nothing changed.");
            return;
        }
    }

    await run(command, clientId);
}

// =====================================================
// START
// =====================================================

async function main() {
    const [command, clientId] = process.argv.slice(2);

    if (!command) {
        await askAndRun();
        return;
    }

    const needsClientId = ["create", "rotate", "lock", "unlock"].includes(command);
    if (command !== "list" && (!needsClientId || !clientId)) {
        console.log("Usage: npm run client                  (menu)");
        console.log("       npm run client -- <create|rotate|lock|unlock> <clientId>");
        console.log("       npm run client -- list");
        process.exitCode = 1;
        return;
    }

    await run(command, clientId);
}

main()
    .catch((err) => {
        // Ctrl+C inside the menu
        if (err.name === "ExitPromptError") {
            console.log("Cancelled.");
            return;
        }
        console.error("Error:", err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
