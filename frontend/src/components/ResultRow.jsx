// =====================================================
// ONE EXCEL ROW IN THE UPLOAD RESULT
//
// item       { row, imei, serial, reason }, row = Excel row number
// onCorrect  before saving: (row, { imei, serial }) checks the file
//            again with these values, returns an error text or ""
// =====================================================

import { useState } from "react";
import { AddSerialButton, EditButton } from "./RowButtons";

const BUTTON =
    "inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-[10px] font-body text-[15px] font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark disabled:cursor-default disabled:opacity-50";

// text-base (16px): smaller text makes iPhones zoom in on tap
const INPUT =
    "mt-1 box-border h-11 w-full min-w-0 rounded-[10px] border border-solid border-gray-300 bg-white px-3 font-body text-base font-normal text-ink tabular-nums uppercase focus:border-transparent focus:outline-2 focus:-outline-offset-1 focus:outline-amber-dark";

// Same on the headings and the rows, so that they line up.
// On phones a row is stacked, with the names inside it instead.
const ROW_NUMBER = "w-20 shrink-0";
const COLUMNS = "min-w-0 flex-1 md:grid md:grid-cols-[10rem_11rem_1fr] md:gap-4";
const ACTION = "w-16 shrink-0";
const PHONE_LABEL = "font-normal text-gray-500 md:hidden";

export function ResultHeadings({ reasonTitle, canEdit }) {
    return (
        <div className="hidden gap-x-3 border-0 border-t border-solid border-line bg-gray-100 px-5 py-2.5 text-sm font-semibold text-soft md:flex">
            <span className={ROW_NUMBER}>Excel row</span>
            <div className={COLUMNS}>
                <span>IMEI</span>
                <span>Serial Number</span>
                <span>{reasonTitle}</span>
            </div>
            {canEdit && <span className={ACTION}>Action</span>}
        </div>
    );
}

export default function ResultRow({ item, reasonColor, onCorrect }) {
    const [open, setOpen] = useState(false);

    // Only the serial is missing: it is added right in its column.
    // Edit opens both fields.
    const addSerial = Boolean(onCorrect) && !item.serial && /^\d{15}$/.test(item.imei);

    const form = (
        <RowForm
            item={item}
            serialOnly={addSerial}
            onCorrect={onCorrect}
            onClose={() => setOpen(false)}
        />
    );

    return (
        <li className="box-border flex flex-col gap-x-3 border-0 border-t border-solid border-line px-4 py-3 text-[15px]/normal sm:flex-row sm:items-center md:min-h-17.25 md:px-5">
            <span
                className={`${ROW_NUMBER} text-sm/[1.6] whitespace-nowrap text-gray-500 tabular-nums`}
            >
                <span className="md:hidden">Row </span>
                {item.row}
            </span>

            {open && !addSerial ? (
                form
            ) : (
                <>
                    <div className={`${COLUMNS} md:items-center`}>
                        <div className="font-semibold wrap-anywhere tabular-nums">
                            <span className={PHONE_LABEL}>IMEI: </span>
                            {item.imei || "—"}
                        </div>

                        <div className={`text-soft wrap-anywhere ${open ? "md:col-span-2" : ""}`}>
                            <span className={PHONE_LABEL}>Serial number: </span>
                            {open && form}
                            {!open && addSerial && (
                                <AddSerialButton imei={item.imei} onClick={() => setOpen(true)} />
                            )}
                            {!open && !addSerial && (item.serial || "—")}
                        </div>

                        {item.reason && !open && (
                            <div className={reasonColor || "text-amber-900"}>{item.reason}</div>
                        )}
                    </div>

                    {onCorrect && !addSerial && (
                        <div className={ACTION}>
                            <EditButton imei={item.imei} onClick={() => setOpen(true)} />
                        </div>
                    )}
                </>
            )}
        </li>
    );
}

function RowForm({ item, serialOnly, onCorrect, onClose }) {
    const [imei, setImei] = useState(item.imei);
    const [serial, setSerial] = useState(item.serial);
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState("");

    const digits = imei.replace(/\s/g, "").length;
    const unchanged = imei === item.imei && serial === item.serial;

    async function submit(e) {
        e.preventDefault();
        setChecking(true);
        setError("");

        const problem = await onCorrect(item.row, { imei, serial });

        if (problem) {
            setError(problem);
            setChecking(false);
        } else {
            onClose();
        }
    }

    return (
        <form onSubmit={submit} className="min-w-0 flex-1">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
                {!serialOnly && (
                    <label className="text-sm font-semibold sm:w-52">
                        IMEI <span className="font-normal text-soft">({digits} of 15 digits)</span>
                        <input
                            type="text"
                            inputMode="numeric"
                            autoFocus={digits !== 15}
                            autoComplete="off"
                            maxLength={30}
                            value={imei}
                            onChange={(e) => setImei(e.target.value)}
                            className={INPUT}
                        />
                    </label>
                )}

                <label className="text-sm font-semibold sm:w-52">
                    {/* In the serial column its heading already says it */}
                    <span className={serialOnly ? "sr-only" : ""}>Serial number</span>
                    <input
                        type="text"
                        autoFocus={digits === 15}
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        maxLength={100}
                        value={serial}
                        onChange={(e) => setSerial(e.target.value)}
                        className={INPUT}
                    />
                </label>

                <div className="flex gap-2">
                    <button
                        type="submit"
                        disabled={checking || unchanged}
                        className={`${BUTTON} border-0 bg-[#152232] px-4 text-white enabled:hover:bg-[#223042]`}
                    >
                        {checking ? "Checking..." : "Done"}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={checking}
                        className={`${BUTTON} border border-solid border-gray-300 bg-white px-4 text-ink`}
                    >
                        Cancel
                    </button>
                </div>
            </div>

            {item.reason && !serialOnly && (
                <p className="mt-2 mb-0 text-amber-900">{item.reason}</p>
            )}

            {error && (
                <p role="alert" className="mt-2 mb-0 font-semibold text-red-700">
                    {error}
                </p>
            )}
        </form>
    );
}
