// const pool = require("../config/database");

// const {
//     publishCommand
// } = require("../services/adminCommandService");

// const MAX_DEVICES = 100;

// // =====================================================
// // SEARCH REGISTERED DEVICES
// // =====================================================

// exports.searchDevices = async (req, res) => {

//     try {

//         const search = String(
//             req.query.search || ""
//         ).trim();

//         if (!/^\d{1,15}$/.test(search)) {
//             return res.status(400).json({
//                 error: "Enter 1 to 15 IMEI digits"
//             });
//         }

//         const [devices] = await pool.execute(
//             `
//             SELECT
//                 id,
//                 imei,
//                 solution,
//                 device_version
//             FROM devices
//             WHERE imei LIKE ?
//             ORDER BY imei ASC
//             LIMIT 30
//             `,
//             [`${search}%`]
//         );

//         return res.json({
//             success: true,
//             devices
//         });

//     } catch (err) {

//         console.error(
//             "ADMIN COMMAND SEARCH ERROR:",
//             err
//         );

//         return res.status(500).json({
//             error: "Failed to search devices"
//         });
//     }
// };


// // =====================================================
// // SEND COMMAND TO SELECTED DEVICES
// // =====================================================

// exports.sendCommand = async (req, res) => {

//     try {

//         const { imeis } = req.body;

//         if (
//             !Array.isArray(imeis) ||
//             imeis.length === 0 ||
//             imeis.length > MAX_DEVICES
//         ) {
//             return res.status(400).json({
//                 error: `Select between 1 and ${MAX_DEVICES} devices`
//             });
//         }

//         const uniqueImeis = [
//             ...new Set(imeis)
//         ];

//         if (
//             uniqueImeis.some(
//                 imei =>
//                     typeof imei !== "string" ||
//                     !/^\d{15}$/.test(imei)
//             )
//         ) {
//             return res.status(400).json({
//                 error: "Invalid IMEI in selection"
//             });
//         }

//         const placeholders =
//             uniqueImeis.map(() => "?").join(",");

//         const [devices] = await pool.execute(
//             `
//             SELECT
//                 imei,
//                 solution,
//                 device_version
//             FROM devices
//             WHERE imei IN (${placeholders})
//             `,
//             uniqueImeis
//         );

//         const deviceMap = new Map(
//             devices.map(device => [
//                 String(device.imei),
//                 device
//             ])
//         );

//         const results = [];

//         for (const imei of uniqueImeis) {

//             const device = deviceMap.get(imei);

//             if (!device) {
//                 results.push({
//                     imei,
//                     status: "failed",
//                     error: "Device not registered"
//                 });

//                 continue;
//             }

//             if (
//                 !device.device_version ||
//                 !device.solution
//             ) {
//                 results.push({
//                     imei,
//                     status: "failed",
//                     error: "Missing device topic information"
//                 });

//                 continue;
//             }

//             const result =
//                 await publishCommand(device);

//             results.push(result);
//         }

//         return res.json({
//             success: true,
//             total: results.length,
//             published: results.filter(
//                 result => result.status === "published"
//             ).length,
//             failed: results.filter(
//                 result => result.status === "failed"
//             ).length,
//             results
//         });

//     } catch (err) {

//         console.error(
//             "ADMIN SEND COMMAND ERROR:",
//             err
//         );

//         return res.status(500).json({
//             error: "Failed to send command"
//         });
//     }
// };








const pool = require("../config/database");

const {
    publishCommand,
} = require("../services/adminCommandService");

const MAX_DEVICES = 100;
const PAGE_SIZE = 30;
const MAX_COMMAND_BYTES = 1024;

