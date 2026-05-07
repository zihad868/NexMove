import { Company, COMPANY_TYPE } from "@prisma/client";

export type ICompanyRegistrationRequest = {
  // User (Owner) details
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber?: string;

  // Company details
  companyType?: COMPANY_TYPE;
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  businessRegistrationNumber: string;
  fullAddress: string;
  city: string;
  postalCode: string;
  country: string;
};

export type ICompanyResponse = Company & {
  user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
    role: string;
  };
};
