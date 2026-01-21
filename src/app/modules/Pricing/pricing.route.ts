import { Router } from "express"
import { PricingController } from "./pricing.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"

const router = Router()

// Get pricing configuration (public)
router.get("/", PricingController.getPricingConfig)

// Get base price quote (public)
router.get("/quote", PricingController.getBasePriceQuote)

// Update pricing configuration (admin only)
router.patch(
  "/",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  PricingController.updatePricingConfig,
)

export const PricingRoutes = router
