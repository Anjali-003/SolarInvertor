// =====================================================
// CUF UTILITIES
// =====================================================

const MS_PER_HOUR = 60 * 60 * 1000;


// =====================================================
// VALID DATE
// =====================================================

function toValidDate(value) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    const date = new Date(value);

    return Number.isFinite(date.getTime())
        ? date
        : null;
}


// =====================================================
// EFFECTIVE CUF START DATE
// =====================================================

function getEffectiveStart(
    periodStart,
    firstEnergyAt
) {

    const start = toValidDate(periodStart);

    const firstReading =
        toValidDate(firstEnergyAt);

    if (!start || !firstReading) {
        return null;
    }

    return new Date(
        Math.max(
            start.getTime(),
            firstReading.getTime()
        )
    );
}


// =====================================================
// ELAPSED CUF HOURS
// =====================================================

function getCUFHours(
    periodStart,
    periodEnd,
    firstEnergyAt
) {

    const effectiveStart =
        getEffectiveStart(
            periodStart,
            firstEnergyAt
        );

    const end = toValidDate(periodEnd);

    if (!effectiveStart || !end) {
        return null;
    }

    const hours =
        (
            end.getTime() -
            effectiveStart.getTime()
        ) / MS_PER_HOUR;

    if (
        !Number.isFinite(hours) ||
        hours <= 0
    ) {
        return null;
    }

    return hours;
}


// =====================================================
// CALCULATE CUF
// =====================================================

function calculateCUF(
    generatedEnergy,
    capacityKw,
    totalHours
) {

    if (
        generatedEnergy === null ||
        generatedEnergy === undefined ||
        String(generatedEnergy).trim() === "" ||

        capacityKw === null ||
        capacityKw === undefined ||
        String(capacityKw).trim() === ""
    ) {
        return null;
    }

    const energy = Number(generatedEnergy);
    const capacity = Number(capacityKw);

    if (
        !Number.isFinite(energy) ||
        energy < 0 ||

        !Number.isFinite(capacity) ||
        capacity <= 0 ||

        !Number.isFinite(totalHours) ||
        totalHours <= 0
    ) {
        return null;
    }

    const cuf =
        (
            energy /
            (capacity * totalHours)
        ) * 100;

    return Number.isFinite(cuf)
        ? Number(cuf.toFixed(3))
        : null;
}


// =====================================================
// COMPLETE PERIOD CUF CALCULATION
// =====================================================

function calculatePeriodCUF(
    generatedEnergy,
    capacityKw,
    periodStart,
    periodEnd,
    firstEnergyAt
) {

    const hours = getCUFHours(
        periodStart,
        periodEnd,
        firstEnergyAt
    );

    return calculateCUF(
        generatedEnergy,
        capacityKw,
        hours
    );
}


// =====================================================
// EXPORTS
// =====================================================

module.exports = {
    getEffectiveStart,
    getCUFHours,
    calculateCUF,
    calculatePeriodCUF
};