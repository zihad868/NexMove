import { UserStatus } from "@prisma/client";
import { z } from "zod";

const updateCustomer = z.object({
  body: z.object({
    firstName: z.string().optional(),
    middleName: z.string().optional(),
    lastName: z.string().optional(),
    phoneNumber: z.string().optional(),
    profileImage: z.string().url().optional(),
    status: z.nativeEnum(UserStatus).optional(),
    isVerified: z.boolean().optional(),
    isPhoneVerified: z.boolean().optional(),
    needsPasswordChange: z.boolean().optional(),
  }),
});

const updateDriver = z.object({
  body: z.object({
    licenseNumber: z.string().optional(),
    vehicleDetails: z.string().optional(),
    isAvailable: z.boolean().optional(),
    isVerified: z.boolean().optional(),
    user: z
      .object({
        firstName: z.string().optional(),
        middleName: z.string().optional(),
        lastName: z.string().optional(),
        phoneNumber: z.string().optional(),
        profileImage: z.string().optional(),
        status: z.nativeEnum(UserStatus).optional(),
      })
      .optional(),
  }),
});

const createNotification = z.object({
  body: z.object({
    receiverId: z.string({
      required_error: "Receiver ID is required",
    }),
    senderId: z.string().optional(),
    title: z.string({
      required_error: "Title is required",
    }).min(1, "Title cannot be empty"),
    body: z.string({
      required_error: "Body is required",
    }).min(1, "Body cannot be empty"),
    rideId: z.string().optional(),
    deliveryId: z.string().optional(),
    hiringId: z.string().optional(),
    freightId: z.string().optional(),
  }),
});

const updateNotification = z.object({
  body: z.object({
    title: z.string().optional(),
    body: z.string().optional(),
    read: z.boolean().optional(),
  }),
});

export const AdminValidation = {
  updateCustomer,
  updateDriver,
  createNotification,
  updateNotification,
};
