import express from "express"
import { locationController } from "./location.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"

const router = express.Router()

/**
 * Location Tracking Routes
 */

// Update driver's location
router.post(
  "/update",
  auth(UserRole.USER),
  locationController.updateDriverLocation
)

// Get driver's current location
router.get("/driver/:driverId", locationController.getDriverLocation)

// Get driver's online status
router.get("/driver/:driverId/status", locationController.getOnlineStatus)

// Find nearby drivers
router.get("/nearby", auth(UserRole.USER), locationController.getNearbyDrivers)

// Set driver online
router.post("/online", auth(UserRole.USER), locationController.setOnline)

// Set driver offline
router.post("/offline", auth(UserRole.USER), locationController.setOffline)

export const locationRoutes = router
