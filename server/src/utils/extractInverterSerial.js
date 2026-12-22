
/**
 * Extracts the permanent inverter identity from
 * an incoming MQTT payload.
 *
 * Supported parameter:
 *
 * INV_SN: "INV20260001"
 *
 * Returns a normalized serial number or null.
 */

function extractInverterSerial(payload) {

    if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload)
    ) {
        return null;
    }

    const rawSerial = payload.INV_SN;

    // Serial numbers must be strings.
    // Do not convert numbers into strings because
    // leading zeros may already have been lost.

    if (typeof rawSerial !== "string") {
        return null;
    }

    const trimmedSerial = rawSerial.trim();

    if (trimmedSerial === "") {
        return null;
    }

    // Reject common invalid firmware values.

    const invalidSerials = [
        "-1",
        "0",
        "NULL",
        "UNDEFINED",
        "UNKNOWN",
        "NA",
        "N/A",
        "NONE"
    ];

    if (
        invalidSerials.includes(
            trimmedSerial.toUpperCase()
        )
    ) {
        return null;
    }

    // MNRE-compatible serial normalization.

    const invSerial = trimmedSerial
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase();

    if (
        invSerial.length === 0 ||
        invSerial.length > 50
    ) {
        return null;
    }

    // Reject placeholder serials containing only zeros.

    if (/^0+$/.test(invSerial)) {
        return null;
    }

    return invSerial;
}

module.exports = {
    extractInverterSerial
};
