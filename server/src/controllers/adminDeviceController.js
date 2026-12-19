const pool = require("../config/database");
const crypto = require("crypto");
const { decrypt } = require("../utils/encryption");

const {
    subscribeDevice
} = require("../services/mqttSubscription");

// =====================================================
// ADMIN DEVICE CONTROLLER
//
// Handles device management for the admin role. These
// endpoints return and operate on all devices.
// =====================================================

// =====================================================
// DEVICES LIST (one page at a time)
//
// GET /api/admin/devices?search=&capacity=&status=&sort=&beforeId=&beforeAt=
//   -> { devices, hasMore }
// GET /api/admin/devices/counts?search=&capacity=
//   -> { all, active, nodata }
//
// search    words matched against IMEI, logger serial,
//           solution, plant name and address
// capacity  upto2, 2to3, 3to10, above10 or unknown (rated kW)
// status    "active" = has sent data at least once,
//           "nodata" = never sent any
// sort      "stale" = oldest last data first, then devices that
//           never sent any. Otherwise newest device first.
// beforeId  last id of the previous page, to get the next one
// beforeAt  with sort=stale: last_data_at of that same device,
//           empty if it never sent data
//
// sort=stale looks up the last message of every device, so it gets
// slower as devices grow (about 6 s for 1 lakh). Beyond that, keep
// the last data time in an indexed column of devices.
//
// Counting has to look at every device, so it is a separate
// request and the list does not wait for it.
// =====================================================

const DEVICES_PER_PAGE = 50;

// NO_SEMIJOIN: check device by device and stop at a full page,
// instead of first collecting every IMEI in messages.
const HAS_DATA = `EXISTS (
  SELECT /*+ NO_SEMIJOIN() */ 1 FROM messages AS m WHERE m.imei = d.imei
)`;

// Time of the device's last message, null = never sent any
const LAST_DATA_AT = `(
  SELECT m.created_at FROM messages AS m
  WHERE m.imei = d.imei
  ORDER BY m.created_at DESC
  LIMIT 1
)`;

// capacity filter: key from the app -> condition on rated_capacity_kw.
// Slabs follow PM Surya Ghar CFA (2 kW, 3 kW), plus 10 kW for big
// plants. "unknown" = capacity not read from the inverter yet.
// Any other value = no filter.
const CAPACITY_FILTERS = {
    upto2: "d.rated_capacity_kw > 0 AND d.rated_capacity_kw <= 2",
    "2to3": "d.rated_capacity_kw > 2 AND d.rated_capacity_kw <= 3",
    "3to10": "d.rated_capacity_kw > 3 AND d.rated_capacity_kw <= 10",
    above10: "d.rated_capacity_kw > 10",
    unknown: "(d.rated_capacity_kw IS NULL OR d.rated_capacity_kw <= 0)",
};

// Every word must be found in one of the fields. For each word one
// JOIN keeps only the devices whose IMEI is in the matching list.
// IMEI and serial ignore dashes: "ssgs-01k2" finds "SSGS01K2...".
function buildDeviceSearch(search) {
    const words = String(search || "").slice(0, 100).split(/\s+/);
    let joins = "";
    const params = [];

    for (const word of words) {
        const plain = word.replace(/[^\p{L}\p{M}\p{N}]/gu, "");
        if (!plain) continue;

        const code = `%${plain}%`;
        const text = `%${word.replace(/[\\%_]/g, "\\$&")}%`; // % and _ are wildcards in LIKE
        const name = `word${params.length}`;

        joins += `
JOIN (
  SELECT imei FROM devices WHERE imei LIKE ? OR solution LIKE ?
  UNION
  SELECT imei FROM imei_list WHERE serial_number LIKE ?
  UNION
  SELECT imei FROM device_inverters
  WHERE removed_at IS NULL AND (plant_name LIKE ? OR address LIKE ?)
) AS ${name} ON ${name}.imei = d.imei`;
        params.push(code, text, code, text, text);
    }

    return { joins, params };
}

