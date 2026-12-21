// =====================================================
// CHANGE PASSWORD of the logged in admin (Profile page)
//
// PUT /api/admin/password { currentPassword, newPassword }
//   -> { changed: true }
// =====================================================

const bcrypt = require("bcryptjs");

const pool = require("../config/database");

// Same as in frontend ChangePassword.jsx
const MIN_LENGTH = 8;

// bcrypt ignores everything after 72 bytes
const MAX_BYTES = 72;

function findError(currentPassword, newPassword) {
    if (typeof currentPassword !== "string" || currentPassword === "") {
        return "Please enter the current password.";
    }
    if (typeof newPassword !== "string" || newPassword.length < MIN_LENGTH) {
        return `The new password needs at least ${MIN_LENGTH} characters.`;
    }
    if (Buffer.byteLength(newPassword) > MAX_BYTES) {
        return `The new password is too long. The most is ${MAX_BYTES} characters.`;
    }
    if (newPassword === currentPassword) {
        return "The new password is the same as the current one.";
    }
    return "";
}

exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body || {};

        const error = findError(currentPassword, newPassword);
        if (error) return res.status(400).json({ error });

        const [admins] = await pool.execute("SELECT password FROM admins WHERE id = ?", [
            req.admin.id,
        ]);
        if (admins.length === 0) {
            return res.status(404).json({ error: "This admin account no longer exists." });
        }

        const correct = await bcrypt.compare(currentPassword, admins[0].password);
        if (!correct) {
            return res.status(400).json({ error: "The current password is wrong." });
        }

        const hash = await bcrypt.hash(newPassword, 10);
        await pool.execute("UPDATE admins SET password = ? WHERE id = ?", [hash, req.admin.id]);

        return res.json({ changed: true });
    } catch (err) {
        console.error("Change password:", err);
        return res.status(500).json({ error: "The password could not be changed." });
    }
};
