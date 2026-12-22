// import React, {
//     useEffect,
//     useState
// } from "react";

// import "./AdminSendCommand.css";

// const MAX_DEVICES = 100;

// function AdminSendCommand() {

//     const [search, setSearch] = useState("");
//     const [devices, setDevices] = useState([]);
//     const [selected, setSelected] = useState([]);

//     const [searching, setSearching] = useState(false);
//     const [sending, setSending] = useState(false);

//     const [error, setError] = useState("");
//     const [results, setResults] = useState(null);

//     const token = localStorage.getItem("adminToken");

//     // =====================================================
//     // SEARCH DEVICES
//     // =====================================================

//     useEffect(() => {

//         const controller = new AbortController();

//         if (!search.trim()) {
//             setDevices([]);
//             setError("");
//             return;
//         }

//         if (!/^\d{1,15}$/.test(search)) {
//             setDevices([]);
//             setError("IMEI search must contain only digits");
//             return;
//         }

//         const timer = setTimeout(async () => {

//             setSearching(true);
//             setError("");

//             try {

//                 const response = await fetch(
//                     `/api/admin/commands/devices?search=${encodeURIComponent(search)}`,
//                     {
//                         headers: {
//                             Authorization: `Bearer ${token}`
//                         },
//                         signal: controller.signal
//                     }
//                 );

//                 const data = await response.json();

//                 if (!response.ok) {
//                     throw new Error(
//                         data.error || "Search failed"
//                     );
//                 }

//                 setDevices(data.devices || []);

//             } catch (err) {

//                 if (err.name !== "AbortError") {
//                     setError(err.message);
//                     setDevices([]);
//                 }

//             } finally {

//                 if (!controller.signal.aborted) {
//                     setSearching(false);
//                 }
//             }

//         }, 300);

//         return () => {
//             clearTimeout(timer);
//             controller.abort();
//         };

//     }, [search, token]);


//     // =====================================================
//     // SELECT DEVICE
//     // =====================================================

//     const addDevice = (device) => {

//         if (
//             selected.some(
//                 item => item.imei === device.imei
//             )
//         ) {
//             return;
//         }

//         if (selected.length >= MAX_DEVICES) {
//             setError(
//                 `Maximum ${MAX_DEVICES} devices allowed`
//             );
//             return;
//         }

//         setSelected(prev => [
//             ...prev,
//             device
//         ]);

//         setResults(null);
//         setError("");
//     };


//     // =====================================================
//     // REMOVE DEVICE
//     // =====================================================

//     const removeDevice = (imei) => {

//         setSelected(prev =>
//             prev.filter(
//                 item => item.imei !== imei
//             )
//         );

//         setResults(null);
//     };


//     // =====================================================
//     // SEND COMMAND
//     // =====================================================

//     const sendCommand = async () => {

//         if (selected.length === 0) {
//             setError("Select at least one device");
//             return;
//         }

//         const confirmed = window.confirm(
//             `Send the command "Test" to ${selected.length} selected device(s)?`
//         );

//         if (!confirmed) {
//             return;
//         }

//         setSending(true);
//         setError("");
//         setResults(null);

//         try {

//             const response = await fetch(
//                 "/api/admin/commands/send",
//                 {
//                     method: "POST",
//                     headers: {
//                         "Content-Type": "application/json",
//                         Authorization: `Bearer ${token}`
//                     },
//                     body: JSON.stringify({
//                         imeis: selected.map(
//                             device => device.imei
//                         )
//                     })
//                 }
//             );

//             const data = await response.json();

//             if (!response.ok) {
//                 throw new Error(
//                     data.error || "Command failed"
//                 );
//             }

//             setResults(data);

//         } catch (err) {

//             setError(err.message);

//         } finally {

//             setSending(false);
//         }
//     };


//     // =====================================================
//     // UI
//     // =====================================================

//     return (
//         <div className="admin-command-page">

//             <div className="admin-command-header">
//                 <h2>Send MQTT Command</h2>

//                 <p>
//                     Search devices, select IMEIs and
//                     send a command.
//                 </p>
//             </div>

//             <div className="admin-command-card">

//                 <h3>Search Devices</h3>

//                 <input
//                     className="admin-command-search"
//                     type="text"
//                     inputMode="numeric"
//                     placeholder="Search IMEI..."
//                     value={search}
//                     maxLength={15}
//                     onChange={(e) =>
//                         setSearch(e.target.value)
//                     }
//                 />

//                 {searching && (
//                     <p className="admin-command-muted">
//                         Searching...
//                     </p>
//                 )}

//                 {search && !searching && (
//                     <div className="admin-command-results">

//                         {devices.length === 0 ? (
//                             <p className="admin-command-muted">
//                                 No matching devices found
//                             </p>
//                         ) : (

//                             devices.map(device => {

//                                 const alreadySelected =
//                                     selected.some(
//                                         item =>
//                                             item.imei === device.imei
//                                     );

//                                 return (
//                                     <div
//                                         className="admin-command-device"
//                                         key={device.imei}
//                                     >

//                                         <div>
//                                             <strong>
//                                                 {device.imei}
//                                             </strong>

//                                             <small>
//                                                 {device.solution}
//                                             </small>
//                                         </div>

//                                         <button
//                                             type="button"
//                                             disabled={
//                                                 alreadySelected ||
//                                                 sending
//                                             }
//                                             onClick={() =>
//                                                 addDevice(device)
//                                             }
//                                         >
//                                             {alreadySelected
//                                                 ? "Added"
//                                                 : "Add"}
//                                         </button>

//                                     </div>
//                                 );
//                             })
//                         )}

//                     </div>
//                 )}

//             </div>

//             <div className="admin-command-card">

//                 <div className="admin-command-section-header">
//                     <h3>
//                         Selected Devices ({selected.length})
//                     </h3>

//                     {selected.length > 0 && (
//                         <button
//                             className="admin-command-clear"
//                             type="button"
//                             disabled={sending}
//                             onClick={() => {
//                                 setSelected([]);
//                                 setResults(null);
//                             }}
//                         >
//                             Clear All
//                         </button>
//                     )}
//                 </div>

//                 {selected.length === 0 ? (

//                     <p className="admin-command-muted">
//                         No devices selected yet.
//                     </p>

//                 ) : (

//                     <div className="admin-command-selected">

//                         {selected.map(device => (

//                             <div
//                                 className="admin-command-chip"
//                                 key={device.imei}
//                             >

//                                 <span>{device.imei}</span>

//                                 <button
//                                     type="button"
//                                     disabled={sending}
//                                     onClick={() =>
//                                         removeDevice(device.imei)
//                                     }
//                                 >
//                                     ×
//                                 </button>

//                             </div>

//                         ))}

//                     </div>
//                 )}

//             </div>

//             <div className="admin-command-card">

//                 <h3>Command</h3>

//                 <div className="admin-command-preview">
//                     Test
//                 </div>

//                 <p className="admin-command-muted">
//                     Plain-text MQTT payload
//                 </p>

//                 <button
//                     className="admin-command-send"
//                     type="button"
//                     disabled={
//                         sending ||
//                         selected.length === 0
//                     }
//                     onClick={sendCommand}
//                 >
//                     {sending
//                         ? "Publishing..."
//                         : `Send Command to ${selected.length} Device(s)`}
//                 </button>

