// src/routes/driver.route.ts
import { Router } from "express"
import { DriverController } from "./driver.controller"

const router = Router()

// Public or admin only
router.post("/create", DriverController.createDriver)

// Admin or debug only
router.get("/", DriverController.getAllDrivers)

// Driver only - update own location
router.post("/update-location", DriverController.updateDriverLocation)

// Passenger only - find nearby drivers
router.get("/nearby", DriverController.findNearbyDrivers)

export const DriverRoutes = router
