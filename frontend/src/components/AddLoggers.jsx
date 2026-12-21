// =====================================================
// ADD A FEW LOGGERS BY HAND (Upload IMEI page)
// For some loggers, without making an Excel. All rows are
// saved together: the good ones are saved, the others stay in
// the form with the reason. Same rules as for the upload.
// =====================================================

import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import api from "../utils/api";
import ImeiInput from "./ImeiInput";
import RegisterStep from "./RegisterStep";
import UndoUpload from "./UndoUpload";

// Same limit as server adminLoggerController.js
const MAX_ROWS = 20;

const BUTTON =
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] font-body text-[15px] font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark disabled:cursor-default disabled:opacity-60";

// 16px text: smaller text makes iPhones zoom in on tap
const INPUT_STYLE = {
    height: 48,
    padding: "0 14px",
    border: "1px solid #d1d5db",
    borderRadius: 12,
    background: "white",
    color: "#1f2937",
    fontFamily: "'Inter', sans-serif",
    fontSize: 16,
};

const OUTCOMES = {
    added: "Added",
    serialAdded: "Serial number added to a saved IMEI",
    existing: "Already saved, nothing changed",
    repeated: "Same as another row",
};

// scanKey: a new value closes the camera of that row
function newRow(id) {
    return { id, imei: "", serial: "", error: "", scanKey: 0 };
}

function isEmpty(row) {
    return row.imei.trim() === "" && row.serial.trim() === "";
}

function findError(err) {
    if (!err.response) return "Unable to connect to server. Please try again.";
    if (err.response.status === 401) return "Your login has expired. Please log in again.";

    return err.response.data?.error || "The Data Loggers could not be saved.";
}