//             </div>

//             {error && (
//                 <div className="admin-command-error">
//                     {error}
//                 </div>
//             )}

//             {results && (

//                 <div className="admin-command-card">

//                     <h3>Publishing Results</h3>

//                     <div className="admin-command-summary">
//                         <span>
//                             Published: {results.published}
//                         </span>

//                         <span>
//                             Failed: {results.failed}
//                         </span>
//                     </div>

//                     <div className="admin-command-result-list">

//                         {results.results.map(result => (

//                             <div
//                                 className="admin-command-result"
//                                 key={result.imei}
//                             >

//                                 <div>
//                                     <strong>
//                                         {result.imei}
//                                     </strong>

//                                     {result.error && (
//                                         <small>
//                                             {result.error}
//                                         </small>
//                                     )}
//                                 </div>

//                                 <span
//                                     className={
//                                         result.status === "published"
//                                             ? "admin-command-success"
//                                             : "admin-command-failed"
//                                     }
//                                 >
//                                     {result.status}
//                                 </span>

//                             </div>

//                         ))}

//                     </div>

//                 </div>
//             )}

//         </div>
//     );
// }

// export default AdminSendCommand;







// import React, { useEffect, useState } from "react";
// import { useNavigate } from "react-router-dom";
// import P from "../theme/colors";
// import ErrorMessage from "../components/ErrorMessage";

// const MAX_DEVICES = 100;

// export default function AdminSendCommand() {
//     const navigate = useNavigate();

//     const [search, setSearch] = useState("");
//     const [devices, setDevices] = useState([]);
//     const [selected, setSelected] = useState([]);

//     const [searching, setSearching] = useState(false);
//     const [sending, setSending] = useState(false);
//     const [error, setError] = useState("");
//     const [results, setResults] = useState(null);
//     const [showConfirm, setShowConfirm] = useState(false);

//     const token = localStorage.getItem("adminToken");

//     // =====================================================
//     // SHARED STYLES
//     // =====================================================

//     const cardStyle = {
//         width: "100%",
//         maxWidth: 420,
//         boxSizing: "border-box",
//         background: P.surface,
//         borderRadius: 24,
//         padding: "24px 22px",
//         marginBottom: 18,
//         boxShadow: `${P.shadowCardLg}, ${P.shadowCard}`,
//         border: `1px solid ${P.border}`,
//     };

//     const headingStyle = {
//         margin: 0,
//         fontSize: 20,
//         fontWeight: 800,
//         color: P.textPrimary,
//         fontFamily: "'DM Sans', sans-serif",
//     };

//     const mutedStyle = {
//         fontSize: 12,
//         color: P.textMuted,
//         lineHeight: 1.5,
//     };

//     // =====================================================
//     // SEARCH REGISTERED DEVICES
//     // =====================================================

//     useEffect(() => {
//         const controller = new AbortController();

//         if (!search || !/^\d{1,15}$/.test(search)) {
//             setDevices([]);
//             setSearching(false);
//             return () => controller.abort();
//         }

//         setSearching(true);

//         const timer = setTimeout(async () => {
//             try {
//                 const response = await fetch(
//                     `/api/admin/commands/devices?search=${encodeURIComponent(search)}`,
//                     {
//                         headers: {
//                             Authorization: `Bearer ${token}`,
//                         },
//                         signal: controller.signal,
//                     }
//                 );

//                 const data = await response.json();

//                 if (!response.ok) {
//                     throw new Error(
//                         data.error || "Failed to search devices"
//                     );
//                 }

//                 if (!controller.signal.aborted) {
//                     setDevices(data.devices || []);
//                 }
//             } catch (err) {
//                 if (err.name !== "AbortError") {
//                     setError(err.message);
//                     setDevices([]);
//                 }
//             } finally {
//                 if (!controller.signal.aborted) {
//                     setSearching(false);
//                 }
//             }
//         }, 300);

//         return () => {
//             clearTimeout(timer);
//             controller.abort();
//         };
//     }, [search, token]);

//     // =====================================================
//     // ADD DEVICE
//     // =====================================================

//     const addDevice = (device) => {
//         if (sending) return;

//         if (selected.some(d => d.imei === device.imei)) {
//             return;
//         }

//         if (selected.length >= MAX_DEVICES) {
//             setError(`Maximum ${MAX_DEVICES} devices allowed`);
//             return;
//         }

//         setSelected(prev => [...prev, device]);
//         setError("");
//         setResults(null);
//     };

//     // =====================================================
//     // REMOVE DEVICE
//     // =====================================================

//     const removeDevice = (imei) => {
//         if (sending) return;

//         setSelected(prev =>
//             prev.filter(d => d.imei !== imei)
//         );

//         setResults(null);
//     };

//     // =====================================================
//     // SEND PLAIN TEXT COMMAND
//     // =====================================================

//     const sendCommand = async () => {
//         if (sending || selected.length === 0) return;

//         setShowConfirm(false);
//         setSending(true);
//         setError("");
//         setResults(null);

//         try {
//             const response = await fetch(
//                 "/api/admin/commands/send",
//                 {
//                     method: "POST",
//                     headers: {
//                         "Content-Type": "application/json",
//                         Authorization: `Bearer ${token}`,
//                     },
//                     body: JSON.stringify({
//                         imeis: selected.map(d => d.imei),
//                     }),
//                 }
//             );

//             const data = await response.json();

//             if (!response.ok) {
//                 throw new Error(
//                     data.error || "Command publishing failed"
//                 );
//             }

//             setResults(data);
//         } catch (err) {
//             setError(err.message);
//         } finally {
//             setSending(false);
//         }
//     };

//     // =====================================================
//     // UI
//     // =====================================================

//     return (
//         <div
//             style={{
//                 minHeight: "100vh",
//                 background: P.bgGradient,
//                 fontFamily: "'Inter', sans-serif",
//                 display: "flex",
//                 flexDirection: "column",
//                 alignItems: "center",
//                 justifyContent: "flex-start",
//                 padding: "24px 20px 110px",
//                 boxSizing: "border-box",
//             }}
//         >

//             {/* ==========================================
//                 HEADER CARD
//             ========================================== */}

//             <div
//                 style={{
//                     ...cardStyle,
//                     padding: "18px 22px",
//                     display: "flex",
//                     alignItems: "center",
//                     gap: 18,
//                 }}
//             >
//                 <div
//                     style={{
//                         width: 76,
//                         height: 76,
//                         flexShrink: 0,
//                         display: "flex",
//                         alignItems: "center",
//                         justifyContent: "center",
//                         borderRadius: 14,
//                     }}
//                 >
//                     <img
//                         src="/src/assets/logo.png"
//                         alt="Company Logo"
//                         style={{
//                             width: 116,
//                             height: 116,
//                             objectFit: "contain",
//                         }}
//                     />
//                 </div>

