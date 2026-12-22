// =====================================================
// CHANGE PASSWORD (Profile page)
// A button that opens the form. The admin stays logged in.
// =====================================================

import { KeyRound } from "lucide-react";
import { useState } from "react";
import P from "../theme/colors";
import api from "../utils/api";
import PasswordInput from "./PasswordInput";

// Same as in server adminPasswordController.js
const MIN_LENGTH = 8;

const EMPTY = { current: "", next: "", again: "" };

const BUTTON =
    "min-h-12 cursor-pointer rounded-xl border border-solid px-5 font-heading text-base font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark disabled:cursor-default disabled:opacity-60";

const PLAIN = `${BUTTON} border-gray-300 bg-white text-ink hover:bg-gray-50`;

// PasswordInput takes a style, no classes.
// 16px: smaller text makes iPhones zoom in on tap
const INPUT_STYLE = {
    height: 48,
    padding: "0 12px",
    border: "1px solid #d1d5db",
    borderRadius: 12,
    background: "white",
    color: P.textPrimary,
    fontFamily: "'Inter', sans-serif",
    fontSize: 16,
};

function findError({ current, next, again }) {
    if (!current) return "Please enter the current password.";
    if (next.length < MIN_LENGTH) {
        return `The new password needs at least ${MIN_LENGTH} characters.`;
    }
    if (next !== again) return "The two new passwords are not the same.";
    return "";
}

export default function ChangePassword({ email }) {
    const [open, setOpen] = useState(false);
    const [passwords, setPasswords] = useState(EMPTY);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [changed, setChanged] = useState(false);

    function showForm(show) {
        setOpen(show);
        setPasswords(EMPTY);
        setError("");
        setChanged(false);
    }

    async function save(e) {
        e.preventDefault();

        const problem = findError(passwords);
        setError(problem);
        if (problem) return;

        setSaving(true);
        try {
            await api.put("/admin/password", {
                currentPassword: passwords.current,
                newPassword: passwords.next,
            });
            showForm(false);
            setChanged(true);
        } catch (err) {
            if (err.response?.status === 401) {
                setError("Your login has expired. Please log out and log in again.");
            } else {
                setError(err.response?.data?.error || "Unable to connect to server.");
            }
        }
        setSaving(false);
    }

    if (!open) {
        return (
            <>
                {changed && (
                    <p
                        role="status"
                        className="m-0 mb-3 rounded-xl bg-green-100 px-4 py-3 text-[15px]/normal font-semibold text-green-900"
                    >
                        Password changed. Use the new one at the next login.
                    </p>
                )}
                <button
                    type="button"
                    onClick={() => showForm(true)}
                    className={`${PLAIN} flex w-full items-center justify-center gap-2 sm:w-auto`}
                >
                    <KeyRound size={18} aria-hidden="true" />
                    Change password
                </button>
            </>
        );
    }

    const field = (name, autoComplete) => ({
        value: passwords[name],
        onChange: (e) => setPasswords({ ...passwords, [name]: e.target.value }),
        placeholder: "",
        autoComplete,
        inputStyle: INPUT_STYLE,
    });

    return (
        <form onSubmit={save} className="m-0 sm:max-w-90">
            <h3 className="m-0 mb-3 font-heading text-lg font-bold">Change password</h3>

            {/* Tells the browser's password manager whose password it is */}
            <input type="text" autoComplete="username" value={email} readOnly hidden />

            <fieldset disabled={saving} className="m-0 grid gap-4 border-0 p-0">
                <label>
                    <span className="mb-1.5 block text-sm font-semibold">Current password</span>
                    <PasswordInput {...field("current", "current-password")} />
                </label>

                <label>
                    <span className="mb-1.5 block text-sm font-semibold">
                        New password (at least {MIN_LENGTH} characters)
                    </span>
                    <PasswordInput {...field("next", "new-password")} />
                </label>

                <label>
                    <span className="mb-1.5 block text-sm font-semibold">New password again</span>
                    <PasswordInput {...field("again", "new-password")} />
                </label>

                {error && (
                    <p role="alert" className="m-0 text-[15px]/normal font-semibold text-red-700">
                        {error}
                    </p>
                )}

                <div className="flex flex-wrap gap-3">
                    <button
                        type="submit"
                        className={`${BUTTON} border-amber bg-amber text-ink hover:brightness-95`}
                    >
                        {saving ? "Saving..." : "Save password"}
                    </button>
                    <button type="button" onClick={() => showForm(false)} className={PLAIN}>
                        Cancel
                    </button>
                </div>
            </fieldset>
        </form>
    );
}
