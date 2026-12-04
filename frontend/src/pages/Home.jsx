// import { useInverter } from "../context/Context";
// import Footer from "../components/Footer";
// import { parseKeyword } from "../utils/parseKeyword";
// import PageHeader from "../components/PageHeader";
// import P from "../theme/colors";
// import DeviceInfo from "../components/DeviceInfo";
// import PageBackground from "../components/PageBackground";
// import DeviceMenu from "../components/DeviceMenu";
// import PowerFlowCard from "../components/PowerFlowCard";


// export default function Home() {
//     const {
//     data,
//     lastUpdated,
//     energy,
//     devices,
//     cuf,
//     selectedDeviceId
// } = useInverter();
//     console.log(lastUpdated);

//    const formattedDateTime = (() => {
//     if (!lastUpdated) return { date: "--", time: "--" };

//     const d = new Date(lastUpdated);

//     return {
//         date: d.toLocaleDateString("en-GB", {
//             day: "numeric",
//             month: "short",
//             year: "numeric",
//         }),
//         time: d.toLocaleTimeString("en-US", {
//             hour: "numeric",
//             minute: "2-digit",
//             hour12: true,
//         }),
//     };
// })();


//     const getParameterValue = (parameter) => {
//     return data?.[parameter] ?? "--";
// };

// // const getPlantCapacity = () => {
// //     const rat = Number(data?.RAT);

// //     if (!Number.isFinite(rat) || rat <= 0) {
// //         return null;
// //     }

// //     return rat;
// // };


// // const getHoursInCurrentMonth = () => {
// //     const now = new Date();

// //     const year = now.getFullYear();
// //     const month = now.getMonth();

// //     const daysInMonth = new Date(
// //         year,
// //         month + 1,
// //         0
// //     ).getDate();

// //     return daysInMonth * 24;
// // };


// // const getHoursInCurrentYear = () => {
// //     const now = new Date();

// //     const year = now.getFullYear();

// //     const isLeapYear =
// //         (year % 4 === 0 && year % 100 !== 0) ||
// //         year % 400 === 0;

// //     return (isLeapYear ? 366 : 365) * 24;
// // };


// // const calculateCUF = (generatedEnergy, totalHours) => {

// //     const capacity = getPlantCapacity();

// //     const energyValue = Number(generatedEnergy);

// //     if (
// //         capacity === null ||
// //         !Number.isFinite(energyValue) ||
// //         energyValue < 0 ||
// //         totalHours <= 0
// //     ) {
// //         return null;
// //     }

// //     const cuf =
// //         (energyValue /
// //             (capacity * totalHours)) *
// //         100;

// //     return cuf;
// // };


// // const getTodayCUF = () => {
// //     return calculateCUF(
// //         energy?.today,
// //         24
// //     );
// // };


// // const getMonthlyCUF = () => {
// //     return calculateCUF(
// //         energy?.monthly,
// //         getHoursInCurrentMonth()
// //     );
// // };


// // const getYearlyCUF = () => {
// //     return calculateCUF(
// //         energy?.yearly,
// //         getHoursInCurrentYear()
// //     );
// // };

// // const formatCUF = (value) => {

// //     if (value === null || !Number.isFinite(value)) {
// //         return "--";
// //     }

// //     return `${value.toFixed(2)}%`;
// // };


// const formatCUF = (value) => {

//     const number =
//         Number(value);

//     if (!Number.isFinite(number)) {
//         return "--";
//     }

//     return `${number.toFixed(2)}%`;
// };

// const getDCPower = () => { 
//     const voltage = Number(data?.DCV1); 
//     const current = Number(data?.DCI1); 
//     if (!Number.isFinite(voltage) || !Number.isFinite(current)) { 
//         return "--"; } // DCV1 (V) × DCI1 (A) = Watts // Convert Watts → kW 
//         return (voltage * current / 1000).toFixed(3); 
//         };

//     const metricCard = {
//         background: P.surfaceWarm,
//         border: `1px solid ${P.borderAmber}`,
//         borderRadius: 12,
//         padding: "12px 14px",
//     };

//     const metricIconRow = {
//         display: "flex",
//         alignItems: "center",
//         justifyContent: "space-between",
//         marginBottom: 6,
//     };

//     const metricIcon = {
//         fontSize: 16,
//         color: P.textAmberBright,
//     };

//     const metricValue = {
//         fontSize: 20,
//         fontWeight: 800,
//         color: P.textPrimary,
//         fontFamily: "'DM Sans', sans-serif",
//     };

//     const metricUnit = {
//         fontSize: 14,
//         fontWeight: 600,
//         color: P.textMuted,
//         fontFamily: "'Inter', sans-serif",
//     };

//     const metricLabel = {
//         fontSize: 13,
//         fontWeight: 600,
//         color: P.textSecond,
//         fontFamily: "'Inter', sans-serif",
//         marginBottom: 2,
//     };

//     const metricDesc = {
//         fontSize: 11,
//         color: P.textLight,
//         fontFamily: "'Inter', sans-serif",
//     };

