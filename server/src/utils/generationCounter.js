// =====================================================
// GENERATION COUNTER RESET CONFIRMATION
// =====================================================

const RESET_CONFIRMATION_READINGS = 3;


// =====================================================
// SAFE NUMERIC CONVERSION
// =====================================================

function toValidEnergy(value) {

    if (
        typeof value !== "number" &&
        typeof value !== "string"
    ) {
        return null;
    }

    if (
        typeof value === "string" &&
        value.trim() === ""
    ) {
        return null;
    }

    const number = Number(value);

    if (
        !Number.isFinite(number) ||
        number < 0
    ) {
        return null;
    }

    return number;
}


// =====================================================
// ROUND TO DATABASE PRECISION
// =====================================================

function roundEnergy(value) {

    return Number(value.toFixed(3));

}


// =====================================================
// EMPTY RESET CANDIDATE
// =====================================================

function emptyCandidate() {

    return {
        count: 0,
        startLkwh: null,
        lastLkwh: null,
        startedAt: null
    };

}


// =====================================================
// EVALUATE INCOMING GENERATION READING
// =====================================================

function evaluateGenerationReading(
    state,
    currentLkwh,
    recordedAt
) {

    const lkwh = toValidEnergy(currentLkwh);

    const baseline = toValidEnergy(
        state.last_lkwh
    );

    if (
        lkwh === null ||
        baseline === null ||
        !(recordedAt instanceof Date) ||
        !Number.isFinite(recordedAt.getTime())
    ) {

        throw new Error(
            "Invalid generation counter input"
        );

    }


    // =================================================
    // READ EXISTING RESET CANDIDATE
    // =================================================

    const candidateCount = Number(
        state.reset_candidate_count
    ) || 0;

    const candidateStart = toValidEnergy(
        state.reset_candidate_start_lkwh
    );

    const candidateLast = toValidEnergy(
        state.reset_candidate_last_lkwh
    );

    const candidateAt =
        state.reset_candidate_at
            ? new Date(state.reset_candidate_at)
            : null;


    // =================================================
    // NORMAL READING OR FALSE RESET RECOVERY
    // =================================================

    if (lkwh >= baseline) {

        return {

            status:
                candidateCount > 0
                    ? "RESET_CANCELLED"
                    : "NORMAL",

            acceptedLkwh: lkwh,

            delta: roundEnergy(
                lkwh - baseline
            ),

            candidate: emptyCandidate()

        };

    }


    // =================================================
    // VALIDATE EXISTING CANDIDATE
    // =================================================

    const hasValidCandidate =

        Number.isInteger(candidateCount) &&

        candidateCount > 0 &&

        candidateCount <
            RESET_CONFIRMATION_READINGS &&

        candidateStart !== null &&

        candidateLast !== null &&

        candidateStart <= candidateLast &&

        candidateLast < baseline &&

        candidateAt !== null &&

        Number.isFinite(
            candidateAt.getTime()
        );


    // =================================================
    // FIRST LOWER READING OR ANOTHER DECREASE
    // =================================================

    if (
        !hasValidCandidate ||
        lkwh < candidateLast
    ) {

        return {

            status: "RESET_PENDING",

            acceptedLkwh: baseline,

            delta: 0,

            candidate: {

                count: 1,

                startLkwh: lkwh,

                lastLkwh: lkwh,

                startedAt: recordedAt

            }

        };

    }


    // =================================================
    // CONSISTENT LOWER READING
    // =================================================

    const nextCount = candidateCount + 1;


    // =================================================
    // CONFIRM RESET
    // =================================================

    if (
        nextCount >=
        RESET_CONFIRMATION_READINGS
    ) {

        return {

            status: "RESET_CONFIRMED",

            acceptedLkwh: lkwh,

            delta: roundEnergy(
                lkwh - candidateStart
            ),

            candidate: emptyCandidate()

        };

    }


    // =================================================
    // CONTINUE WAITING FOR CONFIRMATION
    // =================================================

    return {

        status: "RESET_PENDING",

        acceptedLkwh: baseline,

        delta: 0,

        candidate: {

            count: nextCount,

            startLkwh: candidateStart,

            lastLkwh: lkwh,

            startedAt: candidateAt

        }

    };

}


module.exports = {

    RESET_CONFIRMATION_READINGS,

    toValidEnergy,

    roundEnergy,

    evaluateGenerationReading

};