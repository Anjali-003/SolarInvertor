// =====================================================
// REGISTER DEVICE
//
// A saved Data Logger starts to work only after it is registered.
// The admin picks the version and the solution once, chooses an
// Excel (its Data Loggers get ticked) or ticks them in the list, and
// registers them together.
// Ticks stay when the admin searches or goes to another page.
// =====================================================

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, FileSpreadsheet } from "lucide-react";
import api from "../utils/api";
import CompanyLogo from "../components/CompanyLogo";
import ImeiInput from "../components/ImeiInput";
import Pager from "../components/Pager";
import RegisterFields from "../components/RegisterFields";
import SolarPanelBackground from "../components/SolarPanelBackground";
import { findFileError, findUploadError, postExcel } from "../utils/loggerExcel";
import {
    countLoggers,
    describePair,
    findError,
    findMissing,
    registerLoggers,
} from "../utils/registerLoggers";

const SEARCH_DELAY_MS = 300;

const BUTTON =
    "cursor-pointer font-body focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark disabled:cursor-default disabled:opacity-60";

const MAIN_BUTTON = `${BUTTON} min-h-12 rounded-xl border-0 bg-amber px-6 text-base font-bold text-ink enabled:hover:bg-amber-400`;

const PLAIN_BUTTON = `${BUTTON} min-h-11 rounded-[10px] border border-solid border-gray-300 bg-white px-4 text-[15px] font-semibold text-ink enabled:hover:border-amber`;

const LINK_BUTTON = `${BUTTON} min-h-11 border-0 bg-transparent px-1 text-[15px] font-semibold text-violet-700 underline`;

// Same on the headings and the rows, so that they line up
const COLUMNS = "grid grid-cols-[1.5rem_1fr] items-center gap-x-4 sm:grid-cols-[1.5rem_1fr_1fr]";

const SEARCH_STYLE = {
    height: 48,
    padding: "0 44px 0 14px",
    borderRadius: 12,
    border: "1px solid #D1D5DB",
    background: "#FFFFFF",
    color: "#1A1A1A",
    fontSize: 16,
    fontFamily: "'Inter', sans-serif",
};