// visible: false while another tab is open
export default function AddLoggers({ visible }) {
    const [rows, setRows] = useState([newRow(1)]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    // One per click on Save, newest first:
    // { id, undoId, rows: [{ id, imei, serial, outcome }], undone }
    const [saves, setSaves] = useState([]);

    const nextId = useRef(2);
    const focusId = useRef(null); // row to put the cursor in, once it is drawn

    const filledRows = rows.filter((row) => !isEmpty(row));

    function changeRow(id, change) {
        setRows((old) =>
            old.map((row) => (row.id === id ? { ...row, ...change, error: "" } : row)),
        );
    }

    function addRow() {
        const id = nextId.current++;
        focusId.current = id;
        setRows([...rows, newRow(id)]);
    }

    function removeRow(id) {
        setRows(rows.filter((row) => row.id !== id));
    }

    // Only one camera can be open at a time
    function closeOtherCameras(id) {
        setRows((old) =>
            old.map((row) => (row.id === id ? row : { ...row, scanKey: row.scanKey + 1 })),
        );
    }

    async function save(e) {
        e.preventDefault();
        if (filledRows.length === 0) return;

        setSaving(true);
        setError("");

        try {
            const { data } = await api.post("/admin/loggers", {
                loggers: filledRows.map(({ imei, serial }) => ({ imei, serial })),
            });

            // data.results is in the same order as the rows sent
            const results = data.results.map((result, i) => ({ ...result, id: filledRows[i].id }));
            const failed = results.filter((result) => result.error);

            const good = results.filter((result) => !result.error);

            if (good.length > 0) {
                // Row ids are never used twice, so the first one fits as id
                const newSave = { id: good[0].id, undoId: data.undoId, rows: good, undone: null };
                setSaves((old) => [newSave, ...old]);
            }

            setRows(
                failed.length > 0
                    ? failed.map(({ id, imei, serial, error }) => ({
                          ...newRow(id),
                          imei,
                          serial,
                          error,
                      }))
                    : [newRow(nextId.current++)],
            );
        } catch (err) {
            setError(findError(err));
        } finally {
            setSaving(false);
        }
    }

    // undone = { removed, cleared, kept }
    function showUndone(id, undone) {
        setSaves((old) => old.map((item) => (item.id === id ? { ...item, undone } : item)));
    }

    function focusNewRow(id, node) {
        if (node && focusId.current === id) {
            focusId.current = null;
            node.querySelector("input").focus();
        }
    }

    return (
        <section className="rounded-[18px] bg-white p-4 text-ink md:p-6">
            <h2 className="m-0 font-heading text-lg/tight font-bold">Add Data Loggers Manually</h2>
            <p className="mt-1.5 mb-5 text-sm/normal text-soft">
                Match every IMEI and serial number with the Data Logger before saving. A saved IMEI
                cannot be changed here. For many Data Loggers, use the Upload Excel tab.
            </p>

            {saves.map((item) => (
                <SavedRows
                    key={item.id}
                    save={item}
                    onUndone={(undone) => showUndone(item.id, undone)}
                />
            ))}

            {/* noValidate: the server explains what is wrong, next to the row */}
            <form onSubmit={save} noValidate>
                <ol className="m-0 flex list-none flex-col gap-4 p-0">
                    {rows.map((row, i) => (
                        <li
                            key={row.id}
                            ref={(node) => focusNewRow(row.id, node)}
                            className="border-0 border-b border-solid border-line pb-4 sm:border-b-0 sm:pb-0"
                        >
                            <LoggerFields
                                row={row}
                                number={i + 1}
                                visible={visible}
                                canRemove={rows.length > 1}
                                onChange={(change) => changeRow(row.id, change)}
                                onRemove={() => removeRow(row.id)}
                                onCamera={() => closeOtherCameras(row.id)}
                            />
                        </li>
                    ))}
                </ol>

                {rows.length < MAX_ROWS ? (
                    <button
                        type="button"
                        onClick={addRow}
                        disabled={saving}
                        className={`${BUTTON} mt-3 border-0 bg-transparent px-2 text-violet-700 hover:bg-violet-50`}
                    >
                        <Plus size={18} aria-hidden="true" />
                        Add more
                    </button>
                ) : (
                    <p className="mt-4 mb-0 text-sm/normal text-soft">
                        {MAX_ROWS} Data Loggers at a time. For more, use the Upload Excel tab.
                    </p>
                )}

                {error && (
                    <p
                        role="alert"
                        className="mt-3 mb-0 rounded-xl bg-red-100 px-4 py-3 text-[15px]/normal font-semibold text-red-900"
                    >
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={saving || filledRows.length === 0}
                    className={`${BUTTON} mt-4 min-h-12 w-full border-0 bg-amber px-6 text-base font-bold text-ink enabled:hover:bg-amber-400 sm:flex sm:w-auto`}
                >
                    {saving
                        ? "Saving..."
                        : filledRows.length > 1
                          ? `Save ${filledRows.length} Data Loggers`
                          : "Save Data Logger"}
                </button>
            </form>
        </section>
    );
}

function LoggerFields({ row, number, visible, canRemove, onChange, onRemove, onCamera }) {
    const digits = row.imei.replace(/\s/g, "").length;

    // On computers the labels are only above the first row
    const label = `mb-1.5 block text-[15px] font-semibold ${number > 1 ? "sm:sr-only" : ""}`;

    return (
        <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_2.75rem] sm:items-start">
                <label
                    onClickCapture={(e) => {
                        if (e.target.closest("button")) onCamera();
                    }}
                >
                    <span className={label}>IMEI {number > 1 && number}</span>
                    <ImeiInput
                        key={`${row.scanKey} ${visible}`} // also closes the camera on leaving the tab
                        value={row.imei}
                        onChange={(e) => onChange({ imei: e.target.value })}
                        placeholder="860000000000011"
                        inputStyle={INPUT_STYLE}
                    />
                    {digits > 0 && digits !== 15 && (
                        <span className="mt-1 block text-sm text-soft">{digits} of 15 digits</span>
                    )}
                </label>

                <label>
                    <span className={label}>Serial number {number > 1 && number}</span>
                    <input
                        type="text"
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        maxLength={100}
                        placeholder="SSGS01K2600001"
                        value={row.serial}
                        onChange={(e) => onChange({ serial: e.target.value.toUpperCase() })}
                        className="box-border w-full"
                        style={INPUT_STYLE}
                    />
                </label>

                {canRemove && (
                    <button
                        type="button"
                        onClick={onRemove}
                        aria-label={`Remove row ${number}`}
                        className={`${BUTTON} justify-self-start border-0 bg-transparent px-2 text-gray-600 hover:bg-gray-100 sm:size-11 sm:px-0 ${
                            number === 1 ? "sm:mt-6.5" : "sm:mt-0.5"
                        }`}
                    >
                        <X size={18} aria-hidden="true" />
                        <span className="sm:hidden">Remove</span>
                    </button>
                )}
            </div>

            {row.error && (
                <p
                    role="alert"
                    className="mt-1.5 mb-0 text-[15px]/normal font-semibold text-red-700"
                >
                    {row.error}
                </p>
            )}
        </>
    );
}

function SavedRows({ save, onUndone }) {
    const { undoId, rows, undone } = save;
    const [registered, setRegistered] = useState(false);
    const count = (outcome) => rows.filter((row) => row.outcome === outcome).length;

    let title = undoId ? "Saved" : "Nothing new to save";
    if (undone) {
        title = `Undone. Data Loggers removed: ${undone.removed}.`;
        if (undone.cleared > 0) title += ` Serial numbers removed: ${undone.cleared}.`;
        if (undone.kept > 0) title += ` Not touched (registered or changed later): ${undone.kept}.`;
    }

    return (
        <div
            className={`mb-4 rounded-xl px-4 py-3 ${
                undone ? "bg-gray-100 text-gray-700" : "bg-green-100 text-green-950"
            }`}
        >
            <p role="status" className="m-0 text-[15px]/normal font-bold">
                {title}
            </p>

            <ul className="m-0 list-none p-0 text-[15px]/normal">
                {rows.map((row) => (
                    <li key={row.id} className="py-1 wrap-anywhere tabular-nums">
                        <b>{OUTCOMES[row.outcome]}:</b> {row.imei}, {row.serial}
                    </li>
                ))}
            </ul>

            {!undone && (
                <RegisterStep
                    imeis={rows.map((row) => row.imei)}
                    onRegistered={() => setRegistered(true)}
                />
            )}

            {/* A registered Data Logger is not removed by the undo */}
            {undoId && !undone && !registered && (
                <UndoUpload
                    undoId={undoId}
                    label="Undo"
                    hint="Wrong IMEI? You can undo until you leave this page."
                    newCount={count("added")}
                    filledCount={count("serialAdded")}
                    onUndone={onUndone}
                />
            )}
        </div>
    );
}