//     return (
//         <PageBackground>
//         <div
//     style={{
//         minHeight: "100vh",
//         paddingBottom: "90px",
//         fontFamily: "'Inter', sans-serif",
//     }}
// >


// <PageHeader title="HOME" />



// <DeviceInfo
//     data={data}
//     lastUpdated={lastUpdated}
//     devices={devices}
//     selectedDeviceId={selectedDeviceId}
// />

//             <div style={{ padding: "0 20px 20px", boxSizing: "border-box", }}>


//                 <h2 style={{ fontSize: 15, fontWeight: 800, color: P.textWhite, marginBottom: 12, marginTop: 4, letterSpacing: 0.5, fontFamily: "'DM Sans', sans-serif" }}>
//                     INVERTER DETAILS
//                 </h2>
//                 <PowerFlowCard
//   dcPower={getDCPower()}
// //   solarPower={getParameterValue("PPOW")}
// solarPower={
//         Number.isFinite(Number(data?.PPOW))
//             ? (Number(data.PPOW) / 1000).toFixed(3)
//             : "--"
//     }
//   st3={getParameterValue("ST3")}
// />

// <h2
//     style={{
//         fontSize: 15,
//         fontWeight: 800,
//         color: P.textWhite,
//         marginBottom: 12,
//         marginTop: 4,
//         letterSpacing: 0.5,
//         fontFamily: "'DM Sans', sans-serif",
//     }}
// >
//     CAPACITY UTILIZATION FACTOR
// </h2>

// <div
//     style={{
//         display: "grid",
//         gridTemplateColumns: "1fr 1fr 1fr",
//         gap: 10,
//         marginBottom: 20,
//     }}
// >

//     {/* TODAY */}
//     <div style={statCard}>

//         <div style={statIconWrap}>
//             <svg
//                 width="18"
//                 height="18"
//                 viewBox="0 0 24 24"
//                 fill="none"
//                 stroke={P.borderStrong}
//                 strokeWidth="2.5"
//                 strokeLinecap="round"
//                 strokeLinejoin="round"
//             >
//                 <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
//             </svg>
//         </div>

//         <div style={statSubLabel}>
//             TODAY
//         </div>

//         <div
//             style={{
//                 ...statValue,
//                 color: P.textAmberBright
//             }}
//         >
//             {/* {formatCUF(getTodayCUF())} */}
//             {formatCUF(cuf?.today)}
//         </div>

//         <div style={statUnit}>
//             CUF
//         </div>

//     </div>


//     {/* MONTH */}
//     <div style={statCard}>

//         <div style={statIconWrap}>
//             <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={P.borderStrong} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
//                                 <circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
//                             </svg>
//         </div>

//         <div style={statSubLabel}>
//             MONTH
//         </div>

//         <div
//             style={{
//                 ...statValue,
//                 color: P.textAmberBright
//             }}
//         >
//             {/* {formatCUF(getMonthlyCUF())} */}
//             {formatCUF(cuf?.monthly)}
//         </div>

//         <div style={statUnit}>
//             CUF
//         </div>

//     </div>


//     {/* YEAR */}
//     <div style={statCard}>

//         <div style={statIconWrap}>
//             <svg
//                 width="18"
//                 height="18"
//                 viewBox="0 0 24 24"
//                 fill="none"
//                 stroke={P.borderStrong}
//                 strokeWidth="2.5"
//                 strokeLinecap="round"
//                 strokeLinejoin="round"
//             >
//                 <circle cx="12" cy="12" r="10" />
//                 <polyline points="12 6 12 12 16 14" />
//             </svg>
//         </div>

//         <div style={statSubLabel}>
//             YEAR
//         </div>

//         <div
//             style={{
//                 ...statValue,
//                 color: P.textAmberBright
//             }}
//         >
//             {/* {formatCUF(getYearlyCUF())} */}
//             {formatCUF(cuf?.yearly)}
//         </div>

//         <div style={statUnit}>
//             CUF
//         </div>

//     </div>

// </div>

//                 <h2 style={{ fontSize: 15, fontWeight: 800, color: P.textWhite, marginBottom: 12, marginTop: 4, letterSpacing: 0.5, fontFamily: "'DM Sans', sans-serif" }}>
//                     AC PARAMETER DETAILS
//                 </h2>

//                 <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
//                     <div style={metricCard}>
//                         <div style={{ fontSize: 12, color: P.textAmberBright, fontWeight: 600, marginBottom: 4, fontFamily: "'Inter', sans-serif" }}>🌡 Temp</div>
//                         <div style={{ fontSize: 22, fontWeight: 800, color: P.textPrimary, fontFamily: "'DM Sans', sans-serif" }}>
//                             {getParameterValue("TEMP")} <span style={{ fontSize: 14, color: P.textMuted, fontWeight: 500 }}>°C</span>
//                         </div>
//                     </div>
//                     <div style={metricCard}>
//                         <div style={{ fontSize: 12, color: P.textAmberBright, fontWeight: 600, marginBottom: 4, fontFamily: "'Inter', sans-serif" }}>≋ Freq</div>
//                         <div style={{ fontSize: 22, fontWeight: 800, color: P.textPrimary, fontFamily: "'DM Sans', sans-serif" }}>
//                             {getParameterValue("GFREQ")} <span style={{ fontSize: 14, color: P.textMuted, fontWeight: 500 }}>Hz</span>
//                         </div>
//                     </div>
//                 </div>

