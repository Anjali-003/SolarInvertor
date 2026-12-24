// // import { useEffect, useState } from "react";
// // import { useNavigate, useParams } from "react-router-dom";

// // import AdminDeviceFooter from "../components/AdminDeviceFooter";
// // import AdminDevicePageHeader from "../components/AdminDevicePageHeader";
// // import DetailsCard from "../components/DetailsCard";
// // import DeviceInfo from "../components/DeviceInfo";
// // import DownloadReportCard from "../components/DownloadReportCard";
// // import PageBackground from "../components/PageBackground";
// // import P from "../theme/colors";

// // // const API_BASE = "http://localhost:3000";
// // const API_BASE = "";
// // // VPSCHANGE
// // // const API_BASE = "http://213.210.21.49:3001";

// // //VPSCHANGE

// // export default function AdminDeviceDetails() {
// //   const navigate = useNavigate();
// //   const { id } = useParams();

// //   const [details, setDetails] = useState(null);
// //   const [loading, setLoading] = useState(true);
// //   const [error, setError] = useState("");

// //   // =====================================================
// //   // FETCH DEVICE DETAILS
// //   // =====================================================

// //   useEffect(() => {
// //     if (!id) {
// //       setError("No device selected.");
// //       setLoading(false);
// //       return;
// //     }

// //     let cancelled = false;

// //     const fetchDetails = async () => {
// //       try {
// //         setLoading(true);
// //         setError("");

// //         const token = localStorage.getItem("adminToken");
// //         if (!token) {
// //           navigate("/admin-login");
// //           return;
// //         }

// //         const res = await fetch(
// //           `${API_BASE}/api/admin/devices/${id}/details`,

// //           {
// //             method: "GET",
// //             headers: {
// //               Authorization: `Bearer ${token}`,
// //               Accept: "application/json",
// //             },
// //           },
// //         );

// //         const raw = await res.text();

// //         console.log("ADMIN DEVICE DETAILS:", res.status, raw);

// //         let result;
// //         try {
// //           result = JSON.parse(raw);
// //         } catch {
// //           throw new Error(
// //             `Server returned an invalid response (${res.status}).`,
// //           );
// //         }

// //         if (!res.ok) {
// //           throw new Error(
// //             result.error ||
// //               result.message ||
// //               `Failed to load device details (${res.status})`,
// //           );
// //         }

// //         if (!cancelled) {
// //           setDetails(result);
// //         }
// //       } catch (err) {
// //         console.error("Admin device details error:", err);
// //         if (!cancelled) {
// //           setError(err.message || "Failed to load device details");
// //         }
// //       } finally {
// //         if (!cancelled) {
// //           setLoading(false);
// //         }
// //       }
// //     };

// //     fetchDetails();

// //     return () => {
// //       cancelled = true;
// //     };
// //   }, [id, navigate]);

// //   // =====================================================
// //   // LOADING
// //   // =====================================================

// //   if (loading) {
// //     return (
// //       <Page>
// //         <AdminDevicePageHeader
// //           title="DEVICE DETAILS"
// //           backPath="/admin/devices"
// //         />

// //         <Message>Loading device details...</Message>
// //       </Page>
// //     );
// //   }

// //   // =====================================================
// //   // ERROR
// //   // =====================================================

// //   if (error) {
// //     return (
// //       <Page>
// //         <AdminDevicePageHeader
// //           title="DEVICE DETAILS"
// //           backPath="/admin/devices"
// //         />

// //         <Message error>{error}</Message>
// //       </Page>
// //     );
// //   }

// //   // =====================================================
// //   // NO DEVICE
// //   // =====================================================

// //   if (!details?.device) {
// //     return (
// //       <Page>
// //         <AdminDevicePageHeader
// //           title="DEVICE DETAILS"
// //           backPath="/admin/devices"
// //         />

// //         <Message>No device found</Message>
// //       </Page>
// //     );
// //   }

// //   // =====================================================
// //   // DATA
// //   // =====================================================

// //   const device = details.device;

// //   const latest = details.latest;

// //   const payload = latest?.payload || {};

// //   // =====================================================
// //   // DEVICE TYPE + RATING
// //   //
// //   // Same text as the user app's DeviceDetails.jsx. VD5 and
// //   // VD7 are both grid-tie inverters. VD5 sends its rating in
// //   // watts (RAT); for VD7 it is stored on the device, in kVA.
// //   // =====================================================

// //   const deviceType = Number(device.device_type);

// //   const isGridTie = deviceType === 5 || deviceType === 7;

// //   const ratingW = Number(payload.RAT);

// //   const ratedCapacity = Number(device.rated_capacity_kw);

