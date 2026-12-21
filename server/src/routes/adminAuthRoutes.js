const express = require("express");
const router = express.Router();
const controller = require("../controllers/adminAuthController");
const adminAuth =
  require("../middleware/adminAuth");

const uploadExcel = require("../middleware/uploadExcel");

const { uploadIMEIs, undoUpload } = require("../controllers/adminUploadController");
const loggerController = require("../controllers/adminLoggerController");
const { changePassword } = require("../controllers/adminPasswordController");

router.get("/test", (req, res) => {
  res.json({
    message: "Admin routes working"
  });
});

router.post("/login", controller.login);

router.put("/password", adminAuth, changePassword);

router.get(
  "/profile",
  adminAuth,
  (req, res) => {

    res.json({
      message:
        "Protected route reached",

      admin:
        req.admin
    });

  }
);

router.post(

    "/upload-imei",

    adminAuth,

    uploadExcel,

    uploadIMEIs

);

router.post("/upload-imei/undo", adminAuth, undoUpload);

router.get("/logger-stats", adminAuth, loggerController.getLoggerStats);
router.get("/loggers", adminAuth, loggerController.getLoggers);
router.get("/loggers/excel", adminAuth, loggerController.downloadExcel);
router.post("/loggers", adminAuth, loggerController.addLoggers);
router.post("/loggers/serial", adminAuth, loggerController.addSerial);
router.put("/loggers/serial", adminAuth, loggerController.changeSerial);

module.exports = router;