import { UserRole } from "@prisma/client"
import express from "express"
import auth from "../../middlewares/auth"
import { CarRentalDashboardController } from "./carRentalDashboard.controller"

const router = express.Router()

router.get(
  "/",
  auth(UserRole.RENT_CAR, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getReviews,
)

router.get(
  "/reviews",
  auth(UserRole.RENT_CAR, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getReviews,
)

router.get(
  "/vehicle/get-my-vehicle",
  auth(UserRole.RENT_CAR, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getMyVehicles,
)

router.patch(
  "/vehicle/:vehicleId/status",
  auth(UserRole.RENT_CAR, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.updateVehicleStatus,
)

router.get(
  "/top-earning-vehicles",
  auth(UserRole.RENT_CAR, UserRole.USER, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getTopEarningVehicles,
)

router.get(
  "/bookings",
  auth(UserRole.RENT_CAR, UserRole.USER, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getBookings,
)

router.patch(
  "/bookings/:bookingId/status",
  auth(UserRole.RENT_CAR, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.updateBookingStatus,
)

router.patch(
  "/:reviewId/replay",
  auth(UserRole.RENT_CAR, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.replayReview,
)

// ------------------
router.get('/customers', CarRentalDashboardController.getAllCustomers);
router.get('/earnings/summary', CarRentalDashboardController.getEarningsSummary);
router.get('/earnings/trend', CarRentalDashboardController.getEarningsTrend);
router.get('/earnings/breakdown', CarRentalDashboardController.getRevenueBreakdown);
router.get('/earnings/transactions', CarRentalDashboardController.getTransactions);



export const CarRentalDashboardRoutes = router