export default function AdminRegisterDevice() {
    const navigate = useNavigate();

    const [options, setOptions] = useState(null); // { waiting, serialMissing, versions, solutions }
    const [pair, setPair] = useState({ version: "", solution: "", deviceType: "" });

    // What to load. Setting a new object here loads it.
    const [request, setRequest] = useState({ search: "", page: 1 });
    const [finished, setFinished] = useState({ request: null, error: "" });
    const [list, setList] = useState({ loggers: [], total: 0, pages: 0 });
    const [text, setText] = useState(""); // in the search box

    const [selected, setSelected] = useState(new Set()); // IMEIs
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(""); // "" or what is going on
    const [error, setError] = useState("");
    const [done, setDone] = useState("");
    const [excel, setExcel] = useState(null); // see readExcel()

    const searchTimer = useRef(null);
    const listRef = useRef(null);
    const fileInputRef = useRef(null);

    const loading = finished.request !== request;
    const listError = loading ? "" : finished.error;

    useEffect(() => {
        return () => clearTimeout(searchTimer.current);
    }, []);

    // A new request cancels the old one, so a late answer to an old
    // search can never replace the new list
    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;

        Promise.all([
            api.get("/admin/register/loggers", { params: request, signal }),
            api.get("/admin/register/options", { signal }),
        ])
            .then(([loggers, newOptions]) => {
                setList(loggers.data);
                setOptions(newOptions.data);
                setFinished({ request, error: "" });
            })
            .catch((err) => {
                if (signal.aborted) return;

                console.error("Waiting loggers failed:", err);
                setFinished({ request, error: findError(err) });
            });

        return () => controller.abort();
    }, [request]);

    function handleSearch(e) {
        const search = e.target.value;
        setText(search);

        clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(() => {
            setRequest({ search, page: 1 });
        }, SEARCH_DELAY_MS);
    }

    function goToPage(page) {
        setRequest({ ...request, page });
        listRef.current.scrollIntoView(); // the buttons are below the list
    }

    function changeSelected(newSelected) {
        setSelected(newSelected);
        setConfirming(false);
        setError("");
        setDone("");
    }

    function toggle(imei) {
        const newSelected = new Set(selected);
        if (!newSelected.delete(imei)) newSelected.add(imei);

        changeSelected(newSelected);
    }

    // All that match the search, on the other pages too
    async function selectAll() {
        setBusy("selecting");
        setError("");

        try {
            const { data } = await api.get("/admin/register/imeis", {
                params: { search: request.search },
            });
            changeSelected(new Set([...selected, ...data.imeis]));
        } catch (err) {
            setError(findError(err));
        } finally {
            setBusy("");
        }
    }

    // Ticks the Data Loggers of an Excel. The server only checks the
    // file, nothing is saved.
    async function readExcel(e) {
        const file = e.target.files[0];
        e.target.value = ""; // choosing the same file again also fires onChange
        if (!file) return;

        setExcel(null);
        changeSelected(new Set());

        const fileError = findFileError(file);
        if (fileError) {
            setError(fileError);
            return;
        }

        setBusy("reading");

        try {
            const [result, { data }] = await Promise.all([
                postExcel(file, false, {}),
                api.get("/admin/register/imeis"),
            ]);

            const waiting = new Set(data.imeis);
            // An Excel with only IMEIs is fine too: the serial is saved already
            const onlyImei = result.invalidList.filter((item) => !item.serial);
            const found = [...result.existingList, ...onlyImei].filter((item) =>
                waiting.has(item.imei),
            );
            const imeis = new Set(found.map((item) => item.imei));

            changeSelected(imeis);
            setExcel({
                fileName: file.name,
                found: imeis.size,
                registered: result.existingList.filter((item) => !waiting.has(item.imei)).length,
                notSaved: result.insertedList.length + result.serialFilledList.length,
                wrong:
                    result.conflictList.length +
                    result.invalidList.length -
                    onlyImei.filter((item) => waiting.has(item.imei)).length,
            });
        } catch (err) {
            setError(findUploadError(err));
        } finally {
            setBusy("");
        }
    }

    function askToConfirm() {
        const missing = findMissing(pair, options?.solutions || []);
        setError(missing);
        setConfirming(missing === "");
    }

    async function register() {
        setBusy("registering");
        setError("");

        const result = await registerLoggers([...selected], pair);

        if (result.registered > 0) {
            window.scrollTo(0, 0); // the message is at the top
            setDone(`${countLoggers(result.registered)} registered with ${describePair(pair)}.`);
        }

        setExcel(null);
        setSelected(new Set(result.left));
        setError(result.error);
        setBusy("");
        setConfirming(false);
        setText("");
        setRequest({ search: "", page: 1 });
    }

    return (
        <div className="isolate min-h-screen bg-[#111926] font-body text-white">
            <SolarPanelBackground />

            <header className="mx-auto box-border flex max-w-275 items-center gap-2 px-4 pt-[calc(14px+env(safe-area-inset-top))]">
                <button
                    type="button"
                    className={`${BUTTON} -ml-2.5 grid size-11 shrink-0 place-items-center rounded-full border-0 bg-transparent p-0 text-white hover:bg-white/10`}
                    onClick={() => navigate("/admin")}
                    aria-label="Back to admin home"
                >
                    <ArrowLeft size={22} />
                </button>

                <h1 className="m-0 flex-1 font-heading text-2xl/[1.2] font-extrabold">
                    Register Device
                </h1>

                <CompanyLogo />
            </header>

            <main className="mx-auto box-border max-w-275 px-4 pt-5 pb-[calc(32px+env(safe-area-inset-bottom))]">
                {done && (
                    <div
                        role="status"
                        className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-green-100 px-4 py-3 text-[15px]/normal font-semibold text-green-900"
                    >
                        <span className="min-w-50 flex-1">{done}</span>
                        <button
                            type="button"
                            onClick={() => navigate("/admin/devices")}
                            className={PLAIN_BUTTON}
                        >
                            See devices
                        </button>
                    </div>
                )}

                <div className="rounded-[18px] bg-white p-4 text-ink md:p-6">
                    <StepHeading number="1" title="Version and solution" />

                    {options && (
                        <RegisterFields
                            pair={pair}
                            versions={options.versions}
                            solutions={options.solutions}
                            disabled={busy !== ""}
                            onChange={(newPair) => {
                                setPair(newPair);
                                setConfirming(false);
                            }}
                        />
                    )}

                    <div ref={listRef} className="mt-8">
                        <StepHeading number="2" title="Select Data Loggers" />
                    </div>

                    <p className="mt-1.5 mb-3 text-[15px]/normal text-soft">
                        {options && `${countLoggers(options.waiting)} waiting to be registered.`}
                        {options?.serialMissing > 0 &&
                            ` ${options.serialMissing.toLocaleString("en-IN")} more without a serial number. Add it in Upload IMEI first.`}
                    </p>

                    <button
                        type="button"
                        onClick={() => fileInputRef.current.click()}
                        disabled={busy !== ""}
                        className={`${MAIN_BUTTON} inline-flex w-full items-center justify-center gap-2 sm:w-auto`}
                    >
                        <FileSpreadsheet size={20} aria-hidden="true" />
                        {busy === "reading" ? "Reading the Excel..." : "Choose Excel"}
                    </button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xlsx"
                        onChange={readExcel}
                        hidden
                    />
                    <p className="mt-1.5 mb-0 text-sm/normal text-soft">
                        All its Data Loggers get selected. IMEI in column A, like in Upload IMEI.
                    </p>

                    {excel && <ExcelResult excel={excel} />}

                    <p className="mt-5 mb-2 text-[15px] font-semibold">Or select from the list</p>

                    <ImeiInput
                        value={text}
                        onChange={handleSearch}
                        placeholder="Search or scan: IMEI or serial number"
                        inputMode="text"
                        maxLength={50}
                        inputStyle={SEARCH_STYLE}
                    />

                    <div className="mt-2 flex min-h-11 flex-wrap items-center gap-x-5">
                        {list.total > 0 && !listError && (
                            <button
                                type="button"
                                onClick={selectAll}
                                disabled={busy !== "" || loading}
                                className={LINK_BUTTON}
                            >
                                Select all {list.total.toLocaleString("en-IN")}
                                {request.search && " found"}
                            </button>
                        )}
                        {selected.size > 0 && (
                            <button
                                type="button"
                                onClick={() => {
                                    setExcel(null);
                                    changeSelected(new Set());
                                }}
                                disabled={busy !== ""}
                                className={LINK_BUTTON}
                            >
                                Clear selection
                            </button>
                        )}
                    </div>

                    {list.loggers.length > 0 && !listError && (
                        <>
                            <div
                                className={`${COLUMNS} rounded-[10px] bg-gray-100 px-3 py-2.5 text-sm font-semibold text-soft`}
                            >
                                <span />
                                <span>
                                    IMEI<span className="sm:hidden"> and Serial Number</span>
                                </span>
                                <span className="hidden sm:inline">Serial Number</span>
                            </div>

                            <ul
                                aria-busy={loading}
                                className={`m-0 list-none p-0 ${loading ? "opacity-50" : ""}`}
                            >
                                {list.loggers.map(({ imei, serial }) => (
                                    <li
                                        key={imei}
                                        className="border-0 border-t border-solid border-line first:border-t-0"
                                    >
                                        <label
                                            className={`${COLUMNS} min-h-12 cursor-pointer px-3 py-2 text-[15px]/normal hover:bg-amber/10`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selected.has(imei)}
                                                onChange={() => toggle(imei)}
                                                disabled={busy !== ""}
                                                className="m-0 size-5 cursor-pointer accent-amber-dark"
                                            />
                                            <span className="font-semibold tabular-nums">
                                                {imei}
                                            </span>
                                            <span className="col-start-2 text-soft wrap-anywhere sm:col-start-3">
                                                {serial}
                                            </span>
                                        </label>
                                    </li>
                                ))}
                            </ul>

                            <div className="mt-3">
                                <Pager
                                    page={request.page}
                                    pages={list.pages}
                                    disabled={loading || busy !== ""}
                                    onChange={goToPage}
                                />
                            </div>
                        </>
                    )}

                    {list.loggers.length === 0 && !listError && (
                        <p role="status" className="my-3 text-[15px]/normal text-soft">
                            {loading && "Loading..."}
                            {!loading && !request.search && "All Data Loggers are registered."}
                            {!loading &&
                                request.search &&
                                "Not found here. It is already registered, has no serial number, or is not saved in Upload IMEI yet."}
                        </p>
                    )}

                    {listError && (
                        <div
                            role="alert"
                            className="my-3 flex flex-wrap items-center gap-3 rounded-xl bg-red-100 px-4 py-3 text-[15px]/normal font-semibold text-red-900"
                        >
                            <span className="min-w-50 flex-1">{listError}</span>
                            <button
                                type="button"
                                onClick={() => setRequest({ ...request })}
                                className={PLAIN_BUTTON}
                            >
                                Try again
                            </button>
                        </div>
                    )}

                    {/* Stays at the bottom of the screen while the list is long */}
                    {(selected.size > 0 || error) && (
                        <div className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] -mx-4 mt-4 -mb-4 rounded-b-[18px] border-0 border-t border-solid border-gray-300 bg-white px-4 py-3 md:bottom-0 md:-mx-6 md:-mb-6 md:px-6">
                            {error && (
                                <p
                                    role="alert"
                                    className="mt-0 mb-2 text-[15px]/normal font-semibold text-red-700"
                                >
                                    {error}
                                </p>
                            )}

                            {selected.size > 0 && !confirming && (
                                <button
                                    type="button"
                                    onClick={askToConfirm}
                                    disabled={busy !== ""}
                                    className={`${MAIN_BUTTON} w-full sm:w-auto`}
                                >
                                    Register {countLoggers(selected.size)}
                                </button>
                            )}

                            {selected.size > 0 && confirming && (
                                <div className="flex flex-wrap items-center gap-3">
                                    <p className="m-0 min-w-60 flex-1 text-[15px]/normal">
                                        <strong>
                                            Register {countLoggers(selected.size)} with{" "}
                                            {describePair(pair)}?
                                        </strong>{" "}
                                        This cannot be undone, and their serial numbers get locked.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={register}
                                        disabled={busy !== ""}
                                        className={MAIN_BUTTON}
                                    >
                                        {busy === "registering"
                                            ? "Registering..."
                                            : "Yes, register"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setConfirming(false)}
                                        disabled={busy !== ""}
                                        className={PLAIN_BUTTON}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

// What was found in the Excel, and why the others are not selected
function ExcelResult({ excel }) {
    const navigate = useNavigate();
    const { fileName, found, registered, notSaved, wrong } = excel;
    const number = (value) => value.toLocaleString("en-IN");

    const others = [];
    if (registered > 0) others.push(`${number(registered)} already registered`);
    if (notSaved > 0) others.push(`${number(notSaved)} not saved yet`);
    if (wrong > 0) others.push(`${number(wrong)} not saved or with a mistake`);

    return (
        <div
            role="status"
            className={`mt-3 rounded-xl px-4 py-3 text-[15px]/normal wrap-anywhere ${
                found > 0 ? "bg-green-100 text-green-950" : "bg-amber-100 text-amber-950"
            }`}
        >
            <strong>
                {countLoggers(found)} selected from {fileName}.
            </strong>
            {others.length > 0 && <div>Not selected: {others.join(", ")}.</div>}

            {notSaved + wrong > 0 && (
                <button
                    type="button"
                    onClick={() => navigate("/admin/upload-imei")}
                    className={LINK_BUTTON}
                >
                    Save them in Upload IMEI
                </button>
            )}
        </div>
    );
}

function StepHeading({ number, title }) {
    return (
        <h2 className="m-0 flex items-center gap-2.5 font-heading text-lg/tight font-extrabold">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#152232] text-sm text-white">
                {number}
            </span>
            {title}
        </h2>
    );
}
