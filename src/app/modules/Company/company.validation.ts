import { z } from "zod";

const createCompanySchema = z.object({
  body: z.object({
    // User details
    firstName: z.string({
      required_error: "First name is required",
    }),
    lastName: z.string({
      required_error: "Last name is required",
    }),
    email: z
      .string({
        required_error: "Email is required",
      })
      .email(),
    password: z
      .string({
        required_error: "Password is required",
      })
      .min(6),
    phoneNumber: z.string().optional(),

    // Company details
    companyType: z.string().optional(),
    companyName: z.string({
      required_error: "Company name is required",
    }),
    companyEmail: z
      .string({
        required_error: "Company email is required",
      })
      .email(),
    companyPhone: z.string({
      required_error: "Company phone is required",
    }),
    businessRegistrationNumber: z.string({
      required_error: "Business registration number is required",
    }),
    fullAddress: z.string({
      required_error: "Full address is required",
    }),
    city: z.string({
      required_error: "City is required",
    }),
    postalCode: z.string({
      required_error: "Postal code is required",
    }),
    country: z.string({
      required_error: "Country is required",
    }),
  }),
});

export const CompanyValidation = {
  createCompanySchema,
};
