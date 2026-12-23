// =====================================================
// DATA LOGGERS TO CHECK, with search and pages
// They can be thousands, so only one page is drawn at a time.
// loggers   [{ imei, serial, row, reason }]
//             row = in the Excel, reason = why it is not selected,
//             both only if there are any
// perPage   search and pages show only when there are more
// onRemove  (imei) => ..., shows a remove button on every row
// =====================================================

import { useState } from "react";
import { X } from "lucide-react";
import Pager from "./Pager";

const CELL = "py-1.5 pr-3 align-middle";
const HEADING = `${CELL} font-semibold`;

export default function LoggerTable({ loggers, perPage, disabled, onRemove }) {
    const [text, setText] = useState(""); // in the search box
    const [wantedPage, setWantedPage] = useState(1);

    // Only letters and digits, like the saved IMEIs and serials
    const search = text.replace(/[^a-z0-9]/gi, "").toUpperCase();
    const found = loggers.filter(
        ({ imei, serial }) => imei.includes(search) || serial.toUpperCase().includes(search),
    );

    // The last page is gone after its only row was removed
    const pages = Math.max(1, Math.ceil(found.length / perPage));
    const page = Math.min(wantedPage, pages);
    const shown = found.slice((page - 1) * perPage, page * perPage);

    const hasReasons = loggers.some((logger) => logger.reason);

    return (
        <div className="text-[15px]/normal text-ink">
            {(loggers.length > perPage || text) && (
                <input
                    type="search"
                    value={text}
                    onChange={(e) => {
                        setText(e.target.value);
                        setWantedPage(1);
                    }}
                    placeholder="Search IMEI or serial number"
                    aria-label="Search in this list"
                    maxLength={50}
                    className="mb-3 box-border h-12 w-full rounded-xl border border-solid border-gray-300 bg-white px-3.5 font-body text-base text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark"
                />
            )}

            <div className="overflow-x-auto rounded-[10px] border border-solid border-line bg-white px-3">
                {found.length === 0 ? (
                    <p role="status" className="m-0 py-3 text-soft">
                        Not in this list.
                    </p>
                ) : (
                    <table className="w-full border-collapse text-left">
                        <thead className="text-sm text-soft">
                            <tr>
                                {hasReasons && (
                                    <th className={`${HEADING} whitespace-nowrap`}>Row</th>
                                )}
                                <th className={HEADING}>
                                    IMEI<span className="sm:hidden"> and Serial Number</span>
                                </th>
                                <th className={`${HEADING} hidden sm:table-cell`}>Serial Number</th>
                                {hasReasons && <th className={HEADING}>Why</th>}
                                {onRemove && <th aria-label="Remove" />}
                            </tr>
                        </thead>
                        <tbody>
                            {shown.map(({ imei, serial, row, reason }) => (
                                <tr
                                    key={`${row}-${imei}`}
                                    className="h-11 border-0 border-t border-solid border-line"
                                >
                                    {hasReasons && (
                                        <td className={`${CELL} text-soft tabular-nums`}>{row}</td>
                                    )}
                                    <td className={CELL}>
                                        <span className="font-semibold whitespace-nowrap tabular-nums">
                                            {imei || "--"}
                                        </span>
                                        {/* On a phone the serial is under the IMEI */}
                                        <div className="text-soft wrap-anywhere sm:hidden">
                                            {serial || "--"}
                                        </div>
                                    </td>
                                    <td
                                        className={`${CELL} hidden text-soft wrap-anywhere sm:table-cell`}
                                    >
                                        {serial || "--"}
                                    </td>
                                    {hasReasons && (
                                        <td className={`${CELL} wrap-break-word`}>{reason}</td>
                                    )}
                                    {onRemove && (
                                        <td className="w-11">
                                            <button
                                                type="button"
                                                onClick={() => onRemove(imei)}
                                                disabled={disabled}
                                                aria-label={`Remove ${imei}`}
                                                className="grid size-11 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-soft enabled:hover:bg-red-50 enabled:hover:text-red-700 focus-visible:outline-3 focus-visible:outline-amber-dark disabled:opacity-50"
                                            >
                                                <X size={18} aria-hidden="true" />
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {pages > 1 && (
                <div className="mt-3">
                    <Pager page={page} pages={pages} onChange={setWantedPage} />
                </div>
            )}
        </div>
    );
}
