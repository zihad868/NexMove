import { z } from "zod";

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
    offeredPrice: z.number().positive(),
  }),
});

export const DriverHiringValidation = {
  createHiringSchema,
  makeOfferSchema,
  acceptOfferSchema,
  completeHiringSchema,
  rateHiringSchema,
  cancelHiringSchema,
  raiseFareSchema,
};
