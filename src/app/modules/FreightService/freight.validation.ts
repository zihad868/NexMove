import { z } from "zod"

const createFreightSchema = z.object({
  body: z.object({
    vehicleSize: z.enum(["SMALL_TRUCK", "VAN", "BOX_TRUCK"]),
    paymentMethod: z.enum(["CASH", "CARD", "BANK_TRANSFER"]).optional(),
    pickupLat: z.number(),
    pickupLng: z.number(),
    pickupAddress: z.string().optional(),
    destinationLat: z.number(),
    destinationLng: z.number(),
    receiverName: z.string(),
    receiverPhone: z.string(),
    destinationAddress: z.string().optional(),
    offeredPrice: z.number().optional(),
    autoAcceptEnabled: z.boolean().optional(),
    autoAcceptPrice: z.number().optional(),
    cargoDescription: z.string().optional(),
    cargoPhotos: z.array(z.string()).optional(),
    loadersRequired: z.number().int().min(0).optional(),
    specialInstructions: z.string().optional(),
    scheduledAt: z.string().datetime().optional()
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

const findDriverSchema = z.object({
  body: z.object({
    freightId: z.string(),
    paymentMethod: z.enum(["CASH", "CARD", "BANK_TRANSFER"]).optional(),
    offeredPrice: z.number().positive().optional(),
    autoAcceptEnabled: z.boolean().optional(),
    autoAcceptPrice: z.number().positive().optional(),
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

export const FreightValidation = {
  createFreightSchema,
  findDriverSchema,
  makeOfferSchema,
  acceptOfferSchema,
  confirmDeliverySchema,
  rateFreightSchema,
  cancelFreightSchema,
}
