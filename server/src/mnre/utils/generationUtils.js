const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// =====================================================
// SERIAL NORMALIZATION
// =====================================================

function normaliseSerial(serial) {
    return serial
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase();
}

// =====================================================
// CURRENT IST DATE
// =====================================================

function getTodayIST() {
    return new Date(
        Date.now() + IST_OFFSET_MS
    ).toISOString().slice(0, 10);
}

// =====================================================
// STRICT DATE VALIDATION
// =====================================================

function isValidDate(value) {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    if (value.slice(0, 4) < "1000") {
        return false;
    }

    const date = new Date(
        `${value}T00:00:00.000Z`
    );

    if (!Number.isFinite(date.getTime())) {
        return false;
    }

    return date.toISOString().slice(0, 10) === value;
}

// =====================================================
// INCLUSIVE DATE RANGE
// =====================================================

function getDateRange(fromDate, toDate) {
    const dates = [];

    let current = Date.parse(
        `${fromDate}T00:00:00.000Z`
    );

    const end = Date.parse(
        `${toDate}T00:00:00.000Z`
    );

    while (current <= end) {
        dates.push(
            new Date(current)
                .toISOString()
                .slice(0, 10)
        );

        current += DAY_MS;
    }

    return dates;
}

// =====================================================
// ENERGY PRECISION
// =====================================================

function roundEnergy(value) {
    return Number(value.toFixed(3));
}

module.exports = {
    normaliseSerial,
    getTodayIST,
    isValidDate,
    getDateRange,
    roundEnergy
};