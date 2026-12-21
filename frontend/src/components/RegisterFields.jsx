// =====================================================
// VERSION AND SOLUTION, the same for all Data Loggers that are
// registered together. Those used before are suggested while
// typing, and a new one can be added.
//
// pair       { version, solution, deviceType }
// versions   used before
// solutions  the server knows their inverter type. For any other
//            one the admin has to choose it.
// =====================================================

import { useState } from "react";
import SuggestInput from "./SuggestInput";

export default function RegisterFields({ pair, versions, solutions, disabled, onChange }) {
    const [typingSolution, setTypingSolution] = useState(false);

    const solution = pair.solution.trim();
    const askType = solution !== "" && !solutions.includes(solution) && !typingSolution;

    return (
        <fieldset
            disabled={disabled}
            className="m-0 mt-3 grid grid-cols-1 items-start gap-4 border-0 p-0 sm:max-w-140 sm:grid-cols-2"
        >
            <SuggestInput
                title="Device Version"
                example="SST01"
                value={pair.version}
                options={versions}
                onChange={(version) => onChange({ ...pair, version })}
            />

            <SuggestInput
                title="Solution"
                example="DL01"
                value={pair.solution}
                options={solutions}
                onChange={(text) => {
                    const newSolution = text.toUpperCase();
                    if (newSolution !== pair.solution) {
                        onChange({ ...pair, solution: newSolution, deviceType: "" });
                    }
                }}
                onOpen={setTypingSolution}
            />

            {askType && (
                <label className="sm:col-span-2">
                    <span className="mb-1.5 block text-sm font-semibold">
                        Inverter type of {solution}
                    </span>
                    <select
                        value={pair.deviceType}
                        onChange={(e) => onChange({ ...pair, deviceType: e.target.value })}
                        className="box-border h-12 w-full cursor-pointer rounded-xl border border-solid border-gray-300 bg-white px-3 font-body text-base text-ink focus:border-transparent focus:outline-2 focus:-outline-offset-1 focus:outline-amber-dark"
                    >
                        <option value="">Choose</option>
                        <option value="5">VD5</option>
                        <option value="7">VD7</option>
                    </select>
                    <span className="mt-1.5 block text-sm/normal text-soft">
                        With a wrong type the data of its devices is not accepted.
                    </span>
                </label>
            )}
        </fieldset>
    );
}
