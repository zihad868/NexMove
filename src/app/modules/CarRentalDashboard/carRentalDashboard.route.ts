import { UserRole } from "@prisma/client"
import express from "express"
import auth from "../../middlewares/auth"
import { CarRentalDashboardController } from "./carRentalDashboard.controller"

const router = express.Router()

router.get(
  "/",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.getReviews,
)

router.patch(
  "/:reviewId/replay",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentalDashboardController.replayReview,
)

export const CarRentalDashboardRoutes = router
