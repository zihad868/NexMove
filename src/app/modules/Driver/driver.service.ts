import { Driver, User, UserRole } from "@prisma/client"
import prisma from "../../../shared/prisma"
import ApiError from "../../../errors/ApiErrors"
import redis from "../../../redis"
import { AuthServices } from "../Auth/auth.service"
import { userService } from "../User/user.services"

const createDriver = async (payload: {
  UserData: User
  DriverData: {
    licenseNumber: string
    vehicleDetails: string
  }
}) => {
  const { UserData, DriverData } = payload
  UserData.role = UserRole.DRIVER

  // Create user and driver in transaction (without sending OTP inside)
  const driver = await prisma.$transaction(async (tx) => {
    const existingUser = await tx.user.findUnique({
      where: {
        email: UserData.email,
      },
    })

    if (existingUser) {
      throw new ApiError(400, "User already exists!")
    }

    const user = await userService.createUserIntoDb(
      UserData,
      UserRole.DRIVER,
      tx,
      true, // skipOtp flag to prevent OTP send inside transaction
    )

    const driverData = {
      userId: user.id,
      ...DriverData,
      name: user.name,
      email: user.email,
    }

    const driver = await tx.driver.create({
      data: driverData,
    })

    return driver
  })

  // Send OTP after transaction completes successfully
  await AuthServices.sendOtp(UserData.email)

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
    // Check if driver has a status before deletion
    const existingStatus = await redis.hget(memberName, "status")

    // 1️⃣ Add to GEO
    await redis.geoadd("drivers:live", lng, lat, memberName)

    await redis.del(memberName)

    // Store driver data in hash
    await redis.hset(memberName, "lat", String(lat))
    await redis.hset(memberName, "lng", String(lng))
    await redis.hset(memberName, "lastUpdated", new Date().toISOString())
    await redis.hset(memberName, "isOnline", "true")

    // Restore or set status to ONLINE_AVAILABLE
    if (existingStatus && existingStatus !== "OFFLINE") {
      // Keep existing status (e.g., IN_RIDE)
      await redis.hset(memberName, "status", existingStatus)
    } else {
      // Set to ONLINE_AVAILABLE if no status or was offline
      await redis.hset(memberName, "status", "ONLINE_AVAILABLE")
    }

    // 3️⃣ Set expiration
    // await redis.expire(memberName, 300) // 5 minutes

    console.log(`Driver ${driverId} location updated successfully`)
  } catch (err) {
    console.error("Error updating driver location:", err)
    throw err
  }
}

const findNearbyDrivers = async (params: {
  latitude: number
  longitude: number
  radiusMeters?: number // default 7000 (7km)
  limit?: number // default 10
}): Promise<{
  count: number
  drivers: Array<{
    driverId: string
    distanceKm: string
    latitude: number
    longitude: number
    name?: string
    vehicleDetails?: string
    licenseNumber?: string
    // add rating, vehicleType etc if you have them
  }>
}> => {
  const { latitude, longitude, radiusMeters = 7000, limit = 10 } = params

  // Input validation
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new ApiError(400, "Invalid latitude or longitude")
  }

  if (radiusMeters < 100 || radiusMeters > 50000) {
    throw new ApiError(400, "Radius must be between 100m and 50km")
  }

  try {
    // 1. Search in Redis Geo using GEORADIUS
    const nearby = await redis.georadius(
      "drivers:live",
      longitude,
      latitude,
      radiusMeters,
      "m",
      "WITHCOORD",
      "WITHDIST",
      "ASC",
      "COUNT",
      Math.min(limit, 20),
    )

    if (nearby.length === 0) {
      return { count: 0, drivers: [] }
    }

    // 2. Enrich with Prisma data
    const driversList = await Promise.all(
      nearby.map(async (item: any) => {
        const driverId = item[0].split(":")[1]

        const driver = await prisma.driver.findFirst({
          where: { id: driverId }, // assuming driver.id is string/ObjectId
          include: {
            user: {
              select: { name: true },
            },
          },
        })

        // You might want to check availability here
        // if (!driver?.isAvailable) return null;

        if (!driver) return null

        return {
          driverId,
          distanceKm: item[1]
            ? (parseFloat(item[1]) / 1000).toFixed(1)
            : "unknown",
          latitude: item[2] ? parseFloat(item[2][1]) : 0,
          longitude: item[2] ? parseFloat(item[2][0]) : 0,
          name: driver.user?.name || "Unknown",
          vehicleDetails: driver.vehicleDetails,
          licenseNumber: driver.licenseNumber,
        }
      }),
    )

    const validDrivers = driversList.filter(
      (d): d is NonNullable<typeof d> => d !== null,
    )

    return {
      count: validDrivers.length,
      drivers: validDrivers,
    }
  } catch (error) {
    console.error("Error finding nearby drivers:", error)
    throw new ApiError(500, "Failed to find nearby drivers")
  }
}

export const DriverServices = {
  createDriver,
  getAllDrivers,
  updateDriverLocation,
  findNearbyDrivers,
}