// =====================================================
// VALIDATE FILTERS
// =====================================================
function readFilters(source) {
    const prefix = String(source.prefix ?? "").trim();

    const solution = String(
        source.solution ?? ""
    ).trim();

    const deviceVersion = String(
        source.deviceVersion ?? ""
    ).trim();

    const deviceType = String(
        source.deviceType ?? ""
    ).trim();

    const firmwareVersion = String(
        source.firmwareVersion ?? ""
    ).trim();

    if (prefix && !/^\d{1,15}$/.test(prefix)) {
        throw new Error(
            "IMEI prefix must contain 1 to 15 digits"
        );
    }

    if (
        solution.length > 100 ||
        deviceVersion.length > 100
    ) {
        throw new Error("Invalid filter length");
    }

    if (
        deviceType &&
        !/^\d+$/.test(deviceType)
    ) {
        throw new Error("Invalid device type");
    }

    if (
        deviceType &&
        !Number.isSafeInteger(Number(deviceType))
    ) {
        throw new Error("Invalid device type");
    }

    if (
        firmwareVersion &&
        !/^\d{1,30}$/.test(firmwareVersion)
    ) {
        throw new Error("Invalid firmware version");
    }

    return {
        prefix,
        solution,
        deviceVersion,
        deviceType,
        firmwareVersion
    };
}

// =====================================================
// BUILD SQL FILTERS
// =====================================================

function buildWhere(filters) {
    const conditions = [];
    const params = [];

    if (filters.prefix) {
        conditions.push("imei LIKE ?");
        params.push(`${filters.prefix}%`);
    }

    if (filters.solution) {
        conditions.push("solution = ?");
        params.push(filters.solution);
    }

    if (filters.deviceVersion) {
        conditions.push("device_version = ?");
        params.push(filters.deviceVersion);
    }

    if (filters.deviceType) {
    conditions.push("device_type = ?");
    params.push(Number(filters.deviceType));
}

if (filters.firmwareVersion) {
    conditions.push("firmware_version = ?");
    params.push(filters.firmwareVersion);
}

    return {
        where: conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "",
        params,
    };
}

// =====================================================
// GET FILTER DROPDOWN OPTIONS
// =====================================================
exports.getFilterOptions = async (req, res) => {
    try {
        const [solutions] = await pool.query(`
            SELECT DISTINCT solution
            FROM devices
            WHERE solution IS NOT NULL
              AND solution <> ''
            ORDER BY solution
        `);

        const [versions] = await pool.query(`
            SELECT DISTINCT device_version
            FROM devices
            WHERE device_version IS NOT NULL
              AND device_version <> ''
            ORDER BY device_version
        `);

        const [deviceTypes] = await pool.query(`
            SELECT DISTINCT device_type
            FROM devices
            WHERE device_type IS NOT NULL
            ORDER BY device_type
        `);

        const [firmwareVersions] = await pool.query(`
            SELECT DISTINCT firmware_version
            FROM devices
            WHERE firmware_version IS NOT NULL
              AND firmware_version <> ''
            ORDER BY firmware_version
        `);

        return res.json({
            success: true,

            solutions: solutions.map(
                row => row.solution
            ),

            versions: versions.map(
                row => row.device_version
            ),

            deviceTypes: deviceTypes.map(
                row => row.device_type
            ),

            firmwareVersions: firmwareVersions.map(
                row => row.firmware_version
            )
        });

    } catch (err) {
        console.error(
            "FILTER OPTIONS ERROR:",
            err
        );

        return res.status(500).json({
            error: "Failed to load filter options"
        });
    }
};

// =====================================================
// SEARCH DEVICES WITH FILTERS
// =====================================================

exports.searchDevices = async (req, res) => {
    let filters;

    try {
        filters = readFilters(req.query);
    } catch (err) {
        return res.status(400).json({
            error: err.message,
        });
    }

    try {
        const requestedPage = Number(req.query.page || 1);

        if (
            !Number.isSafeInteger(requestedPage) ||
            requestedPage < 1 ||
            requestedPage > 1000000
        ) {
            return res.status(400).json({
                error: "Invalid page number",
            });
        }

        const { where, params } = buildWhere(filters);

        const [countRows] = await pool.execute(
            `SELECT COUNT(*) AS total
             FROM devices
             ${where}`,
            params
        );

        const total = Number(countRows[0].total);
        const offset = (requestedPage - 1) * PAGE_SIZE;

        // Integer values are validated before interpolation.
        const [devices] = await pool.execute(
            `
          SELECT
    id,
    imei,
    solution,
    device_version,
    device_type,
    firmware_version,
    firmware_vd
FROM devices
            ${where}
            ORDER BY imei ASC
            LIMIT ${PAGE_SIZE}
            OFFSET ${offset}
            `,
            params
        );

        return res.json({
            success: true,
            devices,
            total,
            page: requestedPage,
            pageSize: PAGE_SIZE,
            totalPages: Math.ceil(total / PAGE_SIZE),
        });
    } catch (err) {
        console.error("DEVICE FILTER ERROR:", err);

        return res.status(500).json({
            error: "Failed to search devices",
        });
    }
};

