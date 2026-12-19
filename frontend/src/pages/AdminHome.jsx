import { useNavigate } from "react-router-dom";
import SolarPanelBackground from "../components/SolarPanelBackground";
import P from "../theme/colors";
import "./AdminHome.css";

export default function AdminHome() {
    const navigate = useNavigate();

    const username = localStorage.getItem("adminName");

    // Only the admin's keys: the same browser can also hold the
    // user side's saved devices
    const handleLogout = () => {
        localStorage.removeItem("adminToken");
        localStorage.removeItem("adminName");
        localStorage.removeItem("adminEmail");
        navigate("/admin-login");
    };

    return (
        <div
            style={{
                isolation: "isolate",
                background: "#111926",
                minHeight: "100vh",
                position: "relative",
                overflow: "hidden",
                fontFamily: "'Inter', sans-serif",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
            }}
        >
            <SolarPanelBackground />

            {/* CONTENT */}
            <div
                style={{
                    position: "relative",
                    zIndex: 2,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    flex: 1,
                    padding: 0,
                }}
            >
                {/* TOP SECTION */}

<div
    style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        margin: "20px 20px 0",
    }}
>
                    {/* ADMIN DASHBOARD HEADING */}
                    <div
                        style={{
                            marginBottom: 24,
                        }}
                    >
                        <div
                            style={{
                                fontSize: 28,
                                fontWeight: 800,
                                color: P.textWhite,
                                fontFamily: "'DM Sans', sans-serif",
                                lineHeight: 1.2,
                            }}
                        >
                            Admin
                        </div>
                        <div
                            style={{
                                fontSize: 28,
                                fontWeight: 800,
                                color: P.textWhite,
                                fontFamily: "'DM Sans', sans-serif",
                                lineHeight: 1.2,
                            }}
                        >
                            Dashboard
                        </div>
                        <div
                            style={{
                                marginTop: 6,
                                fontSize: 14,
                                color: "rgba(255,255,255,0.55)",
                                fontFamily: "'Inter', sans-serif",
                            }}
                        >
                            Welcome, {username || "Admin"}
                        </div>
                    </div>

                    {/* ACTION BUTTONS */}
                    <div
                        className="admin-cards-container"
                        style={{
                            flex: 1,
                            alignContent: "center",
                        }}
                    >

                        {/* PROFILE BUTTON */}
                        <button
                            className="admin-action-btn"
                            onClick={() => navigate("/admin/profile")}
                            style={actionBtn}
                        >
                            <div style={btnIconWrap}>
                                <svg
                                    width="22"
                                    height="22"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke={P.textWhite}
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <circle cx="12" cy="8" r="4" />
                                    <path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6" />
                                </svg>
                            </div>

                            <span style={btnLabel}>
                                Profile
                            </span>
                        </button>

                        {/* DEVICES BUTTON */}
                        <button
                            className="admin-action-btn"
                            onClick={() => navigate("/admin/devices")}
                            style={actionBtn}
                        >

                            <div style={btnIconWrap}>
                                <svg
                                    width="22"
                                    height="22"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke={P.textWhite}
                                    strokeWidth="2.3"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                                    <rect x="8" y="5" width="8" height="7" rx="1" />
                                    <circle cx="9" cy="16" r="1" />
                                    <circle cx="12" cy="16" r="1" />
                                    <circle cx="15" cy="16" r="1" />
                                </svg>
                            </div>

                            <span style={btnLabel}>
                                Devices
                            </span>
                        </button>

                        {/* REGISTER DEVICE BUTTON */}
                        <button
                            className="admin-action-btn"
                            onClick={() => navigate("/admin/register-device")}
                            style={actionBtn}
                        >

                            <div style={btnIconWrap}>
                                <svg
                                    width="22"
                                    height="22"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke={P.textWhite}
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <circle cx="12" cy="12" r="10" />
                                    <line x1="12" y1="8" x2="12" y2="16" />
                                    <line x1="8" y1="12" x2="16" y2="12" />
                                </svg>
                            </div>

                            <span style={btnLabel}>
                                Register Device
                            </span>
                        </button>

                        {/* UPLOAD IMEI BUTTON */}
                        <button
                            className="admin-action-btn"
                            onClick={() => navigate("/admin/upload-imei")}
                            style={actionBtn}
                        >

                            <div style={btnIconWrap}>
                                <svg
                                    width="22"
                                    height="22"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke={P.textWhite}
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <circle cx="12" cy="12" r="10" />
                                    <line x1="12" y1="8" x2="12" y2="16" />
                                    <line x1="8" y1="12" x2="16" y2="12" />
                                </svg>
                            </div>

                            <span style={btnLabel}>
                                Upload IMEI
                            </span>
                        </button>

                        {/* SEND COMMAND BUTTON */}
<button
    className="admin-action-btn"
    onClick={() => navigate("/admin/send-command")}
    style={actionBtn}
>
    <div style={btnIconWrap}>
        <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke={P.textWhite}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M22 2L11 13" />
            <path d="M22 2L15 22L11 13L2 9L22 2Z" />
        </svg>
    </div>

    <span style={btnLabel}>
        Send Command
    </span>
</button>

                        
                    </div>
                </div>

                {/* LOGOUT BUTTON */}
                <div
                    style={{
                        padding: "20px",
                        position: "relative",
                        zIndex: 2,
                        marginTop: "auto",
                    }}
                >
    <button
        onClick={handleLogout}
        style={{
            width: "100%",
            padding: "15px",
            background: P.redLogout,
            border: "none",
            borderRadius: 50,
            color: P.textWhite,
            fontSize: 16,
            fontWeight: 700,
            fontFamily: "'DM Sans', sans-serif",
            cursor: "pointer",
            boxShadow: "0 4px 14px rgba(192,57,43,0.45)",
            letterSpacing: 0.3,
        }}
    >
        Logout
    </button>
</div>
            </div>
        </div>
    );
}

// ── Shared button styles ───────────────────────────────
const actionBtn = {
    width: "100%",
    aspectRatio: "1 / 1.2",

    background: "rgba(255,255,255,0.10)",
    border: "1px solid rgba(255,255,255,0.18)",
    backdropFilter: "blur(8px)",
    WebkitBackdropFilter: "blur(8px)",

    borderRadius: 18,

    cursor: "pointer",

    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",

    gap: 14,

    boxShadow: "0 8px 32px rgba(0,0,0,0.18)",

    transition: "0.25s ease",
};

const btnIconWrap = {
    width: 60,
    height: 60,
    borderRadius: 12,
    background: "rgba(221, 212, 198, 0.25)",
    border: "1px solid rgba(255, 255, 255, 0.4)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
};

const btnLabel = {
    fontSize: 17,
    fontWeight: 600,
    color: P.textWhite,
    fontFamily: "'DM Sans', sans-serif",
    letterSpacing: 0.2,
    textAlign: "center",
};