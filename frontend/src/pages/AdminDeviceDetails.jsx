import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import AdminDeviceFooter from "../components/AdminDeviceFooter";
import AdminDevicePageHeader from "../components/AdminDevicePageHeader";
import DeviceInfo from "../components/DeviceInfo";
import DownloadReportCard from "../components/DownloadReportCard";
import PageBackground from "../components/PageBackground";
import P from "../theme/colors";

// const API_BASE = "http://localhost:3000";
const API_BASE = "";
// VPSCHANGE
// const API_BASE = "http://213.210.21.49:3001";

//VPSCHANGE

export default function AdminDeviceDetails() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // =====================================================
  // FETCH DEVICE DETAILS
  // =====================================================

  useEffect(() => {
    if (!id) {
      setError("No device selected.");
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchDetails = async () => {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("adminToken");
        if (!token) {
          navigate("/admin-login");
          return;
        }

        const res = await fetch(
          `${API_BASE}/api/admin/devices/${id}/details`,

          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          },
        );

        const raw = await res.text();

        console.log("ADMIN DEVICE DETAILS:", res.status, raw);

        let result;
        try {
          result = JSON.parse(raw);
        } catch {
          throw new Error(
            `Server returned an invalid response (${res.status}).`,
          );
        }

        if (!res.ok) {
          throw new Error(
            result.error ||
              result.message ||
              `Failed to load device details (${res.status})`,
          );
        }

        if (!cancelled) {
          setDetails(result);
        }
      } catch (err) {
        console.error("Admin device details error:", err);
        if (!cancelled) {
          setError(err.message || "Failed to load device details");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchDetails();

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  // =====================================================
  // LOADING
  // =====================================================

  if (loading) {
    return (
      <Page>
        <AdminDevicePageHeader
          title="DEVICE DETAILS"
          backPath="/admin/devices"
        />

        <Message>Loading device details...</Message>
      </Page>
    );
  }

  // =====================================================
  // ERROR
  // =====================================================

  if (error) {
    return (
      <Page>
        <AdminDevicePageHeader
          title="DEVICE DETAILS"
          backPath="/admin/devices"
        />

        <Message error>{error}</Message>
      </Page>
    );
  }

  // =====================================================
  // NO DEVICE
  // =====================================================

  if (!details?.device) {
    return (
      <Page>
        <AdminDevicePageHeader
          title="DEVICE DETAILS"
          backPath="/admin/devices"
        />

        <Message>No device found</Message>
      </Page>
    );
  }

  // =====================================================
  // DATA
  // =====================================================

  const device = details.device;

  const latest = details.latest;

  const payload = latest?.payload || {};

  const location =
    typeof device.location === "string" && device.location.includes(" - ")
      ? device.location.slice(device.location.indexOf(" - ") + 3)
      : device.location;

  // =====================================================
  // DEVICE STATUS
  // =====================================================

  const status3 = Number(payload.ST3 ?? 0);

  const stInterval = Number(payload.STINTERVAL ?? 0);

  const lastUpdated = latest?.created_at ? new Date(latest.created_at) : null;

  const dataTooOld =
    !lastUpdated || Date.now() - lastUpdated.getTime() >= 3 * 60 * 1000;

  const intervalTooLarge = stInterval / 4 >= 1;

  const statusFromST3 = Boolean(status3 & (1 << 2));

  const inverterOn = statusFromST3 && !dataTooOld && !intervalTooLarge;

  const statusText = inverterOn ? "ON" : "OFF";

  const statusColor = inverterOn ? P.green : P.red;

  // =====================================================
  // FORMATTED LAST UPDATED
  // =====================================================

  const formattedDate = lastUpdated
    ? lastUpdated.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "--";

  const formattedTime = lastUpdated
    ? lastUpdated.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
    : "--";

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <PageBackground>
      <div
        style={{
          minHeight: "100vh",
          paddingBottom: "90px",
          fontFamily: "'Inter', sans-serif",
        }}
      >
        {/* =================================================
                    HEADER
                ================================================= */}

        {/* =================================================
                    DEVICE INFO
                ================================================= */}

        <DeviceInfo
          data={payload}
          lastUpdated={lastUpdated}
          devices={[device]}
          selectedDeviceId={device.id}
        />

        {/* =================================================
                    PAGE CONTENT
                ================================================= */}

        <div
          style={{
            padding: "0 20px 20px",
          }}
        >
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

            <DetailRow
              label="DEVICE NO."
              value={device.imei || device.device_id || device.id || "--"}
            />

            <DetailRow
              label="DEVICE TYPE"
              value={device.solution || device.device_type || "--"}
            />

            <DetailRow
              label="RATING"
              value={
                payload.RAT != null
                  ? `${payload.RAT} VA`
                  : device.rating != null
                    ? `${device.rating} VA`
                    : "--"
              }
            />

            <DetailRow label="LOCATION" value={location || "--"} />

            {/* =================================================
                            STATUS
                        ================================================= */}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 20,
                padding: "14px 0",
                borderBottom: "2px solid rgba(255,255,255,0.95)",
              }}
            >
              <span
                style={{
                  fontSize: 10,
                  color: "rgba(255,255,255,0.75)",
                  fontWeight: 600,
                  letterSpacing: 0.8,
                  fontFamily: "'Inter', sans-serif",
                  flexShrink: 0,
                }}
              >
                DEVICE STATUS
              </span>

              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "5px 10px",
                  borderRadius: 20,
                  background: `${statusColor}18`,
                  border: `1px solid ${statusColor}`,
                }}
              >
                <div
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: statusColor,
                    boxShadow: `0 0 7px ${statusColor}`,
                  }}
                />

                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: statusColor,
                    fontFamily: "'DM Sans', sans-serif",
                  }}
                >
                  {statusText}
                </span>
              </div>
            </div>

            {/* =================================================
                            LAST UPDATED
                        ================================================= */}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 20,
                paddingTop: 14,
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  color: "rgba(255,255,255,0.75)",
                  fontWeight: 600,
                  letterSpacing: 0.8,
                  fontFamily: "'Inter', sans-serif",
                  flexShrink: 0,
                }}
              >
                LAST UPDATED
              </div>

              <div
                style={{
                  textAlign: "right",
                  minWidth: 0,
                  marginLeft: "auto",
                }}
              >
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: "#ffffff",
                    fontFamily: "'DM Sans', sans-serif",
                    lineHeight: 1.2,
                    whiteSpace: "nowrap",
                  }}
                >
                  {formattedDate}
                </div>

                <div
                  style={{
                    marginTop: 3,
                    fontSize: 12,
                    fontWeight: 600,
                    color: "rgba(255,255,255,0.65)",
                    fontFamily: "'Inter', sans-serif",
                    lineHeight: 1.2,
                    whiteSpace: "nowrap",
                  }}
                >
                  {formattedTime}
                </div>
              </div>
            </div>
          </div>

          <div style={{ marginTop: 28 }}>
            <DownloadReportCard
              selectedDeviceId={device.imei}
              imei={device.imei}
            />
          </div>
        </div>

        {/* =================================================
                    FOOTER
                ================================================= */}

        {/* <Footer
                    data={payload}
                /> */}
        <AdminDeviceFooter />
      </div>
    </PageBackground>
  );
}

