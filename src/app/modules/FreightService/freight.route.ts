import express from "express"
import { FreightController } from "./freight.controller"
import authMiddleware from "../../middlewares/auth"
import validateRequest from "../../middlewares/validateRequest"
import { FreightValidation } from "./freight.validation"
import { upload } from "../../utils/multer"
import ApiError from "../../../errors/ApiErrors"

const router = express.Router()

const parseBody = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.body.data && typeof req.body.data === "string") {
    try {
      req.body = JSON.parse(req.body.data);
    } catch (err) {
      console.error("Failed to parse req.body.data:", req.body.data);
      return next(new ApiError(400, "Invalid JSON format in 'data' field. Please ensure it is a valid JSON string."));
    }
  } else if (req.body.body && typeof req.body.body === "string") {
    try {
      req.body = JSON.parse(req.body.body);
    } catch (err) {
      console.error("Failed to parse req.body.body:", req.body.body);
      return next(new ApiError(400, "Invalid JSON format in 'body' field. Please ensure it is a valid JSON string."));
    }
  }
  next();
};

// ============ ROUTES ============

/**
 * POST /api/v1/freight/create-request
 * User creates a new freight request
 */
router.post(
  "/create-request",
  authMiddleware(),
  upload.array("cargoPhotos", 10),
  parseBody,
  validateRequest(FreightValidation.createFreightSchema),
  FreightController.createFreight,
)

/**
 * POST /api/v1/freight/find-driver
 * User initiates driver search
 * search by  user
 */
router.post(
  "/find-driver",
  authMiddleware(),
  validateRequest(FreightValidation.findDriverSchema),
  FreightController.findDriver,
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
 * POST /api/v1/freight/:freightId/arrive
 * Driver arrived at pickup (driver endpoint)
 */
router.post(
  "/:freightId/arrive",
  authMiddleware(),
  FreightController.arriveFreight,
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

/**
 * POST /api/v1/freight/:freightId/user-complete
 * User marks freight as completed
 */
router.post(
  "/:freightId/user-complete",
  authMiddleware(),
  FreightController.userCompleteFreight,
)

/**
 * POST /api/v1/freight/:freightId/confirm-payment
 * Driver confirms payment received
 */
router.post(
  "/:freightId/confirm-payment",
  authMiddleware(),
  FreightController.driverConfirmPayment,
)

/**
 * PATCH /api/v1/freight/:freightId/view-request
 * Increment view request counter
 */
router.patch(
  "/:freightId/view-request",
  authMiddleware(),
  FreightController.incrementViewRequest,
)

export const freightRoutes = router
