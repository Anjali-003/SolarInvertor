// =====================================================
// TEXT FIELD WITH SUGGESTIONS
// While typing, the matching options are listed under the field.
// If the text is not one of them, "+ Add" is the last line.
// Typed text counts also without a click on "+ Add".
//
// onOpen(open)  the list was opened or closed (optional)
// =====================================================

import { useId, useState } from "react";

const ROW =
    "block w-full cursor-pointer border-0 px-3 py-2.5 text-left font-body text-base text-ink";

export default function SuggestInput({ title, example, value, options, onChange, onOpen }) {
    const listId = useId();
    const [open, setOpen] = useState(false);
    const [typed, setTyped] = useState(false); // since the list was opened
    const [active, setActive] = useState(-1); // line picked with the arrow keys

    const text = value.trim();
    const isNew = text !== "" && !options.includes(text);

    // Before anything is typed all are listed, to change the choice
    const matches = typed
        ? options.filter((item) => item.toLowerCase().includes(text.toLowerCase()))
        : options;
    const lines = isNew ? [...matches, text] : matches;
    const listOpen = open && lines.length > 0;

    function changeOpen(newOpen) {
        setOpen(newOpen);
        setTyped(false);
        setActive(-1);
        onOpen?.(newOpen);
    }

    function type(newText) {
        if (!open) changeOpen(true);
        setTyped(true);
        setActive(-1);

        // "sst01" is the used "SST01", not a new one
        const same = options.find((item) => item.toLowerCase() === newText.trim().toLowerCase());
        onChange(same || newText);
    }

    function pick(line) {
        onChange(line);
        changeOpen(false);
    }

    function handleKey(e) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) changeOpen(true);
            else if (e.key === "ArrowDown") setActive(Math.min(active + 1, lines.length - 1));
            else setActive(Math.max(active - 1, 0));
        } else if (e.key === "Enter" && listOpen) {
            e.preventDefault();
            pick(lines[active] ?? text);
        } else if (e.key === "Escape") {
            changeOpen(false);
        }
    }

    return (
        <div className="relative">
            <label>
                <span className="mb-1.5 block text-sm font-semibold">{title}</span>
                {/* text-base (16px): smaller text makes iPhones zoom in on tap */}
                <input
                    type="text"
                    role="combobox"
                    aria-expanded={listOpen}
                    aria-controls={listId}
                    aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={30}
                    placeholder={`Like ${example}`}
                    value={value}
                    onFocus={() => changeOpen(true)}
                    onClick={() => !open && changeOpen(true)}
                    onBlur={() => changeOpen(false)}
                    onChange={(e) => type(e.target.value)}
                    onKeyDown={handleKey}
                    className="box-border h-12 w-full rounded-xl border border-solid border-gray-300 bg-white px-3 font-body text-base text-ink focus:border-transparent focus:outline-2 focus:-outline-offset-1 focus:outline-amber-dark"
                />
            </label>

            {listOpen && (
                <div
                    id={listId}
                    role="listbox"
                    aria-label={title}
                    // Keeps the cursor in the field, else the list closes before the click
                    onMouseDown={(e) => e.preventDefault()}
                    className="absolute top-full right-0 left-0 z-10 mt-1 max-h-60 overflow-y-auto rounded-xl border border-solid border-gray-300 bg-white py-1 shadow-lg"
                >
                    {lines.map((line, i) => {
                        const add = isNew && i === lines.length - 1;

                        return (
                            <button
                                key={add ? "add" : line}
                                id={`${listId}-${i}`}
                                // With the arrow keys a long list scrolls along
                                ref={(node) => {
                                    if (i === active) node?.scrollIntoView({ block: "nearest" });
                                }}
                                type="button"
                                role="option"
                                tabIndex={-1}
                                aria-selected={i === active}
                                onClick={() => pick(line)}
                                className={`${ROW} ${i === active ? "bg-amber-100" : "bg-white hover:bg-amber-50"} ${
                                    add
                                        ? "sticky -bottom-1 font-semibold text-violet-700"
                                        : "scroll-mb-12" // not behind "+ Add"
                                }`}
                            >
                                {add ? `+ Add "${line}"` : line}
                            </button>
                        );
                    })}
                </div>
            )}

            {isNew && !open && (
                <p className="mt-1.5 mb-0 text-sm/normal text-soft">
                    {text} is new. Check the spelling.
                </p>
            )}
        </div>
    );
}
