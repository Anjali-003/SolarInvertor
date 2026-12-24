// =====================================================
// ADMIN DEVICE CONTEXT
//
// Device context for the admin dashboard:
//   - reads "adminToken"
//   - calls /api/admin/...
//   - persists the selected device under "selectedAdminDevice"
// =====================================================

// import {
//     createContext,
//     useContext,
//     useEffect,
//     useState,
//     useCallback,
// } from "react";
import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";

const AdminDeviceContext = createContext(null);

const EMPTY_CHART_META = {
    key: null,
    status: "idle",
    total: null,
    unit: null,
    label: null,
    range: null,
};

// =====================================================
// METER READING
//
// Same rules as the user app (fetchLatest in Context.jsx).
// If a rule changes, change it in both.
// =====================================================

// The meter sends one big number in two 16-bit halves
function combineUint16(high, low) {
    const h = Number(high ?? -1);
    const l = Number(low ?? -1);

    if (!(h >= 0 && l >= 0)) return null; // missing, or -1 = no data
    return (h & 0xffff) * 65536 + (l & 0xffff);
}

// Total energy so far, in kWh. null = not available.
function getMeterReading(payload, deviceType) {
    if (deviceType === 7) return combineUint16(payload.LKWH_H, payload.LKWH_L);
    if (deviceType !== 5) return null;

    // VD5 reports one decimal place too high
    const reading = combineUint16(payload.LKWH, payload.LKWL);
    return reading === null ? null : reading / 10;
}

