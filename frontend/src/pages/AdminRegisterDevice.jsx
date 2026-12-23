// =====================================================
// REGISTER DEVICE
//
// A saved Data Logger starts to work only after it is registered.
// The admin picks the version and the solution once, chooses an
// Excel (its Data Loggers get ticked) or ticks them in the list, and
// registers them together.
// Before registering, a popup lists them once more. After it, those
// that were registered are listed at the top.
// Ticks stay when the admin searches or goes to another page.
// =====================================================

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, FileSpreadsheet } from "lucide-react";
import api from "../utils/api";
import CompanyLogo from "../components/CompanyLogo";
import ImeiInput from "../components/ImeiInput";
import LoggerTable from "../components/LoggerTable";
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

// In the list of the Data Loggers just registered
const REGISTERED_PER_PAGE = 10;

// In the popup, and in the list of those an Excel did not select
const CHECK_PER_PAGE = 5;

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

// Answer of /register/imeis -> Map of IMEI to serial number
function toSerials({ imeis, serials }) {
    return new Map(imeis.map((imei, i) => [imei, serials[i]]));
}

// The rows of the Excel that cannot be registered, each with a reason
// result = answer of the server, waiting = see toSerials()
function findNotSelected(result, waiting) {
    const notSelected = [];

    function add(items, group, reason) {
        for (const item of items) {
            notSelected.push({ ...item, group, reason: reason || item.reason });
        }
    }

    const notSaved = "Not saved yet";
    const noSerial = "Its serial number is not saved yet";
    const registered = "Already registered";

    add(result.insertedList, "notSaved", notSaved);
    add(result.serialFilledList, "notSaved", noSerial);
    add(result.conflictList, "wrong");
    add(
        result.existingList.filter((item) => !waiting.has(item.imei)),
        "registered",
        registered,
    );

    for (const item of result.invalidList) {
        const onlyImei = !item.serial && /^\d{15}$/.test(item.imei);

        if (!onlyImei) add([item], "wrong");
        else if (item.registered) add([item], "registered", registered);
        else if (!waiting.has(item.imei))
            add([item], "notSaved", "Not saved yet, or saved without a serial number");
    }

    return notSelected.sort((a, b) => a.row - b.row);
}

