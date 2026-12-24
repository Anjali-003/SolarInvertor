// // =====================================================
// // INVERTER CONTEXT
// //
// // No accounts anymore. "devices" is whatever is saved in
// // this phone's localStorage (see utils/deviceMeta.js) —
// // each saved IMEI is merged with a live, public lookup of
// // that device's data. selectedDeviceId is the IMEI itself.
// // =====================================================

// import {
//   createContext,
//   useCallback,
//   useContext,
//   useEffect,
//   useRef,
//   useState,
// } from "react";

// import {
//     getAllSavedDevices, getDeviceMeta, isValidImei, migrateDeviceMeta,
//   } from "../utils/deviceMeta";

// const InverterContext = createContext();

// // =====================================================
// // API CONFIGURATION
// // =====================================================

// // VPSCHANGE
// // const API_BASE = "http://localhost:3000";
// const API_BASE = "";

// // =====================================================
// // REFRESH CONFIGURATION
// // =====================================================

// const REFRESH_INTERVAL_MS = 60000;

// // =====================================================
// // DEFAULT STATES
// // =====================================================

// const EMPTY_ENERGY = {
//   today: null,
//   monthly: null,
//   yearly: null,
// };

// const EMPTY_CHARTS = {
//   today: [],
//   monthly: [],
//   yearly: [],
// };

// const EMPTY_CUF = {
//   today: null,
//   monthly: null,
//   yearly: null,
// };

// const EMPTY_CHART_META = {
//   total: null,
//   unit: null,
//   label: null,
//   range: null,
// };

// // =====================================================
// // COMBINE TWO 16-BIT REGISTERS
// // =====================================================

// function combineUint16(high, low) {
//   const highValue = Number(high);
//   const lowValue = Number(low);

//   if (
//     !Number.isFinite(highValue) ||
//     !Number.isFinite(lowValue) ||
//     highValue < 0 ||
//     lowValue < 0
//   ) {
//     return null;
//   }

//   return (
//     (((highValue & 0xffff) << 16) |
//       (lowValue & 0xffff)) >>>
//     0
//   );
// }

// // =====================================================
// // INVERTER PROVIDER
// // =====================================================

// export function InverterProvider({ children }) {

//   // =====================================================
//   // CURRENT DEVICE DATA
//   // =====================================================

//   const [data, setData] = useState({});

//   const [lastUpdated, setLastUpdated] = useState(null);

//   // =====================================================
//   // DEVICES
//   // =====================================================

//   const [devices, setDevices] = useState([]);

//   const [temporaryDevice, setTemporaryDevice] =
//     useState(null);

//   // NOTE: selectedDeviceId is now the IMEI (a string), not a
//   // backend user_devices row id — there's no account/login
//   // tying devices to a user anymore, "my devices" is whatever
//   // is saved in this phone's localStorage (see deviceMeta.js).

// const [selectedDeviceId, setSelectedDeviceId] = useState(() => {

//     const savedId = localStorage.getItem(
//         "selectedDeviceId"
//     );

//     return isValidImei(savedId)
//         ? savedId
//         : null;

// });

//   // =====================================================
//   // ENERGY
//   // =====================================================

//   const [energy, setEnergy] = useState(EMPTY_ENERGY);

//   const [energyCharts, setEnergyCharts] =
//     useState(EMPTY_CHARTS);

//   const [cuf, setCuf] = useState(EMPTY_CUF);

//   // =====================================================
//   // CHART DATA
//   // =====================================================

//   const [chartData, setChartData] = useState([]);

//   const [chartMeta, setChartMeta] =
//     useState(EMPTY_CHART_META);

//   // =====================================================
//   // REQUEST TRACKING
//   // =====================================================

//   const latestRequestIdRef = useRef(0);

//   const energyRequestIdRef = useRef(0);

//   const chartRequestIdRef = useRef(0);

//   // Identifies the currently selected device.
//   const selectedDeviceRef = useRef(selectedDeviceId);

//   // Identifies the currently requested chart.
//   const activeChartKeyRef = useRef(null);

//   // =====================================================
//   // CHANGE ACTIVE DEVICE SAFELY
//   // =====================================================

//   const changeActiveDevice = useCallback((deviceId) => {

//     if (deviceId == null) {

//         return;

//     }

//     const imei = String(deviceId).trim();

//     if (!isValidImei(imei)) {

//         console.error(
//             "Device selection rejected: Invalid IMEI",
//             imei
//         );

//         return;

//     }

//     // Do not clear data when selecting the same device.
//     if (selectedDeviceRef.current === imei) {
//       return;
//     }

//     const imei = String(deviceId);

//     // Do not clear data when selecting the same device.
//     if (selectedDeviceRef.current === imei) {
//       return;
//     }

//     // Immediately identify the new active device.
//     selectedDeviceRef.current = imei;

//     // Invalidate all pending requests from the old device.
//     latestRequestIdRef.current++;
//     energyRequestIdRef.current++;
//     chartRequestIdRef.current++;

//     // Reset active chart identity.
//     activeChartKeyRef.current = null;

//     // Clear previous device readings.
//     setData({});
//     setLastUpdated(null);

//     // Clear previous device energy and CUF.
//     setEnergy({ ...EMPTY_ENERGY });
//     setEnergyCharts({ ...EMPTY_CHARTS });
//     setCuf({ ...EMPTY_CUF });

//     // Clear previous device chart.
//     setChartData([]);
//     setChartMeta({ ...EMPTY_CHART_META });

//     // Update selected device.
//     setSelectedDeviceId(imei);

//   }, []);

//   // =====================================================
//   // SELECT DEVICE
//   // =====================================================

//   const selectDevice = useCallback((deviceId) => {

//     if (deviceId == null) {
//       return;
//     }

//     const imei = String(deviceId);

//     changeActiveDevice(imei);

//     localStorage.setItem(
//       "selectedDeviceId",
//       imei
//     );

//   }, [changeActiveDevice]);