//                 <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
//                     {[
//                         { key: "VN",   label: "AC Voltage",     desc: "VN",   unit: "V"    },
//                         { key: "DCI1",    label: "AC Current",     desc: "I",    unit: "A"    },
//                         { key: "POW",  label: "Export Power",   desc: "POW",  unit: "kW"   },
//                         { key: "PF",   label: "Power Factor",   desc: "PF",   unit: ""     },

//                     ].map((item) => (
//                         <div key={item.key} style={{ ...metricCard, background: P.surface, border: `1px solid ${P.border}`, boxShadow: P.shadowCard}}>
//                             <div style={{ fontSize: 12, color: P.textAmberBright, fontWeight: 600, marginBottom: 6, fontFamily: "'Inter', sans-serif" }}>
//                                         <svg
//                                             width="12"
//                                             height="12"
//                                             viewBox="0 0 24 24"
//                                             fill="none"
//                                             stroke="currentColor"
//                                             strokeWidth="2"
//                                             strokeLinecap="round"
//                                             strokeLinejoin="round"
//                                         >
//                                             <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
//                                         </svg>

// {" "}
// {item.label}
//                             </div>
//                             <div style={{ fontSize: 20, fontWeight: 800, color: P.textPrimary, fontFamily: "'DM Sans', sans-serif" }}>
//                                 {getParameterValue(item.key)}{" "}
//                                 <span style={{ fontSize: 12, fontWeight: 500, color: P.textMuted }}>{item.unit}</span>
//                             </div>
//                         </div>
//                     ))}
//                 </div>

//             </div>
//             {/* </div> */}


//             <Footer />

//         </div>
//         </PageBackground>
//     );
// }


// const statCard = {
//     background: P.surface,
//     borderRadius: 14,
//     padding: "14px 10px",
//     textAlign: "center",
//     boxShadow: P.shadowCard,
//     border: `1px solid ${P.border}`,
// };

// const statIconWrap = {
//     width: 36,
//     height: 36,
//     borderRadius: "50%",
//     background: P.surfaceAmber,
//     display: "flex",
//     alignItems: "center",
//     justifyContent: "center",
//     margin: "0 auto 8px",
// };

// const statSubLabel = {
//     fontSize: 9,
//     fontWeight: 700,
//     color: P.textLight,
//     letterSpacing: 0.5,
//     fontFamily: "'Inter', sans-serif",
//     marginBottom: 4,
//     textTransform: "uppercase",
// };

// const statValue = {
//     fontSize: 20,
//     fontWeight: 800,
//     color: P.textPrimary,
//     fontFamily: "'DM Sans', sans-serif",
//     lineHeight: 1.1,
// };

// const statUnit = {
//     fontSize: 11,
//     fontWeight: 500,
//     color: P.textMuted,
//     fontFamily: "'Inter', sans-serif",
//     marginTop: 2,
// };








// import {
//     useEffect,
//     useState
// } from "react";

// import { useInverter } from "../context/Context";

// import Footer from "../components/Footer";
// import DeviceInfo from "../components/DeviceInfo";
// import PowerFlowCard from "../components/PowerFlowCard";
// import GenerationSummary from "../components/GenerationSummary";
// import CUFSummary from "../components/CUFSummary";
// import GenerationChartCard from "../components/GenerationChartCard";
// import GenerationEcoCard from "../components/GenerationEcoCard";
// import PageBackground from "../components/PageBackground";
// import { sanitizeReading, isValidReading } from "../utils/sanitizeReading";


// export default function Home() {

//     // =====================================================
//     // CONTEXT
//     // =====================================================

//     const {
//         data,
//         lastUpdated,

//         energy,
//         cuf,

//         devices,
//         selectedDeviceId,

//         refreshEnergy,
//         refreshLatest,

//         chartData,
//         chartMeta,
//         fetchEnergyChart

//     } = useInverter();


//     // =====================================================
//     // CHART STATE
//     // =====================================================

//     const [chartMode, setChartMode] =
//         useState("today");

//     const [refreshing, setRefreshing] =
//         useState(false);


//     const [todayOffset, setTodayOffset] =
//         useState(0);

//     const [weekOffset, setWeekOffset] =
//         useState(0);

//     const [monthOffset, setMonthOffset] =
//         useState(0);

//     const [yearOffset, setYearOffset] =
//         useState(0);


//     // =====================================================
//     // RESET CHART NAVIGATION WHEN DEVICE CHANGES
//     // =====================================================

//     useEffect(() => {

//         setChartMode("today");

//         setTodayOffset(0);
//         setWeekOffset(0);
//         setMonthOffset(0);
//         setYearOffset(0);

