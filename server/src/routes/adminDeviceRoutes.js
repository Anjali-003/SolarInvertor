const express = require("express");

const router = express.Router();

const adminAuth =
    require("../middleware/adminAuth");

const deviceController =
    require("../controllers/adminDeviceController");

const registerController =
    require("../controllers/adminRegisterController");

const energyController =
    require("../controllers/energyController");

const messageController =
    require("../controllers/messageController");


// =====================================================
// ADMIN DEVICE ROUTES
// =====================================================

router.get(
    "/devices",
    adminAuth,
    deviceController.getAdminDevices
);

router.get(
    "/devices/counts",
    adminAuth,
    deviceController.getAdminDeviceCounts
);


// Register a new device directly.
router.get("/register/options", adminAuth, registerController.getOptions);
router.get("/register/loggers", adminAuth, registerController.getWaitingLoggers);
router.get("/register/imeis", adminAuth, registerController.getWaitingImeis);
router.post("/register", adminAuth, registerController.registerLoggers);


// router.get(
//     "/devices/:id",
//     adminAuth,
//     deviceController.getDeviceDetails
// );


router.get(
    "/devices/:id/details",
    adminAuth,
    deviceController.getAdminDeviceDetails
);


// Live values, generation, CUF and charts: ?imei=, same functions
// as the user's routes, so admin and user see the same numbers.
router.get(
    "/latest-message",
    adminAuth,
    messageController.getLatestMessage
);


router.get(
    "/energy/summary",
    adminAuth,
    energyController.getEnergySummary
);


router.get(
    "/energy/chart",
    adminAuth,
    energyController.getEnergyChart
);


module.exports = router;
