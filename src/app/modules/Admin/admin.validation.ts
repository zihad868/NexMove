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

export const AdminValidation = {
  updateCustomer,
  updateDriver,
};