//     }, [
//         selectedDeviceId
//     ]);


//     // =====================================================
//     // CURRENT ACTIVE CHART OFFSET
//     // =====================================================

//     const activeOffset =

//         chartMode === "today"
//             ? todayOffset

//             : chartMode === "week"
//                 ? weekOffset

//                 : chartMode === "month"
//                     ? monthOffset

//                     : chartMode === "year"
//                         ? yearOffset

//                         : 0;


//     // =====================================================
//     // FETCH CHART
//     // =====================================================

//     // useEffect(() => {

//     //     if (
//     //         !selectedDeviceId ||
//     //         !fetchEnergyChart
//     //     ) {
//     //         return;
//     //     }


//     //     fetchEnergyChart(
//     //         chartMode,
//     //         activeOffset
//     //     );

//     // }, [
//     //     chartMode,
//     //     activeOffset,
//     //     selectedDeviceId,
//     //     fetchEnergyChart
//     // ]);


// //     useEffect(() => {
// //     if (!selectedDeviceId || !fetchEnergyChart) {
// //         return;
// //     }

// //     // Fetch immediately when device, mode or offset changes.
// //     fetchEnergyChart(chartMode, activeOffset);

// //     // Refresh the currently selected chart every minute.
// //     const intervalId = setInterval(() => {
// //         fetchEnergyChart(chartMode, activeOffset);
// //     }, 60000);

// //     return () => {
// //         clearInterval(intervalId);
// //     };

// // }, [
// //     chartMode,
// //     activeOffset,
// //     selectedDeviceId,
// //     fetchEnergyChart
// // ]);


// useEffect(() => {

//   if (!selectedDeviceId || !fetchEnergyChart) {
//     return;
//   }

//   // Fetch when device, period or offset changes.
//   fetchEnergyChart(chartMode, activeOffset);

//   // Refresh current chart every 60 seconds.
//   const intervalId = setInterval(() => {
//     fetchEnergyChart(chartMode, activeOffset);
//   }, 60000);

//   return () => {
//     clearInterval(intervalId);
//   };

// }, [
//   chartMode,
//   activeOffset,
//   selectedDeviceId,
//   fetchEnergyChart
// ]);


//     // =====================================================
//     // MANUAL REFRESH
//     // =====================================================

//     const handleRefreshEnergy =
//         async () => {

//             if (refreshing) {
//                 return;
//             }


//             try {

//                 setRefreshing(true);


//                 await Promise.all([

//                     refreshLatest?.(),

//                     refreshEnergy?.(),

//                     fetchEnergyChart?.(
//                         chartMode,
//                         activeOffset
//                     )

//                 ]);

//             } catch (err) {

//                 console.error(
//                     "Energy refresh failed:",
//                     err
//                 );

//             } finally {

//                 setRefreshing(false);
//             }
//         };


//     // // =====================================================
//     // // PARAMETER HELPER
//     // // =====================================================

//     // const getParameterValue =
//     //     (parameter) => {

//     //         return (
//     //             data?.[parameter] ??
//     //             "--"
//     //         );
//     //     };


//     // // =====================================================
//     // // DC POWER
//     // //
//     // // DCV1 × DCI1 = Watts
//     // // Convert Watts -> kW
//     // // =====================================================

//     // const getDCPower = () => {

//     //     const voltage =
//     //         Number(
//     //             data?.DCV1
//     //         );

//     //     const current =
//     //         Number(
//     //             data?.DCI1
//     //         );


//     //     if (
//     //         !isValidReading(voltage, "voltage") ||
//     //         !isValidReading(current, "current")
//     //     ) {

//     //         return "--";
//     //     }


//     //     return (
//     //         voltage *
//     //         current
//     //     ).toFixed(2);
//     // };


//     // // =====================================================
//     // // SOLAR POWER
//     // //
//     // // PPOW = Watts
//     // // Convert to kW
//     // // =====================================================

//     // const getSolarPower = () => {

//     //     const power =
//     //         Number(
//     //             data?.PPOW
//     //         );


//     //     if (
//     //         !isValidReading(power, "powerW")
//     //     ) {

//     //         return "--";
//     //     }


//     //     return (
//     //         power
//     //     )
//     // };


//     // // =====================================================
//     // // TOTAL GENERATION
//     // // =====================================================

//     // const totalGeneration =
//     //     sanitizeReading(
//     //         getParameterValue("LKWH"),
//     //         "energyKWh"
//     //     );







//     // =====================================================
//     // DEVICE TYPE
//     // =====================================================

//     const deviceType =
//         Number(
//             data?.deviceType ??
//             data?.VD
//         );


//     // // =====================================================
//     // // GRID / AC POWER DISPLAY
//     // //
//     // // VD5:
//     // // Keep existing calculation for now.
//     // //
//     // // VD7:
//     // // APOW is apparent power from the inverter protocol.
//     // // =====================================================

//     // const getGridPower = () => {

//     //     // -------------------------------------------------
//     // // VD = 7
//     // // -------------------------------------------------

//     //     if (deviceType === 7) {

