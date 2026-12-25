// =====================================================
// REGISTER DATA LOGGERS (admin Register Device page)
//
// A saved logger (imei_list) starts to work only after it is
// registered (devices): it gets its MQTT password and the server
// starts to listen to its messages.
// Waiting = saved with a serial number, but not registered yet.
//
// GET /api/admin/register/options
//   -> { waiting, serialMissing, versions, solutions }
//     versions   used before, newest first
//     solutions  their inverter type is known
// GET /api/admin/register/loggers?search=&page=1
//   -> { loggers: [{ imei, serial }], total, pages }  newest first
// GET /api/admin/register/imeis?search=
//   -> { imeis, serials }   all that match, in the same order,
//                           for "Select all"
// POST /api/admin/register
//      { imeis, solution, deviceVersion, deviceType }
//   -> { registered, loggers: [{ imei, serial }] }
//     only those registered now, and how many they are
//     deviceType  5 or 7, only needed for a new solution
// =====================================================

const crypto = require("crypto");

const pool = require("../config/database");
const { subscribeDevice } = require("../services/mqttSubscription");

const LOGGERS_PER_PAGE = 50;

// In one request. Same as in frontend AdminRegisterDevice.jsx,
// which sends more loggers in several requests.
const MAX_IMEIS = 1000;

// Inverter types (VD) that mqttHandler.js can read. It refuses the
// messages of a device that is registered with another type.
const DEVICE_TYPES = [5, 7];

const SOLUTION_TYPES = { DL01: 5, DL02: 7 };

// Both are a part of the MQTT topic. Send Command accepts only
// these characters too.
const VERSION_FORMAT = /^[A-Za-z0-9_-]{1,30}$/;
const SOLUTION_FORMAT = /^[A-Z0-9_-]{1,30}$/;

const NOT_REGISTERED = "NOT EXISTS (SELECT 1 FROM devices AS d WHERE d.imei = l.imei)";
const HAS_SERIAL = "TRIM(COALESCE(l.serial_number, '')) <> ''";
const WAITING = `${HAS_SERIAL} AND ${NOT_REGISTERED}`;

// { where, params } of the waiting loggers that match the search
function findWaiting(query) {
    // Only letters and digits, like the saved IMEIs and serials
    const search = String(query.search || "")
        .replace(/[^a-z0-9]/gi, "")
        .slice(0, 50);

    if (!search) return { where: WAITING, params: [] };

    return {
        where: `${WAITING} AND (l.imei LIKE ? OR l.serial_number LIKE ?)`,
        params: [`%${search}%`, `%${search}%`],
    };
}

// Used before, newest first: [{ version, solution, deviceType }]
async function findUsedPairs() {
    const [rows] = await pool.execute(
        `
        SELECT device_version AS version, solution, device_type AS deviceType
        FROM devices
        GROUP BY device_version, solution, device_type
        ORDER BY MAX(id) DESC
        `,
    );

    return rows.filter(
        (row) =>
            VERSION_FORMAT.test(row.version) &&
            SOLUTION_FORMAT.test(row.solution) &&
            DEVICE_TYPES.includes(row.deviceType),
    );
}

// { DL01: 5, ... }: the fixed ones, and those registered before
function findSolutionTypes(usedPairs) {
    const types = { ...SOLUTION_TYPES };
    for (const { solution, deviceType } of usedPairs) types[solution] ??= deviceType;

    return types;
}

function createMqttPassword() {
    return crypto.randomBytes(24).toString("base64").replace(/[+/=]/g, "").slice(0, 24);
}

exports.getOptions = async (req, res) => {
    try {
        const [[counts]] = await pool.execute(
            `
            SELECT
                COALESCE(SUM(${HAS_SERIAL}), 0) AS waiting,
                COALESCE(SUM(NOT (${HAS_SERIAL})), 0) AS serialMissing
            FROM imei_list AS l
            WHERE ${NOT_REGISTERED}
            `,
        );

        const usedPairs = await findUsedPairs();

        return res.json({
            waiting: Number(counts.waiting),
            serialMissing: Number(counts.serialMissing),
            versions: [...new Set(usedPairs.map((pair) => pair.version))],
            solutions: Object.keys(findSolutionTypes(usedPairs)),
        });
    } catch (err) {
        console.error("Register options failed:", err);

        return res.status(500).json({ error: "Failed to load Data Loggers." });
    }
};

