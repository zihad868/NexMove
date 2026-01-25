import express from "express"
import { CourierController } from "./courier.controller"
import { authMiddleware } from "../../middlewares/auth"
import validateRequest from "../../middlewares/validateRequest"
import { z } from "zod"

const router = express.Router()

// ============ VALIDATION SCHEMAS ============

const createDeliverySchema = z.object({
  body: z.object({
    deliveryType: z.enum(["STANDARD", "FRAGILE", "PERISHABLE", "URGENT"]),
    vehicleType: z.enum(["MOTORCYCLE", "CAR", "VAN"]),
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
    packageDescription: z.string().optional(),
    estimatedWeight: z.enum(["Light", "Medium", "Heavy"]).optional(),
    specialInstructions: z.string().optional(),
    senderName: z.string(),
    senderPhone: z.string(),
    senderEmail: z.string().email().optional(),
    receiverName: z.string(),
    receiverPhone: z.string(),
    receiverEmail: z.string().email().optional(),
  }),
})

const makeOfferSchema = z.object({
  body: z.object({
    deliveryId: z.string(),
    offeredPrice: z.number().positive(),
    estimatedTimeMin: z.number().positive(),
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

const rateDeliverySchema = z.object({
  body: z.object({
    rating: z.number().min(1).max(5),
    feedback: z.string().optional(),
  }),
})

const cancelDeliverySchema = z.object({
  body: z.object({
    reason: z.string(),
  }),
})

// ============ USER ROUTES ============

/**
 * POST /api/v1/courier/create-request
 * User creates a new delivery request
 */
router.post(
  "/create-request",
  authMiddleware(),
  validateRequest(createDeliverySchema),
  CourierController.createDelivery,
)

/**
 * GET /api/v1/courier/available-deliveries
 * Courier views available deliveries
 */
router.get(
  "/available-deliveries",
  authMiddleware(),
  CourierController.getAvailableDeliveries,
)

/**
 * POST /api/v1/courier/make-offer
 * Courier makes an offer on a delivery
 */
router.post(
  "/make-offer",
  authMiddleware(),
  validateRequest(makeOfferSchema),
  CourierController.makeOffer,
)

/**
 * POST /api/v1/courier/accept-offer
 * User accepts a courier's offer
 */
router.post(
  "/accept-offer",
  authMiddleware(),
  validateRequest(acceptOfferSchema),
  CourierController.acceptOffer,
)

/**
 * GET /api/v1/courier/:deliveryId
 * Get delivery details (both user and courier)
 */
router.get(
  "/:deliveryId",
  authMiddleware(),
  CourierController.getDeliveryDetails,
)

/**
 * POST /api/v1/courier/:deliveryId/confirm
 * Confirm delivery with PIN (courier endpoint)
 */
router.post(
  "/:deliveryId/confirm",
  authMiddleware(),
  validateRequest(confirmDeliverySchema),
  CourierController.confirmDelivery,
)

/**
 * POST /api/v1/courier/:deliveryId/rate
 * Rate a completed delivery (user endpoint)
 */
router.post(
  "/:deliveryId/rate",
  authMiddleware(),
  validateRequest(rateDeliverySchema),
  CourierController.rateDelivery,
)

/**
 * GET /api/v1/courier/:deliveryId/tracking
 * Get real-time delivery tracking
 */
router.get(
  "/:deliveryId/tracking",
  authMiddleware(),
  CourierController.getDeliveryTracking,
)

/**
 * PATCH /api/v1/courier/:deliveryId/cancel
 * Cancel a delivery
 */
router.patch(
  "/:deliveryId/cancel",
  authMiddleware(),
  validateRequest(cancelDeliverySchema),
  CourierController.cancelDelivery,
)

/**
 * POST /api/v1/courier/:deliveryId/start
 * Start delivery (courier begins route)
 */
router.post(
  "/:deliveryId/start",
  authMiddleware(),
  CourierController.startDelivery,
)

/**
 * GET /api/v1/courier/history/user
 * Get user's delivery history
 */
router.get(
  "/history/user",
  authMiddleware(),
  CourierController.getUserDeliveryHistory,
)

/**
 * GET /api/v1/courier/active/courier
 * Get courier's active deliveries
 */
router.get(
  "/active/courier",
  authMiddleware(),
  CourierController.getCourierActiveDeliveries,
)

export const courierRoutes = router
