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
  auth(UserRole.USER),
  DriverController.updateDriverLocation
)

// Passenger only - find nearby drivers
router.get("/nearby", auth(UserRole.USER), DriverController.findNearbyDrivers)

// Driver performance stats - query param: period (daily | monthly)
// IMPORTANT: Must be before /:id route to avoid matching "performance" as an ID
router.get(
  "/performance/stats",
  auth(UserRole.USER),
  DriverController.getDriverPerformance
)

// Driver earnings - query param: period (daily | weekly | monthly)
// IMPORTANT: Must be before /:id route to avoid matching "earnings" as an ID
router.get(
  "/earnings/stats",
  auth(UserRole.USER),
  DriverController.getDriverEarnings
)

// Driver today ride stats
router.get(
  "/today-ride",
  auth(),
  DriverController.getTodayRide
)

// Ride performance stats
router.get(
  "/get-ride-performance",
  auth(UserRole.USER),
  DriverController.getRidePerformance
)

// Ride earning overview
router.get(
  "/get-earning-overview",
  auth(UserRole.USER),
  DriverController.getEarningOverview
)

// Get ride metrics
router.get(
  "/get-ride-metrics",
  auth(UserRole.USER),
  DriverController.getRideMetrics
)

// Get driver by ID - must be last to avoid catching other routes
router.get(
  "/:id",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.USER),
  DriverController.getDriverById
)

export const DriverRoutes = router