//   // =====================================================
//   // FETCH DEVICES SAVED ON THIS PHONE
//   // =====================================================

// const fetchDevices = useCallback(async () => {

//     const saved = getAllSavedDevices();

//     if (saved.length === 0) {

//         setDevices(
//             temporaryDevice
//                 ? [temporaryDevice]
//                 : []
//         );

//         return;

//     }

//     try {

//         const results = await Promise.all(

//             saved.map(async (local) => {

//                 const localIdentifier = String(
//                     local.imei ?? ""
//                 );

//                 if (!localIdentifier) {

//                     return null;

//                 }

//                 // Preserve offline support for devices
//                 // that already have a valid IMEI.

//                 const fallbackDevice =

//                     isValidImei(localIdentifier)

//                         ? {

//                             ...local,

//                             id: localIdentifier,

//                             imei: localIdentifier,

//                         }

//                         : null;

//                 try {

//                     const res = await fetch(
// //  `${API_BASE}/api/user/devices/${encodeURIComponent(localIdentifier)}`,
//             // VPSCHANGE
//                         `/api/user/devices/${encodeURIComponent(localIdentifier)}`

//               // VPSCHANGE
//               // `/api/user/devices/${local.imei}`
//             );
//                     );

//                     if (!res.ok) {

//                         console.warn(
//                             "Device lookup failed:",
//                             localIdentifier,
//                             res.status
//                         );

//                         return fallbackDevice;

//                     }

//                     const result = await res.json();

//                     // =================================
//                     // USE BACKEND RESOLVED IMEI
//                     // =================================

//                     const resolvedImei = String(

//                         result.device?.imei ?? ""

//                     ).trim();

//                     if (!isValidImei(resolvedImei)) {

//                         console.error(

//                             "Invalid IMEI returned by server:",

//                             result.device

//                         );

//                         return fallbackDevice;

//                     }

//                     // =================================
//                     // MIGRATE LEGACY SERIAL NUMBER KEY
//                     // =================================

//                     let localMeta = local;

//                     if (
//                         localIdentifier !== resolvedImei
//                     ) {

//                         const migrated = migrateDeviceMeta(

//                             localIdentifier,

//                             resolvedImei,

//                             result.device.serial_number

//                         );

//                         if (migrated) {

//                             localMeta = getDeviceMeta(
//                                 resolvedImei
//                             );

//                             console.log(

//                                 "Device identifier migrated:",

//                                 localIdentifier,

//                                 "->",

//                                 resolvedImei

//                             );

//                         } else {

//                             console.warn(

//                                 "Device metadata migration failed:",

//                                 localIdentifier

//                             );

//                             // Keep the original saved record
//                             // for a later migration attempt.

//                             return fallbackDevice;

//                         }

//                     }

//                     // =================================
//                     // RETURN CORRECT DEVICE IDENTIFIER
//                     // =================================

//             return {
//               ...local,
//               ...result.device,
//               id: local.imei,
//               imei: local.imei,
//             };
//           } catch (err) {
//             return { ...local, id: local.imei };
//           }
//         }),
//       );

//       setDevices(temporaryDevice ? [...results, temporaryDevice] : results);
//     } catch (err) {

//         console.error(
//             "Device fetch error:",
//             err
//         );

//         setDevices([]);

//     }

// }, [temporaryDevice]);

//   const openTemporaryDevice = useCallback((device) => {

//     const imei = String(
//         device?.imei ?? ""
//     ).trim();

//     if (!isValidImei(imei)) {

//         console.error(
//             "Cannot open temporary device: Invalid IMEI",
//             imei
//         );

//         return;

//     }

//     const temporary = {

//         ...device,

//         id: imei,

//         imei,

//         nickname: "Temporary Device",

//     };

//     setTemporaryDevice(temporary);

//     setDevices((current) => [

//       ...current.filter(
//         (item) => item.imei !== temporary.imei
//       ),

//       temporary,

//     ]);

//     // Safely switch device without saving to localStorage.
//     changeActiveDevice(temporary.imei);

//   }, [changeActiveDevice]);

//         ...current.filter(

//             (item) => item.imei !== imei

//         ),

//         temporary,

//     ]);

//     setSelectedDeviceId(imei);

// }, []);

//   // =====================================================
//   // LOAD DEVICES ON APP START
//   // =====================================================

//   useEffect(() => {

//     fetchDevices();

//   }, [fetchDevices]);

//   // =====================================================
//   // RESTORE SELECTED DEVICE
//   // =====================================================

// useEffect(() => {

//     if (devices.length === 0) {

//         return;

//     }

//     // Keep the currently selected device if valid
//     // and available in the device list.

//     const currentDeviceExists =

//         isValidImei(selectedDeviceId) &&

//         devices.some(

//             (device) =>

//                 String(device.imei) ===

//                 String(selectedDeviceId)

//         );

//     if (currentDeviceExists) {

//         return;

//     }

//     // Read localStorage again because fetchDevices()
//     // may have migrated a serial number to an IMEI.

//     const storedId = localStorage.getItem(
//         "selectedDeviceId"
//     );

//     const restoredDevice =

//         isValidImei(storedId)

//             ? devices.find(

//                 (device) =>

//                     String(device.imei) === storedId

//             )

//             : null;

//     if (restoredDevice) {

//         setSelectedDeviceId(
//             restoredDevice.imei
//         );

//         return;

//     }

//     // Do not overwrite an unresolved legacy selection.
//     // Its lookup may have failed due to network issues.

//     if (
//         storedId &&
//         !isValidImei(storedId)
//     ) {

//         return;

//     }

//     // Select the first valid device only when
//     // no existing selection can be restored.

//     const firstDevice = devices.find(

//         (device) => isValidImei(device.imei)

//     );

//     if (!firstDevice) {

//         return;

//     }

//     setSelectedDeviceId(
//         firstDevice.imei
//     );

//     localStorage.setItem(
//       "selectedDeviceId",
//       firstDeviceId
//     );

