// OLD CODE
// const {
//     sendSuccess,
//     sendError
// } = require("../utils/envelope");

// const {
//     getTodayIST,
//     isValidDate
// } = require("../utils/generationUtils");

// const {
//     getDailyGenerationData
// } = require("../services/dailyGenerationService");

// const MAX_INVERTERS = 1000;
// const MAX_SERIAL_LENGTH = 50;

// exports.getDailyGeneration = async (req, res) => {
//     try {
//         const {
//             inverterSerialNumbers,
//             fromDate,
//             toDate
//         } = req.body;

//         // =====================================================
//         // MANDATORY FIELDS
//         // =====================================================

//         const fields = {
//             inverterSerialNumbers,
//             fromDate,
//             toDate
//         };

//         const missing = Object.keys(fields).filter(
//             (field) =>
//                 fields[field] === undefined ||
//                 fields[field] === null ||
//                 fields[field] === ""
//         );

//         if (
//             Array.isArray(inverterSerialNumbers) &&
//             inverterSerialNumbers.length === 0
//         ) {
//             missing.push("inverterSerialNumbers");
//         }

//         if (missing.length > 0) {
//             return sendError(
//                 res,
//                 "PMSG-1202",
//                 null,
//                 missing.map((field) => ({
//                     field,
//                     code: "PMSG-1202",
//                     message: `${field} is required`
//                 }))
//             );
//         }

//         // =====================================================
//         // FIELD TYPES
//         // =====================================================

//         const typeErrors = [];

//         if (!Array.isArray(inverterSerialNumbers)) {
//             typeErrors.push({
//                 field: "inverterSerialNumbers",
//                 code: "PMSG-1208",
//                 message: "Must be an array"
//             });
//         } else {
//             for (
//                 let index = 0;
//                 index < inverterSerialNumbers.length;
//                 index++
//             ) {
//                 const serial = inverterSerialNumbers[index];

//                 if (
//                     typeof serial !== "string" ||
//                     serial.trim() === "" ||
//                     serial.length > MAX_SERIAL_LENGTH
//                 ) {
//                     typeErrors.push({
//                         field: `inverterSerialNumbers[${index}]`,
//                         code: "PMSG-1208",
//                         message:
//                             "Must be a non-empty string of maximum 50 characters"
//                     });
//                 }
//             }
//         }

//         for (const field of ["fromDate", "toDate"]) {
//             if (typeof fields[field] !== "string") {
//                 typeErrors.push({
//                     field,
//                     code: "PMSG-1208",
//                     message: `${field} must be a string`
//                 });
//             }
//         }

//         if (typeErrors.length > 0) {
//             return sendError(
//                 res,
//                 "PMSG-1208",
//                 null,
//                 typeErrors
//             );
//         }

//         // =====================================================
//         // MAXIMUM INVERTERS
//         // =====================================================

//         if (inverterSerialNumbers.length > MAX_INVERTERS) {
//             return sendError(
//                 res,
//                 "PMSG-1206",
//                 null,
//                 [{
//                     field: "inverterSerialNumbers",
//                     code: "PMSG-1206",
//                     message:
//                         `Maximum ${MAX_INVERTERS} inverters per request`
//                 }]
//             );
//         }

//         // =====================================================
//         // DATE FORMAT
//         // =====================================================

//         const dateErrors = [];

//         for (const field of ["fromDate", "toDate"]) {
//             if (!isValidDate(fields[field])) {
//                 dateErrors.push({
//                     field,
//                     code: "PMSG-1203",
//                     message:
//                         `${field} must be a valid YYYY-MM-DD date`
//                 });
//             }
//         }

//         if (dateErrors.length > 0) {
//             return sendError(
//                 res,
//                 "PMSG-1203",
//                 null,
//                 dateErrors
//             );
//         }

//         // =====================================================
//         // DATE RANGE
//         // =====================================================

//         const today = getTodayIST();

//         if (toDate < fromDate) {
//             return sendError(
//                 res,
//                 "PMSG-1204",
//                 null,
//                 [{
//                     field: "toDate",
//                     code: "PMSG-1204",
//                     message:
//                         "toDate must not be earlier than fromDate"
//                 }]
//             );
//         }

//         if (toDate > today) {
//             return sendError(
//                 res,
//                 "PMSG-1204",
//                 null,
//                 [{
//                     field: "toDate",
//                     code: "PMSG-1204",
//                     message:
//                         "toDate must not be in the future"
//                 }]
//             );
//         }

//         // =====================================================
//         // RETRIEVE GENERATION
//         // =====================================================

//         const data = await getDailyGenerationData(
//             inverterSerialNumbers,
//             fromDate,
//             toDate
//         );

//         return sendSuccess(
//             res,
//             data,
//             "Generation data retrieved successfully"
//         );

//     } catch (err) {
//         console.error(
//             "[MNRE] daily generation error:",
//             err.code || err.name
//         );

