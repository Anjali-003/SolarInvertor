// // const client =
// //     require("./mqttClient");

// // const pool =
// //     require("../config/database");

// // const parseTopic =
// //     require("../utils/parseTopic");

// // const {
// //     normalizeInverterPayload
// // } =
// //     require(
// //         "../utils/normalizeInverterPayload"
// //     );

// // const {
// //     aggregateHourlyLKWH
// // } =
// //     require(
// //         "../services/hourlyEnergyService"
// //     );

// // // =====================================================
// // // MQTT CONNECT
// // // =====================================================

// // client.on(
// //     "connect",
// //     async () => {

// //         try {

// //             console.log(
// //                 "Loading devices..."
// //             );

// //             // =================================================
// //             // TEST SUBSCRIPTION
// //             // =================================================

// //             client.subscribe(
// //                 "testt/#",
// //                 (err) => {

// //                     if (err) {

// //                         console.error(
// //                             "Failed to subscribe to test:",
// //                             err.message
// //                         );

// //                     } else {

// //                         console.log(
// //                             "Subscribed: test"
// //                         );
// //                     }
// //                 }
// //             );

// //             // =================================================
// //             // LOAD REGISTERED DEVICES
// //             // =================================================

// //             const [devices] =
// //                 await pool.execute(
// //                     `
// //                     SELECT
// //                         imei,
// //                         device_version,
// //                         solution
// //                     FROM devices
// //                     `
// //                 );

// //             for (
// //                 const device
// //                 of devices
// //             ) {

// //                 const topic =
// //                     `${device.device_version}/${device.solution}/${device.imei}/#`;

// //                 client.subscribe(
// //                     topic
// //                 );

// //                 console.log(
// //                     "Subscribed:",
// //                     topic
// //                 );
// //             }

// //         } catch (err) {

// //             console.error(
// //                 "MQTT subscription error:",
// //                 err.message
// //             );
// //         }
// //     }
// // );

// // // =====================================================
// // // MQTT MESSAGE
// // // =====================================================

// // client.on(
// //     "message",
// //     async (
// //         topic,
// //         message
// //     ) => {

// //         // Ignore commands published by the backend
// // if (topic.endsWith("/command/sub")) {
// //     return;
// // }

// //         const payload =
// //             message.toString();

// //         // =================================================
// //         // TEST TOPIC
// //         // =================================================

// //         if (
// //             topic === "testt"
// //         ) {

// //             topic =
// //                 "testt/inverter/863438080130923/data/pub";

// //             console.log(
// //                 "Test topic detected. Converted topic:",
// //                 topic
// //             );
// //         }

// //         const topicInfo =
// //             parseTopic(
// //                 topic
// //             );

// //         console.log(
// //             "========== MQTT MESSAGE =========="
// //         );

// //         console.log(
// //             "Topic:",
// //             topic
// //         );

// //         console.log(
// //             "Topic Info:",
// //             topicInfo
// //         );

// //         console.log(
// //             "Payload:",
// //             payload
// //         );

// //         console.log(
// //             "=================================="
// //         );

// //         try {

// //             // =================================================
// //             // PARSE PAYLOAD
// //             // =================================================

// //             let parsed;

// //             try {

// //                 parsed =
// //                     JSON.parse(
// //                         payload
// //                     );

// //             } catch {

// //                 const fixed =
// //                     payload.replace(
// //                         /([A-Z0-9\-]+):/g,
// //                         '"$1":'
// //                     );

// //                 parsed =
// //                     JSON.parse(
// //                         fixed
// //                     );
// //             }

// //             // =================================================
// //             // VERIFY IMEI FROM TOPIC
// //             // =================================================

// //             if (
// //                 !topicInfo?.imei
// //             ) {

// //                 console.log(
// //                     "No IMEI found in MQTT topic:",
// //                     topic
// //                 );

// //                 return;
// //             }

// //             // =================================================
// //             // GET REGISTERED DEVICE
// //             // =================================================

// //             const [deviceRows] =
// //                 await pool.execute(
// //                     `
// //                     SELECT
// //                         imei,
// //                         device_type,
// //                         rated_capacity_kw
// //                     FROM devices
// //                     WHERE imei = ?
// //                     LIMIT 1
// //                     `,
// //                     [
// //                         topicInfo.imei
// //                     ]
// //                 );

// //             if (
// //                 deviceRows.length === 0
// //             ) {

// //                 console.log(
// //                     "Data received for unregistered device:",
// //                     topicInfo.imei
// //                 );

// //                 return;
// //             }

// //             const device =
// //                 deviceRows[0];

// //             // =================================================
// //             // VALIDATE PAYLOAD DEVICE TYPE
// //             // =================================================

// //             // const payloadDeviceType =
// //             //     Number(
// //             //         parsed.VD
// //             //     );

// //             const registeredDeviceType =
// //                 Number(
// //                     device.device_type
// //                 );

// //             // if (
// //             //     !Number.isInteger(
// //             //         payloadDeviceType
// //             //     )
// //             // ) {

// //             //     console.log(
// //             //         `Invalid VD received from ${topicInfo.imei}:`,
// //             //         parsed.VD
// //             //     );

// //             //     return;
// //             // }

// //             const rawDeviceType = Number(parsed.VD);

// // if (!Number.isFinite(rawDeviceType)) {
// //     console.log(
// //         `Invalid VD received from ${topicInfo.imei}:`,
// //         parsed.VD
// //     );
// //     return;
// // }

// // const payloadDeviceType = Math.trunc(rawDeviceType);
// // parsed.VD = payloadDeviceType;

// //             if (
// //                 payloadDeviceType !==
// //                 registeredDeviceType
// //             ) {

// //                 console.log(
// //                     `Device type mismatch for ${topicInfo.imei}. ` +
// //                     `Registered VD=${registeredDeviceType}, ` +
// //                     `received VD=${payloadDeviceType}`
// //                 );

// //                 return;
// //             }

// //             // =================================================
// //             // NORMALIZE PAYLOAD
// //             // =================================================

// //             let normalized;

// //             try {

// //                 normalized =
// //                     normalizeInverterPayload(
// //                         parsed
// //                     );

// //             } catch (
// //                 normalizationError
// //             ) {

// //                 console.error(
// //                     `Payload normalization failed for ${topicInfo.imei}:`,
// //                     normalizationError.message
// //                 );

// //                 return;
// //             }

// //             console.log(
// //                 "Normalized inverter data:",
// //                 normalized
// //             );

// //             // =================================================
// //             // UPDATE RATED CAPACITY
// //             // =================================================

