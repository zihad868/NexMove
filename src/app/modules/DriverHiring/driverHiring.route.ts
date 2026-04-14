import express from "express";
import { DriverHiringController } from "./driverHiring.controller";
import auth from "../../middlewares/auth";
import { UserRole } from "@prisma/client";
import validateRequest from "../../middlewares/validateRequest";
import { upload } from "../../utils/multer";
import { z } from "zod";
import { NextFunction, Request, Response } from "express";

const router = express.Router();

const parseBody = (req: Request, res: Response, next: NextFunction) => {
  if (req.body.data && typeof req.body.data === "string") {
    try {
      req.body = JSON.parse(req.body.data);
    } catch (err) {
      // Ignore parse errors, validation will catch it
    }
  } else if (req.body.body && typeof req.body.body === "string") {
    try {
      req.body = JSON.parse(req.body.body);
    } catch (err) {
      // Ignore parse errors, validation will catch it
    }
  }
  next();
};

const parseBoolean = (value: unknown) => {
  if (typeof value === "string") {
    return value.toLowerCase() === "true";
  }
  return value;
};

const parseNumber = (value: unknown) => {
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? value : parsed;
  }
  return value;
};

const parseJson = (value: unknown) => {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
};

// Validation schemas
const createHiringSchema = z.object({
  body: z.object({
    startDateTime: z.preprocess(
      (value) => (typeof value === "string" ? value.trim() : value),
      z.string().refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid date format for startDateTime",
      }),
    ),
    endDateTime: z.preprocess(
      (value) => (typeof value === "string" ? value.trim() : value),
      z.string().refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid date format for endDateTime",
      }),
    ),
    pickupLat: z.preprocess(parseNumber, z.number()),
    pickupLng: z.preprocess(parseNumber, z.number()),
    pickupAddress: z.string(),
    vehicleOwnership: z.enum(["USER_PROVIDES", "DRIVER_PROVIDES"]),
    userVehicle: z.preprocess(
      parseJson,
      z
        .object({
          vehicleType: z.string(),
          carBrand: z.string(),
          carModel: z.string(),
          transmission: z.string(),
          licensePlate: z.string().optional(),
          carColor: z.string().optional(),
          carImages: z.preprocess(parseJson, z.array(z.string()).optional()),
        })
        .optional(),
    ),
    requestedVehicleType: z.string().optional(),
    requestedCarBrand: z.string().optional(),
    requestedCarModel: z.string().optional(),
    requestedTransmission: z.string().optional(),
    offeredPrice: z.preprocess(parseNumber, z.number().optional()),
    autoAcceptEnabled: z.preprocess(parseBoolean, z.boolean().optional()),
    autoAcceptPrice: z.preprocess(parseNumber, z.number().optional()),
    paymentMethod: z.enum(["CASH", "CARD", "BANK_TRANSFER"]).optional(),
    specialRequests: z.string().optional(),
    carPictures: z.preprocess(parseJson, z.array(z.string()).optional()),
    stops: z.preprocess(
      parseJson,
      z
        .array(
          z.object({
            sequence: z.preprocess(parseNumber, z.number()),
            lat: z.preprocess(parseNumber, z.number()),
            lng: z.preprocess(parseNumber, z.number()),
            address: z.string(),
          }),
        )
        .optional(),
    ),
  }),
});

const makeOfferSchema = z.object({
  body: z.object({
    hiringId: z.string(),
    dailyRate: z.number().positive(),
    totalPrice: z.number().positive(),
    message: z.string().optional(),
    driverProvidesVehicle: z.boolean().optional(),
    vehicleDetails: z
      .object({
        vehicleType: z.string(),
        carBrand: z.string(),
        carModel: z.string(),
        transmission: z.string(),
        licensePlate: z.string().optional(),
        carColor: z.string().optional(),
      })
      .optional(),
  }),
});

const acceptOfferSchema = z.object({
  body: z.object({
    offerId: z.string(),
  }),
});

const completeHiringSchema = z.object({
  body: z.object({
    hiringId: z.string(),
  }),
});

const rateHiringSchema = z.object({
  body: z.object({
    hiringId: z.string(),
    rating: z.number().min(1).max(5),
    feedback: z.string().optional(),
    tags: z.array(z.string()).optional(),
  }),
});

const cancelHiringSchema = z.object({
  body: z.object({
    reason: z.string().min(1),
  }),
});

const raiseFareSchema = z.object({
  body: z.object({
    newDailyRate: z.number().positive(),
  }),
});

// User routes
router.post(
  "/create",
  auth(UserRole.USER),
  upload.array("carPictures", 10),
  parseBody,
  validateRequest(createHiringSchema),
  DriverHiringController.createHiring,
);

router.post(
  "/accept-offer",
  auth(UserRole.USER),
  validateRequest(acceptOfferSchema),
  DriverHiringController.acceptOffer,
);

router.post(
  "/complete",
  auth(UserRole.USER),
  validateRequest(completeHiringSchema),
  DriverHiringController.completeHiring,
);

router.post(
  "/rate",
  auth(UserRole.USER),
  validateRequest(rateHiringSchema),
  DriverHiringController.rateHiring,
);

router.patch(
  "/:hiringId/cancel",
  auth(UserRole.USER),
  validateRequest(cancelHiringSchema),
  DriverHiringController.cancelHiring,
);

router.patch(
  "/:hiringId/raise-fare",
  auth(UserRole.USER),
  validateRequest(raiseFareSchema),
  DriverHiringController.raiseFare,
);

router.get(
  "/history",
  auth(UserRole.USER),
  DriverHiringController.getUserHiringHistory,
);

// Driver routes
router.get(
  "/available",
  auth(UserRole.USER),
  DriverHiringController.getAvailableHirings,
);

router.post(
  "/make-offer",
  auth(UserRole.USER),
  validateRequest(makeOfferSchema),
  DriverHiringController.makeOffer,
);

router.patch(
  "/:hiringId/start",
  auth(UserRole.USER),
  DriverHiringController.startHiring,
);

router.get(
  "/active",
  auth(UserRole.USER),
  DriverHiringController.getDriverActiveHirings,
);

// Shared routes (both user and driver)
router.get(
  "/:hiringId",
  auth(UserRole.USER, UserRole.USER),
  DriverHiringController.getHiringDetails,
);

router.get(
  "/:hiringId/tracking",
  auth(UserRole.USER, UserRole.USER),
  DriverHiringController.getHiringTracking,
);

export const DriverHiringRoutes = router;
