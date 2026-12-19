// =====================================================
// LOGGER LIST (Upload IMEI page)
//
// Every data logger in the factory list, with search. The
// "Serial missing" card shows only loggers without a serial
// number. Either list can be downloaded as an Excel.
// A serial number can be added or corrected right in the list.
// =====================================================

import { useEffect, useRef, useState } from "react";
import { Download, Search } from "lucide-react";
import api from "../utils/api";
import CountCard from "./CountCard";
import Pager from "./Pager";
import { AddSerialButton, EditButton } from "./RowButtons";
import SerialForm from "./SerialForm";

const SEARCH_DELAY_MS = 300;

const BUTTON =
    "cursor-pointer font-body text-[15px] font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark disabled:cursor-default disabled:opacity-50";

const DARK_BUTTON = `${BUTTON} inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border-0 bg-[#152232] px-4 text-white hover:bg-[#223042]`;

function findError(err) {
    if (err.response?.status === 401) return "Your login has expired. Please log in again.";

    return "Could not load Data Loggers. Check your connection and try again.";
}

export default function LoggerList() {
    const [stats, setStats] = useState(null); // { total, missing }
    const [text, setText] = useState(""); // in the search box

    // What to load. Setting a new object here loads it.
    const [request, setRequest] = useState({ search: "", missing: false, page: 1 });
    const [finished, setFinished] = useState({ request: null, error: "" });
    const [loggers, setLoggers] = useState([]);
    const [pages, setPages] = useState(0);

    const loading = finished.request !== request;
    const error = loading ? "" : finished.error;

    useEffect(() => {
        const controller = new AbortController();

        api.get("/admin/logger-stats", { signal: controller.signal })
            .then(({ data }) => setStats(data))
            .catch((err) => {
                if (!controller.signal.aborted) console.error("Logger stats failed:", err);
            });

        return () => controller.abort();
    }, []);

    // A new request cancels the old one, so a late answer to an
    // old search can never replace the new list
    useEffect(() => {
        const controller = new AbortController();

        api.get("/admin/loggers", { params: request, signal: controller.signal })
            .then(({ data }) => {
                setLoggers(data.loggers);
                setPages(data.pages);
                setFinished({ request, error: "" });
            })
            .catch((err) => {
                if (controller.signal.aborted) return;

                console.error("Logger list failed:", err);
                setFinished({ request, error: findError(err) });
            });

        return () => controller.abort();
    }, [request]);

    const searchTimer = useRef(null);

    useEffect(() => {
        return () => clearTimeout(searchTimer.current);
    }, []);

    function handleType(e) {
        const search = e.target.value;
        setText(search);

        clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(() => {
            setRequest((old) => ({ ...old, search, page: 1 }));
        }, SEARCH_DELAY_MS);
    }

    function showMissing(missing) {
        clearTimeout(searchTimer.current);
        setRequest({ search: text, missing, page: 1 });
    }

    // The logger stays in the list, so the admin sees what was saved
    function showSerial({ id, serial: oldSerial }, serial) {
        setLoggers((old) =>
            old.map((logger) => (logger.id === id ? { ...logger, serial } : logger)),
        );

        if (!oldSerial) {
            setStats((old) => old && { ...old, missing: old.missing - 1 });
        }
    }

    const topRef = useRef(null);

    function goToPage(page) {
        setRequest({ ...request, page });
        topRef.current.scrollIntoView(); // the buttons are below the list
    }

    return (
        <section
            ref={topRef}
            aria-label="Saved Data Loggers"
            className="rounded-[18px] bg-white p-4 text-ink md:p-6"
        >
            <div className="grid grid-cols-2 gap-3 md:max-w-120">
                <CountCard
                    title="All Data Loggers"
                    count={stats?.total}
                    color="bg-green-600"
                    selected={!request.missing}
                    onClick={() => showMissing(false)}
                />
                {/* Only old IMEIs can be without a serial. The card stays while
            its list is open, also after the last one is filled. */}
                {(stats?.missing > 0 || request.missing) && (
                    <CountCard
                        title="Serial missing"
                        count={stats?.missing}
                        color="bg-violet-500"
                        selected={request.missing}
                        onClick={() => showMissing(true)}
                    />
                )}
            </div>

            <DownloadExcel key={String(request.missing)} missing={request.missing} />

            <div className="relative mt-4">
                <Search
                    size={18}
                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-gray-500"
                    aria-hidden="true"
                />
                {/* text-base (16px): smaller text makes iPhones zoom in on tap */}
                <input
                    type="search"
                    autoComplete="off"
                    spellCheck={false}
                    aria-label="Search Data Loggers"
                    placeholder="IMEI or serial number"
                    value={text}
                    onChange={handleType}
                    className="box-border h-12 w-full rounded-xl border border-solid border-gray-300 bg-white pr-3 pl-10.5 font-body text-base text-ink placeholder:text-gray-500 focus:border-transparent focus:outline-2 focus:-outline-offset-1 focus:outline-amber-dark"
                />
            </div>

            {loggers.length > 0 && !error && (
                <div
                    className={`${COLUMNS} mt-4 hidden rounded-[10px] bg-gray-100 px-3 py-2.5 text-sm font-semibold text-soft sm:grid`}
                >
                    <span>IMEI</span>
                    <span>Serial Number</span>
                    <span>Status</span>
                    <span>Action</span>
                </div>
            )}

            {loggers.length > 0 && !error && (
                <ul
                    aria-busy={loading}
                    className={`m-0 list-none p-0 ${loading ? "opacity-50" : ""}`}
                >
                    {loggers.map((logger) => (
                        <LoggerRow
                            key={logger.id}
                            logger={logger}
                            onSerialSaved={(serial) => showSerial(logger, serial)}
                        />
                    ))}
                </ul>
            )}

            {loggers.length === 0 && !error && (
                <p role="status" className="mt-5 mb-2 text-[15px] text-soft">
                    {loading ? "Loading..." : "No Data Logger found."}
                </p>
            )}

            {error && (
                <div
                    role="alert"
                    className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-red-100 px-4 py-3 text-[15px]/normal font-semibold text-red-900"
                >
                    <span className="min-w-50 flex-1">{error}</span>
                    <button
                        type="button"
                        onClick={() => setRequest({ ...request })}
                        className={DARK_BUTTON}
                    >
                        Try again
                    </button>
                </div>
            )}

            {!error && (
                <div className="mt-4">
                    <Pager
                        page={request.page}
                        pages={pages}
                        disabled={loading}
                        onChange={goToPage}
                    />
                </div>
            )}
        </section>
    );
}

