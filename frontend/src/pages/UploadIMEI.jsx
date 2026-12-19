// =====================================================
// UPLOAD IMEI
//
// Admin uploads an Excel of data loggers: column A = IMEI,
// column B = serial number. Choosing a file only checks it.
// The admin looks at the rows, can correct them right there,
// then saves the good ones.
//
// Only one thing is on the screen at a time: the two steps,
// then the result in their place. The other tabs add a few loggers
// without an Excel, and list all saved loggers.
// =====================================================

import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, FileSpreadsheet, Upload } from "lucide-react";
import api from "../utils/api";
import logo from "../assets/logo.png";
import emptyExcel from "../assets/logger-upload-sample.xlsx?url";
import AddLoggers from "../components/AddLoggers";
import CountCard from "../components/CountCard";
import LoggerList from "../components/LoggerList";
import Pager from "../components/Pager";
import ResultRow, { ResultHeadings } from "../components/ResultRow";
import SolarPanelBackground from "../components/SolarPanelBackground";
import UndoUpload from "../components/UndoUpload";

// Same limit as server/src/middleware/uploadExcel.js
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// A file can have thousands of rows. Drawing all of them at once
// makes the page hang.
const ROWS_PER_PAGE = 50;

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const BUTTON =
    "cursor-pointer font-body focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark";

const SAVE_BUTTON = `${BUTTON} min-h-12 w-full rounded-xl border-0 bg-amber px-6 text-base font-bold text-ink hover:bg-amber-400 disabled:cursor-wait disabled:opacity-70 sm:w-auto`;

const PLAIN_BUTTON = `${BUTTON} inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-solid border-gray-300 bg-white px-4 text-[15px] font-semibold text-ink no-underline hover:border-amber disabled:cursor-wait disabled:opacity-60`;

const CARD = "rounded-[18px] bg-white p-4 text-ink md:p-6";

const TABS = [
    { key: "upload", label: "Upload Excel" },
    { key: "byHand", label: "Add Manually" },
    { key: "saved", label: "Saved Data Loggers" },
];

const SAMPLE_ROWS = [
    ["860000000000011", "SSGS01K2600001"],
    ["860000000000029", "SSGS01K2600002"],
    ["860000000000037", "SSGS01K2600003"],
];

// =====================================================
// HELPERS
// =====================================================

// Why this file cannot be uploaded, or "" if it is fine
function findFileError(file) {
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
        return "Only .xlsx files are allowed. Please save the file as .xlsx and upload again.";
    }

    if (file.size > MAX_FILE_SIZE) {
        return "Maximum file size is 5 MB.";
    }

    return "";
}

function findUploadError(err) {
    // The browser also refuses to send a file that was edited after it was chosen
    if (!err.response) {
        return "Unable to connect to server. If you changed the file, choose it again.";
    }

    if (err.response.status === 401) return "Your login has expired. Please log in again.";

    return err.response.data?.error || "Upload failed.";
}

// plural(1, "row") -> "1 row", plural(5, "row") -> "5 rows"
function plural(count, word) {
    return `${count.toLocaleString("en-IN")} ${word}${count === 1 ? "" : "s"}`;
}

// =====================================================
// PAGE
// =====================================================