// =====================================================
// DETAIL ROW
// =====================================================

function DetailRow({ label, value }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 20,
        padding: "14px 0",
        borderBottom: "2px solid rgba(255,255,255,0.95)",
      }}
    >
      <span
        style={{
          fontSize: 10,
          color: "rgba(255,255,255,0.75)",
          fontWeight: 600,
          letterSpacing: 0.8,
          fontFamily: "'Inter', sans-serif",
          flexShrink: 0,
        }}
      >
        {label}
      </span>

      <span
        style={{
          fontSize: 14,
          fontWeight: 700,
          color: "#ffffff",
          fontFamily: "'DM Sans', sans-serif",
          textAlign: "right",
          overflowWrap: "anywhere",
        }}
      >
        {value}
      </span>
    </div>
  );
}

// =====================================================
// PAGE
// =====================================================

function Page({ children }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        paddingBottom: "90px",
        background: P.bg,
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {children}
    </div>
  );
}

// =====================================================
// MESSAGE
// =====================================================

function Message({ children, error = false }) {
  return (
    <div
      style={{
        margin: "20px",
        background: P.surface,
        borderRadius: 14,
        padding: 24,
        border: `1px solid ${P.border}`,
        boxShadow: P.shadowCard,
        color: error ? P.red : P.textMuted,
        textAlign: "center",
        boxSizing: "border-box",
      }}
    >
      {children}
    </div>
  );
}