// //             if (
// //                 Number.isFinite(
// //                     normalized.ratedCapacityKw
// //                 ) &&
// //                 normalized.ratedCapacityKw > 0
// //             ) {

// //                 await pool.execute(
// //                     `
// //                     UPDATE devices
// //                     SET rated_capacity_kw = ?
// //                     WHERE imei = ?
// //                     `,
// //                     [
// //                         normalized.ratedCapacityKw,
// //                         topicInfo.imei
// //                     ]
// //                 );
// //             }

// //             // =================================================
// //             // SAVE RAW MESSAGE
// //             // =================================================

// //             await pool.execute(
// //                 `
// //                 INSERT INTO messages
// //                 (
// //                     imei,
// //                     device_type,
// //                     app_version,
// //                     solution,
// //                     message_type,
// //                     direction,
// //                     payload
// //                 )
// //                 VALUES (?, ?, ?, ?, ?, ?, ?)
// //                 `,
// //                 [
// //                     topicInfo.imei,
// //                     normalized.deviceType,
// //                     topicInfo.appVersion,
// //                     topicInfo.solution,
// //                     topicInfo.messageType,
// //                     topicInfo.direction,
// //                     JSON.stringify(
// //                         parsed
// //                     )
// //                 ]
// //             );

// //             console.log(
// //                 `Message saved for IMEI: ${topicInfo.imei}, VD=${normalized.deviceType}`
// //             );

// //             // =================================================
// //             // SAVE CUMULATIVE ENERGY
// //             // =================================================

// //             const cumulativeEnergy =
// //                 normalized.cumulativeEnergy;

// //             if (
// //                 Number.isFinite(
// //                     cumulativeEnergy
// //                 ) &&
// //                 cumulativeEnergy >= 0
// //             ) {

// //                 const recordedAt =
// //                     new Date();

// //                 await pool.execute(
// //                     `
// //                     INSERT INTO energy_history
// //                     (
// //                         imei,
// //                         lkwh,
// //                         recorded_at
// //                     )
// //                     VALUES (?, ?, ?)
// //                     `,
// //                     [
// //                         topicInfo.imei,
// //                         cumulativeEnergy,
// //                         recordedAt
// //                     ]
// //                 );

// //                 console.log(
// //                     `Energy history saved: ${topicInfo.imei} -> LKWH ${cumulativeEnergy}`
// //                 );

// //                 // =============================================
// //                 // UPDATE HOURLY ENERGY
// //                 // =============================================

// //                 try {

// //                     await aggregateHourlyLKWH(
// //                         topicInfo.imei,
// //                         recordedAt
// //                     );

// //                 } catch (
// //                     aggregationError
// //                 ) {

// //                     console.error(
// //                         "Hourly aggregation failed:",
// //                         aggregationError
// //                     );
// //                 }
// //             }

// //             // =================================================
// //             // SAVE SOLAR POWER
// //             //
// //             // Independent of cumulative energy.
// //             // =================================================

// //             const solarPowerKw =
// //                 normalized.solarPowerKw;

// //             if (
// //                 Number.isFinite(
// //                     solarPowerKw
// //                 ) &&
// //                 solarPowerKw >= 0
// //             ) {

// //                 const powerRecordedAt =
// //                     new Date();

// //                 await pool.execute(
// //                     `
// //                     INSERT INTO solar_power_history
// //                     (
// //                         imei,
// //                         power_kw,
// //                         recorded_at
// //                     )
// //                     VALUES (?, ?, ?)
// //                     `,
// //                     [
// //                         topicInfo.imei,
// //                         solarPowerKw,
// //                         powerRecordedAt
// //                     ]
// //                 );

// //                 console.log(
// //                     `Solar power saved: ${topicInfo.imei} -> ${solarPowerKw} kW`
// //                 );
// //             }

// //         } catch (err) {

// //             console.error(
// //                 "MQTT HANDLER ERROR:",
// //                 err
// //             );

// //             console.error(
// //                 "SQL ERROR CODE:",
// //                 err.code
// //             );

// //             console.error(
// //                 "SQL ERROR MESSAGE:",
// //                 err.sqlMessage
// //             );
// //         }
// //     }
// // );

// const client = require("./mqttClient");

// const pool = require("../config/database");

// const parseTopic = require("../utils/parseTopic");

// const {
//     normalizeInverterPayload
// } = require("../utils/normalizeInverterPayload");

// const parseDeviceVersion = require(
//     "../utils/parseDeviceVersion"
// );

// // const {
// //     aggregateHourlyLKWH
// // } =
// //     require(
// //         "../services/hourlyEnergyService"
// //     );

// const {
//     processGenerationReading
// } =
//     require(
//         "../services/generationService"
//     );

// // =====================================================
// // MQTT CONNECT
// // =====================================================

// client.on("connect", async () => {

//     try {

//         console.log("Loading devices...");

//         // =================================================
//         // TEST SUBSCRIPTION
//         // =================================================

//         client.subscribe("testt/#", (err) => {

//             if (err) {

//                 console.error(
//                     "Failed to subscribe to test:",
//                     err.message
//                 );

//             } else {

//                 console.log("Subscribed: testt/#");

//             }

//         });

//         // =================================================
//         // LOAD REGISTERED DEVICES
//         // =================================================

//         const [devices] = await pool.execute(
//             `
//             SELECT
//                 imei,
//                 device_version,
//                 solution
//             FROM devices
//             `
//         );

//         for (const device of devices) {

//             const topic =
//                 `${device.device_version}/${device.solution}/${device.imei}/#`;

//             client.subscribe(topic, (err) => {

//                 if (err) {

//                     console.error(
//                         "Failed to subscribe:",
//                         topic,
//                         err.message
//                     );

//                 } else {

//                     console.log("Subscribed:", topic);

//                 }

//             });

//         }

//     } catch (err) {

//         console.error(
//             "MQTT subscription error:",
//             err.message
//         );

//     }

// });

// // =====================================================
// // MQTT MESSAGE
// // =====================================================

// client.on("message", async (topic, message) => {

//     // =================================================
//     // IGNORE OUTGOING COMMAND MESSAGES
//     // =================================================

//     if (topic.endsWith("/command/sub")) {
//         return;
//     }

//     const payload = message.toString();

//     // =================================================
//     // TEST TOPIC
//     // =================================================

//     if (topic === "testt") {

//         topic =
//             "testt/inverter/863438080130923/data/pub";

//         console.log(
//             "Test topic detected. Converted topic:",
//             topic
//         );

//     }

//     // =================================================
//     // PARSE MQTT TOPIC
//     // =================================================

