import prisma from "../../../shared/prisma"
import ApiError from "../../../errors/ApiErrors"
import * as bcrypt from "bcrypt"
import { IPaginationOptions } from "../../../interfaces/paginations"
import { paginationHelper } from "../../../helpers/paginationHelper"
import { DriverRegistrationRole, Prisma, User, UserRole, UserStatus } from "@prisma/client"
import { userSearchAbleFields } from "./user.costant"
import config from "../../../config"
import httpStatus from "http-status"
import { AuthServices } from "../Auth/auth.service"
import { jwtHelpers } from "../../../helpers/jwtHelpers"
import { Secret } from "jsonwebtoken"

// Create a new user in the database.
const createUserIntoDb = async (
  payload: User,
  role: UserRole = UserRole.USER,
  tx?: Prisma.TransactionClient,
  skipOtp: boolean = false,
) => {
  const prismaClient = tx ?? prisma
  const existingUser = await prismaClient.user.findFirst({
    where: {
      email: payload.email,
    },
  })





  if (existingUser) {
    if (existingUser.email === payload.email) {
      throw new ApiError(
        400,
        `User with this email ${payload.email} already exists`,
      )
    }
  }

  payload.role = role

  const result = await prismaClient.user.create({
    data: { ...payload },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phoneNumber: true,
      profileImage: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  // Only send OTP if not in a transaction and not skipped
  if (!tx && !skipOtp) {
    await AuthServices.sendOtp(payload.email)
  }

  return result
}

const verifyOtpAndRegister = async (email: string, otp: string) => {
  await AuthServices.verifyOtp(email, otp)

  const user = await prisma.user.findUnique({
    where: { email },
  })

  if (!user) {
    throw new ApiError(404, "User not found")
  }

  await prisma.user.update({
    where: { email },
    data: { isVerified: true },
  })

  const accessToken = jwtHelpers.generateToken(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string,
  )

  return { token: accessToken }
}

function removePasswordFromUser(user: User): Omit<User, "password"> {
  const { password, ...userWithoutPassword } = user
  return userWithoutPassword
}

// reterive all users from the database also searcing anf filetering
const getUsersFromDb = async (query: any) => {
  const { page = 1, limit = 10 } = query

  const skip = (Number(page) - 1) * Number(limit)
  const take = Number(limit)

  const whereConditions: any = {}

  const totalUsers = await prisma.user.count({
    where: whereConditions,
  })

  const users = await prisma.user.findMany({
    where: whereConditions,
    skip: skip,
    take: take,
    orderBy: {
      createdAt: "desc",
    },
  })

  return {
    meta: {
      page,
      limit,
      total: totalUsers,
    },
    data: users,
  }
}

// update profile by user won profile uisng token or email and id
const updateProfile = async (user: User, payload: User) => {
  let password = ""
  const userInfo = await prisma.user.findUnique({
    where: {
      email: user.email,
      id: user.id,
    },
  })

  if (!userInfo) {
    throw new ApiError(404, "User not found")
  }

  if (payload.password) {
    password = await bcrypt.hash(payload.password, 10)
  }


  // Update the user profile with the new information
  const result = await prisma.user.update({
    where: {
      email: userInfo.email,
    },
    data: {
      firstName: payload.firstName || userInfo.firstName,
      lastName: payload.lastName || userInfo.lastName,
      profileImage: payload.profileImage || userInfo.profileImage,
      ...(payload.password && { password: password }),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      profileImage: true,
      phoneNumber: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  if (!result)
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      "Failed to update user profile",
    )

  return result
}

const updateProfileImage = async (userId: string, profileImage: string) => {
  const userInfo = await prisma.user.findUnique({
    where: {
      id: userId,
    },
  })

  if (!userInfo) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found")
  }

  const result = await prisma.user.update({
    where: {
      id: userInfo.id,
    },
    data: {
      profileImage: profileImage,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      profileImage: true,
      phoneNumber: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  return result
}

// update user data into database by id fir admin
const updateUserIntoDb = async (payload: User, id: string) => {
  const userInfo = await prisma.user.findUniqueOrThrow({
    where: {
      id: id,
    },
  })
  if (!userInfo)
    throw new ApiError(httpStatus.NOT_FOUND, "User not found with id: " + id)

  const result = await prisma.user.update({
    where: {
      id: userInfo.id,
    },
    data: payload,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      profileImage: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  if (!result)
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      "Failed to update user profile",
    )

  return result
}


const switchDriverRole = async (
  userId: string,
  role: keyof typeof DriverRegistrationRole | null
) => {
  // 1. find driver
  const driver = await prisma.driver.findUnique({
    where: { userId },
    include: { registration: true },
  });

  if (!driver) {
    throw new ApiError(httpStatus.NOT_FOUND, "Driver not found");
  }

  // 2. validate role
  const validRoles = [
    "RIDE_SERVICE",
    "COURIER_SERVICE",
    "HIRE_DRIVER",
    "RENT_A_CAR_DRIVER",
    "FREIGHT_SERVICE",
    "ARTISAN",
  ];

  if (role && !validRoles.includes(role)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid role");
  }

  // 3. update OR create registration
  const result = await prisma.driverRegistration.upsert({
    where: {
      driverId: driver.id,
    },
    update: {
      registrationRole: role,
    },
    create: {
      driverId: driver.id,
      registrationRole: role,
    },
    select: {
      id: true,
      driverId: true,
      registrationRole: true,
      status: true,
      updatedAt: true,
    },
  });

  return result;
};

export const userService = {
  createUserIntoDb,
  verifyOtpAndRegister,
  getUsersFromDb,
  updateProfile,
  updateProfileImage,
  updateUserIntoDb,
  switchDriverRole,
}
