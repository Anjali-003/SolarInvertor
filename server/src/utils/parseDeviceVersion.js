// function parseDeviceVersion(value) {

//     if (value === null || value === undefined) {
//         return null;
//     }

//     const rawVD = String(value).trim();

//     // Expected format: 5 or 5.10 or 7.15
//     const match = rawVD.match(/^(\d+)(?:\.(\d+))?$/);

//     if (!match) {
//         return null;
//     }

//     const deviceType = Number(match[1]);

//     if (!Number.isSafeInteger(deviceType)) {
//         return null;
//     }

//     const firmwareVersion = match[2] ?? null;

//     return {
//         rawVD,
//         deviceType,
//         firmwareVersion
//     };
// }

// module.exports = parseDeviceVersion;









// function parseDeviceVersion(value) {

//     if (value === null || value === undefined) {
//         return null;
//     }

//     const rawVD = String(value).trim();

//     // Accepts 5.00, 5.01, 5.10, 5.20, 7.00, etc.
//     const match = rawVD.match(/^(\d+)\.(\d+)$/);

//     if (!match) {
//         return null;
//     }

//     const deviceType = Number(match[1]);

//     if (!Number.isSafeInteger(deviceType)) {
//         return null;
//     }

//     // Preserve all digits, including leading/trailing zeros.
//     const firmwareVersion = match[2];

//     return {
//         rawVD,
//         deviceType,
//         firmwareVersion
//     };
// }

// module.exports = parseDeviceVersion;








function parseDeviceVersion(value) {

    if (value === null || value === undefined) {
        return null;
    }

    const rawVD = String(value).trim();

    // Accept integer or decimal VD values.
    // Examples: 5, 5.00, "5.10", "5.20", 7
    const match = rawVD.match(
        /^(\d+)(?:\.(\d+))?$/
    );

    if (!match) {
        return null;
    }

    const deviceType = Number(match[1]);

    if (!Number.isSafeInteger(deviceType)) {
        return null;
    }

    // If no decimal part exists, firmware version = "0"
    const firmwareVersion = match[2] ?? "0";

    return {
        rawVD,
        deviceType,
        firmwareVersion
    };
}

module.exports = parseDeviceVersion;