//     const topicInfo = parseTopic(topic);

//     console.log("========== MQTT MESSAGE ==========");
//     console.log("Topic:", topic);
//     console.log("Topic Info:", topicInfo);
//     console.log("Payload:", payload);
//     console.log("==================================");

//     try {

//         // =================================================
//         // PARSE PAYLOAD
//         // =================================================

//         let parsed;

//         try {

//             parsed = JSON.parse(payload);

//         } catch {

//             // Support unquoted uppercase payload keys.
//             const fixed = payload.replace(
//                 /([A-Z0-9_-]+)\s*:/g,
//                 '"$1":'
//             );

//             parsed = JSON.parse(fixed);

//         }

//         if (
//             !parsed ||
//             typeof parsed !== "object" ||
//             Array.isArray(parsed)
//         ) {

//             console.log(
//                 "Invalid MQTT payload object:",
//                 topic
//             );

//             return;

//         }

//         // =================================================
//         // VERIFY IMEI FROM TOPIC
//         // =================================================

//         if (!topicInfo?.imei) {

//             console.log(
//                 "No IMEI found in MQTT topic:",
//                 topic
//             );

//             return;

//         }

//         // =================================================
//         // GET REGISTERED DEVICE
//         // =================================================

//         const [deviceRows] = await pool.execute(
//             `
//             SELECT
//                 imei,
//                 device_type,
//                 rated_capacity_kw,
//                 firmware_version,
//                 firmware_vd
//             FROM devices
//             WHERE imei = ?
//             LIMIT 1
//             `,
//             [
//                 topicInfo.imei
//             ]
//         );

//         if (deviceRows.length === 0) {

//             console.log(
//                 "Data received for unregistered device:",
//                 topicInfo.imei
//             );

//             return;

//         }

//         const device = deviceRows[0];

//         // =================================================
//         // PARSE VD AND EXTRACT FIRMWARE VERSION
//         // =================================================

//         // Example:
//         // VD = "5.10"
//         //
//         // rawVD           = "5.10"
//         // deviceType      = 5
//         // firmwareVersion = "10"

//         const vdInfo = parseDeviceVersion(parsed.VD);

//         if (!vdInfo) {

//             console.log(
//                 `Invalid VD received from ${topicInfo.imei}:`,
//                 parsed.VD
//             );

//             return;

//         }

//         const {
//             rawVD,
//             deviceType,
//             firmwareVersion
//         } = vdInfo;

//         // =================================================
//         // VALIDATE REGISTERED DEVICE TYPE
//         // =================================================

//         const registeredDeviceType = Number(
//             device.device_type
//         );

//         if (!Number.isInteger(registeredDeviceType)) {

//             console.log(
//                 `Invalid registered device type for ${topicInfo.imei}:`,
//                 device.device_type
//             );

//             return;

//         }

//         if (deviceType !== registeredDeviceType) {

//             console.log(
//                 `Device type mismatch for ${topicInfo.imei}. ` +
//                 `Registered VD=${registeredDeviceType}, ` +
//                 `Received VD=${rawVD}, ` +
//                 `Extracted device type=${deviceType}`
//             );

//             return;

//         }

//         // =================================================
//         // PRESERVE VD INFORMATION
//         // =================================================

//         // Original VD received from device.
//         parsed.VD_RAW = rawVD;

//         // Firmware version after decimal.
//         parsed.FIRMWARE_VERSION = firmwareVersion;

//         // Normalizer continues using integer VD.
//         parsed.VD = deviceType;

//         console.log(
//             `VD validated for ${topicInfo.imei}:`,
//             {
//                 rawVD,
//                 deviceType,
//                 firmwareVersion
//             }
//         );

//         // =================================================
//         // NORMALIZE PAYLOAD
//         // =================================================

//         let normalized;

//         try {

//             normalized = normalizeInverterPayload(
//                 parsed
//             );

//         } catch (normalizationError) {

//             console.error(
//                 `Payload normalization failed for ${topicInfo.imei}:`,
//                 normalizationError.message
//             );

//             return;

//         }

//         console.log(
//             "Normalized inverter data:",
//             normalized
//         );

//         // =================================================
//         // UPDATE DEVICE FIRMWARE INFORMATION
//         // =================================================

//         // Update only when the firmware information changes.
//         // Do not update firmware_updated_at every minute.

//         if (
//             firmwareVersion !== null &&
//             (
//                 device.firmware_version !== firmwareVersion ||
//                 device.firmware_vd !== rawVD
//             )
//         ) {

//             try {

//                 const [firmwareUpdate] = await pool.execute(
//                     `
//                     UPDATE devices
//                     SET
//                         firmware_version = ?,
//                         firmware_vd = ?,
//                         firmware_updated_at = NOW()
//                     WHERE imei = ?
//                       AND (
//                           NOT (firmware_version <=> ?)
//                           OR NOT (firmware_vd <=> ?)
//                       )
//                     `,
//                     [
//                         firmwareVersion,
//                         rawVD,
//                         topicInfo.imei,
//                         firmwareVersion,
//                         rawVD
//                     ]
//                 );

//                 if (firmwareUpdate.affectedRows > 0) {

//                     console.log(
//                         `Firmware updated for ${topicInfo.imei}:`,
//                         {
//                             deviceType,
//                             firmwareVersion,
//                             rawVD
//                         }
//                     );

//                 }

//             } catch (firmwareError) {

//                 console.error(
//                     `Firmware update failed for ${topicInfo.imei}:`,
//                     firmwareError.message
//                 );

//                 // Continue processing telemetry even if
//                 // firmware metadata update fails.

//             }

//         }

//         // // =================================================
//         // // UPDATE RATED CAPACITY
//         // // =================================================

//         // if (
//         //     Number.isFinite(normalized.ratedCapacityKw) &&
//         //     normalized.ratedCapacityKw > 0
//         // ) {

//         //     await pool.execute(
//         //         `
//         //         UPDATE devices
//         //         SET rated_capacity_kw = ?
//         //         WHERE imei = ?
//         //           AND NOT (rated_capacity_kw <=> ?)
//         //         `,
//         //         [
//         //             normalized.ratedCapacityKw,
//         //             topicInfo.imei,
//         //             normalized.ratedCapacityKw
//         //         ]
//         //     );

//         // }

//         // =====================================================
// // OPTIMIZED RATED CAPACITY UPDATE
// // =====================================================

// const incomingCapacity = Number(
//     normalized.ratedCapacityKw
// );

// const storedCapacity =
//     device.rated_capacity_kw === null ||
//     device.rated_capacity_kw === undefined
//         ? null
//         : Number(device.rated_capacity_kw);