//     //         const apparentPower =
//     //             Number(
//     //                 data?.APOW
//     //             );


//     //         if (
//     //             !Number.isFinite(
//     //                 apparentPower
//     //             ) ||
//     //             apparentPower < 0
//     //         ) {
//     //             return "--";
//     //         }


//     //         return apparentPower.toFixed(2);
//     //     }


//     //     // -------------------------------------------------
//     // // VD = 5
//     // // Existing behaviour
//     // // -------------------------------------------------

//     //     const voltage =
//     //         Number(
//     //             data?.DCV1
//     //         );

//     //     const current =
//     //         Number(
//     //             data?.DCI1
//     //         );


//     //     if (
//     //         !isValidReading(
//     //             voltage,
//     //             "voltage"
//     //         ) ||
//     //         !isValidReading(
//     //             current,
//     //             "current"
//     //         )
//     //     ) {
//     //         return "--";
//     //     }


//     //     return (
//     //         voltage *
//     //         current
//     //     ).toFixed(2);
//     // };




//     const getPowerFlowValue = () => {

//         // =================================================
//         // VD = 7
//         //
//         // EXPW = export power
//         // =================================================

//         if (deviceType === 7) {

//             const apparentPower =
//                 Number(
//                     data?.EXPW
//                 );

//             if (
//                 !Number.isFinite(apparentPower) ||
//                 apparentPower < 0
//             ) {
//                 return "--";
//             }

//             return apparentPower.toFixed(2);
//         }


//         // =================================================
//         // VD = 5
//         //
//         // Preserve existing behaviour:
//         // DCV1 × DCI1
//         // =================================================

//         if (deviceType === 5) {

//             const voltage =
//                 Number(
//                     data?.DCV1
//                 );

//             const current =
//                 Number(
//                     data?.DCI1
//                 );

//             if (
//                 !isValidReading(
//                     voltage,
//                     "voltage"
//                 ) ||
//                 !isValidReading(
//                     current,
//                     "current"
//                 )
//             ) {
//                 return "--";
//             }

//             return (
//                 voltage *
//                 current
//             ).toFixed(2);
//         }


//         return "--";
//     };


//     // =====================================================
//     // SOLAR POWER
//     //
//     // VD5:
//     // PPOW
//     //
//     // VD7:
//     // DCP1 + DCP2
//     // =====================================================

//     const getSolarPower = () => {

//         // -------------------------------------------------
//         // VD = 7
//         // -------------------------------------------------

//         if (deviceType === 7) {

//             const dcp1 =
//                 Number(
//                     data?.DCP1
//                 );

//             const dcp2 =
//                 Number(
//                     data?.DCP2
//                 );


//             if (
//                 !Number.isFinite(dcp1) ||
//                 !Number.isFinite(dcp2) ||
//                 dcp1 < 0 ||
//                 dcp2 < 0
//             ) {
//                 return "--";
//             }


//             return (
//                 dcp1 +
//                 dcp2
//             ).toFixed(2);
//         }


//         // -------------------------------------------------
//         // VD = 5
//         // -------------------------------------------------

//         const power =
//             Number(
//                 data?.PPOW
//             );


//         if (
//             !isValidReading(
//                 power,
//                 "powerW"
//             )
//         ) {
//             return "--";
//         }


//         return power;
//     };


//     // =====================================================
//     // TOTAL GENERATION
//     //
//     // Context normalizes:
//     //
//     // VD5 -> LKWH + LKWL
//     // VD7 -> LKWH_H + LKWH_L
//     //
//     // into:
//     //
//     // data.cumulativeEnergy
//     // =====================================================

//     const totalGeneration =
//         sanitizeReading(
//             data?.cumulativeEnergy,
//             "energyKWh"
//         );
// console.log(
//     "RAW cumulativeEnergy:",
//     data?.cumulativeEnergy
// );

// console.log(
//     "SANITIZED totalGeneration:",
//     totalGeneration
// );
//     // =====================================================
//     // PAGE
//     // =====================================================

//     return (

//         <PageBackground>

//             <div
//                 style={{
//                     minHeight:
//                         "100vh",

//                     paddingBottom:
//                         "90px",

//                     fontFamily:
//                         "'Inter', sans-serif",

//                     width:
//                         "100%",

//                     boxSizing:
//                         "border-box",

//                     // "clip" instead of "hidden" so the sticky header
//                     // in DeviceInfo keeps working (see PageBackground).
//                     overflowX:
//                         "clip"
//                 }}
//             >


//                 {/* =================================================
//                     DEVICE SUMMARY
//                 ================================================= */}

//                 <DeviceInfo
//                     data={
//                         data
//                     }

//                     lastUpdated={
//                         lastUpdated
//                     }

//                     devices={
//                         devices
//                     }

//                     selectedDeviceId={
//                         selectedDeviceId
//                     }

//                     stickyTop={
//                         0
//                     }
//                 />


//                 {/* =================================================
//                     MAIN CONTENT
//                 ================================================= */}

//                 <div
//                     style={{
//                         width:
//                             "100%",

