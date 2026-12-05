// const express = require("express");

// const router = express.Router();

// const adminAuth =
//     require("../middleware/adminAuth");

// const commandController =
//     require("../controllers/adminCommandController");

// // Search devices by IMEI
// router.get(
//     "/commands/devices",
//     adminAuth,
//     commandController.searchDevices
// );

// // Publish command to selected devices
// router.post(
//     "/commands/send",
//     adminAuth,
//     commandController.sendCommand
// );

// module.exports = router;





const express = require("express");
const router = express.Router();

const adminAuth = require("../middleware/adminAuth");

const controller = require(
    "../controllers/adminCommandController"
);

router.get(
    "/commands/filters",
    adminAuth,
    controller.getFilterOptions
);

router.get(
    "/commands/devices",
    adminAuth,
    controller.searchDevices
);

router.post(
    "/commands/select-matching",
    adminAuth,
    controller.selectMatchingDevices
);

router.post(
    "/commands/send",
    adminAuth,
    controller.sendCommand
);

module.exports = router;