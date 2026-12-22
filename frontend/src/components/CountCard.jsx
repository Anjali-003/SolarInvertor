// =====================================================
// A count that opens its list. Nothing to open when it is 0.
// count = undefined while it is loading
// =====================================================

export default function CountCard({ title, count, color, selected, onClick }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={count === 0}
            aria-pressed={selected}
            className={`flex cursor-pointer flex-col items-start gap-2 rounded-[18px] border border-solid p-4 text-left font-body transition-colors duration-200 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark disabled:cursor-default ${
                selected
                    ? "border-[#152232] bg-[#152232] text-white"
                    : "border-line bg-white text-ink enabled:hover:border-amber disabled:text-gray-500"
            }`}
        >
            <span className="font-heading text-[32px]/none font-extrabold tabular-nums">
                {count === undefined ? "—" : count.toLocaleString("en-IN")}
            </span>
            <span className="flex items-center gap-2 text-sm/tight font-semibold">
                <span
                    className={`size-2.5 shrink-0 rounded-full ${count === 0 ? "bg-gray-300" : color}`}
                />
                {title}
            </span>
        </button>
    );
}