//   }, [
//     devices,
//     selectedDeviceId,
//     changeActiveDevice,
//   ]);

//   // =====================================================
//   // FETCH LATEST DATA
//   // =====================================================

//   const fetchLatest = useCallback(async () => {

//     const imei = selectedDeviceId;

//     // Prevent callbacks belonging to an old device.
//     if (selectedDeviceRef.current !== imei) {
//       return null;
//     }

//     const requestId = ++latestRequestIdRef.current;

//     if (imei == null) {
//       return null;
//     }

//     try {

//       const res = await fetch(

//         `${API_BASE}/api/latest-message?imei=${encodeURIComponent(imei)}`,

//         // VPSCHANGE
//         // `/api/latest-message?imei=${encodeURIComponent(imei)}`,

//         {
//           method: "GET",
//         }

//       );

//       const result = await res.json();

//       // Ignore outdated requests and previous devices.
//       if (
//         requestId !== latestRequestIdRef.current ||
//         selectedDeviceRef.current !== imei
//       ) {
//         return null;
//       }

//       if (!res.ok) {

//         console.error(
//           "Latest API error:",
//           result
//         );

//         // Preserve existing readings.
//         return null;
//       }

//       const payload = result.payload || {};

//       const deviceType = Number(
//         result.device_type ?? payload.VD
//       );

//       let cumulativeEnergy = null;

//       // =====================================================
//       // VD = 5
//       // =====================================================

//       // if (deviceType === 5) {

//       //   const lkwhHigh = Number(payload.LKWH);
//       //   const lkwhLow = Number(payload.LKWL);

//       //   if (
//       //     Number.isFinite(lkwhHigh) &&
//       //     Number.isFinite(lkwhLow) &&
//       //     lkwhHigh !== -1 &&
//       //     lkwhLow !== -1
//       //   ) {

//       //     cumulativeEnergy = combineUint16(
//       //       lkwhHigh,
//       //       lkwhLow
//       //     );

//       //   }

//       // }

// if (deviceType === 5) {
//   const lkwhHigh = Number(payload.LKWH);
//   const lkwhLow = Number(payload.LKWL);

//       //   if (
//       //     Number.isFinite(lkwhHigh) &&
//       //     Number.isFinite(lkwhLow) &&
//       //     lkwhHigh !== -1 &&
//       //     lkwhLow !== -1
//       //   ) {

//       //     cumulativeEnergy = combineUint16(
//       //       lkwhHigh,
//       //       lkwhLow
//       //     );

//       //   }

//       // }

//     if (
//         Number.isFinite(lkwhHigh) &&
//         Number.isFinite(lkwhLow) &&
//         lkwhHigh !== -1 &&
//         lkwhLow !== -1
//     ) {
//         const combinedEnergy =
//             combineUint16(
//                 lkwhHigh,
//                 lkwhLow
//             );

//         cumulativeEnergy =
//             combinedEnergy !== null
//                 ? combinedEnergy / 10
//                 : null;
//     }
// }

//       // =====================================================
//       // VD = 7
//       // =====================================================

//       else if (deviceType === 7) {

//         cumulativeEnergy = combineUint16(
//           payload.LKWH_H,
//           payload.LKWH_L
//         );

//       }

//       // =====================================================
//       // STORE DATA
//       // =====================================================

//       setData({
//         ...payload,

//         // Common frontend fields
//         deviceType,
//         cumulativeEnergy,
//       });

//       setLastUpdated(
//         result.created_at || null
//       );

//       return result;

//     } catch (err) {

//       // Ignore errors belonging to outdated requests.
//       if (
//         requestId !== latestRequestIdRef.current ||
//         selectedDeviceRef.current !== imei
//       ) {
//         return null;
//       }

//       console.error(
//         "Latest fetch error:",
//         err
//       );

//       // Keep existing data during temporary failures.
//       return null;

//     }

//   }, [selectedDeviceId]);

//   // =====================================================
//   // FETCH ENERGY SUMMARY AND CUF
//   // =====================================================

//   const fetchEnergy = useCallback(async () => {

//     const imei = selectedDeviceId;

//     // Prevent callbacks belonging to an old device.
//     if (selectedDeviceRef.current !== imei) {
//       return null;
//     }

//     const requestId = ++energyRequestIdRef.current;

//     if (imei == null) {
//       return null;
//     }

//     try {

//       const res = await fetch(

//         `${API_BASE}/api/energy/summary?imei=${encodeURIComponent(imei)}`,

//         // VPSCHANGE
//         // `/api/energy/summary?imei=${encodeURIComponent(imei)}`,

//         {
//           method: "GET",
//         }

//       );

//       const result = await res.json();

//       // Ignore outdated requests and previous devices.
//       if (
//         requestId !== energyRequestIdRef.current ||
//         selectedDeviceRef.current !== imei
//       ) {
//         return null;
//       }

//       if (!res.ok) {

//         console.error(
//           "Energy API error:",
//           result
//         );

//         // Preserve existing energy and CUF.
//         return null;
//       }

//       setEnergy(
//         result.energy || { ...EMPTY_ENERGY }
//       );

//       setEnergyCharts(
//         result.charts || { ...EMPTY_CHARTS }
//       );

//       setCuf(
//         result.cuf || { ...EMPTY_CUF }
//       );

//       return result;

//     } catch (err) {

//       // Ignore errors belonging to outdated requests.
//       if (
//         requestId !== energyRequestIdRef.current ||
//         selectedDeviceRef.current !== imei
//       ) {
//         return null;
//       }

//       console.error(
//         "Energy fetch error:",
//         err
//       );

//       // Preserve existing values during temporary failures.
//       return null;

//     }

//   }, [selectedDeviceId]);

//   // =====================================================
//   // DEVICE DATA AUTO REFRESH
//   // =====================================================

//   useEffect(() => {
//     if (!isValidImei(selectedDeviceId)) {
//       setData({});
//       setLastUpdated(null);

//       setEnergy({
//         ...EMPTY_ENERGY,
//       });