// // Match MySQL DECIMAL(10,3) precision.
// if (
//     Number.isFinite(incomingCapacity) &&
//     incomingCapacity > 0
// ) {

//     const incomingRounded = Number(
//         incomingCapacity.toFixed(3)
//     );

//     const storedRounded =
//         storedCapacity === null
//             ? null
//             : Number(storedCapacity.toFixed(3));

//     // Only send SQL if capacity actually changed.
//     if (
//         storedRounded === null ||
//         incomingRounded !== storedRounded
//     ) {

//         await pool.execute(
//             `
//             UPDATE devices
//             SET rated_capacity_kw = ?
//             WHERE imei = ?
//               AND NOT (rated_capacity_kw <=> ?)
//             `,
//             [
//                 incomingRounded,
//                 topicInfo.imei,
//                 incomingRounded
//             ]
//         );

//         console.log(
//             `Rated capacity updated for ${topicInfo.imei}: ` +
//             `${storedRounded} -> ${incomingRounded} kW`
//         );
//     }
// }

//         // =================================================
//         // SAVE RAW MESSAGE
//         // =================================================

//         await pool.execute(
//             `
//             INSERT INTO messages
//             (
//                 imei,
//                 device_type,
//                 app_version,
//                 solution,
//                 message_type,
//                 direction,
//                 payload
//             )
//             VALUES (?, ?, ?, ?, ?, ?, ?)
//             `,
//             [
//                 topicInfo.imei,
//                 normalized.deviceType,
//                 topicInfo.appVersion,
//                 topicInfo.solution,
//                 topicInfo.messageType,
//                 topicInfo.direction,
//                 JSON.stringify(parsed)
//             ]
//         );

//         console.log(
//             `Message saved for IMEI: ${topicInfo.imei}, ` +
//             `VD=${normalized.deviceType}, ` +
//             `Firmware=${firmwareVersion ?? "unknown"}`
//         );

//         // =================================================
//         // SAVE CUMULATIVE ENERGY
//         // =================================================

//         const cumulativeEnergy =
//             normalized.cumulativeEnergy;

//         if (
//             Number.isFinite(cumulativeEnergy) &&
//             cumulativeEnergy >= 0
//         ) {

//             const recordedAt = new Date();

//             await pool.execute(
//                 `
//                 INSERT INTO energy_history
//                 (
//                     imei,
//                     lkwh,
//                     recorded_at
//                 )
//                 VALUES (?, ?, ?)
//                 `,
//                 [
//                     topicInfo.imei,
//                     cumulativeEnergy,
//                     recordedAt
//                 ]
//             );

//             console.log(
//                 `Energy history saved: ${topicInfo.imei} ` +
//                 `-> LKWH ${cumulativeEnergy}`
//             );

//                 // =============================================
// // ESTABLISH BASELINE AFTER MANUAL RESET
// // =============================================

// // try {

// //     await pool.execute(
// //         `
// //         UPDATE generation_reset_state

// //         SET
// //             baseline_lkwh = ?,
// //             baseline_set_at = ?

// //         WHERE imei = ?
// //           AND baseline_lkwh IS NULL
// //           AND reset_at IS NOT NULL
// //         `,
// //         [
// //             cumulativeEnergy,
// //             recordedAt,
// //             topicInfo.imei
// //         ]
// //     );

// // } catch (baselineError) {

// //     console.error(
// //         `Failed to establish generation baseline for ${topicInfo.imei}:`,
// //         baselineError
// //     );
// // }

//             // =============================================
//             // UPDATE HOURLY ENERGY
//             // =============================================

//                 // try {

//                 //     await aggregateHourlyLKWH(
//                 //         topicInfo.imei,
//                 //         recordedAt
//                 //     );

//                 // } catch (
//                 //     aggregationError
//                 // ) {

//                 //     console.error(
//                 //         "Hourly aggregation failed:",
//                 //         aggregationError
//                 //     );
//                 // }

//                 try {

//     await processGenerationReading(
//         topicInfo.imei,
//         cumulativeEnergy,
//         recordedAt
//     );

// } catch (
//     generationError
// ) {

//     console.error(
//         "Generation state update failed:",
//         generationError
//     );
// }
//             }

//         // =================================================
//         // SAVE SOLAR POWER
//         // =================================================

//         // Independent of cumulative energy.

//         const solarPowerKw =
//             normalized.solarPowerKw;

//         if (
//             Number.isFinite(solarPowerKw) &&
//             solarPowerKw >= 0
//         ) {

//             const powerRecordedAt = new Date();

//             await pool.execute(
//                 `
//                 INSERT INTO solar_power_history
//                 (
//                     imei,
//                     power_kw,
//                     recorded_at
//                 )
//                 VALUES (?, ?, ?)
//                 `,
//                 [
//                     topicInfo.imei,
//                     solarPowerKw,
//                     powerRecordedAt
//                 ]
//             );

//             console.log(
//                 `Solar power saved: ${topicInfo.imei} ` +
//                 `-> ${solarPowerKw} kW`
//             );

//         }

//     } catch (err) {

//         console.error(
//             "MQTT HANDLER ERROR:",
//             err
//         );

//         console.error(
//             "SQL ERROR CODE:",
//             err.code
//         );

//         console.error(
//             "SQL ERROR MESSAGE:",
//             err.sqlMessage
//         );

//     }

// });




// #OLD CODE

// const client = require("./mqttClient");

// const pool = require("../config/database");

// const parseTopic = require("../utils/parseTopic");

// const { normalizeInverterPayload } = require("../utils/normalizeInverterPayload");

// const parseDeviceVersion = require("../utils/parseDeviceVersion");

// const { processGenerationReading } = require("../services/generationService");

// const { assignInverter } = require("../services/inverterAssignmentService");

// // =====================================================
// // MQTT CONNECT
// // =====================================================

// client.on("connect", async () => {
//     try {
//         console.log("Loading devices...");

//         // =================================================
//         // TEST SUBSCRIPTION
//         // =================================================

//         client.subscribe("testt/#", (err) => {
//             if (err) {
//                 console.error("Failed to subscribe to test:", err.message);
//             } else {
//                 console.log("Subscribed: testt/#");
//             }
//         });

//         // =================================================
//         // LOAD REGISTERED DEVICES
//         // =================================================

//         const [devices] = await pool.execute(
//             `
//             SELECT
//                 imei,
//                 device_version,
//                 solution
//             FROM devices
//             `,
//         );

//         for (const device of devices) {
//             const topic = `${device.device_version}/${device.solution}/${device.imei}/#`;