//         return sendError(res, "PMSG-1901");
//     }
// };

// OLD CODE END








const {
    sendSuccess,
    sendError
} = require("../utils/envelope");

const {
    getTodayIST,
    isValidDate
} = require("../utils/generationUtils");

const {
    getDailyGenerationData
} = require("../services/dailyGenerationService");

const serverErrorCode = require("../utils/serverError");

const MAX_INVERTERS = 1000;

// 400 answer that names the wrong field (Spec 4.3).
// problems: [[field, message], ...]
function sendFieldErrors(res, code, problems) {
    const errors = problems.map(
        ([field, message]) => ({ field, code, message })
    );

    return sendError(res, code, null, errors);
}


// =====================================================
// MNRE API 3 - DAILY GENERATION
// =====================================================

exports.getDailyGeneration = async (req, res) => {

    try {

        const body = req.body || {};

        const inverterSerialNumbers =
            body.inverterSerialNumbers;

        const fromDate = body.fromDate;

        const toDate = body.toDate;


        // =============================================
        // MANDATORY PARAMETERS
        // PMSG-1202
        // =============================================

        const fields = { inverterSerialNumbers, fromDate, toDate };

        // Absent or empty (Spec 8.2), same rule as API 1
        const missing = Object.keys(fields).filter(
            (field) =>
                fields[field] === undefined ||
                fields[field] === null ||
                fields[field] === ""
        );

        if (missing.length > 0) {

            return sendFieldErrors(
                res,
                "PMSG-1202",
                missing.map((field) => [field, `${field} is required`])
            );

        }


        // =============================================
        // FIELD TYPES
        // PMSG-1208
        // =============================================

        if (
            !Array.isArray(
                inverterSerialNumbers
            ) ||

            typeof fromDate !== "string" ||

            typeof toDate !== "string" ||

            inverterSerialNumbers.some(

                serial => typeof serial !== "string"

            )
        ) {

            const problems = [];

            if (!Array.isArray(inverterSerialNumbers)) {
                problems.push(["inverterSerialNumbers", "inverterSerialNumbers must be an array"]);
            } else if (inverterSerialNumbers.some((serial) => typeof serial !== "string")) {
                problems.push(["inverterSerialNumbers", "inverterSerialNumbers must contain only strings"]);
            }

            if (typeof fromDate !== "string") {
                problems.push(["fromDate", "fromDate must be a string"]);
            }

            if (typeof toDate !== "string") {
                problems.push(["toDate", "toDate must be a string"]);
            }

            return sendFieldErrors(res, "PMSG-1208", problems);

        }


        // =============================================
        // EMPTY INVERTER LIST
        // =============================================

        if (
            inverterSerialNumbers.length === 0
        ) {

            return sendFieldErrors(res, "PMSG-1202", [
                ["inverterSerialNumbers", "inverterSerialNumbers must not be empty"]
            ]);

        }


        // =============================================
        // MAXIMUM 1000 INVERTERS
        // PMSG-1206
        // =============================================

        if (
            inverterSerialNumbers.length >
            MAX_INVERTERS
        ) {

            return sendFieldErrors(res, "PMSG-1206", [
                ["inverterSerialNumbers", `Maximum ${MAX_INVERTERS} serial numbers; received ${inverterSerialNumbers.length}`]
            ]);

        }


        // =============================================
        // STRICT DATE FORMAT
        // PMSG-1203
        // =============================================

        if (
            !isValidDate(fromDate) ||

            !isValidDate(toDate)
        ) {

            const problems = [];

            if (!isValidDate(fromDate)) {
                problems.push(["fromDate", "fromDate must be a real date in YYYY-MM-DD format"]);
            }

            if (!isValidDate(toDate)) {
                problems.push(["toDate", "toDate must be a real date in YYYY-MM-DD format"]);
            }

            return sendFieldErrors(res, "PMSG-1203", problems);

        }


        // =============================================
        // DATE RANGE VALIDATION
        // PMSG-1204
        // =============================================

        const today = getTodayIST();

        if (
            fromDate > toDate ||

            toDate > today
        ) {

            const message = fromDate > toDate
                ? "toDate must not be before fromDate"
                : "toDate must not be in the future";

            return sendFieldErrors(res, "PMSG-1204", [["toDate", message]]);

        }


        // =============================================
        // RETRIEVE DAILY GENERATION
        // =============================================

        const data =
            await getDailyGenerationData(

                inverterSerialNumbers,

                fromDate,

                toDate

            );


        // =============================================
        // SUCCESS RESPONSE
        // =============================================

        return sendSuccess(

            res,

            data,

            "Generation data retrieved successfully"

        );


    } catch (err) {

        console.error(

            "[MNRE] daily generation error:",

            err.code || err.name

        );

        return sendError(
            res,
            // "PMSG-1901"
                    serverErrorCode(err)

        );

    }

};