// //   let ratingText = "--";

// //   if (deviceType === 5 && ratingW > 0) {
// //     ratingText = `${ratingW / 1000} KW`;
// //   } else if (deviceType === 7 && ratedCapacity > 0) {
// //     ratingText = `${ratedCapacity} KVA`;
// //   }

// //   // =====================================================
// //   // DEVICE STATUS
// //   // =====================================================

// //   const status3 = Number(payload.ST3 ?? 0);

// //   const stInterval = Number(payload.STINTERVAL ?? 0);

// //   const lastUpdated = latest?.created_at ? new Date(latest.created_at) : null;

// //   const dataTooOld =
// //     !lastUpdated || Date.now() - lastUpdated.getTime() >= 3 * 60 * 1000;

// //   const intervalTooLarge = stInterval / 4 >= 1;

// //   const statusFromST3 = Boolean(status3 & (1 << 2));

// //   const inverterOn = statusFromST3 && !dataTooOld && !intervalTooLarge;

// //   // =====================================================
// //   // RENDER
// //   // =====================================================

// //   return (
// //     <PageBackground>
// //       <div
// //         style={{
// //           minHeight: "100vh",
// //           paddingBottom: "90px",
// //           fontFamily: "'Inter', sans-serif",
// //         }}
// //       >
// //         {/* =================================================
// //                     HEADER
// //                 ================================================= */}

// //         {/* =================================================
// //                     DEVICE INFO
// //                 ================================================= */}

// //         <DeviceInfo
// //           data={payload}
// //           lastUpdated={lastUpdated}
// //           devices={[device]}
// //           selectedDeviceId={device.id}
// //         />

// //         {/* =================================================
// //                     PAGE CONTENT
// //                 ================================================= */}

// //         <div
// //           style={{
// //             padding: "0 20px 20px",
// //           }}
// //         >
// //           <DetailsCard
// //             serial={device.serial_number}
// //             deviceType={isGridTie ? "Grid-Tie Inverter" : ""}
// //             rating={ratingText}
// //             site={device.plant_name}
// //             address={device.address}
// //             on={inverterOn}
// //             updatedAt={lastUpdated}
// //           />

// //           <div style={{ marginTop: 28 }}>
// //             <DownloadReportCard
// //               selectedDeviceId={device.imei}
// //               imei={device.imei}
// //             />
// //           </div>
// //         </div>

// //         {/* =================================================
// //                     FOOTER
// //                 ================================================= */}

// //         {/* <Footer
// //                     data={payload}
// //                 /> */}
// //         <AdminDeviceFooter />
// //       </div>
// //     </PageBackground>
// //   );
// // }

// // // =====================================================
// // // PAGE
// // // =====================================================

// // function Page({ children }) {
// //   return (
// //     <div
// //       style={{
// //         minHeight: "100vh",
// //         paddingBottom: "90px",
// //         background: P.bg,
// //         fontFamily: "'Inter', sans-serif",
// //       }}
// //     >
// //       {children}
// //     </div>
// //   );
// // }

// // // =====================================================
// // // MESSAGE
// // // =====================================================

// // function Message({ children, error = false }) {
// //   return (
// //     <div
// //       style={{
// //         margin: "20px",
// //         background: P.surface,
// //         borderRadius: 14,
// //         padding: 24,
// //         border: `1px solid ${P.border}`,
// //         boxShadow: P.shadowCard,
// //         color: error ? P.red : P.textMuted,
// //         textAlign: "center",
// //         boxSizing: "border-box",
// //       }}
// //     >
// //       {children}
// //     </div>
// //   );
// // }











// import { useEffect, useState } from "react";
// import { useNavigate, useParams } from "react-router-dom";

// import AdminDeviceFooter from "../components/AdminDeviceFooter";
// import DetailsCard from "../components/DetailsCard";
// import DeviceInfo from "../components/DeviceInfo";
// import DownloadReportCard from "../components/DownloadReportCard";
// import PageBackground from "../components/PageBackground";
// import P from "../theme/colors";

// const API_BASE = "";

// // =====================================================
// // MAIN PAGE — STABLE BACKGROUND AND FOOTER
// // =====================================================

// export default function AdminDeviceDetails() {
//   const { id } = useParams();

//   return (
//     <PageBackground>
//       <div
//         style={{
//           minHeight: "100vh",
//           paddingBottom: "90px",
//           boxSizing: "border-box",
//           fontFamily: "'Inter', sans-serif",
//         }}
//       >
//         <DeviceDetailsContent key={id} id={id} />

//         {id && <AdminDeviceFooter />}
//       </div>
//     </PageBackground>
//   );
// }

