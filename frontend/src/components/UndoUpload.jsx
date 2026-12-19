// =====================================================
// UNDO BUTTON, for an Excel upload or loggers added by hand
// Asks once more before anything is removed.
// label  text of the button, hint  text next to it
// onUndone({ removed, cleared, kept }) is called after it.
// =====================================================

import { useState } from "react";
import { Undo2 } from "lucide-react";
import api from "../utils/api";

const BUTTON =
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-4 font-body text-[15px] font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark disabled:cursor-wait disabled:opacity-60";

const WHITE_BUTTON = `${BUTTON} border border-solid border-gray-300 bg-white text-ink`;

function findError(err) {
    if (!err.response) return "Unable to connect to server. Please try again.";
    if (err.response.status === 401) return "Your login has expired. Please log in again.";

    return err.response.data?.error || "Undo did not work. Please try again.";
}

export default function UndoUpload({ undoId, label, hint, newCount, filledCount, onUndone }) {
    const [asking, setAsking] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    async function undo() {
        setBusy(true);
        setError("");

        try {
            const { data } = await api.post("/admin/upload-imei/undo", { undoId });
            onUndone(data);
        } catch (err) {
            setError(findError(err));
            setBusy(false);
        }
    }

    if (!asking) {
        return (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <button type="button" onClick={() => setAsking(true)} className={WHITE_BUTTON}>
                    <Undo2 size={18} aria-hidden="true" />
                    {label}
                </button>
                <span className="text-sm/normal text-soft">{hint}</span>
            </div>
        );
    }

    return (
        <div className="mt-4 rounded-xl border border-solid border-red-300 bg-red-50 p-4">
            <p className="m-0 text-base/normal font-semibold">{label}?</p>
            <ul className="mt-1 mb-3 pl-5 text-[15px]/normal">
                {newCount > 0 && (
                    <li>New Data Loggers to remove: {newCount.toLocaleString("en-IN")}</li>
                )}
                {filledCount > 0 && (
                    <li>Added serial numbers to remove: {filledCount.toLocaleString("en-IN")}</li>
                )}
                <li>Data Loggers that are already registered will not be touched.</li>
            </ul>

            {error && (
                <p role="alert" className="mt-0 mb-3 text-[15px]/normal font-semibold text-red-800">
                    {error}
                </p>
            )}

            <div className="flex flex-wrap gap-3">
                <button
                    type="button"
                    onClick={undo}
                    disabled={busy}
                    className={`${BUTTON} border-0 bg-red-700 text-white enabled:hover:bg-red-800`}
                >
                    {busy ? "Removing..." : "Yes, undo"}
                </button>
                <button
                    type="button"
                    onClick={() => setAsking(false)}
                    disabled={busy}
                    className={WHITE_BUTTON}
                >
                    No, keep
                </button>
            </div>
        </div>
    );
}
