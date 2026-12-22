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

        if (
            inverterSerialNumbers === undefined ||
            fromDate === undefined ||
            toDate === undefined
        ) {

            return sendError(
                res,
                "PMSG-1202"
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

            return sendError(
                res,
                "PMSG-1208"
            );

        }


        // =============================================
        // EMPTY INVERTER LIST
        // =============================================

        if (
            inverterSerialNumbers.length === 0
        ) {

            return sendError(
                res,
                "PMSG-1202"
            );

        }


        // =============================================
        // MAXIMUM 1000 INVERTERS
        // PMSG-1206
        // =============================================

        if (
            inverterSerialNumbers.length >
            MAX_INVERTERS
        ) {

            return sendError(
                res,
                "PMSG-1206"
            );

        }


        // =============================================
        // STRICT DATE FORMAT
        // PMSG-1203
        // =============================================

        if (
            !isValidDate(fromDate) ||

            !isValidDate(toDate)
        ) {

            return sendError(
                res,
                "PMSG-1203"
            );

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

            return sendError(
                res,
                "PMSG-1204"
            );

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