//       setEnergyCharts({
//         ...EMPTY_CHARTS,
//       });

//       setCuf({
//         ...EMPTY_CUF,
//       });

//       return;
//     }

//     // Initial fetch.
//     fetchLatest();
//     fetchEnergy();

//     // Automatically refresh readings, energy and CUF.
//     const intervalId = setInterval(() => {

//       fetchLatest();
//       fetchEnergy();

//     }, REFRESH_INTERVAL_MS);

//     return () => {

//       clearInterval(intervalId);

//       // Invalidate pending latest and energy requests.
//       latestRequestIdRef.current++;
//       energyRequestIdRef.current++;

//     };

//   }, [
//     selectedDeviceId,
//     fetchLatest,
//     fetchEnergy,
//   ]);

//   // =====================================================
//   // REFRESH EVERYTHING
//   // =====================================================

//   const refreshAll = useCallback(async () => {

//     await Promise.all([
//       fetchLatest(),
//       fetchEnergy(),
//     ]);

//   }, [
//     fetchLatest,
//     fetchEnergy,
//   ]);

//   // =====================================================
//   // FETCH CHART DATA
//   // =====================================================

//   const fetchEnergyChart = useCallback(

//     async (period, offset = 0) => {

//       const imei = selectedDeviceId;

//       // Prevent callbacks belonging to an old device.
//       if (selectedDeviceRef.current !== imei) {
//         return null;
//       }

//       const requestId = ++chartRequestIdRef.current;

//       if (imei == null) {

//         setChartData([]);
//         setChartMeta({ ...EMPTY_CHART_META });

//         activeChartKeyRef.current = null;

//         return null;
//       }

//       // Unique identity for the requested chart.
//       const chartKey = `${imei}:${period}:${offset}`;

//       // =====================================================
//       // CLEAR CHART ONLY WHEN SELECTION CHANGES
//       //
//       // Automatic refresh: keep existing chart.
//       // Manual refresh: keep existing chart.
//       // Different period/offset/device: clear old chart.
//       // =====================================================

//       if (activeChartKeyRef.current !== chartKey) {

//         activeChartKeyRef.current = chartKey;

//         setChartData([]);

//         setChartMeta({
//           ...EMPTY_CHART_META,
//         });

//       }

//       try {

//         const params = new URLSearchParams({
//           imei: String(imei),
//           period: String(period),
//           offset: String(offset),
//         });

//         const res = await fetch(

//           `${API_BASE}/api/energy/chart?${params.toString()}`,

//           // VPSCHANGE
//           // `/api/energy/chart?${params.toString()}`,

//           {
//             method: "GET",
//           }

//         );

//         const result = await res.json();

//         // =====================================================
//         // REJECT OUTDATED RESPONSES
//         // =====================================================

//         if (
//           requestId !== chartRequestIdRef.current ||
//           selectedDeviceRef.current !== imei ||
//           activeChartKeyRef.current !== chartKey
//         ) {
//           return null;
//         }

//         if (!res.ok) {

//           console.error(
//             "Chart API error:",
//             result
//           );

//           // Keep existing chart during API failures.
//           return null;
//         }

//         // Validate the chart before replacing existing data.
//         if (!Array.isArray(result.chart)) {

//           console.error(
//             "Invalid chart response:",
//             result
//           );

//           return null;
//         }

//         // =====================================================
//         // UPDATE CHART WITHOUT BLANKING
//         // =====================================================

//         setChartData(result.chart);

//         setChartMeta({
//           total: result.total ?? null,
//           unit: result.unit ?? null,
//           label: result.label ?? null,
//           range: result.range ?? null,
//         });

//         return result;

//       } catch (err) {

//         // Ignore errors belonging to outdated requests.
//         if (
//           requestId !== chartRequestIdRef.current ||
//           selectedDeviceRef.current !== imei ||
//           activeChartKeyRef.current !== chartKey
//         ) {
//           return null;
//         }

//         console.error(
//           "Chart fetch error:",
//           err
//         );

//         // Preserve existing chart during network failures.
//         return null;

//       }

//     },

//     [selectedDeviceId]

//   );

//   // =====================================================
//   // INVALIDATE CHART REQUESTS ON PROVIDER UNMOUNT
//   // =====================================================

//   useEffect(() => {

//     return () => {

//       chartRequestIdRef.current++;

//     };

//   }, []);

//   // =====================================================
//   // DEBUG
//   // =====================================================

//   useEffect(() => {

//     console.log(
//       "ACTIVE DEVICE:",
//       selectedDeviceId
//     );

//   }, [selectedDeviceId]);

//   // =====================================================
//   // SELECTED DEVICE
//   // =====================================================

//   const selectedDevice =

//     devices.find(
//       (device) =>
//         String(device.imei) ===
//         String(selectedDeviceId)
//     ) || null;

//   // =====================================================
//   // CONTEXT PROVIDER
//   // =====================================================

//   return (

//     <InverterContext.Provider

//       value={{

//         data,
//         setData,

//         lastUpdated,
//         setLastUpdated,

//         energy,
//         setEnergy,

//         cuf,
//         setCuf,

//         energyCharts,
//         setEnergyCharts,

//         chartData,
//         chartMeta,
//         fetchEnergyChart,

//         devices,
//         setDevices,

//         selectedDeviceId,
//         selectedDevice,

//         // Always use safe device selection.
//         setSelectedDeviceId: selectDevice,

//         openTemporaryDevice,

//         refreshDevices: fetchDevices,

//         refreshLatest: fetchLatest,

//         refreshEnergy: fetchEnergy,

//         refreshAll,

//       }}

//     >

//       {children}

//     </InverterContext.Provider>

//   );

// }

// // =====================================================
// // HOOK
// // =====================================================

// export function useInverter() {

//   return useContext(InverterContext);

// }

// =====================================================
// INVERTER CONTEXT
//
// No accounts anymore. Devices are stored in localStorage.
// selectedDeviceId is the device IMEI.
// =====================================================

