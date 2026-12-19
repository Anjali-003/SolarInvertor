// =====================================================
// DEVICE STATUS (admin pages)
// seconds = age of the last data, null = never sent any
// =====================================================

// One full day, because an inverter normally sends nothing at night
const OLD_DATA_SECONDS = 24 * 60 * 60;

// Active = has sent data at least once, however long ago
export function getStatus(seconds) {
    return seconds === null || seconds === undefined ? "nodata" : "active";
}

export function isOldData(seconds) {
    return seconds > OLD_DATA_SECONDS;
}

// 7200 -> "2 hr"
export function formatAge(seconds) {
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} min`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hr`;

    const days = Math.floor(hours / 24);
    return days === 1 ? "1 day" : `${days} days`;
}