//                         maxWidth:
//                             520,

//                         margin:
//                             "0 auto",

//                         padding:
//                             "0 20px 20px",

//                         boxSizing:
//                             "border-box"
//                     }}
//                 >


//                     {/* =================================================
//                         POWER FLOW
//                     ================================================= */}

//                     <PowerFlowCard

//                         // dcPower={
//                         //     getDCPower()
//                         // }
//                         // gridPower={
//                         //     getGridPower()
//                         // }


//                         deviceType={
//                             deviceType
//                         }

//                         ist={
//                             data?.IST
//                         }

//                         powerFlowValue={
//                             getPowerFlowValue()
//                         }

//                         solarPower={
//                             getSolarPower()
//                         }

//                         st3={
//                             data?.ST3
//                         }

//                         stInterval={
//                             data?.STINTERVAL
//                         }

//                         lastUpdated={
//                             lastUpdated
//                         }

//                     />


//                     {/* =================================================
//                         GENERATION SUMMARY
//                     ================================================= */}

//                     <GenerationSummary

//                         energy={
//                             energy
//                         }

//                         total={
//                             totalGeneration
//                         }

//                     />


//                     {/* =================================================
//                         CUF SUMMARY
//                     ================================================= */}

//                     <CUFSummary

//                         cuf={
//                             cuf
//                         }

//                     />


//                     {/* =================================================
//                         GENERATION CHART
//                     ================================================= */}

//                     <GenerationChartCard

//                         data={
//                             data
//                         }

//                         chartMode={
//                             chartMode
//                         }

//                         setChartMode={
//                             setChartMode
//                         }

//                         chartData={
//                             chartData
//                         }

//                         chartMeta={
//                             chartMeta
//                         }


//                         // ---------------------------------------------
//                         // TODAY
//                         // ---------------------------------------------

//                         todayOffset={
//                             todayOffset
//                         }

//                         setTodayOffset={
//                             setTodayOffset
//                         }


//                         // ---------------------------------------------
//                         // WEEK
//                         // ---------------------------------------------

//                         weekOffset={
//                             weekOffset
//                         }

//                         setWeekOffset={
//                             setWeekOffset
//                         }


//                         // ---------------------------------------------
//                         // MONTH
//                         // ---------------------------------------------

//                         monthOffset={
//                             monthOffset
//                         }

//                         setMonthOffset={
//                             setMonthOffset
//                         }


//                         // ---------------------------------------------
//                         // YEAR
//                         // ---------------------------------------------

//                         yearOffset={
//                             yearOffset
//                         }

//                         setYearOffset={
//                             setYearOffset
//                         }


//                         // ---------------------------------------------
//                         // REFRESH
//                         // ---------------------------------------------

//                         refreshing={
//                             refreshing
//                         }

//                         handleRefreshEnergy={
//                             handleRefreshEnergy
//                         }

//                     />


//                     {/* =================================================
//                         CO2 SAVED / TREES PLANTED
//                     ================================================= */}


//                     <GenerationEcoCard
//                         totalGenerationKWh={
//                             totalGeneration
//                         }
//                     />


//                 </div>


//                 {/* =================================================
//                     FOOTER
//                 ================================================= */}

//                 <Footer
//                     data={
//                         data
//                     }
//                 />


//             </div>

//         </PageBackground>
//     );
// }









import {
    useEffect,
    useRef,
    useState
} from "react";

import { useInverter } from "../context/Context";

import Footer from "../components/Footer";
import DeviceInfo from "../components/DeviceInfo";
import PowerFlowCard from "../components/PowerFlowCard";
import GenerationSummary from "../components/GenerationSummary";
import CUFSummary from "../components/CUFSummary";
import GenerationChartCard from "../components/GenerationChartCard";
import GenerationEcoCard from "../components/GenerationEcoCard";
import PageBackground from "../components/PageBackground";

import {
    sanitizeReading,
    isValidReading
} from "../utils/sanitizeReading";


// =====================================================
// REFRESH CONFIGURATION
// =====================================================

const REFRESH_INTERVAL_MS = 60000;


// =====================================================
// HOME
// =====================================================