//             client.subscribe(topic, (err) => {
//                 if (err) {
//                     console.error("Failed to subscribe:", topic, err.message);
//                 } else {
//                     console.log("Subscribed:", topic);
//                 }
//             });
//         }
//     } catch (err) {
//         console.error("MQTT subscription error:", err.message);
//     }
// });

// // =====================================================
// // MQTT MESSAGE
// // =====================================================

// client.on("message", async (topic, message) => {
//     // =================================================
//     // IGNORE OUTGOING COMMAND MESSAGES
//     // =================================================
//     const receivedAt = new Date();

//     if (topic.endsWith("/command/sub")) {
//         return;
//     }

//     const payload = message.toString();

//     // =================================================
//     // TEST TOPIC
//     // =================================================

//     if (topic === "testt") {
//         topic = "testt/inverter/863438080130923/data/pub";

//         console.log("Test topic detected. Converted topic:", topic);
//     }

//     // =================================================
//     // PARSE MQTT TOPIC
//     // =================================================

//     const topicInfo = parseTopic(topic);
//     // CONSOLE LOG
//     // console.log("========== MQTT MESSAGE ==========");
//     // console.log("Topic:", topic);
//     // console.log("Topic Info:", topicInfo);
//     // console.log("Payload:", payload);
//     // console.log("==================================");

//     try {
//         // =================================================
//         // PARSE PAYLOAD
//         // =================================================

//         let parsed;

//         try {
//             parsed = JSON.parse(payload);
//         } catch {
//             // Support unquoted uppercase payload keys.

//             const fixed = payload.replace(/([A-Z0-9_-]+)\s*:/g, '"$1":');

//             parsed = JSON.parse(fixed);
//         }

//         // =================================================
//         // VALIDATE PAYLOAD OBJECT
//         // =================================================

//         if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
//             console.log("Invalid MQTT payload object:", topic);

//             return;
//         }

//         // =================================================
//         // VERIFY IMEI FROM TOPIC
//         // =================================================

//         if (!topicInfo?.imei) {
//             console.log("No IMEI found in MQTT topic:", topic);

//             return;
//         }

//         // =================================================
//         // VERIFY PAYLOAD AND TOPIC IMEI
//         // =================================================

//         if (parsed.IMEI != null && String(parsed.IMEI) !== topicInfo.imei) {
//             console.warn("MQTT payload/topic IMEI mismatch:", topicInfo.imei);

//             return;
//         }

//         // =================================================
//         // GET REGISTERED DEVICE
//         // =================================================

//         const [deviceRows] = await pool.execute(
//             `
//             SELECT
//                 imei,
//                 device_type,
//                 rated_capacity_kw,
//                 firmware_version,
//                 firmware_vd
//             FROM devices
//             WHERE imei = ?
//             LIMIT 1
//             `,
//             [topicInfo.imei],
//         );

//         if (deviceRows.length === 0) {
//             console.log("Data received for unregistered device:", topicInfo.imei);

//             return;
//         }

//         const device = deviceRows[0];

//         // =================================================
//         // PARSE VD AND EXTRACT FIRMWARE VERSION
//         // =================================================

//         // Example:
//         // VD = "5.10"
//         //
//         // rawVD           = "5.10"
//         // deviceType      = 5
//         // firmwareVersion = "10"

//         const vdInfo = parseDeviceVersion(parsed.VD);

//         if (!vdInfo) {
//             console.log(`Invalid VD received from ${topicInfo.imei}:`, parsed.VD);

//             return;
//         }

//         const { rawVD, deviceType, firmwareVersion } = vdInfo;

//         // =================================================
//         // VALIDATE REGISTERED DEVICE TYPE
//         // =================================================

//         const registeredDeviceType = Number(device.device_type);

//         if (!Number.isInteger(registeredDeviceType)) {
//             console.log(
//                 `Invalid registered device type for ${topicInfo.imei}:`,
//                 device.device_type,
//             );

//             return;
//         }

//         if (deviceType !== registeredDeviceType) {
//             console.log(
//                 `Device type mismatch for ${topicInfo.imei}. ` +
//                     `Registered VD=${registeredDeviceType}, ` +
//                     `Received VD=${rawVD}, ` +
//                     `Extracted device type=${deviceType}`,
//             );

//             return;
//         }

//         // =================================================
//         // PRESERVE VD INFORMATION
//         // =================================================

//         // Original VD received from device.

//         parsed.VD_RAW = rawVD;

//         // Firmware version after decimal.

//         parsed.FIRMWARE_VERSION = firmwareVersion;

//         // Normalizer continues using integer VD.

//         parsed.VD = deviceType;

//         console.log(`VD validated for ${topicInfo.imei}:`, {
//             rawVD,
//             deviceType,
//             firmwareVersion,
//         });

//         // =================================================
//         // NORMALIZE PAYLOAD
//         // =================================================

//         let normalized;

//         try {
//             normalized = normalizeInverterPayload(parsed);
//         } catch (normalizationError) {
//             console.error(
//                 `Payload normalization failed for ${topicInfo.imei}:`,
//                 normalizationError.message,
//             );

//             return;
//         }

//         console.log("Normalized inverter data:", normalized);

//         // =================================================
//         // UPDATE DEVICE FIRMWARE INFORMATION
//         // =================================================

//         // Update only when firmware information changes.
//         // Do not update firmware_updated_at every minute.

//         if (
//             firmwareVersion !== null &&
//             (device.firmware_version !== firmwareVersion || device.firmware_vd !== rawVD)
//         ) {
//             try {
//                 const [firmwareUpdate] = await pool.execute(
//                     `
//                     UPDATE devices
//                     SET
//                         firmware_version = ?,
//                         firmware_vd = ?,
//                         firmware_updated_at = NOW()
//                     WHERE imei = ?
//                       AND (
//                           NOT (firmware_version <=> ?)
//                           OR NOT (firmware_vd <=> ?)
//                       )
//                     `,
//                     [firmwareVersion, rawVD, topicInfo.imei, firmwareVersion, rawVD],
//                 );

//                 if (firmwareUpdate.affectedRows > 0) {
//                     console.log(`Firmware updated for ${topicInfo.imei}:`, {
//                         deviceType,
//                         firmwareVersion,
//                         rawVD,
//                     });
//                 }
//             } catch (firmwareError) {
//                 console.error(
//                     `Firmware update failed for ${topicInfo.imei}:`,
//                     firmwareError.message,
//                 );

//                 // Continue processing telemetry even if
//                 // firmware metadata update fails.
//             }
//         }

