import express from "express"
import { locationController } from "./location.controller"

const router = express.Router()

/**
 * Location Tracking Routes
 */

// Update driver's location
router.post("/update", locationController.updateDriverLocation)

// Get driver's current location
router.get("/driver/:driverId", locationController.getDriverLocation)

// Get driver's online status
router.get("/driver/:driverId/status", locationController.getOnlineStatus)

// Find nearby drivers
router.get("/nearby", locationController.getNearbyDrivers)

// Set driver online
router.post("/online", locationController.setOnline)

// Set driver offline
router.post("/offline", locationController.setOffline)

export const locationRoutes = router