// // =====================================================
// // DEVICE DETAILS CONTENT
// // =====================================================

// function DeviceDetailsContent({ id }) {
//   const navigate = useNavigate();

//   const [details, setDetails] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState("");

//   // =====================================================
//   // FETCH DEVICE DETAILS
//   // =====================================================

//   useEffect(() => {
//     if (!id) {
//       setError("No device selected.");
//       setLoading(false);
//       return;
//     }

//     const controller = new AbortController();

//     const fetchDetails = async () => {
//       try {
//         setDetails(null);
//         setLoading(true);
//         setError("");

//         const token = localStorage.getItem("adminToken");

//         if (!token) {
//           navigate("/admin-login");
//           return;
//         }

//         const res = await fetch(
//           `${API_BASE}/api/admin/devices/${id}/details`,
//           {
//             method: "GET",
//             headers: {
//               Authorization: `Bearer ${token}`,
//               Accept: "application/json",
//             },
//             signal: controller.signal,
//           },
//         );

//         const raw = await res.text();

//         let result;

//         try {
//           result = JSON.parse(raw);
//         } catch {
//           throw new Error(
//             `Server returned an invalid response (${res.status}).`,
//           );
//         }

//         if (!res.ok) {
//           throw new Error(
//             result?.error ||
//               result?.message ||
//               `Failed to load device details (${res.status})`,
//           );
//         }

//         if (!controller.signal.aborted) {
//           setDetails(result);
//         }
//       } catch (err) {
//         if (controller.signal.aborted) {
//           return;
//         }

//         console.error("Admin device details error:", err);

//         setError(
//           err.message || "Failed to load device details",
//         );
//       } finally {
//         if (!controller.signal.aborted) {
//           setLoading(false);
//         }
//       }
//     };

//     fetchDetails();

//     return () => {
//       controller.abort();
//     };
//   }, [id, navigate]);

//   // =====================================================
//   // LOADING
//   // =====================================================

//   if (loading) {
//     return <Message>Loading device details...</Message>;
//   }

//   // =====================================================
//   // ERROR
//   // =====================================================

//   if (error) {
//     return <Message error>{error}</Message>;
//   }

//   // =====================================================
//   // NO DEVICE
//   // =====================================================

//   if (!details?.device) {
//     return <Message>No device found</Message>;
//   }

//   // =====================================================
//   // DATA
//   // =====================================================

//   const device = details.device;

//   const latest = details.latest;

//   const payload = latest?.payload || {};

//   // =====================================================
//   // DEVICE TYPE + RATING
//   // =====================================================

//   const deviceType = Number(device.device_type);

//   const isGridTie = deviceType === 5 || deviceType === 7;

//   const ratingW = Number(payload.RAT);

//   const ratedCapacity = Number(device.rated_capacity_kw);

//   let ratingText = "--";

//   if (deviceType === 5 && ratingW > 0) {
//     ratingText = `${ratingW / 1000} KW`;
//   } else if (deviceType === 7 && ratedCapacity > 0) {
//     ratingText = `${ratedCapacity} KVA`;
//   }

//   // =====================================================
//   // DEVICE STATUS
//   // =====================================================

//   const status3 = Number(payload.ST3 ?? 0);

//   const stInterval = Number(payload.STINTERVAL ?? 0);

//   const lastUpdated = latest?.created_at
//     ? new Date(latest.created_at)
//     : null;

//   const dataTooOld =
//     !lastUpdated ||
//     Date.now() - lastUpdated.getTime() >= 3 * 60 * 1000;

//   const intervalTooLarge = stInterval / 4 >= 1;

//   const statusFromST3 = Boolean(status3 & (1 << 2));

//   const inverterOn =
//     statusFromST3 && !dataTooOld && !intervalTooLarge;

//   // =====================================================
//   // RENDER DEVICE CONTENT
//   // =====================================================

//   return (
//     <>
//       <DeviceInfo
//         data={payload}
//         lastUpdated={lastUpdated}
//         devices={[device]}
//         selectedDeviceId={device.id}
//       />

//       <div
//         style={{
//           padding: "0 20px 20px",
//         }}
//       >
//         <DetailsCard
//           serial={device.serial_number}
//           deviceType={isGridTie ? "Grid-Tie Inverter" : ""}
//           rating={ratingText}
//           site={device.plant_name}
//           address={device.address}
//           on={inverterOn}
//           updatedAt={lastUpdated}
//         />

//         <div style={{ marginTop: 28 }}>
//           <DownloadReportCard
//             selectedDeviceId={device.imei}
//             imei={device.imei}
//           />
//         </div>
//       </div>
//     </>
//   );
// }

