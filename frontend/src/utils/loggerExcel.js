// =====================================================
// EXCEL OF DATA LOGGERS
// Column A = IMEI, column B = serial number. Used by the Upload
// IMEI page and the Register Device page.
// =====================================================

import api from "./api";

// Same limit as server/src/middleware/uploadExcel.js
const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Why this file cannot be uploaded, or "" if it is fine
export function findFileError(file) {
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
        return "Only .xlsx files are allowed. Please save the file as .xlsx and upload again.";
    }

    if (file.size > MAX_FILE_SIZE) {
        return "Maximum file size is 5 MB.";
    }

    return "";
}

export function findUploadError(err) {
    // The browser also refuses to send a file that was edited after it was chosen
    if (!err.response) {
        return "Unable to connect to server. If you changed the file, choose it again.";
    }

    if (err.response.status === 401) return "Your login has expired. Please log in again.";

    return err.response.data?.error || "Upload failed.";
}

// save = false: the server only checks the file
// corrections = { [Excel row]: { imei, serial } }
export async function postExcel(file, save, corrections) {
    const formData = new FormData();
    formData.append("corrections", JSON.stringify(corrections));
    formData.append("file", file);

    const { data } = await api.post("/admin/upload-imei", formData, { params: { save } });

    return { ...data, fileName: file.name };
}