exports.getAdminDevices = async (req, res) => {
    try {

        const { status, beforeAt } = req.query;

        // Devices without data have no time to sort by: newest first
        const stale = req.query.sort === "stale" && status !== "nodata";
        const beforeId = Number.parseInt(req.query.beforeId, 10);

        const { joins, params } = buildDeviceSearch(req.query.search);
        const where = [];

        const capacity = CAPACITY_FILTERS[req.query.capacity];
        if (capacity) where.push(capacity);

        if (status === "active" && !stale) where.push(HAS_DATA);
        if (status === "nodata") where.push(`NOT ${HAS_DATA}`);

        // Rows after the last one of the previous page, in the same order
        if (beforeId && !stale) {
            where.push("d.id < ?");
            params.push(beforeId);
        }

        const having = [];

        if (stale && status === "active") having.push("last_at IS NOT NULL");

        if (beforeId && stale && beforeAt) {
            having.push(`(last_at > CAST(? AS DATETIME(6))
    OR (last_at = CAST(? AS DATETIME(6)) AND id < ?)
    OR last_at IS NULL)`);
            params.push(beforeAt, beforeAt, beforeId);
        } else if (beforeId && stale) {
            having.push("last_at IS NULL AND id < ?");
            params.push(beforeId);
        }

        const pageColumns = stale ? `d.id, ${LAST_DATA_AT} AS last_at` : "d.id";
        const pageOrder = stale ? "last_at IS NULL, last_at, id DESC" : "d.id DESC";
        const listOrder = stale
            ? "page.last_at IS NULL, page.last_at, d.id DESC"
            : "d.id DESC";

        // "page" picks the ids first, then the details are read for
        // those rows only. One extra row tells if there is a next page.
        //
        // plant_name, address  site of the inverter now on this logger
        //                      (latest open row only, so a device
        //                      never appears twice)
        // seconds_since_data   age of the last message, null = never
        //                      sent. Counted by MySQL, so time zones
        //                      do not matter.
        // last_data_at         the same time as text, for beforeAt
        const [rows] = await pool.execute(
            `
SELECT
  d.id,
  d.imei,
  d.solution,
  d.rated_capacity_kw,
  il.serial_number,
  di.plant_name,
  di.address,
  TIMESTAMPDIFF(SECOND, ${LAST_DATA_AT}, NOW()) AS seconds_since_data,
  CAST(${LAST_DATA_AT} AS CHAR) AS last_data_at
FROM (
  SELECT ${pageColumns}
  FROM devices AS d ${joins}
  ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
  ${having.length ? `HAVING ${having.join(" AND ")}` : ""}
  ORDER BY ${pageOrder}
  LIMIT ${DEVICES_PER_PAGE + 1}
) AS page
JOIN devices AS d ON d.id = page.id
LEFT JOIN imei_list AS il ON il.imei = d.imei
LEFT JOIN device_inverters AS di ON di.id = (
  SELECT x.id
  FROM device_inverters AS x
  WHERE x.imei = d.imei AND x.removed_at IS NULL
  ORDER BY x.installed_at DESC, x.id DESC
  LIMIT 1
)
ORDER BY ${listOrder}
`,
            params
        );

        res.json({
            devices: rows.slice(0, DEVICES_PER_PAGE),
            hasMore: rows.length > DEVICES_PER_PAGE
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: err.message
        });

    }
};

// Numbers for the filter buttons: search and capacity applied, status not
exports.getAdminDeviceCounts = async (req, res) => {
    try {

        const { joins, params } = buildDeviceSearch(req.query.search);
        const capacity = CAPACITY_FILTERS[req.query.capacity];

        const [[row]] = await pool.execute(
            `
SELECT
  COUNT(*) AS total,
  COALESCE(SUM(${HAS_DATA}), 0) AS active
FROM devices AS d ${joins}
${capacity ? `WHERE ${capacity}` : ""}
`,
            params
        );

        const all = Number(row.total);
        const active = Number(row.active);

        res.json({ all, active, nodata: all - active });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: err.message
        });

    }
};

// Get details of a specific device
// exports.getDeviceDetails = async (req, res) => {

//     try {

//         const { id } = req.params;

//         const [rows] = await pool.execute(
//             `
//       SELECT *
//       FROM devices
//       WHERE id = ?
//       `,
//             [id]
//         );

//         if (rows.length === 0) {

//             return res.status(404).json({
//                 error: "Device not found"
//             });

//         }

//         res.json(rows[0]);

//     } catch (err) {

//         res.status(500).json({
//             error: err.message
//         });

//     }

// };


