// =====================================================
// DETAILS CARD on the Device Details page (user and admin)
// site       plant name, the user types it as the nickname
// on         is the inverter on now
// updatedAt  Date of the last message, or null
// A value that is not known shows as "--".
// =====================================================

import { useEffect, useState } from "react";
import P from "../theme/colors";
import { formatUpdatedAgo } from "../utils/timeFormat";

export default function DetailsCard({ serial, deviceType, rating, site, address, on, updatedAt }) {
    // Draws again every 30 seconds, so that "5 minutes ago" stays right
    const [, setNow] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 30 * 1000);
        return () => clearInterval(timer);
    }, []);

    const updated = updatedAt ? `Updated ${formatUpdatedAgo(updatedAt)}` : "--";

    return (
        <div
            style={{
                background: "rgba(22, 38, 45, 0.88)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 14,
                padding: "14px 16px 8px",
                boxShadow: P.shadowCardRaised,
            }}
        >
            <div
                style={{
                    fontSize: 20,
                    fontWeight: 500,
                    color: "#ffffff",
                    marginBottom: 10,
                    fontFamily: "'DM Sans', sans-serif",
                }}
            >
                Details
            </div>

            <Row label="Serial Number" value={serial} />
            <Row label="Device Type" value={deviceType} />
            <Row label="Rating" value={rating} />
            <Row label="Site" value={site} />
            <Row label="Address" value={address} />
            {/* No subscription is saved anywhere yet */}
            <Row label="Subscription Expires" value="--" />
            <Row label="Status" value={<Status on={on} />} />
            <Row label="Last Updated" value={updated} last />
        </div>
    );
}

function Row({ label, value, last }) {
    return (
        <div
            style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 20,
                padding: "12px 0",
                borderBottom: last ? "none" : "1px solid rgba(255,255,255,0.6)",
                fontSize: 14,
                color: "#ffffff",
            }}
        >
            <span style={{ fontFamily: "'Inter', sans-serif", color: "rgba(255,255,255,0.85)" }}>
                {label}
            </span>
            <span
                style={{
                    fontFamily: "'DM Sans', sans-serif",
                    fontWeight: 700,
                    textAlign: "right",
                    overflowWrap: "anywhere",
                }}
            >
                {value || "--"}
            </span>
        </div>
    );
}

function Status({ on }) {
    const color = on ? P.green : P.red;

    return (
        <span
            style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "4px 10px",
                borderRadius: 20,
                border: `1px solid ${color}`,
                color,
                fontSize: 12,
            }}
        >
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: color }} />
            {on ? "ON" : "OFF"}
        </span>
    );
}
