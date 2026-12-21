// =====================================================
// REGISTER DATA LOGGERS
// Used by the Register Device page and, right after saving, by
// the Upload IMEI page.
// =====================================================

import api from "./api";

// More are sent in several requests.
// Same limit as server/src/controllers/adminRegisterController.js
const MAX_IN_ONE_REQUEST = 1000;

// countLoggers(1) -> "1 Data Logger", countLoggers(5) -> "5 Data Loggers"
export function countLoggers(number) {
    return `${number.toLocaleString("en-IN")} Data Logger${number === 1 ? "" : "s"}`;
}

export function findError(err) {
    if (!err.response) return "Unable to connect to server. Please try again.";
    if (err.response.status === 401) return "Your login has expired. Please log in again.";

    return err.response.data?.error || "Something went wrong. Please try again.";
}

// pair = { version, solution, deviceType }, see RegisterFields.jsx
export function describePair(pair) {
    return `version ${pair.version.trim()} and solution ${pair.solution.trim()}`;
}

// What is still to be filled in, or "" if nothing
export function findMissing(pair, solutions) {
    const version = pair.version.trim();
    const solution = pair.solution.trim();

    if (!version) return "Please enter the device version.";
    if (!solution) return "Please enter the solution.";
    if (!solutions.includes(solution) && !pair.deviceType)
        return "Please choose the inverter type.";

    return "";
}

// left = not registered because a request failed
// Returns { registered, left, error }
export async function registerLoggers(imeis, pair) {
    let registered = 0;

    for (let i = 0; i < imeis.length; i += MAX_IN_ONE_REQUEST) {
        try {
            const { data } = await api.post("/admin/register", {
                imeis: imeis.slice(i, i + MAX_IN_ONE_REQUEST),
                deviceVersion: pair.version.trim(),
                solution: pair.solution.trim(),
                deviceType: pair.deviceType,
            });

            registered += data.registered;
        } catch (err) {
            return { registered, left: imeis.slice(i), error: findError(err) };
        }
    }

    const error = registered === 0 ? "These Data Loggers are already registered." : "";
    return { registered, left: [], error };
}
