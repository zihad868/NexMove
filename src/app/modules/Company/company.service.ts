import { UserRole } from "@prisma/client";
import httpStatus from "http-status";
import * as bcrypt from "bcrypt";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";
import { ICompanyRegistrationRequest } from "./company.interface";
import { AuthServices } from "../Auth/auth.service";

const registerCompany = async (payload: ICompanyRegistrationRequest) => {
  const {
    firstName,
    lastName,
    email,
    password,
    phoneNumber,
    ...companyData
  } = payload;

  // 1. Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `User with email ${email} already exists`
    );
  }

  // 2. Hash password
  const hashedPassword = await bcrypt.hash(password, 12);

  // 3. Create User and Company in a transaction
  const result = await prisma.$transaction(async (tx) => {
    // a. Create User
    const newUser = await tx.user.create({
      data: {
        firstName,
        lastName,
        email,
        password: hashedPassword,
        phoneNumber,
        role: UserRole.RENT_CAR,
        isVerified: false, // User needs to verify email via OTP
      },
    });

    // b. Create Company
    const newCompany = await tx.company.create({
      data: {
        ...companyData,
        userId: newUser.id,
      },
    });

    return { user: newUser, company: newCompany };
  });

  // 4. Send OTP for email verification
  await AuthServices.sendOtp(email);

  return result;
};

const getMyCompany = async (userId: string) => {
  const company = await prisma.company.findUnique({
    where: { userId },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phoneNumber: true,
          role: true,
        },
      },
    },
  });

  if (!company) {
    throw new ApiError(httpStatus.NOT_FOUND, "Company information not found");
  }

  return company;
};

export const CompanyService = {
  registerCompany,
  getMyCompany,
};