exports.getWaitingLoggers = async (req, res) => {
    const { where, params } = findWaiting(req.query);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const offset = (page - 1) * LOGGERS_PER_PAGE;

    try {
        const [[{ total }]] = await pool.execute(
            `SELECT COUNT(*) AS total FROM imei_list AS l WHERE ${where}`,
            params,
        );

        const [loggers] = await pool.execute(
            `
            SELECT l.imei, l.serial_number AS serial
            FROM imei_list AS l
            WHERE ${where}
            ORDER BY l.id DESC
            LIMIT ${LOGGERS_PER_PAGE} OFFSET ${offset}
            `,
            params,
        );

        return res.json({ loggers, total, pages: Math.ceil(total / LOGGERS_PER_PAGE) });
    } catch (err) {
        console.error("Waiting loggers failed:", err);

        return res.status(500).json({ error: "Failed to load Data Loggers." });
    }
};

exports.getWaitingImeis = async (req, res) => {
    const { where, params } = findWaiting(req.query);

    try {
        const [rows] = await pool.execute(
            `
            SELECT l.imei, l.serial_number AS serial
            FROM imei_list AS l
            WHERE ${where}
            ORDER BY l.id DESC
            `,
            params,
        );

        return res.json({
            imeis: rows.map((row) => row.imei),
            serials: rows.map((row) => row.serial),
        });
    } catch (err) {
        console.error("Waiting IMEIs failed:", err);

        return res.status(500).json({ error: "Failed to load Data Loggers." });
    }
};

exports.registerLoggers = async (req, res) => {
    const imeis = req.body?.imeis;
    const solution = String(req.body?.solution || "")
        .trim()
        .toUpperCase();
    const deviceVersion = String(req.body?.deviceVersion || "").trim();

    if (
        !Array.isArray(imeis) ||
        imeis.length === 0 ||
        imeis.length > MAX_IMEIS ||
        !imeis.every((imei) => /^\d{15}$/.test(imei))
    ) {
        return res.status(400).json({ error: `Please select 1 to ${MAX_IMEIS} Data Loggers.` });
    }

    if (!SOLUTION_FORMAT.test(solution)) {
        return res.status(400).json({
            error: "Solution can have only letters, digits, - and _ (like DL01).",
        });
    }

    if (!VERSION_FORMAT.test(deviceVersion)) {
        return res.status(400).json({
            error: "Device version can have only letters, digits, - and _ (like SST01).",
        });
    }

    let waiting;

    try {
        // The type of a known solution is fixed, only a new one is asked
        const types = findSolutionTypes(await findUsedPairs());
        const deviceType = types[solution] || Number(req.body?.deviceType);

        if (!DEVICE_TYPES.includes(deviceType)) {
            return res.status(400).json({
                error: `${solution} is a new solution. Please choose its inverter type.`,
            });
        }

        // Some may have been registered meanwhile, they are left out
        [waiting] = await pool.query(
            `
            SELECT l.imei, l.serial_number AS serial
            FROM imei_list AS l
            WHERE l.imei IN (?) AND ${WAITING}
            `,
            [imeis],
        );

        if (waiting.length === 0) return res.json({ registered: 0, loggers: [] });

        // One INSERT: either all of them are saved or none
        // await pool.query(
        //     `
        //     INSERT INTO devices (imei, solution, device_version, device_type, mqtt_password)
        //     VALUES ?
        //     `,
        //     [
        //         waiting.map(({ imei }) => [
        //             imei,
        //             solution,
        //             deviceVersion,
        //             deviceType,
        //             createMqttPassword(),
        //         ]),
        //     ],
        // );
         await pool.query(
            `
            INSERT INTO devices (imei, solution, device_version, device_type)
            VALUES ?
            `,
            [
                waiting.map(({ imei }) => [
                    imei,
                    solution,
                    deviceVersion,
                    deviceType,
                ]),
            ],
        );
    } catch (err) {
        console.error("Registering loggers failed:", err);

        return res.status(500).json({ error: "The Data Loggers could not be registered." });
    }

    // They are saved already. If this fails, the server subscribes to
    // all registered devices again at its next MQTT connection.
    try {
        for (const { imei } of waiting) subscribeDevice(imei, solution, deviceVersion);
    } catch (err) {
        console.error("MQTT subscription failed:", err);
    }

    return res.json({ registered: waiting.length, loggers: waiting });
};