// IN THE BELOW CODE, I HAVE ADDED CONTINOUS GENERATION WHICH WILL BE USED BY ECOCARD AND THE GENERARTION SUMMARY CARD

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import {
    getAllSavedDevices,
    getDeviceMeta,
    isValidImei,
    migrateDeviceMeta,
} from "../utils/deviceMeta";

const InverterContext = createContext();

// =====================================================
// API CONFIGURATION
// =====================================================

// VPSCHANGE
// const API_BASE = "http://localhost:3000";
const API_BASE = "";

// =====================================================
// REFRESH CONFIGURATION
// =====================================================

const REFRESH_INTERVAL_MS = 60000;

// =====================================================
// DEFAULT STATES
// =====================================================

const EMPTY_ENERGY = {
    today: null,
    monthly: null,
    yearly: null,
};

const EMPTY_CHARTS = {
    today: [],
    monthly: [],
    yearly: [],
};

const EMPTY_CUF = {
    today: null,
    monthly: null,
    yearly: null,
};

// const EMPTY_CHART_META = {
//     total: null,
//     unit: null,
//     label: null,
//     range: null,
// };

const EMPTY_CHART_META = {
    key: null,
    status: "idle",
    total: null,
    unit: null,
    label: null,
    range: null,
};

// =====================================================
// COMBINE TWO 16-BIT REGISTERS
// =====================================================

function combineUint16(high, low) {
    const highValue = Number(high);
    const lowValue = Number(low);

    if (
        !Number.isFinite(highValue) ||
        !Number.isFinite(lowValue) ||
        highValue < 0 ||
        lowValue < 0
    ) {
        return null;
    }

    return (((highValue & 0xffff) << 16) | (lowValue & 0xffff)) >>> 0;
}

// =====================================================
// INVERTER PROVIDER
// =====================================================

