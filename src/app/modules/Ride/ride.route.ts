import { Router } from "express"
import { RideController } from "./ride.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"

const router = Router()

// User creates a ride request
router.post("/", auth(UserRole.USER), RideController.createRide)

// Get available rides for driver
router.get(
  "/available",
  auth(UserRole.DRIVER),
  RideController.getAvailableRides,
)

// Get user's rides
router.get("/user", auth(UserRole.USER), RideController.getUserRides)

// Get driver's rides
router.get("/driver", auth(UserRole.DRIVER), RideController.getDriverRides)

// Driver makes counter-offer
router.post(
  "/:id/counter-offer",
  auth(UserRole.DRIVER),
  RideController.makeCounterOffer,
)

// User accepts counter-offer
router.post(
  "/:id/accept-offer",
  auth(UserRole.USER),
  RideController.acceptCounterOffer,
)

// Driver accepts ride at original price
router.post("/:id/accept", auth(UserRole.DRIVER), RideController.acceptRide)

// Driver starts the ride
router.patch(
  "/:id/start",
  auth(UserRole.DRIVER),
  RideController.updateRideStatus,
)

// Driver completes the ride
router.patch(
  "/:id/complete",
  auth(UserRole.DRIVER),
  RideController.updateRideStatus,
)

// Driver rejects the ride
router.patch(
  "/:id/reject",
  auth(UserRole.DRIVER),
  RideController.updateRideStatus,
)

// User cancels the ride
router.patch(
  "/:id/cancel",
  auth(UserRole.USER),
  RideController.updateRideStatus,
)

// User toggles auto-accept for ride
router.patch(
  "/:id/auto-accept",
  auth(UserRole.USER),
  RideController.toggleAutoAccept,
)

// Admin override - update ride status
router.patch(
  "/:id/status",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  RideController.updateRideStatus,
)

// Get ride by ID
router.get(
  "/:id",
  auth(UserRole.USER, UserRole.DRIVER, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  RideController.getRideById,
)

export const RideRoutes = router
