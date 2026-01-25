import express from "express"
import { FreightController } from "./freight.controller"
import authMiddleware from "../../middlewares/auth"
import validateRequest from "../../middlewares/validateRequest"
import { z } from "zod"

const router = express.Router()

// ============ VALIDATION SCHEMAS ============

const createFreightSchema = z.object({
  body: z.object({
    vehicleSize: z.enum(["SMALL_TRUCK", "VAN", "BOX_TRUCK"]),
    paymentMethod: z.enum(["CASH", "CARD", "BANK_TRANSFER"]),
    pickupLat: z.number(),
    pickupLng: z.number(),
    pickupAddress: z.string().optional(),
    destinationLat: z.number(),
    destinationLng: z.number(),
    destinationAddress: z.string().optional(),
    offeredPrice: z.number().optional(),
    autoAcceptEnabled: z.boolean().optional(),
    autoAcceptPrice: z.number().optional(),
    cargoDescription: z.string().optional(),
    cargoPhotos: z.array(z.string()).optional(),
    loadersRequired: z.number().int().min(0).optional(),
    specialInstructions: z.string().optional(),
    scheduledAt: z.string().datetime().optional(),
  }),
})

const makeOfferSchema = z.object({
  body: z.object({
    freightId: z.string(),
    offeredPrice: z.number().positive(),
    estimatedTimeMin: z.number().int().positive().optional(),
    message: z.string().optional(),
  }),
})

const acceptOfferSchema = z.object({
  body: z.object({
    offerId: z.string(),
  }),
})

const confirmDeliverySchema = z.object({
  body: z.object({
    pin: z.string().length(4),
  }),
})

const rateFreightSchema = z.object({
  body: z.object({
    rating: z.number().int().min(1).max(5),
    feedback: z.string().optional(),
    tags: z.array(z.string()).optional(),
  }),
})

const cancelFreightSchema = z.object({
  body: z.object({
    reason: z.string(),
  }),
})

// ============ ROUTES ============

/**
 * POST /api/v1/freight/create-request
 * User creates a new freight request
 */
router.post(
  "/create-request",
  authMiddleware(),
  validateRequest(createFreightSchema),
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
  validateRequest(makeOfferSchema),
  FreightController.makeOffer,
)

/**
 * POST /api/v1/freight/accept-offer
 * User accepts a driver's offer
 */
router.post(
  "/accept-offer",
  authMiddleware(),
  validateRequest(acceptOfferSchema),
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
  validateRequest(confirmDeliverySchema),
  FreightController.confirmDelivery,
)

/**
 * POST /api/v1/freight/:freightId/rate
 * Rate a completed freight delivery (user endpoint)
 */
router.post(
  "/:freightId/rate",
  authMiddleware(),
  validateRequest(rateFreightSchema),
  FreightController.rateFreight,
)

/**
 * PATCH /api/v1/freight/:freightId/cancel
 * Cancel a freight request
 */
router.patch(
  "/:freightId/cancel",
  authMiddleware(),
  validateRequest(cancelFreightSchema),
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