// Get device info + latest telemetry combined, for the admin device details page
exports.getAdminDeviceDetails = async (req, res) => {
    try {
        const { id } = req.params;

        // 1. Get the device, with its logger serial and plant.
        // Not SELECT *: that would also send the MQTT password
        // and provisioning key hash to the browser.
        const [devices] = await pool.execute(
            `
SELECT
  d.id,
  d.imei,
  d.solution,
  d.device_type,
  d.rated_capacity_kw,
  il.serial_number,
  di.plant_name,
  di.address
FROM devices AS d
LEFT JOIN imei_list AS il ON il.imei = d.imei
LEFT JOIN device_inverters AS di
  ON di.imei = d.imei AND di.removed_at IS NULL
WHERE d.id = ?
ORDER BY di.installed_at DESC, di.id DESC
LIMIT 1
`,
            [id]
        );

        if (devices.length === 0) {
            return res.status(404).json({ error: "Device not found" });
        }

        const device = devices[0];

        // 2. Get the latest message for that device's IMEI
        const [rows] = await pool.execute(
            `
            SELECT payload, iv, auth_tag, created_at
            FROM messages
            WHERE imei = ?
            ORDER BY created_at DESC
            LIMIT 1
            `,
            [device.imei]
        );

        // 3. No telemetry yet is not a hard error — device still exists
        let latest = null;

        if (rows.length > 0) {
            let payload;

            if (rows[0].iv && rows[0].auth_tag) {
                const decrypted = decrypt(
                    rows[0].payload,
                    rows[0].iv,
                    rows[0].auth_tag
                );
                payload = JSON.parse(decrypted);
            } else {
                payload = JSON.parse(rows[0].payload);
            }

            latest = {
                payload,
                created_at: rows[0].created_at,
            };
        }

        // 4. Same response shape as the user-side device-details endpoint
        return res.json({
            device,
            latest,
        });

    } catch (err) {
        console.error("GET ADMIN DEVICE DETAILS ERROR:", err);
        return res.status(500).json({
            error: err.message,
        });
    }
};

// =====================================================
// ADMIN DEVICE REGISTRATION
//
// Lets an admin register a new device directly, with no
// account owner involved in the flow.
// =====================================================

exports.registerDevice = async (req, res) => {

    console.log("ADMIN DEVICE REGISTRATION BODY:", req.body);

    const {
    imei,
    solution,
    deviceVersion
} = req.body;

// Normalize solution to avoid case or spacing issues.
const normalizedSolution = String(solution ?? "")
    .trim()
    .toUpperCase();

// Automatically determine device type.
const solutionDeviceTypes = {
    DL01: 5,
    DL02: 7
};

const deviceType = solutionDeviceTypes[normalizedSolution];

if (deviceType === undefined) {
    return res.status(400).json({
        error: "Invalid solution. Supported solutions are DL01 and DL02"
    });
}
    // --------------------------------------------------
    // 1. Validate request
    // --------------------------------------------------

    if (!imei || !solution || !deviceVersion) {
        return res.status(400).json({
            error: "IMEI, solution and device version are required"
        });
    }

    // Optional: validate IMEI format
    if (!/^\d{15}$/.test(imei)) {
        return res.status(400).json({
            error: "IMEI must be exactly 15 digits"
        });
    }

    try {

        // --------------------------------------------------
        // 2. Check whether IMEI was registered by admin
        // --------------------------------------------------

        const [imeiRows] = await pool.execute(
            `
            SELECT *
            FROM imei_list
            WHERE imei = ?
            `,
            [imei]
        );

        if (imeiRows.length === 0) {
            return res.status(400).json({
                error: "IMEI not registered by admin"
            });
        }

        // --------------------------------------------------
        // 3. Check whether device already exists
        // --------------------------------------------------

        const [existingDevice] = await pool.execute(
            `
            SELECT *
            FROM devices
            WHERE imei = ?
            `,
            [imei]
        );

        if (existingDevice.length > 0) {
            return res.status(400).json({
                error: "Device already registered"
            });
        }

        // --------------------------------------------------
        // 4. Generate MQTT password
        // --------------------------------------------------

        const mqttPassword = crypto
            .randomBytes(24)
            .toString("base64")
            .replace(/[+/=]/g, "")
            .substring(0, 24);

        // --------------------------------------------------
        // 5. Save device in database
        // --------------------------------------------------

        await pool.execute(
    `
    INSERT INTO devices
    (
        imei,
        solution,
        device_version,
        device_type,
        mqtt_password
    )
    VALUES (?, ?, ?, ?, ?)
    `,
    [
        imei,
        normalizedSolution,
        deviceVersion,
        deviceType,
        mqttPassword
    ]
);

        console.log(
            `Device ${imei} registered successfully by admin`
        );

        // --------------------------------------------------
        // 6. Subscribe MQTT device
        // --------------------------------------------------

        try {
subscribeDevice(
    imei,
    normalizedSolution,
    deviceVersion
);

        } catch (mqttErr) {

            console.error(
                "MQTT subscription failed:",
                mqttErr
            );

            // Important:
            // Device is already saved in DB.
            // We don't fail the registration because
            // MQTT subscription failed.
        }

        // --------------------------------------------------
        // 7. Send response
        // --------------------------------------------------
return res.status(201).json({
    success: true,
    message: "Device registered successfully",
    device: {
        imei,
        solution: normalizedSolution,
        deviceVersion,
        deviceType
    }
});

    } catch (err) {

        console.error(
            "Admin device registration error:",
            err
        );

        return res.status(500).json({
            error: "Device registration failed",
            details: err.message
        });
    }
};