export default function UploadIMEI() {
    const navigate = useNavigate();

    const [tab, setTab] = useState("upload");
    const [file, setFile] = useState(null);
    const [dragging, setDragging] = useState(false);
    const [busy, setBusy] = useState(""); // "", "checking", "correcting" or "saving"
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);
    // Rows corrected here before saving: { [Excel row]: { imei, serial } }
    const [corrections, setCorrections] = useState({});
    const [undone, setUndone] = useState(null); // { removed, cleared, kept }
    const fileInputRef = useRef(null);

    function chooseFile(newFile) {
        if (!newFile || busy) return;

        const fileError = findFileError(newFile);

        setUndone(null);
        setError(fileError);
        setFile(fileError ? null : newFile);
        setResult(null);

        // {} = corrections of the file before this one do not count
        if (!fileError) sendFile(newFile, false, {});
    }

    function finishUndo(counts) {
        setFile(null);
        setResult(null);
        setError("");
        setUndone(counts);
    }

    // Opens the file window. If it is closed without choosing a file,
    // the page stays as it is.
    function openFileWindow() {
        fileInputRef.current.click();
    }

    function handleInput(e) {
        chooseFile(e.target.files[0]);

        // So that choosing the same file again also fires onChange
        e.target.value = "";
    }

    function handleDrop(e) {
        e.preventDefault();
        setDragging(false);
        chooseFile(e.dataTransfer.files[0]);
    }

    async function postFile(excelFile, save, rowCorrections) {
        const formData = new FormData();
        formData.append("corrections", JSON.stringify(rowCorrections));
        formData.append("file", excelFile);

        const { data } = await api.post("/admin/upload-imei", formData, { params: { save } });

        return { ...data, fileName: excelFile.name };
    }

    // save = false: the server only checks the file
    async function sendFile(excelFile, save, rowCorrections) {
        setBusy(save ? "saving" : "checking");
        setError("");

        try {
            const data = await postFile(excelFile, save, rowCorrections);

            setCorrections(rowCorrections);
            setResult({ ...data, receivedAt: Date.now() });
            if (save) setFile(null);
        } catch (err) {
            setError(findUploadError(err));
        } finally {
            setBusy("");
        }
    }

    // Checks the whole file again with this row corrected, because
    // one row can also decide if another row is fine.
    // Returns an error text, or "" if the check worked.
    async function correctRow(row, values) {
        const rowCorrections = { ...corrections, [row]: values };

        setBusy("correcting");

        try {
            const data = await postFile(file, false, rowCorrections);

            setCorrections(rowCorrections);
            // Same receivedAt: the open list and page stay as they are
            setResult((old) => ({ ...data, receivedAt: old.receivedAt, correctedRow: row }));
            return "";
        } catch (err) {
            return findUploadError(err);
        } finally {
            setBusy("");
        }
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
                    Upload IMEI
                </h1>

                <img
                    src={logo}
                    alt="Company logo"
                    className="h-9 w-19 rounded-lg bg-white object-contain p-1"
                />
            </header>

            <main className="mx-auto box-border max-w-275 px-4 pt-5 pb-[calc(32px+env(safe-area-inset-bottom))]">
                <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-white/10 p-1 sm:inline-grid">
                    {TABS.map(({ key, label }) => (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={tab === key}
                            onClick={() => setTab(key)}
                            className={`${BUTTON} min-h-11 rounded-[10px] border-0 px-2 text-sm/tight font-semibold sm:px-5 sm:text-[15px] ${
                                tab === key
                                    ? "bg-white text-ink"
                                    : "bg-transparent text-white hover:bg-white/10"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {/* Only hidden, so that typed rows and the undo button are
            still there after a look at another tab */}
                <div hidden={tab !== "byHand"}>
                    <AddLoggers visible={tab === "byHand"} />
                </div>

                {tab === "saved" && <LoggerList />}

                {tab === "upload" && undone && <UndoneMessage undone={undone} />}

                {tab === "upload" && !file && !result && (
                    <div className={`${CARD} grid grid-cols-1 gap-8 md:grid-cols-2`}>
                        <PrepareStep />

                        <section className="flex flex-col">
                            <StepHeading number="2" title="Choose the Excel file" />

                            <label
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setDragging(true);
                                }}
                                onDragLeave={() => setDragging(false)}
                                onDrop={handleDrop}
                                className={`mt-4 flex flex-1 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-8 text-center focus-within:border-amber-dark hover:border-amber ${
                                    dragging
                                        ? "border-amber bg-amber/20"
                                        : "border-gray-300 bg-gray-50"
                                }`}
                            >
                                <span className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-amber px-6 text-base font-bold">
                                    <Upload size={20} aria-hidden="true" />
                                    Choose file
                                </span>
                                <span className="text-sm text-soft">
                                    or drop it here (.xlsx, up to 5 MB)
                                </span>
                                <input
                                    type="file"
                                    accept=".xlsx"
                                    onChange={handleInput}
                                    className="sr-only"
                                />
                            </label>

                            <p className="mt-3 mb-0 text-sm/normal text-soft">
                                The file is only checked first. You save it after seeing the result.
                            </p>

                            {error && (
                                <div className="mt-3">
                                    <ErrorText text={error} />
                                </div>
                            )}
                        </section>
                    </div>
                )}

                {/* For the "another file" buttons */}
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx"
                    onChange={handleInput}
                    hidden
                />

                {/* Checking, or the check failed */}
                {tab === "upload" && file && !result && (
                    <div className={`${CARD} flex flex-col items-center gap-4 py-10 text-center`}>
                        <FileSpreadsheet size={40} className="text-green-700" aria-hidden="true" />
                        <p className="m-0 text-lg/snug font-semibold wrap-anywhere">{file.name}</p>

                        {busy === "checking" && (
                            <p role="status" className="m-0 text-[15px] text-soft">
                                Checking the file...
                            </p>
                        )}

                        {!busy && (
                            <>
                                <ErrorText text={error} />
                                <div className="flex flex-wrap justify-center gap-3">
                                    <button
                                        type="button"
                                        onClick={openFileWindow}
                                        className={PLAIN_BUTTON}
                                    >
                                        Choose another file
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => sendFile(file, false, {})}
                                        className={PLAIN_BUTTON}
                                    >
                                        Try again
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {/* key: every new answer opens its own first list */}
                {tab === "upload" && result && (
                    <div key={result.receivedAt} className={CARD}>
                        <UploadResult
                            result={result}
                            busy={busy}
                            error={error}
                            onSave={() => sendFile(file, true, corrections)}
                            onChooseFile={openFileWindow}
                            onCorrect={correctRow}
                            onUndone={finishUndo}
                        />
                    </div>
                )}
            </main>
        </div>
    );
}

function UndoneMessage({ undone }) {
    const { removed, cleared, kept } = undone;

    return (
        <p
            role="status"
            className="mt-0 mb-4 rounded-xl bg-green-100 px-4 py-3 text-[15px]/normal font-semibold text-green-900"
        >
            Upload undone. {plural(removed, "Data Logger")} removed.
            {cleared > 0 && ` ${plural(cleared, "serial number")} removed.`}
            {kept > 0 &&
                ` ${plural(kept, "Data Logger")} not touched: registered or changed after the upload.`}
        </p>
    );
}

function ErrorText({ text }) {
    if (!text) return null;

    return (
        <p
            role="alert"
            className="m-0 rounded-xl bg-red-100 px-4 py-3 text-sm/normal font-semibold text-red-900"
        >
            {text}
        </p>
    );
}

// =====================================================
// STEP 1: what the Excel should look like
// =====================================================

function StepHeading({ number, title }) {
    return (
        <h2 className="m-0 flex items-center gap-3 font-heading text-lg/tight font-bold">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#152232] text-base text-white">
                {number}
            </span>
            {title}
        </h2>
    );
}

function PrepareStep() {
    const cell =
        "border border-solid border-gray-200 px-1.5 py-2 text-left wrap-anywhere sm:px-2.5";

    return (
        <section>
            <StepHeading number="1" title="Make the Excel like this" />

            <table className="mt-4 w-full border-collapse text-xs tabular-nums sm:text-[13px]">
                <thead>
                    <tr className="bg-gray-100">
                        <th className={cell}>IMEI</th>
                        <th className={cell}>Serial Number</th>
                    </tr>
                </thead>
                <tbody>
                    {SAMPLE_ROWS.map(([imei, serial]) => (
                        <tr key={imei}>
                            <td className={cell}>{imei}</td>
                            <td className={cell}>{serial}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <p className="mt-3 mb-4 text-sm/normal text-soft">
                IMEI in column A, the Data Logger&apos;s serial number in column B. Both are needed:
                a row without a serial number is not saved.
            </p>

            {/* Only headings: example rows could get uploaded by mistake */}
            <a href={emptyExcel} download="data-logger-upload.xlsx" className={PLAIN_BUTTON}>
                <Download size={18} aria-hidden="true" />
                Download empty Excel
            </a>
        </section>
    );
}

// =====================================================
// RESULT
// Shown twice: after the check (nothing saved yet, with a
// Save button) and after saving.
// First how many rows the Excel has, then where they went: a card
// for each group the admin has to do something with, and one line
// for the skipped rows. Together they add up to all rows.
// =====================================================

function UploadResult({ result, busy, error, onSave, onChooseFile, onCorrect, onUndone }) {
    const { saved } = result;

    const goodRows = [
        ...result.insertedList.map((item) => ({ ...item, reason: "New IMEI" })),
        ...result.serialFilledList.map((item) => ({
            ...item,
            reason: "Serial number for a saved IMEI",
        })),
    ];
    goodRows.sort((a, b) => a.row - b.row);

    const goodTitle = saved ? "Saved" : "Ready to save";
    const goodCount = plural(goodRows.length, "Data Logger");

    let saveStatus = "Nothing is saved yet.";
    if (saved) saveStatus = `${goodCount} saved.`;
    else if (goodRows.length === 0) saveStatus = "No new Data Logger to save.";

    const toCorrect = [...result.conflictList, ...result.invalidList];
    toCorrect.sort((a, b) => a.row - b.row);

    const skipped = [
        ...result.existingList.map((item) => ({ ...item, reason: "Already saved" })),
        ...result.duplicateList.map((item) => ({
            ...item,
            reason: "Same IMEI is in an earlier row",
        })),
    ];
    skipped.sort((a, b) => a.row - b.row);

    const lists = [
        {
            key: "good",
            title: goodTitle,
            color: "bg-green-600",
            hint: saved
                ? "These Data Loggers are saved. To edit one, open the Saved Data Loggers tab."
                : goodRows.length > ROWS_PER_PAGE
                  ? "Match a few rows with the actual Data Loggers, on the first and the last page too. Then save."
                  : "Check that every serial number is next to its correct IMEI, then save.",
            reasonTitle: "Status",
            reasonColor: "text-green-800",
            rows: goodRows,
            onCorrect: saved ? null : onCorrect,
        },
        {
            key: "toCorrect",
            title: "Needs correction",
            color: "bg-amber",
            hint: saved
                ? "These rows are not saved. Correct them and upload again."
                : "These rows will not be saved. Edit them here, or download them and correct them in Excel.",
            reasonTitle: "What to correct",
            rows: toCorrect,
            downloadFile: result.correctionFile,
            onCorrect: saved ? null : onCorrect,
        },
        {
            key: "skipped",
            title: "Skipped",
            color: "bg-gray-400",
            hint: "Nothing to do here. These Data Loggers are not added a second time.",
            reasonTitle: "Why skipped",
            reasonColor: "text-gray-600",
            rows: skipped,
        },
    ].filter((list) => list.rows.length > 0);

    // Before saving: the first list with rows, so "Ready to save".
    // After saving: the rows that were not saved, if any.
    const [openKey, setOpenKey] = useState(
        saved && toCorrect.length > 0 ? "toCorrect" : lists[0].key,
    );
    // The open list is gone once its last row is corrected
    const openList = lists.find((list) => list.key === openKey) || lists[0];

    return (
        <>
            <h2 className="m-0 font-heading text-2xl/tight font-extrabold">
                {plural(result.totalRows, "row")} in your Excel
            </h2>
            <p className="mt-1 mb-0 text-[15px]/normal text-soft wrap-anywhere">
                {result.fileName}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 md:max-w-140">
                <CountCard
                    title={goodTitle}
                    count={goodRows.length}
                    color="bg-green-600"
                    selected={openList.key === "good"}
                    onClick={() => setOpenKey("good")}
                />
                <CountCard
                    title="Needs correction"
                    count={toCorrect.length}
                    color="bg-amber"
                    selected={openList.key === "toCorrect"}
                    onClick={() => setOpenKey("toCorrect")}
                />
            </div>

            {skipped.length > 0 && (
                <p className="mt-3 mb-0 text-[15px]/normal text-soft">
                    {plural(skipped.length, "row")} skipped, nothing to do:{" "}
                    {describeSkipped(result)}.{" "}
                    <button
                        type="button"
                        onClick={() => setOpenKey("skipped")}
                        aria-pressed={openList.key === "skipped"}
                        aria-label="Show skipped rows"
                        className={`${BUTTON} border-0 bg-transparent px-1 py-2 text-[15px] font-semibold text-violet-700 underline`}
                    >
                        Show
                    </button>
                </p>
            )}

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                {!saved && goodRows.length > 0 && (
                    <button
                        type="button"
                        onClick={onSave}
                        disabled={busy !== ""}
                        className={SAVE_BUTTON}
                    >
                        {busy === "saving" ? "Saving..." : `Save ${goodCount}`}
                    </button>
                )}
                <button
                    type="button"
                    onClick={onChooseFile}
                    disabled={busy !== ""}
                    className={PLAIN_BUTTON}
                >
                    {saved ? "Upload another file" : "Choose another file"}
                </button>
                <span
                    role="status"
                    className={`text-[15px] font-semibold ${saved ? "text-green-800" : ""}`}
                >
                    {saveStatus}
                </span>
            </div>

            {result.undoId && (
                <UndoUpload
                    undoId={result.undoId}
                    label="Undo this upload"
                    hint="Wrong file? You can undo until you leave this page or upload another file."
                    newCount={result.insertedList.length}
                    filledCount={result.serialFilledList.length}
                    onUndone={onUndone}
                />
            )}

            {!saved && error && (
                <div className="mt-3">
                    <ErrorText text={error} />
                </div>
            )}

            {result.correctedRow && <CorrectedMessage row={result.correctedRow} lists={lists} />}

            {/* key: another list starts at its first page */}
            <RowList key={openList.key} list={openList} />
        </>
    );
}

// "500 already saved, 100 repeated in the Excel"
function describeSkipped({ existingList, duplicateList }) {
    const parts = [];

    if (existingList.length > 0) {
        parts.push(`${existingList.length.toLocaleString("en-IN")} already saved`);
    }
    if (duplicateList.length > 0) {
        parts.push(`${duplicateList.length.toLocaleString("en-IN")} repeated in the Excel`);
    }

    return parts.join(", ");
}

// Where a row is after it was edited
function CorrectedMessage({ row, lists }) {
    const list = lists.find(({ rows }) => rows.some((item) => item.row === row));
    const stillWrong = list.key === "toCorrect";
    const { reason } = list.rows.find((item) => item.row === row);

    return (
        <p
            role="status"
            className={`mt-3 mb-0 rounded-xl px-4 py-3 text-[15px]/normal font-semibold ${
                stillWrong ? "bg-amber-100 text-amber-950" : "bg-green-100 text-green-900"
            }`}
        >
            {stillWrong
                ? `Row ${row} needs correction: ${reason}.`
                : `Row ${row} is changed. It is in "${list.title}".`}
        </p>
    );
}

const ALL_ROWS = "all";

// Short names for the filter: [start of the reason, name].
// The row itself shows the full reason.
const SHORT_REASONS = [
    ["Serial number is missing", "Serial missing"],
    ["IMEI must be", "Invalid IMEI"],
    ["Serial number can have", "Invalid serial"],
    ["Serial number is too long", "Serial too long"],
    ["IMEI is already saved", "IMEI already saved"],
    ["Serial number is already saved", "Serial already saved"],
    ["This IMEI has different", "IMEI repeated"],
    ["This serial number is on different", "Serial repeated"],
    ["Same IMEI is in an earlier row", "Repeated in Excel"],
    ["Serial number for a saved IMEI", "Serial added"],
];

function shortReason({ reason }) {
    const found = SHORT_REASONS.find(([start]) => reason.startsWith(start));
    return found ? found[1] : reason;
}

// { "Already saved": 500, "Repeated in Excel": 100 }
function countReasons(rows) {
    const counts = {};
    for (const item of rows) {
        const reason = shortReason(item);
        counts[reason] = (counts[reason] || 0) + 1;
    }
    return counts;
}

// rows: [{ row, imei, serial, reason }], row = Excel row number
function RowList({ list }) {
    const [wantedPage, setPage] = useState(1);
    const [wantedReason, setReason] = useState(ALL_ROWS);
    const topRef = useRef(null);

    const reasonCounts = countReasons(list.rows);
    const reasons = Object.keys(reasonCounts);

    // The last row with this reason may have been corrected: show all then
    const reason = reasons.includes(wantedReason) ? wantedReason : ALL_ROWS;
    const filtered = reason !== ALL_ROWS;
    const rows = filtered ? list.rows.filter((item) => shortReason(item) === reason) : list.rows;

    const pages = Math.ceil(rows.length / ROWS_PER_PAGE);
    const page = Math.min(wantedPage, pages); // corrected rows leave the list
    const start = (page - 1) * ROWS_PER_PAGE;
    const pageRows = rows.slice(start, start + ROWS_PER_PAGE);

    function goToPage(newPage) {
        setPage(newPage);
        topRef.current.scrollIntoView(); // the buttons are below the list
    }

    return (
        <section
            ref={topRef}
            // Fades in when another list is opened
            className="mt-3 overflow-hidden rounded-[18px] border border-solid border-line bg-white transition-opacity duration-200 motion-reduce:transition-none starting:opacity-0"
        >
            {/* Same name and dot as on the card. Same height in every list,
          so the rows stay in place when another list is opened. */}
            <div className="box-border flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2.5 px-4 pt-3 md:px-5">
                <h3 className="m-0 flex flex-[1_1_15rem] items-center gap-2 font-heading text-lg/tight font-extrabold">
                    <span className={`size-2.5 shrink-0 rounded-full ${list.color}`} />
                    {list.title}: {plural(list.rows.length, "row")}
                </h3>

                {reasons.length > 1 && (
                    <select
                        aria-label={`Filter by: ${list.reasonTitle}`}
                        value={reason}
                        onChange={(e) => {
                            setReason(e.target.value);
                            setPage(1);
                        }}
                        className={`box-border h-11 w-full cursor-pointer sm:w-60 rounded-[10px] border border-solid px-3 font-body text-base font-semibold text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark ${
                            filtered ? "border-amber bg-amber" : "border-gray-300 bg-white"
                        }`}
                    >
                        <option value={ALL_ROWS} className="bg-white">
                            All rows ({list.rows.length.toLocaleString("en-IN")})
                        </option>
                        {reasons.map((text) => (
                            <option key={text} value={text} className="bg-white">
                                {text} ({reasonCounts[text].toLocaleString("en-IN")})
                            </option>
                        ))}
                    </select>
                )}

                {list.downloadFile && (
                    <a
                        href={`data:${XLSX_TYPE};base64,${list.downloadFile}`}
                        download="imei-needs-correction.xlsx"
                        className={`${BUTTON} inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-[#152232] px-4 text-[15px] font-semibold text-white no-underline hover:bg-[#223042]`}
                    >
                        <Download size={18} aria-hidden="true" />
                        {/* The file always has the whole list, also when it is filtered */}
                        {filtered ? "Download all rows" : "Download these rows"}
                    </a>
                )}
            </div>
            <p className="m-0 px-4 pt-1 pb-3 text-[15px]/normal text-soft md:px-5">{list.hint}</p>

            <ResultHeadings reasonTitle={list.reasonTitle} canEdit={Boolean(list.onCorrect)} />

            <ul className="m-0 list-none p-0">
                {pageRows.map((item) => (
                    <ResultRow
                        key={item.row}
                        item={item}
                        reasonColor={list.reasonColor}
                        onCorrect={list.onCorrect}
                    />
                ))}
            </ul>

            {pages > 1 && (
                <div className="border-0 border-t border-solid border-line p-4 md:px-5">
                    <Pager page={page} pages={pages} onChange={goToPage} />
                </div>
            )}
        </section>
    );
}
