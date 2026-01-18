// src/routes/driver.route.ts
import { Router } from "express"
import { DriverController } from "./driver.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"

const router = Router()

// Public or admin only
router.post("/create", DriverController.createDriver)

// Admin or debug only
router.get(
  "/",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  DriverController.getAllDrivers
)

// Driver only - update own location
router.post(
  "/update-location",
  auth(UserRole.DRIVER),
  DriverController.updateDriverLocation
)

// Passenger only - find nearby drivers
router.get("/nearby", auth(UserRole.USER), DriverController.findNearbyDrivers)

export const DriverRoutes = router
