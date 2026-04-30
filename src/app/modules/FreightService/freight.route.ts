import express from "express"
import { FreightController } from "./freight.controller"
import authMiddleware from "../../middlewares/auth"
import validateRequest from "../../middlewares/validateRequest"
import { FreightValidation } from "./freight.validation"

const router = express.Router()

// ============ ROUTES ============

/**
 * POST /api/v1/freight/create-request
 * User creates a new freight request
 */
router.post(
  "/create-request",
  authMiddleware(),
  validateRequest(FreightValidation.createFreightSchema),
  FreightController.createFreight,
)

/**
 * GET /api/v1/freight/available
 * Driver views available freight requests
 */
router.get(
  "/available",
  authMiddleware(),
  FreightController.getAvailableFreight,
)

/**
 * POST /api/v1/freight/make-offer
 * Driver makes an offer on a freight request
 */
router.post(
  "/make-offer",
  authMiddleware(),
  validateRequest(FreightValidation.makeOfferSchema),
  FreightController.makeOffer,
)

/**
 * POST /api/v1/freight/accept-offer
 * User accepts a driver's offer
 */
router.post(
  "/accept-offer",
  authMiddleware(),
  validateRequest(FreightValidation.acceptOfferSchema),
  FreightController.acceptOffer,
)

/**
 * GET /api/v1/freight/:freightId
 * Get freight details (both user and driver)
 */
router.get("/:freightId", authMiddleware(), FreightController.getFreightDetails)

/**
 * POST /api/v1/freight/:freightId/start
 * Start freight delivery (driver endpoint)
 */
router.post(
  "/:freightId/start",
  authMiddleware(),
  FreightController.startFreight,
)

/**
 * POST /api/v1/freight/:freightId/confirm
 * Confirm freight delivery with PIN (driver endpoint)
 */
router.post(
  "/:freightId/confirm",
  authMiddleware(),
  validateRequest(FreightValidation.confirmDeliverySchema),
  FreightController.confirmDelivery,
)

/**
 * POST /api/v1/freight/:freightId/rate
 * Rate a completed freight delivery (user endpoint)
 */
router.post(
  "/:freightId/rate",
  authMiddleware(),
  validateRequest(FreightValidation.rateFreightSchema),
  FreightController.rateFreight,
)

/**
 * PATCH /api/v1/freight/:freightId/cancel
 * Cancel a freight request
 */
router.patch(
  "/:freightId/cancel",
  authMiddleware(),
  validateRequest(FreightValidation.cancelFreightSchema),
  FreightController.cancelFreight,
)

/**
 * GET /api/v1/freight/:freightId/tracking
 * Get real-time freight tracking
 */
router.get(
  "/:freightId/tracking",
  authMiddleware(),
  FreightController.getTracking,
)

/**
 * GET /api/v1/freight/history/user
 * Get user's freight history
 */
router.get("/history/user", authMiddleware(), FreightController.getUserHistory)

/**
 * GET /api/v1/freight/active/driver
 * Get driver's active freight deliveries
 */
router.get(
  "/active/driver",
  authMiddleware(),
  FreightController.getDriverActive,
)

export const freightRoutes = router
