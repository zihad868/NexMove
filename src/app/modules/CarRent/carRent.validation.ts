import { z } from 'zod';

const create = z.object({
  body: z.object({
    vehicleId: z.string({
      required_error: 'Vehicle ID is required',
    }),
    pickupLat: z.string({
      required_error: 'Pickup latitude is required',
    }),
    pickupLong: z.string({
      required_error: 'Pickup longitude is required',
    }),
    pickupAdress: z.string().optional(),
    returnLat: z.string({
      required_error: 'Return latitude is required',
    }),
    returnLong: z.string({
      required_error: 'Return longitude is required',
    }),
    returnAdress: z.string().optional(),
    pickupDate: z.string({
      required_error: 'Pickup date is required',
    }),
    returnDate: z.string({
      required_error: 'Return date is required',
    }),
    hasChildSeat: z.boolean().optional(),
    hasDashCam: z.boolean().optional(),
    hasCleaning: z.boolean().optional(),
    hasPetFriendly: z.boolean().optional(),
  }),
});

const updateStatus = z.object({
  body: z.object({
    requestStatus: z.enum(['ACCEPTED', 'REJECTED', 'CANCELLED'], {
      required_error: 'Status is required',
    }),
  }),
});

export const CarRentValidation = {
  create,
  updateStatus,
};
