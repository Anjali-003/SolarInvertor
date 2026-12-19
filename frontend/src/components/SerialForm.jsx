// =====================================================
// FORM FOR THE SERIAL NUMBER OF ONE SAVED LOGGER
// Adds it if serial is empty, changes it otherwise.
// onSaved(serial) is called with the serial as it was saved.
// =====================================================

import { useState } from "react";
import api from "../utils/api";

const BUTTON =
    "inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-[10px] font-body text-[15px] font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark disabled:cursor-default disabled:opacity-50";

function findError(err) {
    if (!err.response) return "Unable to connect to server. Please try again.";
    if (err.response.status === 401) return "Your login has expired. Please log in again.";

    return err.response.data?.error || "The serial number could not be saved.";
}

// Spaces are removed and letters made capital, like on the server
function cleanSerial(text) {
    return text.replace(/\s/g, "").toUpperCase();
}

export default function SerialForm({ imei, serial, onSaved, onClose }) {
    const [text, setText] = useState(serial);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const newSerial = cleanSerial(text);

    async function save(e) {
        e.preventDefault();
        setSaving(true);
        setError("");

        try {
            const body = { imei, serial: newSerial };

            if (serial) {
                await api.put("/admin/loggers/serial", { ...body, oldSerial: serial });
            } else {
                await api.post("/admin/loggers/serial", body);
            }

            onSaved(newSerial);
            onClose();
        } catch (err) {
            setError(findError(err));
            setSaving(false);
        }
    }

    return (
        <form onSubmit={save} className="my-1">
            <div className="flex flex-wrap gap-2">
                {/* text-base (16px): smaller text makes iPhones zoom in on tap */}
                <input
                    type="text"
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={100}
                    aria-label={`${serial ? "New serial" : "Serial"} number for IMEI ${imei}`}
                    placeholder="Serial number"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    className="box-border h-11 w-full min-w-0 rounded-[10px] border border-solid border-gray-300 bg-white px-3 font-body text-base text-ink uppercase placeholder:text-gray-500 placeholder:normal-case focus:border-transparent focus:outline-2 focus:-outline-offset-1 focus:outline-amber-dark sm:w-52"
                />
                <button
                    type="submit"
                    disabled={saving || newSerial === "" || newSerial === serial}
                    className={`${BUTTON} border-0 bg-amber px-4 text-ink enabled:hover:bg-amber-400`}
                >
                    {saving ? "Saving..." : "Save"}
                </button>
                <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className={`${BUTTON} border border-solid border-gray-300 bg-white px-4 text-ink`}
                >
                    Cancel
                </button>
            </div>

            {serial && newSerial !== serial && (
                <p className="mt-1.5 mb-0 text-[15px]/normal font-semibold text-ink">
                    {serial} → {newSerial || "?"}
                </p>
            )}

            {error ? (
                <p role="alert" className="mt-1.5 mb-0 text-sm/normal font-semibold text-red-700">
                    {error}
                </p>
            ) : (
                <p className="mt-1.5 mb-0 text-sm/normal text-soft">
                    {serial
                        ? "The old serial number is not kept anywhere."
                        : "Check it once. It cannot be changed here after the Data Logger is registered."}
                </p>
            )}
        </form>
    );
}
