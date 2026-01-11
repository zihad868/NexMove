import { Driver, User, UserRole } from "@prisma/client"
import prisma from "../../../shared/prisma"
import ApiError from "../../../errors/ApiErrors"

const createDriver = async (payload: {
  UserData: User
  DriverData: {
    licenseNumber: string
    vehicleDetails: string
  }
}) => {
  const { UserData, DriverData } = payload
  UserData.role = UserRole.DRIVER
  const driver = await prisma.$transaction(async (prisma) => {
    const existingUser = await prisma.user.findUnique({
      where: {
        email: UserData.email,
      },
    })

    if (existingUser) {
      throw new ApiError(400, "User already exists!")
    }

    const user = await prisma.user.create({ data: UserData })

    const driverData = {
      userId: user.id,
      ...DriverData,
    }

    const driver = await prisma.driver.create({
      data: driverData,
    })

    return driver
  })

  return driver
}

const getAllDrivers = async () => {
  const drivers = await prisma.driver.findMany()

  return drivers
}

export const DriverServices = {
  createDriver,
  getAllDrivers,
}
