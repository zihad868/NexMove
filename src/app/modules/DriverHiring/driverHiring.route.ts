import express from "express"
import { DriverHiringController } from "./driverHiring.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"
import validateRequest from "../../middlewares/validateRequest"
import { z } from "zod"

const router = express.Router()

// Validation schemas
const createHiringSchema = z.object({
  body: z.object({
    startDateTime: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format for startDateTime",
    }),
    endDateTime: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format for endDateTime",
    }),
    pickupLat: z.number(),
    pickupLng: z.number(),
    pickupAddress: z.string(),
    vehicleOwnership: z.enum(["USER_PROVIDES", "DRIVER_PROVIDES"]),
    userVehicle: z
      .object({
        vehicleType: z.string(),
        carBrand: z.string(),
        carModel: z.string(),
        transmission: z.string(),
        licensePlate: z.string().optional(),
        carColor: z.string().optional(),
        carImages: z.array(z.string()).optional(),
      })
      .optional(),
    requestedVehicleType: z.string().optional(),
    requestedCarBrand: z.string().optional(),
    requestedCarModel: z.string().optional(),
    requestedTransmission: z.string().optional(),
    offeredPrice: z.number().optional(),
    autoAcceptEnabled: z.boolean().optional(),
    autoAcceptPrice: z.number().optional(),
    paymentMethod: z.string().optional(),
    specialRequests: z.string().optional(),
    stops: z
      .array(
        z.object({
          sequence: z.number(),
          lat: z.number(),
          lng: z.number(),
          address: z.string(),
        }),
      )
      .optional(),
  }),
})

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
})

const acceptOfferSchema = z.object({
  body: z.object({
    offerId: z.string(),
  }),
})

const completeHiringSchema = z.object({
  body: z.object({
    hiringId: z.string(),
  }),
})

const rateHiringSchema = z.object({
  body: z.object({
    hiringId: z.string(),
    rating: z.number().min(1).max(5),
    feedback: z.string().optional(),
    tags: z.array(z.string()).optional(),
  }),
})

const cancelHiringSchema = z.object({
  body: z.object({
    reason: z.string().min(1),
  }),
})

const raiseFareSchema = z.object({
  body: z.object({
    newDailyRate: z.number().positive(),
  }),
})

// User routes
router.post(
  "/create",
  auth(UserRole.USER),
  validateRequest(createHiringSchema),
  DriverHiringController.createHiring,
)

router.post(
  "/accept-offer",
  auth(UserRole.USER),
  validateRequest(acceptOfferSchema),
  DriverHiringController.acceptOffer,
)

router.post(
  "/complete",
  auth(UserRole.USER),
  validateRequest(completeHiringSchema),
  DriverHiringController.completeHiring,
)

router.post(
  "/rate",
  auth(UserRole.USER),
  validateRequest(rateHiringSchema),
  DriverHiringController.rateHiring,
)

router.patch(
  "/:hiringId/cancel",
  auth(UserRole.USER),
  validateRequest(cancelHiringSchema),
  DriverHiringController.cancelHiring,
)

router.patch(
  "/:hiringId/raise-fare",
  auth(UserRole.USER),
  validateRequest(raiseFareSchema),
  DriverHiringController.raiseFare,
)

router.get(
  "/history",
  auth(UserRole.USER),
  DriverHiringController.getUserHiringHistory,
)

// Driver routes
router.get(
  "/available",
  auth(UserRole.DRIVER),
  DriverHiringController.getAvailableHirings,
)

router.post(
  "/make-offer",
  auth(UserRole.DRIVER),
  validateRequest(makeOfferSchema),
  DriverHiringController.makeOffer,
)

router.patch(
  "/:hiringId/start",
  auth(UserRole.DRIVER),
  DriverHiringController.startHiring,
)

router.get(
  "/active",
  auth(UserRole.DRIVER),
  DriverHiringController.getDriverActiveHirings,
)

// Shared routes (both user and driver)
router.get(
  "/:hiringId",
  auth(UserRole.USER, UserRole.DRIVER),
  DriverHiringController.getHiringDetails,
)

router.get(
  "/:hiringId/tracking",
  auth(UserRole.USER, UserRole.DRIVER),
  DriverHiringController.getHiringTracking,
)

export const DriverHiringRoutes = router