//                 <div style={{ flex: 1, minWidth: 0 }}>
//                     <h1
//                         style={{
//                             margin: 0,
//                             fontSize: 26,
//                             fontWeight: 800,
//                             color: P.textPrimary,
//                             fontFamily: "'DM Sans', sans-serif",
//                             lineHeight: 1.15,
//                         }}
//                     >
//                         Send Command
//                     </h1>

//                     <p
//                         style={{
//                             margin: "5px 0 0",
//                             fontSize: 13,
//                             color: P.amber,
//                             lineHeight: 1.3,
//                         }}
//                     >
//                         Control your inverter devices
//                     </p>
//                 </div>
//             </div>

//             {/* ==========================================
//                 SEARCH DEVICES CARD
//             ========================================== */}

//             <div style={cardStyle}>
//                 <h2 style={headingStyle}>
//                     Search Devices
//                 </h2>

//                 <p style={{ ...mutedStyle, margin: "5px 0 20px" }}>
//                     Find registered devices by IMEI number
//                 </p>

//                 <ErrorMessage message={error} />

//                 <input
//                     type="text"
//                     inputMode="numeric"
//                     maxLength={15}
//                     placeholder="Search IMEI Number"
//                     value={search}
//                     onChange={e => {
//                         setSearch(e.target.value);
//                         setResults(null);
//                     }}
//                     style={{
//                         width: "100%",
//                         padding: "15px 20px",
//                         borderRadius: 10,
//                         border: "none",
//                         background: P.surfaceForm,
//                         fontSize: 14,
//                         color: P.textPrimary,
//                         outline: "none",
//                         boxSizing: "border-box",
//                         fontFamily: "'Inter', sans-serif",
//                     }}
//                 />

//                 {searching && (
//                     <p style={mutedStyle}>
//                         Searching devices...
//                     </p>
//                 )}

//                 {!searching && search && (
//                     <div
//                         style={{
//                             marginTop: 16,
//                             maxHeight: 300,
//                             overflowY: "auto",
//                         }}
//                     >
//                         {!/^\d{1,15}$/.test(search) ? (
//                             <p style={mutedStyle}>
//                                 Enter digits only, up to 15 digits.
//                             </p>
//                         ) : devices.length === 0 ? (
//                             <p style={mutedStyle}>
//                                 No matching devices found.
//                             </p>
//                         ) : (
//                             devices.map(device => {
//                                 const isSelected = selected.some(
//                                     d => d.imei === device.imei
//                                 );

//                                 return (
//                                     <div
//                                         key={device.imei}
//                                         style={{
//                                             display: "flex",
//                                             alignItems: "center",
//                                             justifyContent: "space-between",
//                                             gap: 10,
//                                             padding: "12px 0",
//                                             borderBottom:
//                                                 `1px solid ${P.border}`,
//                                         }}
//                                     >
//                                         <div
//                                             style={{
//                                                 minWidth: 0,
//                                                 flex: 1,
//                                             }}
//                                         >
//                                             <div
//                                                 style={{
//                                                     fontSize: 14,
//                                                     fontWeight: 700,
//                                                     color: P.textPrimary,
//                                                     overflowWrap: "anywhere",
//                                                 }}
//                                             >
//                                                 {device.imei}
//                                             </div>

//                                             <div
//                                                 style={{
//                                                     ...mutedStyle,
//                                                     marginTop: 4,
//                                                 }}
//                                             >
//                                                 {device.solution || "Inverter"}
//                                             </div>
//                                         </div>

//                                         <button
//                                             type="button"
//                                             disabled={
//                                                 isSelected ||
//                                                 sending ||
//                                                 selected.length >= MAX_DEVICES
//                                             }
//                                             onClick={() => addDevice(device)}
//                                             style={{
//                                                 border: "none",
//                                                 borderRadius: 20,
//                                                 padding: "9px 14px",
//                                                 background: isSelected
//                                                     ? P.surfaceForm
//                                                     : P.btnPrimary,
//                                                 color: isSelected
//                                                     ? P.textMuted
//                                                     : P.surface,
//                                                 fontSize: 12,
//                                                 fontWeight: 700,
//                                                 cursor: isSelected
//                                                     ? "default"
//                                                     : "pointer",
//                                                 flexShrink: 0,
//                                             }}
//                                         >
//                                             {isSelected ? "✓ Added" : "+ Add"}
//                                         </button>
//                                     </div>
//                                 );
//                             })
//                         )}
//                     </div>
//                 )}
//             </div>

//             {/* ==========================================
//                 SELECTED DEVICES CARD
//             ========================================== */}

//             <div style={cardStyle}>
//                 <div
//                     style={{
//                         display: "flex",
//                         justifyContent: "space-between",
//                         alignItems: "center",
//                         gap: 10,
//                     }}
//                 >
//                     <h2 style={headingStyle}>
//                         Selected Devices
//                     </h2>

//                     {selected.length > 0 && (
//                         <button
//                             type="button"
//                             disabled={sending}
//                             onClick={() => {
//                                 setSelected([]);
//                                 setResults(null);
//                             }}
//                             style={{
//                                 background: "transparent",
//                                 border: "none",
//                                 color: P.amber,
//                                 fontSize: 12,
//                                 fontWeight: 700,
//                                 cursor: "pointer",
//                             }}
//                         >
//                             Clear All
//                         </button>
//                     )}
//                 </div>

//                 <p style={{ ...mutedStyle, margin: "6px 0 20px" }}>
//                     {selected.length} of {MAX_DEVICES} devices selected
//                 </p>

//                 {selected.length === 0 ? (
//                     <div
//                         style={{
//                             background: P.surfaceForm,
//                             borderRadius: 12,
//                             padding: "28px 15px",
//                             textAlign: "center",
//                         }}
//                     >
//                         <div
//                             style={{
//                                 fontSize: 28,
//                                 color: P.textMuted,
//                                 marginBottom: 10,
//                             }}
//                         >
//                             ▣
//                         </div>

//                         <p
//                             style={{
//                                 ...mutedStyle,
//                                 margin: 0,
//                             }}
//                         >
//                             No devices selected yet.
//                             Search above to add devices.
//                         </p>
//                     </div>
//                 ) : (
//                     <div
//                         style={{
//                             display: "flex",
//                             flexWrap: "wrap",
//                             gap: 9,
//                         }}
//                     >
//                         {selected.map(device => (
//                             <div
//                                 key={device.imei}
//                                 style={{
//                                     display: "flex",
//                                     alignItems: "center",
//                                     gap: 8,
//                                     background: P.surfaceForm,
//                                     borderRadius: 20,
//                                     padding: "9px 12px",
//                                     color: P.textPrimary,
//                                     fontSize: 12,
//                                     fontWeight: 600,
//                                 }}
//                             >
//                                 <span>{device.imei}</span>

//                                 <button
//                                     type="button"
//                                     disabled={sending}
//                                     onClick={() =>
//                                         removeDevice(device.imei)
//                                     }
//                                     aria-label={`Remove ${device.imei}`}
//                                     style={{
//                                         background: "transparent",
//                                         border: "none",
//                                         color: P.textSecond,
//                                         fontSize: 19,
//                                         cursor: "pointer",
//                                         lineHeight: 1,
//                                     }}
//                                 >
//                                     ×
//                                 </button>
//                             </div>
//                         ))}
//                     </div>
//                 )}
//             </div>

