// const client = require("./mqttClient");

// const COMMAND = "Test";

// const publishCommand = (device) => {
//     return new Promise((resolve) => {

//         const {
//             imei,
//             device_version,
//             solution
//         } = device;

//         const topic =
//             `${device_version}/${solution}/${imei}/command/sub`;

//         if (!client.connected) {
//             return resolve({
//                 imei,
//                 status: "failed",
//                 error: "MQTT broker not connected"
//             });
//         }

//         client.publish(
//             topic,
//             COMMAND,
//             {
//                 qos: 1,
//                 retain: false
//             },
//             (err) => {

//                 if (err) {
//                     console.error(
//                         `MQTT publish failed for ${imei}:`,
//                         err
//                     );

//                     return resolve({
//                         imei,
//                         topic,
//                         status: "failed",
//                         error: err.message
//                     });
//                 }

//                 console.log(
//                     `MQTT command published: ${topic}`
//                 );

//                 resolve({
//                     imei,
//                     topic,
//                     status: "published"
//                 });
//             }
//         );
//     });
// };

// module.exports = {
//     publishCommand
// };






const client = require("./mqttClient");

const PUBLISH_TIMEOUT_MS = 10000;

function publishCommand(device, command) {
    return new Promise((resolve) => {
        const imei = String(device.imei);

        const topic =
            `${device.device_version}/${device.solution}/${imei}/command/sub`;

        if (!client.connected) {
            return resolve({
                imei,
                status: "failed",
                error: "MQTT broker not connected",
            });
        }

        let finished = false;

        const finish = (result) => {
            if (finished) return;
            finished = true;
            clearTimeout(timeout);
            resolve(result);
        };

        const timeout = setTimeout(() => {
            finish({
                imei,
                topic,
                status: "unknown",
                error: "MQTT acknowledgment timed out; delivery status unknown",
            });
        }, PUBLISH_TIMEOUT_MS);

        try {
            client.publish(
                topic,
                command,
                {
                    qos: 1,
                    retain: false,
                },
                (err) => {
                    if (err) {
                        return finish({
                            imei,
                            topic,
                            status: "failed",
                            error: err.message,
                        });
                    }

                    finish({
                        imei,
                        topic,
                        status: "published",
                    });
                }
            );
        } catch (err) {
            finish({
                imei,
                topic,
                status: "failed",
                error: err.message,
            });
        }
    });
}

module.exports = {
    publishCommand,
};