export default function AdminRegisterDevice() {
    const navigate = useNavigate();

    const [options, setOptions] = useState(null); // { waiting, serialMissing, versions, solutions }
    const [pair, setPair] = useState({ version: "", solution: "", deviceType: "" });

    // What to load. Setting a new object here loads it.
    const [request, setRequest] = useState({ search: "", page: 1 });
    const [finished, setFinished] = useState({ request: null, error: "" });
    const [list, setList] = useState({ loggers: [], total: 0, pages: 0 });
    const [text, setText] = useState(""); // in the search box

    const [selected, setSelected] = useState(new Map()); // IMEI -> serial number
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(""); // "" or what is going on
    const [sent, setSent] = useState(0); // while registering
    const [error, setError] = useState("");
    const [done, setDone] = useState(null); // just registered: { loggers, pair }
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
        setDone(null);
    }

    function toggle(imei, serial) {
        const newSelected = new Map(selected);
        if (!newSelected.delete(imei)) newSelected.set(imei, serial);

        changeSelected(newSelected);
    }

    // In the popup, which stays open while any are left
    function removeSelected(imei) {
        const newSelected = new Map(selected);
        newSelected.delete(imei);

        setSelected(newSelected);
        if (newSelected.size === 0) setConfirming(false);
    }

    // All that match the search, on the other pages too
    async function selectAll() {
        setBusy("selecting");
        setError("");

        try {
            const { data } = await api.get("/admin/register/imeis", {
                params: { search: request.search },
            });
            changeSelected(new Map([...selected, ...toSerials(data)]));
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
        changeSelected(new Map());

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

            const waiting = toSerials(data);
            const newSelected = new Map();

            // An Excel with only IMEIs is fine too: the serial is saved already
            const onlyImei = result.invalidList.filter((item) => !item.serial);
            for (const { imei } of [...result.existingList, ...onlyImei]) {
                if (waiting.has(imei)) newSelected.set(imei, waiting.get(imei));
            }

            changeSelected(newSelected);
            setExcel({
                fileName: file.name,
                found: newSelected.size,
                notSelected: findNotSelected(result, waiting),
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
        setSent(0);
        setError("");

        const result = await registerLoggers([...selected.keys()], pair, setSent);

        if (result.registered > 0) {
            window.scrollTo(0, 0); // the message is at the top
            setDone({ loggers: result.loggers, pair });
        }

        setExcel(null);
        setSelected(new Map(result.left.map((imei) => [imei, selected.get(imei)])));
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
                {done && <RegisteredLoggers done={done} onClose={() => setDone(null)} />}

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
                                    changeSelected(new Map());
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
                                                onChange={() => toggle(imei, serial)}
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

                            {selected.size > 0 && (
                                <button
                                    type="button"
                                    onClick={askToConfirm}
                                    disabled={busy !== ""}
                                    className={`${MAIN_BUTTON} w-full sm:w-auto`}
                                >
                                    Check and register {countLoggers(selected.size)}
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </main>

            {confirming && (
                <ConfirmRegister
                    selected={selected}
                    pair={pair}
                    registering={busy === "registering"}
                    sent={sent}
                    onRemove={removeSelected}
                    onRegister={register}
                    onClose={() => setConfirming(false)}
                />
            )}
        </div>
    );
}

// Popup before registering, because it cannot be undone. Lists the
// Data Loggers, and a wrong one can be removed here. A <dialog>
// keeps the keyboard inside it and closes with Esc by itself.
function ConfirmRegister({ selected, pair, registering, sent, onRemove, onRegister, onClose }) {
    const dialogRef = useRef(null);
    const cancelRef = useRef(null);

    const count = selected.size;
    const loggers = [...selected].map(([imei, serial]) => ({ imei, serial }));

    useEffect(() => {
        if (!dialogRef.current.open) dialogRef.current.showModal();
        cancelRef.current.focus(); // Enter by mistake registers nothing
    }, []);

    let buttonText = "Yes, register";
    if (registering) buttonText = "Registering...";
    if (registering && sent > 0)
        buttonText = `Registering ${sent.toLocaleString("en-IN")} of ${count.toLocaleString("en-IN")}...`;

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="confirm-title"
            aria-describedby="confirm-text"
            onCancel={(e) => registering && e.preventDefault()} // Esc
            onClose={onClose}
            className="m-auto box-border w-[calc(100%-32px)] max-w-2xl rounded-[18px] border-0 bg-white p-5 font-body text-ink backdrop:bg-black/60 md:p-6"
        >
            <h2 id="confirm-title" className="m-0 font-heading text-xl/snug font-extrabold">
                Register {countLoggers(count)}?
            </h2>

            <div id="confirm-text" className="mt-2 text-[15px]/normal">
                <p className="m-0 wrap-anywhere">With {describePair(pair)}.</p>
                <p className="mt-2 mb-0">
                    Please check the list. This cannot be undone, and their serial numbers get
                    locked.
                </p>
            </div>

            <div className="mt-4">
                <LoggerTable
                    loggers={loggers}
                    perPage={CHECK_PER_PAGE}
                    disabled={registering}
                    onRemove={onRemove}
                />
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-3">
                <button
                    ref={cancelRef}
                    type="button"
                    onClick={() => dialogRef.current.close()}
                    disabled={registering}
                    className={`${PLAIN_BUTTON} min-h-12`}
                >
                    Cancel
                </button>
                <button
                    type="button"
                    onClick={onRegister}
                    disabled={registering}
                    className={MAIN_BUTTON}
                >
                    {buttonText}
                </button>
            </div>
        </dialog>
    );
}

// The Data Loggers that were registered just now
function RegisteredLoggers({ done, onClose }) {
    const navigate = useNavigate();
    const { loggers, pair } = done;

    return (
        <section className="mb-4 rounded-xl bg-green-100 px-4 py-3 text-[15px]/normal text-green-950">
            <p role="status" className="mt-0 mb-3 font-semibold">
                {countLoggers(loggers.length)} registered with {describePair(pair)}.
            </p>

            <LoggerTable loggers={loggers} perPage={REGISTERED_PER_PAGE} />

            <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    onClick={() => navigate("/admin/devices")}
                    className={PLAIN_BUTTON}
                >
                    See devices
                </button>
                <button type="button" onClick={onClose} className={PLAIN_BUTTON}>
                    Close
                </button>
            </div>
        </section>
    );
}

// What was found in the Excel, and why the others are not selected
function ExcelResult({ excel }) {
    const navigate = useNavigate();
    const { fileName, found, notSelected } = excel;

    const count = (group) => notSelected.filter((item) => item.group === group).length;
    const registered = count("registered");
    const notSaved = count("notSaved");
    const wrong = count("wrong");

    const number = (value) => value.toLocaleString("en-IN");

    const others = [];
    if (registered > 0) others.push(`${number(registered)} already registered`);
    if (notSaved > 0) others.push(`${number(notSaved)} not saved yet`);
    if (wrong > 0) others.push(`${number(wrong)} with a mistake`);

    return (
        <div
            className={`mt-3 rounded-xl px-4 py-3 text-[15px]/normal wrap-anywhere ${
                found > 0 ? "bg-green-100 text-green-950" : "bg-amber-100 text-amber-950"
            }`}
        >
            <div role="status">
                <strong>
                    {countLoggers(found)} selected from {fileName}.
                </strong>
                {others.length > 0 && <div>Not selected: {others.join(", ")}.</div>}
            </div>

            {others.length > 0 && (
                <div className="mt-3">
                    <LoggerTable loggers={notSelected} perPage={CHECK_PER_PAGE} />
                </div>
            )}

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