//         // =================================================
//         // OPTIMIZED RATED CAPACITY UPDATE
//         // =================================================

//         const incomingCapacity = Number(normalized.ratedCapacityKw);

//         const storedCapacity =
//             device.rated_capacity_kw === null || device.rated_capacity_kw === undefined
//                 ? null
//                 : Number(device.rated_capacity_kw);

//         // Match MySQL DECIMAL(10,3) precision.

//         if (Number.isFinite(incomingCapacity) && incomingCapacity > 0) {
//             const incomingRounded = Number(incomingCapacity.toFixed(3));

//             const storedRounded =
//                 storedCapacity === null ? null : Number(storedCapacity.toFixed(3));

//             // Only send SQL if capacity actually changed.

//             if (storedRounded === null || incomingRounded !== storedRounded) {
//                 await pool.execute(
//                     `
//                     UPDATE devices
//                     SET rated_capacity_kw = ?
//                     WHERE imei = ?
//                       AND NOT (rated_capacity_kw <=> ?)
//                     `,
//                     [incomingRounded, topicInfo.imei, incomingRounded],
//                 );

//                 console.log(
//                     `Rated capacity updated for ${topicInfo.imei}: ` +
//                         `${storedRounded} -> ${incomingRounded} kW`,
//                 );
//             }
//         }

//         // =================================================
//         // SAVE RAW MESSAGE
//         // =================================================

//         await pool.execute(
//             `
//             INSERT INTO messages
//             (
//                 imei,
//                 device_type,
//                 app_version,
//                 solution,
//                 message_type,
//                 direction,
//                 payload
//             )
//             VALUES (?, ?, ?, ?, ?, ?, ?)
//             `,
//             [
//                 topicInfo.imei,
//                 normalized.deviceType,
//                 topicInfo.appVersion,
//                 topicInfo.solution,
//                 topicInfo.messageType,
//                 topicInfo.direction,
//                 JSON.stringify(parsed),
//             ],
//         );

//         // console.log(
//         //     `Message saved for IMEI: ${topicInfo.imei}, ` +
//         //     `VD=${normalized.deviceType}, ` +
//         //     `Firmware=${firmwareVersion ?? "unknown"}`
//         // );

//         // =================================================
//         // SAVE CUMULATIVE ENERGY
//         // =================================================

//         const cumulativeEnergy = normalized.cumulativeEnergy;

//         if (Number.isFinite(cumulativeEnergy) && cumulativeEnergy >= 0) {
//             // const recordedAt = new Date();
//             const recordedAt = receivedAt;

//             await pool.execute(
//                 `
//                 INSERT INTO energy_history
//                 (
//                     imei,
//                     lkwh,
//                     recorded_at
//                 )
//                 VALUES (?, ?, ?)
//                 `,
//                 [topicInfo.imei, cumulativeEnergy, recordedAt],
//             );

//             console.log(`Energy history saved: ${topicInfo.imei} ` + `-> LKWH ${cumulativeEnergy}`);

//             // =============================================
//             // UPDATE GENERATION STATE
//             //
//             // - Today generation
//             // - Monthly generation
//             // - Yearly generation
//             // - Continuous generation
//             // - Daily energy history
//             //
//             // Handled by generationService.js
//             // =============================================

//             // try {

//             //     await processGenerationReading(
//             //         topicInfo.imei,
//             //         cumulativeEnergy,
//             //         recordedAt
//             //     );

//             // } catch (generationError) {

//             //     console.error(
//             //         "Generation state update failed:",
//             //         generationError
//             //     );

//             // }

//             try {
//                 const generationResult = await processGenerationReading(
//                     topicInfo.imei,
//                     cumulativeEnergy,
//                     recordedAt,
//                 );

//                 if (generationResult?.status === "STALE_READING") {
//                     console.warn(`Stale energy reading ignored for ${topicInfo.imei}`);
//                 }
//             } catch (generationError) {
//                 console.error("Generation state update failed:", generationError);
//             }
//         }

//         // =================================================
//         // SAVE SOLAR POWER
//         // =================================================

//         // Independent of cumulative energy.

//         const solarPowerKw = normalized.solarPowerKw;

//         if (Number.isFinite(solarPowerKw) && solarPowerKw >= 0) {
//             const powerRecordedAt = new Date();

//             await pool.execute(
//                 `
//                 INSERT INTO solar_power_history
//                 (
//                     imei,
//                     power_kw,
//                     recorded_at
//                 )
//                 VALUES (?, ?, ?)
//                 `,
//                 [topicInfo.imei, solarPowerKw, powerRecordedAt],
//             );

//             console.log(`Solar power saved: ${topicInfo.imei} ` + `-> ${solarPowerKw} kW`);
//         }
//     } catch (err) {
//         console.error("MQTT HANDLER ERROR:", err);

//         console.error("SQL ERROR CODE:", err.code);

//         console.error("SQL ERROR MESSAGE:", err.sqlMessage);
//     }
// });
// OLD CODE



const client = require("./mqttClient");

const pool = require("../config/database");

const parseTopic = require("../utils/parseTopic");

const {
    normalizeInverterPayload
} = require("../utils/normalizeInverterPayload");

const parseDeviceVersion = require(
    "../utils/parseDeviceVersion"
);

const {
    processGenerationReading
} = require("../services/generationService");

const {
    assignInverter
} = require("../services/inverterAssignmentService");


// =====================================================
// MQTT CONNECT
// =====================================================

client.on("connect", async () => {

    try {

        console.log("Loading devices...");


        // =================================================
        // TEST SUBSCRIPTION
        // =================================================

        client.subscribe("testt/#", (err) => {

            if (err) {

                console.error(
                    "Failed to subscribe to test:",
                    err.message
                );

            } else {

                console.log("Subscribed: testt/#");

            }

        });


        // =================================================
        // LOAD REGISTERED DEVICES
        // =================================================

        const [devices] = await pool.execute(
            `
            SELECT
                imei,
                device_version,
                solution

            FROM devices
            `
        );


        for (const device of devices) {

            const topic =
                `${device.device_version}/${device.solution}/${device.imei}/#`;


            client.subscribe(topic, (err) => {

                if (err) {

                    console.error(
                        "Failed to subscribe:",
                        topic,
                        err.message
                    );

                } else {

                    console.log(
                        "Subscribed:",
                        topic
                    );

                }

            });

        }


    } catch (err) {

        console.error(
            "MQTT subscription error:",
            err.message
        );

    }

});


// =====================================================
// MQTT MESSAGE
// =====================================================

