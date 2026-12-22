const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadPath = path.join(__dirname, "../../temp/uploads");

if (!fs.existsSync(uploadPath)) {

    fs.mkdirSync(uploadPath, {
        recursive: true
    });

}

// Configure how uploaded files are stored
const storage = multer.diskStorage({

    destination: function (req, file, cb) {

        cb(null, uploadPath);

    },

    filename: function (req, file, cb) {

        const timestamp = new Date()
            .toISOString()
            .replace(/:/g, "-")
            .replace(/\..+/, "");

        cb(
            null,
            `imei-upload-${timestamp}${path.extname(file.originalname)}`
        );

    }

});

// Only allow Excel files
function fileFilter(req, file, cb) {

    const allowedExtensions = [
        ".xlsx"
    ];

    const extension = path
        .extname(file.originalname)
        .toLowerCase();

    if (!allowedExtensions.includes(extension)) {

        return cb(
            new Error(
                "Only .xlsx files are allowed. Please save the file as .xlsx and upload again."
            ),
            false
        );

    }

    cb(null, true);

}

const upload = multer({

    storage,

    fileFilter,

    limits: {

        fileSize: 5 * 1024 * 1024

    }

});

// Sends upload errors (wrong type, too big) as JSON, so the page can show them.
module.exports = (req, res, next) => {

    upload.single("file")(req, res, (err) => {

        if (!err) {
            return next();
        }

        const message = err.code === "LIMIT_FILE_SIZE"
            ? "Maximum file size is 5 MB."
            : err.message;

        return res.status(400).json({ error: message });

    });

};