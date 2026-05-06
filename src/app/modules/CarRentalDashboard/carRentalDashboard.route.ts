import { UserRole } from "@prisma/client"
import express from "express"
import auth from "../../middlewares/auth"
import { CarRentalDashboardController } from "./carRentalDashboard.controller"

const router = express.Router()

router.get(
  "/",
  auth(UserRole.COMPANY, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getReviews,
)

router.get(
  "/reviews",
  auth(UserRole.COMPANY, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getReviews,
)

router.get(
  "/vehicle/get-my-vehicle",
  auth(UserRole.COMPANY, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getMyVehicles,
)

router.patch(
  "/vehicle/:vehicleId/status",
  auth(UserRole.COMPANY, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.updateVehicleStatus,
)

router.get(
  "/top-earning-vehicles",
  auth(UserRole.COMPANY, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getTopEarningVehicles,
)

router.get(
  "/bookings",
  auth(UserRole.COMPANY, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getBookings,
)

router.patch(
  "/bookings/:bookingId/status",
  auth(UserRole.COMPANY, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.updateBookingStatus,
)

router.patch(
  "/:reviewId/replay",
  auth(UserRole.COMPANY, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.replayReview,
)

export const CarRentalDashboardRoutes = router
