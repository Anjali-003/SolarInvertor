// =====================================================
// FIRST, PREVIOUS, NEXT, LAST under a long list.
// Nothing is shown when everything fits on one page.
// =====================================================

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

const BUTTON =
    "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-[10px] border border-solid border-gray-300 bg-white px-2 font-body text-[15px] font-semibold text-ink enabled:hover:border-amber focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark disabled:cursor-default disabled:opacity-50 sm:px-4";

export default function Pager({ page, pages, disabled, onChange }) {
    if (pages <= 1) return null;

    const onFirst = disabled || page === 1;
    const onLast = disabled || page === pages;

    return (
        <nav aria-label="Pages" className="flex items-center justify-between gap-2">
            <div className="flex gap-2">
                <button
                    type="button"
                    onClick={() => onChange(1)}
                    disabled={onFirst}
                    aria-label="First page"
                    className={BUTTON}
                >
                    <ChevronsLeft size={18} aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={() => onChange(page - 1)}
                    disabled={onFirst}
                    aria-label="Previous page"
                    className={BUTTON}
                >
                    <ChevronLeft size={18} aria-hidden="true" />
                    <span className="hidden sm:inline">Previous</span>
                </button>
            </div>

            <span role="status" className="text-center text-sm/snug text-soft tabular-nums">
                Page {page.toLocaleString("en-IN")} of {pages.toLocaleString("en-IN")}
            </span>

            <div className="flex gap-2">
                <button
                    type="button"
                    onClick={() => onChange(page + 1)}
                    disabled={onLast}
                    aria-label="Next page"
                    className={BUTTON}
                >
                    <span className="hidden sm:inline">Next</span>
                    <ChevronRight size={18} aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={() => onChange(pages)}
                    disabled={onLast}
                    aria-label="Last page"
                    className={BUTTON}
                >
                    <ChevronsRight size={18} aria-hidden="true" />
                </button>
            </div>
        </nav>
    );
}