export default function Home() {

    // =====================================================
    // CONTEXT
    // =====================================================

    const {
        data,
        lastUpdated,

        energy,
        cuf,

        devices,
        selectedDeviceId,

        refreshEnergy,
        refreshLatest,

        chartData,
        chartMeta,
        fetchEnergyChart

    } = useInverter();


    // =====================================================
    // CHART STATE
    // =====================================================

    const [chartMode, setChartMode] =
        useState("today");

    const [refreshing, setRefreshing] =
        useState(false);

    const [todayOffset, setTodayOffset] =
        useState(0);

    const [weekOffset, setWeekOffset] =
        useState(0);

    const [monthOffset, setMonthOffset] =
        useState(0);

    const [yearOffset, setYearOffset] =
        useState(0);


    // =====================================================
    // CHART DEVICE AND REFRESH TRACKING
    // =====================================================

    const [chartDeviceId, setChartDeviceId] =
        useState(selectedDeviceId);

    const manualRefreshIdRef =
        useRef(0);

    const manualRefreshInProgressRef =
        useRef(false);


    // =====================================================
    // RESET CHART NAVIGATION WHEN DEVICE CHANGES
    // =====================================================

    useEffect(() => {

        // Invalidate any previous manual refresh.
        manualRefreshIdRef.current++;

        manualRefreshInProgressRef.current = false;

        setRefreshing(false);

        // Reset chart navigation.
        setChartMode("today");

        setTodayOffset(0);
        setWeekOffset(0);
        setMonthOffset(0);
        setYearOffset(0);

        // Mark chart navigation as belonging
        // to the newly selected device.
        setChartDeviceId(selectedDeviceId);

        return () => {

            // Invalidate manual refresh on device
            // change or component unmount.
            manualRefreshIdRef.current++;

            manualRefreshInProgressRef.current = false;

        };

    }, [
        selectedDeviceId
    ]);


    // =====================================================
    // CURRENT ACTIVE CHART OFFSET
    // =====================================================

    const activeOffset =

        chartMode === "today"
            ? todayOffset

            : chartMode === "week"
                ? weekOffset

                : chartMode === "month"
                    ? monthOffset

                    : chartMode === "year"
                        ? yearOffset

                        : 0;


    // =====================================================
    // FETCH CHART AND AUTO REFRESH
    // =====================================================

    useEffect(() => {

        if (
            !selectedDeviceId ||
            !fetchEnergyChart
        ) {
            return;
        }

        // Wait until chart navigation has been reset
        // for the newly selected device.
        //
        // This prevents unnecessary requests using
        // the previous device's period and offset.

        if (
            chartDeviceId !== selectedDeviceId
        ) {
            return;
        }

        // Initial fetch when device, period
        // or offset changes.

        fetchEnergyChart(
            chartMode,
            activeOffset
        );


        // Automatically refresh the currently
        // selected chart every 60 seconds.

        const intervalId = setInterval(() => {

            // Avoid overlapping with manual refresh.
            if (
                manualRefreshInProgressRef.current
            ) {
                return;
            }

            fetchEnergyChart(
                chartMode,
                activeOffset
            );

        }, REFRESH_INTERVAL_MS);


        // Stop the previous interval when device,
        // period or offset changes, or Home unmounts.

        return () => {

            clearInterval(intervalId);

        };

    }, [
        chartMode,
        activeOffset,
        selectedDeviceId,
        chartDeviceId,
        fetchEnergyChart
    ]);


    // =====================================================
    // MANUAL REFRESH
    // =====================================================

    const handleRefreshEnergy = async () => {

        if (
            !selectedDeviceId ||
            chartDeviceId !== selectedDeviceId ||
            manualRefreshInProgressRef.current
        ) {
            return;
        }

        // Unique identity for this manual refresh.
        const refreshId =
            ++manualRefreshIdRef.current;

        // Immediately prevent duplicate manual requests.
        manualRefreshInProgressRef.current = true;

        setRefreshing(true);

        try {

            // Refresh all dashboard values in parallel.

            await Promise.all([

                refreshLatest?.(),

                refreshEnergy?.(),

                fetchEnergyChart?.(
                    chartMode,
                    activeOffset
                )

            ]);

        } catch (err) {

            console.error(
                "Energy refresh failed:",
                err
            );

        } finally {

            // Only the currently active manual refresh
            // can reset the refresh button.
            //
            // An old device's refresh must not affect
            // the newly selected device.

            if (
                refreshId === manualRefreshIdRef.current
            ) {

                manualRefreshInProgressRef.current = false;

                setRefreshing(false);

            }

        }

    };


    // =====================================================
    // DEVICE TYPE
    // =====================================================

    const deviceType =
        Number(
            data?.deviceType ??
            data?.VD
        );


    // =====================================================
    // POWER FLOW VALUE
    // =====================================================

    const getPowerFlowValue = () => {

        // =================================================
        // VD = 7
        //
        // EXPW = export power
        // =================================================

        if (deviceType === 7) {

            const apparentPower =
                Number(
                    data?.EXPW
                );

            if (
                !Number.isFinite(apparentPower) ||
                apparentPower < 0
            ) {
                return "--";
            }

            return apparentPower.toFixed(2);

        }


        // =================================================
        // VD = 5
        //
        // Preserve existing behaviour:
        // DCV1 × DCI1
        // =================================================

        if (deviceType === 5) {

            const voltage =
                Number(
                    data?.DCV1
                );

            const current =
                Number(
                    data?.DCI1
                );

            if (
                !isValidReading(
                    voltage,
                    "voltage"
                ) ||
                !isValidReading(
                    current,
                    "current"
                )
            ) {
                return "--";
            }

            return (
                voltage *
                current
            ).toFixed(2);

        }

        return "--";

    };


    // =====================================================
    // SOLAR POWER
    //
    // VD5:
    // PPOW
    //
    // VD7:
    // DCP1 + DCP2
    // =====================================================

    const getSolarPower = () => {

        // -------------------------------------------------
        // VD = 7
        // -------------------------------------------------

        if (deviceType === 7) {

            const dcp1 =
                Number(
                    data?.DCP1
                );

            const dcp2 =
                Number(
                    data?.DCP2
                );

            if (
                !Number.isFinite(dcp1) ||
                !Number.isFinite(dcp2) ||
                dcp1 < 0 ||
                dcp2 < 0
            ) {
                return "--";
            }

            return (
                dcp1 +
                dcp2
            ).toFixed(2);

        }


        // -------------------------------------------------
        // VD = 5
        // -------------------------------------------------

        const power =
            Number(
                data?.PPOW
            );

        if (
            !isValidReading(
                power,
                "powerW"
            )
        ) {
            return "--";
        }

        return power;

    };


    // =====================================================
    // TOTAL GENERATION
    //
    // Context normalizes:
    //
    // VD5 -> LKWH + LKWL
    // VD7 -> LKWH_H + LKWH_L
    //
    // into:
    //
    // data.cumulativeEnergy
    // =====================================================

    const totalGeneration =
        sanitizeReading(
            data?.cumulativeEnergy,
            "energyKWh"
        );


    // =====================================================
    // PAGE
    // =====================================================

    return (

        <PageBackground>

            <div

                style={{

                    minHeight:
                        "100vh",

                    paddingBottom:
                        "90px",

                    fontFamily:
                        "'Inter', sans-serif",

                    width:
                        "100%",

                    boxSizing:
                        "border-box",

                    // "clip" instead of "hidden" so the
                    // sticky header in DeviceInfo works.

                    overflowX:
                        "clip"

                }}

            >


                {/* =================================================
                    DEVICE SUMMARY
                ================================================= */}

                <DeviceInfo

                    data={
                        data
                    }

                    lastUpdated={
                        lastUpdated
                    }

                    devices={
                        devices
                    }

                    selectedDeviceId={
                        selectedDeviceId
                    }

                    stickyTop={
                        0
                    }

                />


                {/* =================================================
                    MAIN CONTENT
                ================================================= */}

                <div

                    style={{

                        width:
                            "100%",

                        maxWidth:
                            520,

                        margin:
                            "0 auto",

                        padding:
                            "0 20px 20px",

                        boxSizing:
                            "border-box"

                    }}

                >


                    {/* =================================================
                        POWER FLOW
                    ================================================= */}

                    <PowerFlowCard

                        deviceType={
                            deviceType
                        }

                        ist={
                            data?.IST
                        }

                        powerFlowValue={
                            getPowerFlowValue()
                        }

                        solarPower={
                            getSolarPower()
                        }

                        st3={
                            data?.ST3
                        }

                        stInterval={
                            data?.STINTERVAL
                        }

                        lastUpdated={
                            lastUpdated
                        }

                    />


                    {/* =================================================
                        GENERATION SUMMARY
                    ================================================= */}
{/* 
                    <GenerationSummary

                        energy={
                            energy
                        }

                        total={
                            totalGeneration
                        }

                    />
 */}

 <GenerationSummary
    energy={energy}
    total={cumulativeEnergy}
    deviceType={data?.deviceType}
/>

                    {/* =================================================
                        CUF SUMMARY
                    ================================================= */}

                    <CUFSummary

                        cuf={
                            cuf
                        }

                    />


                    {/* =================================================
                        GENERATION CHART
                    ================================================= */}

                    <GenerationChartCard

                        data={
                            data
                        }

                        chartMode={
                            chartMode
                        }

                        setChartMode={
                            setChartMode
                        }

                        chartData={
                            chartData
                        }

                        chartMeta={
                            chartMeta
                        }


                        // ---------------------------------------------
                        // TODAY
                        // ---------------------------------------------

                        todayOffset={
                            todayOffset
                        }

                        setTodayOffset={
                            setTodayOffset
                        }


                        // ---------------------------------------------
                        // WEEK
                        // ---------------------------------------------

                        weekOffset={
                            weekOffset
                        }

                        setWeekOffset={
                            setWeekOffset
                        }


                        // ---------------------------------------------
                        // MONTH
                        // ---------------------------------------------

                        monthOffset={
                            monthOffset
                        }

                        setMonthOffset={
                            setMonthOffset
                        }


                        // ---------------------------------------------
                        // YEAR
                        // ---------------------------------------------

                        yearOffset={
                            yearOffset
                        }

                        setYearOffset={
                            setYearOffset
                        }


                        // ---------------------------------------------
                        // REFRESH
                        // ---------------------------------------------

                        refreshing={
                            refreshing
                        }

                        handleRefreshEnergy={
                            handleRefreshEnergy
                        }

                    />


                    {/* =================================================
                        CO2 SAVED / TREES PLANTED
                    ================================================= */}

                    <GenerationEcoCard

                        totalGenerationKWh={
                            totalGeneration
                        }

                    />

                </div>


                {/* =================================================
                    FOOTER
                ================================================= */}

                <Footer

                    data={
                        data
                    }

                />

            </div>

        </PageBackground>

    );

}
