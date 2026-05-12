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

<<<<<<< HEAD
  if (payload.password) {
    const hashedPassword = await bcrypt.hash(payload.password, 12)
    payload.password = hashedPassword
  }
=======
  // if (payload.password) {
  //   // hash password
  //   const hashedPassword = await bcrypt.hash(payload.password, 12)
  //   payload.password = hashedPassword
  // }
>>>>>>> e856054669b0c39dc95ee137002cb7401e44f69d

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
   userId: string
 ) => {
   // 1. find driver
   const driver = await prisma.driver.findUnique({
     where: { userId },
     include: { registration: true },
   });

   if (!driver) {
     throw new ApiError(httpStatus.NOT_FOUND, "Driver not found");
   }

   // 3. update OR create registration
   const result = await prisma.driverRegistration.update({
     where: {
       driverId: driver.id
     },
     data: {
       registrationRole: "USER",
     },
     select: {
       id: true,
       driverId: true,
       registrationRole: true,
       status: true,
       currentStep: true,
     },
   })

   return result;
 };

const getUserRecentActivity = async (userId: string, query: any) => {
  const { page = 1, limit = 10 } = query
  const skip = (Number(page) - 1) * Number(limit)
  const take = Number(limit)

  // Fetch all activity types in parallel
  const [rides, courierDeliveries, driverHirings, freightDeliveries, carRents] = await Promise.all([
    prisma.ride.findMany({
      where: { userId },
      skip,
      take,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        pickupAddress: true,
        destinationAddress: true,
        status: true,
        finalPrice: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.courierDelivery.findMany({
      where: { userId },
      skip,
      take,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        pickupAddress: true,
        destinationAddress: true,
        status: true,
        finalPrice: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.driverHiring.findMany({
      where: { userId },
      skip,
      take,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        pickupAddress: true,
        destinationAddress: true,
        requestStatus: true,
        finalPrice: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.freightDelivery.findMany({
      where: { userId },
      skip,
      take,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        pickupAddress: true,
        destinationAddress: true,
        status: true,
        finalPrice: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.carRent.findMany({
      where: { userId },
      skip,
      take,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        pickupAdress: true,
        returnAdress: true,
        bookingStatus: true,
        totalPrice: true,
        createdAt: true,
        updatedAt: true,
        vehicle: {
          select: {
            carBrand: true,
            carModel: true,
          },
        },
      },
    }),
  ])

  // Get total counts for each type
  const [totalRides, totalCourier, totalHiring, totalFreight, totalRent] = await Promise.all([
    prisma.ride.count({ where: { userId } }),
    prisma.courierDelivery.count({ where: { userId } }),
    prisma.driverHiring.count({ where: { userId } }),
    prisma.freightDelivery.count({ where: { userId } }),
    prisma.carRent.count({ where: { userId } }),
  ])

  // Transform data into unified activity format
  const activities: any[] = []

  rides.forEach(r => activities.push({
    id: r.id,
    type: "Ride",
    title: "Ride Request",
    pickup: r.pickupAddress,
    destination: r.destinationAddress,
    status: r.status,
    price: r.finalPrice,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }))

  courierDeliveries.forEach(d => activities.push({
    id: d.id,
    type: "CourierDelivery",
    title: "Courier Delivery",
    pickup: d.pickupAddress,
    destination: d.destinationAddress,
    status: d.status,
    price: d.finalPrice,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  }))

  driverHirings.forEach(h => activities.push({
    id: h.id,
    type: "DriverHiring",
    title: "Driver Hiring",
    pickup: h.pickupAddress,
    destination: h.destinationAddress,
    status: h.requestStatus,
    price: h.finalPrice,
    createdAt: h.createdAt,
    updatedAt: h.updatedAt,
  }))

  freightDeliveries.forEach(f => activities.push({
    id: f.id,
    type: "FreightDelivery",
    title: "Freight Delivery",
    pickup: f.pickupAddress,
    destination: f.destinationAddress,
    status: f.status,
    price: f.finalPrice,
    createdAt: f.createdAt,
    updatedAt: f.updatedAt,
  }))

  carRents.forEach(r => activities.push({
    id: r.id,
    type: "CarRent",
    title: "Car Rental",
    pickup: r.pickupAdress,
    destination: r.returnAdress,
    status: r.bookingStatus,
    price: r.totalPrice,
    vehicle: r.vehicle,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }))

  // Sort by createdAt desc
  activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  // Apply pagination to combined results
  const paginatedActivities = activities.slice(skip, skip + take)
  const total = activities.length

  return {
    meta: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalRides,
      totalCourierDeliveries: totalCourier,
      totalDriverHirings: totalHiring,
      totalFreightDeliveries: totalFreight,
      totalCarRents: totalRent,
    },
    data: paginatedActivities,
  }
}




export const userService = {
  createUserIntoDb,
  verifyOtpAndRegister,
  getUsersFromDb,
  updateProfile,
  updateProfileImage,
  updateUserIntoDb,
  switchDriverRole,
  getUserRecentActivity,
}
