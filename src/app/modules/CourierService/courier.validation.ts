import { z } from "zod";

const createDeliverySchema = z.object({
  body: z.object({
    deliveryType: z.enum(["STANDARD", "FRAGILE", "PERISHABLE", "URGENT"]).optional(),
    vehicleType: z.enum(["MOTORCYCLE", "CAR", "VAN"]),
    paymentMethod: z.enum(["CASH", "CARD", "BANK_TRANSFER"]).optional(),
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
    senderName: z.string().optional(),
    senderPhone: z.string().optional(),
    senderEmail: z.string().email().optional(),
    receiverName: z.string().optional(),
    receiverPhone: z.string().optional(),
    receiverEmail: z.string().email().optional(),
  }),
});

const makeOfferSchema = z.object({
  body: z.object({
    deliveryId: z.string(),
    offeredPrice: z.number().positive(),
    estimatedTimeMin: z.number().positive(),
    message: z.string().optional(),
  }),
});

const acceptOfferSchema = z.object({
  body: z.object({
    offerId: z.string(),
  }),
});

const confirmDeliverySchema = z.object({
  body: z.object({
    pin: z.string().length(4),
  }),
});

const rateDeliverySchema = z.object({
  body: z.object({
    rating: z.number().min(1).max(5),
    feedback: z.string().optional(),
  }),
});

const cancelDeliverySchema = z.object({
  body: z.object({
    reason: z.string().min(1),
  }),
});

const findDriverSchema = z.object({
  body: z.object({
    deliveryId: z.string(),
    offeredPrice: z.number().optional(),
    autoAcceptEnabled: z.boolean().optional(),
    packageDescription: z.string().optional(),
    estimatedWeight: z.enum(["Light", "Medium", "Heavy"]).optional(),
    specialInstructions: z.string().optional(),
    senderName: z.string().optional(),
    senderPhone: z.string().optional(),
    senderEmail: z.string().email().optional(),
    receiverName: z.string().optional(),
    receiverPhone: z.string().optional(),
    receiverEmail: z.string().email().optional(),
  }),
});

export const CourierValidation = {
  createDeliverySchema,
  makeOfferSchema,
  acceptOfferSchema,
  confirmDeliverySchema,
  rateDeliverySchema,
  cancelDeliverySchema,
  findDriverSchema,
};