//             {/* ==========================================
//                 COMMAND CARD
//             ========================================== */}

//             <div style={cardStyle}>
//                 <h2 style={headingStyle}>
//                     Command Details
//                 </h2>

//                 <p style={{ ...mutedStyle, margin: "5px 0 20px" }}>
//                     Review the command before publishing
//                 </p>

//                 <div
//                     style={{
//                         background: P.surfaceForm,
//                         borderRadius: 10,
//                         padding: "16px 20px",
//                         marginBottom: 18,
//                     }}
//                 >
//                     <div
//                         style={{
//                             fontSize: 11,
//                             color: P.textMuted,
//                             fontWeight: 700,
//                             marginBottom: 8,
//                         }}
//                     >
//                         PLAIN TEXT COMMAND
//                     </div>

//                     <div
//                         style={{
//                             fontSize: 20,
//                             fontWeight: 800,
//                             color: P.textPrimary,
//                             fontFamily: "'DM Sans', sans-serif",
//                         }}
//                     >
//                         Test
//                     </div>
//                 </div>

//                 <p
//                     style={{
//                         ...mutedStyle,
//                         margin: "0 0 20px",
//                     }}
//                 >
//                     The command will be published separately
//                     to each selected device.
//                 </p>

//                 <button
//                     type="button"
//                     disabled={sending || selected.length === 0}
//                     onClick={() => setShowConfirm(true)}
//                     style={{
//                         width: "100%",
//                         padding: "15px 16px",
//                         border: "none",
//                         borderRadius: 50,
//                         fontWeight: 700,
//                         fontSize: 16,
//                         color: P.surface,
//                         opacity:
//                             sending || selected.length === 0
//                                 ? 0.6
//                                 : 1,
//                         background: P.btnPrimary,
//                         boxShadow: P.shadowBtn,
//                         fontFamily: "'DM Sans', sans-serif",
//                         cursor:
//                             sending || selected.length === 0
//                                 ? "not-allowed"
//                                 : "pointer",
//                     }}
//                 >
//                     {sending
//                         ? "Publishing..."
//                         : `Send Command (${selected.length})`}
//                 </button>
//             </div>

//             {/* ==========================================
//                 RESULTS CARD
//             ========================================== */}

//             {results && (
//                 <div style={cardStyle}>
//                     <h2 style={headingStyle}>
//                         Command Results
//                     </h2>

//                     <p style={{ ...mutedStyle, margin: "5px 0 20px" }}>
//                         MQTT broker publishing report
//                     </p>

//                     <div
//                         style={{
//                             display: "flex",
//                             gap: 12,
//                             marginBottom: 18,
//                         }}
//                     >
//                         <div
//                             style={{
//                                 flex: 1,
//                                 background: P.surfaceForm,
//                                 borderRadius: 12,
//                                 padding: 15,
//                             }}
//                         >
//                             <div
//                                 style={{
//                                     fontSize: 25,
//                                     fontWeight: 800,
//                                     color: "#17875B",
//                                 }}
//                             >
//                                 {results.published}
//                             </div>

//                             <div style={mutedStyle}>
//                                 Published
//                             </div>
//                         </div>

//                         <div
//                             style={{
//                                 flex: 1,
//                                 background: P.surfaceForm,
//                                 borderRadius: 12,
//                                 padding: 15,
//                             }}
//                         >
//                             <div
//                                 style={{
//                                     fontSize: 25,
//                                     fontWeight: 800,
//                                     color: "#C74747",
//                                 }}
//                             >
//                                 {results.failed}
//                             </div>

//                             <div style={mutedStyle}>
//                                 Failed
//                             </div>
//                         </div>
//                     </div>

//                     {(results.results || []).map(result => (
//                         <div
//                             key={result.imei}
//                             style={{
//                                 display: "flex",
//                                 justifyContent: "space-between",
//                                 alignItems: "center",
//                                 gap: 10,
//                                 padding: "12px 0",
//                                 borderBottom:
//                                     `1px solid ${P.border}`,
//                             }}
//                         >
//                             <div style={{ minWidth: 0 }}>
//                                 <div
//                                     style={{
//                                         color: P.textPrimary,
//                                         fontSize: 13,
//                                         fontWeight: 700,
//                                         overflowWrap: "anywhere",
//                                     }}
//                                 >
//                                     {result.imei}
//                                 </div>

//                                 {result.error && (
//                                     <div
//                                         style={{
//                                             ...mutedStyle,
//                                             marginTop: 5,
//                                         }}
//                                     >
//                                         {result.error}
//                                     </div>
//                                 )}
//                             </div>

//                             <span
//                                 style={{
//                                     color:
//                                         result.status === "published"
//                                             ? "#17875B"
//                                             : "#C74747",
//                                     fontWeight: 700,
//                                     fontSize: 12,
//                                 }}
//                             >
//                                 {result.status === "published"
//                                     ? "✓ Published"
//                                     : "✕ Failed"}
//                             </span>
//                         </div>
//                     ))}

//                     <p style={{ ...mutedStyle, marginTop: 15 }}>
//                         Published means the MQTT broker acknowledged
//                         the message. Device execution is not confirmed.
//                     </p>
//                 </div>
//             )}

//             {/* ==========================================
//                 CONFIRMATION MODAL
//             ========================================== */}

//             {showConfirm && (
//                 <div
//                     style={{
//                         position: "fixed",
//                         inset: 0,
//                         background: "rgba(0,0,0,0.55)",
//                         display: "flex",
//                         alignItems: "center",
//                         justifyContent: "center",
//                         padding: 20,
//                         zIndex: 2000,
//                     }}
//                     onClick={() => setShowConfirm(false)}
//                 >
//                     <div
//                         role="dialog"
//                         aria-modal="true"
//                         aria-labelledby="command-confirm-title"
//                         onClick={e => e.stopPropagation()}
//                         style={{
//                             width: "100%",
//                             maxWidth: 380,
//                             padding: "28px 24px",
//                             borderRadius: 24,
//                             background: P.surface,
//                             boxShadow: P.shadowCardLg,
//                             boxSizing: "border-box",
//                             textAlign: "center",
//                         }}
//                     >
//                         <h2
//                             id="command-confirm-title"
//                             style={{
//                                 ...headingStyle,
//                                 marginBottom: 12,
//                             }}
//                         >
//                             Confirm Command
//                         </h2>

//                         <p
//                             style={{
//                                 color: P.textSecond,
//                                 fontSize: 14,
//                                 lineHeight: 1.7,
//                                 marginBottom: 24,
//                             }}
//                         >
//                             Send the plain-text command{" "}
//                             <strong>Test</strong> to{" "}
//                             <strong>{selected.length}</strong>{" "}
//                             selected device(s)?
//                         </p>

//                         <div
//                             style={{
//                                 display: "flex",
//                                 gap: 12,
//                             }}
//                         >
//                             <button
//                                 type="button"
//                                 onClick={() => setShowConfirm(false)}
//                                 style={{
//                                     flex: 1,
//                                     padding: 13,
//                                     borderRadius: 50,
//                                     border: `1px solid ${P.border}`,
//                                     background: P.surfaceForm,
//                                     color: P.textPrimary,
//                                     fontWeight: 700,
//                                     cursor: "pointer",
//                                 }}
//                             >
//                                 Cancel
//                             </button>

