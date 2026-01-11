import { Driver, User, UserRole } from "@prisma/client"
import prisma from "../../../shared/prisma"
import ApiError from "../../../errors/ApiErrors"
import redis from "../../../redis"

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
  const drivers = await prisma.driver.findMany({})

  return drivers
}

export const updateDriverLocation = async (data: {
  driverId: string
  location: { lat: number; lng: number }
}) => {
  const { driverId, location } = data
  const { lat, lng } = location

  console.log("INPUT DATA:", data)

  if (!driverId || lat === undefined || lng === undefined) {
    throw new Error("Invalid driver location data")
  }

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new Error("Invalid latitude or longitude values")
  }

  const memberName = `driver:${driverId}`
  console.log("DRIVER KEY:", memberName)

  try {
    // 1️⃣ Add to GEO
    await redis.geoadd("drivers:live", lng, lat, memberName)

    await redis.del(memberName)
    
    // Store driver data in hash
    await redis.hset(memberName, "lat", String(lat))
    await redis.hset(memberName, "lng", String(lng))
    await redis.hset(memberName, "lastUpdated", new Date().toISOString())
    await redis.hset(memberName, "isOnline", "true")

    // 3️⃣ Set expiration
    // await redis.expire(memberName, 300) // 5 minutes

    console.log(`Driver ${driverId} location updated successfully`)
  } catch (err) {
    console.error("Error updating driver location:", err)
    throw err
  }
}

export const DriverServices = {
  createDriver,
  getAllDrivers,
  updateDriverLocation,
}