client.on("message", async (topic, message) => {


    // =================================================
    // CAPTURE SERVER RECEIPT TIMESTAMP
    //
    // The same timestamp will be used for:
    //
    // 1. Inverter communication
    // 2. Energy history
    // 3. Generation calculations
    // 4. Solar power history
    // =================================================

    const receivedAt = new Date();




    const payload = message.toString();


    // =================================================
    // TEST TOPIC
    // =================================================

    if (topic === "testt") {

        topic =
            "testt/inverter/863438080130923/data/pub";


        console.log(
            "Test topic detected. Converted topic:",
            topic
        );

    }


    try {


        // =================================================
        // PARSE MQTT TOPIC
        // =================================================

        const topicInfo = parseTopic(topic);


        // =================================================
        // PARSE MQTT PAYLOAD
        // =================================================

        let parsed;


        try {

            parsed = JSON.parse(payload);

        } catch {

            // Support unquoted uppercase payload keys.

            const fixed = payload.replace(
                /([A-Z0-9_-]+)\s*:/g,
                '"$1":'
            );


            parsed = JSON.parse(fixed);

        }


        // =================================================
        // VALIDATE PAYLOAD OBJECT
        // =================================================

        if (
            !parsed ||
            typeof parsed !== "object" ||
            Array.isArray(parsed)
        ) {

            console.warn(
                "Invalid MQTT payload object:",
                topic
            );

            return;

        }


        // =================================================
        // VERIFY IMEI FROM TOPIC
        // =================================================

        if (!topicInfo?.imei) {

            console.warn(
                "No IMEI found in MQTT topic:",
                topic
            );

            return;

        }


        // =================================================
        // VALIDATE PAYLOAD IMEI AGAINST TOPIC IMEI
        // =================================================

        if (
            parsed.IMEI != null &&
            String(parsed.IMEI) !== topicInfo.imei
        ) {

            console.warn(
                "MQTT payload/topic IMEI mismatch:",
                {
                    topicImei: topicInfo.imei,
                    payloadImei: parsed.IMEI
                }
            );

            return;

        }


        // =================================================
        // GET REGISTERED DEVICE
        // =================================================

        const [deviceRows] = await pool.execute(
            `
            SELECT
                imei,
                device_type,
                rated_capacity_kw,
                firmware_version,
                firmware_vd

            FROM devices

            WHERE imei = ?

            LIMIT 1
            `,
            [
                topicInfo.imei
            ]
        );


        if (deviceRows.length === 0) {

            console.warn(
                "Data received for unregistered device:",
                topicInfo.imei
            );

            return;

        }


        const device = deviceRows[0];


        // =================================================
        // PARSE VD AND EXTRACT FIRMWARE VERSION
        //
        // Example:
        //
        // VD = "5.10"
        //
        // rawVD           = "5.10"
        // deviceType      = 5
        // firmwareVersion = "10"
        // =================================================

        const vdInfo = parseDeviceVersion(
            parsed.VD
        );


        if (!vdInfo) {

            console.warn(
                `Invalid VD received from ${topicInfo.imei}:`,
                parsed.VD
            );

            return;

        }


        const {
            rawVD,
            deviceType,
            firmwareVersion
        } = vdInfo;


        // =================================================
        // VALIDATE REGISTERED DEVICE TYPE
        // =================================================

        const registeredDeviceType = Number(
            device.device_type
        );


        if (
            device.device_type === null ||
            !Number.isInteger(registeredDeviceType)
        ) {

            console.warn(
                `Invalid registered device type for ${topicInfo.imei}:`,
                device.device_type
            );

            return;

        }


        if (deviceType !== registeredDeviceType) {

            console.warn(
                `Device type mismatch for ${topicInfo.imei}. ` +
                `Registered VD=${registeredDeviceType}, ` +
                `Received VD=${rawVD}, ` +
                `Extracted device type=${deviceType}`
            );

            return;

        }


        // =================================================
        // PRESERVE ORIGINAL VD INFORMATION
        // =================================================

        parsed.VD_RAW = rawVD;

        parsed.FIRMWARE_VERSION =
            firmwareVersion;


        // Normalizer receives integer device type.

        parsed.VD = deviceType;


        console.log(
            `VD validated for ${topicInfo.imei}:`,
            {
                rawVD,
                deviceType,
                firmwareVersion
            }
        );


        // =================================================
        // NORMALIZE INVERTER PAYLOAD
        //
        // VD5 and VD7 electrical calculations
        // remain inside normalizeInverterPayload.js.
        // =================================================

        let normalized;


        try {

            normalized = normalizeInverterPayload(
                parsed
            );

        } catch (normalizationError) {

            console.error(
                `Payload normalization failed for ${topicInfo.imei}:`,
                normalizationError.message
            );

            return;

        }


        console.log(
            "Normalized inverter data:",
            normalized
        );


        // =================================================
        // UPDATE DATALOGGER FIRMWARE INFORMATION
        //
        // Update only when firmware information changes.
        // =================================================

        if (
            firmwareVersion !== null &&
            (
                device.firmware_version !== firmwareVersion ||
                device.firmware_vd !== rawVD
            )
        ) {

            try {

                const [firmwareUpdate] =
                    await pool.execute(
                        `
                        UPDATE devices

                        SET

                            firmware_version = ?,

                            firmware_vd = ?,

                            firmware_updated_at = NOW()

                        WHERE imei = ?

                          AND (
                              NOT (firmware_version <=> ?)
                              OR NOT (firmware_vd <=> ?)
                          )
                        `,
                        [
                            firmwareVersion,
                            rawVD,
                            topicInfo.imei,
                            firmwareVersion,
                            rawVD
                        ]
                    );


                if (firmwareUpdate.affectedRows > 0) {

                    console.log(
                        `Firmware updated for ${topicInfo.imei}:`,
                        {
                            deviceType,
                            firmwareVersion,
                            rawVD
                        }
                    );

                }


            } catch (firmwareError) {

                console.error(
                    `Firmware update failed for ${topicInfo.imei}:`,
                    firmwareError.message
                );


                // Continue processing telemetry.

            }

        }


        // =================================================
        // AUTOMATIC INVERTER REGISTRATION AND ASSIGNMENT
        //
        // INV_SN is received directly from the payload.
        //
        // New inverter:
        // - Register inverter
        // - Pair inverter with IMEI
        // - Set first and last communication
        //
        // Existing inverter:
        // - Reuse existing pairing
        // - Update communication timestamps
        //
        // Missing or conflicting inverter serial:
        // - Keep invSerial as NULL
        // - Do not calculate inverter generation
        // =================================================

        let invSerial = null;


        try {

            const assignment =
                await assignInverter({

                    imei: topicInfo.imei,

                    invSerial: parsed.INV_SN,

                    ratedCapacityKw:
                        normalized.ratedCapacityKw,

                    receivedAt

                });


            if (
                assignment.status === "NEW_PAIR" ||
                assignment.status === "EXISTING_PAIR"
            ) {

                invSerial = assignment.invSerial;

            }


            if (assignment.status === "NEW_PAIR") {

                console.log(
                    "New inverter/logger pair:",
                    {
                        imei: topicInfo.imei,
                        invSerial
                    }
                );

            } else if (
                assignment.status !== "EXISTING_PAIR"
            ) {

                console.warn(
                    "Telemetry not attributed to inverter:",
                    {
                        imei: topicInfo.imei,
                        status: assignment.status
                    }
                );

            }


        } catch (assignmentError) {

            console.error(
                "Inverter assignment failed:",
                assignmentError.code ||
                assignmentError.message
            );


            // Preserve received telemetry for diagnostics.
            // Do not assign generation to an unknown inverter.

        }


        // =================================================
        // SAVE RAW MQTT MESSAGE
        //
        // Retain both IMEI and inverter serial number.
        //
        // If INV_SN is unavailable, inv_serial is NULL.
        // =================================================

        await pool.execute(
            `
            INSERT INTO messages
            (
                imei,

                inv_serial,

                device_type,

                app_version,

                solution,

                message_type,

                direction,

                payload
            )

            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
            [
                topicInfo.imei,

                invSerial,

                normalized.deviceType,

                topicInfo.appVersion,

                topicInfo.solution,

                topicInfo.messageType,

                topicInfo.direction,

                JSON.stringify(parsed)
            ]
        );


        // =================================================
        // LEGACY DEVICE RATED CAPACITY UPDATE
        //
        // Inverter rated capacity is stored in inverters.
        //
        // Retain devices.rated_capacity_kw temporarily
        // for compatibility with existing RMS controllers.
        //
        // This can be removed after RMS migration.
        // =================================================

        const incomingCapacity =
            normalized.ratedCapacityKw;


        if (
            Number.isFinite(incomingCapacity) &&
            incomingCapacity > 0 &&
            incomingCapacity <= 9999999.999
        ) {

            const incomingRounded = Number(
                incomingCapacity.toFixed(3)
            );


            const storedCapacity =
                device.rated_capacity_kw == null

                    ? null

                    : Number(
                        device.rated_capacity_kw
                    );


            if (
                incomingRounded > 0 &&
                incomingRounded !== storedCapacity
            ) {

                try {

                    await pool.execute(
                        `
                        UPDATE devices

                        SET rated_capacity_kw = ?

                        WHERE imei = ?

                          AND NOT (
                              rated_capacity_kw <=> ?
                          )
                        `,
                        [
                            incomingRounded,
                            topicInfo.imei,
                            incomingRounded
                        ]
                    );


                    console.log(
                        `Rated capacity updated for ${topicInfo.imei}: ` +
                        `${storedCapacity} -> ${incomingRounded} kW`
                    );


                } catch (capacityError) {

                    console.error(
                        "Device capacity update failed:",
                        capacityError.code ||
                        capacityError.message
                    );

                }

            }

        }


        // =================================================
        // SAVE CUMULATIVE ENERGY HISTORY
        //
        // Valid zero readings are accepted.
        //
        // Invalid, negative or NULL values are ignored.
        // =================================================

        const cumulativeEnergy =
            normalized.cumulativeEnergy;


        if (
            Number.isFinite(cumulativeEnergy) &&
            cumulativeEnergy >= 0
        ) {

            await pool.execute(
                `
                INSERT INTO energy_history
                (
                    imei,

                    inv_serial,

                    lkwh,

                    recorded_at
                )

                VALUES (?, ?, ?, ?)
                `,
                [
                    topicInfo.imei,

                    invSerial,

                    cumulativeEnergy,

                    receivedAt
                ]
            );


            console.log(
                `Energy history saved: ${topicInfo.imei} ` +
                `| Inverter: ${invSerial ?? "UNASSIGNED"} ` +
                `| LKWH: ${cumulativeEnergy} kWh`
            );


            // =============================================
            // UPDATE GENERATION STATE
            //
            // Generation is now calculated using
            // inverter serial number instead of IMEI.
            //
            // Do not process generation if no valid
            // inverter assignment exists.
            // =============================================

            if (invSerial !== null) {

                try {

                    const generationResult =
                        await processGenerationReading(
                            invSerial,
                            cumulativeEnergy,
                            receivedAt
                        );


                    if (
                        generationResult.status ===
                        "STALE_READING"
                    ) {

                        console.warn(
                            "Stale energy reading ignored:",
                            invSerial
                        );

                    } else if (

                        [
                            "UNKNOWN_INVERTER",
                            "INVALID_BASELINE",
                            "INVALID_TIMESTAMP",
                            "INVALID_READING"
                        ].includes(
                            generationResult.status
                        )

                    ) {

                        console.warn(
                            "Generation reading not applied:",
                            {
                                invSerial,
                                status:
                                    generationResult.status
                            }
                        );

                    }


                } catch (generationError) {

                    console.error(
                        `Generation state update failed for ${invSerial}:`,
                        generationError
                    );

                }

            }

        }


        // =================================================
        // SAVE SOLAR POWER HISTORY
        //
        // Solar power remains independent of energy.
        //
        // If cumulative energy is invalid but solar
        // power is valid, solar power is still saved.
        // =================================================

        const solarPowerKw =
            normalized.solarPowerKw;


        if (
            Number.isFinite(solarPowerKw) &&
            solarPowerKw >= 0
        ) {

            await pool.execute(
                `
                INSERT INTO solar_power_history
                (
                    imei,

                    inv_serial,

                    power_kw,

                    recorded_at
                )

                VALUES (?, ?, ?, ?)
                `,
                [
                    topicInfo.imei,

                    invSerial,

                    solarPowerKw,

                    receivedAt
                ]
            );


            console.log(
                `Solar power saved: ${topicInfo.imei} ` +
                `| Inverter: ${invSerial ?? "UNASSIGNED"} ` +
                `| Power: ${solarPowerKw} kW`
            );

        }


    } catch (err) {

        console.error(
            "MQTT HANDLER ERROR:",
            err.message
        );


        console.error(
            "SQL ERROR CODE:",
            err.code
        );


        console.error(
            "SQL ERROR MESSAGE:",
            err.sqlMessage
        );

    }

});