// Same on the headings and the rows, so that they line up
const COLUMNS = "gap-x-4 sm:grid-cols-[minmax(10rem,2fr)_3fr_7rem_4rem]";

// On phones there are no headings, so the names are in the row
const PHONE_LABEL = "block text-sm/normal font-normal text-gray-500 sm:hidden";

function LoggerRow({ logger, onSerialSaved }) {
    const [open, setOpen] = useState(false);
    const { imei, serial, registered } = logger;

    return (
        // On phones the serial number has its own line, so the form fits
        <li
            className={`${COLUMNS} grid grid-cols-[1fr_auto] items-center border-0 border-t border-solid border-line py-3 text-[15px]/normal first:border-t-0 sm:px-3`}
        >
            <div className="font-semibold tabular-nums">
                <span className={PHONE_LABEL}>IMEI</span>
                {imei}
            </div>

            <div
                className={`${open ? "col-span-2" : ""} row-start-2 min-w-0 text-soft wrap-anywhere sm:col-span-1 sm:col-start-2 sm:row-start-1`}
            >
                <span className={PHONE_LABEL}>Serial number</span>
                {open && (
                    <SerialForm
                        imei={imei}
                        serial={serial}
                        onSaved={onSerialSaved}
                        onClose={() => setOpen(false)}
                    />
                )}
                {!open && (serial || <AddSerialButton imei={imei} onClick={() => setOpen(true)} />)}
            </div>

            <span
                className={`text-right text-sm font-semibold sm:col-start-3 sm:text-left ${
                    registered ? "text-green-800" : "text-gray-500"
                }`}
            >
                {registered ? "Registered" : "Not registered"}
            </span>

            {/* A registered one is in use, so its serial number stays */}
            {!open && serial && (
                <div className="col-start-2 row-start-2 text-right sm:col-start-4 sm:row-start-1 sm:text-left">
                    {registered ? (
                        <span
                            className="text-sm text-gray-500"
                            title="A registered Data Logger cannot be edited"
                        >
                            Locked
                        </span>
                    ) : (
                        <EditButton imei={imei} onClick={() => setOpen(true)} />
                    )}
                </div>
            )}
        </li>
    );
}

// =====================================================
// EXCEL OF ALL LOGGERS, OR OF THOSE WITHOUT A SERIAL NUMBER
// A plain link cannot send the admin login, so the file is
// loaded first and then saved.
// =====================================================

function DownloadExcel({ missing }) {
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    async function download() {
        setBusy(true);
        setFailed(false);

        try {
            const { data } = await api.get("/admin/loggers/excel", {
                params: { missing },
                responseType: "blob",
            });

            const link = document.createElement("a");
            link.href = URL.createObjectURL(data);
            link.download = missing ? "data-loggers-serial-missing.xlsx" : "data-loggers-all.xlsx";
            link.click();

            // Later, so the browser has started saving the file
            setTimeout(() => URL.revokeObjectURL(link.href), 10000);
        } catch (err) {
            console.error("Loggers download failed:", err);
            setFailed(true);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2.5">
            <p className="m-0 min-w-60 flex-1 text-[15px]/normal text-soft">
                {missing
                    ? "Fill column B with the serial numbers, then upload the same file in the Upload Excel tab."
                    : "Need an Excel? Download the latest list from here, not an old file."}
            </p>
            <button type="button" onClick={download} disabled={busy} className={DARK_BUTTON}>
                <Download size={18} aria-hidden="true" />
                {busy
                    ? "Preparing..."
                    : missing
                      ? "Download these Data Loggers"
                      : "Download all Data Loggers"}
            </button>
            {failed && (
                <p role="alert" className="m-0 w-full text-sm font-semibold text-red-700">
                    The Excel could not be downloaded. Please try again.
                </p>
            )}
        </div>
    );
}