//                             <button
//                                 type="button"
//                                 onClick={sendCommand}
//                                 style={{
//                                     flex: 1,
//                                     padding: 13,
//                                     borderRadius: 50,
//                                     border: "none",
//                                     background: P.btnPrimary,
//                                     color: P.surface,
//                                     fontWeight: 700,
//                                     cursor: "pointer",
//                                 }}
//                             >
//                                 Confirm
//                             </button>
//                         </div>
//                     </div>
//                 </div>
//             )}

//             {/* ==========================================
//                 FIXED BACK BUTTON
//             ========================================== */}

//             <div
//                 style={{
//                     position: "fixed",
//                     left: 30,
//                     bottom:
//                         "calc(36px + env(safe-area-inset-bottom))",
//                     zIndex: 1000,
//                 }}
//             >
//                 <button
//                     type="button"
//                     onClick={() => navigate("/admin")}
//                     aria-label="Back to admin dashboard"
//                     style={{
//                         width: 44,
//                         height: 44,
//                         borderRadius: "50%",
//                         border: `1px solid ${P.border}`,
//                         background: P.surface,
//                         display: "flex",
//                         alignItems: "center",
//                         justifyContent: "center",
//                         padding: 0,
//                         cursor: "pointer",
//                         color: P.textSecond,
//                         fontSize: 22,
//                         boxShadow:
//                             "0 4px 14px rgba(0,0,0,0.16)",
//                         WebkitTapHighlightColor: "transparent",
//                     }}
//                 >
//                     ←
//                 </button>
//             </div>

//         </div>
//     );
// }











import React, {
    useEffect,
    useState,
} from "react";

import { useNavigate } from "react-router-dom";
import P from "../theme/colors";
import SolarPanelBackground from "../components/SolarPanelBackground";

const MAX_DEVICES = 100;
const MAX_COMMAND_BYTES = 1024;
const API = "/api/admin/commands";

