import express from "express";
import { CourierController } from "./courier.controller";
import auth from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import { UserRole } from "@prisma/client";
import { CourierValidation } from "./courier.validation";

const router = express.Router();

// ============ USER ROUTES ============

// POST /api/v1/courier/create-request — User creates a new delivery request
router.post(
  "/create-request",
  auth(UserRole.USER),
  validateRequest(CourierValidation.createDeliverySchema),
  CourierController.createDelivery,
);

// POST /api/v1/courier/find-driver — User initiates driver search (updates details and sets status to PENDING)
router.post(
  "/find-driver",
  auth(UserRole.USER),
  validateRequest(CourierValidation.findDriverSchema),
  CourierController.findDriver,
);

// POST /api/v1/courier/accept-offer — User accepts a courier's offer
router.post(
  "/accept-offer",
  auth(UserRole.USER),
  validateRequest(CourierValidation.acceptOfferSchema),
  CourierController.acceptOffer,
);

// PATCH /api/v1/courier/:deliveryId/cancel — User cancels a delivery
router.patch(
  "/:deliveryId/cancel",
  auth(UserRole.USER),
  validateRequest(CourierValidation.cancelDeliverySchema),
  CourierController.cancelDelivery,
);

// POST /api/v1/courier/:deliveryId/rate — User rates a completed delivery
router.post(
  "/:deliveryId/rate",
  auth(UserRole.USER),
  validateRequest(CourierValidation.rateDeliverySchema),
  CourierController.rateDelivery,
);

// GET /api/v1/courier/history — User delivery history
router.get(
  "/history",
  auth(UserRole.USER),
  CourierController.getUserDeliveryHistory,
);

// POST /api/v1/courier/:deliveryId/user-complete — User completes delivery
router.post(
  "/:deliveryId/user-complete",
  auth(UserRole.USER),
  CourierController.userCompleteDelivery,
);

// PATCH /api/v1/courier/:deliveryId/view-request — Increment view request
router.patch(
  "/:deliveryId/view-request",
  auth(UserRole.USER),
  CourierController.incrementViewRequest,
);

// ============ COURIER (DRIVER) ROUTES ============

// GET /api/v1/courier/available — Courier views available deliveries
router.get(
  "/available",
  auth(UserRole.USER),
  CourierController.getAvailableDeliveries,
);

// POST /api/v1/courier/make-offer — Courier makes an offer on a delivery
router.post(
  "/make-offer",
  auth(UserRole.USER),
  validateRequest(CourierValidation.makeOfferSchema),
  CourierController.makeOffer,
);

// PATCH /api/v1/courier/:deliveryId/start — Courier starts the delivery
router.patch(
  "/:deliveryId/start",
  auth(UserRole.USER),
  CourierController.startDelivery,
);

// PATCH /api/v1/courier/:deliveryId/arrive — Courier arrives at pickup
router.patch(
  "/:deliveryId/arrive",
  auth(UserRole.USER),
  CourierController.arriveDelivery,
);

// POST /api/v1/courier/:deliveryId/confirm — Courier confirms delivery with PIN
router.post(
  "/:deliveryId/confirm",
  auth(UserRole.USER),
  validateRequest(CourierValidation.confirmDeliverySchema),
  CourierController.confirmDelivery,
);

// POST /api/v1/courier/:deliveryId/confirm-payment — Courier confirms payment
router.post(
  "/:deliveryId/confirm-payment",
  auth(UserRole.USER),
  CourierController.driverConfirmPayment,
);

// GET /api/v1/courier/active — Courier's active deliveries
router.get(
  "/active",
  auth(UserRole.USER),
  CourierController.getCourierActiveDeliveries,
);

// ============ SHARED ROUTES (user + courier) ============

// GET /api/v1/courier/:deliveryId — Get delivery details
router.get(
  "/:deliveryId",
  auth(UserRole.USER),
  CourierController.getDeliveryDetails,
);

// GET /api/v1/courier/:deliveryId/tracking — Real-time tracking
router.get(
  "/:deliveryId/tracking",
  auth(UserRole.USER),
  CourierController.getDeliveryTracking,
);

export const CourierRoutes = router;