export function AdminDeviceProvider({ children }) {
    const [selectedDevice, setSelectedDevice] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("selectedAdminDevice") || "null");
        } catch (error) {
            console.error("Failed to read selected admin device:", error);

            return null;
        }
    });

    // Name, address, serial etc. as they are on the server now.
    // selectedDevice is a copy from when the list was opened, so
    // it goes stale when the user renames the plant.
    const [freshDevice, setFreshDevice] = useState(null);
    const { pathname } = useLocation();

    const [data, setData] = useState(null);

    const [lastUpdated, setLastUpdated] = useState(null);

    const [loading, setLoading] = useState(false);

    const [error, setError] = useState(null);

    const EMPTY_ENERGY = {
        today: 0,
        monthly: 0,
        yearly: 0,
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

    const [energy, setEnergy] = useState(EMPTY_ENERGY);

    const [energyCharts, setEnergyCharts] = useState(EMPTY_CHARTS);

    const [cuf, setCuf] = useState(EMPTY_CUF);

    // const [chartData, setChartData] = useState([]);

    // const [chartMeta, setChartMeta] = useState({
    //     total: null,
    //     unit: null,
    //     label: null,
    //     range: null,
    // });

    const [{ data: chartData, meta: chartMeta }, setChartState] = useState({
        data: [],
        meta: EMPTY_CHART_META,
    });

    const chartRequestIdRef = useRef(0);

    const activeChartKeyRef = useRef(null);

    const selectedChartImeiRef = useRef(String(selectedDevice?.imei ?? ""));

    const chartImei = String(selectedDevice?.imei ?? "");

    /*
     * ============================================================
     * FETCH LATEST DEVICE DATA
     * ============================================================
     */
    const fetchLatest = useCallback(async () => {
        if (!selectedDevice?.id) {
            setData(null);
            setLastUpdated(null);
            return;
        }

        const token = localStorage.getItem("adminToken");

        if (!token) {
            setError("Admin authentication token not found");
            return;
        }

        try {
            setLoading(true);
            setError(null);

            const res = await fetch(
                // `http://localhost:3000/api/admin/latest-message?imei=${selectedDevice.imei}`,
                // VPSCHANGE
                `/api/admin/latest-message?imei=${selectedDevice.imei}`,

                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                },
            );

            const json = await res.json();

            if (!res.ok) {
                throw new Error(json?.message || "Failed to fetch latest device data");
            }

            // null = this device has never sent any data
            if (!json) {
                setData(null);
                setLastUpdated(null);
                return;
            }

            // The readings are inside "payload". Pages read them
            // directly from data (data.VN, data.PPOW ...), the
            // same shape as in the user app's Context.jsx.
            const payload = json.payload || {};
            const deviceType = Number(json.device_type ?? payload.VD);

            setData({
                ...payload,
                deviceType,
                cumulativeEnergy: getMeterReading(payload, deviceType),
            });

            const createdAt = json.created_at;

            if (createdAt) {
                const normalizedCreatedAt = createdAt.includes("T")
                    ? createdAt
                    : createdAt.replace(" ", "T");

                const parsedDate = new Date(normalizedCreatedAt);

                if (!Number.isNaN(parsedDate.getTime())) {
                    setLastUpdated(parsedDate.toISOString());
                } else {
                    console.error("Invalid created_at received from API:", createdAt);
                    setLastUpdated(null);
                }
            } else {
                setLastUpdated(null);
            }
        } catch (err) {
            console.error("Admin latest device fetch failed:", err);

            setError(err?.message || "Failed to fetch device data");
        } finally {
            setLoading(false);
        }
    }, [selectedDevice]);

    const fetchEnergy = useCallback(async () => {
        if (!selectedDevice?.id) {
            setEnergy({
                ...EMPTY_ENERGY,
            });

            setEnergyCharts({
                ...EMPTY_CHARTS,
            });

            return;
        }

        const token = localStorage.getItem("adminToken");

        if (!token) {
            setEnergy({
                ...EMPTY_ENERGY,
            });

            setEnergyCharts({
                ...EMPTY_CHARTS,
            });

            return;
        }

        try {
            const res = await fetch(
                // `http://localhost:3000/api/admin/energy/summary?imei=${selectedDevice.imei}`,
                // VPSCHANGE
                `/api/admin/energy/summary?imei=${selectedDevice.imei}`,

                {
                    method: "GET",

                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                },
            );

            const json = await res.json();

            if (!res.ok) {
                throw new Error(json?.error || json?.message || "Failed to fetch admin energy");
            }

            setEnergy(
                json.energy || {
                    ...EMPTY_ENERGY,
                },
            );

            setEnergyCharts(
                json.charts || {
                    ...EMPTY_CHARTS,
                },
            );

            setCuf(
                json.cuf || {
                    ...EMPTY_CUF,
                },
            );
        } catch (err) {
            console.error("Admin energy fetch failed:", err);

            setEnergy({
                ...EMPTY_ENERGY,
            });

            setEnergyCharts({
                ...EMPTY_CHARTS,
            });

            setCuf({
                ...EMPTY_CUF,
            });
        }
    }, [selectedDevice]);

    /*
     * ============================================================
     * FETCH ENERGY CHART (today / week / month / year, with
     * offset navigation) — mirrors fetchEnergyChart in the
     * user-facing Context.jsx.
     * ============================================================
     */
    // const fetchEnergyChart = useCallback(
    //     async (period, offset = 0) => {

    //         if (!selectedDevice?.id) {
    //             setChartData([]);

    //             setChartMeta({
    //                 total: null,
    //                 unit: null,
    //                 label: null,
    //                 range: null,
    //             });

    //             return null;
    //         }

    //         const token = localStorage.getItem("adminToken");

    //         if (!token) {
    //             setChartData([]);
    //             return null;
    //         }

    //         try {
    //             const params = new URLSearchParams({
    //                 imei: selectedDevice.imei,
    //                 period: String(period),
    //                 offset: String(offset),
    //             });

    //             const res = await fetch(
    //                 // `http://localhost:3000/api/admin/energy/chart?${params.toString()}`,
    //                 // VPSCHANGE
    //                 `/api/admin/energy/chart?${params.toString()}`,

    //                 {
    //                     headers: {
    //                         Authorization: `Bearer ${token}`,
    //                     },
    //                 }
    //             );

    //             const result = await res.json();

    //             if (!res.ok) {
    //                 console.error(
    //                     "Admin chart API error:",
    //                     result
    //                 );

    //                 setChartData([]);

    //                 return null;
    //             }

    //             const nextChart = Array.isArray(result.chart)
    //                 ? result.chart
    //                 : [];

    //             setChartData(nextChart);

    //             setChartMeta({
    //                 total: result.total ?? null,
    //                 unit: result.unit ?? null,
    //                 label: result.label ?? null,
    //                 range: result.range ?? null,
    //             });

    //             return result;

    //         } catch (err) {
    //             console.error(
    //                 "Admin chart fetch failed:",
    //                 err
    //             );

    //             setChartData([]);

    //             return null;
    //         }
    //     },
    //     [selectedDevice]
    // );

    const fetchEnergyChart = useCallback(
        async (period, offset = 0) => {
            const imei = chartImei;

            if (selectedChartImeiRef.current !== imei || !/^\d{15}$/.test(imei)) {
                return null;
            }

            const key = `${imei}:${period}:${offset}`;

            const requestId = ++chartRequestIdRef.current;

            activeChartKeyRef.current = key;

            const isCurrent = () =>
                requestId === chartRequestIdRef.current &&
                selectedChartImeiRef.current === imei &&
                activeChartKeyRef.current === key;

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
                const token = localStorage.getItem("adminToken");

                if (!token) {
                    throw new Error("Admin authentication required");
                }

                const params = new URLSearchParams({
                    imei: String(imei),
                    period: String(period),
                    offset: String(offset),
                });

                const res = await fetch(`/api/admin/energy/chart?${params.toString()}`, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                });

                const result = await res.json();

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

                console.error("Admin chart fetch error:", err);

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
        [chartImei],
    );

    useEffect(() => {
        return () => {
            chartRequestIdRef.current++;
        };
    }, []);

    const refreshAll = useCallback(async () => {
        await Promise.all([fetchLatest(), fetchEnergy()]);
    }, [fetchLatest, fetchEnergy]);

    /*
     * ============================================================
     * FETCH WHEN DEVICE CHANGES
     * ============================================================
     */
    useEffect(() => {
        if (!selectedDevice?.id) {
            setData(null);
            setLastUpdated(null);
            setEnergy({
                ...EMPTY_ENERGY,
            });
            setEnergyCharts({
                ...EMPTY_CHARTS,
            });
            setCuf({
                ...EMPTY_CUF,
            });

            // setChartData([]);
            // setChartMeta({
            //     total: null,
            //     unit: null,
            //     label: null,
            //     range: null,
            // });

            setChartState({
                data: [],
                meta: { ...EMPTY_CHART_META },
            });

            setError(null);
            setLoading(false);

            return;
        }

        // Initial fetch

        fetchLatest();
        fetchEnergy();

        // Refresh every 60 seconds

        const interval = setInterval(() => {
            fetchLatest();
            fetchEnergy();
        }, 60000);

        return () => {
            clearInterval(interval);
        };
    }, [selectedDevice, fetchLatest, fetchEnergy]);

    /*
     * ============================================================
     * KEEP NAME, ADDRESS AND SERIAL FRESH
     *
     * Runs on every page change and every 60 seconds. On failure
     * the last known values stay on screen.
     * ============================================================
     */
    const selectedId = selectedDevice?.id;

    useEffect(() => {
        if (!selectedId) return;

        let cancelled = false;

        const fetchDevice = async () => {
            try {
                const token = localStorage.getItem("adminToken");
                const res = await fetch(`/api/admin/devices/${selectedId}/details`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok) return;

                const { device } = await res.json();
                if (!cancelled && device) setFreshDevice(device);
            } catch (err) {
                console.error("Admin device refresh failed:", err);
            }
        };

        fetchDevice();
        const interval = setInterval(fetchDevice, 60000);

        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [selectedId, pathname]);

    // Ignore it if it belongs to a previously opened device
    const currentDevice =
        freshDevice?.id === selectedId ? { ...selectedDevice, ...freshDevice } : selectedDevice;

    /*
     * ============================================================
     * HANDLE DEVICE CHANGE
     * ============================================================
     */
    // const handleSetSelectedDevice = useCallback((device) => {
    //     setSelectedDevice(device);
    
    const handleSetSelectedDevice = useCallback((device) => {
        selectedChartImeiRef.current = String(device?.imei ?? "");

        chartRequestIdRef.current++;

        activeChartKeyRef.current = null;

        setSelectedDevice(device);

        if (device) {
            localStorage.setItem("selectedAdminDevice", JSON.stringify(device));
        } else {
            localStorage.removeItem("selectedAdminDevice");
        }

        // Clear old device data immediately
        setData(null);
        setLastUpdated(null);

        setEnergy({
            ...EMPTY_ENERGY,
        });

        setEnergyCharts({
            ...EMPTY_CHARTS,
        });

        setCuf({
            ...EMPTY_CUF,
        });

        // setChartData([]);

        // setChartMeta({
        //     total: null,
        //     unit: null,
        //     label: null,
        //     range: null,
        // });

        setChartState({
            data: [],
            meta: { ...EMPTY_CHART_META },
        });

        setError(null);
    }, []);

    /*
     * ============================================================
     * CONTEXT VALUE
     * ============================================================
     */
    const value = {
        selectedDevice: currentDevice,

        setSelectedDevice: handleSetSelectedDevice,

        data,
        setData,

        energy,
        setEnergy,

        cuf,
        setCuf,

        energyCharts,
        setEnergyCharts,

        chartData,
        chartMeta,
        fetchEnergyChart,

        lastUpdated,
        setLastUpdated,

        loading,
        error,

        refresh: fetchLatest,

        refreshLatest: fetchLatest,

        refreshEnergy: fetchEnergy,

        refreshAll,
    };

    return <AdminDeviceContext.Provider value={value}>{children}</AdminDeviceContext.Provider>;
}

/*
 * ================================================================
 * CONSUMER HOOK
 * ================================================================
 */
export function useAdminDevice() {
    const context = useContext(AdminDeviceContext);

    if (!context) {
        throw new Error("useAdminDevice must be used inside AdminDeviceProvider");
    }

    return context;
}
