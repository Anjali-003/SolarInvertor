// =====================================================
// BUTTONS OF ONE LIST ROW (Upload IMEI page)
// The same in every list: a missing serial number has "Add" in
// its column, every other row that can be changed has "Edit" in
// the Action column.
// =====================================================

import { Pencil, Plus } from "lucide-react";

const BUTTON =
    "inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-[10px] border-0 bg-transparent p-0 text-left font-body text-[15px] font-semibold text-violet-700 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-dark";

export function AddSerialButton({ imei, onClick }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={`Add serial number for IMEI ${imei}`}
            className={BUTTON}
        >
            <Plus size={16} aria-hidden="true" />
            Add serial number
        </button>
    );
}

export function EditButton({ imei, onClick }) {
    return (
        <button type="button" onClick={onClick} aria-label={`Edit IMEI ${imei}`} className={BUTTON}>
            <Pencil size={14} aria-hidden="true" />
            Edit
        </button>
    );
}