export function InverterProvider({ children }) {
    // =====================================================
    // CURRENT DEVICE DATA
    // =====================================================

    const [data, setData] = useState({});

    const [lastUpdated, setLastUpdated] = useState(null);

    // =====================================================
    // DEVICES
    // =====================================================

    const [devices, setDevices] = useState([]);

    const [temporaryDevice, setTemporaryDevice] = useState(null);

    const [selectedDeviceId, setSelectedDeviceId] = useState(() => {
        return isValidImei(localStorage.getItem("selectedDeviceId"))
            ? localStorage.getItem("selectedDeviceId")
            : null;
    });

    // =====================================================
    // ENERGY
    // =====================================================

    const [energy, setEnergy] = useState(EMPTY_ENERGY);

    const [continuousGeneration, setContinuousGeneration] = useState(null);

    const [energyCharts, setEnergyCharts] = useState(EMPTY_CHARTS);

    const [cuf, setCuf] = useState(EMPTY_CUF);

    // =====================================================
    // CHART DATA
    // =====================================================

    // const [chartData, setChartData] = useState([]);

    // const [chartMeta, setChartMeta] = useState(EMPTY_CHART_META);

    const [{ data: chartData, meta: chartMeta }, setChartState] = useState({
        data: [],
        meta: EMPTY_CHART_META,
    });

    // =====================================================
    // REQUEST TRACKING
    // =====================================================

    const latestRequestIdRef = useRef(0);

    const energyRequestIdRef = useRef(0);

    const chartRequestIdRef = useRef(0);

    // Identifies the currently selected device.
    const selectedDeviceRef = useRef(selectedDeviceId);

    // Identifies the currently requested chart.
    const activeChartKeyRef = useRef(null);

    // =====================================================
    // CHANGE ACTIVE DEVICE SAFELY
    // =====================================================

    const changeActiveDevice = useCallback((deviceId) => {
        if (deviceId == null) {
            return;
        }

        const imei = String(deviceId).trim();
        if (!isValidImei(imei)) return;

        // Do not clear data when selecting the same device.
        if (selectedDeviceRef.current === imei) {
            return;
        }

        // Immediately identify the new active device.
        selectedDeviceRef.current = imei;

        // Invalidate all pending requests from the old device.
        latestRequestIdRef.current++;
        energyRequestIdRef.current++;
        chartRequestIdRef.current++;

        // Reset active chart identity.
        activeChartKeyRef.current = null;

        // Clear previous device readings.
        setData({});
        setLastUpdated(null);

        // Clear previous device energy and CUF.
        setEnergy({ ...EMPTY_ENERGY });
        setContinuousGeneration(null);
        setEnergyCharts({ ...EMPTY_CHARTS });
        setCuf({ ...EMPTY_CUF });

        // Clear previous device chart.
        // setChartData([]);
        // setChartMeta({ ...EMPTY_CHART_META });

        setChartState({
            data: [],
            meta: { ...EMPTY_CHART_META },
        });

        // Update selected device.
        setSelectedDeviceId(imei);
    }, []);

    // =====================================================
    // SELECT DEVICE
    // =====================================================

    const selectDevice = useCallback(
        (deviceId) => {
            if (deviceId == null) {
                return;
            }

            const imei = String(deviceId).trim();
            if (!isValidImei(imei)) return;

            changeActiveDevice(imei);

            localStorage.setItem("selectedDeviceId", imei);
        },
        [changeActiveDevice],
    );

    // =====================================================
    // FETCH DEVICES SAVED ON THIS PHONE
    // =====================================================

    const fetchDevices = useCallback(async () => {
        const saved = getAllSavedDevices();

        if (saved.length === 0) {
            setDevices(temporaryDevice ? [temporaryDevice] : []);

            return;
        }

        try {
            const results = await Promise.all(
                saved.map(async (local) => {
                    const localIdentifier = String(local.imei ?? "");

                    if (!localIdentifier) {
                        return null;
                    }

                    // Preserve offline support for devices
                    // that already have a valid IMEI.

                    const fallbackDevice = isValidImei(localIdentifier)
                        ? {
                              ...local,

                              id: localIdentifier,

                              imei: localIdentifier,
                          }
                        : null;

                    try {
                        const res = await fetch(
                            //  `${API_BASE}/api/user/devices/${encodeURIComponent(localIdentifier)}`,
                            // VPSCHANGE
                            `/api/user/devices/${encodeURIComponent(localIdentifier)}`,
                        );

                        if (!res.ok) {
                            console.warn("Device lookup failed:", localIdentifier, res.status);

                            return fallbackDevice;
                        }

                        const result = await res.json();

                        // =================================
                        // USE BACKEND RESOLVED IMEI
                        // =================================

                        const resolvedImei = String(result.device?.imei ?? "").trim();

                        if (!isValidImei(resolvedImei)) {
                            console.error(
                                "Invalid IMEI returned by server:",

                                result.device,
                            );

                            return fallbackDevice;
                        }

                        // =================================
                        // MIGRATE LEGACY SERIAL NUMBER KEY
                        // =================================

                        let localMeta = local;

                        if (localIdentifier !== resolvedImei) {
                            const migrated = migrateDeviceMeta(
                                localIdentifier,

                                resolvedImei,

                                result.device.serial_number,
                            );

                            if (migrated) {
                                localMeta = getDeviceMeta(resolvedImei);

                                console.log(
                                    "Device identifier migrated:",

                                    localIdentifier,

                                    "->",

                                    resolvedImei,
                                );
                            } else {
                                console.warn(
                                    "Device metadata migration failed:",

                                    localIdentifier,
                                );

                                // Keep the original saved record
                                // for a later migration attempt.

                                return fallbackDevice;
                            }
                        }

                        // =================================
                        // RETURN CORRECT DEVICE IDENTIFIER
                        // =================================

                        return {
                            ...localMeta,

                            ...result.device,

                            id: resolvedImei,

                            imei: resolvedImei,
                        };
                    } catch (err) {
                        console.error(
                            "Device lookup error:",

                            localIdentifier,

                            err,
                        );

                        return fallbackDevice;
                    }
                }),
            );

            // =============================================
            // REMOVE INVALID AND DUPLICATE DEVICES
            // =============================================

            const deviceMap = new Map();

            for (const device of results) {
                if (!device || !isValidImei(device.imei)) {
                    continue;
                }

                deviceMap.set(device.imei, device);
            }

            // Include temporary device without duplication.

            if (temporaryDevice && isValidImei(temporaryDevice.imei)) {
                deviceMap.set(
                    temporaryDevice.imei,

                    temporaryDevice,
                );
            }

            setDevices(Array.from(deviceMap.values()));
        } catch (err) {
            console.error("Device fetch error:", err);

            setDevices([]);
        }
    }, [temporaryDevice]);

    const openTemporaryDevice = useCallback(
        (device) => {
            const imei = String(device?.imei ?? "").trim();

            if (!isValidImei(imei)) {
                console.error("Cannot open temporary device: Invalid IMEI", imei);

                return;
            }

            const temporary = {
                ...device,

                id: imei,

                imei,

                nickname: "Temporary Device",
            };

            setTemporaryDevice(temporary);

            setDevices((current) => [...current.filter((item) => item.imei !== imei), temporary]);

            changeActiveDevice(imei);
        },
        [changeActiveDevice],
    );

    // =====================================================
    // LOAD DEVICES ON APP START
    // =====================================================

    useEffect(() => {
        fetchDevices();
    }, [fetchDevices]);

    // =====================================================
    // RESTORE SELECTED DEVICE
    // =====================================================

    useEffect(() => {
        if (devices.length === 0) {
            return;
        }

        // Keep the currently selected device if valid
        // and available in the device list.

        const currentDeviceExists =
            isValidImei(selectedDeviceId) &&
            devices.some((device) => String(device.imei) === String(selectedDeviceId));

        if (currentDeviceExists) {
            return;
        }

        // Read localStorage again because fetchDevices()
        // may have migrated a serial number to an IMEI.

        const storedId = localStorage.getItem("selectedDeviceId");

        const restoredDevice = isValidImei(storedId)
            ? devices.find((device) => String(device.imei) === storedId)
            : null;

        if (restoredDevice) {
            changeActiveDevice(restoredDevice.imei);

            return;
        }

        // Do not overwrite an unresolved legacy selection.
        // Its lookup may have failed due to network issues.

        if (storedId && !isValidImei(storedId)) {
            return;
        }

        // Select the first valid device only when
        // no existing selection can be restored.

        const firstDevice = devices.find((device) => isValidImei(device.imei));

        if (!firstDevice) {
            return;
        }

        changeActiveDevice(firstDevice.imei);

        localStorage.setItem(
            "selectedDeviceId",

            firstDevice.imei,
        );
    }, [devices, selectedDeviceId, changeActiveDevice]);

    // =====================================================
    // FETCH LATEST DATA
    // =====================================================

    const fetchLatest = useCallback(async () => {
        const imei = selectedDeviceId;

        // Prevent callbacks belonging to an old device.
        if (selectedDeviceRef.current !== imei) {
            return null;
        }

        const requestId = ++latestRequestIdRef.current;

        if (!isValidImei(imei)) {
            return null;
        }

        try {
            const res = await fetch(
                `${API_BASE}/api/latest-message?imei=${encodeURIComponent(imei)}`,

                // VPSCHANGE
                // `/api/latest-message?imei=${encodeURIComponent(imei)}`,

                {
                    method: "GET",
                },
            );

            const result = await res.json();

            // Ignore outdated requests and previous devices.
            if (requestId !== latestRequestIdRef.current || selectedDeviceRef.current !== imei) {
                return null;
            }

            if (!res.ok) {
                console.error("Latest API error:", result);

                // Preserve existing readings.
                return null;
            }

            // null = this device has never sent any data
            if (!result) {
                return null;
            }

            const payload = result.payload || {};

            const deviceType = Number(result.device_type ?? payload.VD);

            let cumulativeEnergy = null;

            // =====================================================
            // VD = 5
            // =====================================================

            // if (deviceType === 5) {

            //   const lkwhHigh = Number(payload.LKWH);
            //   const lkwhLow = Number(payload.LKWL);

            //   if (
            //     Number.isFinite(lkwhHigh) &&
            //     Number.isFinite(lkwhLow) &&
            //     lkwhHigh !== -1 &&
            //     lkwhLow !== -1
            //   ) {

            //     cumulativeEnergy = combineUint16(
            //       lkwhHigh,
            //       lkwhLow
            //     );

            //   }

            // }

            if (deviceType === 5) {
                const lkwhHigh = Number(payload.LKWH);
                const lkwhLow = Number(payload.LKWL);

                if (
                    Number.isFinite(lkwhHigh) &&
                    Number.isFinite(lkwhLow) &&
                    lkwhHigh !== -1 &&
                    lkwhLow !== -1
                ) {
                    const combinedEnergy = combineUint16(lkwhHigh, lkwhLow);

                    cumulativeEnergy = combinedEnergy !== null ? combinedEnergy / 10 : null;
                }
            }

            // =====================================================
            // VD = 7
            // =====================================================
            else if (deviceType === 7) {
                cumulativeEnergy = combineUint16(payload.LKWH_H, payload.LKWH_L);
            }

            // =====================================================
            // STORE DATA
            // =====================================================

            setData({
                ...payload,

                // Common frontend fields
                deviceType,
                cumulativeEnergy,
            });

            setLastUpdated(result.created_at || null);

            return result;
        } catch (err) {
            // Ignore errors belonging to outdated requests.
            if (requestId !== latestRequestIdRef.current || selectedDeviceRef.current !== imei) {
                return null;
            }

            console.error("Latest fetch error:", err);

            // Keep existing data during temporary failures.
            return null;
        }
    }, [selectedDeviceId]);

    // =====================================================
    // FETCH ENERGY SUMMARY AND CUF
    // =====================================================

    const fetchEnergy = useCallback(async () => {
        const imei = selectedDeviceId;

        // Prevent callbacks belonging to an old device.
        if (selectedDeviceRef.current !== imei) {
            return null;
        }

        const requestId = ++energyRequestIdRef.current;

        if (!isValidImei(imei)) {
            return null;
        }

        try {
            const res = await fetch(
                `${API_BASE}/api/energy/summary?imei=${encodeURIComponent(imei)}`,

                // VPSCHANGE
                // `/api/energy/summary?imei=${encodeURIComponent(imei)}`,

                {
                    method: "GET",
                },
            );

            const result = await res.json();

            // Ignore outdated requests and previous devices.
            if (requestId !== energyRequestIdRef.current || selectedDeviceRef.current !== imei) {
                return null;
            }

            if (!res.ok) {
                console.error("Energy API error:", result);

                // Preserve existing energy and CUF.
                return null;
            }

            // setEnergy(result.energy || { ...EMPTY_ENERGY });

            // setEnergyCharts(result.charts || { ...EMPTY_CHARTS });

            // setCuf(result.cuf || { ...EMPTY_CUF });

            // =====================================================
            // STORE ENERGY SUMMARY
            // =====================================================

            setEnergy(result.energy || { ...EMPTY_ENERGY });

            // =====================================================
            // STORE CONTINUOUS GENERATION
            // =====================================================

            const continuous = result.continuous_generation;

            setContinuousGeneration(
                Number.isFinite(continuous) && continuous >= 0 ? continuous : null,
            );

            // =====================================================
            // STORE ENERGY CHARTS
            // =====================================================

            setEnergyCharts(result.charts || { ...EMPTY_CHARTS });

            // =====================================================
            // STORE CUF
            // =====================================================

            setCuf(result.cuf || { ...EMPTY_CUF });

            return result;
        } catch (err) {
            // Ignore errors belonging to outdated requests.
            if (requestId !== energyRequestIdRef.current || selectedDeviceRef.current !== imei) {
                return null;
            }

            console.error("Energy fetch error:", err);

            // Preserve existing values during temporary failures.
            return null;
        }
    }, [selectedDeviceId]);

    // =====================================================
    // DEVICE DATA AUTO REFRESH
    // =====================================================

    useEffect(() => {
        if (!isValidImei(selectedDeviceId)) {
            return;
        }

        // Initial fetch.
        fetchLatest();
        fetchEnergy();

        // Automatically refresh readings, energy and CUF.
        const intervalId = setInterval(() => {
            fetchLatest();
            fetchEnergy();
        }, REFRESH_INTERVAL_MS);

        return () => {
            clearInterval(intervalId);

            // Invalidate pending latest and energy requests.
            latestRequestIdRef.current++;
            energyRequestIdRef.current++;
        };
    }, [selectedDeviceId, fetchLatest, fetchEnergy]);

    // =====================================================
    // REFRESH EVERYTHING
    // =====================================================

    const refreshAll = useCallback(async () => {
        await Promise.all([fetchLatest(), fetchEnergy()]);
    }, [fetchLatest, fetchEnergy]);

    // =====================================================
    // FETCH CHART DATA
    // =====================================================

    // const fetchEnergyChart = useCallback(
    //     async (period, offset = 0) => {
    //         const imei = selectedDeviceId;

    //         // Prevent callbacks belonging to an old device.
    //         if (selectedDeviceRef.current !== imei) {
    //             return null;
    //         }

    //         const requestId = ++chartRequestIdRef.current;

    //         if (!isValidImei(imei)) {
    //             setChartData([]);
    //             setChartMeta({ ...EMPTY_CHART_META });

    //             activeChartKeyRef.current = null;

    //             return null;
    //         }

    //         // Unique identity for the requested chart.
    //         const chartKey = `${imei}:${period}:${offset}`;

    //         // =====================================================
    //         // CLEAR CHART ONLY WHEN SELECTION CHANGES
    //         //
    //         // Automatic refresh: keep existing chart.
    //         // Manual refresh: keep existing chart.
    //         // Different period/offset/device: clear old chart.
    //         // =====================================================

    //         if (activeChartKeyRef.current !== chartKey) {
    //             activeChartKeyRef.current = chartKey;

    //             setChartData([]);

    //             setChartMeta({
    //                 ...EMPTY_CHART_META,
    //             });
    //         }

    //         try {
    //             const params = new URLSearchParams({
    //                 imei: String(imei),
    //                 period: String(period),
    //                 offset: String(offset),
    //             });

    //             const res = await fetch(
    //                 `${API_BASE}/api/energy/chart?${params.toString()}`,

    //                 // VPSCHANGE
    //                 // `/api/energy/chart?${params.toString()}`,

    //                 {
    //                     method: "GET",
    //                 },
    //             );

    //             const result = await res.json();

    //             // =====================================================
    //             // REJECT OUTDATED RESPONSES
    //             // =====================================================

    //             if (
    //                 requestId !== chartRequestIdRef.current ||
    //                 selectedDeviceRef.current !== imei ||
    //                 activeChartKeyRef.current !== chartKey
    //             ) {
    //                 return null;
    //             }

    //             if (!res.ok) {
    //                 console.error("Chart API error:", result);

    //                 // Keep existing chart during API failures.
    //                 return null;
    //             }

    //             // Validate the chart before replacing existing data.
    //             if (!Array.isArray(result.chart)) {
    //                 console.error("Invalid chart response:", result);

    //                 return null;
    //             }

    //             // =====================================================
    //             // UPDATE CHART WITHOUT BLANKING
    //             // =====================================================

    //             setChartData(result.chart);

    //             setChartMeta({
    //                 total: result.total ?? null,
    //                 unit: result.unit ?? null,
    //                 label: result.label ?? null,
    //                 range: result.range ?? null,
    //             });

    //             return result;
    //         } catch (err) {
    //             // Ignore errors belonging to outdated requests.
    //             if (
    //                 requestId !== chartRequestIdRef.current ||
    //                 selectedDeviceRef.current !== imei ||
    //                 activeChartKeyRef.current !== chartKey
    //             ) {
    //                 return null;
    //             }

    //             console.error("Chart fetch error:", err);

    //             // Preserve existing chart during network failures.
    //             return null;
    //         }
    //     },

    //     [selectedDeviceId],
    // );

    const fetchEnergyChart = useCallback(
        async (period, offset = 0) => {
            const imei = selectedDeviceId;

            if (selectedDeviceRef.current !== imei || !isValidImei(imei)) {
                return null;
            }

            const key = `${imei}:${period}:${offset}`;

            const requestId = ++chartRequestIdRef.current;

            activeChartKeyRef.current = key;

            const isCurrent = () =>
                requestId === chartRequestIdRef.current &&
                selectedDeviceRef.current === imei &&
                activeChartKeyRef.current === key;

            // Preserve the existing chart if refreshing
            // the same device, period and offset.

            setChartState((previous) =>
                previous.meta.key === key
                    ? {
                          ...previous,
                          meta: {
                              ...previous.meta,
                              status: "loading",
                          },
                      }
                    : {
                          data: [],
                          meta: {
                              ...EMPTY_CHART_META,
                              key,
                              status: "loading",
                          },
                      },
            );

            try {
                const params = new URLSearchParams({
                    imei: String(imei),
                    period: String(period),
                    offset: String(offset),
                });

                const res = await fetch(`${API_BASE}/api/energy/chart?${params.toString()}`, {
                    method: "GET",
                });

                const result = await res.json();

                // Ignore outdated responses.

                if (!isCurrent()) {
                    return null;
                }

                if (!res.ok || !Array.isArray(result?.chart)) {
                    throw new Error(result?.error || result?.message || "Unable to load chart");
                }

                setChartState({
                    data: result.chart,
                    meta: {
                        key,
                        status: "success",
                        total: result.total ?? null,
                        unit: result.unit ?? null,
                        label: result.label ?? null,
                        range: result.range ?? null,
                    },
                });

                return result;
            } catch (err) {
                if (!isCurrent()) {
                    return null;
                }

                console.error("Chart fetch error:", err);

                // Preserve good data on refresh failure.

                setChartState((previous) =>
                    previous.meta.key === key
                        ? {
                              ...previous,
                              meta: {
                                  ...previous.meta,
                                  status: "error",
                              },
                          }
                        : previous,
                );

                return null;
            }
        },
        [selectedDeviceId],
    );

    // =====================================================
    // INVALIDATE CHART REQUESTS ON PROVIDER UNMOUNT
    // =====================================================

    useEffect(() => {
        return () => {
            chartRequestIdRef.current++;
        };
    }, []);

    // =====================================================
    // DEBUG
    // =====================================================

    useEffect(() => {
        console.log("ACTIVE DEVICE:", selectedDeviceId);
    }, [selectedDeviceId]);

    // =====================================================
    // SELECTED DEVICE
    // =====================================================

    const selectedDevice =
        devices.find((device) => String(device.imei) === String(selectedDeviceId)) || null;

    // =====================================================
    // CONTEXT PROVIDER
    // =====================================================

    return (
        <InverterContext.Provider
            value={{
                data,
                setData,

                lastUpdated,
                setLastUpdated,

                energy,
                setEnergy,

                continuousGeneration,

                cuf,
                setCuf,

                energyCharts,
                setEnergyCharts,

                chartData,
                chartMeta,
                fetchEnergyChart,

                devices,
                setDevices,

                selectedDeviceId,
                selectedDevice,

                // Always use safe device selection.
                setSelectedDeviceId: selectDevice,

                openTemporaryDevice,

                refreshDevices: fetchDevices,

                refreshLatest: fetchLatest,

                refreshEnergy: fetchEnergy,

                refreshAll,
            }}
        >
            {children}
        </InverterContext.Provider>
    );
}

// =====================================================
// HOOK
// =====================================================

export function useInverter() {
    return useContext(InverterContext);
}
