// =====================================================
// REGISTER RIGHT AFTER SAVING (Upload IMEI page)
// Registers the Data Loggers of this Excel (or typed by hand)
// together, nothing has to be ticked. Those that are registered
// already are left out. Not shown when none is left.
//
// imeis         IMEIs of this Excel
// onRegistered  called once some of them are registered
// =====================================================

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import { countLoggers, describePair, findMissing, registerLoggers } from "../utils/registerLoggers";
import RegisterFields from "./RegisterFields";

const BUTTON =
    "min-h-11 cursor-pointer rounded-[10px] px-5 font-body text-[15px] font-bold text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark disabled:cursor-default disabled:opacity-60";

const MAIN_BUTTON = `${BUTTON} border-0 bg-amber enabled:hover:bg-amber-400`;

const PLAIN_BUTTON = `${BUTTON} border border-solid border-gray-300 bg-white enabled:hover:border-amber`;

export default function RegisterStep({ imeis, onRegistered }) {
    const navigate = useNavigate();

    const [waiting, setWaiting] = useState(new Set()); // all that are not registered
    const [versions, setVersions] = useState([]);
    const [solutions, setSolutions] = useState([]);
    const [pair, setPair] = useState({ version: "", solution: "", deviceType: "" });
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [done, setDone] = useState("");

    // If this fails, nothing is shown here. They can still be
    // registered on the Register Device page.
    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;

        Promise.all([
            api.get("/admin/register/imeis", { signal }),
            api.get("/admin/register/options", { signal }),
        ])
            .then(([all, options]) => {
                setWaiting(new Set(all.data.imeis));
                setVersions(options.data.versions);
                setSolutions(options.data.solutions);
            })
            .catch((err) => {
                if (!signal.aborted) console.error("Waiting loggers failed:", err);
            });

        return () => controller.abort();
    }, []);

    const toRegister = imeis.filter((imei) => waiting.has(imei));

    function askToConfirm() {
        const missing = findMissing(pair, solutions);
        setError(missing);
        setConfirming(missing === "");
    }

    async function register() {
        setBusy(true);
        setError("");

        const result = await registerLoggers(toRegister, pair);

        if (result.registered > 0) {
            setDone(`${countLoggers(result.registered)} registered with ${describePair(pair)}.`);
            onRegistered();
        }

        setWaiting(new Set(result.left));
        setError(result.error);
        setConfirming(false);
        setBusy(false);
    }

    if (toRegister.length === 0 && !done && !error) return null;

    return (
        <section className="mt-4 rounded-[18px] border-2 border-solid border-amber bg-white p-4 text-ink md:p-5">
            {done && (
                <div role="status" className="flex flex-wrap items-center gap-3">
                    <span className="min-w-50 flex-1 text-[15px]/normal font-semibold text-green-800">
                        {done}
                    </span>
                    <button
                        type="button"
                        onClick={() => navigate("/admin/devices")}
                        className={PLAIN_BUTTON}
                    >
                        See devices
                    </button>
                </div>
            )}

            {toRegister.length > 0 && (
                <>
                    <h3 className="m-0 font-heading text-lg/tight font-extrabold">
                        Next: register {countLoggers(toRegister.length)}
                    </h3>
                    <p className="mt-1 mb-0 text-[15px]/normal text-soft">
                        They start to work only after this. You can also do it later on the Register
                        Device page.
                    </p>

                    <RegisterFields
                        pair={pair}
                        versions={versions}
                        solutions={solutions}
                        disabled={busy}
                        onChange={(newPair) => {
                            setPair(newPair);
                            setConfirming(false);
                        }}
                    />
                </>
            )}

            {error && (
                <p role="alert" className="mt-3 mb-0 text-[15px]/normal font-semibold text-red-700">
                    {error}
                </p>
            )}

            {toRegister.length > 0 && !confirming && (
                <button type="button" onClick={askToConfirm} className={`${MAIN_BUTTON} mt-4`}>
                    Register {countLoggers(toRegister.length)}
                </button>
            )}

            {toRegister.length > 0 && confirming && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <p className="m-0 min-w-60 flex-1 text-[15px]/normal">
                        <strong>
                            Register {countLoggers(toRegister.length)} with {describePair(pair)}?
                        </strong>{" "}
                        This cannot be undone, and their serial numbers get locked.
                    </p>
                    <button
                        type="button"
                        onClick={register}
                        disabled={busy}
                        className={MAIN_BUTTON}
                    >
                        {busy ? "Registering..." : "Yes, register"}
                    </button>
                    <button
                        type="button"
                        onClick={() => setConfirming(false)}
                        disabled={busy}
                        className={PLAIN_BUTTON}
                    >
                        Cancel
                    </button>
                </div>
            )}
        </section>
    );
}