export default function AdminSendCommand() {

    const navigate = useNavigate();

    // =====================================================
    // FILTER STATE
    // =====================================================

    const [prefix, setPrefix] = useState("");
    const [solution, setSolution] = useState("");
    const [deviceVersion, setDeviceVersion] = useState("");
    const [deviceType, setDeviceType] = useState("");
    const [firmwareVersion, setFirmwareVersion] = useState("");

    const [solutions, setSolutions] = useState([]);
    const [versions, setVersions] = useState([]);
    const [deviceTypes, setDeviceTypes] = useState([]);
    const [firmwareVersions, setFirmwareVersions] = useState([]);

    // =====================================================
    // DEVICE STATE
    // =====================================================

    const [devices, setDevices] = useState([]);
    const [selected, setSelected] = useState([]);

    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    // =====================================================
    // COMMAND STATE
    // =====================================================

    const [command, setCommand] = useState("Test");

    const [loading, setLoading] = useState(false);
    const [selectingAll, setSelectingAll] = useState(false);
    const [sending, setSending] = useState(false);

    const [error, setError] = useState("");
    const [results, setResults] = useState(null);
    const [showConfirm, setShowConfirm] = useState(false);

    const [filtersApplied, setFiltersApplied] = useState(false);
    const [activeFilters, setActiveFilters] = useState(null);

    const token = localStorage.getItem("adminToken");

    const authHeaders = {
        Authorization: `Bearer ${token}`,
    };

    const commandBytes = new TextEncoder().encode(command).length;

    // =====================================================
    // API HELPER
    // =====================================================

    const readResponse = async (response) => {

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Request failed"
            );
        }

        return data;
    };

    // =====================================================
    // LOAD FILTER OPTIONS
    // =====================================================

    useEffect(() => {

        let active = true;

        const loadOptions = async () => {

            try {

                const response = await fetch(
                    `${API}/filters`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                const data = await readResponse(response);

                if (active) {

                    setSolutions(data.solutions || []);
                    setVersions(data.versions || []);

                    setDeviceTypes(data.deviceTypes || []);
                    setFirmwareVersions(
                        data.firmwareVersions || []
                    );
                }

            } catch (err) {

                if (active) {
                    setError(err.message);
                }
            }
        };

        loadOptions();

        return () => {
            active = false;
        };

    }, [token]);

    // =====================================================
    // LOAD FILTERED DEVICES
    // =====================================================

    useEffect(() => {

        if (!filtersApplied || !activeFilters) {
            return;
        }

        const controller = new AbortController();

        const loadDevices = async () => {

            setLoading(true);

            try {

                const params = new URLSearchParams({
                    prefix: activeFilters.prefix,
                    solution: activeFilters.solution,
                    deviceVersion: activeFilters.deviceVersion,
                    deviceType: activeFilters.deviceType,
                    firmwareVersion: activeFilters.firmwareVersion,
                    page: String(page),
                });

                const response = await fetch(
                    `${API}/devices?${params.toString()}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                        signal: controller.signal,
                    }
                );

                const data = await readResponse(response);

                if (!controller.signal.aborted) {

                    setDevices(data.devices || []);
                    setTotal(data.total || 0);
                    setTotalPages(data.totalPages || 0);
                }

            } catch (err) {

                if (
                    !controller.signal.aborted &&
                    err.name !== "AbortError"
                ) {
                    setError(err.message);
                }

            } finally {

                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        loadDevices();

        return () => controller.abort();

    }, [activeFilters, filtersApplied, page, token]);

    // =====================================================
    // APPLY FILTERS
    // =====================================================

    const applyFilters = () => {

        const cleanPrefix = prefix.trim();

        if (
            cleanPrefix &&
            !/^\d{1,15}$/.test(cleanPrefix)
        ) {
            setError(
                "IMEI prefix must contain 1 to 15 digits"
            );
            return;
        }

        setError("");
        setResults(null);
        setDevices([]);
        setTotal(0);
        setTotalPages(0);
        setPage(1);

        setActiveFilters({
            prefix: cleanPrefix,
            solution,
            deviceVersion,
            deviceType,
            firmwareVersion,
        });

        setFiltersApplied(true);
    };

    // =====================================================
    // RESET FILTERS
    // =====================================================

    const resetFilters = () => {

        setPrefix("");
        setSolution("");
        setDeviceVersion("");
        setDeviceType("");
        setFirmwareVersion("");

        setActiveFilters(null);
        setFiltersApplied(false);

        setDevices([]);
        setTotal(0);
        setTotalPages(0);
        setPage(1);

        setSelected([]);
        setResults(null);
        setError("");
    };

    // =====================================================
    // INDIVIDUAL DEVICE SELECTION
    // =====================================================

    const addDevice = (device) => {

        if (sending || selectingAll) {
            return;
        }

        if (selected.some(d => d.imei === device.imei)) {
            return;
        }

        if (selected.length >= MAX_DEVICES) {
            setError(
                `Maximum ${MAX_DEVICES} devices allowed`
            );
            return;
        }

        setSelected(prev => [...prev, device]);
        setResults(null);
        setError("");
    };

    const removeDevice = (imei) => {

        if (sending || selectingAll) {
            return;
        }

        setSelected(prev =>
            prev.filter(d => d.imei !== imei)
        );

        setResults(null);
    };

    // =====================================================
    // SELECT ALL MATCHING DEVICES
    // =====================================================

    const selectAllMatching = async () => {

        if (
            !activeFilters ||
            sending ||
            selectingAll
        ) {
            return;
        }

        if (
            !activeFilters.prefix &&
            !activeFilters.solution &&
            !activeFilters.deviceVersion &&
            !activeFilters.deviceType &&
            !activeFilters.firmwareVersion
        ) {

            setError(
                "Apply at least one filter before selecting all"
            );

            return;
        }

        if (total > MAX_DEVICES) {

            setError(
                `Your filters match ${total} devices. ` +
                `Narrow them to ${MAX_DEVICES} or fewer.`
            );

            return;
        }

        setSelectingAll(true);
        setError("");

        try {

            const response = await fetch(
                `${API}/select-matching`,
                {
                    method: "POST",
                    headers: {
                        ...authHeaders,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(activeFilters),
                }
            );

            const data = await readResponse(response);

            const merged = new Map(
                selected.map(d => [d.imei, d])
            );

            for (const device of data.devices || []) {
                merged.set(device.imei, device);
            }

            if (merged.size > MAX_DEVICES) {

                setError(
                    `Combined selection exceeds ${MAX_DEVICES}. ` +
                    "Clear previous selections or narrow filters."
                );

                return;
            }

            setSelected([...merged.values()]);
            setResults(null);

        } catch (err) {

            setError(err.message);

        } finally {

            setSelectingAll(false);
        }
    };

    // =====================================================
    // SEND COMMAND
    // =====================================================

    const sendCommand = async () => {

        if (
            sending ||
            !selected.length ||
            !command.trim()
        ) {
            return;
        }

        if (commandBytes > MAX_COMMAND_BYTES) {

            setError(
                "Command exceeds 1024 UTF-8 bytes"
            );

            setShowConfirm(false);
            return;
        }

        setShowConfirm(false);
        setSending(true);
        setResults(null);
        setError("");

        try {

            const response = await fetch(
                `${API}/send`,
                {
                    method: "POST",
                    headers: {
                        ...authHeaders,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        imeis: selected.map(d => d.imei),
                        command,
                    }),
                }
            );

            const data = await readResponse(response);

            setResults(data);

        } catch (err) {

            setError(err.message);

        } finally {

            setSending(false);
        }
    };

    // =====================================================
    // STYLES MATCHING EXISTING APP
    // =====================================================

    const card = {
        width: "100%",
        maxWidth: 480,
        boxSizing: "border-box",
        background: P.surface,
        borderRadius: 24,
        padding: "24px 22px",
        marginBottom: 18,
        border: `1px solid ${P.border}`,
        boxShadow: `${P.shadowCardLg}, ${P.shadowCard}`,
    };

    const heading = {
        fontSize: 20,
        fontWeight: 800,
        color: P.textPrimary,
        margin: "0 0 6px",
        fontFamily: "'DM Sans', sans-serif",
    };

    const muted = {
        color: P.textMuted,
        fontSize: 12,
        lineHeight: 1.5,
    };

    const input = {
        width: "100%",
        padding: "14px 15px",
        background: P.surfaceForm,
        border: "none",
        borderRadius: 10,
        color: P.textPrimary,
        fontSize: 14,
        boxSizing: "border-box",
        outlineColor: P.amber,
        fontFamily: "'Inter', sans-serif",
    };

    const label = {
        display: "block",
        fontSize: 12,
        fontWeight: 700,
        color: P.textPrimary,
        marginBottom: 8,
    };

    const primaryButton = {
        background: P.btnPrimary,
        color: P.surface,
        border: "none",
        borderRadius: 50,
        padding: "14px 18px",
        fontWeight: 700,
        fontSize: 14,
        cursor: "pointer",
        boxShadow: P.shadowBtn,
    };

    const secondaryButton = {
        background: P.surfaceForm,
        color: P.textPrimary,
        border: `1px solid ${P.border}`,
        borderRadius: 50,
        padding: "11px 16px",
        fontWeight: 700,
        fontSize: 12,
        cursor: "pointer",
    };

    const field = {
        marginBottom: 17,
    };

    const hasFilters = Boolean(
        activeFilters?.prefix ||
        activeFilters?.solution ||
        activeFilters?.deviceVersion ||
        activeFilters?.deviceType ||
        activeFilters?.firmwareVersion
    );

    // =====================================================
    // RENDER
    // =====================================================

    return (
        <div
            style={{
                minHeight: "100vh",
                background: "#111926",
                isolation: "isolate",
                padding: "24px 16px 110px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                boxSizing: "border-box",
                fontFamily: "'Inter', sans-serif",
            }}
        >
            <SolarPanelBackground />

            {/* HEADER */}

            <div
                style={{
                    ...card,
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                }}
            >
                <div
                    style={{
                        width: 60,
                        height: 60,
                        borderRadius: 16,
                        background: P.surfaceForm,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 30,
                        color: P.textPrimary,
                    }}
                >
                    ↗
                </div>

                <div>
                    <h1
                        style={{
                            ...heading,
                            fontSize: 25,
                        }}
                    >
                        Send Command
                    </h1>

                    <p
                        style={{
                            margin: 0,
                            fontSize: 13,
                            color: P.amber,
                        }}
                    >
                        Control your inverter devices
                    </p>
                </div>
            </div>

            {/* ERROR */}

            {error && (
                <div
                    role="alert"
                    style={{
                        ...card,
                        background: "#FFF0F0",
                        color: "#B42318",
                        fontSize: 13,
                    }}
                >
                    {error}

                    <button
                        type="button"
                        onClick={() => setError("")}
                        style={{
                            float: "right",
                            background: "none",
                            border: "none",
                            color: "#B42318",
                            cursor: "pointer",
                        }}
                    >
                        ×
                    </button>
                </div>
            )}

            {/* ADVANCED FILTERS */}

            <section style={card}>

                <h2 style={heading}>
                    Advanced Device Filters
                </h2>

                <p
                    style={{
                        ...muted,
                        margin: "0 0 22px",
                    }}
                >
                    Find registered devices using multiple conditions
                </p>

                {/* IMEI PREFIX */}

                <div style={field}>

                    <label style={label}>
                        IMEI Starts With
                    </label>

                    <input
                        style={input}
                        type="text"
                        inputMode="numeric"
                        maxLength={15}
                        placeholder="e.g. 863438"
                        value={prefix}
                        onChange={e =>
                            setPrefix(e.target.value)
                        }
                    />
                </div>

                {/* FILTER GRID */}

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns:
                            "repeat(2, minmax(0, 1fr))",
                        gap: 12,
                    }}
                >

                    {/* SOLUTION */}

                    <div style={field}>

                        <label style={label}>
                            Solution
                        </label>

                        <select
                            style={input}
                            value={solution}
                            onChange={e =>
                                setSolution(e.target.value)
                            }
                        >
                            <option value="">
                                All Solutions
                            </option>

                            {solutions.map(item => (
                                <option
                                    key={item}
                                    value={item}
                                >
                                    {item}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* MQTT DEVICE VERSION */}

                    <div style={field}>

                        <label style={label}>
                            MQTT Version
                        </label>

                        <select
                            style={input}
                            value={deviceVersion}
                            onChange={e =>
                                setDeviceVersion(e.target.value)
                            }
                        >
                            <option value="">
                                All MQTT Versions
                            </option>

                            {versions.map(item => (
                                <option
                                    key={item}
                                    value={item}
                                >
                                    {item}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* DEVICE TYPE */}

                    <div style={field}>

                        <label style={label}>
                            Device Type (VD)
                        </label>

                        <select
                            style={input}
                            value={deviceType}
                            onChange={e =>
                                setDeviceType(e.target.value)
                            }
                        >
                            <option value="">
                                All Device Types
                            </option>

                            {deviceTypes.map(type => (
                                <option
                                    key={type}
                                    value={String(type)}
                                >
                                    VD {type}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* FIRMWARE VERSION */}

                    <div style={field}>

                        <label style={label}>
                            Firmware Version
                        </label>

                        <select
                            style={input}
                            value={firmwareVersion}
                            onChange={e =>
                                setFirmwareVersion(e.target.value)
                            }
                        >
                            <option value="">
                                All Firmware Versions
                            </option>

                            {firmwareVersions.map(version => (
                                <option
                                    key={version}
                                    value={String(version)}
                                >
                                    {version}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* FILTER ACTIONS */}

                <div
                    style={{
                        display: "flex",
                        gap: 10,
                        marginTop: 8,
                    }}
                >
                    <button
                        type="button"
                        style={{
                            ...primaryButton,
                            flex: 1,
                        }}
                        disabled={sending || selectingAll}
                        onClick={applyFilters}
                    >
                        Apply Filters
                    </button>

                    <button
                        type="button"
                        style={secondaryButton}
                        disabled={sending || selectingAll}
                        onClick={resetFilters}
                    >
                        Reset
                    </button>
                </div>

            </section>

            {/* MATCHING DEVICES */}

            <section style={card}>

                <h2 style={heading}>
                    Matching Devices
                </h2>

                <p
                    style={{
                        ...muted,
                        margin: "0 0 18px",
                    }}
                >
                    {filtersApplied
                        ? `${total} registered device(s) match`
                        : "Apply filters to view registered devices"}
                </p>

                {filtersApplied && total > 0 && (
                    <button
                        type="button"
                        style={{
                            ...secondaryButton,
                            width: "100%",
                            marginBottom: 15,
                        }}
                        disabled={
                            !hasFilters ||
                            selectingAll ||
                            sending ||
                            total > MAX_DEVICES
                        }
                        onClick={selectAllMatching}
                    >
                        {selectingAll
                            ? "Selecting..."
                            : `Select All Matching (${total})`}
                    </button>
                )}

                {filtersApplied &&
                    total > MAX_DEVICES &&
                    hasFilters && (
                        <p style={muted}>
                            More than {MAX_DEVICES} devices match.
                            Narrow your filters to use bulk selection.
                        </p>
                    )}

                {loading ? (
                    <p style={muted}>
                        Loading devices...
                    </p>
                ) : (
                    <div
                        style={{
                            maxHeight: 360,
                            overflowY: "auto",
                        }}
                    >
                        {devices.map(device => {

                            const checked = selected.some(
                                d => d.imei === device.imei
                            );

                            return (
                                <label
                                    key={device.imei}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 12,
                                        padding: "13px 0",
                                        borderBottom:
                                            `1px solid ${P.border}`,
                                        cursor: "pointer",
                                    }}
                                >
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        disabled={
                                            sending ||
                                            selectingAll
                                        }
                                        onChange={() => {
                                            if (checked) {
                                                removeDevice(
                                                    device.imei
                                                );
                                            } else {
                                                addDevice(device);
                                            }
                                        }}
                                        style={{
                                            width: 18,
                                            height: 18,
                                            accentColor: P.amber,
                                        }}
                                    />

                                    <div style={{ minWidth: 0 }}>

                                        <div
                                            style={{
                                                color: P.textPrimary,
                                                fontWeight: 700,
                                                fontSize: 13,
                                                overflowWrap: "anywhere",
                                            }}
                                        >
                                            {device.imei}
                                        </div>

                                        <div
                                            style={{
                                                ...muted,
                                                marginTop: 4,
                                            }}
                                        >
                                            {device.solution || "Unknown"}
                                            {" · "}
                                            {device.device_version || "N/A"}
                                        </div>

                                        <div
                                            style={{
                                                ...muted,
                                                marginTop: 4,
                                                color: P.amber,
                                                fontWeight: 600,
                                            }}
                                        >
                                            VD: {device.device_type ?? "N/A"}
                                            {" · "}
                                            Firmware: {
                                                device.firmware_version ?? "Unknown"
                                            }
                                            {device.firmware_vd
                                                ? ` · Raw VD: ${device.firmware_vd}`
                                                : ""}
                                        </div>

                                    </div>
                                </label>
                            );
                        })}

                        {filtersApplied &&
                            !loading &&
                            devices.length === 0 && (
                                <p style={muted}>
                                    No matching devices found.
                                </p>
                            )}
                    </div>
                )}

                {/* PAGINATION */}

                {filtersApplied &&
                    !loading &&
                    totalPages > 1 && (
                        <div
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 10,
                                marginTop: 18,
                            }}
                        >
                            <button
                                type="button"
                                style={secondaryButton}
                                disabled={
                                    page <= 1 ||
                                    loading ||
                                    sending
                                }
                                onClick={() =>
                                    setPage(p => p - 1)
                                }
                            >
                                Previous
                            </button>

                            <span style={muted}>
                                {page} / {totalPages}
                            </span>

                            <button
                                type="button"
                                style={secondaryButton}
                                disabled={
                                    page >= totalPages ||
                                    loading ||
                                    sending
                                }
                                onClick={() =>
                                    setPage(p => p + 1)
                                }
                            >
                                Next
                            </button>
                        </div>
                    )}

            </section>

            {/* SELECTED DEVICES */}

            <section style={card}>

                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                    }}
                >
                    <h2 style={heading}>
                        Selected Devices
                    </h2>

                    {selected.length > 0 && (
                        <button
                            type="button"
                            disabled={sending || selectingAll}
                            onClick={() => {
                                setSelected([]);
                                setResults(null);
                            }}
                            style={{
                                background: "none",
                                border: "none",
                                color: P.amber,
                                fontWeight: 700,
                                cursor: "pointer",
                            }}
                        >
                            Clear All
                        </button>
                    )}
                </div>

                <p
                    style={{
                        ...muted,
                        margin: "0 0 18px",
                    }}
                >
                    {selected.length} / {MAX_DEVICES} selected
                </p>

                {selected.length === 0 ? (
                    <div
                        style={{
                            background: P.surfaceForm,
                            borderRadius: 12,
                            padding: 24,
                            textAlign: "center",
                            ...muted,
                        }}
                    >
                        No devices selected yet.
                    </div>
                ) : (
                    <div
                        style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 9,
                        }}
                    >
                        {selected.map(device => (
                            <div
                                key={device.imei}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                    padding: "9px 12px",
                                    background: P.surfaceForm,
                                    borderRadius: 20,
                                    color: P.textPrimary,
                                    fontSize: 12,
                                    fontWeight: 600,
                                }}
                            >
                                {device.imei}

                                <button
                                    type="button"
                                    disabled={sending || selectingAll}
                                    onClick={() =>
                                        removeDevice(device.imei)
                                    }
                                    style={{
                                        border: "none",
                                        background: "transparent",
                                        fontSize: 18,
                                        cursor: "pointer",
                                        color: P.textSecond,
                                    }}
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                    </div>
                )}

            </section>

            {/* EDITABLE COMMAND */}

            <section style={card}>

                <h2 style={heading}>
                    Command Details
                </h2>

                <p
                    style={{
                        ...muted,
                        margin: "0 0 18px",
                    }}
                >
                    Enter the plain-text command to publish
                </p>

                <label style={label}>
                    MQTT Command
                </label>

                <textarea
                    style={{
                        ...input,
                        minHeight: 110,
                        resize: "vertical",
                        lineHeight: 1.6,
                    }}
                    value={command}
                    disabled={sending}
                    onChange={e => {
                        setCommand(e.target.value);
                        setResults(null);
                    }}
                    placeholder="Enter command..."
                    spellCheck={false}
                />

                <p
                    style={{
                        ...muted,
                        margin: "8px 0 18px",
                    }}
                >
                    {commandBytes} / {MAX_COMMAND_BYTES} UTF-8 bytes
                </p>

                <button
                    type="button"
                    style={{
                        ...primaryButton,
                        width: "100%",
                        fontSize: 16,
                        opacity:
                            !selected.length ||
                            !command.trim() ||
                            sending ||
                            selectingAll ||
                            commandBytes > MAX_COMMAND_BYTES
                                ? 0.55
                                : 1,
                    }}
                    disabled={
                        !selected.length ||
                        !command.trim() ||
                        sending ||
                        selectingAll ||
                        commandBytes > MAX_COMMAND_BYTES
                    }
                    onClick={() => setShowConfirm(true)}
                >
                    {sending
                        ? "Publishing..."
                        : `Send Command (${selected.length})`}
                </button>

            </section>

            {/* RESULTS */}

            {results && (
                <section style={card}>

                    <h2 style={heading}>
                        Command Results
                    </h2>

                    <p
                        style={{
                            ...muted,
                            margin: "0 0 16px",
                        }}
                    >
                        Broker acknowledgment report
                    </p>

                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns:
                                "repeat(3, 1fr)",
                            gap: 8,
                            marginBottom: 18,
                        }}
                    >
                        {[
                            [
                                "Published",
                                results.published,
                                "#17875B"
                            ],
                            [
                                "Failed",
                                results.failed,
                                "#C74747"
                            ],
                            [
                                "Unknown",
                                results.unknown || 0,
                                "#B7791F"
                            ],
                        ].map(([name, value, color]) => (
                            <div
                                key={name}
                                style={{
                                    padding: 12,
                                    background: P.surfaceForm,
                                    borderRadius: 12,
                                    textAlign: "center",
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: 23,
                                        fontWeight: 800,
                                        color,
                                    }}
                                >
                                    {value}
                                </div>

                                <div style={muted}>
                                    {name}
                                </div>
                            </div>
                        ))}
                    </div>

                    {(results.results || []).map(result => (
                        <div
                            key={result.imei}
                            style={{
                                padding: "12px 0",
                                borderBottom:
                                    `1px solid ${P.border}`,
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 10,
                            }}
                        >
                            <div style={{ minWidth: 0 }}>

                                <div
                                    style={{
                                        fontWeight: 700,
                                        color: P.textPrimary,
                                        fontSize: 13,
                                    }}
                                >
                                    {result.imei}
                                </div>

                                {result.error && (
                                    <p style={muted}>
                                        {result.error}
                                    </p>
                                )}
                            </div>

                            <span
                                style={{
                                    fontSize: 12,
                                    fontWeight: 700,
                                    color:
                                        result.status === "published"
                                            ? "#17875B"
                                            : result.status === "unknown"
                                                ? "#B7791F"
                                                : "#C74747",
                                }}
                            >
                                {result.status}
                            </span>
                        </div>
                    ))}

                    <p
                        style={{
                            ...muted,
                            marginTop: 15,
                        }}
                    >
                        Published confirms broker acknowledgment,
                        not device execution.
                    </p>

                </section>
            )}

            {/* CONFIRMATION */}

            {showConfirm && (
                <div
                    style={{
                        position: "fixed",
                        inset: 0,
                        background: "rgba(0,0,0,0.55)",
                        zIndex: 2000,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 20,
                    }}
                    onClick={() => setShowConfirm(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="confirm-command-title"
                        onClick={e => e.stopPropagation()}
                        style={{
                            width: "100%",
                            maxWidth: 400,
                            padding: 24,
                            background: P.surface,
                            borderRadius: 24,
                            boxSizing: "border-box",
                            boxShadow: P.shadowCardLg,
                        }}
                    >
                        <h2
                            id="confirm-command-title"
                            style={heading}
                        >
                            Confirm Command
                        </h2>

                        <p
                            style={{
                                ...muted,
                                margin: "12px 0",
                            }}
                        >
                            Send this command to{" "}
                            <strong>{selected.length}</strong>{" "}
                            device(s)?
                        </p>

                        <pre
                            style={{
                                background: P.surfaceForm,
                                padding: 14,
                                borderRadius: 10,
                                whiteSpace: "pre-wrap",
                                overflowWrap: "anywhere",
                                maxHeight: 180,
                                overflowY: "auto",
                                color: P.textPrimary,
                                fontSize: 13,
                            }}
                        >
                            {command}
                        </pre>

                        <div
                            style={{
                                display: "flex",
                                gap: 10,
                                marginTop: 20,
                            }}
                        >
                            <button
                                type="button"
                                style={{
                                    ...secondaryButton,
                                    flex: 1,
                                }}
                                onClick={() =>
                                    setShowConfirm(false)
                                }
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                style={{
                                    ...primaryButton,
                                    flex: 1,
                                }}
                                disabled={sending}
                                onClick={sendCommand}
                            >
                                Confirm & Send
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* BACK BUTTON */}

            <button
                type="button"
                aria-label="Back to Admin dashboard"
                // Above the tab bar on small screens
                className="max-md:bottom-[calc(76px+env(safe-area-inset-bottom))]!"
                onClick={() => navigate("/admin")}
                style={{
                    position: "fixed",
                    left: 30,
                    bottom:
                        "calc(36px + env(safe-area-inset-bottom))",
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    border: `1px solid ${P.border}`,
                    background: P.surface,
                    color: P.textSecond,
                    fontSize: 22,
                    cursor: "pointer",
                    zIndex: 1000,
                    boxShadow:
                        "0 4px 14px rgba(0,0,0,0.16)",
                }}
            >
                ←
            </button>

        </div>
    );
}