// =====================================================
// SELECT ALL MATCHING DEVICES
// =====================================================

exports.selectMatchingDevices = async (req, res) => {
    let filters;

    try {
        filters = readFilters(req.body || {});
    } catch (err) {
        return res.status(400).json({
            error: err.message,
        });
    }

    if (
    !filters.prefix &&
    !filters.solution &&
    !filters.deviceVersion &&
    !filters.deviceType &&
    !filters.firmwareVersion
) {
    return res.status(400).json({
        error: "Apply at least one filter before bulk selection"
    });
}
    {
        return res.status(400).json({
            error: "Apply at least one filter before bulk selection",
        });
    }

    try {
        const { where, params } = buildWhere(filters);

        const [devices] = await pool.execute(
            `
            SELECT
                imei,
                solution,
                device_version
            FROM devices
            ${where}
            ORDER BY imei ASC
            LIMIT ${MAX_DEVICES + 1}
            `,
            params
        );

        if (devices.length > MAX_DEVICES) {
            return res.status(400).json({
                error:
                    `More than ${MAX_DEVICES} devices match. ` +
                    "Narrow your filters before selecting all.",
            });
        }

        return res.json({
            success: true,
            devices,
            total: devices.length,
        });
    } catch (err) {
        console.error("BULK SELECTION ERROR:", err);

        return res.status(500).json({
            error: "Failed to select matching devices",
        });
    }
};

// =====================================================
// SEND EDITABLE PLAIN-TEXT COMMAND
// =====================================================

exports.sendCommand = async (req, res) => {
    try {
        const { imeis, command } = req.body || {};

        if (
            !Array.isArray(imeis) ||
            imeis.length === 0 ||
            imeis.length > MAX_DEVICES
        ) {
            return res.status(400).json({
                error:
                    `Select between 1 and ${MAX_DEVICES} devices`,
            });
        }

        if (
            typeof command !== "string" ||
            !command.trim() ||
            Buffer.byteLength(command, "utf8") >
                MAX_COMMAND_BYTES
        ) {
            return res.status(400).json({
                error:
                    "Command must contain 1 to 1024 UTF-8 bytes",
            });
        }

        const uniqueImeis = [...new Set(imeis)];

        if (
            uniqueImeis.some(
                imei =>
                    typeof imei !== "string" ||
                    !/^\d{15}$/.test(imei)
            )
        ) {
            return res.status(400).json({
                error: "Invalid IMEI in selection",
            });
        }

        const placeholders = uniqueImeis
            .map(() => "?")
            .join(",");

        const [devices] = await pool.execute(
            `
            SELECT
                imei,
                solution,
                device_version
            FROM devices
            WHERE imei IN (${placeholders})
            `,
            uniqueImeis
        );

        const deviceMap = new Map(
            devices.map(device => [
                String(device.imei),
                device,
            ])
        );

        const results = [];

        for (const imei of uniqueImeis) {
            const device = deviceMap.get(imei);

            if (!device) {
                results.push({
                    imei,
                    status: "failed",
                    error: "Device not registered",
                });
                continue;
            }

            if (
                !device.solution ||
                !device.device_version ||
                !/^[A-Za-z0-9_-]+$/.test(device.solution) ||
                !/^[A-Za-z0-9_-]+$/.test(
                    device.device_version
                )
            ) {
                results.push({
                    imei,
                    status: "failed",
                    error: "Invalid device topic information",
                });
                continue;
            }

            results.push(
                await publishCommand(device, command)
            );
        }

        return res.json({
            success: true,
            total: results.length,
            published: results.filter(
                result => result.status === "published"
            ).length,
            failed: results.filter(
                result => result.status === "failed"
            ).length,
            unknown: results.filter(
                result => result.status === "unknown"
            ).length,
            results,
        });
    } catch (err) {
        console.error("SEND COMMAND ERROR:", err);

        return res.status(500).json({
            error: "Failed to send command",
        });
    }
};