// // =====================================================
// // MESSAGE
// // =====================================================

// function Message({ children, error = false }) {
//   return (
//     <div
//       style={{
//         margin: "20px",
//         background: P.surface,
//         borderRadius: 14,
//         padding: 24,
//         border: `1px solid ${P.border}`,
//         boxShadow: P.shadowCard,
//         color: error ? P.red : P.textMuted,
//         textAlign: "center",
//         boxSizing: "border-box",
//       }}
//     >
//       {children}
//     </div>
//   );
// }








// =====================================================
// ADMIN DEVICE DETAILS + REPORTS
//
// Uses AdminDeviceContext, same as AdminDeviceFault.
// Device information remains visible during refresh.
// =====================================================

import { useNavigate, useParams } from "react-router-dom";
import { useAdminDevice } from "../context/AdminDeviceContext";

import AdminDeviceFooter from "../components/AdminDeviceFooter";
import DetailsCard from "../components/DetailsCard";
import DeviceInfo from "../components/DeviceInfo";
import DownloadReportCard from "../components/DownloadReportCard";
import PageBackground from "../components/PageBackground";
import P from "../theme/colors";

export default function AdminDeviceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  // =====================================================
  // SHARED ADMIN DEVICE CONTEXT
  // =====================================================

  const {
    data,
    lastUpdated,
    selectedDevice,
  } = useAdminDevice();

  // Prevent showing another device's information if
  // the URL does not match the selected device.

  const device =
    selectedDevice &&
    String(selectedDevice.id) === String(id)
      ? selectedDevice
      : null;

  const payload = device ? data || {} : {};

  // =====================================================
  // DEVICE TYPE + RATING
  // =====================================================

  const deviceType = Number(
    device?.device_type ?? payload.deviceType
  );

  const isGridTie =
    deviceType === 5 || deviceType === 7;

  const ratingW = Number(payload.RAT);

  const ratedCapacity = Number(
    device?.rated_capacity_kw
  );

  let ratingText = "--";

  if (deviceType === 5 && ratingW > 0) {
    ratingText = `${ratingW / 1000} KW`;
  } else if (deviceType === 7 && ratedCapacity > 0) {
    ratingText = `${ratedCapacity} KVA`;
  }

  // =====================================================
  // DEVICE STATUS
  // =====================================================

  const status3 = Number(payload.ST3 ?? 0);

  const stInterval = Number(
    payload.STINTERVAL ?? 0
  );

  const updatedDate =
    device && lastUpdated
      ? new Date(lastUpdated)
      : null;

  const dataTooOld =
    !updatedDate ||
    Number.isNaN(updatedDate.getTime()) ||
    Date.now() - updatedDate.getTime() >=
      3 * 60 * 1000;

  const intervalTooLarge = stInterval / 4 >= 1;

  const statusFromST3 = Boolean(
    status3 & (1 << 2)
  );

  const inverterOn =
    statusFromST3 &&
    !dataTooOld &&
    !intervalTooLarge;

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
        <div
          style={{
            width: "100%",
            maxWidth: 520,
            margin: "0 auto",
            boxSizing: "border-box",
            paddingTop: 4,
          }}
        >
          {/* DEVICE INFO */}

          <DeviceInfo
            data={device ? data : null}
            lastUpdated={device ? lastUpdated : null}
            devices={device ? [device] : []}
            selectedDeviceId={device?.id}
            stickyTop={0}
          />

          {/* PAGE CONTENT */}

          <div
            style={{
              padding: "0 20px 20px",
            }}
          >
            {device ? (
              <>
                <DetailsCard
                  serial={device.serial_number}
                  deviceType={
                    isGridTie ? "Grid-Tie Inverter" : ""
                  }
                  rating={ratingText}
                  site={device.plant_name}
                  address={device.address}
                  on={inverterOn}
                  updatedAt={updatedDate}
                />

                {/* DOWNLOAD REPORTS */}

                <div style={{ marginTop: 28 }}>
                  <DownloadReportCard
                    selectedDeviceId={device.imei}
                    imei={device.imei}
                  />
                </div>
              </>
            ) : (
              <div
                style={{
                  background: P.surface,
                  borderRadius: 14,
                  padding: 24,
                  color: P.textMuted,
                  textAlign: "center",
                }}
              >
                <p>Please select a device.</p>

                <button
                  onClick={() => navigate("/admin/devices")}
                >
                  View Devices
                </button>
              </div>
            )}
          </div>
        </div>

        {/* FOOTER */}

        <AdminDeviceFooter />
      </div>
    </PageBackground>
  );
}